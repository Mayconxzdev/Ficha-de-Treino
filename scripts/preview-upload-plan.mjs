// Preview-only publishing order. New HTML is the final visibility switch.
export function planPreviewUpload(files) {
  const keys=new Set();
  for(const item of files){
    if(typeof item.key!=='string'||!item.key||keys.has(item.key))throw Error('Invalid or duplicate deploy key: '+item.key);
    keys.add(item.key);
  }
  const critical=['site/manifest.webmanifest','site/sw.js','site/index.html'];
  for(const key of critical)if(!keys.has(key))throw Error('Preview is missing '+key);
  const visibility=new Set(critical);
  return [files.filter(item=>!visibility.has(item.key)),...critical.map(key=>files.filter(item=>item.key===key))];
}
