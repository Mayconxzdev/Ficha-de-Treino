// Synthetic QA personas covering all real-user and trainer journeys (§5).
// Strictly isolated: fake UUIDs, @example.test emails, synthetic PNG photos only.

const DAY_MS = 86400000;

function isoDaysAgo(days, hour = 18) {
  const d = new Date(Date.now() - days * DAY_MS);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
}

function dateDaysAgo(days) {
  return isoDaysAgo(days).slice(0, 10);
}

function makeUuid(suffixNum) {
  return `00000000-0000-4000-9000-${String(suffixNum).padStart(12, '0')}`;
}

function ex(id, templateId, name, equipment, sets, reps, restSeconds, opts = {}) {
  return {
    id,
    templateId,
    name,
    equipment,
    visualEquipment: equipment,
    phase: opts.phase ?? 'workout',
    sets,
    reps,
    restSeconds,
    weightKg: opts.weightKg ?? '',
    hideWeightInput: equipment === 'Peso corporal' || equipment === 'Esteira' || equipment === 'Cardio',
    trainingMethod: opts.trainingMethod ?? 'straight',
    ...(opts.notes ? { notes: opts.notes } : {}),
    ...(opts.prescription ? { prescription: opts.prescription } : {}),
  };
}

function makePlan(id, title, studentName, splits, source = 'manual') {
  return {
    id,
    planTitle: title,
    studentName,
    source,
    updatedAt: isoDaysAgo(1),
    splits,
  };
}

function makeSession(id, daysAgo, splitId, splitLabel, planId, exercisesLogs, status = 'completed') {
  const date = dateDaysAgo(daysAgo);
  const finishedAt = isoDaysAgo(daysAgo, 19);
  const exercises = exercisesLogs.map((log) => ({
    exerciseId: log.id,
    templateId: log.templateId,
    name: log.name,
    equipment: log.equipment,
    trainingMethod: log.trainingMethod ?? 'straight',
    setsPlanned: log.sets,
    setsCompleted: log.completed ?? log.sets,
    completedSets: Array.from({ length: log.sets }, (_, i) => i < (log.completed ?? log.sets)),
    setEntries: Array.from({ length: log.sets }, (_, i) => ({
      setNumber: i + 1,
      loadKg: log.loadKg ?? '',
      actualReps: log.actualReps ?? String(log.reps).split('-')[0] ?? '10',
      completed: i < (log.completed ?? log.sets),
      ...(log.durationSeconds ? { durationSeconds: log.durationSeconds } : {}),
    })),
    reps: String(log.reps),
    weightKg: log.loadKg ?? '',
  }));
  const completedSets = exercises.reduce((s, e) => s + e.setsCompleted, 0);
  const totalSets = exercises.reduce((s, e) => s + e.setsPlanned, 0);
  return {
    id,
    date,
    startedAt: isoDaysAgo(daysAgo, 18),
    finishedAt,
    status,
    splitId,
    splitLabel,
    planId,
    exercises,
    completedSets,
    totalSets,
  };
}

function emptyDiary(plan, overrides = {}) {
  return {
    schemaVersion: 3,
    plan,
    progress: {},
    sessions: [],
    measurements: [],
    archivedPlans: [],
    sessionDates: {},
    activeSessionIds: {},
    activeSplitId: plan.splits[0]?.id ?? 'split-a',
    ...overrides,
  };
}

