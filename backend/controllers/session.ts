import {getOperator, getUser} from '../middleware/auth';
export const dynamic='force-dynamic';
export async function GET(){
 const user = getUser();
 const account = user ? {id:user.userId,clinicId:user.clinicId,name:user.displayName, role:user.role,tabs:user.tabs} : null;
 return Response.json({user:account, admin:getOperator() ? account : null});
}
