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
 server=spawn(process.execPath,['--import','tsx','backend/index.ts'],{env:{...process.env,DATABASE_URL:url!,HOST:'127.0.0.1',PORT:'54000',APP_ORIGIN:base,DEMO_SEED:'false',CLINIC_APPROVAL:'true',JWT_SECRET:crypto.randomUUID()+crypto.randomUUID()},stdio:'pipe'});
 let ready=false;for(let i=0;i<40;i++){try{const r=await fetch(base+'/api/session');if(r.ok){ready=true;break}}catch{}await delay(100)}assert.ok(ready,'Servidor disponible');
 async function api(path:string,method='GET',body?:any){return fetch(base+'/api'+path,{method,headers:{Origin:base,'Content-Type':'application/json',Cookie:cookie},...(body?{body:JSON.stringify(body)}:{})})}
 assert.equal((await api('/planner')).status,401);
 assert.equal((await api('/admin/dashboard')).status,403);
 const pass='Qa-only-password-123', passwordHash=hashPassword(pass);
 for(const role of ['superuser','coordinator','viewer']){
  const email=role+'@example.invalid';
  await db.query('INSERT INTO admin_users(id,email,name,password_hash,role) VALUES($1,$2,$3,$4,$5)',[role,email,'QA',passwordHash,role]);
  const login=await api('/auth/login','POST',{email,password:pass});assert.equal(login.status,200);
  assert.ok(login.headers.get('set-cookie')?.includes('HttpOnly'));
  const previous=cookie;cookie=login.headers.get('set-cookie')!.split(';')[0];
  assert.equal(cookie.split('.').length,3);
  assert.equal((await (await api('/session')).json()).user.role,role);
  assert.equal((await api('/planner')).status,200);
  if(role!=='superuser'){
   assert.equal((await api('/admin/dashboard')).status,role==='coordinator'?200:403);
   assert.equal((await api('/planner','PATCH',{action:'config'})).status,403);
   assert.equal((await api('/auth/logout','POST')).status,200);
   assert.equal((await api('/planner')).status,401);
   cookie=previous;
  }
 }
 const emptyPlan=await api('/planner');assert.equal(emptyPlan.status,200);
 const {bookings,demoSeed}=await emptyPlan.json();assert.deepEqual(bookings,[]);assert.equal(demoSeed,false);
 assert.equal((await api('/planner','POST',{action:'seed',offset:0})).status,403);
 assert.equal(Number((await db.query('SELECT COUNT(*) FROM bookings')).rows[0].count),0);
 await db.query(await readFile('database/02_data.sql','utf8'));
 const expected=JSON.parse(await readFile('database/exportacion.json','utf8')).rows;
 for(const [table,count] of Object.entries(expected)){assert.equal(Number((await db.query(`SELECT COUNT(*) FROM "${table}"`)).rows[0].count),count)}
 // A second import must not duplicate records.
 await db.query(await readFile('database/02_data.sql','utf8'));assert.equal(Number((await db.query('SELECT COUNT(*) FROM bookings')).rows[0].count),expected.bookings);
 assert.equal((await api('/admin/dashboard')).status,200);
 const booking={center:'hemovida',room:1,date:'2099-01-05',start:480,minutes:60,procedure:'cole',doctor:'Profesional QA',services:[]};

 assert.equal((await api('/v1/planner','POST',{...booking,date:'2099-02-30'})).status,400);
 assert.equal((await api('/v1/planner','POST',{...booking,services:['nursing','nursing']})).status,400);
 assert.equal((await api('/v1/planner','DELETE',{id:'missing'})).status,404);
 const saved=await api('/planner','POST',booking);assert.equal(saved.status,200);const b=await saved.json();assert.equal(b.total,160);
 assert.equal((await api('/planner','POST',booking)).status,409);
 const concurrent=await Promise.all([api('/planner','POST',{...booking,date:'2099-01-07'}),api('/planner','POST',{...booking,date:'2099-01-07'})]);assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,409]);
 let dash=await (await api('/admin/dashboard')).json();const row=dash.records.find((r:any)=>r.id===b.id);assert.equal(row.stage,'review');
 assert.equal((await api('/admin/dashboard','PATCH',{key:row.key,expected:row.status,stage:'approved'})).status,200);
 row.status='Confirmada';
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
 const approvalLogin=await api('/auth/login','POST',{email:'superuser@example.invalid',password:pass});
 const adminCookie=approvalLogin.headers.get('set-cookie')!.split(';')[0];
 async function registerAndLogin(role:string, email:string, clinicId?:string){
  const data={role,email,name:role,password:pass,clinicId};
  assert.equal((await api('/auth/register','POST',data)).status,201);

  if(role==='clinic'){
   assert.equal((await api('/auth/login','POST',data)).status,401);
   cookie=adminCookie;
   const {users}=await (await api('/v1/admin/access?q='+encodeURIComponent(email))).json();
   const activation='/v1/admin/access/'+users.find((u:any)=>u.email===email).id+'/activate';
   cookie=doctorCookie;
   assert.equal((await api(activation,'PATCH')).status,403);
   cookie=adminCookie;
   assert.equal((await api(activation,'PATCH')).status,204);
   cookie='';
  }
  const signed=await api('/auth/login','POST',data);assert.equal(signed.status,200);
  return signed.headers.get('set-cookie')!.split(';')[0];
 }

 for(const password of ['MuyCorta!','solominusculas!','SOLOMAYUSCULAS!','FaltaCaracter12','Falta Caracter']){
  const bad=await api('/v1/auth/register','POST',{role:'doctor',name:'QA',email:'weak@example.invalid',password});
  assert.equal(bad.status,400);
  assert.match((await bad.json()).error,/mínimo 12 caracteres, una mayúscula, una minúscula y un carácter especial/);
 }
 cookie='nexoqx_session=invalid';
 assert.equal((await api('/v1/planner')).status,401);
 cookie='';
 const doctorCookie=await registerAndLogin('doctor','doctor@example.invalid');
 const clinicCookie=await registerAndLogin('clinic','clinic@example.invalid','hemovida');
 const otherClinic=await registerAndLogin('clinic','other-clinic@example.invalid','rio');
 const otherDoctor=await registerAndLogin('doctor','other-doctor@example.invalid');
 cookie=doctorCookie;
 const submitted=await api('/planner','POST',{...booking,date:'2099-02-08'});assert.equal(submitted.status,200);
 const submittedId=(await submitted.json()).id;

 const pdfPath='/v1/bookings/'+submittedId+'/pdf';
 const pdf=await api(pdfPath);
 assert.equal(pdf.status,200);
 assert.equal(pdf.headers.get('content-type'),'application/pdf');
 assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0,5).toString(),'%PDF-');
 assert.equal((await api('/v1/bookings/no-existe/pdf')).status,404);
 for(const foreign of [otherDoctor,otherClinic]){
  cookie=foreign;
  assert.equal((await api(pdfPath)).status,404);
 }
 cookie=doctorCookie;
 const flow=await (await api('/admin/dashboard')).json();
 assert.deepEqual(Object.keys(flow),['bookings']);
 assert.deepEqual(flow.bookings.map((b:any)=>b.id),[submittedId]);
 assert.equal((await api('/admin/dashboard','PATCH',{})).status,403);
 const inbox=async()=> (await (await api('/planner')).json()).notices.filter((n:any)=>n.booking===submittedId);
 const [receipt]=await inbox();assert.equal(receipt.seen,'0');
 assert.equal((await api('/planner','PATCH',{action:'read',id:receipt.id})).status,200);
 assert.equal((await inbox())[0].seen,'1');
 for(const other of [otherClinic,otherDoctor]){
  cookie=other;assert.deepEqual(await inbox(),[]);
  const board=await (await api('/admin/dashboard')).json();
  assert.ok(!(board.bookings??board.records).some((b:any)=>b.id===submittedId));
  if(other===otherClinic)assert.deepEqual(board.centers.map((c:any)=>c.id),['rio']);
  assert.equal((await api('/planner','PATCH',{action:'read',id:receipt.id})).status,404);
 }
 cookie=clinicCookie;
 assert.equal((await inbox())[0].seen,'0');
 const pending=(await (await api('/admin/dashboard')).json()).records.find((row:any)=>row.id===submittedId);
 assert.equal(pending.stage,'review');
 assert.ok((await (await api('/planner')).json()).notices.some((n:any)=>n.booking===submittedId));
 assert.equal((await api('/admin/dashboard','PATCH',{key:pending.key,expected:pending.status,stage:'approved'})).status,200);
 assert.equal((await inbox()).length,1);
 const adminLogin=await api('/auth/login','POST',{email:'superuser@example.invalid',password:pass});
 cookie=adminLogin.headers.get('set-cookie')!.split(';')[0];
 assert.equal((await inbox()).length,2);
 assert.ok((await inbox()).every((n:any)=>n.seen==='0'));

 const firstPage=await (await api('/v1/admin/access?page=1&limit=2')).json();
 assert.equal(firstPage.users.length,2);assert.equal(firstPage.hasNext,true);
 assert.equal((await api('/v1/admin/access?page=0')).status,400);
 assert.equal((await (await api('/v1/admin/access?q=other-doctor')).json()).users.length,1);
 const accounts=await (await api('/admin/access')).json();
 const target=accounts.users.find((u:any)=>u.email==='doctor@example.invalid');
 assert.equal((await api('/admin/access/'+target.id,'PUT',{tabs:['Configuración']})).status,400);
 assert.equal((await api('/admin/access/'+target.id,'PUT',{tabs:target.tabs.filter((t:string)=>t!=='Dashboard')})).status,200);
 cookie=doctorCookie;
 assert.equal((await api('/admin/dashboard')).status,403);
 assert.ok(!(await (await api('/session')).json()).user.tabs.includes('Dashboard'));
 const updated=await (await api('/planner')).json();
 assert.equal(updated.bookings.length,1);assert.equal(updated.bookings[0].status,'Confirmada');
 assert.ok(updated.notices.some((n:any)=>n.booking===submittedId));
 assert.ok(updated.notices.some((n:any)=>n.message.startsWith('Reserva aprobada')&&n.seen==='0'));
 assert.equal((await api('/admin/access')).status,403);
 const edit={...booking,id:submittedId,version:updated.bookings[0].version,date:'2099-02-09'};
 assert.equal((await api('/planner','PUT',{...edit,date:'2099-01-05'})).status,409);
 assert.equal((await api('/planner','PUT',edit)).status,200);
 const edited=(await (await api('/planner')).json()).bookings[0];
 assert.equal(edited.date,edit.date);assert.equal(edited.status,'En revisión');
 assert.equal((await api('/planner','DELETE',edit)).status,409);
 assert.equal((await api('/planner','DELETE',{id:submittedId,version:edited.version})).status,200);
 assert.equal((await (await api('/planner')).json()).bookings.length,0);
 assert.equal((await db.query('SELECT * FROM occupied WHERE booking=$1',[submittedId])).rowCount,0);

 assert.equal((await api('/v1/auth/logout','POST')).status,204);
 assert.equal((await api('/v1/planner')).status,401);

 for(let i=0;i<10;i++)assert.equal((await api('/v1/auth/login','POST',{email:'missing@example.invalid',password:pass})).status,401);
 assert.equal((await api('/v1/auth/login','POST',{email:'missing@example.invalid',password:pass})).status,429);
 }finally{server?.kill('SIGTERM');await db.end()}
});
