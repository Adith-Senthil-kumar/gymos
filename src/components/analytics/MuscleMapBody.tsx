import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import Body, {
  type ExtendedBodyPart,
  type Slug,
} from 'react-native-body-highlighter';
import { MUSCLE_HEAT } from '@/constants/muscles';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { MuscleGroup } from '@/db/schema';

interface MuscleMapBodyProps {
  setsByMuscle: Partial<Record<MuscleGroup, number>>;
  selected: MuscleGroup | null;
  onSelect: (muscle: MuscleGroup) => void;
  width?: number;
  /** Overrides the sets-based intensity (1-4) per muscle, e.g. for recovery mode. */
  intensityByMuscle?: Partial<Record<MuscleGroup, number>>;
}

/** Our coarse muscle groups → the anatomical slugs the body renderer knows. */
const GROUP_SLUGS: Record<MuscleGroup, Slug[]> = {
  chest: ['chest'],
  back: ['upper-back', 'lower-back', 'trapezius'],
  shoulders: ['deltoids'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  legs: ['quadriceps', 'hamstring', 'calves', 'gluteal', 'adductors'],
  core: ['abs', 'obliques'],
  cardio: [],
};

const SLUG_GROUP: Partial<Record<Slug, MuscleGroup>> = {
  chest: 'chest',
  'upper-back': 'back',
  'lower-back': 'back',
  trapezius: 'back',
  deltoids: 'shoulders',
  biceps: 'biceps',
  triceps: 'triceps',
  quadriceps: 'legs',
  hamstring: 'legs',
  calves: 'legs',
  gluteal: 'legs',
  adductors: 'legs',
  abs: 'core',
  obliques: 'core',
};

function intensityFor(sets: number): number {
  if (sets >= 20) return 4;
  if (sets >= 13) return 3;
  if (sets >= 7) return 2;
  if (sets >= 1) return 1;
  return 0;
}

export function MuscleMapBody({
  setsByMuscle,
  selected,
  onSelect,
  width = 320,
  intensityByMuscle,
}: MuscleMapBodyProps) {
  const t = useAppTheme();
  const scale = Math.max(0.42, Math.min(0.85, (width - 10) / 400));

  const colors = MUSCLE_HEAT;

  const data: ExtendedBodyPart[] = [];
  (Object.keys(GROUP_SLUGS) as MuscleGroup[]).forEach((g) => {
    const lvl = intensityByMuscle
      ? (intensityByMuscle[g] ?? 0)
      : intensityFor(setsByMuscle[g] ?? 0);
    const isSelected = selected === g;
    if (lvl <= 0 && !isSelected) return;
    for (const slug of GROUP_SLUGS[g]) {
      const part: ExtendedBodyPart = { slug };
      if (lvl > 0) part.intensity = lvl;
      if (isSelected) {
        part.styles = { stroke: t.colors.primary, strokeWidth: 4 };
      }
      data.push(part);
    }
  });

  const handlePress = (part: ExtendedBodyPart) => {
    const group = part.slug ? SLUG_GROUP[part.slug] : undefined;
    if (group) onSelect(group);
  };

  return (
    <View style={styles.row}>
      <View style={styles.col}>
        <Body
          data={data}
          side="front"
          gender="male"
          scale={scale}
          colors={colors}
          border={t.colors.border}
          defaultFill={t.colors.surfaceVariant}
          onBodyPartPress={handlePress}
        />
        <Text style={[styles.label, { color: t.colors.textMuted }]}>Front</Text>
      </View>
      <View style={styles.col}>
        <Body
          data={data}
          side="back"
          gender="male"
          scale={scale}
          colors={colors}
          border={t.colors.border}
          defaultFill={t.colors.surfaceVariant}
          onBodyPartPress={handlePress}
        />
        <Text style={[styles.label, { color: t.colors.textMuted }]}>Back</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: 6,
  },
  col: { alignItems: 'center' },
  label: { fontSize: 12, fontWeight: '700', marginTop: 4 },
});
