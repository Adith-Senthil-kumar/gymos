import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';

const QUICK_ADD = [250, 500, 750, 1000];

interface WaterTrackerProps {
  consumedMl: number;
  goalMl: number;
  onAdd: (ml: number) => void;
  /** Remove the most recent water entry (shown when any water is logged). */
  onRemoveLast?: () => void;
}

export function WaterTracker({
  consumedMl,
  goalMl,
  onAdd,
  onRemoveLast,
}: WaterTrackerProps) {
  const t = useAppTheme();
  const barMax = Math.max(goalMl, consumedMl, 1);
  const fillPct = Math.min(consumedMl / barMax, 1);
  const goalPct = Math.min(goalMl / barMax, 1);

  return (
    <View>
      <View style={styles.headerRow}>
        <Text style={{ color: t.colors.text, fontWeight: '700' }}>Water</Text>
        <View style={styles.headerRight}>
          <Text style={{ color: t.colors.textSecondary, fontSize: 13 }}>
            {(consumedMl / 1000).toFixed(2)} / {(goalMl / 1000).toFixed(1)} L
          </Text>
          {onRemoveLast && consumedMl > 0 ? (
            <Pressable
              onPress={onRemoveLast}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Remove last water entry"
            >
              <MaterialCommunityIcons
                name="minus-circle-outline"
                size={18}
                color={t.colors.textMuted}
              />
            </Pressable>
          ) : null}
        </View>
      </View>
      <View style={[styles.track, { backgroundColor: t.colors.surfaceVariant }]}>
        <View
          style={[
            styles.fill,
            { width: `${fillPct * 100}%`, backgroundColor: t.colors.info },
          ]}
        />
        <View
          style={[
            styles.marker,
            { left: `${goalPct * 100}%`, backgroundColor: t.colors.text },
          ]}
        />
      </View>
      <View style={styles.buttons}>
        {QUICK_ADD.map((ml) => (
          <Pressable
            key={ml}
            onPress={() => onAdd(ml)}
            style={[
              styles.btn,
              {
                borderColor: t.colors.border,
                backgroundColor: `${t.colors.info}14`,
              },
            ]}
          >
            <Text style={{ color: t.colors.info, fontWeight: '700', fontSize: 13 }}>
              +{ml >= 1000 ? `${ml / 1000}L` : `${ml}ml`}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { height: 14, borderRadius: 7, overflow: 'hidden', justifyContent: 'center' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 7 },
  marker: { position: 'absolute', width: 2, top: -2, bottom: -2 },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 12 },
  btn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
});
