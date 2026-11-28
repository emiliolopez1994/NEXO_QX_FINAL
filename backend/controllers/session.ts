import {getAdmin} from '../middleware/auth';
export const dynamic='force-dynamic';
export async function GET(){const admin=await getAdmin();return Response.json({admin:admin?{name:admin.displayName}:null},{headers:{'Cache-Control':'private, no-store'}})}
