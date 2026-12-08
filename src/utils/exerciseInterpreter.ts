import type { WorkoutExercise } from '../types/workout';
import { formatRestLabel } from './workoutLogic';

export type MovementPattern =
  | 'bench_press'
  | 'chest_fly'
  | 'shoulder_press'
  | 'lateral_raise'
  | 'rear_delt_fly'
  | 'triceps_skullcrusher'
  | 'triceps_overhead'
  | 'triceps_pushdown'
  | 'pulldown'
  | 'row'
  | 'upright_row'
  | 'biceps_curl'
  | 'squat'
  | 'lunge'
  | 'hinge'
  | 'glute_kickback'
  | 'leg_extension'
  | 'leg_curl'
  | 'hip_abduction'
  | 'calf_raise'
  | 'core_crunch'
  | 'isometric_hold'
  | 'mobility'
  | 'cardio_run'
  | 'cardio_bike'
  | 'cardio_functional';

export interface PracticalGuide {
  /** Direct 1–2 sentence explanation of what the trainer's prescription means in practice */
  whatToDo: string;
  /** How to pick load or intensity for this exact set/rep/rest structure */
  intensityCue: string;
  /** Simple breathing & tempo cue */
  rhythmCue: string;
}

/**
 * Infers the biomechanical movement pattern for an exercise ONLY when there is a genuine
 * match by templateId, name keywords, or primary muscle. Returns null for truly unrecognized
 * custom exercises so the UI never displays an unrelated bench-press animation.
 */
