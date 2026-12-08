import type {SetEntry,WorkoutExercise} from '../types/workout';
import {readField,fieldCaption,segmentPatch,goalText,type ResolvedStage} from '../utils/exerciseMetrics';
import {conditionLabel,STAGE_PURPOSE} from '../utils/trainingStructure';
import {stageEntry,updateStageEntry,stageCompletionPatch} from '../utils/stageProgress';
import {metricInputClass} from './metricStyles';
export function StructuredStageLog({exercise,stages,entry,onChange,showLoads=true,recordParent=false}:{exercise:WorkoutExercise;stages:ResolvedStage[];entry:SetEntry;onChange?:(p:Partial<SetEntry>)=>void;showLoads?:boolean;recordParent?:boolean}){
 return <div className="space-y-2">{stages.map((stage,i)=>{
 const seg=stageEntry(entry,stage);
 return <div className="rounded-lg border border-stone-200 dark:border-zinc-800 p-2.5 space-y-2" key={stage.id}>
 <div className="flex justify-between items-start gap-2"><div><p className="text-xs font-medium">{i+1}. {stage.name}</p><p className="text-[10px] text-stone-500">{STAGE_PURPOSE[stage.purpose]} · {conditionLabel(stage.endCondition,exercise.prescription?.customFields)}{stage.recoverySeconds?' · Pausa '+stage.recoverySeconds+' s':''}</p></div>{onChange?<button type="button" aria-label={stage.name+(seg.completed?' concluída':' pendente')} aria-pressed={Boolean(seg.completed)} className={'min-h-11 px-3 rounded-lg border text-xs '+(seg.completed?'bg-teal-700 text-white':'')} onClick={()=>onChange(stageCompletionPatch(entry,stage,stages,!seg.completed,recordParent))}>{seg.completed?'✓ Feita':'Feita?'}</button>:showLoads&&seg.completed?<span className="text-xs text-teal-700">✓</span>:null}</div>
 {stage.note&&<p className="text-xs text-stone-500">{stage.note}</p>}
 <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{stage.resolvedFields.map(f=><label key={f.id} className="min-w-0 text-[10px] text-stone-500">{fieldCaption(f)}{goalText(f)&&<span className="block text-teal-700 dark:text-teal-300">Alvo: {goalText(f)}</span>}{onChange?<input className={metricInputClass} value={readField(seg,f)} aria-label={stage.name+', '+fieldCaption(f)} inputMode={f.kind==='text'?'text':f.kind==='integer'?'numeric':'decimal'} placeholder={f.unit||f.label} onChange={e=>onChange({segments:updateStageEntry(entry,stage,segmentPatch(seg,f,e.target.value))})}/>:<span className="block p-2 border rounded text-xs">{showLoads&&readField(seg,f)?readField(seg,f)+(f.unit?' '+f.unit:''):'—'}</span>}</label>)}</div>
 </div>;
 })}</div>;
}
