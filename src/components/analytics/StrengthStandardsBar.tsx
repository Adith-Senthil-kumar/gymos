import { type DimensionValue, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { LEVEL_COLORS, STRENGTH_LEVELS } from '@/constants/strengthStandards';
import { useAppTheme } from '@/hooks/useAppTheme';

const ABBR = ['Beg', 'Nov', 'Int', 'Adv', 'Elite'];
const BAR_H = 46;

interface Props {
  thresholds: number[];
  /** Marker position across the bar, 0..1. */
  fraction: number;
  /** Current level index (-1 below beginner); highlights its band. */
  levelIndex: number;
}

/** 5-band strength-standard bar with the user's position marked. */
export function StrengthStandardsBar({ thresholds, fraction, levelIndex }: Props) {
  const t = useAppTheme();
  const left = `${Math.min(98, Math.max(2, fraction * 100))}%` as DimensionValue;

  return (
    <View style={[styles.bar, { height: BAR_H }]}>
      {STRENGTH_LEVELS.map((lvl, i) => {
        const active = i === levelIndex;
        return (
          <View
            key={lvl}
            style={[
              styles.seg,
              {
                backgroundColor: LEVEL_COLORS[i],
                opacity: levelIndex < 0 ? 0.55 : active ? 1 : 0.4,
                borderTopLeftRadius: i === 0 ? 8 : 0,
                borderBottomLeftRadius: i === 0 ? 8 : 0,
                borderTopRightRadius: i === STRENGTH_LEVELS.length - 1 ? 8 : 0,
                borderBottomRightRadius: i === STRENGTH_LEVELS.length - 1 ? 8 : 0,
              },
            ]}
          >
            <Text style={styles.segName}>{ABBR[i]}</Text>
            <Text style={styles.segRatio}>{`${thresholds[i]}×`}</Text>
          </View>
        );
      })}

      <View
        pointerEvents="none"
        style={[styles.markerLine, { left, backgroundColor: t.colors.text }]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.markerDot,
          { left, backgroundColor: t.colors.text, borderColor: t.colors.surface },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', position: 'relative', marginTop: 14 },
  seg: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 1 },
  segName: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  segRatio: { color: '#FFFFFF', fontSize: 9, fontWeight: '600', opacity: 0.9 },
  markerLine: {
    position: 'absolute',
    top: -6,
    bottom: -6,
    width: 3,
    marginLeft: -1.5,
    borderRadius: 2,
  },
  markerDot: {
    position: 'absolute',
    top: -11,
    width: 13,
    height: 13,
    borderRadius: 7,
    marginLeft: -6.5,
    borderWidth: 2,
  },
});
