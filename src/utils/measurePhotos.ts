const allowed=new Set(['image/jpeg','image/png','image/webp']);
export const BODY_PHOTO_BUCKET='body-progress-private';
export function validateBodyPhoto(file:Pick<File,'size'|'type'>):void {
  if(!allowed.has(file.type))throw new Error('Use fotos JPG, PNG ou WEBP.');
  if(file.size>8*1024*1024)throw new Error('A foto original deve ter no máximo 8 MB.');
}
export function bodyPhotoPath(ownerId:string,measureId:string,photoId:string):string {
  const uuid=/^[0-9a-f-]{36}$/i;
  if(!uuid.test(ownerId) || !uuid.test(photoId) || !/^[\w-]{10,90}$/.test(measureId))throw new Error('Identificação inválida.');
  return `${ownerId}/${measureId}/${photoId}.jpg`;
}
export async function compressBodyPhoto(file:File):Promise<Blob> {
  validateBodyPhoto(file);
  const url=URL.createObjectURL(file);
  try {
    const image=new Image();
    await new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(new Error('Não foi possível abrir a imagem.'));image.src=url;});
    const max=1600;const ratio=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
    const context=canvas.getContext('2d');if(!context)throw new Error('Seu navegador não permite processar imagens.');
    context.drawImage(image,0,0,canvas.width,canvas.height);
    const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Não foi possível compactar a foto.')),'image/jpeg',0.78));
    if(blob.size>4*1024*1024)throw new Error('A foto compactada ultrapassa o limite de 4 MB.');
    return blob;
  }finally {URL.revokeObjectURL(url);}
}