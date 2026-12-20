import {env} from '../config/database';
import {getUser} from '../middleware/auth';

// The event and its recipients are inserted inside the booking transaction.
export function bookingNotice(center:string, booking:string, message:string, owner:string|null, decision=false) {
 const includeClinic = !decision && getUser()?.role !== 'clinic';
 return env.DB.prepare(`
   WITH event AS (
     INSERT INTO notices(id,center,booking,message,created,routed)
     VALUES (?,?,?,?,?,TRUE) RETURNING id
   )
   INSERT INTO notice_inbox(notice_id,user_id)
   SELECT event.id,u.id FROM event CROSS JOIN admin_users u
   WHERE u.active AND (
     u.role='superuser'
     OR (u.role='doctor' AND u.id=?)
     OR (u.role='clinic' AND u.clinic_id=? AND ?::boolean)
   )
 `).bind(crypto.randomUUID(),center,booking,message,new Date().toISOString(),owner,center,includeClinic);
}
