import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { Segmented, SheetModal } from '@/components/ui';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { WeightUnit } from '@/store/settingsStore';
import { formatWeight, toDisplayWeight, trimNumber } from '@/utils/format';
import {
  BARS,
  barWeight,
  computePlateLoad,
  plateColor,
  platesForUnit,
  type BarType,
} from '@/utils/plates';

interface Props {
  visible: boolean;
  onDismiss: () => void;
  /** Target weight in kg (the stored unit). */
  weightKg: number;
  unit: WeightUnit;
}

/** Compact per-side plate breakdown for the tapped set's weight. */
export function PlateCalculatorSheet({
  visible,
  onDismiss,
  weightKg,
  unit,
}: Props) {
  const t = useAppTheme();
  const [bar, setBar] = useState<BarType>('standard');

  const total = toDisplayWeight(weightKg, unit);
  const bw = barWeight(bar, unit);
  const load = weightKg > 0 ? computePlateLoad(total, bar, unit) : null;
  const maxPlate = platesForUnit(unit)[0] ?? 1;
  const plateHeight = (v: number) => 30 + Math.round((v / maxPlate) * 26);

  return (
    <SheetModal
      visible={visible}
      onDismiss={onDismiss}
      title="Plate calculator"
      subtitle={`${formatWeight(weightKg, unit)} total`}
    >
      <Segmented
        value={bar}
        onChange={setBar}
        options={[
          {
            value: 'standard',
            label: `Standard · ${barWeight('standard', unit)}${unit}`,
          },
          { value: 'ez', label: `EZ Bar · ${barWeight('ez', unit)}${unit}` },
        ]}
      />

      {weightKg <= 0 ? (
        <View style={styles.emptyWrap}>
          <Text style={{ color: t.colors.textSecondary, textAlign: 'center' }}>
            Enter a working weight to see the plate breakdown.
          </Text>
        </View>
      ) : load === null ? (
        <View
          style={[
            styles.warn,
            {
              backgroundColor: `${t.colors.warning}1A`,
              borderColor: `${t.colors.warning}55`,
              borderRadius: t.radius.md,
            },
          ]}
        >
          <MaterialCommunityIcons
            name="alert-outline"
            size={20}
            color={t.colors.warning}
          />
          <Text style={{ color: t.colors.text, flex: 1, fontSize: 13 }}>
            {`${trimNumber(total)}${unit} is lighter than the ${BARS[
              bar
            ].label.toLowerCase()} (${trimNumber(bw)}${unit}). Nothing to load.`}
          </Text>
        </View>
      ) : load.perSide.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text style={{ color: t.colors.textSecondary, textAlign: 'center' }}>
            Just the bar — no plates needed.
          </Text>
        </View>
      ) : (
        <View style={styles.result}>
          <Text style={[styles.perSideLabel, { color: t.colors.textSecondary }]}>
            Load on each side
          </Text>
          <View style={styles.barRow}>
            {load.perSide.map((p, i) => (
              <View
                key={`${p}-${i}`}
                style={[
                  styles.plate,
                  { backgroundColor: plateColor(p, unit), height: plateHeight(p) },
                ]}
              >
                <Text style={styles.plateText}>{trimNumber(p)}</Text>
              </View>
            ))}
          </View>
          <Text style={[styles.summary, { color: t.colors.textMuted }]}>
            {`${trimNumber(bw)}${unit} bar + ${trimNumber(
              load.perSideWeight,
            )}${unit} per side × 2`}
          </Text>
          {load.leftover > 0 ? (
            <Text style={{ color: t.colors.warning, fontSize: 12, marginTop: 6 }}>
              {`+${trimNumber(
                load.leftover,
              )}${unit} per side can't be made with the available plates.`}
            </Text>
          ) : null}
        </View>
      )}
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  warn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderWidth: 1,
    marginTop: 16,
  },
  emptyWrap: { paddingVertical: 26, marginTop: 8 },
  result: { marginTop: 18 },
  perSideLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: 6,
    minHeight: 58,
  },
  plate: {
    width: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  plateText: { color: '#fff', fontWeight: '800', fontSize: 11 },
  summary: { fontSize: 13, marginTop: 14 },
});
