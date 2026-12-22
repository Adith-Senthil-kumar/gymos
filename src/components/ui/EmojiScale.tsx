import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';

interface EmojiScaleProps {
  emojis: string[];
  value: number | null;
  onChange: (value: number) => void;
}

/** 1-N emoji rating selector. */
export function EmojiScale({ emojis, value, onChange }: EmojiScaleProps) {
  const t = useAppTheme();
  return (
    <View style={styles.row}>
      {emojis.map((emoji, i) => {
        const rating = i + 1;
        const active = value === rating;
        return (
          <Pressable
            key={emoji + i}
            onPress={() => onChange(rating)}
            accessibilityRole="button"
            accessibilityLabel={`${rating} out of ${emojis.length}`}
            accessibilityState={{ selected: active }}
            style={[
              styles.btn,
              {
                backgroundColor: active
                  ? `${t.colors.primary}22`
                  : 'transparent',
                borderColor: active ? t.colors.primary : t.colors.border,
              },
            ]}
          >
            <Text style={{ fontSize: 22, opacity: active ? 1 : 0.55 }}>
              {emoji}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  btn: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
