import {bookingNotice} from './notice-service';
import {getUser} from '../middleware/auth';
import {env} from '../config/database';
import {centers,procedures} from '../../shared/catalog';
import {config,insert} from './booking-service';
import {normalize,allowed,TrackingEvent} from '../../shared/tracking-model';
const db=()=>env.DB!;
export async function trackingData(){const [b,r,e,c]=await Promise.all([db().prepare('SELECT * FROM bookings').all<any>(),db().prepare('SELECT * FROM requests').all<any>(),db().prepare("SELECT value FROM settings WHERE id LIKE 'tracking:event:%'").all<any>(),config()]);const events:TrackingEvent[]=e.results.map((v:any)=>{try{return JSON.parse(v.value)}catch{return null}}).filter(Boolean).sort((a:any,b:any)=>a.at.localeCompare(b.at));return {records:normalize(b.results,r.results,events,centers,procedures).filter(row=>getUser()?.role!=='clinic'||row.clinicId===getUser()?.clinicId),centers:centers.filter(c=>getUser()?.role!=='clinic'||c.id===getUser()?.clinicId),procedures,config:getUser()?.role==='clinic'?{...c,rates:{[getUser()!.clinicId!]:c.rates[getUser()!.clinicId!]}}:c,updatedAt:new Date().toISOString()}}
export async function transition(x:any,actor:string){
 if(!x||typeof x.key!=='string'||x.key.length>180||typeof x.expected!=='string')return {error:'Solicitud inválida.',status:400};
 const data=await trackingData(),r=data.records.find(r=>r.key===x.key);if(!r)return {error:'Solicitud no encontrada.',status:404};if(r.status!==x.expected)return {error:'El estado cambió. Actualiza los datos.',status:409};if(!allowed(r).includes(x.stage))return {error:'Transición no permitida.',status:400};
 const event:TrackingEvent={id:crypto.randomUUID(),key:r.key,from:r.stage,to:x.stage,at:new Date().toISOString(),actor};
 const table=r.isBooking?'bookings':'requests',id=r.bookingId||r.id;
 const guard=db().prepare(`INSERT INTO settings(id,value) VALUES (?,CASE WHEN (SELECT status FROM ${table} WHERE id=?)=? THEN ? ELSE NULL END)`).bind('tracking:event:'+event.id,id,x.expected,JSON.stringify(event));
 const statuses:any={review:'En revisión',approved:'Confirmada',rejected:'Rechazada',cancelled:'Cancelada'};
 if(x.stage==='approved'&&!r.isBooking){
  const d=x.details;if(!d||!r.clinicId||!procedures.some(p=>p.id===d.procedure))return {error:'Completa los datos quirúrgicos antes de aprobar.',status:400};
  const bookingId='request-'+r.id;event.bookingId=bookingId;
  const before=[db().prepare('INSERT INTO settings(id,value) VALUES (?,CASE WHEN (SELECT status FROM requests WHERE id=?)=? THEN ? ELSE NULL END)').bind('tracking:event:'+event.id,r.id,x.expected,JSON.stringify(event))];
  const result=await insert({center:r.clinicId,procedure:d.procedure,date:r.date,start:Number(r.time.split(':')[0])*60+Number(r.time.split(':')[1]),room:d.room,minutes:d.minutes,doctor:d.doctor,services:d.services},false,{id:bookingId,before,after:[db().prepare('UPDATE requests SET status=? WHERE id=?').bind('Confirmada',r.id)]});
  return {status:result.status,...await result.json() as any};
 }
 const statements=[guard,db().prepare(`UPDATE ${table} SET status=? WHERE id=?`).bind(statuses[x.stage],id)];
 if(r.isBooking&&['rejected','cancelled'].includes(x.stage)){statements.push(db().prepare('DELETE FROM occupied WHERE booking=?').bind(id));if(r.bookingId)statements.push(db().prepare('UPDATE requests SET status=? WHERE id=?').bind('Cancelada',r.id))}
 const booking=r.isBooking?await db().prepare('SELECT owner_id FROM bookings WHERE id=?').bind(id).first<any>():null;
 statements.push(bookingNotice(r.clinicId,id,(x.stage==='approved'?'Reserva aprobada':statuses[x.stage])+': '+r.procedure+' · '+r.date,booking?.owner_id??null,x.stage!=='cancelled'));
 try{await db().batch(statements);return {ok:true,status:200}}catch{return {error:'El registro cambió durante la operación. Actualiza antes de reintentar.',status:409}}
}
