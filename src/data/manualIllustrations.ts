/** Exact-equipment, original schematic demos where all verified media libraries
 * lack the requested grip/prop. Never silently switch to EZ-bar, machine or dumbbell.
 * A schematic is not a photograph or a biomechanical certification.
 */
import type {EquipmentType} from '../types/workout';
import {mediaUrl} from './mediaBase';
type Schematic = {equipment:EquipmentType;positions:readonly string[]};
const ROOT=mediaUrl('/demonstracoes/manual-v1/');
const content:Readonly<Record<string,Schematic>>={
 'mobilidade-ombro-bastao':{
  equipment:'Bastão',
  positions:['mobilidade-ombro-bastao-0.svg','mobilidade-ombro-bastao-1.svg','mobilidade-ombro-bastao-2.svg']
 },
 'rosca-scott-barra-h':{
  equipment:'Barra H',
  positions:['rosca-scott-barra-h-0.svg','rosca-scott-barra-h-1.svg']
 }
};
export function manualSchematicFrames(id:string|null|undefined,equipment?:EquipmentType):string[]{
 if(!id)return [];
 const row=content[id];
 if(!row||row.equipment!==equipment)return [];
 return row.positions.map(file=>ROOT+file);
}
export const manualSchematicTemplateIds=Object.freeze(Object.keys(content));
