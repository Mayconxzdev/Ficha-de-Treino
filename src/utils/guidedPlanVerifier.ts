import type { GuidedDraft, Profile } from '../features/guidedCreation/engine';
import type { EquipmentType } from '../types/workout';
import { getPrescription } from './trainingPrescription';

export interface PlanQualityIssue {
  code:
    | 'empty_splits'
    | 'split_count_mismatch'
    | 'time_budget_exceeded'
    | 'duplicate_template_in_split'
    | 'incompatible_equipment'
    | 'missing_cardio'
    | 'unexpected_cardio'
    | 'incoherent_rest'
    | 'invented_weight'
    | 'invalid_prescription'
    | 'excessive_single_session_volume';
  splitCode?: string;
  message: string;
}

const CHOICE_MAP: Record<EquipmentType, string> = {
  Máquina: 'machine',
  Smith: 'machine',
  Polia: 'cable',
  Barra: 'barbell',
  'Barra W': 'barbell',
  'Barra H': 'barbell',
  'Barra T': 'barbell',
  Halteres: 'dumbbells',
  Kettlebell: 'dumbbells',
  'Peso corporal': 'bodyweight',
  Acessório: 'bodyweight',
  Bastão: 'bodyweight',
  Esteira: 'cardio',
  Cardio: 'cardio',
};

/**
 * Objective scientific/structural verifier for guided plans (§11).
 * Checks duration budgets, per-session volume, movement non-duplication,
 * strict equipment compatibility, rest coherence, and absence of invented loads.
 */
export function verifyGuidedPlanQuality(profile: Profile, draft: GuidedDraft): PlanQualityIssue[] {
  const issues: PlanQualityIssue[] = [];
  const requestedDays = profile.days ?? 3;
  const maxMinutes = profile.minutes ?? 45;
  const place = profile.place ?? 'home';
  const cardioAsked = profile.cardio === 'light' || profile.cardio === 'yes';

  if (draft.plan.splits.length === 0) {
    issues.push({ code: 'empty_splits', message: 'Nenhuma divisão gerada.' });
    return issues;
  }

  if (draft.plan.splits.length !== requestedDays) {
    issues.push({
      code: 'split_count_mismatch',
      message: `Esperava ${requestedDays} divisões, gerou ${draft.plan.splits.length}.`,
    });
  }

  if (draft.minutes > maxMinutes) {
    issues.push({
      code: 'time_budget_exceeded',
      message: `Tempo estimado (${draft.minutes} min) excede limite informado (${maxMinutes} min).`,
    });
  }

  for (const split of draft.plan.splits) {
    const seen = new Set<string>();
    const strengthSets = split.exercises.reduce(
      (sum, ex) => sum + (ex.prescription?.metric === 'cardio' ? 0 : ex.sets),
      0
    );

    if (strengthSets > 32) {
      issues.push({
        code: 'excessive_single_session_volume',
        splitCode: split.code,
        message: `${split.code} possui volume excessivo (${strengthSets} séries).`,
      });
    }

    for (const ex of split.exercises) {
      if (ex.weightKg && ex.weightKg.trim() !== '') {
        issues.push({
          code: 'invented_weight',
          splitCode: split.code,
          message: `Carga inventada encontrada em ${ex.name}.`,
        });
      }

      const key = ex.templateId ?? ex.name.toLowerCase();
      if (seen.has(key)) {
        issues.push({
          code: 'duplicate_template_in_split',
          splitCode: split.code,
          message: `Movimento repetido (${ex.name}) na mesma divisão ${split.code}.`,
        });
      }
      seen.add(key);

      if (ex.restSeconds < 0 || ex.restSeconds > 300) {
        issues.push({
          code: 'incoherent_rest',
          splitCode: split.code,
          message: `Descanso incoerente (${ex.restSeconds}s) em ${ex.name}.`,
        });
      }

      const prescription = getPrescription(ex);
      if (prescription.rows.length !== ex.sets) {
        issues.push({
          code: 'invalid_prescription',
          splitCode: split.code,
          message: `Prescrição inconsistente em ${ex.name}.`,
        });
      }

      const eq = ex.equipment ?? 'Acessório';
      if (place === 'home' && eq !== 'Peso corporal') {
        issues.push({
          code: 'incompatible_equipment',
          splitCode: split.code,
          message: `${ex.name} exige "${eq}" em plano sem aparelhos.`,
        });
      } else if (place === 'dumbbells' && eq !== 'Halteres' && eq !== 'Peso corporal') {
        issues.push({
          code: 'incompatible_equipment',
          splitCode: split.code,
          message: `${ex.name} exige "${eq}" em plano de halteres/peso corporal.`,
        });
      } else if (
        place === 'gym' &&
        profile.equipment?.length &&
        eq !== 'Peso corporal' &&
        eq !== 'Cardio' &&
        eq !== 'Esteira'
      ) {
        const mapped = CHOICE_MAP[eq];
        if (mapped && !profile.equipment.includes(mapped as never)) {
          issues.push({
            code: 'incompatible_equipment',
            splitCode: split.code,
            message: `${ex.name} usa "${eq}" fora da lista marcada na academia.`,
          });
        }
      }
    }
  }

  const hasCardio = draft.plan.splits.some((s) =>
    s.exercises.some((ex) => ex.prescription?.metric === 'cardio')
  );
  if (profile.cardio === 'none' && hasCardio) {
    issues.push({
      code: 'unexpected_cardio',
      message: 'Cardio inserido apesar de o usuário optar por focar apenas na musculação.',
    });
  }
  if (cardioAsked && maxMinutes >= 60 && !hasCardio && place !== 'home') {
    issues.push({
      code: 'missing_cardio',
      message: 'Cardio solicitado não foi encaixado mesmo com orçamento >= 60 min.',
    });
  }

  return issues;
}
