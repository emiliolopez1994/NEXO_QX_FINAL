import {useEffect, useState, type FormEvent} from 'react';
import {createRoot} from 'react-dom/client';
import {ArrowRight, Eye, EyeOff, Mail, ShieldCheck, LockKeyhole} from 'lucide-react';
import Nexo from './components/nexoqx';
import NexoBrand from './components/nexo-brand';
import PwaRegister from './components/pwa-register';
import {centers} from '../shared/catalog';
import {apiFetch} from './http';
import {passwordError,passwordHint} from '../shared/password';
import {type Role} from '../shared/roles';
import './globals.css';
import './login.css';

type Account = {id:string;clinicId:string|null;tabs:string[];name: string; role: Role};
const roleNames = {superuser:'Administración', coordinator:'Coordinación', viewer:'Consulta',doctor:'Doctor',clinic:'Clínica'};

function Login({account}: {account: Account | null}) {
  const [pending,setPending]=useState(false);
  const [warning,warn]=useState('');
  const [register,setRegister]=useState(false);
  const [role,setRole]=useState('doctor');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if(busy)return;
    if(register && passwordError(form.get('password'))){warn(passwordError(form.get('password')));event.currentTarget.querySelector<HTMLInputElement>('#access-password')?.focus();return}
    setBusy(true);setPending(false);
    setError('');
    try {
      if(register){
        const result=await apiFetch('/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(form))});
        if(!result.ok)throw Error((await result.json()).error);
        setRegister(false);warn('');setVisible(false);
        if((await result.json()).pending){setPending(true);setBusy(false);return}
      }
      const response = await apiFetch(account ? '/auth/logout' : '/auth/login', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({email:form.get('email'), password:form.get('password')}),
      });
      if (!response.ok) throw new Error((await response.json()).error || 'No se pudo completar el acceso.');
      location.replace('/');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Intenta nuevamente.');
      setBusy(false);
    }
  }
  return <main className="access-screen">
    <section className="access-visual">
      <div className="access-brand"><NexoBrand/></div>
      <div className="access-caption"><span>QUITO · ECUADOR</span><h2>Quirófanos<br/><em>a tu alcance</em></h2><p>Reserva tu quirófano en Quito en minutos.</p></div>
    </section>
    <section className="access-panel">
      <form className="access-form" onSubmit={submit}>
        <div className="access-lock"><ShieldCheck size={18} aria-hidden="true"/> Acceso seguro</div>
        <h1>{account ? 'Mi cuenta' : register?'Crear cuenta':'Iniciar sesión'}</h1>
        <p>{account ? account.name + ' · ' + roleNames[account.role] : 'Accede a tu espacio en Nexo QX.'}</p>
        {!account && <>
          {register && <><label>Nombre completo<input name="name" required maxLength={100} autoComplete="name"/></label><label>Tipo de cuenta<select name="role" value={role} onChange={e=>setRole(e.target.value)}><option value="doctor">Doctor</option><option value="clinic">Clínica</option></select></label>{role==='clinic'&&<><label>Clínica<select name="clinicId">{centers.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label></>}</>}
          <label htmlFor="access-email">Correo electrónico</label>
          <div className="access-password"><Mail size={18}/><input id="access-email" name="email" type="email" autoComplete="username" required maxLength={254} placeholder="nombre@correo.com"/></div>
          <label htmlFor="access-password">Contraseña</label>
          <div className="access-password">
            <LockKeyhole size={18}/><input id="access-password" placeholder={register?"Crea una contraseña":"Tu contraseña"} name="password" type={visible?'text':'password'} autoComplete={register?"new-password":"current-password"} aria-invalid={!!warning} aria-describedby={register?"password-help":undefined} onInvalid={()=>{if(register)warn(passwordHint)}} onBlur={e=>{if(register)warn(passwordError(e.currentTarget.value))}} onChange={e=>{if(register)warn(passwordError(e.currentTarget.value))}} required maxLength={256}/>
            <button type="button" aria-label={visible?'Ocultar contraseña':'Mostrar contraseña'} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={19}/>:<Eye size={19}/>}</button>
          </div>
        {register&&<p id="password-help" className={warning?'access-error':'access-help'} role={warning?'alert':undefined}>{warning||passwordHint}</p>}
        </>}
        {pending&&<p role="status">Cuenta creada. Administración debe verificar tu vínculo con la clínica antes del primer ingreso.</p>}
        {error && <p className="access-error" role="alert">{error}</p>}
        <button className="access-submit" disabled={busy}>{busy?'Procesando…':account?'Cerrar sesión':register?'Registrarme':'Ingresar'}<ArrowRight size={18} aria-hidden="true"/></button>
        {!account&&<div className="access-switch">{register?"¿Ya estás registrado?":"¿Primera vez en Nexo QX?"} <button className="access-return" type="button" disabled={busy} onClick={()=>{setPending(false);setRegister(!register);warn('');setVisible(false);setError('')}}>{register?'Ya tengo cuenta':'Crear una cuenta'}</button></div>}
        {account && <a className="access-return" href="/">Volver a Nexo QX</a>}
      </form>
    </section>
  </main>;
}

function App() {
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const pathname = location.pathname.replace(/\/$/, '') || '/';
  useEffect(() => {
    const controller = new AbortController();
    const update=()=>apiFetch('/session', {signal:controller.signal})
      .then(response => { if (!response.ok) throw new Error(); return response.json(); })
      .then(data => {setAccount(data.user ?? null);setFailed(false)})
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    void update();const timer=setInterval(update,15000);window.addEventListener('focus',update);return () => {controller.abort();clearInterval(timer);window.removeEventListener('focus',update)};
  }, []);
  if (failed) return <main className="access-status"><p role="alert">No se pudo comprobar la sesión.</p><button onClick={()=>location.reload()}>Reintentar</button></main>;
  if (account === undefined) return <main className="access-status" role="status">Comprobando sesión…</main>;
  if (!account || pathname === '/login') return <Login account={account}/>;
  if (pathname === '/') return <Nexo key={account.id+account.tabs.join('|')} account={account}/>;
  if (pathname === '/dashboard' && account.tabs.includes('Dashboard')) return <Nexo key={account.id+account.tabs.join('|')} account={account} initialDashboard/>;
  if (pathname === '/dashboard') return <main className="access-status"><h1>Acceso restringido</h1><a href="/">Volver a Nexo QX</a></main>;
  const clinic = pathname.match(/^\/clinicas\/([^/]+)(?:\/especialidades\/([^/]+))?$/);
  if (clinic && account.tabs.includes('Explorar') && centers.some(center=>center.id===clinic[1])) return <Nexo account={account} initialClinic={clinic[1]} initialSpecialty={clinic[2]||''}/>;
  return <main className="access-status"><h1>Página no encontrada</h1><a href="/">Volver a Nexo QX</a></main>;
}

createRoot(document.getElementById('root')!).render(<><App/><PwaRegister/></>);
