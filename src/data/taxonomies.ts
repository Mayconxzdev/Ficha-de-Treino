import type { EquipmentType, MuscleGroup } from '../types/workout';

export const EQUIPMENT_OPTIONS: readonly EquipmentType[] = [
  'Barra',
  'Halteres',
  'Máquina',
  'Polia',
  'Smith',
  'Barra W',
  'Barra H',
  'Barra T',
  'Peso corporal',
  'Kettlebell',
  'Esteira',
  'Cardio',
  'Acessório',
  'Bastão',
];

export const MUSCLE_CHIPS: readonly { id: string; label: string; muscles?: MuscleGroup[]; equipment?: EquipmentType }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'chest', label: 'Peito', muscles: ['chest'] },
  { id: 'back', label: 'Costas', muscles: ['lats', 'middle_back', 'lower_back', 'traps'] },
  { id: 'shoulders', label: 'Ombros', muscles: ['shoulders'] },
  { id: 'arms', label: 'Braços', muscles: ['biceps', 'triceps', 'forearms'] },
  { id: 'legs', label: 'Pernas', muscles: ['quadriceps', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors'] },
  { id: 'core', label: 'Abdômen', muscles: ['abdominals'] },
  { id: 'cardio', label: 'Cardio', equipment: 'Cardio' },
];
