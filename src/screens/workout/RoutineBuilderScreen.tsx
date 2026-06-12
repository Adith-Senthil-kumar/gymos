import Slider from '@react-native-community/slider';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import DraggableFlatList, {
  ScaleDecorator,
  type RenderItemParams,
} from 'react-native-draggable-flatlist';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import {
  Button,
  IconButton,
  Menu,
  Modal,
  Portal,
  Text,
  TextInput,
} from 'react-native-paper';
import { EmptyState, GradientButton, SheetModal } from '@/components/ui';
import { NumberPicker } from '@/components/ui/NumberPicker';
import { MUSCLE_COLORS, MUSCLE_LABELS } from '@/constants/muscles';
import {
  createRoutine,
  getRoutineWithExercises,
  updateRoutine,
} from '@/db/queries';
import { useAppTheme } from '@/hooks/useAppTheme';
import {
  useRoutineBuilderStore,
  type DraftRoutineExercise,
} from '@/store/routineBuilderStore';
import { formatRest } from '@/utils/format';
import { groupRoutineDays } from '@/utils/routine';
import type { WorkoutStackParamList } from '@/types/navigation';

type Nav = StackNavigationProp<WorkoutStackParamList, 'RoutineBuilder'>;
type Rt = RouteProp<WorkoutStackParamList, 'RoutineBuilder'>;

/**
 * Routine name + description, isolated in a memoized component with local
 * buffer state. Typing here re-renders only these two inputs — not the screen's
 * draggable exercise list — and commits to the store on blur.
 */
const RoutineMetaFields = memo(function RoutineMetaFields() {
  const name = useRoutineBuilderStore((s) => s.name);
  const description = useRoutineBuilderStore((s) => s.description);
  const setName = useRoutineBuilderStore((s) => s.setName);
  const setDescription = useRoutineBuilderStore((s) => s.setDescription);
  const [nameText, setNameText] = useState(name);
  const [descText, setDescText] = useState(description);
  const nameFocused = useRef(false);
  const descFocused = useRef(false);

  useEffect(() => {
    if (!nameFocused.current) setNameText(name);
  }, [name]);
  useEffect(() => {
    if (!descFocused.current) setDescText(description);
  }, [description]);

  return (
    <>
      <TextInput
        mode="outlined"
        label="Routine name"
        value={nameText}
        onChangeText={setNameText}
        onFocus={() => {
          nameFocused.current = true;
        }}
        onBlur={() => {
          nameFocused.current = false;
          setName(nameText);
        }}
      />
      <TextInput
        mode="outlined"
        label="Description (optional)"
        value={descText}
        onChangeText={setDescText}
        style={{ marginTop: 12 }}
        onFocus={() => {
          descFocused.current = true;
        }}
        onBlur={() => {
          descFocused.current = false;
          setDescription(descText);
        }}
      />
    </>
  );
});

