import type {BodyMeasurement} from '../types/diary';

export const measurementFields = [
 {key:'weightKg',label:'Peso corporal',unit:'kg'},
 {key:'waistCm',label:'Cintura',unit:'cm'},
 {key:'chestCm',label:'Peitoral',unit:'cm'},
 {key:'hipsCm',label:'Quadril',unit:'cm'},
 {key:'armCm',label:'Braço',unit:'cm'},
 {key:'shoulderCm',label:'Ombros',unit:'cm'}
] as const;

export type MeasurementTrend={key:(typeof measurementFields)[number]['key'];label:string;unit:string;from:number;to:number;delta:number;fromDate:string;toDate:string};

/** Pure, conservative comparison of only genuine measurements on different dates.
 * Never interpret delta as fat/muscle gain, and never combine different fields.
 */
export function measurementTrends(measurements:readonly BodyMeasurement[]):MeasurementTrend[]{
 const dated=measurements.filter(m=>/^\d{4}-\d{2}-\d{2}$/.test(m.date))
   .sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 return measurementFields.flatMap(({key,label,unit})=>{
  const rows=dated.filter(m=>typeof m[key]==='number'&&Number.isFinite(m[key])&&Number(m[key])>0);
  if(rows.length<2)return [];
  const first=rows[0];
  const last=[...rows].reverse().find(m=>m.date!==first.date);
  if(!last)return [];
  const from=first[key]!,to=last[key]!;
  // Avoid spurious floating precision in change display, keep stored values untouched.
  const delta=Math.round((to-from)*100)/100;
  return [{key,label,unit,from,to,delta,fromDate:first.date,toDate:last.date}];
 });
}
