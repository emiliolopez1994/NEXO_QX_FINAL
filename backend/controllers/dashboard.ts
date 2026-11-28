import {getAdmin} from '../middleware/auth';
import {trackingData,transition} from '../services/tracking-service';
const json=(x:unknown,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie'}});
export const dynamic='force-dynamic';
export async function GET(){if(!await getAdmin())return json({error:'Acceso exclusivo de administración.'},403);try{return json(await trackingData())}catch{return json({error:'No se pudo cargar el seguimiento.'},500)}}
export async function PATCH(req:Request){const admin=await getAdmin();if(!admin)return json({error:'Acceso exclusivo de administración.'},403);if(req.headers.get('origin')!==new URL(req.url).origin)return json({error:'Origen no permitido.'},403);try{const result=await transition(await req.json(),admin.userId);return json(result,result.status)}catch{return json({error:'No se pudo guardar el cambio. Actualiza y revisa la solicitud.'},409)}}
