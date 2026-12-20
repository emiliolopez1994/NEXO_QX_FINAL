import {bookingNotice} from './notice-service';
import {getUser} from '../middleware/auth';
import type {PoolClient} from 'pg';
import {env,pool} from '../config/database';
import {centers,procedures,extras,defaults,price,hm} from '../../shared/catalog';
const db=()=>env.DB!;const json=(x:any,status=200)=>Response.json(x,{status});
export async function config(){const x=await db().prepare('SELECT value FROM settings WHERE id=?').bind('config').first<any>();return x?{...defaults,...JSON.parse(x.value)}:defaults}
export async function insert(x:any,seed=false,transaction?:{id:string;before:any[];after:any[]},edit?:{id:string;client:PoolClient;owner:string|null;config:Awaited<ReturnType<typeof config>>}){const c=centers.find(c=>c.id===x.center),p=procedures.find(p=>p.id===x.procedure),cfg=edit?.config??await config();const start=Number(x.start),minutes=Number(x.minutes),room=Number(x.room);if(!c||!p||!Number.isInteger(start)||!Number.isInteger(minutes)||minutes<30||minutes>480||minutes%30||start%30||start<480||start+minutes+cfg.turnover>1200||!Number.isInteger(room)||room<1||room>c.rooms||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||Number.isNaN(Date.parse(x.date))||new Date(x.date).toISOString().slice(0,10)!==x.date||(!seed&&new Date(x.date+'T'+hm(start)+':00-05:00').getTime()<Date.now())||typeof x.doctor!=='string'||!x.doctor.trim()||x.doctor.length>100||!Array.isArray(x.services)||new Set(x.services).size!==x.services.length||x.services.some((s:any)=>!extras.some(e=>e.id===s)))return json({error:'Revisa los datos de la reserva.'},400);
const id=edit?.id||transaction?.id||(seed?x.id:crypto.randomUUID());if(seed&&await db().prepare('SELECT id FROM bookings WHERE id=?').bind(id).first())return json({ok:true});const cost=price(c.id,minutes,x.services,cfg);const commands=edit?[db().prepare('DELETE FROM occupied WHERE booking=?').bind(id),db().prepare('UPDATE bookings SET room=?,date=?,start=?,minutes=?,procedure=?,status=?,total=?,breakdown=?,doctor=? WHERE id=?').bind(String(room),x.date,String(start),String(minutes),p.name,'En revisión',String(cost.total),JSON.stringify({...cost,turnover:cfg.turnover}),x.doctor,id)]:[db().prepare('INSERT INTO bookings (id,center,room,date,start,minutes,procedure,status,total,breakdown,doctor,seed,owner_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,c.id,String(room),x.date,String(start),String(minutes),p.name,seed||transaction?'Confirmada':'En revisión',String(cost.total),JSON.stringify({...cost,turnover:cfg.turnover}),x.doctor,seed?'1':'0',seed?null:getUser()?.userId??null)];for(let t=start;t<start+minutes+cfg.turnover;t+=30)commands.push(db().prepare('INSERT INTO occupied (key,booking) VALUES (?,?)').bind(`${c.id}|${room}|${x.date}|${t}`,id));if(!seed)commands.push(bookingNotice(c.id,id,(transaction?'Reserva aprobada':edit?'Reserva modificada':'Solicitud de reserva')+': '+p.name+' · '+x.date+' '+hm(start)+' · Sala '+room,edit?edit.owner:getUser()?.userId??null,!!transaction));try{if(edit){for(const command of commands)await command.execute(edit.client)}else await db().batch([...(transaction?.before||[]),...commands,...(transaction?.after||[])]);return json({id,total:cost.total})}catch(e){if((e as any)?.code==='23505'||String(e).includes('UNIQUE'))return json({error:'Ese horario acaba de ocuparse. Selecciona otro intervalo o sala.'},409);throw e}}

export async function mutateBooking(input:any, remove:boolean) {
 const user=getUser();
 if(!input||typeof input.id!=='string'||!input.id||input.id.length>180)return json({error:'Identificador de reserva inválido'},400);
 if(!user || user.role==='viewer') return json({error:'Acceso restringido'},403);
 const cfg=remove?null:await config();
 const client=await pool.connect();
 let committed=false;
 try {
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(710122)');
  const {rows:[row]}=await client.query('SELECT *,xmin::text AS version FROM bookings WHERE id=$1 FOR UPDATE',[input.id]);
  if(!row || (user.role==='doctor' && row.owner_id!==user.userId) || (user.role==='clinic' && row.center!==user.clinicId)) return json({error:'Reserva no disponible'},404);
  if(row.version!==input.version) return json({error:'La reserva cambió. Actualiza y vuelve a intentar.'},409);
  const linkedId=row.id.startsWith('request-') ? row.id.slice(8) : null;
  if(remove){
   await client.query('DELETE FROM occupied WHERE booking=$1',[row.id]);
   await bookingNotice(row.center,row.id,'Reserva eliminada: '+row.procedure+' · '+row.date,row.owner_id).execute(client);
   await client.query('DELETE FROM bookings WHERE id=$1',[row.id]);
   if(linkedId)await client.query('DELETE FROM requests WHERE id=$1',[linkedId]);
  }else{
   const result=await insert({...input,center:row.center,doctor:user.role==='doctor'?user.displayName:input.doctor},false,undefined,{id:row.id,client,owner:row.owner_id,config:cfg});
   if(!result.ok)return result;
   if(linkedId)await client.query('UPDATE requests SET status=$1,date=$2 WHERE id=$3',['En revisión',input.date,linkedId]);
  }
  await client.query('COMMIT');
  committed=true;
  return json({ok:true});
 }finally{
  try{if(!committed)await client.query('ROLLBACK')}finally{client.release()}
 }
}
