import test from 'node:test';
import assert from 'node:assert/strict';
import type {LoggedExercise,WorkoutSession} from '../types/diary';
import {buildExerciseHistory} from './exerciseEvolution';
const row=(loadKg:string,actualReps:string,completed=true)=>({loadKg,actualReps,completed});
const exercise=(equipment='Barra'):LoggedExercise=>({exerciseId:'ex',name:'Supino',templateId:'supino',equipment,setsPlanned:3,setsCompleted:2,completedSets:[true,true,false],reps:'15',weightKg:'99',setEntries:[row('40','12'),row('50','8'),row('99','99',false)]});
const session=(id:string,date:string,ex:LoggedExercise,note?:string):WorkoutSession=>({id,date,finishedAt:date+'T12:00:00Z',splitId:'a',splitLabel:'A',planId:'p',exercises:[ex],completedSets:ex.setsCompleted,totalSets:3,note});
test('progress pairs the actual reps with the winning completed weight, excluding unfinished sets and drafts',()=>{
 const real=session('a','2026-12-01',exercise());
 const draft=session('d','2026-12-02',{...exercise(),weightKg:'999'},'Recuperado durante a mesclagem de dispositivos');
 const groups=buildExerciseHistory([real,draft]);
 assert.equal(groups.length,1);assert.equal(groups[0].points.length,1);
 const {metrics,...point}=groups[0].points[0];
 assert.equal(metrics.find(m=>m.label==="Carga")?.value,"50");
 assert.equal(metrics.find(m=>m.label==="Repetições")?.value,"20");
 assert.deepEqual(point,{sessionId:'a',date:'2026-12-01',finishedAt:'2026-12-01T12:00:00Z',splitId:'a',splitLabel:'A',sets:2,load:50,repsAtLoad:8,reps:12,seconds:null});
});
test('same catalog movement with other equipment is not merged; legacy reps remain unknown',()=>{
 const legacy={...exercise(),setEntries:undefined,weightKg:'20',setsCompleted:1,completedSets:[true,false,false]};
 const groups=buildExerciseHistory([session('a','2026-12-01',legacy),session('b','2026-12-02',exercise('Halteres'))]);
 assert.equal(groups.length,2);
 const old=groups.find(g=>g.equipment==='Barra')!.points[0];
 assert.equal(old.load,20);assert.equal(old.repsAtLoad,null);assert.equal(old.reps,null);
});