function baseGymPlan(prefix = 'p') {
  return makePlan(`${prefix}-plan`, 'Treino AB Fundamental', 'Aluno QA', [
    {
      id: `${prefix}-a`,
      code: 'Treino A',
      title: 'Superior',
      focus: 'Peito, costas e ombros',
      exercises: [
        ex(`${prefix}-a1`, 'supino-reto-barra', 'Supino reto com barra', 'Barra', 3, '8-12', 90),
        ex(`${prefix}-a2`, 'puxada-aberta', 'Puxada aberta na polia', 'Polia', 3, '10-12', 90),
        ex(`${prefix}-a3`, 'elevacao-lateral', 'Elevação lateral com halteres', 'Halteres', 3, '12-15', 60),
      ],
    },
    {
      id: `${prefix}-b`,
      code: 'Treino B',
      title: 'Inferior e core',
      focus: 'Quadríceps, posteriores e abdômen',
      exercises: [
        ex(`${prefix}-b1`, 'agachamento-livre', 'Agachamento livre com barra', 'Barra', 3, '8-10', 120),
        ex(`${prefix}-b2`, 'mesa-flexora', 'Mesa flexora', 'Máquina', 3, '10-12', 75),
        ex(`${prefix}-b3`, 'prancha-isometrica', 'Prancha isométrica', 'Peso corporal', 3, '40s', 60, {
          trainingMethod: 'isometric',
        }),
      ],
    },
  ]);
}

