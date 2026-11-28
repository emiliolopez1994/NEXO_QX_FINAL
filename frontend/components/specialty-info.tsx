'use client';
import {ArrowLeft} from 'lucide-react';
import {hemovidaSpecialties} from '../../shared/hemovida-specialties';
import {leaveDetail} from './nexo-motion';
const descriptions:Record<string,string[]>={
 'cirugia-general':['La cirugía general se enfoca en la valoración y atención quirúrgica de distintas condiciones, especialmente del abdomen y los tejidos blandos.','La consulta permite revisar el motivo de atención y los antecedentes de cada persona.','El especialista orienta los siguientes pasos según la valoración individual.'],
 'cirugia-plastica':['La cirugía plástica comprende la atención reconstructiva y estética de diferentes zonas del cuerpo.','La valoración permite conversar sobre las necesidades y expectativas de cada persona.','El profesional explica las opciones y sus alcances según cada caso.'],
 ginecologia:['La ginecología se dedica al cuidado de la salud del sistema reproductor femenino.','La consulta es un espacio para hablar sobre síntomas, controles y necesidades de atención.','La orientación se adapta a la etapa de vida y los antecedentes de cada persona.'],
 urologia:['La urología atiende condiciones del sistema urinario y del aparato reproductor masculino.','La valoración comienza con la revisión de síntomas y antecedentes.','El especialista determina qué evaluación adicional puede ser necesaria.'],
 traumatologia:['La traumatología se ocupa de lesiones y condiciones de huesos, articulaciones, músculos y otros tejidos del movimiento.','La consulta permite valorar molestias, limitaciones y antecedentes de lesiones.','La atención se planifica según las necesidades de cada persona.'],
 otorrinolaringologia:['La otorrinolaringología se enfoca en la salud del oído, la nariz y la garganta.','En la consulta se revisan síntomas relacionados con estas áreas y sus antecedentes.','La valoración especializada orienta las opciones de atención.'],
 oftalmologia:['La oftalmología se dedica al cuidado de los ojos y la visión.','La consulta permite evaluar molestias visuales y necesidades de seguimiento.','El especialista orienta la atención según los hallazgos de la valoración.'],
 proctologia:['La proctología se enfoca en condiciones del recto y el ano.','La consulta ofrece un espacio para conversar sobre síntomas y antecedentes con privacidad.','La valoración individual permite definir los siguientes pasos de atención.']
};
export default function SpecialtyInfo({slug}:{slug:string}){const sp=hemovidaSpecialties.find(s=>s.slug===slug)!;return <article className="focused-detail specialty-only"><img className="specialty-only-image" src={'/hemovida/'+sp.image} alt={'Hemovida · '+sp.name}/><div className="specialty-only-copy"><h1>{sp.name}</h1>{descriptions[slug].map(text=><p key={text}>{text}</p>)}<a className="specialty-return" href="/clinicas/hemovida#hv-especialidades" onClick={leaveDetail}><ArrowLeft size={18}/> Regresar</a></div></article>}
