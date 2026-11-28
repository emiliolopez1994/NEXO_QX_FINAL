import express from 'express';
import {randomBytes} from 'node:crypto';
import {pool} from '../config/database';
import {authenticate,context,tokenHash} from '../middleware/auth';
import {verifyPassword} from '../services/auth-service';
import * as planner from '../controllers/planner';
import * as session from '../controllers/session';
import * as dashboard from '../controllers/dashboard';
import * as requests from '../controllers/requests';
export const api=express.Router();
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
const allowedOrigins = new Set(configuredOrigin ? [configuredOrigin] : [
 localOrigin,
 new URL(`http://127.0.0.1:${port}`).origin,
 'http://localhost:5173',
 'http://127.0.0.1:5173',
]);
api.use(async(req,res,next)=>{res.setHeader('Cache-Control','private, no-store');if(!['GET','HEAD'].includes(req.method)&&!allowedOrigins.has(req.headers.origin||'')){res.status(403).json({error:'Origen no permitido'});return}try{const admin=await authenticate(req.headers.cookie);context.run({admin},next)}catch{res.status(503).json({error:'Base de datos no disponible. Revisa la conexión.'})}});
const attempts=new Map<string,{count:number;until:number}>();
api.post('/auth/login',async(req,res)=>{const ip=req.ip||'local';let a=attempts.get(ip);if(a&&a.until<Date.now()){attempts.delete(ip);a=undefined}if(a&&a.count>=10){res.status(429).json({error:'Demasiados intentos. Intenta en 15 minutos.'});return}try{const email=String(req.body.email||'').trim().toLowerCase(),password=String(req.body.password||'');if(password.length>256){res.status(400).json({error:'Datos inválidos'});return}const {rows}=await pool.query('SELECT * FROM admin_users WHERE email=$1 AND active=true',[email]);const u=rows[0];if(!u||!verifyPassword(password,u.password_hash)){attempts.set(ip,{count:(a?.count||0)+1,until:a?.until||Date.now()+900000});res.status(401).json({error:'Correo o contraseña incorrectos'});return}attempts.delete(ip);const token=randomBytes(32).toString('hex');await pool.query("INSERT INTO admin_sessions(token_hash,admin_id,expires_at) VALUES ($1,$2,NOW()+INTERVAL '8 hours')",[tokenHash(token),u.id]);res.cookie('nexoqx_session',token,{httpOnly:true,sameSite:'strict',secure:appOrigin.startsWith('https:'),path:'/',maxAge:28800000});res.json({ok:true})}catch{res.status(500).json({error:'No se pudo iniciar sesión'})}});
api.post('/auth/logout',async(req,res)=>{try{const token=req.headers.cookie?.split(';').map(v=>v.trim()).find(v=>v.startsWith('nexoqx_session='))?.split('=')[1];if(token)await pool.query('DELETE FROM admin_sessions WHERE token_hash=$1',[tokenHash(token)]);res.clearCookie('nexoqx_session',{path:'/'});res.json({ok:true})}catch{res.status(500).json({error:'No se pudo cerrar sesión'})}});
for(const [path,controller] of Object.entries({'/planner':planner,'/session':session,'/admin/dashboard':dashboard,'/requests':requests})){
 api.all(path,async(req,res)=>{const handler=(controller as any)[req.method];if(!handler){res.sendStatus(405);return}try{const headers=new Headers();for(const [key,value] of Object.entries(req.headers))if(typeof value==='string')headers.set(key,value);const request=new Request(appOrigin+'/api'+req.url,{method:req.method,headers,...(!['GET','HEAD'].includes(req.method)?{body:JSON.stringify(req.body)}:{})});const result:Response=await handler(request);res.status(result.status);result.headers.forEach((v,k)=>res.setHeader(k,v));res.send(await result.text())}catch{res.status(500).json({error:'No se pudo completar la operación'})}})
}
api.use((_req,res)=>res.status(404).json({error:'Ruta no encontrada'}));
