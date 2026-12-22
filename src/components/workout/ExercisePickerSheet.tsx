import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Searchbar, Text } from 'react-native-paper';
import { SheetModal } from '@/components/ui';
import type { Exercise } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';

interface ExercisePickerSheetProps {
  visible: boolean;
  exercises: Exercise[];
  selectedId?: number | null;
  onSelect: (exercise: Exercise) => void;
  onDismiss: () => void;
}

/** Searchable list for choosing a single exercise. */
export function ExercisePickerSheet({
  visible,
  exercises,
  selectedId,
  onSelect,
  onDismiss,
}: ExercisePickerSheetProps) {
  const t = useAppTheme();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const matches = exercises.filter((e) => e.name.toLowerCase().includes(q));

  return (
    <SheetModal visible={visible} onDismiss={onDismiss} title="Choose exercise">
      <Searchbar
        placeholder="Search exercises"
        placeholderTextColor={t.colors.textMuted}
        iconColor={t.colors.textSecondary}
        value={query}
        onChangeText={setQuery}
        style={{ backgroundColor: t.colors.surfaceVariant, marginBottom: 8 }}
        inputStyle={{ color: t.colors.text }}
      />
      {matches.length === 0 ? (
        <Text style={[styles.none, { color: t.colors.textMuted }]}>
          No exercises found
        </Text>
      ) : null}
      {matches.map((e) => (
        <Pressable
          key={e.id}
          accessibilityRole="button"
          onPress={() => {
            setQuery('');
            onSelect(e);
          }}
          style={styles.item}
        >
          <Text style={{ color: t.colors.text }}>{e.name}</Text>
          {e.id === selectedId ? (
            <MaterialCommunityIcons name="check" size={18} color={t.colors.primary} />
          ) : null}
        </Pressable>
      ))}
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  none: { textAlign: 'center', paddingVertical: 24 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
});
