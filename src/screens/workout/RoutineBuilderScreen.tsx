import Slider from '@react-native-community/slider';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  useNavigation,
  useRoute,
  type NavigationAction,
  type RouteProp,
} from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import DraggableFlatList, {
  ScaleDecorator,
  type RenderItemParams,
} from 'react-native-draggable-flatlist';
// gesture-handler's ScrollView so the horizontal day strip can pan inside the
// DraggableFlatList (RN's ScrollView gets its horizontal gesture swallowed here).
import { ScrollView } from 'react-native-gesture-handler';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import {
  Button,
  IconButton,
  Menu,
  Text,
  TextInput,
} from 'react-native-paper';
import {
  ConfirmDialog,
  EmptyState,
  GradientButton,
  SheetModal,
} from '@/components/ui';
import { SetSchemeEditor } from '@/components/workout/SetSchemeEditor';
import { MUSCLE_COLORS, MUSCLE_LABELS } from '@/constants/muscles';
import {
  createRoutine,
  getRoutineWithExercises,
  updateRoutine,
} from '@/db/queries';
import type { RoutineSetTarget } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import {
  useRoutineBuilderStore,
  type DraftRoutineExercise,
} from '@/store/routineBuilderStore';
import { useSettingsStore } from '@/store/settingsStore';
import { notifyDbError } from '@/utils/dbSafe';
import { formatRest } from '@/utils/format';
import {
  deriveSetTargets,
  groupRoutineDays,
  schemeSummaryCounts,
  summarizeScheme,
} from '@/utils/routine';
import type { WorkoutStackParamList } from '@/types/navigation';

type Nav = StackNavigationProp<WorkoutStackParamList, 'RoutineBuilder'>;
type Rt = RouteProp<WorkoutStackParamList, 'RoutineBuilder'>;

/**
 * Routine name + description, isolated in a memoized component with local
 * buffer state. Typing here re-renders only these two inputs — not the screen's
 * draggable exercise list's text fields — while the store stays current.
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
        onChangeText={(v) => {
          setNameText(v);
          setName(v);
        }}
        onFocus={() => {
          nameFocused.current = true;
        }}
        onBlur={() => {
          nameFocused.current = false;
        }}
      />
      <TextInput
        mode="outlined"
        label="Description (optional)"
        value={descText}
        onChangeText={(v) => {
          setDescText(v);
          setDescription(v);
        }}
        style={{ marginTop: 12 }}
        onFocus={() => {
          descFocused.current = true;
        }}
        onBlur={() => {
          descFocused.current = false;
        }}
      />
    </>
  );
});

/** The saveable part of the draft, for spotting unsaved changes. */
function draftSnapshot(): string {
  const { name, description, days, exercises } =
    useRoutineBuilderStore.getState();
  return JSON.stringify({ name, description, days, exercises });
}

