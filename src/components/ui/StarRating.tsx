import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAppTheme } from '@/hooks/useAppTheme';

interface StarRatingProps {
  value: number | null;
  onChange: (value: number) => void;
  count?: number;
}

export function StarRating({ value, onChange, count = 5 }: StarRatingProps) {
  const t = useAppTheme();
  return (
    <View style={styles.row}>
      {Array.from({ length: count }, (_, i) => i + 1).map((star) => (
        <Pressable
          key={star}
          onPress={() => onChange(star)}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={`${star} out of ${count}`}
        >
          <MaterialCommunityIcons
            name={value != null && star <= value ? 'star' : 'star-outline'}
            size={30}
            color={value != null && star <= value ? t.colors.warning : t.colors.textMuted}
          />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
});
