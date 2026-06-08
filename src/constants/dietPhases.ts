import type { DietPhase } from '@/store/settingsStore';
import type { IconName } from '@/types/icons';

export interface DietPhasePreset {
  label: string;
  /** kcal added to (or subtracted from) TDEE. */
  calorieOffset: number;
  /** Macro split percentages (sum 100). */
  protein: number;
  carbs: number;
  fat: number;
  icon: IconName;
  color: string;
}

/** Calorie + macro presets per diet phase, applied on top of the user's TDEE. */
export const DIET_PHASES: Record<DietPhase, DietPhasePreset> = {
  maintenance: {
    label: 'Maintenance',
    calorieOffset: 0,
    protein: 30,
    carbs: 40,
    fat: 30,
    icon: 'scale-balance',
    color: '#64748B',
  },
  bulk: {
    label: 'Bulk',
    calorieOffset: 250,
    protein: 30,
    carbs: 45,
    fat: 25,
    icon: 'arrow-up-bold',
    color: '#22C55E',
  },
  cut: {
    label: 'Cut',
    calorieOffset: -400,
    protein: 40,
    carbs: 35,
    fat: 25,
    icon: 'arrow-down-bold',
    color: '#F59E0B',
  },
  recomp: {
    label: 'Recomp',
    calorieOffset: 0,
    protein: 35,
    carbs: 40,
    fat: 25,
    icon: 'sync',
    color: '#6C63FF',
  },
};

export const DIET_PHASE_ORDER: DietPhase[] = [
  'maintenance',
  'bulk',
  'cut',
  'recomp',
];
