import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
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
  onEditEntry: (id: number) => void;
  onDeleteEntry: (id: number) => void;
}

/** Meal group card — icon, totals, clear Add pill, removable entries. */
export function MealSection({
  title,
  icon,
  calories,
  protein,
  carbs,
  fat,
  entries,
  onAdd,
  onEditEntry,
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
          borderRadius: t.radius.lg,
        },
      ]}
    >
      <Pressable onPress={() => setExpanded((e) => !e)} style={styles.header}>
        <View style={[styles.iconCircle, { backgroundColor: `${t.colors.primary}1A` }]}>
          <MaterialCommunityIcons name={icon} size={18} color={t.colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.colors.text, fontWeight: '700', fontSize: 15 }}>
            {title}
          </Text>
          <Text style={{ color: t.colors.textMuted, fontSize: 12, marginTop: 1 }}>
            {calories > 0
              ? `${Math.round(calories)} kcal · P${Math.round(protein)} C${Math.round(carbs)} F${Math.round(fat)}`
              : 'No food yet'}
          </Text>
        </View>
        <Pressable
          onPress={onAdd}
          accessibilityRole="button"
          accessibilityLabel={`Add food to ${title}`}
          hitSlop={6}
          style={[styles.addPill, { backgroundColor: t.colors.primary }]}
        >
          <MaterialCommunityIcons name="plus" size={15} color={t.colors.onPrimary} />
          <Text style={{ color: t.colors.onPrimary, fontWeight: '700', fontSize: 13 }}>
            Add
          </Text>
        </Pressable>
        {entries.length > 0 ? (
          <MaterialCommunityIcons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={22}
            color={t.colors.textMuted}
          />
        ) : null}
      </Pressable>

      {expanded && entries.length > 0 ? (
        <View style={styles.entries}>
          {entries.map((e) => (
            <View
              key={e.id}
              style={[styles.entry, { backgroundColor: t.colors.card }]}
            >
              <Pressable
                style={{ flex: 1 }}
                onPress={() => onEditEntry(e.id)}
                accessibilityRole="button"
                accessibilityLabel={`Edit amount of ${e.name}`}
              >
                <Text style={{ color: t.colors.text }} numberOfLines={1}>
                  {e.name}
                </Text>
                <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>
                  {Math.round(e.quantityG)} g · {Math.round(e.calories)} kcal
                </Text>
              </Pressable>
              <Pressable
                onPress={() => onDeleteEntry(e.id)}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${e.name}`}
                hitSlop={8}
                style={[styles.delBtn, { borderColor: `${t.colors.danger}55` }]}
              >
                <MaterialCommunityIcons
                  name="trash-can-outline"
                  size={18}
                  color={t.colors.danger}
                />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, marginBottom: 10, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10 },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  entries: { paddingBottom: 6 },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 10,
  },
  delBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