export function inferMovementPattern(exercise: WorkoutExercise): MovementPattern | null {
  const id = (exercise.templateId ?? '').toLowerCase();
  const name = exercise.name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // Mobility & Stretching
  if (
    id.includes('mobilidade') ||
    /mobilidade|mob\.|along\.|alongamento|psoas|bastao/.test(name)
  ) {
    return 'mobility';
  }

  // Cardio Bike / Cycling
  if (id.includes('bike') || /\bbike\b|bicicleta\s+ergom|spinning|ergometrica/.test(name)) {
    return 'cardio_bike';
  }

  // Cardio Functional / Burpee / Polichinelo / Jump rope / Escalador
  if (
    id === 'burpee' ||
    id === 'polichinelo' ||
    id === 'escalador' ||
    id === 'pular-corda' ||
    /burpee|polichinelo|jumping\s*jack|escalador|mountain\s*climber|pular\s+corda/.test(name)
  ) {
    return 'cardio_functional';
  }

  // Cardio / Running / Treadmill / Elliptical / Stairs
  if (
    id.includes('corrida') ||
    id.includes('caminhada') ||
    id.includes('eliptico') ||
    id.includes('escada') ||
    /corrida|hiit|esteira|eliptico|transport|escada|stairmaster|tiros\s+de|trote/.test(name)
  ) {
    return 'cardio_run';
  }

  // Isometric holds (Plank, Side plank, Hollow hold, Dead hang, Wall sit)
  if (
    id.includes('prancha') ||
    id.includes('pendurada') ||
    id.includes('canoa') ||
    /prancha|pendurada|isometr|canoa|hollow|dead\s*hang|cadeirinha/.test(name)
  ) {
    return 'isometric_hold';
  }

  // Core / Abs dynamic
  if (
    id.includes('abdominal') ||
    id === 'roda-abdominal' ||
    id === 'dead-bug' ||
    /abdom|abd\.|remador|infra|supra|crunch|giro\s+russo|russian\s*twist|roda\s+abdom|rodinha|dead\s*bug|inseto\s+morto/.test(
      name
    )
  ) {
    return 'core_crunch';
  }

  // Glute kickback / 4 apoios / Coice glúteo
  if (
    id.includes('gluteo') ||
    (/gluteo/.test(name) && /polia|cabo|coice|apoio|caneleira|maquina|extensao/.test(name)) ||
    /extensao\s+de\s+quadril/.test(name)
  ) {
    return 'glute_kickback';
  }

  // Rear delt fly / Voador inverso / Manguito
  if (
    id.includes('crucifixo-inverso') ||
    id.includes('voador-inverso') ||
    id.includes('face-pull') ||
    id.includes('manguito') ||
    /crucifixo\s+invert|voador\s+invers|voador\s+invert|peck\s*deck\s+invers|posterior\s+de\s+ombro|face\s*pull|manguito|rotacao\s+externa/.test(
      name
    )
  ) {
    return 'rear_delt_fly';
  }

  // Chest fly / Peck deck / Crossover
  if (
    id.includes('crucifixo') ||
    id.includes('crossover') ||
    /crucifixo|peck\s*deck|pec\s*deck|voador|crossover|fly/.test(name)
  ) {
    return 'chest_fly';
  }

  // Bench press / Pushup / Dips
  if (
    id.includes('supino') ||
    id.includes('flexao-bracos') ||
    id.includes('paralelas') ||
    /supino|flexao\s+de\s+brac|paralela|mergulho\s+peito|chest\s+press/.test(name)
  ) {
    return 'bench_press';
  }

  // Lateral / Front shoulder raise
  if (
    id.includes('elevacao-lateral') ||
    id.includes('elevacao-frontal') ||
    /abducao\s+dos?\s+ombro|elevacao\s+lateral|elevacao\s+frontal/.test(name)
  ) {
    return 'lateral_raise';
  }

  // Upright row / Shrug
  if (
    id.includes('remada-alta') ||
    id.includes('encolhimento') ||
    /remada\s+alta|encolhimento|trapezio/.test(name)
  ) {
    return 'upright_row';
  }

  // Shoulder press
  if (
    id.includes('desenvolvimento') ||
    /desenvolvimento|militar|shoulder\s+press|arnold/.test(name)
  ) {
    return 'shoulder_press';
  }

  // Triceps skullcrusher
  if (
    id.includes('triceps-testa') ||
    /triceps\s+testa|testa\s+no\s+banco|skull/.test(name)
  ) {
    return 'triceps_skullcrusher';
  }

  // Triceps overhead / francês
  if (
    id.includes('triceps-frances') ||
    /triceps\s+frances|frances|acima\s+da\s+cabeca/.test(name)
  ) {
    return 'triceps_overhead';
  }

  // Triceps pushdown / kickback / dips
  if (
    id.includes('triceps') ||
    /triceps|corda\s+polia|pulley\s+triceps|kickback|mergulho\s+(?:no\s+)?banco/.test(name)
  ) {
    return 'triceps_pushdown';
  }

  // Pulldown / Pullups / Pullover
  if (
    id.includes('puxada') ||
    id.includes('barra-fixa') ||
    id.includes('pulldown') ||
    id.includes('pullover') ||
    /puxada|barra\s+fixa|chin\s*up|pulldown|pull\s*down|pullover|graviton/.test(name)
  ) {
    return 'pulldown';
  }

  // Rows
  if (id.includes('remada') || /remada|serrote|cavalinho/.test(name)) {
    return 'row';
  }

  // Biceps curls / Forearms
  if (
    id.includes('rosca') ||
    id.includes('flexao-punho') ||
    /rosca|biceps|scott|martelo|concentrada|flexao\s+de\s+punho/.test(name)
  ) {
    return 'biceps_curl';
  }

  // Calf raise / Flexão plantar
  if (
    id.includes('panturrilha') ||
    /panturrilha|flexao\s+plantar|gemeos|soleo/.test(name)
  ) {
    return 'calf_raise';
  }

  // Leg curl / Flexora / Flexão de joelhos
  if (
    id.includes('flexora') ||
    id.includes('flexao-joelho') ||
    /flexora|flexao\s+de\s+joelho|leg\s+curl/.test(name)
  ) {
    return 'leg_curl';
  }

  // Leg extension / Extensora
  if (id.includes('extensora') || /extensora|extensao\s+de\s+joelho/.test(name)) {
    return 'leg_extension';
  }

  // Hip abduction / adduction
  if (id.includes('abdutora') || id.includes('adutora') || /abdutora|adutora/.test(name)) {
    return 'hip_abduction';
  }

  // Hinge / Stiff / Deadlift / Hip thrust / Good morning / Kettlebell Swing / Lombar
  if (
    id.includes('stiff') ||
    id.includes('terra') ||
    id.includes('elevacao-pelvica') ||
    id.includes('lombar') ||
    id.includes('bom-dia') ||
    id.includes('kettlebell-swing') ||
    /stiff|terra|rdl|romeno|elevacao\s+pelvica|ponte\s+gluteo|hip\s+thrust|banco\s+romano|lombar|bom\s+dia|good\s+morning|kettlebell\s+swing/.test(
      name
    )
  ) {
    return 'hinge';
  }

  // Lunges / Split squat / Afundo / Búlgaro / Step-up
  if (
    id.includes('afundo') ||
    id.includes('bulgaro') ||
    id.includes('subida-banco') ||
    /afundo|passada|bulgaro|avanco|lunge|step\s*up|subida\s+(?:no\s+)?banco/.test(name)
  ) {
    return 'lunge';
  }

  // Squat / Leg Press / Hack
  if (
    id.includes('agachamento') ||
    id.includes('leg-press') ||
    /agachamento|leg\s*press|hack/.test(name)
  ) {
    return 'squat';
  }

  // Fallback ONLY if primaryMuscles was explicitly set on the exercise
  const primary = exercise.primaryMuscles?.[0];
  if (primary === 'chest') return 'bench_press';
  if (primary === 'shoulders') return 'shoulder_press';
  if (primary === 'triceps') return 'triceps_pushdown';
  if (primary === 'biceps') return 'biceps_curl';
  if (primary === 'lats') return 'pulldown';
  if (primary === 'middle_back') return 'row';
  if (primary === 'quadriceps') return 'squat';
  if (primary === 'hamstrings') return 'hinge';
  if (primary === 'glutes') return 'glute_kickback';
  if (primary === 'calves') return 'calf_raise';
  if (primary === 'abdominals') return 'core_crunch';

  return null;
}

