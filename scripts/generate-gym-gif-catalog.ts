import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {CURATED_GYM_LINKS} from '../src/data/gymGifCatalog';
import {EXERCISE_CATALOG} from '../src/data/exerciseCatalog';
import {convertOpenExercise} from '../src/data/extendedCatalog';
import {EXTENDED_CATALOG_URL,PTBR_CATALOG_URL} from '../src/data/catalogSources';
const base='https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0';
const json=async(url:string)=>{const r=await fetch(url,{signal:AbortSignal.timeout(30000)});assert.ok(r.ok,url+' '+r.status);return r.json()};
const [en,es,free,pt,tree]=await Promise.all([
 json(base+'/api/en/exercises.json'),json(base+'/api/es/exercises.json'),json(EXTENDED_CATALOG_URL),json(PTBR_CATALOG_URL),
 json('https://api.github.com/repos/JahelCuadrado/ExerciseGymGifsDB/git/trees/v1.1.0?recursive=1')
]);
const paths=new Set<string>(tree.tree.filter((x:any)=>x.type==='blob'&&x.path.endsWith('.gif')).map((x:any)=>x.path));
assert.equal(tree.truncated,false);assert.equal(paths.size,1323);assert.equal(en.exercises.length,paths.size);
const ptMap=new Map(pt.map((x:any)=>[x.id,x]));
const photos=free.map((x:any)=>convertOpenExercise(x,ptMap.get(x.id) as any)).filter(Boolean);
const norm=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const sourceEq:Record<string,string>={barbell:'Barra',dumbbell:'Halteres',cable:'Polia',machine:'Máquina',sled:'Máquina',lever:'Máquina',bodyweight:'Peso corporal',band:'Acessório',kettlebell:'Kettlebell',smith:'Smith','ez-bar':'Barra W',other:'Acessório'};
const muscle:Record<string,string>={abductors:'abductors',abs:'abdominals',adductors:'adductors',biceps:'biceps',calves:'calves',delts:'shoulders',forearms:'forearms',glutes:'glutes',hamstrings:'hamstrings',lats:'lats','levator-scapulae':'traps',pectorals:'chest',quads:'quadriceps','serratus-anterior':'chest',spine:'lower_back',traps:'traps',triceps:'triceps','upper-back':'middle_back'};
const spanish=new Map(es.exercises.map((x:any)=>[x.id,x.name]));
const local=[...EXERCISE_CATALOG,...photos];
const byIdentity=new Map<string,any[]>();
for(const x of local){for(const name of new Set([x.englishName, x.id.startsWith('open:')?x.id.slice(5):x.englishName])){const key=x.equipment+'|'+norm(name);const list=byIdentity.get(key)??[];if(!list.some(y=>y.id===x.id))list.push(x);byIdentity.set(key,list);}}
const rows:any[]=[];const seen=new Set<string>();
for(const x of en.exercises){
 assert.match(x.id,/^[a-z0-9-]+\/[a-z0-9-]+$/);assert.equal(x.file,x.id+'.gif');assert.ok(paths.has(x.file));assert.ok(!seen.has(x.id));seen.add(x.id);
 let equipment=sourceEq[x.equipment];assert.ok(equipment,'Unknown equipment '+x.equipment);
 // Some upstream cardio entries are labelled bodyweight; preserve apparatus explicitly.
 if(/treadmill/.test(x.slug)||x.id==='cardio/run-equipment')equipment='Esteira';
 else if(x.muscle==='cardio'&&/stationary-bike|elliptical|stair-climber|rowing-machine/.test(x.slug))equipment='Cardio';
 const explicit=EXERCISE_CATALOG.filter(t=>CURATED_GYM_LINKS[t.id]===x.id&&(t.equipment===equipment||t.id==='remada-cavalinho'));
 const exact=[...explicit,...(byIdentity.get(equipment+'|'+norm(x.name))??[])];
 const photoMatches=exact.filter(y=>y.imagePaths?.length>1);
 const distinct=new Map(photoMatches.map(y=>[y.imagePaths.join('|'),y]));
 const match=explicit.find(t=>t.imagePaths?.length&&t.equipment===equipment&&t.id!=='agachamento-goblet')??(distinct.size===1?[...distinct.values()][0]:undefined);
 const translated=exact.find(y=>y.name!==y.englishName);
 rows.push({id:x.id,n:x.name,s:spanish.get(x.id),e:equipment,m:muscle[x.muscle]??'',c:x.category,...(translated?{p:translated.name}:{}),...(match?{f:match.imagePaths}:{}),...(explicit.length===1?{k:explicit[0].id}:exact.length===1?{k:exact[0].id}:{})});
}
assert.equal(seen.size,paths.size);
await mkdir('src/data/generated',{recursive:true});
await writeFile('src/data/generated/gymGifCatalog.json',JSON.stringify(rows)+'\n');
await writeFile('src/data/generated/photoCatalog.json',JSON.stringify(photos)+'\n');
const matches=rows.filter(x=>x.f);console.log(JSON.stringify({entries:rows.length,uniqueFiles:seen.size,exactPhotoPairs:matches.length,translated:rows.filter(x=>x.p).length,groups:new Set(en.exercises.map((x:any)=>x.muscle)).size,tree:tree.sha}));
console.log('curated exact links:',JSON.stringify(rows.filter(x=>x.k&&!x.k.startsWith('open:')).map(x=>[x.k,x.id])));
console.log('photo sources',photos.length);
