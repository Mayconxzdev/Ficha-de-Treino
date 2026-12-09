/** Layout-aware gym table import; non-matching PDFs keep the generic text parser.
 * Never silently convert complex protocols (EMOM/AMRAP/cluster/rest-pause).
 */
type Style='regular'|'rir'|'ondulatory'|'ppl'|'biset'|'triset'|'giant'|'drop'|'restpause'|'pyramid'|'cluster'|'emom'|'amrap'|'tempo'|'unilateral'|'periodization'|'dup'|'hybrid'|'mobility'|'powerbuilding';
const sectionHeader=/^TREINO\s+(\d{1,2})\s*\/\s*(.+?)\s*\|\s*(.+)$/i;
const rowId=/^[A-Z]\d{1,2}\s+/;
const headers:ReadonlyArray<[Style,RegExp]>=[
 ['regular',/^ID\s+Movimento\s+S.ries\s+Reps\s+Descanso\s+M.todo/i],
 ['rir',/^Exerc.cio\s+Volume\s+Meta\s+RIR\s+Carga\s+Pausa/i],
 ['ondulatory',/^Cod\.?\s+Movimento\s+S\s+Alvo\s+.*Recup/i],
 ['ppl',/^Ref\.?\s+Exerc.cio\s+Rep\.?\s+Sets\s+Intervalo/i],
 ['biset',/^Par\s+Exerc.cio\s+Rodadas\s+Meta\s+Pausa/i],
 ['triset',/^Trinca\s+Exerc.cio\s+Rep\.?\s+Ciclos\s+Entre/i],
 ['giant',/^Bloco\s+Sequ.ncia\s+Voltas\s+Reps\s+Grupo\s+Pausa/i],
 ['drop',/^Exerc.cio\s+ID\s+S.ries\s+Alvo\s+Intensificador/i],
 ['restpause',/^N.\s+Exerc.cio\s+Blocos\s+Reps\s+Micro-pausa/i],
 ['pyramid',/^Ordem\s+Exerc.cio\s+S.ries\s+Rampa\s+Varia/i],
 ['cluster',/^Exerc.cio\s+Mini-sets\s+S.ries\s+Pausa/i],
 ['emom',/^Minuto\s+Esta..o\s+Entrega\s+Ciclos\s+Rel.gio/i],
 ['amrap',/^Ordem\s+Esta..o\s+Reps\s+Rondas\s+Janela/i],
 ['tempo',/^Ref\s+Exerc.cio\s+S.ries\s+Reps\s+Cad.ncia/i],
 ['unilateral',/^ID\s+Exerc.cio\s+Lado\s+S.ries\s+Por\s+lado/i],
 ['periodization',/^ID\s+Exerc.cio\s+S.ries\s+Rep\.?\s+RIR\s+Semanas/i],
 ['dup',/^Dia\/ID\s+Movimento\s+S.ries\s+Faixa\s+Est.mulo/i],
 ['hybrid',/^Etapa\s+Movimento\s+Bloco\s+Volume\s+Tipo/i],
 ['mobility',/^Ref\.?\s+Mobilidade\/For.a\s+S.ries\s+Reps\/Tempo/i],
 ['powerbuilding',/^Ordem\s+Exerc.cio\s+Blocos\s+Reps\s+Protocolo/i]
];
function identify(line:string):Style|null{return headers.find(([,r])=>r.test(line))?.[0]??null;}
function safe(name:string,sets:string,reps:string,rest:string|undefined,method:string,review?:string){
 const count=Number(sets);
 if(!Number.isInteger(count)||count<1||count>30||name.trim().length<3)return {text:'Conferir: '+name+' '+sets+' '+reps};
 return {text:(name.trim()+' '+count+'x'+reps.replace(/\u2013/g,'-')+' '+(rest??'')+' '+method).trim(),review};
}
function convert(style:Style,raw:string):{text:string;review?:string}|null{
 const line=raw.replace(/\u2013/g,'-').replace(/\s+/g,' ').trim();
 let m:RegExpMatchArray|null;
 if(style==='regular'){
  m=line.match(/^[A-Z]\d{2}\s+(.+?)\s+(\d+)\s+(\d+(?:[-/]\d+){0,5})\s+(\d+)\s*(s|seg|min)\s+(.+)$/i);
  return m?safe(m[1],m[2],m[3],m[4]+m[5],m[6]):null;
 }
 if(style==='rir'){
  m=line.match(/^(.+?)\s+(\d+)-(\d+)\s+(\d+(?:-\d+)?)\s+(\d+)\s+[_\u2014-]+\s*kg\s+(\d+)\s*s$/i);
  return m?safe(m[1],m[2],m[4],m[6]+'s','RIR '+m[5],'Séries indicadas: '+m[2]+' a '+m[3]+'. Confira a quantidade escolhida.'):null;
 }
 if(style==='ppl'){
  m=line.match(/^[A-Z]\d{2}\s+(.+?)\s+(\d+(?:-\d+)?)\s+(\d+)-(\d+)\s+(\d+)\s*s\s+(.+)$/i);
  return m?safe(m[1],m[3],m[2],m[5]+'s',m[6],'Séries indicadas: '+m[3]+' a '+m[4]+'. Confira a quantidade escolhida.'):null;
 }
 if(style==='drop'){
  m=line.match(/^(.+?)\s+[A-Z]\d{2}\s+(\d+)\s+(\d+(?:-\d+)?)\s+(.+?)\s+(\d+)\s*s$/i);
  return m?safe(m[1],m[2],m[3],m[5]+'s',m[4]):null;
 }
 if(style==='biset'){
  m=line.match(/^[A-Z]\d\s+(.+?)\s+(\d+)\s+(\d+(?:-\d+)?)\s+(\d+)\s*s\s+(?:ap.s\s+par\s+)?(.+)$/i);
  return m?safe(m[1],m[2],m[3],m[4]+'s',m[5]):null;
 }
 if(style==='triset'){
  m=line.match(/^[A-Z]\d\s+(.+?)\s+(\d+(?:-\d+)?)\s+(\d+)\s+(\d+)\s*s\s+(?:ap.s\s+trio\s+)?(.+)$/i);
  return m?safe(m[1],m[3],m[2],m[4]+'s',m[5]):null;
 }
 if(style==='tempo'){
  m=line.match(/^[A-Z]\d{2}\s+(.+?)\s+(\d+)\s+(\d+(?:-\d+)?)\s+(\d-\d-\d-\d)\s+(\d+)\s*s$/i);
  return m?safe(m[1],m[2],m[3],m[5]+'s','tempo '+m[4]):null;
 }
 if(style==='ondulatory'||style==='dup'||style==='hybrid'||style==='periodization'){
  m=line.match(/^[A-Z]\d{2}\s+(.+?)\s+(\d+)\s+(\d+(?:-\d+)?)\s+(.+?)\s+(\d+)\s*s$/i);
  if(m)return safe(m[1],m[2],m[3],m[5]+'s',m[4]);
  if(style==='periodization'){
   m=line.match(/^[A-Z]\d{2}\s+(.+?)\s+(\d+)\s+(\d+(?:-\d+)?)\s+(\d+)\s+(.+)$/i);
   return m?safe(m[1],m[2],m[3],undefined,'RIR '+m[4],'Descanso não encontrado; confira na ficha.'):null;
  }
  return null;
 }
 if(style==='pyramid'){
  m=line.match(/^[A-Z]\d{2}\s+(.+?)\s+(\d+)\s+(\d+(?:\/\d+){2,6})\s+(.+?)\s+(\d+)-(\d+)\s*s$/i);
  return m?safe(m[1],m[2],m[3].replace(/\//g,'-'),m[5]+'s',m[4],'Intervalo indicado entre '+m[5]+' e '+m[6]+' s; confira.'):null;
 }
 if(style==='unilateral'){
  m=line.match(/^[A-Z]\d{2}\s+(.+?)\s+D\s*\/\s*E\s+(\d+)\s*\/\s*lado\s+(\d+(?:-\d+)?)\s*\/\s*lado/i);
  return m?safe(m[1],m[2],m[3]+' / lado',undefined,'unilateral','Descanso não especificado; confira os lados e carga.'):null;
 }
 if(style==='mobility'){
  m=line.match(/^[A-Z]\d{2}\s+(.+?)\s+(\d+)(?:-(\d+))?\s+(\d+(?:-\d+)?)(?:\s*\/\s*lado)?\s+(.+)$/i);
  return m?safe(m[1],m[2],m[4],undefined,m[5],m[3]?'Séries indicadas: '+m[2]+' a '+m[3]+'. Confira.':'Descanso não especificado; confira.'):null;
 }

 if(style==='giant'){
  m=line.match(/^([A-Z]\d)\s+(.+?)\s+(\d+)\s+(\d+(?:-\d+)?)\s+(GIANT\s+[A-Z])\s+(\d+)\s*s(?:\s+ap.s\s+volta)?$/i);
  return m?safe(m[2],m[3],m[4],m[6]+'s',m[5]+' '+m[1],
    'Confirme a ordem '+m[1]+' do giant-set e descanso apos a volta.'):null;
 }
 if(style==='cluster'){
  m=line.match(/^(.+?)\s+\((\d+(?:\+\d+){2,6})\)\s+(\d+)\s+(\d+)\s*s\s+intra\s+(.+)$/i);
  return m?safe(m[1],m[3],'('+m[2]+')',m[4]+'s','Cluster '+m[5],
    'Confira miniblocos '+m[2]+' e micropausa de '+m[4]+' s; nao conte miniblocos como series.'):null;
 }
 if(style==='restpause'){
  m=line.match(/^[A-Z]\d{2}\s+(.+?)\s+(\d+\+RP|\d+)\s+(\d+(?:\+\d+){1,4}|\d+-\d+)\s+(\d+)\s*s(?:\s+RP)?\s+(.+)$/i);
  if(!m)return null;
  const isRestPause=m[2].includes('+RP');
  return safe(m[1],isRestPause?m[2].split('+')[0]:m[2],isRestPause?'('+m[3]+')':m[3],m[4]+'s',m[5],
     isRestPause?'Rest-pause: '+m[3]+' com '+m[4]+' s de micropausa; confirme o numero de series.':undefined);
 }
 if(style==='powerbuilding'){
  m=line.match(/^[A-Z]\d{1,2}\s+(.+?)\s+1\s+top\s+\+\s+(\d+)\s+(\d+(?:-\d+)?)\s+(.+?)\s+(\d+)-(\d+)\s*s$/i);
  return m?safe(m[1],String(1+Number(m[2])),m[3],m[5]+'s',m[4],
    '1 serie principal + '+m[2]+' adicionais; confira back-off/drop/bi-set e intervalo '+m[5]+'-'+m[6]+' s.'):null;
 }
 if(style==='amrap'){
  m=line.match(/^[A-Z]\d{2}\s+(.+?)\s+(\d+)\s*rep\s+Voltas\s+ESTA..O\s+(\d+)$/i);
  return m?safe(m[1],'1',m[2],undefined,'Circuito AMRAP, estacao '+m[3],
    'AMRAP: meta '+m[2]+' repeticoes por volta, numero de voltas e duracao total devem ser conferidos.'):null;
 }
 if(style==='emom'){
  m=line.match(/^[A-Z]\d{2}\s+(.+?)\s+(\d+)\s*rep\/min\s+MIN\s+([\d,\s]+)$/i);
  if(!m)return null;
  const minutes=m[3].split(/\s*,\s*/).map(v=>Number(v)).filter(v=>Number.isInteger(v)&&v>0);
  if(!minutes.length)return null;
  return safe(m[1],String(minutes.length),m[2],undefined,'Circuito EMOM, minutos '+minutes.join(','),
   'EMOM: '+minutes.length+' passagens nos minutos '+minutes.join(',')+'; duracao e descanso devem ser conferidos.');
 }

 // Complex protocols require explicit manual review rather than invented sets.
 return null;
}
export function normalizeStructuredPdfTables(pages:readonly string[]):string|null{
 const hasSection=pages.some(p=>p.split(/\r?\n/).some(line=>sectionHeader.test(line)));
 const hasTable=pages.some(p=>p.split(/\r?\n/).some(line=>identify(line)));
 if(!hasSection||!hasTable)return null;
 const output:string[]=[];
 let active=false,style:Style|null=null;
 for(const page of pages)for(const raw of page.split(/\r?\n/)){
  const line=raw.trim().replace(/\s+/g,' ');
  if(!line)continue;
  const section=line.match(sectionHeader);
  if(section){
   const n=Number(section[1]),letter=String.fromCharCode(64+Math.max(1,Math.min(26,n)));
   output.push('Treino '+letter+' - '+section[2].trim()+' | '+section[3].trim());
   active=true;style=null;continue;
  }
  if(/^(?:GALERIA VISUAL|COMO INTERPRETAR|REGISTRO DE EXEMPLO)/i.test(line)){active=false;style=null;continue}
  const header=identify(line);
  if(header){active=true;style=header;continue}
  if(!active||!style||/^(?:FICHAS SINT|GRUPOS:|MATERIAL FICT|FONTE DAS ILUSTRA)/i.test(line))continue;
  if(!rowId.test(line)&&!['rir','drop','cluster'].includes(style))continue;
  const parsed=convert(style,line);
  if(!parsed){output.push('Conferir: '+line);continue}
  output.push(parsed.text);
  if(parsed.review)output.push('Conferir: '+parsed.review);
 }
 return output.join('\n');
}
