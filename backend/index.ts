import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import {api} from './routes/api';
const app=express();app.disable('x-powered-by');app.use(express.json({limit:'256kb'}));app.use('/api',api);
const root=path.resolve('frontend/dist');app.use(express.static(root));
app.get('/{*path}',(_req,res)=>res.sendFile(path.join(root,'index.html')));
app.use((error:any,_req:any,res:any,_next:any)=>res.status(error.status===400?400:500).json({error:'Solicitud no válida'}));
const port = Number(process.env.PORT || 4000);
const host = process.env.HOST || '127.0.0.1';
const server = app.listen(port, host);
server.on('listening', () => console.log(`NEXO QX: servidor disponible en ${host}:${port}`));
server.on('error', error => {
  console.error(`NEXO QX: no se pudo escuchar en ${host}:${port}. ${error.message}`);
  process.exitCode = 1;
});
