import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
interface PositionedItem {str:string;x:number;y:number}
const MAX_BYTES=20*1024*1024,MAX_PAGES=50,MAX_TEXT=100000;
export async function openPdfForImport(file:File){
 if(file.size>MAX_BYTES)throw new Error('Limite do PDF: 20 MB por arquivo. Divida o documento ou cole o texto da ficha.');
 return pdfjsLib.getDocument({data:await file.arrayBuffer()});
}
export async function extractTextFromPdfFile(file:File):Promise<string>{
 const loadingTask=await openPdfForImport(file);
 try{
  const pdf=await loadingTask.promise;
  if(pdf.numPages>MAX_PAGES)throw new Error('Limite do PDF: 50 páginas por arquivo. Divida o documento.');
  const allLines:string[]=[];let chars=0;
  for(let pageNum=1;pageNum<=pdf.numPages;pageNum++){
   const page=await pdf.getPage(pageNum);
   try{
    const content=await page.getTextContent();
    if(content.items.length>100000)throw new Error('Limite do PDF: página complexa demais. Divida a ficha ou cole o texto.');
    const items:PositionedItem[]=[];
    for(const item of content.items)if('str' in item&&item.str.trim()){
     const transform=item.transform as number[];
     items.push({str:item.str,x:transform[4]??0,y:transform[5]??0});
    }
    // Sort once, then group adjacent visual rows: O(n log n) instead of repeated linear searches.
    items.sort((a,b)=>b.y-a.y||a.x-b.x);
    const rows:{y:number;items:PositionedItem[]}[]=[];
    for(const item of items){
     const last=rows.at(-1);
     if(last&&Math.abs(last.y-item.y)<=4)last.items.push(item);else rows.push({y:item.y,items:[item]});
    }
    for(const row of rows){
     row.items.sort((a,b)=>a.x-b.x);
     const line=row.items.map(i=>i.str.trim()).join(' ').trim();
     if(!line)continue;
     chars+=line.length+1;
     if(chars>MAX_TEXT)throw new Error('Limite do PDF: texto acima de 100 mil caracteres. Divida a ficha.');
     allLines.push(line);
    }
   }finally{page.cleanup();}
  }
  return allLines.join('\n');
 }finally{await loadingTask.destroy().catch(()=>{});}
}
