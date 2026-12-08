import type {SetEntry,SetSegment} from '../types/workout';
import type {ResolvedStage} from './exerciseMetrics';
export function stageEntry(entry:SetEntry,stage:ResolvedStage):SetSegment{
 return entry.segments?.find(s=>s.stageId===stage.id)??{stageId:stage.id,loadKg:'',actualReps:''};
}
export function updateStageEntry(entry:SetEntry,stage:ResolvedStage,next:SetSegment):SetSegment[]{
 const existing=entry.segments??[];
 const index=existing.findIndex(s=>s.stageId===stage.id);
 const replacement={...next,stageId:stage.id};
 if(index<0)return [...existing,replacement];
 return existing.map((s,i)=>i===index?replacement:s);
}
export function stageCompletionPatch(entry:SetEntry,stage:ResolvedStage,stages:ResolvedStage[]):Partial<SetEntry>{
 const segments=updateStageEntry(entry,stage,{...stageEntry(entry,stage),completed:true});
 return {segments,completed:stages.every(s=>segments.some(v=>v.stageId===s.id&&v.completed))};
}