export default function RoutineBuilderScreen() {
  const t = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const routineId = route.params?.routineId;
  const weightUnit = useSettingsStore((s) => s.weightUnit);

  const name = useRoutineBuilderStore((s) => s.name);
  const description = useRoutineBuilderStore((s) => s.description);
  const days = useRoutineBuilderStore((s) => s.days);
  const currentDay = useRoutineBuilderStore((s) => s.currentDay);
  const exercises = useRoutineBuilderStore((s) => s.exercises);
  const setCurrentDay = useRoutineBuilderStore((s) => s.setCurrentDay);
  const addDay = useRoutineBuilderStore((s) => s.addDay);
  const duplicateDay = useRoutineBuilderStore((s) => s.duplicateDay);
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
  const [editTargets, setEditTargets] = useState<RoutineSetTarget[]>([]);
  const [editRest, setEditRest] = useState(90);
  const [editIntraRest, setEditIntraRest] = useState(0);
  const [editNotes, setEditNotes] = useState('');

  const [confirmDeleteDay, setConfirmDeleteDay] = useState(false);
  const [leaveAction, setLeaveAction] = useState<NavigationAction | null>(null);
  const [saving, setSaving] = useState(false);
  // Saving before an existing routine has loaded would overwrite it with nothing.
  const [loaded, setLoaded] = useState(false);
  /** Draft as last loaded; null once leaving is fine. */
  const savedSnapshot = useRef<string | null>(null);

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

  useEffect(
    () =>
      navigation.addListener('beforeRemove', (e) => {
        if (
          savedSnapshot.current === null ||
          savedSnapshot.current === draftSnapshot()
        ) {
          return;
        }
        e.preventDefault();
        setLeaveAction(e.data.action);
      }),
    [navigation],
  );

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
                setTargets: deriveSetTargets(re),
                restSeconds: re.restSeconds,
                notes: re.notes ?? '',
                dayLabel: g.label,
                groupId: re.groupId,
                groupOrder: re.groupOrder,
                intraGroupRestSeconds: re.intraGroupRestSeconds ?? 0,
              })),
            ),
          });
          savedSnapshot.current = draftSnapshot();
          setLoaded(true);
        })
        .catch(notifyDbError);
    } else {
      initNew();
      savedSnapshot.current = draftSnapshot();
      setLoaded(true);
    }
    return () => {
      active = false;
    };
  }, [routineId, initNew, initFrom]);

  const openEdit = (item: DraftRoutineExercise) => {
    setEditingKey(item.key);
    setEditTargets(item.setTargets);
    setEditRest(item.restSeconds);
    setEditIntraRest(item.intraGroupRestSeconds);
    setEditNotes(item.notes);
  };

  const confirmEdit = () => {
    if (editingKey) {
      updateExercise(editingKey, {
        setTargets: editTargets,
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
    if (!name.trim() || saving) return;
    setSaving(true);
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
      exercises: ordered.map((e) => {
        // Keep flat sets/reps in sync as a legacy summary; scheme is the truth.
        const { sets, reps } = schemeSummaryCounts(e.setTargets);
        return {
          exerciseId: e.exerciseId,
          sets,
          reps,
          setScheme: e.setTargets,
          restSeconds: e.restSeconds,
          notes: e.notes.trim() || null,
          dayLabel: e.dayLabel,
          groupId: e.groupId,
          groupOrder: e.groupOrder,
          intraGroupRestSeconds: e.intraGroupRestSeconds,
        };
      }),
    };
    try {
      if (routineId) {
        await updateRoutine(routineId, payload);
      } else {
        await createRoutine(payload);
      }
    } catch (e) {
      notifyDbError(e);
      setSaving(false);
      return;
    }
    savedSnapshot.current = null;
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
                {`  ·  ${summarizeScheme(item.setTargets)}  ·  rest ${formatRest(item.restSeconds)}`}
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
                  accessibilityLabel={`${item.name} options`}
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
      <View style={styles.dayStrip}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dayTabs}
          style={styles.dayScroll}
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
        </ScrollView>
        <Pressable
          onPress={addDay}
          accessibilityLabel="Add training day"
          accessibilityRole="button"
          style={[
            styles.addDayBtn,
            {
              borderColor: t.colors.primary,
              backgroundColor: `${t.colors.primary}14`,
            },
          ]}
        >
          <MaterialCommunityIcons name="plus" size={22} color={t.colors.primary} />
        </Pressable>
      </View>

      <View style={styles.dayActions}>
        <Button compact icon="pencil" onPress={openRename}>
          Rename
        </Button>
        <Button
          compact
          icon="content-copy"
          disabled={dayExercises.length === 0}
          onPress={duplicateDay}
        >
          Duplicate
        </Button>
        <Button
          compact
          icon="trash-can-outline"
          textColor={t.colors.danger}
          disabled={days.length <= 1}
          onPress={() =>
            dayExercises.length > 0
              ? setConfirmDeleteDay(true)
              : removeDay(currentDay)
          }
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
          disabled={!name.trim() || !loaded || saving}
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

      <SheetModal
        visible={editingKey !== null}
        onDismiss={() => setEditingKey(null)}
        title={editingExercise?.name ?? 'Set targets'}
      >
        <SetSchemeEditor
          key={editingKey ?? 'none'}
          initial={editTargets}
          onChange={setEditTargets}
          weightUnit={weightUnit}
        />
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
              Intra-group rest: {editIntraRest > 0 ? `${editIntraRest}s` : 'None'}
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
        <GradientButton
          label="Done"
          icon="check"
          style={{ marginTop: 16 }}
          onPress={confirmEdit}
        />
      </SheetModal>

      <ConfirmDialog
        visible={confirmDeleteDay}
        destructive
        icon="trash-can-outline"
        title={`Delete ${currentDay}?`}
        message={`Its ${dayExercises.length} exercise${dayExercises.length === 1 ? '' : 's'} will be removed from this routine.`}
        confirmLabel="Delete"
        onConfirm={() => {
          setConfirmDeleteDay(false);
          removeDay(currentDay);
        }}
        onDismiss={() => setConfirmDeleteDay(false)}
      />
      <ConfirmDialog
        visible={leaveAction !== null}
        destructive
        icon="content-save-alert-outline"
        title="Discard changes?"
        message="This routine has changes you haven't saved."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onConfirm={() => {
          const action = leaveAction;
          setLeaveAction(null);
          savedSnapshot.current = null;
          if (action) navigation.dispatch(action);
        }}
        onDismiss={() => setLeaveAction(null)}
      />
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
  dayStrip: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dayScroll: { flex: 1 },
  addDayBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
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
  pickerLabel: { fontSize: 13, fontWeight: '600' },
});
