import {bookingPdf} from '../services/booking-pdf';
import {passwordError} from '../../shared/password';
import {centers} from '../../shared/catalog';
import {roleTabs,visibleTabs} from '../../shared/tabs';
import express from 'express';
import {pool} from '../config/database';
import {authenticate,context,tokenHash,getUser,issueToken,sessionSeconds,sessionToken} from '../middleware/auth';
import {isRole, canOperate} from '../../shared/roles';
import {verifyPassword, hashPassword, needsRehash} from '../services/auth-service';
import * as planner from '../controllers/planner';
import * as session from '../controllers/session';
import * as dashboard from '../controllers/dashboard';
import * as requests from '../controllers/requests';
export const api=express.Router({strict:true,caseSensitive:true});
function readAppOrigin() {
 const value = process.env.APP_ORIGIN?.trim();
 if (!value) return undefined;
 try {
  const url = new URL(value);
  if (['http:', 'https:'].includes(url.protocol) && url.pathname === '/' && !url.username && !url.password && !url.search && !url.hash) return url.origin;
 } catch {
  // The error below also covers invalid URLs without echoing configuration values.
 }
 throw new Error('APP_ORIGIN debe ser un origen HTTP o HTTPS sin ruta, consulta ni fragmento.');
}

const port = Number(process.env.PORT || 4000);
const configuredOrigin = readAppOrigin();
const localOrigin = new URL(`http://localhost:${port}`).origin;
const appOrigin = configuredOrigin || localOrigin;
const requireClinicApproval=process.env.CLINIC_APPROVAL==='true'||!!configuredOrigin&&!['127.0.0.1','localhost','[::1]'].includes(new URL(configuredOrigin).hostname)||process.env.NODE_ENV==='production'||!['127.0.0.1','localhost','::1'].includes(process.env.HOST||'127.0.0.1');
const allowedOrigins = new Set(configuredOrigin ? [configuredOrigin] : [
 localOrigin,
 new URL(`http://127.0.0.1:${port}`).origin,
 'http://localhost:5173',
 'http://127.0.0.1:5173',
]);
api.use(async(req,res,next)=>{res.setHeader('Cache-Control','private, no-store');if(!['GET','HEAD'].includes(req.method)&&!allowedOrigins.has(req.headers.origin||'')){res.status(403).json({error:'Origen no permitido'});return}try{const admin=await authenticate(req.headers.cookie);context.run({admin},next)}catch{res.status(503).json({error:'Base de datos no disponible. Revisa la conexión.'})}});
const attempts=new Map<string,{count:number;until:number}>();
setInterval(()=>{for(const [key,value] of attempts)if(value.until<Date.now())attempts.delete(key)},900000).unref();
api.post('/auth/register', async (req,res) => {
 const key='signup:'+req.ip, prior=attempts.get(key);
 const count=prior&&prior.until>Date.now()?prior:{count:0,until:Date.now()+900000};
 if(++count.count>20){res.status(429).json({error:'Demasiados registros. Intenta en 15 minutos.'});return}
 attempts.set(key,count);
 const {role,clinicId,password} = req.body ?? {};
 const warning=passwordError(password);
 if(warning){res.status(400).json({error:warning});return}
 if(typeof req.body?.name!=='string'||typeof req.body?.email!=='string'){res.status(400).json({error:'Revisa el nombre y el correo.'});return}
 const name=String(req.body?.name??'').trim(), email=String(req.body?.email??'').trim().toLowerCase();
 if(!['doctor','clinic'].includes(role)||!name||name.length>100||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){res.status(400).json({error:'Revisa el nombre, correo y tipo de cuenta.'});return}
 if(role==='clinic'){
  const center=centers.find(c=>c.id===clinicId);
  if(!center){res.status(400).json({error:'Selecciona una clínica del catálogo.'});return}
 }
 try{
  const pending=role==='clinic'&&requireClinicApproval;
  await pool.query('INSERT INTO admin_users(id,email,name,password_hash,role,clinic_id,active) VALUES($1,$2,$3,$4,$5,$6,$7)',[crypto.randomUUID(),email,name,hashPassword(password),role,role==='clinic'?clinicId:null,!pending]);
  res.status(201).json({ok:true,pending});
 }catch(error:any){res.status(error.code==='23505'?409:500).json({error:error.code==='23505'?'El correo ya está registrado.':'No se pudo registrar la cuenta.'})}
});
api.post('/auth/login',async(req,res)=>{const ip=req.ip||'local';let a=attempts.get(ip);if(a&&a.until<Date.now()){attempts.delete(ip);a=undefined}if(a&&a.count>=10){res.status(429).json({error:'Demasiados intentos. Intenta en 15 minutos.'});return}try{const email=String(req.body?.email||'').trim().toLowerCase(),password=String(req.body?.password||'');if(password.length>256){res.status(400).json({error:'Datos inválidos'});return}const {rows}=await pool.query('SELECT * FROM admin_users WHERE email=$1 AND active=true',[email]);const u=rows[0];if(!u||!isRole(u.role)||!verifyPassword(password,u.password_hash)){attempts.set(ip,{count:(a?.count||0)+1,until:a?.until||Date.now()+900000});res.status(401).json({error:'Correo o contraseña incorrectos'});return}attempts.delete(ip);if(needsRehash(u.password_hash))await pool.query('UPDATE admin_users SET password_hash=$1 WHERE id=$2 AND password_hash=$3',[hashPassword(password),u.id,u.password_hash]);const token=issueToken(u.id);await pool.query("INSERT INTO admin_sessions(token_hash,admin_id,expires_at) VALUES ($1,$2,NOW()+INTERVAL '8 hours')",[tokenHash(token),u.id]);res.cookie('nexoqx_session',token,{httpOnly:true,sameSite:'strict',secure:appOrigin.startsWith('https:'),path:'/',maxAge:sessionSeconds*1000});res.json({ok:true})}catch{res.status(500).json({error:'No se pudo iniciar sesión'})}});
api.post('/auth/logout',async(req,res)=>{try{const token=sessionToken(req.headers.cookie);if(token)await pool.query('DELETE FROM admin_sessions WHERE token_hash=$1',[tokenHash(token)]);res.clearCookie('nexoqx_session',{path:'/'});if(req.baseUrl.endsWith('/v1')){res.status(204).end();return}res.json({ok:true})}catch{res.status(500).json({error:'No se pudo cerrar sesión'})}});
api.use((req,res,next)=>{
 const user = getUser();
 if (req.path === '/session' && req.method === 'GET') return next();
 if (!user) { res.status(req.path.startsWith('/admin/') ? 403 : 401).json({error:'Inicia sesión para continuar.'}); return; }
 const has=(tab:typeof user.tabs[number])=>user.tabs.includes(tab);
 if ((req.path==='/admin/dashboard'||req.path==='/requests') && !has('Dashboard')) {res.status(403).json({error:'Acceso restringido'});return}
 if(req.path==='/planner' && req.method!=='GET'){
  const action=req.body?.action;
  const permitted=req.method==='PATCH' && action==='read'?has('Notificaciones'):
   req.method==='PATCH' && action==='config'?has('Configuración'):
   req.method==='POST'?has('Explorar')||has('Comparar')||has('Calendario')||has('Mis reservas')||(has('Dashboard')&&canOperate(user.role)):has('Mis reservas')||has('Calendario');
  if(!permitted){res.status(403).json({error:'Acceso restringido'});return}
 }
 if ((user.role==='doctor'||user.role==='clinic') && req.path==='/requests') {res.status(403).json({error:'Acceso restringido'});return}
 if (!['GET','HEAD'].includes(req.method) && !canOperate(user.role) && !(user.role==='doctor' && req.path==='/planner')) { res.status(403).json({error:'Tu cuenta tiene permiso de consulta.'}); return; }
 next();
});