export default function RoutineBuilderScreen() {
  const t = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const routineId = route.params?.routineId;

  const name = useRoutineBuilderStore((s) => s.name);
  const description = useRoutineBuilderStore((s) => s.description);
  const days = useRoutineBuilderStore((s) => s.days);
  const currentDay = useRoutineBuilderStore((s) => s.currentDay);
  const exercises = useRoutineBuilderStore((s) => s.exercises);
  const setCurrentDay = useRoutineBuilderStore((s) => s.setCurrentDay);
  const addDay = useRoutineBuilderStore((s) => s.addDay);
  const renameDay = useRoutineBuilderStore((s) => s.renameDay);
  const removeDay = useRoutineBuilderStore((s) => s.removeDay);
  const removeExercise = useRoutineBuilderStore((s) => s.removeExercise);
  const groupWithNext = useRoutineBuilderStore((s) => s.groupWithNext);
  const addToGroupAbove = useRoutineBuilderStore((s) => s.addToGroupAbove);
  const removeFromGroup = useRoutineBuilderStore((s) => s.removeFromGroup);
  const reorderCurrentDay = useRoutineBuilderStore((s) => s.reorderCurrentDay);
  const updateExercise = useRoutineBuilderStore((s) => s.updateExercise);
  const initNew = useRoutineBuilderStore((s) => s.initNew);
  const initFrom = useRoutineBuilderStore((s) => s.initFrom);
  const reset = useRoutineBuilderStore((s) => s.reset);

  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editSets, setEditSets] = useState(3);
  const [editReps, setEditReps] = useState(10);
  const [editRest, setEditRest] = useState(90);
  const [editIntraRest, setEditIntraRest] = useState(0);
  const [editNotes, setEditNotes] = useState('');

  const [renameVisible, setRenameVisible] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [menuKey, setMenuKey] = useState<string | null>(null);

  const dayExercises = useMemo(
    () => exercises.filter((e) => e.dayLabel === currentDay),
    [exercises, currentDay],
  );

  const editingExercise = editingKey
    ? (exercises.find((e) => e.key === editingKey) ?? null)
    : null;

  useEffect(() => {
    navigation.setOptions({
      title: routineId ? 'Edit Routine' : 'New Routine',
    });
  }, [navigation, routineId]);

  useEffect(() => {
    let active = true;
    if (routineId) {
      getRoutineWithExercises(routineId)
        .then((r) => {
          if (!active || !r) return;
          const groups = groupRoutineDays(r.exercises);
          initFrom({
            routineId: r.id,
            name: r.name,
            description: r.description ?? '',
            days: groups.map((g) => g.label),
            exercises: groups.flatMap((g) =>
              g.exercises.map((re) => ({
                key: `e${re.id}`,
                exerciseId: re.exerciseId,
                name: re.exercise.name,
                muscleGroup: re.exercise.muscleGroup,
                sets: re.sets,
                reps: re.reps,
                restSeconds: re.restSeconds,
                notes: re.notes ?? '',
                dayLabel: g.label,
                groupId: re.groupId,
                groupOrder: re.groupOrder,
                intraGroupRestSeconds: re.intraGroupRestSeconds ?? 0,
              })),
            ),
          });
        })
        .catch(() => undefined);
    } else {
      initNew();
    }
    return () => {
      active = false;
    };
  }, [routineId, initNew, initFrom]);

  const openEdit = (item: DraftRoutineExercise) => {
    setEditingKey(item.key);
    setEditSets(item.sets);
    setEditReps(item.reps);
    setEditRest(item.restSeconds);
    setEditIntraRest(item.intraGroupRestSeconds);
    setEditNotes(item.notes);
  };

  const confirmEdit = () => {
    if (editingKey) {
      updateExercise(editingKey, {
        sets: editSets,
        reps: editReps,
        restSeconds: editRest,
        intraGroupRestSeconds: editIntraRest,
        notes: editNotes,
      });
    }
    setEditingKey(null);
  };

  const openRename = () => {
    setRenameValue(currentDay);
    setRenameVisible(true);
  };
  const confirmRename = () => {
    renameDay(currentDay, renameValue);
    setRenameVisible(false);
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    // Persist exercises grouped in day order so ordering survives reloads.
    const ordered = days.flatMap((d) =>
      exercises.filter((e) => e.dayLabel === d),
    );
    const activeDays = days.filter((d) =>
      exercises.some((e) => e.dayLabel === d),
    );
    const payload = {
      name: name.trim(),
      description: description.trim() || null,
      daysPerWeek: activeDays.length || days.length,
      exercises: ordered.map((e) => ({
        exerciseId: e.exerciseId,
        sets: e.sets,
        reps: e.reps,
        restSeconds: e.restSeconds,
        notes: e.notes.trim() || null,
        dayLabel: e.dayLabel,
        groupId: e.groupId,
        groupOrder: e.groupOrder,
        intraGroupRestSeconds: e.intraGroupRestSeconds,
      })),
    };
    if (routineId) {
      await updateRoutine(routineId, payload);
    } else {
      await createRoutine(payload);
    }
    reset();
    navigation.goBack();
  };

  const renderItem = ({
    item,
    drag,
    isActive,
  }: RenderItemParams<DraftRoutineExercise>) => {
    const idx = dayExercises.findIndex((e) => e.key === item.key);
    const above = idx > 0 ? dayExercises[idx - 1] : undefined;
    const below =
      idx >= 0 && idx < dayExercises.length - 1
        ? dayExercises[idx + 1]
        : undefined;
    const inGroup = item.groupId != null;
    const isGroupStart = inGroup && above?.groupId !== item.groupId;
    const isGroupEnd = inGroup && below?.groupId !== item.groupId;
    const groupSize = inGroup
      ? dayExercises.filter((e) => e.groupId === item.groupId).length
      : 0;
    const groupKind = groupSize >= 3 ? 'Circuit' : 'Superset';
    const primary = t.colors.primary;

    const showGroupWithNext = !inGroup && below != null;
    const showAddAbove =
      above?.groupId != null && above.groupId !== item.groupId;
    const showRemoveFromGroup = inGroup;

    return (
      <ScaleDecorator>
        {isGroupStart ? (
          <View style={[styles.groupLabel, { borderLeftColor: primary }]}>
            <MaterialCommunityIcons
              name="link-variant"
              size={13}
              color={primary}
            />
            <Text
              style={{
                color: primary,
                fontWeight: '800',
                fontSize: 11,
                letterSpacing: 0.5,
              }}
            >
              {`${groupKind.toUpperCase()} · ${groupSize}`}
            </Text>
          </View>
        ) : null}
        <ReanimatedSwipeable
          overshootRight={false}
          renderRightActions={() => (
            <Pressable
              onPress={() => removeExercise(item.key)}
              style={[styles.swipeDelete, { backgroundColor: t.colors.danger }]}
            >
              <MaterialCommunityIcons
                name="trash-can-outline"
                size={22}
                color="#fff"
              />
            </Pressable>
          )}
        >
          <Pressable
            onPress={() => openEdit(item)}
            style={[
              styles.exRow,
              {
                backgroundColor: isActive
                  ? t.colors.surfaceVariant
                  : t.colors.card,
                borderColor: t.colors.border,
                borderRadius: t.radius.md,
              },
              inGroup
                ? {
                    borderLeftColor: primary,
                    borderLeftWidth: 3,
                    marginLeft: 12,
                    marginBottom: isGroupEnd ? 8 : 3,
                    borderTopLeftRadius: isGroupStart ? t.radius.md : 0,
                    borderBottomLeftRadius: isGroupEnd ? t.radius.md : 0,
                  }
                : null,
            ]}
          >
            <Pressable onLongPress={drag} hitSlop={8} style={styles.handle}>
              <MaterialCommunityIcons
                name="drag-vertical"
                size={24}
                color={t.colors.textMuted}
              />
            </Pressable>
            <View style={styles.exBody}>
              <Text style={{ color: t.colors.text, fontWeight: '600' }}>
                {item.name}
              </Text>
              <Text style={{ color: t.colors.textSecondary, fontSize: 13, marginTop: 2 }}>
                <Text style={{ color: MUSCLE_COLORS[item.muscleGroup] }}>
                  {MUSCLE_LABELS[item.muscleGroup]}
                </Text>
                {`  ·  ${item.sets} × ${item.reps}  ·  rest ${formatRest(item.restSeconds)}`}
              </Text>
              {item.notes.trim() ? (
                <View style={styles.noteRow}>
                  <MaterialCommunityIcons
                    name="note-text-outline"
                    size={13}
                    color={t.colors.textMuted}
                  />
                  <Text
                    numberOfLines={1}
                    style={{ color: t.colors.textMuted, fontSize: 12, flex: 1 }}
                  >
                    {item.notes.trim()}
                  </Text>
                </View>
              ) : null}
            </View>
            <Menu
              visible={menuKey === item.key}
              onDismiss={() => setMenuKey(null)}
              anchor={
                <IconButton
                  icon="dots-vertical"
                  size={20}
                  iconColor={t.colors.textMuted}
                  onPress={() => setMenuKey(item.key)}
                />
              }
            >
              <Menu.Item
                leadingIcon="pencil"
                title="Edit targets"
                onPress={() => {
                  setMenuKey(null);
                  openEdit(item);
                }}
              />
              {showGroupWithNext ? (
                <Menu.Item
                  leadingIcon="link-variant"
                  title="Group with next"
                  onPress={() => {
                    setMenuKey(null);
                    groupWithNext(item.key);
                  }}
                />
              ) : null}
              {showAddAbove ? (
                <Menu.Item
                  leadingIcon="arrow-up-bold-box-outline"
                  title="Add to group above"
                  onPress={() => {
                    setMenuKey(null);
                    addToGroupAbove(item.key);
                  }}
                />
              ) : null}
              {showRemoveFromGroup ? (
                <Menu.Item
                  leadingIcon="link-variant-off"
                  title="Remove from group"
                  onPress={() => {
                    setMenuKey(null);
                    removeFromGroup(item.key);
                  }}
                />
              ) : null}
              <Menu.Item
                leadingIcon="trash-can-outline"
                title="Remove"
                onPress={() => {
                  setMenuKey(null);
                  removeExercise(item.key);
                }}
              />
            </Menu>
          </Pressable>
        </ReanimatedSwipeable>
      </ScaleDecorator>
    );
  };

  const header = (
    <View style={styles.headerForm}>
      <RoutineMetaFields />

      <Text style={[styles.sectionTitle, { color: t.colors.text }]}>
        Training days
      </Text>
      <Text style={[styles.hint, { color: t.colors.textMuted }]}>
        Add a day for each session (e.g. Push, Pull, Legs) and give each its own
        exercises.
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dayTabs}
      >
        {days.map((d) => {
          const count = exercises.filter((e) => e.dayLabel === d).length;
          const active = d === currentDay;
          return (
            <Pressable
              key={d}
              onPress={() => setCurrentDay(d)}
              style={[
                styles.dayTab,
                {
                  backgroundColor: active
                    ? t.colors.primary
                    : t.colors.surfaceVariant,
                  borderColor: active ? t.colors.primary : t.colors.border,
                },
              ]}
            >
              <Text
                style={{
                  color: active ? t.colors.onPrimary : t.colors.textSecondary,
                  fontWeight: '700',
                  fontSize: 13,
                }}
              >
                {d}
              </Text>
              <View
                style={[
                  styles.countDot,
                  {
                    backgroundColor: active
                      ? 'rgba(255,255,255,0.25)'
                      : t.colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: active ? t.colors.onPrimary : t.colors.textMuted,
                    fontSize: 11,
                    fontWeight: '700',
                  }}
                >
                  {count}
                </Text>
              </View>
            </Pressable>
          );
        })}
        <Pressable
          onPress={addDay}
          style={[styles.addDayTab, { borderColor: t.colors.primary }]}
        >
          <MaterialCommunityIcons name="plus" size={16} color={t.colors.primary} />
          <Text style={{ color: t.colors.primary, fontWeight: '700', fontSize: 13 }}>
            Day
          </Text>
        </Pressable>
      </ScrollView>

      <View style={styles.dayActions}>
        <Button compact icon="pencil" onPress={openRename}>
          Rename
        </Button>
        <Button
          compact
          icon="trash-can-outline"
          textColor={t.colors.danger}
          disabled={days.length <= 1}
          onPress={() => removeDay(currentDay)}
        >
          Delete day
        </Button>
      </View>

      <Text style={[styles.sectionTitle, { color: t.colors.text }]}>
        {currentDay} · exercises
      </Text>
    </View>
  );

  return (
    <View style={[styles.flex, { backgroundColor: t.colors.background }]}>
      <DraggableFlatList
        data={dayExercises}
        keyExtractor={(item) => item.key}
        onDragEnd={({ data }) => reorderCurrentDay(data)}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListFooterComponent={
          <View>
            <Button
              mode="outlined"
              icon="plus"
              style={styles.addBtn}
              onPress={() =>
                navigation.navigate('ExerciseLibrary', {
                  mode: 'pick',
                  pickTarget: 'routine',
                })
              }
            >
              Add Exercise to {currentDay}
            </Button>
            {dayExercises.length === 0 ? (
              <EmptyState
                icon="playlist-plus"
                title={`${currentDay} is empty`}
                message="Add exercises to build out this training day."
              />
            ) : null}
          </View>
        }
        contentContainerStyle={styles.listContent}
      />

      <View
        style={[
          styles.bottomBar,
          { backgroundColor: t.colors.surface, borderTopColor: t.colors.border },
        ]}
      >
        <GradientButton
          label={routineId ? 'Save Changes' : 'Create Routine'}
          icon="content-save"
          disabled={!name.trim()}
          onPress={handleSave}
        />
      </View>

      {/* Rename day */}
      <SheetModal
        visible={renameVisible}
        onDismiss={() => setRenameVisible(false)}
        title="Rename day"
      >
        <TextInput
          mode="outlined"
          label="Day name"
          value={renameValue}
          onChangeText={setRenameValue}
          autoFocus
        />
        <GradientButton
          label="Save"
          style={{ marginTop: 16 }}
          disabled={!renameValue.trim()}
          onPress={confirmRename}
        />
      </SheetModal>

      {/* Edit targets */}
      <Portal>
        <Modal
          visible={editingKey !== null}
          onDismiss={() => setEditingKey(null)}
          contentContainerStyle={[
            styles.editModal,
            { backgroundColor: t.colors.surface, borderRadius: t.radius.lg },
          ]}
        >
          <Text
            variant="titleMedium"
            style={{ color: t.colors.text, fontWeight: '700', marginBottom: 8 }}
          >
            Set targets
          </Text>
          <View style={styles.pickerRow}>
            <View style={styles.pickerCol}>
              <Text style={[styles.pickerLabel, { color: t.colors.textSecondary }]}>
                Sets
              </Text>
              <NumberPicker
                value={editSets}
                min={1}
                max={10}
                onChange={setEditSets}
              />
            </View>
            <View style={styles.pickerCol}>
              <Text style={[styles.pickerLabel, { color: t.colors.textSecondary }]}>
                Reps
              </Text>
              <NumberPicker
                value={editReps}
                min={1}
                max={30}
                onChange={setEditReps}
              />
            </View>
          </View>
          <Text
            style={[styles.pickerLabel, { color: t.colors.textSecondary, marginTop: 8 }]}
          >
            Rest: {formatRest(editRest)}
          </Text>
          <Slider
            minimumValue={30}
            maximumValue={300}
            step={15}
            value={editRest}
            onValueChange={setEditRest}
            minimumTrackTintColor={t.colors.primary}
            maximumTrackTintColor={t.colors.border}
            thumbTintColor={t.colors.primary}
          />
          {editingExercise?.groupId ? (
            <>
              <Text
                style={[
                  styles.pickerLabel,
                  { color: t.colors.textSecondary, marginTop: 10 },
                ]}
              >
                Intra-group rest:{' '}
                {editIntraRest > 0 ? `${editIntraRest}s` : 'None'}
              </Text>
              <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>
                Pause between this exercise and the next one in the
                superset/circuit.
              </Text>
              <Slider
                minimumValue={0}
                maximumValue={60}
                step={5}
                value={editIntraRest}
                onValueChange={setEditIntraRest}
                minimumTrackTintColor={t.colors.primary}
                maximumTrackTintColor={t.colors.border}
                thumbTintColor={t.colors.primary}
              />
            </>
          ) : null}
          <TextInput
            mode="outlined"
            label="Notes (optional)"
            placeholder="e.g. drop set on last, slow eccentric…"
            value={editNotes}
            onChangeText={setEditNotes}
            multiline
            style={{ marginTop: 8 }}
          />
          <View style={styles.editActions}>
            <Button onPress={() => setEditingKey(null)}>Cancel</Button>
            <Button mode="contained" onPress={confirmEdit}>
              Done
            </Button>
          </View>
        </Modal>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  listContent: { padding: 16, paddingBottom: 110 },
  headerForm: { marginBottom: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginTop: 20, marginBottom: 4 },
  hint: { fontSize: 12, marginBottom: 12, lineHeight: 17 },
  dayTabs: { gap: 8, paddingVertical: 2, paddingRight: 8 },
  dayTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
  },
  countDot: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addDayTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  dayActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 4, marginTop: 8 },
  exRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    marginBottom: 8,
    paddingRight: 4,
  },
  handle: { padding: 10 },
  exBody: { flex: 1, paddingVertical: 12 },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  groupLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 12,
    borderLeftWidth: 3,
    paddingLeft: 8,
    paddingTop: 4,
    paddingBottom: 3,
  },
  swipeDelete: {
    width: 64,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderRadius: 12,
  },
  addBtn: { marginTop: 4 },
  bottomBar: { padding: 16, borderTopWidth: 1 },
  editModal: { margin: 24, padding: 20 },
  pickerRow: { flexDirection: 'row', gap: 16 },
  pickerCol: { flex: 1, alignItems: 'center' },
  pickerLabel: { fontSize: 13, fontWeight: '600' },
  editActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 16,
  },
});
