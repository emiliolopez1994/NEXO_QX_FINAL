import {useState} from 'react';
import {Bed,CalendarDays,Clock,MapPin,Monitor,Scale,Star,Stethoscope,Tag,Check,Settings2} from 'lucide-react';
import {centers,defaults,hm,procedures,today} from '../../shared/catalog';
import {bestOption,compareCenters,type Center} from '../../shared/comparison';
import './comparison.css';

type Props={
  data:{config:typeof defaults;slots?:any[];bookings:any[]};
  selected:string[]; canBook:boolean; clinicId?:string|null;
  onReserve:(c:Center,pid:string,minutes:number,day:string,room:number,start:number)=>void;
};
function initialDay(){
  const day=today();
  return Date.now()<Date.parse(day+'T17:00:00-05:00') ? day :
    new Date(Date.parse(day+'T12:00:00Z')+86400000).toISOString().slice(0,10);
}
export default function Comparison({data,selected,canBook,clinicId,onReserve}:Props){
  const [ids,show]=useState(()=>selected.length>=2?selected:
    [...new Set([...selected,...(clinicId?[clinicId]:[]),...centers.map(c=>c.id)])].slice(0,3));
  const [day,setDay]=useState(initialDay), [pid,setPid]=useState('cole');
  const [duration,adjust]=useState(0),[choice,select]=useState('');
  const proc=procedures.find(p=>p.id===pid)!;
  const minutes=duration||data.config.procedures[pid];
  const options=compareCenters(ids.map(id=>centers.find(c=>c.id===id)!),data.slots??data.bookings,data.config,day,minutes);
  const best=bestOption(options,clinicId);
  const current=choice?options.find(o=>o.center.id===choice):best;
  const valid=day>=today()&&!!day;
  const rows=[
    {label:'Precio desde',Icon:Tag,cell:(o:typeof options[number])=><strong className="cx-price">${o.total.toLocaleString('es-EC',{maximumFractionDigits:2})}</strong>},
    {label:'Disponibilidad',Icon:CalendarDays,cell:(o:typeof options[number])=>clinicId&&clinicId!==o.center.id?'Solo catálogo':valid&&o.first?<span className="cx-slot"><Clock size={14}/> {hm(o.first.start)}</span>:'Sin horario'},
    {label:'Especialidad',Icon:Stethoscope,cell:()=>proc.specialty},
    {label:'Equipamiento',Icon:Monitor,cell:(o:typeof options[number])=>o.center.id==='hemovida'?'Laparoscopia':'Por confirmar'},
    {label:'Hospitalización',Icon:Bed,cell:(o:typeof options[number])=>['rio','austral'].includes(o.center.id)?'Servicio hospitalario':'Por confirmar'},
    {label:'Valoración',Icon:Star,cell:()=><span className="cx-rating">Sin reseñas</span>}
  ];
  return <section className="cx-compare">
    <div className="cx-title"><i><Scale/></i><div><h1>Comparar opciones</h1><p>Elige el quirófano para tu procedimiento.</p></div></div>
    <div className="cx-controls">
      <label><Stethoscope/><select aria-label="Procedimiento" value={pid} onChange={e=>{setPid(e.target.value);adjust(0);select('')}}>{procedures.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>
      <span><MapPin/>Quito</span>
      <label><CalendarDays/><input type="date" aria-label="Fecha de reserva" min={today()} value={day} onChange={e=>{setDay(e.target.value);select('')}}/></label>
    </div>
    <details className="cx-edit"><summary><Settings2 size={16}/> Ajustar clínicas y duración · {minutes} min</summary>
      <div>{centers.map(c=><label key={c.id}><input type="checkbox" checked={ids.includes(c.id)}
        disabled={ids.includes(c.id)?ids.length<=2:ids.length>=3}
        onChange={()=>{show(ids.includes(c.id)?ids.filter(id=>id!==c.id):[...ids,c.id]);select('')}}/>{c.name}</label>)}
        <select aria-label="Duración en minutos" value={minutes} onChange={e=>{adjust(+e.target.value);select('')}}>
          {Array.from({length:16},(_,i)=><option key={i} value={(i+1)*30}>{(i+1)*30} min</option>)}
        </select>
      </div><p>Elige dos o tres clínicas. Desmarca una para cambiarla por otra.</p>
    </details>
    <table className="cx-grid">
      <thead><tr><td/>{options.map(o=><th key={o.center.id} scope="col" className={current===o?'chosen':''}>
        {best===o&&valid&&<span className="cx-best"><Star size={11} fill="currentColor"/> Mejor opción</span>}
        <button type="button" aria-pressed={current===o} disabled={!!clinicId&&clinicId!==o.center.id} onClick={()=>select(o.center.id)}>
          <img src={o.center.id==='hemovida'?'/hemovida/real-quirofano-equipo.jpg':o.center.images[0]} alt=""/>
          <strong>{o.center.name}</strong><small>{current===o?<Check size={13}/>:<MapPin size={12}/>} {o.center.city}</small>
        </button>
      </th>)}</tr></thead>
      <tbody>{rows.map(({label,Icon,cell})=><tr key={label}><th scope="row"><span><Icon/>{label}</span></th>
        {options.map(o=><td className={current===o?'chosen':''} key={o.center.id}>{cell(o)}</td>)}</tr>)}</tbody>
    </table>
    <p className="cx-note" role="status">{!valid?'Elige una fecha desde hoy.':!best?'Sin horarios disponibles para esta fecha. Prueba con otro día.':
      !current?.first?'Esta clínica no tiene horarios libres. Elige otra opción.':
      'Mejor opción por precio y luego por horario. Tarifa de sala sin extras. Confirma los servicios con la clínica.'}</p>
    {canBook&&<button className="cx-book" disabled={!valid||!current?.first}
      onClick={()=>{if(current?.first)onReserve(current.center,pid,minutes,day,current.first.room,current.first.start)}}>
      <CalendarDays size={20}/>Reservar opción seleccionada
    </button>}
  </section>
}
