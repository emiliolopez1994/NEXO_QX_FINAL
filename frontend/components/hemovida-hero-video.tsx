'use client';
import {useEffect,useRef,useState} from 'react';
import {Pause,Play,Volume2,VolumeX} from 'lucide-react';
export default function HemovidaHeroVideo(){
 const ref=useRef<HTMLVideoElement>(null);
 const [playing,setPlaying]=useState(false);
 const [muted,setMuted]=useState(true);
 useEffect(()=>{
  const video=ref.current;if(!video)return;
  const preference=matchMedia('(prefers-reduced-motion: reduce)');
  if(!preference.matches)void video.play().catch(()=>{});
  const changed=()=>{if(preference.matches)video.pause()};
  preference.addEventListener('change',changed);
  return()=>preference.removeEventListener('change',changed);
 },[]);
 return <div className="hv-video-frame">
  <video ref={ref} src="/hemovida/hemovida-horizontal.mp4" poster="/clinics/hemovida-recepcion.jpg" muted={muted} loop playsInline preload="metadata" onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} aria-label="Video de presentación de Clínica Hemovida"/>
  <div className="hv-video-controls">
   <button type="button" aria-label={playing?'Pausar video':'Reproducir video'} onClick={()=>{const video=ref.current;if(video){if(video.paused)void video.play().catch(()=>{});else video.pause()}}}>{playing?<Pause size={18}/>:<Play size={18}/>}</button>
   <button type="button" aria-label={muted?'Activar sonido':'Silenciar video'} onClick={()=>setMuted(!muted)}>{muted?<VolumeX size={18}/>:<Volume2 size={18}/>}</button>
  </div>
 </div>
}
