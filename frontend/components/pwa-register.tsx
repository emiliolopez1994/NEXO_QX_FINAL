'use client';
import {useEffect} from 'react';
export default function PwaRegister(){
 useEffect(()=>{
  if(!('serviceWorker' in navigator)||!window.isSecureContext)return;
  const register=()=>{navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).catch(error=>console.warn('NEXO QX: no se pudo registrar el Service Worker.',error))};
  if(document.readyState==='complete')register();else window.addEventListener('load',register,{once:true});
  return()=>window.removeEventListener('load',register);
 },[]);
 return null;
}
