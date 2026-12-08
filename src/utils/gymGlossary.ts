import type { TermExplanation } from '../types/workout';

export interface GlossaryItem {
  term: string;
  category: 'sigla' | 'metodo' | 'anatomia';
  short: string;
  detail: string;
}

export const GYM_GLOSSARY: GlossaryItem[] = [
  // Siglas de equipamentos e pegadas
  {
    term: 'HBC',
    category: 'sigla',
    short: 'Halteres (Barra Curta)',
    detail:
      'Halteres comuns de segurar com uma mão em cada lado. Permitem movimento mais livre e equilibram a força entre o lado direito e o esquerdo.',
  },
  {
    term: 'HBM',
    category: 'sigla',
    short: 'Barra Média (reta)',
    detail:
      'Barra reta de comprimento intermediário, muito usada em rosca direta e remada alta.',
  },
  {
    term: 'HBL',
    category: 'sigla',
    short: 'Barra Longa (reta)',
    detail:
      'Barra reta tradicional longa (olímpica ou de 1,80m/2m), usada em exercícios como Stiff, Supino reto e Agachamento.',
  },
  {
    term: 'HBW',
    category: 'sigla',
    short: 'Barra W (curvada / EZ)',
    detail:
      'Barra com curvas em formato de "W" que deixa os punhos em um ângulo mais natural e confortável, ideal para tríceps testa e rosca.',
  },
  {
    term: 'HBH',
    category: 'sigla',
    short: 'Barra H (pegada neutra / romana)',
    detail:
      'Barra fechada com pegadas paralelas onde as palmas das mãos ficam voltadas uma para a outra, aliviando os punhos e ativando bem o braquial.',
  },
  {
    term: 'KB',
    category: 'sigla',
    short: 'Kettlebell',
    detail:
      'Peso esférico com alça superior, muito usado em exercícios dinâmicos e funcionais como Swing e Agachamento Goblet.',
  },
  {
    term: 'Pronada / Supinada / Neutra',
    category: 'sigla',
    short: 'Posição das mãos na barra',
    detail:
      'Pronada = palmas voltadas para baixo/frente. Supinada = palmas voltadas para cima/rosto. Neutra = palmas voltadas uma para a outra (como segurar um martelo).',
  },
  {
    term: 'Unilateral',
    category: 'sigla',
    short: 'Um lado de cada vez',
    detail:
      'Faça todas as repetições com um braço ou uma perna e depois repita o mesmo número no outro lado antes de descansar.',
  },

  // Métodos de séries e intensidade
  {
    term: 'Pirâmide (Crescente / Decrescente)',
    category: 'metodo',
    short: 'Ajuste progressivo de peso e reps',
    detail:
      'Pirâmides podem alterar carga e repetições entre séries; somente a sequência de repetições não confirma como variar o peso. Siga a orientação explícita da ficha.',
  },
  {
    term: 'Cluster sets',
    category: 'metodo',
    short: 'Série fracionada com micropausas',
    detail:
      'Cada série é dividida em mini-blocos separados por pausas curtas de 10–15s (ex: 5+5+5 ou 3+3+3). Só ao fechar todos os mini-blocos você faz o descanso longo.',
  },
  {
    term: 'Drop-set',
    category: 'metodo',
    short: 'Reduzir a carga sem descansar',
    detail:
      'Após a etapa inicial, reduza a carga conforme a prescrição e continue a série; anote carga e repetições das etapas sem assumir uma porcentagem universal.',
  },
  {
    term: 'Bi-set / Super-set / Tri-set',
    category: 'metodo',
    short: 'Exercícios seguidos sem pausa',
    detail:
      'Você executa dois (bi-set/super-set) ou três (tri-set) exercícios seguidos sem intervalo; só descansa depois de completar a sequência.',
  },
  {
    term: 'Rest-pause',
    category: 'metodo',
    short: 'Pausa curta de 10–15s na mesma carga',
    detail:
      'Vá até perto da falha, apoie o peso por 10–15 segundos e faça mais algumas repetições extras com a mesma carga antes do descanso normal.',
  },
  {
    term: 'Método 21 (Rosca 21)',
    category: 'metodo',
    short: '7 inferiores + 7 superiores + 7 completas',
    detail:
      'Sem soltar o peso, faça 7 repetições na metade de baixo do movimento, 7 na metade de cima e finalize com 7 repetições em amplitude completa.',
  },
  {
    term: 'FST-7',
    category: 'metodo',
    short: '7 séries com descanso curto (30–45s)',
    detail:
      'Sete séries seguidas no último exercício do grupo muscular, com pausas bem curtas para maximizar o bombeamento sanguíneo.',
  },
  {
    term: 'Tabata (20s / 10s × 8)',
    category: 'metodo',
    short: 'Protocolo intervalado de 4 minutos',
    detail:
      '8 rodadas seguidas alternando 20 segundos executando o exercício sem parar + 10 segundos de pausa rápida. Total exato de 4 minutos.',
  },
  {
    term: 'EMOM / AMRAP',
    category: 'metodo',
    short: 'Métodos controlados por relógio',
    detail:
      'EMOM: a cada início de minuto faça as reps marcadas e descanse o tempo restante. AMRAP: faça o máximo de reps/voltas limpas dentro do tempo definido.',
  },
  {
    term: 'HIIT',
    category: 'metodo',
    short: 'Cardio intervalado de alta intensidade',
    detail:
      'Alterne blocos curtos em ritmo forte (tiros) com blocos de recuperação em ritmo leve.',
  },
  {
    term: 'RPE / RIR',
    category: 'metodo',
    short: 'Escala de esforço da série',
    detail:
      'RPE 8 (ou RIR 2) significa terminar a série sentindo que ainda conseguiria fazer no máximo 2 repetições extras com boa técnica. RPE 9 = 1 rep na reserva.',
  },
  {
    term: '3x máx. / Falha',
    category: 'metodo',
    short: 'Máximo de repetições limpas',
    detail:
      'Faça quantas repetições conseguir mantendo a postura correta, encerrando a série quando a técnica começar a falhar.',
  },

  // Termos técnicos e postura
  {
    term: 'Tronco fletido',
    category: 'anatomia',
    short: 'Tronco inclinado à frente',
    detail:
      'Inclinar o tronco para frente dobrando o quadril, mantendo a coluna reta (sem curvar a lombar) durante toda a execução.',
  },
  {
    term: 'Flexão plantar',
    category: 'anatomia',
    short: 'Exercício de panturrilha',
    detail:
      'Nome técnico para o movimento de empurrar a ponta dos pés para baixo e elevar os calcanhares, trabalhando a panturrilha.',
  },
  {
    term: 'Along. de psoas',
    category: 'anatomia',
    short: 'Alongamento do flexor do quadril',
    detail:
      'O psoas liga a coluna lombar à frente da coxa. Alongar semi-ajoelhado melhora a mobilidade do quadril antes de agachar.',
  },
  {
    term: 'Cadência (ex: 3010 / 3-1-1-0)',
    category: 'anatomia',
    short: 'Velocidade de cada fase',
    detail:
      'Indica quantos segundos levar em cada fase: ex. 3-0-1-0 significa descer em 3 segundos, 0s de pausa embaixo, subir em 1 segundo e 0s no topo.',
  },
];