api.get('/bookings/:id/pdf',async(req,res)=>{
 const user=getUser()!;
 if(!user.tabs.includes('Mis reservas')){res.status(403).json({error:'Acceso restringido'});return}
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(req.params.id)){res.status(400).json({error:'Identificador inválido'});return}
 const file=await bookingPdf(req.params.id,user);
 if(!file){res.status(404).json({error:'Reserva no disponible'});return}
 res.setHeader('Content-Disposition',(req.query.download==='1'?'attachment':'inline')+'; filename="Reserva-Nexo-QX.pdf"');
 res.type('application/pdf').send(file);
});
api.get('/admin/access',async(req,res)=>{
 if(getUser()?.role!=='superuser'){res.status(403).json({error:'Acceso restringido'});return}

 const paged=req.baseUrl.endsWith('/v1')||req.query.page!==undefined;
 const page=Number(req.query.page??1),limit=Number(req.query.limit??10),q=String(req.query.q??'').trim();
 if(!Number.isInteger(page)||page<1||page>1000000||!Number.isInteger(limit)||limit<1||limit>50||q.length>100){
  res.status(400).json({error:'Revisa los parámetros de búsqueda.'});return
 }
 const {rows}=await pool.query(
  "SELECT id,name,email,role,clinic_id,active,visible_tabs FROM admin_users WHERE strpos(lower(name || ' ' || email),lower($1))>0 ORDER BY name,email LIMIT $2 OFFSET $3",
  [q,paged?limit+1:null,paged?(page-1)*limit:0]);
 const hasNext=paged&&rows.length>limit;
 if(hasNext)rows.pop();
 res.json({page,hasNext,users:rows.map(row=>({...row,tabs:visibleTabs(row.role,row.visible_tabs)}))});
});

