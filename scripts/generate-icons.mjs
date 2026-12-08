/** Dependency-free PNG icon generation. Produces reproducible install icons on any CI host. */
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {deflateSync} from 'node:zlib';
const root=fileURLToPath(new URL('../public/',import.meta.url));
const table=new Uint32Array(256);
for(let n=0;n<256;n++){let c=n;for(let i=0;i<8;i++)c=(c&1)?0xedb88320^(c>>>1):(c>>>1);table[n]=c>>>0;}
function crc32(buffer){let crc=0xffffffff;for(const b of buffer)crc=table[(crc^b)&255]^(crc>>>8);return (crc^0xffffffff)>>>0;}
function chunk(type,body){const typeBuf=Buffer.from(type);const len=Buffer.alloc(4);len.writeUInt32BE(body.length);const crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(Buffer.concat([typeBuf,body])));return Buffer.concat([len,typeBuf,body,crc]);}
function insideRounded(x,y,left,top,right,bottom,r){
  if(x<left||x>right||y<top||y>bottom)return false;
  const cx=Math.max(left+r,Math.min(right-r,x));
  const cy=Math.max(top+r,Math.min(bottom-r,y));
  return (x-cx)**2+(y-cy)**2<=r*r;
}
function icon(size,maskable){
  const rgba=Buffer.alloc((size*4+1)*size);const bg=[13,13,14];
  // Maskable icon reserves >=15% safe margin for OS cropping.
  const inset=maskable?.17:.09;
  const left=size*inset,top=size*inset,right=size*(1-inset),bottom=size*(1-inset);
  const capStart=size*.31,capEnd=size*.69;
  for(let y=0;y<size;y++){
    const scan=y*(size*4+1);rgba[scan]=0;
    for(let x=0;x<size;x++){
      const idx=scan+1+x*4;
      const rounded=insideRounded(x,y,left,top,right,bottom,size*.18);
      const white=insideRounded(x,y,size*.275,size*.365,size*.355,size*.635,size*.019)
        ||insideRounded(x,y,size*.645,size*.365,size*.725,size*.635,size*.019)
        ||insideRounded(x,y,capStart,size*.477,capEnd,size*.523,size*.008);
      const color=white?[255,255,255]:rounded?[15,118,110]:bg;
      rgba[idx]=color[0];rgba[idx+1]=color[1];rgba[idx+2]=color[2];rgba[idx+3]=255;
    }
  }
  const signature=Buffer.from([137,80,78,71,13,10,26,10]);
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(size,0);ihdr.writeUInt32BE(size,4);ihdr[8]=8;ihdr[9]=6;
  return Buffer.concat([signature,chunk('IHDR',ihdr),chunk('IDAT',deflateSync(rgba,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
await Promise.all([
  writeFile(join(root,'icon-maskable-192.png'),icon(192,true)),
  writeFile(join(root,'icon-maskable-512.png'),icon(512,true)),
  writeFile(join(root,'apple-touch-icon.png'),icon(180,false)),
]);
console.log('PWA: Android maskable 192/512 and iOS 180 px icons generated.');