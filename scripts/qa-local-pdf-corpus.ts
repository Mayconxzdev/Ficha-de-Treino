/** Local-only PDF import acceptance matrix. No PDFs or extracted text leave this machine. */
import { readdir,readFile,mkdir,writeFile } from 'node:fs/promises';
import path from 'node:path';
import {extractTextFromPdfBytes,MAX_PDF_BYTES} from '../src/utils/pdfReader';
import {parseWorkoutText} from '../src/utils/workoutParser';
import {loadGymGifCatalog} from '../src/data/gymGifCatalog';
const folder=process.argv[2] ?? process.env.PDF_CORPUS_DIR;
if(!folder)throw Error('Use: npx tsx scripts/qa-local-pdf-corpus.ts <pasta-local-de-PDFs>');
await loadGymGifCatalog();
const names=(await readdir(folder)).filter(x=>x.toLowerCase().endsWith('.pdf')).sort();
const report=[] as Array<Record<string,unknown>>;
for(const [idx,name] of names.entries()){
 const buf=await readFile(path.join(folder,name));
 const row:Record<string,unknown>={id:idx+1,name,bytes:buf.length,status:'unknown'};
 try{
  if(buf.length>MAX_PDF_BYTES){row.status='too-large';report.push(row);continue}
  const text=await extractTextFromPdfBytes(new Uint8Array(buf));
  row.textChars=text.length;row.lineCount=text.split(/\n/).length;
  if(!text.trim()){row.status='no-text';report.push(row);continue}
  const parsed=parseWorkoutText(text,{source:'pdf',sourceFileName:name});
  row.status=parsed.totalExercises?'parsed':'no-exercise';
  row.exercises=parsed.totalExercises;row.splits=parsed.plan.splits.length;
  row.matches=parsed.matchedVisuals;row.warnings=parsed.warnings.length;
  row.sampleNames=parsed.plan.splits.flatMap(s=>s.exercises).slice(0,8).map(e=>e.name);
  row.sampleTargets=parsed.plan.splits.flatMap(s=>s.exercises).slice(0,8).map(e=>e.sets+'x'+e.reps);
 }catch(e){row.status='error';row.error=(e as Error).message.slice(0,180);}
 report.push(row);
 console.log((idx+1)+'/'+names.length+' '+row.status+' '+name+' exercises='+String(row.exercises??0));
}
await mkdir('artifacts/pdf-import-matrix',{recursive:true});
await writeFile('artifacts/pdf-import-matrix/local-corpus.json',JSON.stringify(report,null,2),'utf8');
const statuses=Object.fromEntries([...new Set(report.map(x=>x.status))].map(s=>[s,report.filter(x=>x.status===s).length]));
console.log(JSON.stringify({total:names.length,statuses,totalExercises:report.reduce((a,x)=>a+Number(x.exercises??0),0),zero:report.filter(x=>x.status!=='parsed').map(x=>({name:x.name,status:x.status})),suspicious:report.filter(x=>Number(x.exercises)>100||Number(x.splits)>15).map(x=>({name:x.name,exercises:x.exercises,splits:x.splits}))},null,2));