export function buildPersonaCatalog() {
  const makeIdentity = (num, id, label, extra = {}) => ({
    index: num,
    id,
    label,
    userId: makeUuid(100 + num),
    email: `${id}@example.test`,
    role: extra.role ?? 'user',
    guidedProfile: extra.guidedProfile ?? {
      goals: ['muscle'],
      experience: 'regular',
      days: 3,
      minutes: 45,
      place: 'gym',
      cardio: 'none',
      adult: 'yes',
      screening: 'none',
    },
    diary: extra.diary ?? null,
    trainerPlans: extra.trainerPlans ?? [],
    trainerOffers: extra.trainerOffers ?? [],
    assessmentRequests: extra.assessmentRequests ?? [],
  });

  // 3. Intermediário com histórico e 1 ciclo anterior
  const interCurrentPlan = baseGymPlan('inter-v2');
  const interOldPlan = baseGymPlan('inter-v1');
  const interSessions = [
    makeSession('sess-inter-1', 21, 'inter-v1-a', 'Treino A · Superior', interOldPlan.id, [
      { id: 'inter-v1-a1', templateId: 'supino-reto-barra', name: 'Supino reto com barra', equipment: 'Barra', sets: 3, reps: '8-12', loadKg: '40' },
      { id: 'inter-v1-a2', templateId: 'puxada-aberta', name: 'Puxada aberta na polia', equipment: 'Polia', sets: 3, reps: '10-12', loadKg: '45' },
    ]),
    makeSession('sess-inter-2', 7, 'inter-v2-a', 'Treino A · Superior', interCurrentPlan.id, [
      { id: 'inter-v2-a1', templateId: 'supino-reto-barra', name: 'Supino reto com barra', equipment: 'Barra', sets: 3, reps: '8-12', loadKg: '45' },
    ]),
  ];

  // 4. Avançado com múltiplas técnicas especiais
  const advancedPlan = makePlan('adv-plan', 'Protocolo Avançado Variado', 'Carlos Avançado', [
    {
      id: 'adv-a',
      code: 'Treino A',
      title: 'Peito e metabólico',
      focus: 'Pirâmide, Drop-set, Cluster, HIIT e Tabata',
      exercises: [
        ex('adv-w1', 'mobilidade-ombro-bastao', 'Mobilidade de ombro com bastão', 'Bastão', 2, '12', 30, { phase: 'warmup' }),
        ex('adv-1', 'supino-reto-barra', 'Supino reto com barra', 'Barra', 4, '12-10-8-6', 120, { trainingMethod: 'pyramid_up' }),
        ex('adv-2', 'elevacao-lateral', 'Elevação lateral com drop-set', 'Halteres', 3, '12', 75, { trainingMethod: 'dropset' }),
        ex('adv-3', 'barra-fixa', 'Barra fixa cluster', 'Peso corporal', 3, '5+5+5', 150, { trainingMethod: 'cluster' }),
        ex('adv-4', 'prancha-isometrica', 'Prancha isométrica', 'Peso corporal', 3, '45s', 45, { trainingMethod: 'isometric' }),
        ex('adv-5', 'abdominal-canoa', 'Abdominal canoa Tabata', 'Peso corporal', 8, '20s', 10, {
          trainingMethod: 'tabata',
          prescription: {
            metric: 'interval',
            endCondition: { type: 'rounds', count: 8 },
            stage: { durationSeconds: 20, restSeconds: 10 },
          },
        }),
        ex('adv-6', 'corrida-hiit', 'Corrida em HIIT', 'Esteira', 4, '1 min', 60, {
          trainingMethod: 'interval',
          prescription: {
            metric: 'interval',
            endCondition: { type: 'rounds', count: 4 },
            stage: { durationSeconds: 60, restSeconds: 60 },
          },
        }),
      ],
    },
  ]);

  // 19. Personal com 50 alunos isolados
  const trainerId50 = makeUuid(119);
  const fiftyPlans = Array.from({ length: 50 }, (_, idx) => {
    const n = String(idx + 1).padStart(2, '0');
    const studentName = `Aluno QA ${n}`;
    const plan = makePlan(
      `tp-plan-${n}`,
      `Ficha Personalizada ${n}`,
      studentName,
      [
        {
          id: `tp-split-${n}`,
          code: 'Treino A',
          title: idx % 2 === 0 ? 'Corpo inteiro' : 'Superior e cardio',
          focus: idx % 2 === 0 ? 'Adaptação e força' : 'Resistência e técnica',
          exercises: [
            ex(`tp-${n}-1`, 'supino-maquina', 'Supino máquina (Chest Press)', 'Máquina', 3, '10-12', 75, {
              notes: `Observação exclusiva aluno ${n}`,
            }),
            ex(`tp-${n}-2`, 'puxada-aberta', 'Puxada aberta na polia', 'Polia', 3, '10-12', 75),
            ex(`tp-${n}-3`, 'leg-press-45', 'Leg press 45°', 'Máquina', 3, '12', 90),
          ],
        },
      ],
      'trainer'
    );
    return {
      id: makeUuid(2000 + idx),
      coach_id: trainerId50,
      student_name: studentName,
      student_email: `aluno${n}@example.test`,
      plan,
      revision: 1,
      updated_at: isoDaysAgo(idx % 10),
    };
  });

  // 20. Usuário com histórico extenso (meses de sessões, 3 ciclos reais, 4 revisões legadas, 6 avaliações + fotos)
  const extUid = makeUuid(120);
  const extPlan = baseGymPlan('ext-cur');
  const extCycle1 = baseGymPlan('ext-c1');
  const extCycle2 = baseGymPlan('ext-c2');
  const extSessions = [];
  for (let w = 0; w < 18; w++) {
    const days = 126 - w * 7;
    const planId = w < 6 ? extCycle1.id : w < 12 ? extCycle2.id : extPlan.id;
    const prefix = w < 6 ? 'ext-c1' : w < 12 ? 'ext-c2' : 'ext-cur';
    const load = String(40 + Math.floor(w / 2) * 2.5);
    extSessions.push(
      makeSession(`ext-s-${w}-a`, days, `${prefix}-a`, 'Treino A · Superior', planId, [
        { id: `${prefix}-a1`, templateId: 'supino-reto-barra', name: 'Supino reto com barra', equipment: 'Barra', sets: 3, reps: '8-12', loadKg: load },
        { id: `${prefix}-a2`, templateId: 'puxada-aberta', name: 'Puxada aberta na polia', equipment: 'Polia', sets: 3, reps: '10-12', loadKg: String(45 + Math.floor(w / 3) * 5) },
      ])
    );
  }
  const extMeasurements = [
    { id: 'm-ext-1', date: dateDaysAgo(150), weightKg: 82.0, waistCm: 88, chestCm: 100, armCm: 35, shoulderCm: 116, photoPaths: [`${extUid}/m-ext-1-0.png`, `${extUid}/m-ext-1-1.png`] },
    { id: 'm-ext-2', date: dateDaysAgo(90), weightKg: 80.5, waistCm: 85.5, chestCm: 101, armCm: 35.5, shoulderCm: 117, photoPaths: [`${extUid}/m-ext-2-0.png`, `${extUid}/m-ext-2-1.png`] },
    { id: 'm-ext-3', date: dateDaysAgo(30), weightKg: 79.2, waistCm: 83, chestCm: 102.5, armCm: 36, shoulderCm: 118, photoPaths: [`${extUid}/m-ext-3-0.png`, `${extUid}/m-ext-3-1.png`] },
    { id: 'm-ext-4', date: dateDaysAgo(3), weightKg: 78.6, waistCm: 82, chestCm: 103, armCm: 36.2, shoulderCm: 118.5, photoPaths: [`${extUid}/m-ext-4-0.png`, `${extUid}/m-ext-4-1.png`] },
  ];
  const extArchives = [
    { id: 'arch-cycle-1', archivedAt: isoDaysAgo(84), kind: 'cycle', plan: extCycle1 },
    { id: 'arch-cycle-2', archivedAt: isoDaysAgo(42), kind: 'cycle', plan: extCycle2 },
    ...Array.from({ length: 4 }, (_, i) => ({
      id: `arch-rev-${i}`,
      archivedAt: isoDaysAgo(10 + i),
      kind: 'revision',
      plan: structuredClone(extPlan),
    })),
  ];

  // 17. Aluno acompanhado por personal (já possui histórico próprio + vai aceitar ficha do personal)
  const studentUid = makeUuid(117);
  const studentOldPlan = baseGymPlan('alu-old');
  const studentOfferToken = 'b'.repeat(64);

  return [
    makeIdentity(1, 'iniciante-absoluto', 'Iniciante absoluto (primeiro acesso sem ficha)', {
      diary: null,
      guidedProfile: { goals: ['health'], experience: 'new', days: 3, minutes: 45, place: 'gym', cardio: 'light', adult: 'yes', screening: 'none' },
    }),
    makeIdentity(2, 'retornando-treino', 'Pessoa voltando a treinar após meses parada', {
      diary: null,
      guidedProfile: { goals: ['health', 'muscle'], experience: 'return', days: 3, minutes: 45, place: 'gym', cardio: 'light', adult: 'yes', screening: 'none' },
    }),
    makeIdentity(3, 'intermediario-evolucao', 'Intermediário com histórico e ciclos anteriores', {
      diary: emptyDiary(interCurrentPlan, {
        sessions: interSessions,
        archivedPlans: [{ id: 'arch-inter-1', archivedAt: isoDaysAgo(14), kind: 'cycle', plan: interOldPlan }],
        measurements: [
          { id: 'm-i1', date: dateDaysAgo(30), weightKg: 75.5, waistCm: 84, photoPaths: [`${makeUuid(103)}/m-i1-0.png`] },
          { id: 'm-i2', date: dateDaysAgo(2), weightKg: 74.8, waistCm: 82.5, photoPaths: [`${makeUuid(103)}/m-i2-0.png`] },
        ],
      }),
    }),
    makeIdentity(4, 'avancado-tecnicas', 'Avançado com pirâmide, drop-set, cluster, HIIT e Tabata', {
      diary: emptyDiary(advancedPlan),
    }),
    makeIdentity(5, 'pouco-tempo-20m', 'Pessoa com pouco tempo disponível (20 min)', {
      diary: null,
      guidedProfile: { goals: ['fitness', 'health'], experience: 'return', days: 3, minutes: 20, place: 'gym', cardio: 'none', adult: 'yes', screening: 'none' },
    }),
    makeIdentity(6, 'muito-tempo-150m', 'Pessoa com muito tempo disponível (150 min)', {
      diary: null,
      guidedProfile: { goals: ['muscle', 'strength'], experience: 'regular', days: 4, minutes: 150, place: 'gym', cardio: 'yes', adult: 'yes', screening: 'none' },
    }),
    makeIdentity(7, 'em-casa-sem-aparelhos', 'Pessoa treinando em casa sem aparelhos', {
      diary: null,
      guidedProfile: { goals: ['health', 'fitness'], experience: 'new', days: 3, minutes: 30, place: 'home', cardio: 'light', adult: 'yes', screening: 'none' },
    }),
    makeIdentity(8, 'foco-hipertrofia', 'Pessoa focada em hipertrofia (PPL)', {
      diary: null,
      guidedProfile: { goals: ['muscle'], experience: 'regular', days: 5, minutes: 75, place: 'gym', focusGroups: ['chest', 'back', 'legs'], cardio: 'none', adult: 'yes', screening: 'none' },
    }),
    makeIdentity(9, 'foco-forca', 'Pessoa focada em força', {
      diary: null,
      guidedProfile: { goals: ['strength'], experience: 'regular', days: 4, minutes: 75, place: 'gym', equipment: ['barbell', 'dumbbells', 'machine'], cardio: 'none', adult: 'yes', screening: 'none' },
    }),
    makeIdentity(10, 'foco-condicionamento', 'Pessoa focada em condicionamento cardiovascular', {
      diary: null,
      guidedProfile: { goals: ['fitness'], experience: 'return', days: 4, minutes: 45, place: 'dumbbells', cardio: 'yes', adult: 'yes', screening: 'none' },
    }),
    makeIdentity(11, 'objetivos-combinados', 'Objetivos combinados (hipertrofia + condicionamento)', {
      diary: null,
      guidedProfile: { goals: ['muscle', 'fitness'], experience: 'regular', days: 4, minutes: 60, place: 'gym', cardio: 'yes', adult: 'yes', screening: 'none' },
    }),
    makeIdentity(12, 'limitacoes-triagem', 'Pessoa com restrições/limitações que exigem triagem', {
      diary: null,
      guidedProfile: { goals: ['health'], experience: 'new', days: 3, minutes: 45, place: 'gym', cardio: 'none', adult: 'yes', screening: 'review' },
    }),
    makeIdentity(13, 'mulher-adulta', 'Mulher adulta (sem estereótipo de carga, histórico próprio)', {
      diary: emptyDiary(baseGymPlan('mulher'), {
        sessions: [
          makeSession('sess-w-1', 5, 'mulher-a', 'Treino A · Superior', 'mulher-plan', [
            { id: 'mulher-a1', templateId: 'supino-reto-barra', name: 'Supino reto com barra', equipment: 'Barra', sets: 3, reps: '8-12', loadKg: '32.5' },
          ]),
        ],
      }),
      guidedProfile: { goals: ['muscle', 'strength'], experience: 'regular', days: 4, minutes: 60, place: 'gym', focusGroups: ['glutes', 'legs', 'back'], cardio: 'none', adult: 'yes', screening: 'none' },
    }),
    makeIdentity(14, 'homem-adulto', 'Homem adulto com preferências próprias', {
      diary: emptyDiary(baseGymPlan('homem'), {
        sessions: [
          makeSession('sess-m-1', 4, 'homem-a', 'Treino A · Superior', 'homem-plan', [
            { id: 'homem-a1', templateId: 'supino-reto-barra', name: 'Supino reto com barra', equipment: 'Barra', sets: 3, reps: '8-12', loadKg: '60' },
          ]),
        ],
      }),
      guidedProfile: { goals: ['muscle'], experience: 'regular', days: 4, minutes: 60, place: 'gym', cardio: 'light', adult: 'yes', screening: 'none' },
    }),
    makeIdentity(15, 'pessoa-mais-velha', 'Pessoa mais velha buscando mobilidade, força funcional e acessibilidade', {
      diary: null,
      guidedProfile: { goals: ['health', 'strength'], experience: 'return', days: 2, minutes: 45, place: 'gym', equipment: ['machine', 'bodyweight'], cardio: 'light', adult: 'yes', screening: 'none' },
    }),
    makeIdentity(16, 'menor-de-idade', 'Menor de idade (fluxo de segurança bloqueia auto-prescrição)', {
      diary: null,
      guidedProfile: { goals: ['health'], experience: 'new', days: 3, minutes: 45, place: 'home', cardio: 'none', adult: 'no', screening: 'none' },
    }),
    makeIdentity(17, 'aluno-com-personal', 'Aluno acompanhado por personal (recebe convite mantendo histórico)', {
      diary: emptyDiary(studentOldPlan, {
        sessions: [
          makeSession('sess-alu-1', 3, 'alu-old-a', 'Treino A · Superior', studentOldPlan.id, [
            { id: 'alu-old-a1', templateId: 'supino-reto-barra', name: 'Supino reto com barra', equipment: 'Barra', sets: 3, reps: '8-12', loadKg: '50' },
          ]),
        ],
        measurements: [
          { id: 'm-alu-1', date: dateDaysAgo(10), weightKg: 78, waistCm: 84, photoPaths: [`${studentUid}/m-alu-1-0.png`] },
        ],
      }),
      trainerOffers: [
        {
          token: studentOfferToken,
          plan: makePlan('offer-coach-plan', 'Ficha Prescrita pelo Personal QA', 'Aluno QA', [
            {
              id: 'offer-split-a',
              code: 'Treino A',
              title: 'Força e controle',
              focus: 'Prescrição profissional',
              exercises: [
                ex('offer-ex-1', 'supino-inclinado-halteres', 'Supino inclinado com halteres', 'Halteres', 4, '8-10', 90),
                ex('offer-ex-2', 'remada-baixa', 'Remada baixa (Triângulo)', 'Polia', 3, '10-12', 90),
              ],
            },
          ], 'trainer'),
        },
      ],
    }),
    makeIdentity(18, 'personal-iniciante', 'Personal iniciante (monta fichas simples e gera PDFs)', {
      role: 'trainer',
      diary: emptyDiary(baseGymPlan('pers-ini')),
      trainerPlans: fiftyPlans.slice(0, 3).map((r) => ({ ...r, coach_id: makeUuid(118), id: makeUuid(1800 + Number(r.student_name.slice(-2))) })),
    }),
    makeIdentity(19, 'personal-50-alunos', 'Personal com 50 alunos, avaliações e convites', {
      role: 'trainer',
      diary: emptyDiary(baseGymPlan('pers-50')),
      trainerPlans: fiftyPlans,
      assessmentRequests: [
        {
          id: makeUuid(3001),
          coach_id: trainerId50,
          student_name: 'Aluno QA 27',
          status: 'submitted',
          created_at: isoDaysAgo(2),
          submitted_at: isoDaysAgo(1),
          expires_at: isoDaysAgo(-14),
          profile: { goals: ['muscle', 'fitness'], experience: 'regular', days: 4, minutes: 60, place: 'gym', equipment: ['barbell', 'dumbbells', 'machine'], focusGroups: ['back', 'legs'], cardio: 'light', adult: 'yes', screening: 'none' },
          trainer_plan_id: fiftyPlans[26].id,
        },
      ],
    }),
    makeIdentity(20, 'historico-extenso', 'Usuário com meses de treino, múltiplos ciclos, revisões e fotos', {
      diary: emptyDiary(extPlan, {
        sessions: extSessions,
        measurements: extMeasurements,
        archivedPlans: extArchives,
      }),
    }),
  ];
}

export function getPersona(id) {
  const found = buildPersonaCatalog().find((p) => p.id === id);
  if (!found) throw new Error(`Persona desconhecida: ${id}`);
  return found;
}
