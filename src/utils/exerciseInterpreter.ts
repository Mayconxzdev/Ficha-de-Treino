import type { WorkoutExercise } from '../types/workout';
import {getPrescription,durationLabel} from './trainingPrescription';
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
    /corrida|esteira|eliptico|transport|escada|stairmaster|trote/.test(name)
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
  const combined = `${exercise.name} ${exercise.reps} ${exercise.prescriptionLabel ?? ''} ${exercise.restLabel ?? ''} ${exercise.prescribedLoad ?? ''} ${exercise.notes ?? ''} ${exercise.methodNotes ?? ''}`;
  const lower = combined.toLowerCase();
  const p=getPrescription(exercise);
  const restText = exercise.restLabel ?? formatRestLabel(exercise.restSeconds);
  const explicitlyIncreasing = p.method==='pyramid_up';
  const explicitlyDecreasing = p.method==='pyramid_down';
  const pattern = inferMovementPattern(exercise);
  const isUnilateral =
    /unilateral|cada\s+lado|cada\s+perna|\/\s*lado|serrote|concentrada|afundo|passada|bulgaro|gluteo.*polia|gluteo.*apoio|step[\s-]*up|subida\s+(?:no\s+)?banco|manguito/i.test(
      lower
    );

  if(p.needsReview)return {whatToDo:'Prescrição intervalada incompleta. Confirme os tempos de execução e recuperação no editor antes de treinar.',intensityCue:'Siga a intensidade prescrita pelo profissional, sem assumir valores.',rhythmCue:'Respeite o movimento e as orientações da ficha.'};
  // 1. Tabata protocol
  if (p.protocol==='tabata') {
    const rounds = exercise.sets;
    const active=p.rows[0]?.workSeconds;
    const recovery=p.rows[0]?.recoverySeconds??0;
    return {
      whatToDo: `Protocolo Tabata: faça ${rounds} rodadas seguidas alternando ${active!==undefined?durationLabel(active):exercise.reps} de execução e ${durationLabel(recovery)} de recuperação conforme a ficha.`,
      intensityCue: `Mantenha o ritmo firme durante o tempo ativo sem perder a técnica; registre cada rodada realmente concluída.`,
      rhythmCue: 'Respiração constante e ritmada — evite prender o ar durante os blocos ativos.',
    };
  }

  // 2. EMOM protocol
  if (p.protocol==='emom') {
    return {
      whatToDo: `Protocolo EMOM (Every Minute on the Minute): a cada início de minuto faça a tarefa prescrita (${p.rows[0]?.target??'confirme as repetições'}) e use os segundos que sobrarem do minuto como descanso.`,
      intensityCue:
        'Distribua o esforço para concluir a tarefa dentro do minuto, respeitando a carga e as repetições indicadas na ficha.',
      rhythmCue: 'Mantenha cadência firme e respiração controlada para não perder técnica nos minutos finais.',
    };
  }

  // 3. AMRAP protocol
  if (p.protocol==='amrap') {
    return {
      whatToDo: `Protocolo AMRAP: realize o máximo de repetições ou voltas limpas possíveis dentro do tempo marcado (${exercise.reps}) mantendo boa postura.`,
      intensityCue:
        'Evite queimar toda a energia no começo — sustente um ritmo forte, porém constante, até zerar o relógio.',
      rhythmCue: 'Respire de forma contínua e faça micro-pausas curtas apenas se a forma começar a cair.',
    };
  }

  // 4. HIIT intervals (works for 30s, 45s, 1 min, bike, corrida, corda, etc.)
  if (p.protocol==='hiit') {
    return {
      whatToDo: `Faça ${exercise.sets} blocos de ${p.rows[0]?.workSeconds?durationLabel(p.rows[0].workSeconds):exercise.reps} em esforço forte. Recupere por ${durationLabel(p.rows[0]?.recoverySeconds??0)} entre os blocos, conforme a ficha.`,
      intensityCue: `Siga a intensidade indicada pelo personal. Não é necessário aumentar a velocidade além do que consegue executar com controle.`,
      rhythmCue: 'Respeite o aquecimento indicado na ficha e desacelere gradualmente ao terminar.',
    };
  }

  if (p.protocol==='interval') {
    return {
      whatToDo: `Treino intervalado: realize ${exercise.sets} ciclos de ${exercise.reps}, respeitando os períodos de recuperação indicados (${restText}).`,
      intensityCue: 'A intensidade de cada bloco deve seguir a ficha; não é necessário tratar todos os intervalos como sprints.',
      rhythmCue: 'Mantenha respiração e ritmo compatíveis com a atividade prescrita.',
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
  if (p.method==='cluster') {
    const parts = p.stageTargets.length&&p.stageTargets.every(t=>/^\d+$/.test(t))?p.stageTargets:clusterBlocksMatch?clusterBlocksMatch[1].split('+'):[];
    if(!parts.length)return {whatToDo:'Cluster set: divida cada série nos miniblocos prescritos. Confirme a quantidade de repetições e micropausas com o personal se não estiverem informadas.',intensityCue:'Registre as etapas efetivamente realizadas, sem presumir quantidade ou carga.',rhythmCue:'Mantenha execução controlada durante os miniblocos.'};
    const totalPerSet = parts.reduce((acc, n) => acc + parseInt(n, 10), 0);
    const microRestMatch = combined.match(/(\d{1,2}\s*(?:"|s|seg))\s*entre\s*(?:reps|blocos|mini)/i);
    const microRest = exercise.prescription?.microRestSeconds!==undefined?durationLabel(exercise.prescription.microRestSeconds):microRestMatch?microRestMatch[1].replace(/\s+/g,''):'micropausa prescrita';
    const seqText = parts.map((p) => `${p} reps`).join(` → ${microRest} → `);
    return {
      whatToDo: `Cluster set em ${exercise.sets} séries: cada série é dividida em ${parts.length} mini-blocos (${seqText}, totalizando ${totalPerSet} reps). Só ao fechar os ${parts.length} mini-blocos faça o descanso longo de ${formatRestLabel(exercise.restSeconds)}.`,
      intensityCue:
        'As micropausas permitem usar carga mais alta e manter a qualidade técnica em todas as repetições do bloco.',
      rhythmCue: 'Expire na fase de força e mantenha a descida controlada mesmo nos últimos mini-blocos.',
    };
  }

  // Methods can be selected in the editor without appearing in the exercise name.
  if (p.method === 'myoreps') {
    return {
      whatToDo: `Myo-reps: execute a série inicial de ${exercise.reps} e registre os miniblocos seguintes conforme as micropausas prescritas, completando ${exercise.sets} séries planejadas.`,
      intensityCue: 'Registre cada etapa, suas repetições e carga. Quantidades de miniblocos e pausas dependem da orientação individual.',
      rhythmCue: 'Mantenha a técnica de cada repetição e pare quando perder controle do movimento.',
    };
  }
  if (p.method === 'mechanical_dropset') {
    return {
      whatToDo: `Drop set mecânico: faça ${exercise.sets} séries, alterando alavanca, ângulo ou variação conforme a ficha, sem pressupor redução de peso.`,
      intensityCue: 'Registre as variações e repetições em etapas separadas; confirme a sequência correta com o profissional.',
      rhythmCue: 'Cada variação deve respeitar sua própria técnica e amplitude.',
    };
  }

  // 7. Método 21 (Rosca 21)
  if (p.method==='method21') {
    return {
      whatToDo: `Método 21 (${exercise.sets} séries, ${restText} de descanso): em cada série faça 7 reps da metade inferior + 7 reps da metade superior + 7 reps completas sem soltar o peso.`,
      intensityCue:
        'Use carga moderada — o volume contínuo de 21 repetições gera alto acúmulo metabólico no final da série.',
      rhythmCue: 'Mantenha o controle do movimento e respeite a amplitude prescrita em cada etapa.',
    };
  }

  // 8. FST-7
  if (p.method==='fst7') {
    return {
      whatToDo: `Método FST-7: execute ${exercise.sets} séries seguidas de ${exercise.reps} com descanso curto (${restText}) para maximizar o fluxo sanguíneo no músculo alvo.`,
      intensityCue:
        'Escolha uma carga que permita manter a execução limpa da primeira à última série mesmo com a fadiga acumulando.',
      rhythmCue: 'Amplitude completa com controle; respire fundo nos intervalos curtos.',
    };
  }

  // 9. GVT (10x10)
  if (p.method==='gvt') {
    return {
      whatToDo: `Protocolo GVT: faça ${exercise.sets} séries de ${exercise.reps} repetições conforme a ficha e respeite ${restText} de descanso.`,
      intensityCue:
        'Ajuste a carga a partir da orientação da ficha, sem assumir percentuais de força máxima não informados pelo profissional.',
      rhythmCue: 'Mantenha cadência firme e consistente em todas as séries.',
    };
  }

  // 10. Compound warmup or warmup phase (dynamically reads ANY warmup sets/reps)
  const compoundWarmupMatches = Array.from(
    (exercise.prescriptionLabel ?? exercise.reps).matchAll(/(\d+)\s*[x×]\s*(\d{1,3})/gi)
  );
  if (exercise.phase === 'warmup') {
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
          'Faça a sustentação com esforço leve a moderado, sem chegar à exaustão antes das séries principais.',
        rhythmCue: 'Respire devagar pelo nariz e solte pela boca mantendo o corpo estável.',
      };
    }
    if (compoundWarmupMatches.length >= 2) {
      const stepsDesc = compoundWarmupMatches
        .map((m, idx) => `${idx + 1}ª etapa: ${m[1]}×${m[2]} reps`)
        .join(' → ');
      return {
        whatToDo: `Aquecimento específico em etapas (${stepsDesc}), descansando ${restText}: registre a carga de cada série; só aumente o peso se a ficha ou seu profissional indicar.`,
        intensityCue:
          'A função é preparar a musculatura e o movimento para o treino principal, evitando fadiga excessiva.',
        rhythmCue: 'Respeite a amplitude confortável indicada para este movimento e mantenha a respiração contínua.',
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
  if (p.method==='dropset') {
    return {
      whatToDo: `Drop-set em ${exercise.sets} séries de ${exercise.reps}: complete a primeira etapa e reduza a carga nas etapas seguintes conforme a prescrição; registre o peso e as repetições de cada etapa. Descanse ${restText} ao terminar.`,
      intensityCue: 'Deixe os pesos ou o pino da máquina fáceis de ajustar antes de começar a série.',
      rhythmCue: 'Mantenha o controle mesmo sob fadiga — evite roubar com o tronco.',
    };
  }

  // 12. Bi-set / Super-set / Tri-set
  if (p.method==='giant_set') {
    return {
      whatToDo: `Série gigante ou circuito: siga os exercícios da rodada na ordem da ficha; faça a pausa prescrita depois de completar o grupo.`,
      intensityCue: 'Deixe os equipamentos organizados antes de iniciar para não quebrar o ritmo.',
      rhythmCue: 'Cadência controlada (~2s na descida) mantendo a respiração ativa.',
    };
  }
  if (p.method==='superset') {
    return {
      whatToDo: `Faça este exercício (${exercise.sets}×${exercise.reps}) e passe direto para o exercício par sem intervalo; só depois de completar os dois faça o descanso de ${restText}.`,
      intensityCue: 'Separe os dois equipamentos antes de iniciar para não perder o ritmo entre eles.',
      rhythmCue: 'Cadência controlada (~2s na descida) mantendo a respiração ativa.',
    };
  }

  // 13. Rest-pause
  if (p.method==='rest_pause') {
    return {
      whatToDo: `Rest-pause em ${exercise.sets} séries (${exercise.reps}): faça micropausas dentro da série conforme o intervalo indicado na ficha; registre os miniblocos e descanse ${restText} após a série completa.`,
      intensityCue: 'Use carga desafiadora e garanta segurança para apoiar e retomar o peso rápido.',
      rhythmCue: 'Expire na força e controle bem o retorno da carga.',
    };
  }

  // 14. Dynamic Pyramid sequences (ANY 3 to 6 step sequence, ascending OR descending!)
  const pyramidSource = `${exercise.reps} ${exercise.prescriptionLabel ?? ''} ${exercise.methodNotes ?? ''}`.replace(/(?:cad[eê]ncia|tempo)\s*[:=]?\s*\d+(?:-\d+){2,3}/gi, '');
  const pyramidMatch = pyramidSource.match(/\b(\d{1,2}(?:-\d{1,2}){2,5})\b/);
  if (pyramidMatch) {
    const seq = pyramidMatch[1].split('-').map((n) => parseInt(n, 10));
    const isValidRepPyramid = seq.every((n) => n >= 2) && Math.max(...seq) >= 6;
    const isDecreasingReps = isValidRepPyramid && seq[0] > seq[seq.length - 1];
    const isIncreasingReps = isValidRepPyramid && seq[0] < seq[seq.length - 1];
    if (isDecreasingReps) {
      return {
        whatToDo: `${explicitlyIncreasing ? 'Pirâmide crescente' : 'Sequência de repetições'} em ${exercise.sets} séries (${seq.join(' → ')} reps), com ${restText} de descanso. ${explicitlyIncreasing ? 'Aumente a carga conforme prescrição e registre o peso de cada série.' : 'Registre a carga por série; repetições menores não significam necessariamente peso maior.'}`,
        intensityCue:
          'A variação de repetições, por si só, não confirma aumento de carga. Siga a orientação do profissional.',
        rhythmCue: 'Desça controlando em ~2 segundos (inspire) e faça força firme na fase principal (expire).',
      };
    }
    if (isIncreasingReps) {
      return {
        whatToDo: `${explicitlyDecreasing ? 'Pirâmide decrescente' : 'Sequência de repetições'} em ${exercise.sets} séries (${seq.join(' → ')} reps), com ${restText} de descanso. ${explicitlyDecreasing ? 'Reduza a carga conforme a ficha e registre cada série.' : 'Registre a carga por série; repetições maiores não significam necessariamente peso menor.'}`,
        intensityCue:
          'As repetições aumentam ao longo das séries; confirme na ficha se a carga também deve diminuir.',
        rhythmCue: 'Controle bem a volta do peso e respire ritmadamente conforme sobem as repetições.',
      };
    }
  }

  if (exercise.trainingMethod === 'pyramid_up' || exercise.trainingMethod === 'pyramid_down') {
    const upward = exercise.trainingMethod === 'pyramid_up';
    return {
      whatToDo: `${upward ? 'Pirâmide crescente' : 'Pirâmide decrescente'} em ${exercise.sets} séries de ${exercise.reps}, com ${restText} de descanso. ${upward ? 'Ajuste a carga para cima' : 'Ajuste a carga para baixo'} apenas conforme a prescrição e anote cada série.`,
      intensityCue: 'Use os campos de cada série para registrar carga e repetições reais, sem assumir um percentual fixo.',
      rhythmCue: 'Controle cada fase do movimento conforme as instruções específicas do exercício.',
    };
  }

  // 15. Isometric hold in main workout
  if (pattern === 'isometric_hold' || exercise.trainingMethod === 'isometric') {
    const bothSides = /2\s*lados|cada\s+lado|\/\s*lado/i.test(lower);
    const cleanDuration = exercise.reps.replace(/\/\s*lado|cada\s+lado/i, '').trim();
    return {
      whatToDo: bothSides
        ? `Segure imóvel por ${cleanDuration} de um lado, troque imediatamente para o outro lado e só então descanse ${restText}. Repita ${exercise.sets} vezes.`
        : `Sustente a posição estática por ${cleanDuration} em cada uma das ${exercise.sets} séries, com ${restText} de intervalo.`,
      intensityCue:
        'Mantenha a postura indicada para este exercício e corrija a posição se surgir dor ou desconforto.',
      rhythmCue: 'Respire de forma curta e contínua sem travar o fôlego.',
    };
  }

  // A time prescription for movement/cardio is not automatically a static hold.
  if (/\d+\s*(?:segundos?|segs?|s|minutos?|mins?|min)\b/i.test(exercise.reps)) {
    return {
      whatToDo: `Realize ${exercise.sets} séries ou intervalos de ${exercise.reps} conforme indicado na ficha, com ${restText} de descanso.`,
      intensityCue: exercise.prescribedLoad ? `Referência do profissional: ${exercise.prescribedLoad}.` : 'Registre tempo e repetições quando fizerem sentido, sem inventar intensidade não prescrita.',
      rhythmCue: 'Mantenha um ritmo compatível com o movimento e com a técnica indicada para este exercício.',
    };
  }

  // 16. Max reps (3x máx. / até a falha)
  if (
    exercise.trainingMethod === 'failure' ||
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
      whatToDo: `Faça ${exercise.sets} séries de ${exercise.reps} repetições, descansando ${restText} entre elas.${unilateralNote}`,
      intensityCue:
        customIntensityCue ??
        'Escolha a carga conforme a prescrição e suas condições; o número de repetições não determina sozinho o peso ou a proximidade da falha.',
      rhythmCue:
        customRhythmCue ??
        'Mantenha a postura e a cadência indicadas para este exercício, respirando sem prender o ar.',
    };
  }

  if (lowestRep !== null && lowestRep >= 18) {
    return {
      whatToDo: `Faça ${exercise.sets} séries de ${exercise.reps} repetições, com ${restText} de descanso.${unilateralNote}`,
      intensityCue:
        customIntensityCue ??
        'Use ritmo constante e movimento limpo sem pausar no meio da série.',
      rhythmCue:
        customRhythmCue ??
        'Controle o movimento de acordo com a orientação do exercício, respirando continuamente.',
    };
  }

  // Classic hypertrophy range (7–17 reps)
  return {
    whatToDo: `Faça ${exercise.sets} séries de ${exercise.reps} repetições, com ${restText} de descanso entre séries.${unilateralNote}`,
    intensityCue:
      customIntensityCue ??
      'Use a carga indicada na ficha ou a combinada com o profissional; registre o peso e as repetições de cada série para comparar depois.',
    rhythmCue:
      customRhythmCue ??
      'Controle a execução e respire normalmente, seguindo eventuais instruções de cadência da ficha.',
  };
}