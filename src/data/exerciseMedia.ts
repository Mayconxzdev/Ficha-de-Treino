import type { EquipmentType, WorkoutExercise } from '../types/workout';
import { resolveCatalogVisual } from './exerciseCatalog';

export interface ExerciseVideoAsset {
  templateId: string;
  url: string;
  format: 'mp4' | 'webm';
  author: string;
  license: 'CC-BY-SA 4.0' | 'CC-BY-SA 3.0' | 'CC-BY 4.0' | 'CC0';
  licenseUrl: string;
  source: 'wger.de';
  wgerExerciseId: number;
  equipment: EquipmentType;
}

const CC_BY_SA_4 = 'https://creativecommons.org/licenses/by-sa/4.0/';

const RAW_VIDEO_ASSETS: readonly ExerciseVideoAsset[] = [
  // PEITO
  { templateId: 'supino-reto-barra', wgerExerciseId: 73, equipment: 'Barra', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/73/b773db70-143e-4957-bafd-16f9f06b0924.MP4' },
  { templateId: 'supino-inclinado-halteres', wgerExerciseId: 537, equipment: 'Halteres', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/537/e8987644-a057-43e4-a404-b9794dfe23ad.mp4' },
  { templateId: 'supino-inclinado-barra', wgerExerciseId: 538, equipment: 'Barra', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/538/1add5513-4c51-49d1-affe-e8ccfc6a4526.mp4' },
  { templateId: 'supino-reto-halteres', wgerExerciseId: 75, equipment: 'Halteres', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/75/9b11376f-ba10-4e74-b43d-fd22a077e960.mp4' },
  { templateId: 'supino-maquina', wgerExerciseId: 1694, equipment: 'Máquina', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/1694/f6e35627-9e39-4feb-92be-21e7837afe0c.MP4' },
  { templateId: 'crucifixo-halteres', wgerExerciseId: 238, equipment: 'Halteres', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/238/8b5935a2-0cfb-4579-9e8f-40b6218d1d25.MP4' },

  // OMBROS & TRAPÉZIO
  { templateId: 'desenvolvimento-halteres', wgerExerciseId: 567, equipment: 'Halteres', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/567/f8d771f9-492f-4743-a45d-747a3ef735ae.mp4' },
  { templateId: 'desenvolvimento-militar', wgerExerciseId: 687, equipment: 'Barra', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/687/736a5e12-013b-4fdc-a053-c855757f706d.mp4' },
  { templateId: 'desenvolvimento-maquina', wgerExerciseId: 543, equipment: 'Máquina', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/543/73d2d156-0e3d-4a2b-8849-a3365863e83a.mp4' },
  { templateId: 'elevacao-lateral', wgerExerciseId: 348, equipment: 'Halteres', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/348/db747ec0-6f38-4735-a0e4-5e5048a7536c.mp4' },
  { templateId: 'crucifixo-inverso', wgerExerciseId: 82, equipment: 'Halteres', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/82/9f73d70f-3a98-4217-8721-1497b033e224.mp4' },
  { templateId: 'voador-inverso', wgerExerciseId: 1775, equipment: 'Máquina', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/1775/4e40061f-6f69-4ba0-9938-af7081180401.mp4' },
  { templateId: 'face-pull', wgerExerciseId: 222, equipment: 'Polia', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/222/8cce1853-e034-4953-8c41-0ba52b4442e7.mp4' },

  // TRÍCEPS
  { templateId: 'triceps-corda', wgerExerciseId: 1900, equipment: 'Polia', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/1900/007caf9d-6be0-4e9e-8b72-577a666d23e5.MP4' },
  { templateId: 'triceps-pulley-barra', wgerExerciseId: 660, equipment: 'Polia', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/660/be6eded8-0bbb-4590-8240-07fc3f1fee36.MP4' },
  { templateId: 'triceps-testa', wgerExerciseId: 246, equipment: 'Barra W', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/246/0f5dd0d2-6c1e-4482-bdd5-6d4532e2e64d.mp4' },
  { templateId: 'triceps-testa-w', wgerExerciseId: 246, equipment: 'Barra W', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/246/0f5dd0d2-6c1e-4482-bdd5-6d4532e2e64d.mp4' },
  { templateId: 'triceps-frances', wgerExerciseId: 211, equipment: 'Halteres', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/211/12fa59a1-5578-4b5c-bb23-f71bc98afa09.MP4' },
  { templateId: 'triceps-frances-polia', wgerExerciseId: 1513, equipment: 'Polia', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/1513/fd300c18-73e5-4441-a863-833e5bde49a2.MP4' },
  { templateId: 'triceps-coice', wgerExerciseId: 655, equipment: 'Halteres', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/655/ccc244f4-5963-40f0-9135-b215c3b173cb.mp4' },

  // COSTAS
  { templateId: 'puxada-aberta', wgerExerciseId: 355, equipment: 'Polia', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/355/f4e760e3-bc34-4aa1-a1b4-650a07338377.mp4' },
  { templateId: 'barra-fixa', wgerExerciseId: 475, equipment: 'Peso corporal', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/475/11ab2a25-ca6b-481f-9161-1043c17e2534.mp4' },
  { templateId: 'remada-baixa', wgerExerciseId: 1928, equipment: 'Polia', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/1928/d8be6b5f-b1c1-4ba2-9f78-2b9ac23556bb.mp4' },
  { templateId: 'remada-curvada', wgerExerciseId: 83, equipment: 'Barra', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/83/087194df-3359-4137-a902-9f8d20a79d1f.mp4' },
  { templateId: 'remada-serrote', wgerExerciseId: 81, equipment: 'Halteres', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/81/e77555c7-8165-44c9-904d-2007471d8232.mp4' },
  { templateId: 'remada-maquina-aberta', wgerExerciseId: 380, equipment: 'Máquina', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/380/ecf00a6d-4f92-4ee6-88eb-dbc4ba613120.mp4' },
  { templateId: 'pulldown-bracos-estendidos', wgerExerciseId: 1726, equipment: 'Polia', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/1726/5225e2d2-7491-46d6-8fe4-935dadee9342.mp4' },
  { templateId: 'levantamento-terra', wgerExerciseId: 184, equipment: 'Barra', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/184/264851ae-0fa3-4ff8-9f55-4208c7fe1f2d.mp4' },
  { templateId: 'terra-sumo', wgerExerciseId: 630, equipment: 'Barra', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/630/f5e3c55a-d660-446d-90ae-692b07cfaec0.mp4' },

  // BÍCEPS
  { templateId: 'rosca-direta-barra', wgerExerciseId: 91, equipment: 'Barra', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/91/116bd377-03f1-4cbb-b766-0e7b71fedc77.mp4' },
  { templateId: 'rosca-alternada', wgerExerciseId: 1192, equipment: 'Halteres', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/1192/83e33344-7543-4e0f-81b4-43990d38e7f3.mp4' },
  { templateId: 'rosca-martelo', wgerExerciseId: 272, equipment: 'Halteres', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/272/90caa959-13da-4620-94cb-d99212158bb8.mp4' },
  { templateId: 'rosca-scott', wgerExerciseId: 465, equipment: 'Barra W', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/465/be212721-5167-4a2f-9a16-70d8a8c5aec7.mp4' },

  // PERNAS & GLÚTEOS
  { templateId: 'agachamento-livre', wgerExerciseId: 615, equipment: 'Barra', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/615/4a49b327-60a9-4e14-838f-42146a0f8c47.mp4' },
  { templateId: 'agachamento-frontal', wgerExerciseId: 257, equipment: 'Barra', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/257/2a94a916-5508-41d7-8a6f-d98baf3f085e.mp4' },
  { templateId: 'agachamento-smith', wgerExerciseId: 1747, equipment: 'Smith', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/1747/562c66ec-4428-4fad-9b6f-802270d6f81a.mp4' },
  { templateId: 'agachamento-bulgaro', wgerExerciseId: 1706, equipment: 'Halteres', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/1706/b49070e3-e460-4ad5-be17-fbcaa13ba6e9.mp4' },
  { templateId: 'leg-press-45', wgerExerciseId: 371, equipment: 'Máquina', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/371/ead7ed04-41e9-46f2-86c4-72694229ba72.mp4' },
  { templateId: 'agachamento-hack', wgerExerciseId: 1414, equipment: 'Máquina', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/1414/c2928ee4-f89a-458c-aa44-eadc36049a17.mp4' },
  { templateId: 'mesa-flexora', wgerExerciseId: 365, equipment: 'Máquina', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/365/61c8c988-2a61-4254-b992-52f68b822eff.mp4' },
  { templateId: 'cadeira-flexora', wgerExerciseId: 366, equipment: 'Máquina', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/366/b230ec0b-1c08-4578-9d27-7e7fd5ff6392.mp4' },
  { templateId: 'flexao-joelho-em-pe', wgerExerciseId: 367, equipment: 'Máquina', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/367/514f8af8-876e-43c5-9b44-54c984d94f88.mp4' },
  { templateId: 'stiff-barra', wgerExerciseId: 507, equipment: 'Barra', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/507/b683ff23-5eb7-4631-bd82-12ca7cd61165.mp4' },
  { templateId: 'elevacao-pelvica', wgerExerciseId: 294, equipment: 'Barra', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/294/c6cf78b8-25b8-4afe-854b-6d29af10fcc9.mp4' },
  { templateId: 'afundo-passada', wgerExerciseId: 205, equipment: 'Halteres', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/205/93b5f6bd-bddc-4a47-9a7c-f1be45c52b1c.mp4' },
  { templateId: 'cadeira-abdutora', wgerExerciseId: 1748, equipment: 'Máquina', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/1748/a98aa4e6-59be-44f0-83a6-f389e7395d8a.mp4' },
  { templateId: 'cadeira-adutora', wgerExerciseId: 12, equipment: 'Máquina', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/12/a79a9c84-d84f-4152-a8f1-8c524343f0c3.mp4' },
  { templateId: 'panturrilha-em-pe', wgerExerciseId: 622, equipment: 'Máquina', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/622/53776e4d-a2f3-4042-b3c1-b0f2be2d99af.mp4' },
  { templateId: 'panturrilha-sentado', wgerExerciseId: 590, equipment: 'Máquina', format: 'mp4', author: 'Goulart', license: 'CC-BY-SA 4.0', licenseUrl: CC_BY_SA_4, source: 'wger.de', url: 'https://wger.de/media/exercise-video/590/aced4d22-1d08-49a0-90e8-09b2c07b7f00.mp4' },
];

export const VERIFIED_EXERCISE_VIDEOS: Readonly<Record<string, ExerciseVideoAsset>> = Object.fromEntries(
  RAW_VIDEO_ASSETS.map((item) => [item.templateId, item])
);

export function resolveExerciseVideo(
  exercise: Pick<WorkoutExercise, 'name'> & Partial<WorkoutExercise>
): ExerciseVideoAsset | null {
  const matched = resolveCatalogVisual(exercise);
  if (!matched) return null;
  return VERIFIED_EXERCISE_VIDEOS[matched.id] ?? null;
}
