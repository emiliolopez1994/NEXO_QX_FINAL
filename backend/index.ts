import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import {api} from './routes/api';
const app=express();app.disable('x-powered-by');
app.use((_req,res,next)=>{
  res.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; frame-src https://www.google.com");
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','same-origin');
  res.on('finish',()=>{if(res.statusCode>=500)console.error(new Date().toISOString(),_req.method,_req.path,res.statusCode)});
  next();
});
app.use(express.json({limit:'256kb'}));
app.use('/api/v1',api);
app.use('/api',api);
const root=path.resolve('frontend/dist');app.use(express.static(root));
app.get('/{*path}',(_req,res)=>res.sendFile(path.join(root,'index.html')));
app.use((error:any,_req:any,res:any,_next:any)=>res.status([400,413,415].includes(error.status)?error.status:500).json({error:'Solicitud no válida'}));
const port = Number(process.env.PORT || 4000);
const host = process.env.HOST || '127.0.0.1';
const server = app.listen(port, host);
server.on('listening', () => console.log(`NEXO QX: servidor disponible en ${host}:${port}`));
server.on('error', error => {
  console.error(`NEXO QX: no se pudo escuchar en ${host}:${port}. ${error.message}`);
  process.exitCode = 1;
});
