"use client";
import {useEffect,useState} from 'react';
import {ChevronLeft,ChevronRight,Pause,Play} from 'lucide-react';
import {centers} from '../../shared/catalog';
export default function ClinicShowcase(){
 const [index,I]=useState(0),[paused,P]=useState(false),[hover,H]=useState(false);
 useEffect(()=>{if(paused||hover||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const timer=setInterval(()=>I(n=>(n+1)%centers.length),7000);return()=>clearInterval(timer)},[paused,hover,index]);
 return <section className="cinema" aria-label="Clínicas destacadas" aria-roledescription="carrusel" onMouseEnter={()=>H(true)} onMouseLeave={()=>H(false)} onFocusCapture={()=>H(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))H(false)}}>
 <div className="cinemaScreen">{centers.map((c,i)=><a key={c.id} href={'/clinicas/'+c.id} className={'cinemaSlide '+(index===i?'active':'')} aria-label={'Conocer '+c.name} aria-hidden={index!==i} tabIndex={index===i?0:-1}><img src={c.images[0]} alt={c.name}/></a>)}
 <div className="cinemaControls"><button aria-label="Clínica anterior" onClick={()=>I((index+centers.length-1)%centers.length)}><ChevronLeft size={20}/></button><button aria-label={paused?'Reanudar carrusel':'Pausar carrusel'} onClick={()=>P(!paused)}>{paused?<Play size={16}/>:<Pause size={16}/>}</button><button aria-label="Clínica siguiente" onClick={()=>I((index+1)%centers.length)}><ChevronRight size={20}/></button></div></div>
 <div className="cinemaRail">{centers.map((c,i)=><button key={c.id} className={index===i?'selected':''} aria-label={'Mostrar '+c.name} aria-pressed={index===i} onClick={()=>I(i)}><img src={c.images[0]} alt={c.name}/></button>)}</div>
 </section>
}
