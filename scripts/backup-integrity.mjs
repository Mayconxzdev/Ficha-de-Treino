import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readdir, lstat, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

export const MANIFEST = 'treinoficha-manifest.json';
async function sha256(path){
  const hash=createHash('sha256');
  for await(const chunk of createReadStream(path))hash.update(chunk);
  return hash.digest('hex');
}
async function enumerate(root,dir=root){
  const out=[];
  for(const name of (await readdir(dir)).sort()){
    const full=join(dir,name),stat=await lstat(full);
    if(stat.isSymbolicLink())throw Error('O backup não aceita links simbólicos.');
    if(stat.isDirectory())out.push(...await enumerate(root,full));
    else if(stat.isFile()){
      const path=relative(root,full).split(sep).join('/');
      if(path!==MANIFEST)out.push({path,bytes:stat.size,sha256:await sha256(full)});
    }else throw Error('Tipo de arquivo não suportado no backup.');
  }
  return out.sort((a,b)=>a.path.localeCompare(b.path,'en'));
}
export async function writeManifest(root,metadata={}){
  const files=await enumerate(root);
  if(!files.length)throw Error('Backup vazio.');
  const manifest={version:1,createdAt:new Date().toISOString(),metadata,files};
  await writeFile(join(root,MANIFEST),JSON.stringify(manifest,null,2),{mode:0o600,flag:'wx'});
  return {files:files.length,bytes:files.reduce((sum,f)=>sum+f.bytes,0)};
}
export async function verifyManifest(root){
  const stat=await lstat(join(root,MANIFEST));
  if(!stat.isFile()||stat.isSymbolicLink()||stat.size>32*1024*1024)throw Error('Manifesto inválido.');
  const manifest=JSON.parse(await readFile(join(root,MANIFEST),'utf8'));
  if(manifest.version!==1||!Array.isArray(manifest.files)||!manifest.files.length)throw Error('Manifesto inválido.');
  const actual=await enumerate(root);
  if(actual.length!==manifest.files.length||actual.some((file,i)=>{
    const expected=manifest.files[i];
    return file.path!==expected?.path||file.bytes!==expected?.bytes||file.sha256!==expected?.sha256;
  }))throw Error('O backup tem arquivos ausentes, alterados ou adicionais.');
  return {files:actual.length,bytes:actual.reduce((sum,f)=>sum+f.bytes,0)};
}
export async function findManifest(root){
  const found=[];
  async function walk(dir){
    for(const name of await readdir(dir)){
      const path=join(dir,name),stat=await lstat(path);
      if(stat.isSymbolicLink())throw Error('Restauração contém link simbólico.');
      if(stat.isDirectory())await walk(path);
      else if(stat.isFile()&&name===MANIFEST)found.push(dir);
    }
  }
  await walk(root);
  if(found.length!==1)throw Error('Manifesto ausente ou ambíguo na restauração.');
  return found[0];
}
