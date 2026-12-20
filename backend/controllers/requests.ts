import {env} from '../config/database';
import {bookingNotice} from '../services/notice-service';
import {getOperator} from '../middleware/auth';
export async function GET(){if(!await getOperator())return Response.json({error:'Acceso restringido'},{status:403});return Response.json((await env.DB.prepare('SELECT * FROM requests').all()).results)}
export async function POST(req:Request){const x=await req.json();if(!x.clinic||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||!x.procedure||x.procedure.length>120)return Response.json({error:'Datos inválidos'},{status:400});const row={id:crypto.randomUUID(),clinic:String(x.clinic).slice(0,80),date:x.date,time:String(x.time).slice(0,5),procedure:x.procedure,status:'Pendiente',total:String(x.total).slice(0,10)};await env.DB.batch([env.DB.prepare('INSERT INTO requests(id,clinic,date,time,procedure,status,total) VALUES (?,?,?,?,?,?,?)').bind(...Object.values(row)),bookingNotice(row.clinic,row.id,'Solicitud de reserva: '+row.procedure+' · '+row.date,null)]);return Response.json(row)}
// Status changes use the validated dashboard transition service and its audit history.
