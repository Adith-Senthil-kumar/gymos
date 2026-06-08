import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { SheetModal } from '@/components/ui';
import {
  EQUIPMENT_ICONS,
  EQUIPMENT_LABELS,
  MUSCLE_COLORS,
  MUSCLE_LABELS,
} from '@/constants/muscles';
import { getSubstituteExercises, type SubstituteOption } from '@/db/queries';
import { useAppTheme } from '@/hooks/useAppTheme';

interface Props {
  visible: boolean;
  onDismiss: () => void;
  /** The exercise being substituted. */
  exerciseId: number;
  currentName: string;
  onSelect: (option: SubstituteOption) => void;
}

/** Lists same-muscle alternatives to swap in for the rest of the session. */
export function SubstituteSheet({
  visible,
  onDismiss,
  exerciseId,
  currentName,
  onSelect,
}: Props) {
  const t = useAppTheme();
  const [options, setOptions] = useState<SubstituteOption[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!visible || !exerciseId) return;
    let active = true;
    setLoading(true);
    getSubstituteExercises(exerciseId)
      .then((opts) => {
        if (active) {
          setOptions(opts);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setOptions([]);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [visible, exerciseId]);

  return (
    <SheetModal
      visible={visible}
      onDismiss={onDismiss}
      title="Substitute exercise"
      subtitle={`Alternatives to ${currentName} · this session only`}
    >
      {loading ? (
        <Text style={[styles.note, { color: t.colors.textMuted }]}>
          Finding alternatives…
        </Text>
      ) : options.length === 0 ? (
        <Text style={[styles.note, { color: t.colors.textMuted }]}>
          No alternatives found for this muscle group.
        </Text>
      ) : (
        <View style={{ gap: 10 }}>
          {options.map((o) => {
            const color = MUSCLE_COLORS[o.muscleGroup];
            return (
              <Pressable
                key={o.id}
                onPress={() => onSelect(o)}
                style={[
                  styles.row,
                  {
                    backgroundColor: t.colors.surfaceVariant,
                    borderColor: t.colors.border,
                    borderRadius: t.radius.md,
                  },
                ]}
              >
                <View style={[styles.badge, { backgroundColor: `${color}22` }]}>
                  <MaterialCommunityIcons
                    name={EQUIPMENT_ICONS[o.equipment]}
                    size={20}
                    color={color}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    numberOfLines={1}
                    style={{ color: t.colors.text, fontWeight: '700', fontSize: 15 }}
                  >
                    {o.name}
                  </Text>
                  <Text
                    style={{ color: t.colors.textSecondary, fontSize: 12, marginTop: 2 }}
                  >
                    {`${MUSCLE_LABELS[o.muscleGroup]} · ${EQUIPMENT_LABELS[o.equipment]}`}
                  </Text>
                  <Text
                    style={{
                      color: t.colors.primary,
                      fontSize: 11,
                      fontWeight: '700',
                      marginTop: 4,
                    }}
                  >
                    {o.reason === 'pattern'
                      ? 'Same movement pattern'
                      : 'Same muscle, different angle'}
                  </Text>
                </View>
                <MaterialCommunityIcons
                  name="swap-horizontal"
                  size={20}
                  color={t.colors.textMuted}
                />
              </Pressable>
            );
          })}
        </View>
      )}
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  note: { textAlign: 'center', paddingVertical: 26, fontSize: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: 1,
  },
  badge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
