import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';

const MAX_LABELS = 7;

/**
 * X labels under a chart. Long series are thinned to a handful of evenly spaced
 * labels, since one per point would leave each a few unreadable pixels.
 */
export function ChartLabels({ labels }: { labels: string[] }) {
  const t = useAppTheme();
  // 6 slots divide the 30- and 90-day views evenly.
  const step = labels.length > MAX_LABELS ? Math.ceil(labels.length / 6) : 1;
  const slots: string[] = [];
  for (let i = 0; i < labels.length; i += step) {
    slots.push(labels.slice(i, i + step).find(Boolean) ?? '');
  }
  return (
    <View style={styles.row}>
      {slots.map((label, i) => (
        <Text
          key={i}
          numberOfLines={1}
          style={[
            styles.label,
            {
              color: t.colors.textMuted,
              textAlign: step > 1 ? 'left' : 'center',
            },
          ]}
        >
          {label}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', marginTop: 4 },
  label: { flex: 1, fontSize: 10 },
});
