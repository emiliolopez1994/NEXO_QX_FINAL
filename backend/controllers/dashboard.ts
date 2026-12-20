import {pool} from '../config/database';
import {centers,hm} from '../../shared/catalog';
import {getUser,getOperator} from '../middleware/auth';
import {trackingData,transition} from '../services/tracking-service';
const json=(x:unknown,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie'}});
export const dynamic='force-dynamic';
export async function GET(){const user=getUser();if(user?.role==='doctor'){const {rows}=await pool.query('SELECT id,center,date,start,room,minutes,total,procedure,status FROM bookings WHERE owner_id=$1 ORDER BY date DESC,start',[user.userId]);return json({bookings:rows.map(r=>({id:r.id,minutes:Number(r.minutes),room:Number(r.room),total:Number(r.total),date:r.date,time:hm(Number(r.start)),procedure:r.procedure,status:r.status,clinic:centers.find(c=>c.id===r.center)?.name??r.center}))})}if(!await getOperator())return json({error:'Acceso exclusivo de administración.'},403);try{return json(await trackingData())}catch{return json({error:'No se pudo cargar el seguimiento.'},500)}}
export async function PATCH(req:Request){const admin=await getOperator();if(!admin)return json({error:'Acceso exclusivo de administración.'},403);if(req.headers.get('origin')!==new URL(req.url).origin)return json({error:'Origen no permitido.'},403);try{const result=await transition(await req.json(),admin.userId);return json(result,result.status)}catch{return json({error:'No se pudo guardar el cambio. Actualiza y revisa la solicitud.'},409)}}
