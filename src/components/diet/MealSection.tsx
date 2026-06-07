import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { IconButton, Text } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { IconName } from '@/types/icons';

export interface MealEntryRow {
  id: number;
  name: string;
  quantityG: number;
  calories: number;
}

interface MealSectionProps {
  title: string;
  icon: IconName;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  entries: MealEntryRow[];
  onAdd: () => void;
  onDeleteEntry: (id: number) => void;
}

/** Collapsible meal group with macro totals in the header. */
export function MealSection({
  title,
  icon,
  calories,
  protein,
  carbs,
  fat,
  entries,
  onAdd,
  onDeleteEntry,
}: MealSectionProps) {
  const t = useAppTheme();
  const [expanded, setExpanded] = useState(true);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: t.colors.card,
          borderColor: t.colors.border,
          borderRadius: t.radius.md,
        },
      ]}
    >
      <Pressable
        onPress={() => setExpanded((e) => !e)}
        style={styles.header}
      >
        <MaterialCommunityIcons name={icon} size={20} color={t.colors.primary} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.colors.text, fontWeight: '700' }}>
            {title}
          </Text>
          <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>
            {Math.round(calories)} kcal · P{Math.round(protein)} C
            {Math.round(carbs)} F{Math.round(fat)}
          </Text>
        </View>
        <IconButton
          icon="plus"
          size={20}
          iconColor={t.colors.primary}
          onPress={onAdd}
        />
        <MaterialCommunityIcons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={22}
          color={t.colors.textMuted}
        />
      </Pressable>

      {expanded ? (
        entries.length === 0 ? (
          <Pressable onPress={onAdd} style={styles.empty}>
            <Text style={{ color: t.colors.textMuted, fontSize: 13 }}>
              Tap + to add food
            </Text>
          </Pressable>
        ) : (
          entries.map((e) => (
            <Swipeable
              key={e.id}
              overshootRight={false}
              renderRightActions={() => (
                <Pressable
                  onPress={() => onDeleteEntry(e.id)}
                  style={[styles.del, { backgroundColor: t.colors.danger }]}
                >
                  <MaterialCommunityIcons
                    name="trash-can-outline"
                    size={20}
                    color="#fff"
                  />
                </Pressable>
              )}
            >
              <View style={[styles.entry, { backgroundColor: t.colors.card }]}>
                <Text style={{ color: t.colors.text, flex: 1 }} numberOfLines={1}>
                  {e.name}
                </Text>
                <Text style={{ color: t.colors.textMuted, fontSize: 12, marginRight: 8 }}>
                  {Math.round(e.quantityG)}g
                </Text>
                <Text style={{ color: t.colors.textSecondary, fontWeight: '600' }}>
                  {Math.round(e.calories)}
                </Text>
                <IconButton
                  icon="close"
                  size={16}
                  iconColor={t.colors.textMuted}
                  style={styles.entryDelete}
                  onPress={() => onDeleteEntry(e.id)}
                />
              </View>
            </Swipeable>
          ))
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, marginBottom: 10, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 14, gap: 10 },
  empty: { paddingHorizontal: 16, paddingBottom: 14, paddingTop: 2 },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 4,
    paddingVertical: 6,
  },
  entryDelete: { margin: 0, marginLeft: 2 },
  del: { width: 60, justifyContent: 'center', alignItems: 'center' },
});
