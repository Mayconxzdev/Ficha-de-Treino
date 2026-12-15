// Isolated Meu Treino V19 preview, backed by a private R2 bucket.
// Only this repository's exact GitHub Actions workflow/ref can upload objects.
const REPO="Mayconxzdev/Ficha-de-Treino";
const REF="refs/heads/feat/evolucao-autonoma-v19";
const WF=REPO+"/.github/workflows/v19-cloudflare-preview.yml@"+REF;
const AUD="meu-treino-v19-preview-upload";
let keys=null,keysUntil=0;
const mime={html:"text/html; charset=utf-8",js:"application/javascript",css:"text/css",svg:"image/svg+xml",webp:"image/webp",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",mp4:"video/mp4",json:"application/json",wasm:"application/wasm",webmanifest:"application/manifest+json",ico:"image/x-icon",woff2:"font/woff2",txt:"text/plain",gz:"application/gzip"};
const ct=k=>mime[k.split(".").at(-1)?.toLowerCase()]||"application/octet-stream";
const b64=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),x=>x.charCodeAt(0));
const json=s=>JSON.parse(new TextDecoder().decode(b64(s)));
async function verify(request){
 const t=request.headers.get("authorization")?.match(/^Bearer\s+([^\s]+)$/i)?.[1];
 if(!t||t.length>10000)return false;
 try{
  const p=t.split(".");if(p.length!==3)return false;
  const h=json(p[0]),c=json(p[1]),now=Math.floor(Date.now()/1000);
  if(h.alg!=="RS256"||typeof h.kid!=="string")return false;
  if(c.iss!=="https://token.actions.githubusercontent.com"||c.aud!==AUD||c.repository!==REPO||c.ref!==REF||c.workflow_ref!==WF||(typeof c.sub!=="string"||!c.sub.startsWith("repo:")||!c.sub.endsWith(":ref:"+REF)))return false;
  if(!["push","workflow_dispatch"].includes(c.event_name)||c.runner_environment!=="github-hosted")return false;
  if(!(c.exp>now&&c.exp<=now+900&&c.iat<=now+60&&c.iat>=now-900)||(typeof c.nbf==="number"&&c.nbf>now+60))return false;
  if(!keys||Date.now()>keysUntil){
    const r=await fetch("https://token.actions.githubusercontent.com/.well-known/jwks");
    if(!r.ok)return false;const v=await r.json();keys=v.keys;keysUntil=Date.now()+600000;
  }
  const jwk=keys.find(k=>k.kid===h.kid&&k.kty==="RSA");
  if(!jwk)return false;
  const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
  return await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,b64(p[2]),new TextEncoder().encode(p[0]+"."+p[1]));
 }catch{return false;}
}
function target(s){
 if(s.length>255||!(/^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/.test(s))||s.includes("..")||s.includes("//"))return null;
 if(/^media\/demonstracoes\/(anatomical-v1|animation-v1|gif-v1|manual-v1|photo-v1|secondary-v2|stages-v1)\//.test(s))return s.slice(6);
 if(s.startsWith("site/")&&s.length>5)return "preview/v19/site/"+s.slice(5);
 return null;
}
function headers(path){
 const m=path.startsWith("demonstracoes/");
 const h=new Headers({"Content-Type":ct(path),"X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow, noarchive"});
 if(m){h.set("Access-Control-Allow-Origin","*");h.set("Cross-Origin-Resource-Policy","cross-origin");h.set("Access-Control-Allow-Headers","Range");h.set("Access-Control-Expose-Headers","Content-Range,ETag,Content-Length,X-Media-Source");}
 h.set("Referrer-Policy","no-referrer");
 h.set("X-Frame-Options","DENY");
 h.set("Permissions-Policy","camera=(), microphone=(), geolocation=()");
 h.set("Strict-Transport-Security","max-age=31536000; includeSubDomains");
 h.set("Content-Security-Policy","default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.supabase.co https://cdn.jsdelivr.net https://raw.githubusercontent.com https://media.meutreino.cv; media-src 'self' blob: https://media.meutreino.cv; connect-src 'self' https://*.supabase.co https://cdn.jsdelivr.net https://raw.githubusercontent.com https://media.meutreino.cv; worker-src 'self' blob:; font-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'");

 h.set("Cache-Control",/index\.html$|sw\.js$|manifest\.webmanifest$/.test(path)?"no-store":"public, max-age=3600");return h;
}
async function serve(env,key,request){
 const isHead=request.method==="HEAD";
 const range=request.headers.get("range");
 const obj=isHead?await env.MEDIA.head(key):await env.MEDIA.get(key,range?{range:request.headers}:undefined);
 if(!obj)return null;
 const h=headers(key.startsWith("preview/v19/site/")?key.slice(17):key);
 h.set("ETag",obj.httpEtag);h.set("X-Media-Source","r2");
 const ranged=Boolean(range&&!isHead&&obj.range&&typeof obj.range.offset==="number");
 if(ranged)h.set("Content-Range","bytes "+obj.range.offset+"-"+(obj.range.offset+obj.range.length-1)+"/"+obj.size);
 h.set("Content-Length",String(ranged?obj.range.length:obj.size));h.set("Accept-Ranges","bytes");
 return new Response(isHead?null:obj.body,{status:ranged?206:200,headers:h});
}
export default {async fetch(req,env){
 const u=new URL(req.url),path=u.pathname;
 if(path==="/__health")return Response.json({ok:true,preview:"v19",media:"r2",productionDnsUntouched:true},{headers:{"Cache-Control":"no-store"}});
 if(path.startsWith("/_deploy/")){
  if(!["PUT","HEAD"].includes(req.method))return new Response("Method",{status:405});
  if(!await verify(req))return new Response("Unauthorized",{status:401});
  const key=target(path.slice(9));if(!key)return new Response("Invalid key",{status:400});
  if(req.method==="HEAD"){
   const old=await env.MEDIA.head(key);return new Response(null,{status:old?204:404,headers:old?{"X-Content-SHA256":old.customMetadata?.sha256||""}:{}});
  }
  const len=Number(req.headers.get("content-length")),digest=req.headers.get("x-content-sha256")||"";
  if(!Number.isSafeInteger(len)||len<1||len>25000000||!/^[a-f0-9]{64}$/.test(digest))return new Response("Limits",{status:413});
  const bytes=await req.arrayBuffer();if(bytes.byteLength!==len)return new Response("Size",{status:400});
  const check=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
  if(check!==digest)return new Response("Digest",{status:422});
  await env.MEDIA.put(key,bytes,{httpMetadata:{contentType:ct(key)},customMetadata:{sha256:digest}});
  return new Response(null,{status:204,headers:{"X-Content-SHA256":digest}});
 }
 if(req.method==="OPTIONS"&&path.startsWith("/demonstracoes/"))return new Response(null,{status:204,headers:headers(path.slice(1))});
 if(!["GET","HEAD"].includes(req.method))return new Response("Method",{status:405});
 if(path.startsWith("/demonstracoes/")){
  const key=target("media/"+path.slice(1));
  if(!key)return new Response("Invalid",{status:404});
  return (await serve(env,key,req))||new Response("Media not uploaded",{status:404,headers:headers(key)});
 }
 if(path.startsWith("/_")||path.includes("..")||path.includes("//"))return new Response("Not found",{status:404});
 const file=path==="/"?"index.html":decodeURIComponent(path.slice(1));
 if(!/^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,254}$/.test(file))return new Response("Not found",{status:404});
 const key=target("site/"+file);
 if(key){const r=await serve(env,key,req);if(r)return r;}
 if(file.includes("."))return new Response("Not found",{status:404});
 return (await serve(env,"preview/v19/site/index.html",req))||new Response("Preview build not ready",{status:503,headers:{"Cache-Control":"no-store"}});
}};