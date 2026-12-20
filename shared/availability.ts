import {centers,hm} from './catalog';
// Starts must fit the complete operation and preparation, per room, in Ecuador time.
export function availableStarts(bookings:any[],center:string,room:number,date:string,minutes:number,turnover:number,now=Date.now()){
 return Array.from({length:24},(_,i)=>480+i*30).filter(start=>{
 if(start+minutes+turnover>1200||new Date(date+'T'+hm(start)+':00-05:00').getTime()<now)return false;
 return !bookings.some(b=>{if(b.center!==center||+b.room!==room||b.date!==date||['Cancelada','Rechazada'].includes(b.status))return false;let prep=turnover;try{prep=Number(JSON.parse(b.breakdown).turnover)||0}catch{}return start<+b.start + +b.minutes+prep&&start+minutes+turnover>+b.start})
 });
}
export function todayCapacity(bookings:any[],date:string,turnover:number,now=Date.now()){
 return centers.reduce((count,c)=>count+Array.from({length:c.rooms},(_,i)=>availableStarts(bookings,c.id,i+1,date,30,turnover,now).length>0?1:0).reduce((a:number,b:number)=>a+b,0),0);
}
