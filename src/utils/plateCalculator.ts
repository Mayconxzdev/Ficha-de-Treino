export type WeightUnit = 'kg' | 'lb';

export interface PlateCount {
  plate: number;
  count: number;
}

export interface PlateBreakdown {
  targetWeight: number;
  barWeight: number;
  unit: WeightUnit;
  perSideWeight: number;
  achievedTotal: number;
  platesPerSide: PlateCount[];
  remainderPerSide: number;
}

const STANDARD_PLATES: Record<WeightUnit, readonly number[]> = {
  kg: [25, 20, 15, 10, 5, 2.5, 1.25],
  lb: [45, 35, 25, 10, 5, 2.5],
};

export function calculatePlatesPerSide(
  targetWeight: number,
  barWeight = 20,
  unit: WeightUnit = 'kg'
): PlateBreakdown {
  const safeTarget = Number.isFinite(targetWeight) && targetWeight > 0 ? targetWeight : 0;
  const safeBar = Number.isFinite(barWeight) && barWeight >= 0 ? barWeight : 0;
  const loadableTotal = Math.max(0, safeTarget - safeBar);
  const perSideTarget = Math.round((loadableTotal / 2) * 100) / 100;

  let remaining = perSideTarget;
  const platesPerSide: PlateCount[] = [];
  for (const plate of STANDARD_PLATES[unit]) {
    const count = Math.floor((remaining + 1e-6) / plate);
    if (count > 0) {
      platesPerSide.push({ plate, count });
      remaining = Math.round((remaining - count * plate) * 100) / 100;
    }
  }

  const loadedPerSide = platesPerSide.reduce((sum, item) => sum + item.plate * item.count, 0);
  const achievedTotal = Math.round((safeBar + loadedPerSide * 2) * 100) / 100;

  return {
    targetWeight: safeTarget,
    barWeight: safeBar,
    unit,
    perSideWeight: perSideTarget,
    achievedTotal,
    platesPerSide,
    remainderPerSide: remaining,
  };
}