function parseLowestRep(reps: string): number | null {
  const nums = reps.match(/\d+/g)?.map((n) => parseInt(n, 10)) ?? [];
  if (nums.length === 0) return null;
  return Math.min(...nums);
}

/**
 * Generates a clear, plain-Portuguese practical explanation dynamically tailored to
 * ANY exercise and ANY prescription from ANY personal trainer's routine.
 */
export function buildPracticalGuide(exercise: WorkoutExercise): PracticalGuide {
  const combined = `${exercise.name} ${exercise.reps} ${exercise.prescriptionLabel ?? ''} ${exercise.restLabel ?? ''} ${exercise.prescribedLoad ?? ''} ${exercise.notes ?? ''}`;
  const lower = combined.toLowerCase();
  const restText = exercise.restLabel ?? formatRestLabel(exercise.restSeconds);
  const pattern = inferMovementPattern(exercise);
  const isUnilateral =
    /unilateral|cada\s+lado|cada\s+perna|\/\s*lado|serrote|concentrada|afundo|passada|bulgaro|gluteo.*polia|gluteo.*apoio|step[\s-]*up|subida\s+(?:no\s+)?banco|manguito/i.test(
      lower
    );

  // 1. Tabata protocol
  if (/tabata/i.test(lower) || /20s\s*[-·]\s*8x/i.test(lower)) {
    const rounds = exercise.sets || 8;
    return {
      whatToDo: `Protocolo Tabata: faça ${rounds} rodadas seguidas alternando ${exercise.reps} em execução contínua com ${restText} de pausa rápida.`,
      intensityCue: `Mantenha o ritmo firme durante o tempo ativo sem perder a técnica; use as ${rounds} caixas (R1–R${rounds}) para acompanhar em qual rodada você está.`,
      rhythmCue: 'Respiração constante e ritmada — evite prender o ar durante os blocos ativos.',
    };
  }

  // 2. EMOM protocol
  if (/\bemom\b/i.test(lower)) {
    return {
      whatToDo: `Protocolo EMOM (Every Minute on the Minute): a cada início de minuto faça a tarefa prescrita (${exercise.reps}) e use os segundos que sobrarem do minuto como descanso.`,
      intensityCue:
        'Escolha um ritmo/carga que permita terminar as repetições em 30–40s para ter fôlego antes de virar o próximo minuto.',
      rhythmCue: 'Mantenha cadência firme e respiração controlada para não perder técnica nos minutos finais.',
    };
  }

  // 3. AMRAP protocol
  if (/\bamrap\b/i.test(lower)) {
    return {
      whatToDo: `Protocolo AMRAP: realize o máximo de repetições ou voltas limpas possíveis dentro do tempo marcado (${exercise.reps}) mantendo boa postura.`,
      intensityCue:
        'Evite queimar toda a energia no começo — sustente um ritmo forte, porém constante, até zerar o relógio.',
      rhythmCue: 'Respire de forma contínua e faça micro-pausas curtas apenas se a forma começar a cair.',
    };
  }

  // 4. HIIT intervals (works for 30s, 45s, 1 min, bike, corrida, corda, etc.)
  if (/\bhiit\b/i.test(lower) || /tiros?\s+de/i.test(lower)) {
    return {
      whatToDo: `Faça ${exercise.sets} blocos alternando ${exercise.reps} em ritmo forte com ${restText} em ritmo bem leve para recuperar o fôlego.`,
      intensityCue: `Durante os ${exercise.reps} de tiro, o esforço deve ser alto o suficiente para dificultar a fala no final, mas sustentável até o último bloco.`,
      rhythmCue: 'Aqueça 2–3 minutos em ritmo leve antes do 1º tiro e desacelere suavemente ao terminar.',
    };
  }

  // 5. Steady-state cardio (running, bike, elliptical, stairs, incline walk, jump rope)
  if (
    (pattern === 'cardio_run' || pattern === 'cardio_bike') &&
    (/\bmin\b/i.test(exercise.reps) || /cont[ií]nu|esteira|bike|el[ií]ptico|escada|caminhada/i.test(lower))
  ) {
    const loadDetail = exercise.prescribedLoad ? ` (${exercise.prescribedLoad})` : '';
    return {
      whatToDo: `Cardio contínuo por ${exercise.reps}${loadDetail} mantendo esforço constante do início ao fim.`,
      intensityCue:
        'Ajuste velocidade, inclinação ou resistência em um nível desafiador que você consiga sustentar sem precisar parar antes do tempo.',
      rhythmCue: 'Postura ereta, ombros relaxados e respiração cadenciada.',
    };
  }

  // 6. Cluster sets — dynamically reads ANY cluster structure e.g. (5+5+5), (3+3+3), (4+4+4+4)
  const clusterBlocksMatch = combined.match(/\((\d+(?:\+\d+)+)\)/);
  if (/cluster/i.test(lower) || clusterBlocksMatch) {
    const parts = clusterBlocksMatch ? clusterBlocksMatch[1].split('+') : ['5', '5', '5'];
    const totalPerSet = parts.reduce((acc, n) => acc + parseInt(n, 10), 0);
    const microRestMatch = combined.match(/(\d{1,2}\s*(?:"|s|seg))\s*entre\s*(?:reps|blocos|mini)/i);
    const microRest = microRestMatch ? microRestMatch[1].replace(/\s+/g, '') : '10–15s';
    const seqText = parts.map((p) => `${p} reps`).join(` → ${microRest} → `);
    return {
      whatToDo: `Cluster set em ${exercise.sets} séries: cada série é dividida em ${parts.length} mini-blocos (${seqText}, totalizando ${totalPerSet} reps). Só ao fechar os ${parts.length} mini-blocos faça o descanso longo de ${formatRestLabel(exercise.restSeconds)}.`,
      intensityCue:
        'As micropausas permitem usar carga mais alta e manter a qualidade técnica em todas as repetições do bloco.',
      rhythmCue: 'Expire na fase de força e mantenha a descida controlada mesmo nos últimos mini-blocos.',
    };
  }

  // 7. Método 21 (Rosca 21)
  if (/\b21\b/.test(exercise.name) || /m[eé]todo\s*21|rosca\s*21/i.test(lower)) {
    return {
      whatToDo: `Método 21 (${exercise.sets} séries, ${restText} de descanso): em cada série faça 7 reps da metade inferior + 7 reps da metade superior + 7 reps completas sem soltar o peso.`,
      intensityCue:
        'Use carga moderada — o volume contínuo de 21 repetições gera alto acúmulo metabólico no final da série.',
      rhythmCue: 'Cotovelos fixos ao lado do corpo e zero balanço de tronco nas últimas 7 reps completas.',
    };
  }

  // 8. FST-7
  if (/fst[\s-]*7/i.test(lower)) {
    return {
      whatToDo: `Método FST-7: execute 7 séries seguidas de ${exercise.reps} com descanso curto (${restText}) para maximizar o fluxo sanguíneo no músculo alvo.`,
      intensityCue:
        'Escolha uma carga que permita manter a execução limpa da 1ª à 7ª série mesmo com a fadiga acumulando.',
      rhythmCue: 'Amplitude completa com controle; respire fundo nos intervalos curtos.',
    };
  }

  // 9. GVT (10x10)
  if (/\bgvt\b/i.test(lower) || (exercise.sets === 10 && /^10$/.test(exercise.reps.trim()))) {
    return {
      whatToDo: `Protocolo GVT (10×10): faça 10 séries de 10 repetições usando sempre a mesma carga e respeitando exatamente ${restText} de descanso.`,
      intensityCue:
        'Comece com cerca de 60% da sua carga máxima — as primeiras séries parecerão leves, mas a fadiga acumula rápido a partir da 6ª série.',
      rhythmCue: 'Mantenha cadência firme e consistente em todas as 10 séries.',
    };
  }

  // 10. Compound warmup or warmup phase (dynamically reads ANY warmup sets/reps)
  const compoundWarmupMatches = Array.from(
    (exercise.prescriptionLabel ?? combined).matchAll(/(\d)\s*[x×]\s*(\d{1,2})/gi)
  );
  if (exercise.phase === 'warmup' || compoundWarmupMatches.length >= 2) {
    if (pattern === 'mobility') {
      return {
        whatToDo:
          'Exercício de mobilidade para preparar as articulações antes de pegar peso. Faça com calma, buscando amplitude confortável sem sentir dor.',
        intensityCue:
          'Sem pressa e sem fadigar — o objetivo aqui é "soltar" a articulação para o treino principal render melhor.',
        rhythmCue: 'Movimentos amplos e lentos acompanhados de respiração profunda.',
      };
    }
    if (pattern === 'isometric_hold') {
      return {
        whatToDo: `Fique na posição pelo tempo indicado (${exercise.reps}) em cada uma das ${exercise.sets} séries, descansando ${restText} entre elas.`,
        intensityCue:
          'Foco em ativar pegada, ombros e core sem chegar à exaustão — serve para preparar o corpo para o treino principal.',
        rhythmCue: 'Respire devagar pelo nariz e solte pela boca mantendo o corpo estável.',
      };
    }
    if (compoundWarmupMatches.length >= 2) {
      const stepsDesc = compoundWarmupMatches
        .map((m, idx) => `${idx + 1}ª etapa: ${m[1]}×${m[2]} reps`)
        .join(' → ');
      return {
        whatToDo: `Aquecimento específico com séries progressivas (${stepsDesc}): comece bem leve e suba gradualmente a carga apenas para preparar músculo e articulação.`,
        intensityCue:
          'Termine o aquecimento sentindo o corpo pronto, nunca cansado — guarde a energia para as séries principais.',
        rhythmCue: 'Controle a descida e faça a amplitude completa para "lubrificar" o movimento.',
      };
    }
    return {
      whatToDo: `Aquecimento específico (${exercise.sets}×${exercise.reps}, descanso de ${restText}): faça com carga leve apenas para preparar a musculatura e as articulações.`,
      intensityCue:
        'Mantenha o esforço bem abaixo da falha — o objetivo é ativar o movimento antes das séries pesadas.',
      rhythmCue: 'Movimento fluido, amplitude completa e respiração controlada.',
    };
  }

  // 11. Drop-set
  if (/drop[\s-]*set/i.test(lower)) {
    return {
      whatToDo: `Execute ${exercise.sets}×${exercise.reps} até perto da falha e, sem descansar, reduza a carga em ~20–30% para fazer mais repetições imediatamente. Descanse ${restText} após fechar o drop.`,
      intensityCue: 'Deixe os pesos ou o pino da máquina fáceis de ajustar antes de começar a série.',
      rhythmCue: 'Mantenha o controle mesmo sob fadiga — evite roubar com o tronco.',
    };
  }

  // 12. Bi-set / Super-set / Tri-set
  if (/tri[\s-]*set/i.test(lower)) {
    return {
      whatToDo: `Tri-set: execute este exercício e siga direto para os próximos exercícios da sequência sem intervalo; descanse ${restText} apenas após fechar os três.`,
      intensityCue: 'Deixe os equipamentos organizados antes de iniciar para não quebrar o ritmo.',
      rhythmCue: 'Cadência controlada (~2s na descida) mantendo a respiração ativa.',
    };
  }
  if (/bi[\s-]*set|super[\s-]*set|conjugad/i.test(lower)) {
    return {
      whatToDo: `Faça este exercício (${exercise.sets}×${exercise.reps}) e passe direto para o exercício par sem intervalo; só depois de completar os dois faça o descanso de ${restText}.`,
      intensityCue: 'Separe os dois equipamentos antes de iniciar para não perder o ritmo entre eles.',
      rhythmCue: 'Cadência controlada (~2s na descida) mantendo a respiração ativa.',
    };
  }

  // 13. Rest-pause
  if (/rest[\s-]*pause/i.test(lower)) {
    return {
      whatToDo: `Faça as repetições (${exercise.reps}) até perto da falha, apoie o peso por apenas 10–15 segundos e faça mais algumas repetições extras com a mesma carga. Depois descanse ${restText}.`,
      intensityCue: 'Use carga desafiadora e garanta segurança para apoiar e retomar o peso rápido.',
      rhythmCue: 'Expire na força e controle bem o retorno da carga.',
    };
  }

  // 14. Dynamic Pyramid sequences (ANY 3 to 6 step sequence, ascending OR descending!)
  const pyramidSource = combined.replace(/(?:cad[eê]ncia|tempo)\s*[:=]?\s*\d+(?:-\d+){2,3}/gi, '');
  const pyramidMatch = pyramidSource.match(/\b(\d{1,2}(?:-\d{1,2}){2,5})\b/);
  if (pyramidMatch) {
    const seq = pyramidMatch[1].split('-').map((n) => parseInt(n, 10));
    const isValidRepPyramid = seq.every((n) => n >= 2) && Math.max(...seq) >= 6;
    const isDecreasingReps = isValidRepPyramid && seq[0] > seq[seq.length - 1];
    const isIncreasingReps = isValidRepPyramid && seq[0] < seq[seq.length - 1];
    if (isDecreasingReps) {
      return {
        whatToDo: `Pirâmide crescente em ${exercise.sets} séries (${seq.join(' → ')} reps): comece fazendo ${seq[0]} reps e aumente o peso a cada série seguinte para fazer ${seq.slice(1).join(', ')} reps. Descanse ${restText}.`,
        intensityCue:
          'A última série (menor número de reps) deve ser a mais pesada do exercício, sempre mantendo a postura limpa.',
        rhythmCue: 'Desça controlando em ~2 segundos (inspire) e faça força firme na fase principal (expire).',
      };
    }
    if (isIncreasingReps) {
      return {
        whatToDo: `Pirâmide decrescente em ${exercise.sets} séries (${seq.join(' → ')} reps): comece mais pesado fazendo ${seq[0]} reps e reduza a carga a cada série seguinte para completar ${seq.slice(1).join(', ')} reps. Descanse ${restText}.`,
        intensityCue:
          'A 1ª série é a mais pesada quando você está descansado; depois reduza o peso para sustentar a técnica nas séries mais longas.',
        rhythmCue: 'Controle bem a volta do peso e respire ritmadamente conforme sobem as repetições.',
      };
    }
  }

  // 15. Isometric hold in main workout
  if (pattern === 'isometric_hold' || /\d+\s*(?:"|s|seg)\b/i.test(exercise.reps)) {
    const bothSides = /2\s*lados|cada\s+lado|\/\s*lado/i.test(lower);
    const cleanDuration = exercise.reps.replace(/\/\s*lado|cada\s+lado/i, '').trim();
    return {
      whatToDo: bothSides
        ? `Segure imóvel por ${cleanDuration} de um lado, troque imediatamente para o outro lado e só então descanse ${restText}. Repita ${exercise.sets} vezes.`
        : `Sustente a posição estática por ${cleanDuration} em cada uma das ${exercise.sets} séries, com ${restText} de intervalo.`,
      intensityCue:
        'Mantenha abdômen e glúteos contraídos o tempo todo — pare ou corrija se a lombar começar a ceder.',
      rhythmCue: 'Respire de forma curta e contínua sem travar o fôlego.',
    };
  }

  // 16. Max reps (3x máx. / até a falha)
  if (
    /m[aá]x\.?|falha/i.test(exercise.reps) ||
    /m[aá]x\.?|falha/i.test(exercise.prescriptionLabel ?? '')
  ) {
    return {
      whatToDo: `Faça ${exercise.sets} séries realizando o máximo de repetições que conseguir com boa execução, descansando ${restText} entre cada série.`,
      intensityCue:
        'Encerre a série quando sentir que a próxima repetição já sairia torta ou sem amplitude completa.',
      rhythmCue: 'Desça controlado (inspire) e empurre/puxe firme até o topo (expire).',
    };
  }

  // 17. Standard strength / hypertrophy / endurance by rep range (+ RPE / RIR / Cadência cues if present)
  const lowestRep = parseLowestRep(exercise.reps);
  const unilateralNote = isUnilateral
    ? ' Como é unilateral, complete todas as repetições de um lado e depois do outro antes de contar o descanso.'
    : '';

  const rpeMatch = combined.match(/\brpe\s*(\d+(?:[.,]\d+)?)/i);
  const rirMatch = combined.match(/\brir\s*(\d+)/i);
  const tempoHyphen = combined.match(/\b([1-5])-([0-4])-([1-4])-([0-4])\b/);
  const tempoCompact = combined.match(
    /(?:cad[eê]ncia|tempo)\s*[:=]?\s*([1-5])([0-4])([1-4])([0-4])\b/i
  );
  const tempoMatch = tempoHyphen ?? tempoCompact;

  const customRhythmCue = tempoMatch
    ? `Respeite a cadência ${tempoMatch[1]}-${tempoMatch[2]}-${tempoMatch[3]}-${tempoMatch[4]}: ${tempoMatch[1]}s controlando a descida, ${tempoMatch[2]}s de pausa embaixo, ${tempoMatch[3]}s na subida e ${tempoMatch[4]}s no topo.`
    : null;

  const customIntensityCue = rpeMatch
    ? `Meta RPE ${rpeMatch[1]}: ajuste o peso para terminar a série sentindo que ainda sobrariam cerca de ${Math.max(0, Math.round(10 - parseFloat(rpeMatch[1].replace(',', '.'))))} repetições limpas na reserva.`
    : rirMatch
    ? `Meta RIR ${rirMatch[1]}: termine cada série guardando exatamente ${rirMatch[1]} ${rirMatch[1] === '1' ? 'repetição' : 'repetições'} na reserva sem perder a técnica.`
    : null;

  if (lowestRep !== null && lowestRep <= 6) {
    return {
      whatToDo: `Série principal de força (${exercise.sets}×${exercise.reps}): foque em carga alta com execução impecável e respeite os ${restText} inteiros de descanso.${unilateralNote}`,
      intensityCue:
        customIntensityCue ??
        'Escolha um peso pesado onde a última repetição seja bem difícil, sobrando no máximo 1–2 reps na reserva.',
      rhythmCue:
        customRhythmCue ??
        'Trave o abdômen antes de descer (~2s controlado, inspirando) e suba com firmeza (expirando).',
    };
  }

  if (lowestRep !== null && lowestRep >= 18) {
    return {
      whatToDo: `Série de alta repetição (${exercise.sets}×${exercise.reps}) com descanso de ${restText} para resistência muscular e estímulo metabólico.${unilateralNote}`,
      intensityCue:
        customIntensityCue ??
        'Use ritmo constante e movimento limpo sem pausar no meio da série.',
      rhythmCue:
        customRhythmCue ??
        'Solte o ar a cada contração mantendo o músculo alvo sob tensão contínua.',
    };
  }

  // Classic hypertrophy range (7–17 reps)
  return {
    whatToDo: `Série de hipertrofia (${exercise.sets}×${exercise.reps}) com ${restText} de descanso entre séries.${unilateralNote}`,
    intensityCue:
      customIntensityCue ??
      'Use uma carga em que as últimas 2 ou 3 repetições fiquem realmente desafiadoras sem precisar balançar o corpo.',
    rhythmCue:
      customRhythmCue ??
      'Controle a volta do peso em ~2 segundos (inspire) e contraia firme na puxada/empurrada (expire).',
  };
}
