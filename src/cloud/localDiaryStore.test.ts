import test from 'node:test';
import assert from 'node:assert/strict';
import {validRecord,newestRecord,shouldPreservePreviousSnapshot,type LocalDiaryRecord} from './localDiaryStore';
import {DEFAULT_WORKOUT_PLAN} from '../data/defaultPlan';
import type {DiaryDocument} from '../types/diary';
const diary:DiaryDocument={schemaVersion:3,plan:DEFAULT_WORKOUT_PLAN,progress:{},sessions:[],measurements:[],archivedPlans:[],sessionDates:{},activeSplitId:DEFAULT_WORKOUT_PLAN.splits[0]?.id??''};
const record=(savedAt:number):LocalDiaryRecord=>({version:1,savedAt,diary});
test('journal recovery accepts only valid versioned per-account diary records',()=>{
 assert.equal(validRecord(record(1)),true);
 for(const x of [null,{}, {version:2,savedAt:1,diary},{version:1,savedAt:NaN,diary},{version:1,savedAt:1,diary:{}}])assert.equal(validRecord(x),false);
});
test('most recent valid snapshot wins if localStorage or IndexedDB fails or is stale',()=>{
 const old=record(1),fresh=record(2);
 assert.equal(newestRecord(old,fresh),fresh);
 assert.equal(newestRecord(fresh,old),fresh);
 assert.equal(newestRecord(null,fresh),fresh);
 assert.equal(newestRecord(fresh,{bad:true}),fresh);
 assert.equal(newestRecord(null,null),null);
});

test('keeps bounded recovery points on day change, plan change, and disappearing loads',()=>{
 const old=record(Date.parse('2026-12-08T10:00:00Z'));
 const newer={...old,savedAt:old.savedAt+1000};
 assert.equal(shouldPreservePreviousSnapshot(old,newer),false,'ordinary typing does not create unbounded versions');
 assert.equal(shouldPreservePreviousSnapshot(old,{...newer,savedAt:Date.parse('2026-12-15T10:00:00Z')}),true);
 assert.equal(shouldPreservePreviousSnapshot(old,{...newer,diary:{...old.diary,plan:{...old.diary.plan,id:'other'}}}),true);
 const draft={...old,diary:{...old.diary,progress:{x:{completedSets:[false],weightKg:'42',setEntries:[{completed:false,loadKg:'42',actualReps:''}]}}}};
 assert.equal(shouldPreservePreviousSnapshot(draft,{...newer,diary:old.diary}),true,'a stale cloud document must not erase the only previous draft copy');
 assert.equal(shouldPreservePreviousSnapshot(old,{...old}),false);
});
