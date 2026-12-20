import type {Role} from './roles';

export const tabs = ['Explorar','Comparar','Mis reservas','Calendario','Notificaciones','Dashboard','Configuración','Roles y permisos'] as const;
export type Tab = typeof tabs[number];
export function roleTabs(role:Role):Tab[] {
 return tabs.filter(tab=>{
  if(tab==='Configuración'||tab==='Roles y permisos') return role==='superuser';
  if(tab==='Dashboard') return role!=='viewer';
  return true;
 });
}
export function visibleTabs(role:Role,override:unknown):Tab[] {
 const allowed=roleTabs(role);
 return role==='superuser'||!Array.isArray(override)?allowed:allowed.filter(tab=>override.includes(tab));
}