/**
 * Automatically extracts plain-Portuguese explanations for any exercise name/reps/rest/notes
 * dynamically based on the actual imported prescription.
 */
export function detectExerciseExplanations(params: {
  name: string;
  reps?: string;
  prescriptionLabel?: string;
  restLabel?: string;
  prescribedLoad?: string;
  notes?: string;
}): TermExplanation[] {
  const combined = `${params.name} ${params.reps ?? ''} ${params.prescriptionLabel ?? ''} ${params.restLabel ?? ''} ${params.prescribedLoad ?? ''} ${params.notes ?? ''}`;
  const lower = combined.toLowerCase();
  const out: TermExplanation[] = [];

  const add = (term: string, meaning: string) => {
    if (!out.some((item) => item.term === term)) {
      out.push({ term, meaning });
    }
  };

  // Equipment & grip acronyms
  if (/\bhbc\b/i.test(combined)) {
    add('HBC', 'Halteres (Barra Curta) — use um halter livre em cada mão.');
  }
  if (/\bhbw\b/i.test(combined)) {
    add('HBW', 'Barra W (barra curvada) — deixa os punhos em posição mais confortável.');
  }
  if (/\bhbm\b/i.test(combined)) {
    add('HBM', 'Barra Média reta (barra tradicional de tamanho intermediário).');
  }
  if (/\bhbl\b/i.test(combined)) {
    add('HBL', 'Barra Longa reta (barra reta tradicional/olímpica).');
  }
  if (/\bhbh\b/i.test(combined)) {
    add('HBH', 'Barra H (barra romana de pegada neutra, com as palmas voltadas uma para a outra).');
  }
  if (/\bkb\b/i.test(combined)) {
    add('KB', 'Kettlebell — peso com alça superior usado para movimentos dinâmicos ou de força.');
  }
  if (/pron\.\s*aberta|pronada\s+aberta/i.test(lower)) {
    add('Pron. aberta', 'Pegada com palmas voltadas para baixo e mãos mais abertas que os ombros.');
  } else if (/\bpron(?:ada|\.)\b/i.test(lower)) {
    add('Pegada pronada', 'Palmas das mãos voltadas para baixo ou para frente.');
  }
  if (/\bsupinad[ao]|\bsup\./i.test(lower)) {
    add('Pegada supinada', 'Palmas das mãos voltadas para cima / para o seu rosto.');
  }
  if (/pegada\s+neutra|\bneutra\b/i.test(lower)) {
    add('Pegada neutra', 'Palmas das mãos voltadas uma para a outra (como pegada de martelo).');
  }
  if (/unilateral|\bunil\.|cada\s+lado|cada\s+perna|\/\s*lado/i.test(lower)) {
    add('Unilateral', 'Execute um lado de cada vez (direita e depois esquerda) antes de contar o descanso.');
  }
  if (/tronco\s+fletido/i.test(lower)) {
    add('Tronco fletido', 'Incline o tronco para frente pelo quadril mantendo a coluna reta.');
  }
  if (/flex[aã]o\s+plantar/i.test(lower)) {
    add('Flexão plantar', 'Nome técnico para exercício de panturrilha (subir e descer os calcanhares).');
  }
  if (/psoas/i.test(lower)) {
    add('Psoas semi-ajoelhado', 'Apoie um joelho no chão e o outro pé à frente, empurrando suavemente o quadril à frente para alongar a frente do quadril.');
  }
  if (/canoa/i.test(lower)) {
    add('Abdominal canoa', 'Deitado de costas (Hollow Hold): cole a lombar no chão, tire ombros e pernas estendidas alguns centímetros do solo formando uma "canoa" e segure firme.');
  }
  if (/pendurada\s+passiva/i.test(lower)) {
    add('Pendurada passiva', 'Segure na barra fixa e deixe o corpo pendurado relaxando os ombros e alongando coluna e dorsais pelo tempo marcado.');
  }
  if (/no\s+rack/i.test(lower)) {
    add('No rack', 'Agachamento livre com barra longa usando a gaiola/suporte de agachamento (Power Rack) com travas de segurança.');
  }
  if (/pico\s+de\s+contra[cç][aã]o|isometria\s+no\s+topo/i.test(lower)) {
    add('Pico de contração', 'Segure firme por 1–2 segundos no ponto máximo de contração de cada repetição antes de voltar.');
  }

  // Training methods (100% dynamic based on the sheet's actual numbers)
  const clusterMatch = combined.match(/\((\d+(?:\+\d+)+)\)/);
  if (/cluster/i.test(lower) || clusterMatch) {
    const seq = clusterMatch ? clusterMatch[1] : 'blocos';
    const parts = clusterMatch ? clusterMatch[1].split('+') : [];
    const detail =
      parts.length >= 2
        ? `Divida cada série em ${parts.length} mini-blocos (${parts.join(' → ')} reps) com pausa rápida de 10–15s entre eles; só faça o descanso longo ao fechar o bloco.`
        : 'Série fracionada em mini-blocos com micropausas de 10–15s entre eles antes do descanso longo.';
    add(clusterMatch ? `Cluster sets (${seq})` : 'Cluster sets', detail);
  }
  if (/drop[\s-]*set/i.test(lower)) {
    add(
      'Drop-set',
      'Ao terminar as repetições, reduza o peso em ~20–30% sem descanso e faça mais repetições até perto da falha.'
    );
  }
  if (/tri[\s-]*set/i.test(lower)) {
    add(
      'Tri-set',
      'Execute os três exercícios da sequência um atrás do outro sem descanso; só descanse ao terminar o terceiro.'
    );
  } else if (/bi[\s-]*set|super[\s-]*set|conjugad/i.test(lower)) {
    add(
      'Bi-set / Super-set',
      'Execute este exercício e passe imediatamente para o próximo exercício do par sem descansar entre eles.'
    );
  }
  if (/rest[\s-]*pause/i.test(lower)) {
    add(
      'Rest-pause',
      'Chegue perto da falha, descanse apenas 10–15s com a mesma carga e faça mais repetições extras.'
    );
  }
  if (/\b21\b/.test(params.name) || /m[eé]todo\s*21|rosca\s*21/i.test(lower)) {
    add(
      'Método 21',
      'Faça 7 reps na metade inferior + 7 reps na metade superior + 7 reps completas sem soltar o peso.'
    );
  }
  if (/fst[\s-]*7/i.test(lower)) {
    add(
      'FST-7',
      '7 séries seguidas com descanso bem curto (30–45s) para maximizar o estímulo metabólico no músculo alvo.'
    );
  }
  if (/\bgvt\b/i.test(lower)) {
    add(
      'GVT (10×10)',
      'Dez séries de dez repetições. Carga e intervalo devem seguir a ficha, sem percentuais fixos presumidos pelo aplicativo.'
    );
  }
  if (/\bemom\b/i.test(lower)) {
    add(
      'EMOM',
      'A cada início de minuto faça as repetições prescritas e descanse os segundos que sobrarem até virar o próximo minuto.'
    );
  }
  if (/\bamrap\b/i.test(lower)) {
    add(
      'AMRAP',
      'Faça o máximo de repetições ou voltas com técnica limpa dentro do tempo estipulado.'
    );
  }
  const rpeVal = combined.match(/\brpe\s*(\d+(?:[.,]\d+)?)/i);
  const rirVal = combined.match(/\brir\s*(\d+)/i);
  if (rpeVal) {
    const reserve = Math.max(0, Math.round(10 - parseFloat(rpeVal[1].replace(',', '.'))));
    add(
      `RPE ${rpeVal[1]}`,
      `Escala de esforço (0–10): termine a série sentindo que ainda conseguiria fazer cerca de ${reserve} ${reserve === 1 ? 'repetição limpa' : 'repetições limpas'}.`
    );
  } else if (rirVal) {
    add(
      `RIR ${rirVal[1]}`,
      `Repetições em reserva: pare a série quando ainda sobrarem ${rirVal[1]} ${rirVal[1] === '1' ? 'repetição limpa' : 'repetições limpas'} possíveis.`
    );
  }
  const tempoHyphen = combined.match(/\b([1-5])-([0-4])-([1-4])-([0-4])\b/);
  const tempoCompact = combined.match(
    /(?:cad[eê]ncia|tempo)\s*[:=]?\s*([1-5])([0-4])([1-4])([0-4])\b/i
  );
  const tempoMatch = tempoHyphen ?? tempoCompact;
  if (tempoMatch) {
    const tempoLabel = `${tempoMatch[1]}-${tempoMatch[2]}-${tempoMatch[3]}-${tempoMatch[4]}`;
    add(
      `Cadência (${tempoLabel})`,
      `${tempoMatch[1]}s descendo (excêntrica), ${tempoMatch[2]}s pausa embaixo, ${tempoMatch[3]}s subindo (concêntrica), ${tempoMatch[4]}s no topo.`
    );
  }
  if (/tabata/i.test(lower)) {
    add(
      'Tabata',
      'Rodadas seguidas alternando 20 segundos em execução contínua com 10 segundos de pausa rápida.'
    );
  }
  if (/\bhiit\b/i.test(lower)) {
    add(
      'HIIT',
      'Intervalos curtos em ritmo forte (tiros) alternados com recuperação em ritmo bem leve.'
    );
  }
  const compoundWarmup = combined.match(/(\d\s*[x×]\s*\d{1,2}\s*\+\s*\d\s*[x×]\s*\d{1,2}(?:\s*\+\s*\d\s*[x×]\s*\d{1,2})?)/i);
  if (compoundWarmup) {
    add(
      `${compoundWarmup[1].replace(/\s+/g, ' ')} (Aquecimento)`,
      'Séries de preparação. Ajuste a carga somente quando a ficha indicar; anote as repetições de cada etapa.'
    );
  }
  const pyrSource = combined.replace(/(?:cad[eê]ncia|tempo)\s*[:=]?\s*\d+(?:-\d+){2,3}/gi, '');
  const pyrMatch = pyrSource.match(/\b(\d{1,2}(?:-\d{1,2}){2,5})\b/);
  if (pyrMatch) {
    const seqNums = pyrMatch[1].split('-').map((n) => parseInt(n, 10));
    const isValidPyramid = seqNums.every((n) => n >= 2) && Math.max(...seqNums) >= 6;
    if (isValidPyramid && seqNums[0] > seqNums[seqNums.length - 1]) {
      add(
        `Pirâmide crescente (${pyrMatch[1]})`,
        'As repetições diminuem a cada série; aumente a carga somente se a ficha indicar pirâmide crescente.'
      );
    } else if (isValidPyramid && seqNums[0] < seqNums[seqNums.length - 1]) {
      add(
        `Pirâmide decrescente (${pyrMatch[1]})`,
        'As repetições aumentam ao longo das séries; reduza a carga somente se a ficha indicar pirâmide decrescente.'
      );
    }
  }
  if (
    /m[aá]x\.?|falha/i.test(params.reps ?? '') ||
    /m[aá]x\.?|falha/i.test(params.prescriptionLabel ?? '')
  ) {
    add(
      'Máx. / Até a falha',
      'Faça quantas repetições conseguir mantendo o movimento limpo e controlado, sem perder a postura.'
    );
  }
  if (/ap[oó]s\s+completar\s+2\s+lados/i.test(lower)) {
    add(
      'Descanso após os 2 lados',
      'Complete o tempo ou repetições de um lado e logo em seguida do outro; só então faça o descanso marcado.'
    );
  }

  return out;
}