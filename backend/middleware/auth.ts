import {AsyncLocalStorage} from 'node:async_hooks';
import {createHash} from 'node:crypto';
import {pool} from '../config/database';
import jwt from 'jsonwebtoken';
import {canOperate, isRole, type Role} from '../../shared/roles';
import {visibleTabs,type Tab} from '../../shared/tabs';
export type Admin={userId:string;displayName:string;role:Role;clinicId:string|null;tabs:Tab[]};
export const context=new AsyncLocalStorage<{admin:Admin|null}>();
export const getUser = () => context.getStore()?.admin ?? null;
export async function getAdmin(){const a=getUser();return a?.role==='superuser'?a:null}
export const getOperator = () => { const user = getUser(); return canOperate(user?.role) ? user : null; };
export function tokenHash(token:string){return createHash('sha256').update(token).digest('hex')}
export const sessionToken = (cookie?: string) => cookie?.split(';').map(value => value.trim()).find(value => value.startsWith('nexoqx_session='))?.slice('nexoqx_session='.length);
export const sessionSeconds = 8 * 60 * 60;
const issuer = 'nexo-qx';
const audience = 'nexo-qx-web';
function signingKey() {
 const secret = process.env.JWT_SECRET;
 if (!secret || Buffer.byteLength(secret) < 32) throw new Error('Configura JWT_SECRET con al menos 32 bytes aleatorios.');
 return secret;
}
export function issueToken(userId: string) {
 return jwt.sign({}, signingKey(), {algorithm:'HS256', issuer, audience, subject:userId, jwtid:crypto.randomUUID(), expiresIn:sessionSeconds});
}
export async function authenticate(cookie:string|undefined):Promise<Admin|null>{
 const token=sessionToken(cookie);if(!token)return null;
 const secret = signingKey();
 let subject: string;
 try {
  const claims = jwt.verify(token, secret, {algorithms:['HS256'], issuer, audience});
  if (typeof claims === 'string' || !claims.sub || !claims.exp || !claims.jti) return null;
  subject = claims.sub;
 } catch { return null; }
 const {rows}=await pool.query('SELECT a.id,a.name,a.role,a.clinic_id,a.visible_tabs FROM admin_sessions s JOIN admin_users a ON a.id=s.admin_id WHERE s.token_hash=$1 AND a.id=$2 AND s.expires_at>NOW() AND a.active=true',[tokenHash(token),subject]);
 return isRole(rows[0]?.role)?{userId:rows[0].id,displayName:rows[0].name,role:rows[0].role,clinicId:rows[0].clinic_id,tabs:visibleTabs(rows[0].role,rows[0].visible_tabs)}:null;
}
