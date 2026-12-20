import {centers, defaults, price} from './catalog';
import {availableStarts} from './availability';

export type Center = typeof centers[number];
export function compareCenters(list:Center[], slots:Parameters<typeof availableStarts>[0],
    config:typeof defaults, day:string, minutes:number, now=Date.now()) {
  return list.map(center=>{
    const first = Array.from({length:center.rooms},(_,index)=>({
      room:index+1,
      start:availableStarts(slots,center.id,index+1,day,minutes,config.turnover,now)[0]
    })).filter(option=>option.start!==undefined).sort((a,b)=>a.start-b.start)[0];
    return {center, first, total:price(center.id,minutes,[],config).total as number};
  });
}
export function bestOption(options:ReturnType<typeof compareCenters>,clinicId?:string|null) {
  return options.filter(o=>o.first && (!clinicId||o.center.id===clinicId))
    .sort((a,b)=>a.total-b.total||a.first.start-b.first.start)[0];
}
