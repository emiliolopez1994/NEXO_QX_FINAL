import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import pg from 'pg';
import {hashPassword} from '../backend/services/auth-service';
import {passwordHint} from '../shared/password';

const url=process.env.TEST_DATABASE_URL;
if(!url||!new URL(url).pathname.endsWith('_test'))throw Error('Se requiere una base vacía de pruebas con sufijo _test.');
const db=new pg.Client({connectionString:url});
const origin='http://127.0.0.1:54002';
const password='Qa!'+crypto.randomUUID();
const browser=await chromium.launch({channel:'chrome',headless:true});
const server=spawn(process.execPath,['--import','tsx','backend/index.ts'],{
  env:{...process.env,DATABASE_URL:url,HOST:'127.0.0.1',PORT:'54002',APP_ORIGIN:origin,DEMO_SEED:'false',JWT_SECRET:crypto.randomUUID()+crypto.randomUUID()}
});
const page=await browser.newPage({viewport:{width:1366,height:860},serviceWorkers:'block'});
page.setDefaultTimeout(6000);
const errors:string[]=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,150))});
const button=(name:string)=>page.getByRole('button',{name,exact:true});
async function capture(name:string){
  await page.waitForTimeout(520);
  if(process.env.QA_SCREENSHOTS)await page.screenshot({path:'node_modules/'+name+'.png'});
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  assert.ok(overflow<=1,name+' desborda '+overflow+' px');
}
async function mobile(){await page.setViewportSize({width:390,height:844})}
async function desktop(){await page.setViewportSize({width:1366,height:860})}
async function login(role:string){
  await page.context().clearCookies();
  await page.goto(origin+'/dashboard',{waitUntil:'domcontentloaded'});
  await page.locator('#access-email').fill(role+'@example.invalid');
  await page.locator('#access-password').fill(password);
  await button('Ingresar').click();
  await button('Dashboard').click();
  await page.locator('.qx-board').waitFor();
  await capture(role);
  await mobile();await capture(role+'-mobile');await desktop();
}
try{
  await db.connect();
  assert.equal((await db.query("SELECT to_regclass('public.admin_users') AS existing")).rows[0].existing,null);
  await db.query(await readFile('database/01_schema.sql','utf8'));
  for(const role of ['superuser','clinic']){
    await db.query('INSERT INTO admin_users(id,email,name,password_hash,role,clinic_id) VALUES($1,$2,$3,$4,$5,$6)',
      [crypto.randomUUID(),role+'@example.invalid','Pruebas',hashPassword(password),role,role==='clinic'?'hemovida':null]);
  }
  for(let i=0;i<60;i++){
    if(server.exitCode!==null)throw Error('No se pudo iniciar el servidor de pruebas');
    try{if((await fetch(origin+'/api/v1/session')).ok)break}catch{}
    await delay(100);
  }
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await button('Ingresar').waitFor();
  await capture('login');await mobile();await capture('login-mobile');
  await button('Crear una cuenta').click();
  await page.locator('[name=name]').fill('Médico de prueba');
  await page.locator('#access-email').fill('doctor@example.invalid');
  await page.locator('#access-password').fill('no-valida');
  await button('Registrarme').click();
  assert.equal(await page.getByRole('alert').textContent(),passwordHint);
  await page.locator('#access-password').fill(password);
  await button('Registrarme').click();
  await button('Comparar').click();
  await page.locator('.cx-grid').waitFor();
  await capture('compare-mobile');
  await button('Más opciones').click();await page.locator('.mobile-links').getByText('Calendario').waitFor();await button('Más opciones').click();
  await desktop();await capture('compare');
  await page.locator('.cx-grid button').first().click();
  await button('Reservar opción seleccionada').click();
  for(let i=0;i<3;i++)await button('Continuar').click();
  await button('Enviar solicitud').click();
  await page.locator('.wizard').waitFor({state:'hidden'});
  await button('Dashboard').click();
  await page.locator('.review .qx-select').click();
  await page.locator('.qx-summary').waitFor();
  await capture('doctor');await mobile();await capture('doctor-mobile');await desktop();
  await login('clinic');
  await page.locator('.review .qx-eye').click();
  await page.locator('.qx-dialog select').first().selectOption('approved');
  await button('Confirmar cambio').click();
  await page.locator('.approved .qx-request').waitFor();
  await login('superuser');
  await page.locator('.approved .qx-request').waitFor();
  await login('doctor');
  await page.locator('.qx-upcoming').waitFor();
  await page.goto(new URL('../AUDITORIA.html',import.meta.url).href);
  assert.equal(await page.locator('article').count(),191);
  await page.locator('#state').selectOption('P');
  assert.equal(await page.locator('article:visible').count(),14);
  await capture('audit');
  assert.deepEqual(errors,[]);
  console.log('Chrome · registro, contraseña, comparación, reserva y tres paneles en móvil y escritorio verificados.');
}catch(e){
  console.log(await page.locator('body').innerText().then(t=>t.slice(0,700)),errors);
  throw e;
}finally{
  server.kill();await browser.close();await db.end();
}
