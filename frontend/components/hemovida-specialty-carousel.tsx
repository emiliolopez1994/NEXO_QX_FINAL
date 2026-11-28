'use client';
import {useRef,useState} from 'react';
import {ArrowUpRight,ChevronLeft,ChevronRight} from 'lucide-react';
import {hemovidaSpecialties} from '../../shared/hemovida-specialties';
export default function HemovidaSpecialtyCarousel(){
 const track=useRef<HTMLDivElement>(null);
 const [page,setPage]=useState(0);
 const groups=Array.from({length:Math.ceil(hemovidaSpecialties.length/4)},(_,i)=>hemovidaSpecialties.slice(i*4,i*4+4));
 function go(next:number){const el=track.current;if(!el)return;el.scrollTo({left:next*el.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
 return <div className="hv-specialty-carousel" role="region" aria-label="Especialidades de Hemovida">
  <div className="hv-specialty-track" ref={track} onScroll={()=>{const el=track.current;if(el)setPage(Math.round(el.scrollLeft/el.clientWidth))}}>
   {groups.map((group,g)=><div className="hv-specialty-page" key={g} role="group" aria-label={`Especialidades ${g*4+1} a ${Math.min(g*4+4,hemovidaSpecialties.length)}`}>
    {group.map((sp,i)=><a className="hv-specialtycard" href={'/clinicas/hemovida/especialidades/'+sp.slug} key={sp.slug}><div className="hv-cardphoto"><img src={'/hemovida/'+sp.image} alt={'Equipo e instalaciones de Hemovida · '+sp.name} loading="lazy"/><span className="hv-cardnumber">{String(g*4+i+1).padStart(2,'0')}</span><span className="hv-cardarrow"><ArrowUpRight size={22}/></span></div><div className="hv-cardcopy"><span>{sp.tag}</span><h3>{sp.name}</h3><p>{sp.intro}</p><strong>Conocer más <ArrowUpRight size={15}/></strong></div></a>)}
   </div>)}
  </div>
  <div className="hv-specialty-navigation"><button type="button" aria-label="Especialidades anteriores" disabled={page===0} onClick={()=>go(page-1)}><ChevronLeft size={20}/></button><div className="hv-specialty-scrollbar" aria-label="Grupos de especialidades">{groups.map((_,i)=><button key={i} type="button" className={page===i?'active':''} aria-label={`Ver especialidades ${i*4+1} a ${Math.min(i*4+4,hemovidaSpecialties.length)}`} aria-current={page===i?'true':undefined} onClick={()=>go(i)}/>)}</div><span aria-live="polite">{page*4+1}–{Math.min(page*4+4,hemovidaSpecialties.length)} / {hemovidaSpecialties.length}</span><button type="button" aria-label="Más especialidades" disabled={page===groups.length-1} onClick={()=>go(page+1)}><ChevronRight size={20}/></button></div>
 </div>
}
