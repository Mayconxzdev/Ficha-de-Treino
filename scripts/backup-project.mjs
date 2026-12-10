#!/usr/bin/env node
// Operator-only backup. NEVER run against production in public CI.
import {spawnSync} from 'node:child_process';
import {mkdtemp, mkdir, realpath, rm, cp, stat} from 'node:fs/promises';
import {resolve,join,relative,isAbsolute,sep,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {writeManifest,verifyManifest,findManifest} from './backup-integrity.mjs';
import {dumpTargetArgs,assertCriticalBackupTables} from './backup-cli.mjs';

process.umask(0o077);
const repo=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const env=process.env;
const fail=message=>{throw Error(message);};
function required(name){return env[name]||fail('Configure '+name+' no ambiente privado do operador.');}
function inside(path,parent){const r=relative(parent,path);return r===''||(!r.startsWith('..'+sep)&&r!=='..'&&!isAbsolute(r));}
function run(command,args,opts={}){
  // Do not print command lines, database URLs, raw stderr, bucket paths or credentials.
  const result=spawnSync(command,args,{cwd:opts.cwd??repo,encoding:'utf8',maxBuffer:64*1024*1024,windowsHide:true,env});
  if(result.error||result.status!==0)fail(command+' falhou (código '+(result.status??'indisponível')+'). Consulte a ferramenta localmente sem publicar logs.');
  return result.stdout??'';
}
async function privateStage(){
  if(env.GITHUB_ACTIONS==='true'||env.CI==='true')fail('Backup administrativo não é permitido em CI.');
  if(required('TF_BACKUP_STAGE_ENCRYPTED')!=='YES')fail('Use um volume privado cifrado e confirme TF_BACKUP_STAGE_ENCRYPTED=YES.');
  const stage=await realpath(required('TF_BACKUP_STAGE_DIR'));
  if(!(await stat(stage)).isDirectory()||inside(stage,repo)||inside(repo,stage))fail('Escolha um diretório dedicado fora do repositório.');
  const password=await realpath(required('RESTIC_PASSWORD_FILE'));
  if(inside(password,repo))fail('O arquivo de senha não pode estar no repositório.');
  const repository=required('RESTIC_REPOSITORY');
  if(isAbsolute(repository)){
    const abs=resolve(repository);
    if(inside(abs,repo)||inside(abs,stage)||inside(stage,abs))fail('O destino do restic deve ser separado do repositório e do estágio temporário.');
  }
  return stage;
}
async function verifySnapshot(id,stage){
  if(!/^[0-9a-f]{8,64}$/i.test(id))fail('ID de snapshot inválido.');
  const target=await mkdtemp(join(stage,'verify-'));
  try{
    run('restic',['restore',id,'--target',target]);
    return await verifyManifest(await findManifest(target));
  }finally{await rm(target,{recursive:true,force:true});}
}
function dumpOptions(){
  const version=run('supabase',['--version']);
  const help=run('supabase',['db','dump','--help']);
  return dumpTargetArgs(version,help,required('SUPABASE_DB_URL'));
}
async function backup(stage){
  const work=await mkdtemp(join(stage,'backup-'));
  const start=new Date().toISOString();
  try{
    const sql=join(work,'database'),storage=join(work,'storage');
    await mkdir(sql);await mkdir(storage);
    const remote=required('TF_STORAGE_REMOTE');
    if(!/^[\w-]+:$/.test(remote))fail('TF_STORAGE_REMOTE deve ser um remote rclone S3 configurado, terminado em :.');
    run('restic',['snapshots','--json']); // refuse an inaccessible/uninitialized repo before touching data
    const db=dumpOptions();
    run('supabase',['db','dump',...db,'-f',join(sql,'roles.sql'),'--role-only']);
    run('supabase',['db','dump',...db,'-f',join(sql,'schema.sql')]);
    run('supabase',['db','dump',...db,'-f',join(sql,'data.sql'),'--data-only','--use-copy','-x','storage.buckets_vectors','-x','storage.vector_indexes']);
    await assertCriticalBackupTables(join(sql,'data.sql')); // abort rather than silently lose auth/legacy rows
    run('supabase',['db','dump',...db,'-f',join(sql,'history_schema.sql'),'--schema','supabase_migrations']);
    run('supabase',['db','dump',...db,'-f',join(sql,'history_data.sql'),'--schema','supabase_migrations','--data-only','--use-copy']);
    // Preserve the versioned managed-schema policies and Edge Functions separately.
    await cp(join(repo,'supabase','migrations'),join(work,'migrations'),{recursive:true});
    await cp(join(repo,'supabase','functions'),join(work,'functions'),{recursive:true});
    const buckets=run('rclone',['lsf',remote,'--dirs-only']).split(/\r?\n/).map(x=>x.trim().replace(/\/$/,'')).filter(Boolean).sort();
    if(!['body-photos','body-progress-private'].every(x=>buckets.includes(x)))fail('A conexão S3 não retornou os dois buckets conhecidos. Não gerar backup incompleto.');
    for(const bucket of buckets){
      if(!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(bucket)||bucket==='.'||bucket==='..')fail('Nome de bucket não suportado.');
      const local=join(storage,bucket);await mkdir(local);
      run('rclone',['copy',remote+bucket,local,'--create-empty-src-dirs']);
      // Download-based check also covers multipart objects and rejects extra/missing bytes.
      run('rclone',['check',remote+bucket,local,'--download']);
    }
    const commit=run('git',['rev-parse','HEAD']).trim();
    const count=await writeManifest(work,{startedAt:start,commit,buckets,warning:'Postgres and Storage are separate snapshots; perform during a quiet window.'});
    const tag='treinoficha-'+randomUUID();
    const output=run('restic',['backup','--json','--tag',tag,'.'],{cwd:work});
    const summary=output.split(/\r?\n/).filter(Boolean).map(line=>{try{return JSON.parse(line);}catch{return {};}}).find(x=>x.message_type==='summary'&&x.snapshot_id);
    if(!summary?.snapshot_id)fail('O restic não confirmou um snapshot.');
    const checked=await verifySnapshot(summary.snapshot_id,stage);
    if(checked.files!==count.files||checked.bytes!==count.bytes)fail('A cópia restaurada não coincide com o manifesto.');
    console.log('Snapshot cifrado e restauração de arquivos verificados:',summary.snapshot_id,'arquivos:',checked.files,'bytes:',checked.bytes);
    console.log('Ainda é necessário restaurar o banco em ambiente isolado e testar as permissões; consulte docs/OPERACAO_BACKUP.md.');
  }finally{await rm(work,{recursive:true,force:true});}
}
async function doctor() {
  // No secrets, personal data or DB queries are printed or exported.
  const requiredEnv=['TF_BACKUP_STAGE_DIR','TF_BACKUP_STAGE_ENCRYPTED',
    'SUPABASE_DB_URL','TF_STORAGE_REMOTE','RESTIC_REPOSITORY','RESTIC_PASSWORD_FILE'];
  const absent=requiredEnv.filter(name=>!env[name]);
  const tools=['supabase','restic','rclone'].filter(name=>{
    const result=spawnSync(name,['--version'],{encoding:'utf8',windowsHide:true,env});
    return result.error||result.status!==0;
  });
  if(absent.length||tools.length)fail('Pré-requisitos ausentes: '+
    [...absent.map(x=>'ambiente '+x),...tools.map(x=>'ferramenta '+x)].join(', ')+
    '. Configure apenas no equipamento pessoal autorizado.');
  await privateStage();
  dumpOptions();
  run('restic',['snapshots','--json']);
  const buckets=run('rclone',['lsf',required('TF_STORAGE_REMOTE'),'--dirs-only']);
  const available=new Set(buckets.split(String.fromCharCode(10)).map(y=>y.trim().replaceAll('/','')));
  if(!['body-photos','body-progress-private'].every(x=>available.has(x)))
    fail('Conexão S3 não confirmou os buckets privados esperados.');
  console.log('Preflight operacional aprovado: ferramentas, ambiente, estágio e destinos presentes.');
  console.log('NÃO é uma cópia nem comprova recuperação de dados.');
}
try{
 const [cmd,id]=process.argv.slice(2);
 if(!['backup','verify','doctor'].includes(cmd))
   fail('Uso: node scripts/backup-project.mjs doctor | backup | verify <snapshot-id>');
 if(cmd==='doctor')await doctor();
 else {
   const stage=await privateStage();
   if(cmd==='backup')await backup(stage);
   else console.log('Snapshot restaurado e hashes conferidos:',await verifySnapshot(id??'',stage));
 }
}catch(error){console.error(error instanceof Error?error.message:'Falha na operação.');process.exitCode=1;}
