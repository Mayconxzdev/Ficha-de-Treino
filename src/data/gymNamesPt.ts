// Controlled Spanish -> PT-BR terminology. Never drop unmatched words or variant suffixes.
// Source names are retained as aliases; uncertain mixed-language strings keep the English display name.
const phrases: ReadonlyArray<[RegExp,string]> = [
 [/curl predicador/gi,'rosca Scott'],[/curl martillo/gi,'rosca martelo'],[/curl de bíceps/gi,'rosca de bíceps'],[/\bcurl\b/gi,'rosca'],
 [/peso muerto/gi,'levantamento terra'],[/press de banca/gi,'supino'],[/press militar/gi,'desenvolvimento militar'],
 [/banda elástica/gi,'elástico'],[/a una mano/gi,'unilateral'],[/a una pierna/gi,'unilateral'],[/de pie/gi,'em pé'],
 [/boca abajo/gi,'de bruços'],[/boca arriba/gi,'de costas'],[/de rodillas/gi,'ajoelhado'],[/agarre cerrado/gi,'pegada fechada'],
 [/agarre ancho/gi,'pegada aberta'],[/agarre invertido/gi,'pegada invertida'],[/agarre neutro/gi,'pegada neutra'],
 [/barra z\b/gi,'barra W'],[/balón medicinal/gi,'bola medicinal'],[/piernas rectas/gi,'pernas estendidas'],
 [/pierna recta/gi,'perna estendida'],[/con mancuerna/gi,'com halteres'],[/en polea/gi,'na polia'],[/en máquina/gi,'na máquina'],
 [/en el suelo/gi,'no chão'],[/en fitball/gi,'na bola suíça'],[/sobre fitball/gi,'sobre a bola suíça'],
 [/\b(estiramiento|estiramientos)\b/gi,'alongamento'],[/\bsentadilla(s)?\b/gi,'agachamento'],[/\bjalón\b/gi,'puxada'],
 [/\bdominada(s)?\b/gi,'barra fixa'],[/\bplancha\b/gi,'prancha'],[/\bzancada(s)?\b/gi,'afundo'],[/\bgemelo(s)?\b/gi,'panturrilha'],
 [/\bfondo(s)?\b/gi,'mergulho'],[/\bencogimiento\b/gi,'encolhimento'],[/\bprensa\b/gi,'leg press'],
 [/\bremo\b/gi,'remada'],[/\bmancuerna(s)?\b/gi,'halteres'],[/\bpolea\b/gi,'polia'],[/\bagarre\b/gi,'pegada'],
 [/\btumbado\b/gi,'deitado'],[/\bcolgado\b/gi,'suspenso'],[/\bsuelo\b/gi,'chão'],[/\bfitball\b/gi,'bola suíça'],
 [/\bpecho\b/gi,'peito'],[/\bhombros?\b/gi,'ombros'],[/\bespalda\b/gi,'costas'],[/\bcadera\b/gi,'quadril'],
 [/\bmuñeca\b/gi,'punho'],[/\bpiernas?\b/gi,'perna'],[/\brodillas?\b/gi,'joelho'],[/\btalones?\b/gi,'calcanhares'],
 [/\bmano(s)?\b/gi,'mãos'],[/\bbrazos?\b/gi,'braços'],[/\bcuerda\b/gi,'corda'],[/\btrineo\b/gi,'trenó'],
 [/\bpatada\b/gi,'coice'],[/\bapertura\b/gi,'abertura'],[/\bgiro\b/gi,'rotação'],[/\bflexión\b/gi,'flexão'],
 [/\bextensión\b/gi,'extensão'],[/\belevación\b/gi,'elevação'],[/\binclinación\b/gi,'inclinação'],
 [/\babducción\b/gi,'abdução'],[/\baducción\b/gi,'adução'],[/\bpared\b/gi,'parede'],[/\bfemoral\b/gi,'posterior de coxa'],
 [/\bconcentrado\b/gi,'concentrada'],[/\binvertido\b/gi,'invertida'],[/\balternado\b/gi,'alternada'],
 [/\bmartillo\b/gi,'martelo'],[/\bpredicador\b/gi,'Scott'],[/\bcomba\b/gi,'pular corda'],
 [/\bcon\b/gi,'com'],[/\ben\b/gi,'em'],[/\bdel\b/gi,'do'],[/\bel\b/gi,'o'],[/\bla\b/gi,'a'],[/\by\b/gi,'e'],
];
const known=new Set('a ao aos alta alto aberta alternada anterior abdominal abdominais abdução adução abertura agachamento ajoelhado alongamento apoio assistido até banco barra bicicleta bíceps bola braços cabo cabeça calcanhares cadeira chão coice com costas coxa de declinado deitado deltoides desenvolvimento do dos dupla e elástico elevação em encolhimento escápula estendida extensão externa fechada fixa flexão frontal glúteos halteres inclinada inclinado inclinação inferior interna invertida inversa joelho kettlebell lateral levantamento leg máquina martelo mãos medial medicinal mergulho militar na neutra no nordico o ombros panturrilha parede peito pegada perna pernas pé polia ponte posterior prancha press puxada quadril remada reto reta rosca rotação scott sentado smith supino superior suspenso suíça terra trenó tríceps unilateral w z crunch pullover hack sumo arnold zottman bosu cross crossover spider step up v corpo corporal peso sobre atrás baixo frente cima completa completo cruzado horizontal vertical inverso lado lados prona supina estreita duplo duplas duplos alternado sentado flexionada flexionado estendido apoio extensão rotação resistência por entre para com sem contra nuca largura cabeça mento livre largo curta longa pélvica pular corda'.split(' '));
export function portugueseGymName(spanish:string|undefined,english:string):{display:string;alias:string}{
 let alias=spanish??english;for(const [from,to] of phrases)alias=alias.replace(from,to);
 alias=alias.trim();
 const words=alias.toLowerCase().match(/[\p{L}\d]+/gu)??[];
 const complete=words.every(w=>known.has(w)||/^\d+$/.test(w)||/^v\d+$/.test(w));
 // Preserve English if the translation is incomplete or loses a version suffix.
 const version=english.match(/\bv\s*\d+\b/i)?.[0];
 if(version&&!new RegExp(version.replace(/\s+/g,'\\s*'),'i').test(alias))alias+=' ('+version+')';
 return {display:complete&&alias?alias[0].toUpperCase()+alias.slice(1):english,alias};
}
