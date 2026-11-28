import {AsyncLocalStorage} from 'node:async_hooks';
import {createHash} from 'node:crypto';
import {pool} from '../config/database';
export type Admin={userId:string;displayName:string;role:string};
export const context=new AsyncLocalStorage<{admin:Admin|null}>();
export async function getAdmin(){const a=context.getStore()?.admin;return a?.role==='superuser'?a:null}
export function tokenHash(token:string){return createHash('sha256').update(token).digest('hex')}
export async function authenticate(cookie:string|undefined):Promise<Admin|null>{
 const token=cookie?.split(';').map(v=>v.trim()).find(v=>v.startsWith('nexoqx_session='))?.split('=')[1];if(!token)return null;
 const {rows}=await pool.query('SELECT a.id,a.name,a.role FROM admin_sessions s JOIN admin_users a ON a.id=s.admin_id WHERE s.token_hash=$1 AND s.expires_at>NOW() AND a.active=true',[tokenHash(token)]);
 return rows[0]?{userId:rows[0].id,displayName:rows[0].name,role:rows[0].role}:null;
}
