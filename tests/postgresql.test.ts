import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import pg from 'pg';
import {hashPassword} from '../backend/services/auth-service';
const url=process.env.TEST_DATABASE_URL;
test('PostgreSQL: importar, autenticar, reservar, bloquear cruces y actualizar Dashboard',{skip:!url},async()=>{
 const parsed=new URL(url!);assert.ok(parsed.pathname.endsWith('_test'),'Usa exclusivamente una base temporal cuyo nombre termine en _test');
 const db=new pg.Client({connectionString:url});await db.connect();let server:any;
 try{
 await db.query(await readFile('database/01_schema.sql','utf8'));
 const base='http://127.0.0.1:54000';let cookie='';
 server=spawn(process.execPath,['--import','tsx','backend/index.ts'],{env:{...process.env,DATABASE_URL:url!,HOST:'127.0.0.1',PORT:'54000',APP_ORIGIN:base,DEMO_SEED:'false'},stdio:'pipe'});
 let ready=false;for(let i=0;i<40;i++){try{const r=await fetch(base+'/api/session');if(r.ok){ready=true;break}}catch{}await delay(100)}assert.ok(ready,'Servidor disponible');
 async function api(path:string,method='GET',body?:any){return fetch(base+'/api'+path,{method,headers:{Origin:base,'Content-Type':'application/json',Cookie:cookie},...(body?{body:JSON.stringify(body)}:{})})}
 const emptyPlan=await api('/planner');assert.equal(emptyPlan.status,200);
 const {bookings,demoSeed}=await emptyPlan.json();assert.deepEqual(bookings,[]);assert.equal(demoSeed,false);
 assert.equal((await api('/planner','POST',{action:'seed',offset:0})).status,403);
 assert.equal(Number((await db.query('SELECT COUNT(*) FROM bookings')).rows[0].count),0);
 await db.query(await readFile('database/02_data.sql','utf8'));
 const expected=JSON.parse(await readFile('database/exportacion.json','utf8')).rows;
 for(const [table,count] of Object.entries(expected)){assert.equal(Number((await db.query(`SELECT COUNT(*) FROM "${table}"`)).rows[0].count),count)}
 // A second import must not duplicate records.
 await db.query(await readFile('database/02_data.sql','utf8'));assert.equal(Number((await db.query('SELECT COUNT(*) FROM bookings')).rows[0].count),expected.bookings);
 const pass='qa-only-password-123';await db.query('INSERT INTO admin_users(id,email,name,password_hash,role) VALUES($1,$2,$3,$4,$5)',['qa-admin','qa@example.invalid','QA',hashPassword(pass),'superuser']);
 assert.equal((await api('/admin/dashboard')).status,403);
 const login=await api('/auth/login','POST',{email:'qa@example.invalid',password:pass});assert.equal(login.status,200);assert.ok(login.headers.get('set-cookie')?.includes('HttpOnly'));cookie=login.headers.get('set-cookie')!.split(';')[0];
 assert.equal((await api('/admin/dashboard')).status,200);
 const booking={center:'hemovida',room:1,date:'2099-01-05',start:480,minutes:60,procedure:'cole',doctor:'Profesional QA',services:[]};
 const saved=await api('/planner','POST',booking);assert.equal(saved.status,200);const b=await saved.json();assert.equal(b.total,160);
 assert.equal((await api('/planner','POST',booking)).status,409);
 const concurrent=await Promise.all([api('/planner','POST',{...booking,date:'2099-01-07'}),api('/planner','POST',{...booking,date:'2099-01-07'})]);assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,409]);
 let dash=await (await api('/admin/dashboard')).json();const row=dash.records.find((r:any)=>r.id===b.id);assert.equal(row.stage,'approved');
 assert.equal((await api('/admin/dashboard','PATCH',{key:row.key,expected:row.status,stage:'cancelled'})).status,200);
 assert.equal(Number((await db.query('SELECT COUNT(*) FROM occupied WHERE booking=$1',[b.id])).rows[0].count),0);
 assert.equal((await api('/planner','POST',booking)).status,200);
 const request=await (await api('/requests','POST',{clinic:'hemovida',date:'2099-01-06',time:'08:00',procedure:'Colecistectomía laparoscópica',total:320})).json();
 assert.equal((await api('/admin/dashboard','PATCH',{key:'request:'+request.id,expected:'Pendiente',stage:'review'})).status,200);
 const approval=await api('/admin/dashboard','PATCH',{key:'request:'+request.id,expected:'En revisión',stage:'approved',details:{procedure:'cole',room:1,minutes:120,doctor:'Profesional QA',services:[]}});assert.equal(approval.status,200);
 dash=await (await api('/admin/dashboard')).json();assert.equal(dash.records.filter((r:any)=>r.key==='request:'+request.id).length,1);assert.equal(dash.records.find((r:any)=>r.key==='request:'+request.id).stage,'approved');
 for(const route of ['/','/dashboard','/clinicas/hemovida','/clinicas/alameda','/clinicas/rio','/clinicas/austral','/manifest.webmanifest'])assert.equal((await fetch(base+route)).status,200);
 const wrongOrigin=await fetch(base+'/api/admin/dashboard',{method:'PATCH',headers:{Cookie:cookie,Origin:'https://invalid.example','Content-Type':'application/json'},body:'{}'});assert.equal(wrongOrigin.status,403);
 assert.equal((await api('/auth/logout','POST')).status,200);assert.equal((await api('/admin/dashboard')).status,403);
 }finally{server?.kill('SIGTERM');await db.end()}
});
