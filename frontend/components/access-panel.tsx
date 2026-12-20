import {useEffect,useState} from 'react';
import {apiFetch} from '../http';
import {roleTabs,type Tab} from '../../shared/tabs';
import {centers} from '../../shared/catalog';
import {roles,type Role} from '../../shared/roles';

const profiles:Record<Role,[string,string,string]> = {
 superuser:['Administración','Toda la red','Gestiona reservas, Dashboard, tarifas, configuración y consulta los accesos.'],
 coordinator:['Coordinación','Toda la red','Gestiona reservas y revisa solicitudes desde el Dashboard.'],
 clinic:['Clínica','Clínica asignada','Gestiona las reservas de su clínica, recibe avisos y aprueba o rechaza solicitudes.'],
 doctor:['Doctor','Reservas propias','Consulta disponibilidad, crea, edita, cancela y elimina sus reservas. Recibe la decisión de la clínica.'],
 viewer:['Consulta','Toda la red','Consulta catálogo, agenda y reservas en modo lectura.'],
};
type Account = {id:string;tabs:Tab[];name:string;email:string;role:Role;clinic_id:string|null;active:boolean};
function TabSettings({user}:{user:Account}){
 const [selected,setSelected]=useState(user.tabs),[saved,setSaved]=useState(user.tabs),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 async function save(){
  setBusy(true);setMessage('');
  try{const r=await apiFetch('/admin/access/'+encodeURIComponent(user.id),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({tabs:selected})});
   if(!r.ok)throw Error('No se pudieron guardar los permisos.');
   const result=await r.json();setSaved(result.tabs);setSelected(result.tabs);setMessage('Permisos guardados.');
  }catch(e){setMessage((e as Error).message)}finally{setBusy(false)}
 }
 return <fieldset disabled={busy}><legend>Pestañas visibles para {user.name}</legend>
 {roleTabs(user.role).map(tab=><label key={tab}>{tab}<input type="checkbox" checked={selected.includes(tab)} onChange={e=>{setMessage('');setSelected(e.target.checked?[...selected,tab]:selected.filter(item=>item!==tab))}}/></label>)}
 <button className="primary" disabled={!selected.length||selected.length===saved.length&&selected.every(tab=>saved.includes(tab))} onClick={save}>Guardar permisos</button>
 <span role="status">{message}</span></fieldset>;
}
export default function AccessPanel(){
 const [page,setPage]=useState(1),[hasNext,next]=useState(false),[q,search]=useState('');
 const [users,setUsers]=useState<Account[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');

 async function activate(user:Account){
   const clinic=centers.find(c=>c.id===user.clinic_id)?.name;
   if(!clinic||!window.confirm('¿Verificaste que '+user.email+' representa a '+clinic+'? Obtendrá acceso a las reservas de esa institución.'))return;
   try{
     const response=await apiFetch('/admin/access/'+encodeURIComponent(user.id)+'/activate',{method:'PATCH'});
     if(!response.ok)throw Error('No se pudo activar la cuenta.');
     setUsers(list=>list.map(item=>item.id===user.id?{...item,active:true}:item));
   }catch(e){setError((e as Error).message)}
 }
 useEffect(()=>{
  const controller=new AbortController();
  setLoading(true);setError('');setUsers([]);next(false);
  apiFetch('/admin/access?page='+page+'&q='+encodeURIComponent(q),{signal:controller.signal}).then(async response=>{
   if(!response.ok)throw Error('No se pudieron consultar las cuentas.');
   const result=await response.json();if(!controller.signal.aborted){setUsers(result.users);next(result.hasNext)}
  }).catch(e=>{if(!controller.signal.aborted)setError(e.message)})
    .finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return ()=>controller.abort();
 },[page,q]);
 return <section><header className="pageheading"><h1>Roles y permisos</h1></header>
 <section className="settingspanel"><h2>Permisos por rol</h2>{roles.map(role=><p key={role}><strong>{profiles[role][0]} · {profiles[role][1]}</strong><br/>{profiles[role][2]}</p>)}</section>
 <section className="settingspanel"><h2>Cuentas registradas</h2><input type="search" aria-label="Buscar cuenta" placeholder="Nombre o correo" maxLength={100} value={q} onChange={e=>{search(e.target.value);setPage(1)}}/>{!loading&&!error&&!users.length&&<p>Sin resultados.</p>}{loading&&<p role="status">Cargando cuentas…</p>}{error&&<p role="alert">{error}</p>}
 {users.map(user=><article key={user.email}><strong>{user.name}</strong> · {user.email}<p>{profiles[user.role]?.[0]??user.role} · {centers.find(c=>c.id===user.clinic_id)?.name??profiles[user.role]?.[1]} · {user.active?'Activa':'Desactivada'}</p>{user.role==='clinic'&&!user.active&&<button className="primary" onClick={()=>activate(user)}>Verificar y activar clínica</button>}{user.role!=='superuser'&&<TabSettings user={user}/>}</article>)}<div className="qx-pages"><button disabled={loading||page===1} onClick={()=>setPage(page-1)}>Anterior</button>Página {page}<button disabled={loading||!hasNext} onClick={()=>setPage(page+1)}>Siguiente</button></div></section></section>;
}
