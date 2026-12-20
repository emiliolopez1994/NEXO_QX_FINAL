import {PDFDocument, StandardFonts, rgb} from 'pdf-lib';
import {centers,hm} from '../../shared/catalog';
import {stageOf,labels} from '../../shared/tracking-model';
import {pool} from '../config/database';
import type {Admin} from '../middleware/auth';

export async function bookingPdf(id:string,user:Admin){
  const {rows:[b]}=await pool.query(
    `SELECT center,room,date,start,minutes,procedure,status,total,doctor FROM bookings
     WHERE id=$1 AND seed='0' AND ($2 <> 'doctor' OR owner_id=$3)
     AND ($2 <> 'clinic' OR center=$4)`,[id,user.role,user.userId,user.clinicId]);
  if(!b)return null;
  const pdf=await PDFDocument.create();
  pdf.setTitle('Ficha de reserva | Nexo QX');
  const page=pdf.addPage([595,842]);
  const bold=await pdf.embedFont(StandardFonts.HelveticaBold);
  const body=await pdf.embedFont(StandardFonts.Helvetica);
  const navy=rgb(.04,.15,.29),teal=rgb(0,.45,.45);
  page.drawRectangle({x:0,y:710,width:595,height:132,color:navy});
  page.drawText('Nexo QX',{x:44,y:778,font:bold,size:28,color:rgb(1,1,1)});
  page.drawText('Ficha de reserva   /   Quito, Ecuador',{x:44,y:742,font:body,size:16,color:rgb(.59,.93,.92)});
  const fields=[
    ['Estado',labels[stageOf(b.status)]],['Procedimiento',b.procedure],['Solicitante',b.doctor],
    ['Clínica',centers.find(c=>c.id===b.center)?.name??b.center],['Sala',b.room],
    ['Fecha y hora',b.date+'   '+hm(+b.start)+'   (Quito)'],['Duración',b.minutes+' min'],
    ['Total','USD '+Number(b.total).toFixed(2)]
  ];
  fields.forEach(([label,value],index)=>{
    const y=653-index*65;
    page.drawText(label,{x:44,y,font:bold,size:12,color:teal});
    const line=String(value).normalize('NFC').replace(/[^ -~\u00a0-\u00ff]/g,'?');
    const size=Math.min(14,490/Math.max(1,body.widthOfTextAtSize(line,1)));
    page.drawText(line,{x:44,y:y-21,font:body,size,color:navy});
  });
  page.drawText('Estado al emitir la ficha. Consulta la agenda para verificar cambios posteriores.',{x:44,y:86,font:body,size:11,color:navy});
  return Buffer.from(await pdf.save());
}
