import {useCallback,useEffect,useRef,useState} from 'react';
import {CalendarDays,CheckCircle2,Clock3,FileText,MinusCircle,RefreshCw,Search,XCircle} from 'lucide-react';
import {stageOf,labels,stages} from '../../shared/tracking-model';
import {apiFetch} from '../http';
import {Badge,date,money,Empty} from './dashboard-parts';

type Booking={id:string;procedure:string;clinic:string;date:string;time:string;status:string;room:number;minutes:number;total:number};
const icons=[FileText,Clock3,CheckCircle2,XCircle,MinusCircle];

export default function DoctorFlow(){
  const [rows,setRows]=useState<Booking[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(true);
  const [query,search]=useState(''),[day,setDay]=useState(''),[stage,filter]=useState(''),[selected,select]=useState('');
  const request=useRef(0);
  const refresh=useCallback(async()=>{
    const id=++request.current;
    setLoading(true);
    try{
      const response=await apiFetch('/admin/dashboard');
      if(!response.ok)throw Error('No se pudo consultar tu flujo de reservas.');
      const data=await response.json();
      if(id===request.current){setRows(data.bookings);setError('')}
    }catch(e){if(id===request.current){setRows([]);setError((e as Error).message)}}
    finally{if(id===request.current)setLoading(false)}
  },[]);
  useEffect(()=>{
    void refresh();
    const timer=setInterval(()=>{if(!document.hidden)void refresh()},15000);
    return ()=>{request.current++;clearInterval(timer)};
  },[refresh]);
  const bookings=rows.filter(b=>(!day||b.date===day)&&
    (b.procedure+' '+b.clinic).toLowerCase().includes(query.trim().toLowerCase()));
  const upcoming=rows.filter(b=>stageOf(b.status)==='approved'&&Date.parse(b.date+'T'+b.time+':00-05:00')>=Date.now())
    .sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0];
  const visible=bookings.filter(b=>!stage||stageOf(b.status)===stage);
  const detail=visible.find(b=>b.id===selected);
  return <div className="nexo-dashboard doctor-dashboard">
    <div className="qx-heading"><div><span className="qx-overline">Mi agenda quirúrgica</span>
      <h1>Mi flujo de reservas</h1><p>Consulta tus solicitudes y la respuesta de cada clínica.</p></div>
      <button className="qx-primary" disabled={loading} onClick={refresh}><RefreshCw size={16}/>{loading?'Actualizando…':'Actualizar'}</button>
    </div>
    {error?<p role="alert" className="qx-error">{error}</p>:<>
      {upcoming&&<button className="qx-upcoming" onClick={()=>{search('');filter('');setDay('');select(upcoming.id)}}>
        <CalendarDays/><span><small>Próxima reserva aprobada</small><strong>{upcoming.procedure} · {upcoming.clinic}</strong></span>
        <span>{date(upcoming.date)} · {upcoming.time}</span>
      </button>}
      <section className="qx-metrics" aria-label="Filtrar por estado">{stages.map((s,i)=>{
        const Icon=icons[i];
        return <button key={s} aria-pressed={stage===s} onClick={()=>filter(stage===s?'':s)}>
          <span className={'qx-metric-icon tone-'+(i+2)}><Icon size={20}/></span>
          <span><strong>{bookings.filter(b=>stageOf(b.status)===s).length}</strong>{labels[s]}</span>
        </button>
      })}</section>
      <section className="qx-flow">
        <div className="qx-board-toolbar"><h2>Mis solicitudes ({visible.length})</h2>
          <div className="qx-filters"><div className="qx-search"><Search size={16}/><input type="search" aria-label="Buscar procedimiento o clínica" placeholder="Procedimiento o clínica" value={query} onChange={e=>search(e.target.value)}/></div>
          <input type="date" aria-label="Fecha programada" value={day} onChange={e=>setDay(e.target.value)}/>
          <select aria-label="Filtrar por estado" value={stage} onChange={e=>filter(e.target.value)}><option value="">Todos los estados</option>{stages.map(s=><option value={s} key={s}>{labels[s]}</option>)}</select></div>
        </div>
        {(day||stage||query)&&<div className="qx-filter-result"><button onClick={()=>{setDay('');filter('');search('')}}>Limpiar filtros</button></div>}
        {detail&&<section className="qx-summary" aria-live="polite"><Badge stage={stageOf(detail.status)}/>
          <div><h2>{detail.procedure}</h2>{date(detail.date)} · {detail.time} · {detail.minutes} min</div>
          <div>{detail.clinic} · Sala {detail.room}<br/>Total de la reserva · {money(detail.total)}</div>
          <button onClick={()=>select('')}>Cerrar detalle</button>
        </section>}
        {!visible.length?<Empty>{loading?'Cargando reservas…':rows.length?'No hay reservas para estos filtros.':'Aún no has solicitado una reserva.'}</Empty>:
          <div className={'qx-board'+(stage?' single':'')}>{stages.filter(s=>!stage||stage===s).map(s=>{
            const group=visible.filter(b=>stageOf(b.status)===s);
            return <section className={'qx-column '+s} key={s}><h3><span>{labels[s]}</span><b>{group.length}</b></h3>
              <div className="qx-column-body">{group.map(b=><article key={b.id} className={'qx-request '+(detail===b?'selected':'')}>
                <button className="qx-select" aria-expanded={detail===b} onClick={()=>select(detail===b?'':b.id)}>
                  <strong>{b.procedure}</strong><span>{b.clinic}</span>
                  <span><CalendarDays size={14}/>{date(b.date)} · {b.time}</span><span className="qx-secondary">Sala {b.room} · {b.minutes} min</span>
                </button></article>)}{!group.length&&<Empty>Sin solicitudes</Empty>}</div></section>
          })}</div>}
      </section>
    </>}
  </div>;
}