api.patch('/admin/access/:id/activate',async(req,res)=>{
 if(getUser()?.role!=='superuser'){res.status(403).json({error:'Acceso restringido'});return}
 const result=await pool.query("UPDATE admin_users SET active=true WHERE id=$1 AND role='clinic' AND clinic_id=ANY($2::text[]) RETURNING id",[req.params.id,centers.map(c=>c.id)]);
 if(!result.rowCount){res.status(404).json({error:'Cuenta de clínica no encontrada'});return}
 res.status(204).end();
});
api.put('/admin/access/:id',async(req,res)=>{
 if(getUser()?.role!=='superuser'){res.status(403).json({error:'Acceso restringido'});return}
 const {rows:[target]}=await pool.query('SELECT role FROM admin_users WHERE id=$1',[req.params.id]);
 if(!target){res.status(404).json({error:'Registro no encontrado'});return}
 const selected=req.body?.tabs;
 if(target.role==='superuser'||!isRole(target.role)){res.status(403).json({error:'Acceso restringido'});return}
 if(!Array.isArray(selected)||!selected.length||!selected.every(tab=>roleTabs(target.role).includes(tab))){res.status(400).json({error:'Selecciona al menos una pestaña válida.'});return}
 const tabs=visibleTabs(target.role,selected);
 await pool.query('UPDATE admin_users SET visible_tabs=$1 WHERE id=$2 AND role=$3',[tabs,req.params.id,target.role]);
 res.json({tabs});
});
for(const [path,controller] of Object.entries({'/planner':planner,'/session':session,'/admin/dashboard':dashboard,'/requests':requests})){
 api.all(path,async(req,res)=>{const handler=(controller as any)[req.method];if(!handler){res.status(405).json({error:'Método no admitido'});return}try{const headers=new Headers();for(const [key,value] of Object.entries(req.headers))if(typeof value==='string')headers.set(key,value);const request=new Request((allowedOrigins.has(req.headers.origin||'') ? req.headers.origin : appOrigin)+'/api'+req.url,{method:req.method,headers,...(!['GET','HEAD'].includes(req.method)?{body:JSON.stringify(req.body)}:{})});const result:Response=await handler(request);res.status(result.status);result.headers.forEach((v,k)=>res.setHeader(k,v));res.send(await result.text())}catch{res.status(500).json({error:'No se pudo completar la operación'})}})
}
api.use((_req,res)=>res.status(404).json({error:'Ruta no encontrada'}));
