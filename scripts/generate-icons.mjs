/** Brand icon derived from the original clipboard/dumbbell image supplied by the maintainer.
 * Deterministic, antialiased, dependency-free PNG and SVG generation.
 * The adaptive icon uses an opaque background and fits inside the 80% circular safe area.
 */
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {deflateSync} from 'node:zlib';
const root=fileURLToPath(new URL('../public/',import.meta.url));
const navy=[23,23,23],white=[255,255,255];
const table=new Uint32Array(256);
for(let n=0;n<256;n++){let c=n;for(let i=0;i<8;i++)c=(c&1)?0xedb88320^(c>>>1):(c>>>1);table[n]=c>>>0;}
function crc32(buffer){let crc=0xffffffff;for(const b of buffer)crc=table[(crc^b)&255]^(crc>>>8);return (crc^0xffffffff)>>>0;}
function chunk(type,body){const typeBuf=Buffer.from(type);const len=Buffer.alloc(4);len.writeUInt32BE(body.length);const crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(Buffer.concat([typeBuf,body])));return Buffer.concat([len,typeBuf,body,crc]);}
const shapes=[
 // Clipboard, left and right rails (deliberate gaps at the clip and dumbbell).
 ['poly','141,118 135,120 128,126 124,133 122,141 122,392 126,400 132,406 143,411 220,411 220,403 215,401 211,397 208,391 151,391 145,389 142,385 142,145 144,139 149,137 176,137 176,117'],
 ['poly','315,117 315,137 341,137 346,139 349,144 349,356 355,356 355,335 356,331 360,325 364,321 369,318 369,137 363,127 359,122 351,118 345,117'],
 // Clipboard clip and its circular cutout.
 ['rect',188,106,115,44,11],['circle',245.5,106,25.5],
 ['hole',245.5,106,10.5],
 // Three bullets and horizontal list lines.
 ['circle',182,199,13],['circle',182,247,13],['circle',182,295,13],
 ['rect',213,193,109,12,6],['rect',213,241,109,12,6],['rect',213,289,74,12,6],
 // Dumbbell plates, shaft and end caps.
 ['rect',258,329,26,102,8],['rect',367,329,26,102,8],['rect',280,368,92,24,0],
 ['rect',232,344,18,72,6],['rect',402,344,18,72,6],
 ['rect',219,368,18,24,6],['rect',415,368,18,24,6],
].map(s=>s[0]==='poly'?[s[0],s[1].split(' ').map(p=>p.split(',').map(Number))]:s);
function insideRounded(x,y,l,t,w,h,r){
 if(x<l||x>l+w||y<t||y>t+h)return false;
 if(!r)return true;
 const cx=Math.max(l+r,Math.min(l+w-r,x)),cy=Math.max(t+r,Math.min(t+h-r,y));
 return (x-cx)**2+(y-cy)**2<=r*r;
}
function polygon(x,y,points){
 let inside=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const [xi,yi]=points[i],[xj,yj]=points[j];
  if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside;
 }
 return inside;
}
function contains(s,x,y){
 if(s[0]==='poly')return polygon(x,y,s[1]);
 if(s[0]==='rect')return insideRounded(x,y,...s.slice(1));
 return (x-s[1])**2+(y-s[2])**2<=s[3]**2;
}
function symbol(x,y){
 if(contains(shapes[4],x,y))return false;
 return shapes.some(s=>s[0]!=='hole'&&contains(s,x,y));
}
function icon(size,maskable,opaque=false){
 const rgba=Buffer.alloc((size*4+1)*size),samples=3,total=samples*samples;
 const scale=maskable?.8:.94;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  let bg=0,fg=0;
  for(let sy=0;sy<samples;sy++)for(let sx=0;sx<samples;sx++){
   const px=(x+(sx+.5)/samples)*512/size,py=(y+(sy+.5)/samples)*512/size;
   if(!maskable&&!opaque&&!insideRounded(px,py,0,0,512,512,103))continue;
   bg++;
   if(symbol((px-256)/scale+277.5,(py-256)/scale+256))fg++;
  }
  const i=y*(size*4+1)+1+x*4;
  for(let c=0;c<3;c++)rgba[i+c]=bg?Math.round((navy[c]*(bg-fg)+white[c]*fg)/bg):0;
  rgba[i+3]=Math.round(bg/total*255);
 }
 const signature=Buffer.from([137,80,78,71,13,10,26,10]);
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(size,0);ihdr.writeUInt32BE(size,4);ihdr[8]=8;ihdr[9]=6;
 return Buffer.concat([signature,chunk('IHDR',ihdr),chunk('IDAT',deflateSync(rgba,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
const svgShapes=shapes.map(s=>{
 if(s[0]==='poly')return '<polygon points="'+s[1].map(p=>p.join(',')).join(' ')+'"/>';
 if(s[0]==='rect')return '<rect x="'+s[1]+'" y="'+s[2]+'" width="'+s[3]+'" height="'+s[4]+'" rx="'+s[5]+'"/>';
 return '<circle cx="'+s[1]+'" cy="'+s[2]+'" r="'+s[3]+'"'+(s[0]==='hole'?' fill="#171717"':'')+'/>';
}).join('');
const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="103" fill="#171717"/><g fill="#fff" transform="translate(256 256) scale(.94) translate(-277.5 -256)">'+svgShapes+'</g></svg>';
await Promise.all([
 writeFile(join(root,'brand.svg'),svg+'\n'),
 writeFile(join(root,'icon-32.png'),icon(32,false)),
 writeFile(join(root,'icon-192.png'),icon(192,false)),
 writeFile(join(root,'icon-512.png'),icon(512,false)),
 writeFile(join(root,'icon-maskable-192.png'),icon(192,true)),
 writeFile(join(root,'icon-maskable-512.png'),icon(512,true)),
 writeFile(join(root,'apple-touch-icon.png'),icon(180,false,true)),
]);
console.log('TreinoFicha brand: favicon SVG/32, 192/512, adaptive 192/512 and iOS 180 generated.');
