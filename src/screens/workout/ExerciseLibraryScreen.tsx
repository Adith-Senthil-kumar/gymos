import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { isNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Button, Searchbar, Text, TextInput } from 'react-native-paper';
import {
  ConfirmDialog,
  Dropdown,
  EmptyState,
  GradientButton,
  SheetModal,
  type DropdownOption,
} from '@/components/ui';
import { ExerciseCard } from '@/components/workout/ExerciseCard';
import { ExerciseDetailSheet } from '@/components/workout/ExerciseDetailSheet';
import {
  CATEGORY_COLORS,
  EQUIPMENT_LABELS,
  MUSCLE_COLORS,
  MUSCLE_ICONS,
  MUSCLE_LABELS,
} from '@/constants/muscles';
import { db } from '@/db/client';
import {
  archiveCustomExercise,
  createCustomExercise,
  getPRForExercise,
  updateCustomExercise,
  type ExercisePR,
} from '@/db/queries';
import {
  EQUIPMENT,
  EXERCISE_CATEGORIES,
  exercises as exercisesTable,
  MUSCLE_GROUPS,
  type Equipment,
  type Exercise,
  type ExerciseCategory,
  type MuscleGroup,
} from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useStartWorkout } from '@/hooks/useStartWorkout';
import { useRoutineBuilderStore } from '@/store/routineBuilderStore';
import { useSettingsStore } from '@/store/settingsStore';
import {
  selectIsSessionActive,
  useWorkoutStore,
} from '@/store/workoutStore';
import type { WorkoutStackParamList } from '@/types/navigation';
import { notifyDbError } from '@/utils/dbSafe';

type Nav = StackNavigationProp<WorkoutStackParamList, 'ExerciseLibrary'>;
type Rt = RouteProp<WorkoutStackParamList, 'ExerciseLibrary'>;

const MUSCLE_FILTER_OPTIONS: DropdownOption[] = [
  { key: 'all', label: 'All muscles' },
  { key: 'chest', label: 'Chest', color: MUSCLE_COLORS.chest },
  { key: 'back', label: 'Back', color: MUSCLE_COLORS.back },
  { key: 'shoulders', label: 'Shoulders', color: MUSCLE_COLORS.shoulders },
  { key: 'legs', label: 'Legs', color: MUSCLE_COLORS.legs },
  { key: 'biceps', label: 'Biceps', color: MUSCLE_COLORS.biceps },
  { key: 'triceps', label: 'Triceps', color: MUSCLE_COLORS.triceps },
  { key: 'core', label: 'Core', color: MUSCLE_COLORS.core },
  { key: 'cardio', label: 'Cardio', color: MUSCLE_COLORS.cardio },
];

const EQUIPMENT_FILTER_OPTIONS: DropdownOption[] = [
  { key: 'all', label: 'All equipment' },
  { key: 'barbell', label: 'Barbell' },
  { key: 'dumbbell', label: 'Dumbbell' },
  { key: 'cable', label: 'Cable' },
  { key: 'machine', label: 'Machine' },
  { key: 'bodyweight', label: 'Bodyweight' },
  { key: 'other', label: 'Other' },
];

const CUSTOM_MUSCLE_OPTIONS: DropdownOption[] = MUSCLE_GROUPS.map((m) => ({
  key: m,
  label: MUSCLE_LABELS[m],
  color: MUSCLE_COLORS[m],
}));

const CUSTOM_EQUIPMENT_OPTIONS: DropdownOption[] = EQUIPMENT.map((eq) => ({
  key: eq,
  label: EQUIPMENT_LABELS[eq],
}));

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function ExerciseLibraryScreen() {
  const t = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const mode = route.params?.mode ?? 'browse';
  const pickTarget = route.params?.pickTarget ?? 'session';

  const { data: allExercises } = useLiveQuery(
    db
      .select()
      .from(exercisesTable)
      .where(isNull(exercisesTable.archivedAt))
      .orderBy(exercisesTable.name),
  );

  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState('all');
  const [equipment, setEquipment] = useState('all');

  const [selected, setSelected] = useState<Exercise | null>(null);
  const [selectedPr, setSelectedPr] = useState<ExercisePR | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);

  // Multi-select buffer used in pick mode (add several in one trip).
  const [picked, setPicked] = useState<Exercise[]>([]);
  const pickedIds = useMemo(() => new Set(picked.map((e) => e.id)), [picked]);

  const [deleting, setDeleting] = useState<Exercise | null>(null);

  // Custom exercise form; `editing` is null while creating a new one.
  const [editing, setEditing] = useState<Exercise | null>(null);
  const [formVisible, setFormVisible] = useState(false);
  const [formName, setFormName] = useState('');
  const [formMuscle, setFormMuscle] = useState<MuscleGroup>('chest');
  const [formEquipment, setFormEquipment] = useState<Equipment>('barbell');
  const [formCategory, setFormCategory] =
    useState<ExerciseCategory>('compound');
  const [formInstructions, setFormInstructions] = useState('');

  const weightUnit = useSettingsStore((s) => s.weightUnit);
  const addToSession = useWorkoutStore((s) => s.addExercise);
  const isSessionActive = useWorkoutStore(selectIsSessionActive);
  const addExercisesToRoutine = useRoutineBuilderStore((s) => s.addExercises);
  const routineDay = useRoutineBuilderStore((s) => s.currentDay);
  const { startWorkout, resumeDialog } = useStartWorkout();

  const openForm = useCallback((exercise: Exercise | null) => {
    setEditing(exercise);
    setFormName(exercise?.name ?? '');
    setFormMuscle(exercise?.muscleGroup ?? 'chest');
    setFormEquipment(exercise?.equipment ?? 'barbell');
    setFormCategory(exercise?.category ?? 'compound');
    setFormInstructions(exercise?.instructions ?? '');
    setFormVisible(true);
  }, []);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Button
          mode="text"
          icon="plus"
          compact
          textColor={t.colors.primary}
          onPress={() => openForm(null)}
        >
          Custom
        </Button>
      ),
    });
  }, [navigation, openForm, t.colors.primary]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allExercises.filter((e) => {
      if (q && !e.name.toLowerCase().includes(q)) return false;
      if (muscle !== 'all' && e.muscleGroup !== muscle) return false;
      if (equipment !== 'all' && e.equipment !== equipment) return false;
      return true;
    });
  }, [allExercises, search, muscle, equipment]);

  const togglePick = (exercise: Exercise) => {
    setPicked((prev) =>
      prev.some((e) => e.id === exercise.id)
        ? prev.filter((e) => e.id !== exercise.id)
        : [...prev, exercise],
    );
  };

  const handlePress = (exercise: Exercise) => {
    if (mode === 'pick') {
      togglePick(exercise);
      return;
    }
    setSelected(exercise);
    setSelectedPr(null);
    setSheetVisible(true);
    getPRForExercise(exercise.id)
      .then(setSelectedPr)
      .catch(() => undefined);
  };

  const confirmPick = () => {
    if (picked.length === 0) return;
    if (pickTarget === 'routine') {
      addExercisesToRoutine(
        picked.map((e) => ({
          exerciseId: e.id,
          name: e.name,
          muscleGroup: e.muscleGroup,
        })),
      );
    } else {
      for (const e of picked) {
        addToSession({
          exerciseId: e.id,
          name: e.name,
          muscleGroup: e.muscleGroup,
          targetSets: 1,
          targetReps: 0,
          restSeconds: 90,
        });
      }
    }
    navigation.goBack();
  };

  const handleAddFromSheet = async (exercise: Exercise) => {
    setSheetVisible(false);
    const input = {
      exerciseId: exercise.id,
      name: exercise.name,
      muscleGroup: exercise.muscleGroup,
      targetSets: 1,
      targetReps: 0,
      restSeconds: 90,
    };
    if (isSessionActive) {
      addToSession(input);
      navigation.navigate('ActiveWorkout');
    } else {
      await startWorkout({ exercises: [input] });
    }
  };

  const handleSaveCustom = async () => {
    const name = formName.trim();
    if (!name) return;
    const values = {
      name,
      muscleGroup: formMuscle,
      equipment: formEquipment,
      category: formCategory,
      instructions: formInstructions.trim() || null,
    };
    try {
      if (editing) await updateCustomExercise(editing.id, values);
      else await createCustomExercise(values);
    } catch (e) {
      notifyDbError(e);
      return;
    }
    setFormVisible(false);
  };

  const handleDelete = async () => {
    if (!deleting) return;
    const { id } = deleting;
    setDeleting(null);
    try {
      await archiveCustomExercise(id);
      setPicked((prev) => prev.filter((e) => e.id !== id));
    } catch (e) {
      notifyDbError(e);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: t.colors.background }]}>
      <View style={styles.header}>
        {mode === 'pick' ? (
          <View
            style={[
              styles.pickBanner,
              { backgroundColor: `${t.colors.primary}18` },
            ]}
          >
            <MaterialCommunityIcons
              name="plus-circle"
              size={16}
              color={t.colors.primary}
            />
            <Text style={{ color: t.colors.primary, fontWeight: '700', fontSize: 13 }}>
              Select exercises
              {pickTarget === 'routine' ? ` for ${routineDay}` : ''}, then add them
              all at once
            </Text>
          </View>
        ) : null}

        <Searchbar
          placeholder="Search exercises"
          value={search}
          onChangeText={setSearch}
          style={{ backgroundColor: t.colors.surfaceVariant }}
          inputStyle={{ color: t.colors.text }}
          iconColor={t.colors.textSecondary}
          placeholderTextColor={t.colors.textMuted}
        />

        <View style={styles.controlsRow}>
          <View style={styles.flexItem}>
            <Dropdown
              value={muscle}
              options={MUSCLE_FILTER_OPTIONS}
              onSelect={setMuscle}
              showDot
            />
          </View>
          <View style={styles.flexItem}>
            <Dropdown
              value={equipment}
              options={EQUIPMENT_FILTER_OPTIONS}
              onSelect={setEquipment}
            />
          </View>
        </View>
        <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>
          {filtered.length} exercise{filtered.length === 1 ? '' : 's'}
        </Text>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => {
          const isPicked = mode === 'pick' && pickedIds.has(item.id);
          return (
            <ExerciseCard
              exercise={item}
              onPress={() => handlePress(item)}
              selected={isPicked}
              trailingIcon={
                mode === 'pick'
                  ? isPicked
                    ? 'check-circle'
                    : 'plus-circle'
                  : undefined
              }
            />
          );
        }}
        contentContainerStyle={[
          styles.listContent,
          mode === 'pick' && picked.length > 0 ? styles.listContentPicking : null,
        ]}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <EmptyState
            icon="magnify"
            title="No exercises found"
            message="Try a different search or filter, or add your own."
            actionLabel="Create custom exercise"
            onAction={() => openForm(null)}
          />
        }
      />

      {mode === 'pick' && picked.length > 0 ? (
        <View
          style={[
            styles.pickBar,
            {
              backgroundColor: t.colors.surface,
              borderTopColor: t.colors.border,
            },
          ]}
        >
          <GradientButton
            label={`Add ${picked.length} ${
              picked.length === 1 ? 'exercise' : 'exercises'
            }${pickTarget === 'routine' ? ` to ${routineDay}` : ''}`}
            icon="check"
            onPress={confirmPick}
          />
        </View>
      ) : null}

      <ExerciseDetailSheet
        exercise={selected}
        pr={selectedPr}
        visible={sheetVisible}
        weightUnit={weightUnit}
        onDismiss={() => setSheetVisible(false)}
        onAddToWorkout={handleAddFromSheet}
        onEdit={(e) => {
          setSheetVisible(false);
          openForm(e);
        }}
        onDelete={(e) => {
          setSheetVisible(false);
          setDeleting(e);
        }}
      />

      <ConfirmDialog
        visible={deleting !== null}
        destructive
        icon="trash-can-outline"
        title={`Delete ${deleting?.name ?? 'exercise'}?`}
        message="It will be removed from your library and routines. Workouts you logged with it stay in your history."
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onDismiss={() => setDeleting(null)}
      />

      {/* Create / edit custom exercise */}
      <SheetModal
        visible={formVisible}
        onDismiss={() => setFormVisible(false)}
        title={editing ? 'Edit exercise' : 'Create exercise'}
        subtitle={editing ? undefined : 'Add your own movement to the library'}
      >
        <View
          style={[
            styles.previewCard,
            { backgroundColor: t.colors.surfaceVariant, borderColor: t.colors.border },
          ]}
        >
          <View
            style={[
              styles.previewIcon,
              { backgroundColor: `${MUSCLE_COLORS[formMuscle]}22` },
            ]}
          >
            <MaterialCommunityIcons
              name={MUSCLE_ICONS[formMuscle]}
              size={20}
              color={MUSCLE_COLORS[formMuscle]}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.colors.text, fontWeight: '700' }} numberOfLines={1}>
              {formName.trim() || 'New exercise'}
            </Text>
            <Text style={{ color: t.colors.textMuted, fontSize: 12 }} numberOfLines={1}>
              {MUSCLE_LABELS[formMuscle]} · {EQUIPMENT_LABELS[formEquipment]} ·{' '}
              {capitalize(formCategory)}
            </Text>
          </View>
        </View>

        <TextInput
          mode="outlined"
          label="Exercise name"
          value={formName}
          onChangeText={setFormName}
          style={{ marginTop: 16 }}
        />

        <View style={styles.formRow}>
          <View style={styles.flexItem}>
            <Text style={[styles.formLabel, { color: t.colors.textSecondary }]}>
              Muscle group
            </Text>
            <Dropdown
              value={formMuscle}
              options={CUSTOM_MUSCLE_OPTIONS}
              onSelect={(k) => setFormMuscle(k as MuscleGroup)}
              showDot
            />
          </View>
          <View style={styles.flexItem}>
            <Text style={[styles.formLabel, { color: t.colors.textSecondary }]}>
              Equipment
            </Text>
            <Dropdown
              value={formEquipment}
              options={CUSTOM_EQUIPMENT_OPTIONS}
              onSelect={(k) => setFormEquipment(k as Equipment)}
            />
          </View>
        </View>

        <Text style={[styles.formLabel, { color: t.colors.textSecondary }]}>
          Type
        </Text>
        <View style={styles.typeRow}>
          {EXERCISE_CATEGORIES.map((c) => {
            const active = formCategory === c;
            const color = CATEGORY_COLORS[c] ?? t.colors.primary;
            return (
              <Pressable
                key={c}
                onPress={() => setFormCategory(c)}
                style={[
                  styles.typePill,
                  {
                    backgroundColor: active ? color : 'transparent',
                    borderColor: color,
                  },
                ]}
              >
                <Text
                  style={{
                    color: active ? '#fff' : color,
                    fontWeight: '700',
                    fontSize: 13,
                  }}
                >
                  {capitalize(c)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <TextInput
          mode="outlined"
          label="Instructions (optional)"
          value={formInstructions}
          onChangeText={setFormInstructions}
          multiline
          numberOfLines={3}
          style={{ marginTop: 16 }}
        />

        <GradientButton
          label={editing ? 'Save changes' : 'Create exercise'}
          icon="check"
          style={{ marginTop: 22 }}
          disabled={!formName.trim()}
          onPress={handleSaveCustom}
        />
        <Button onPress={() => setFormVisible(false)} style={{ marginTop: 4 }}>
          Cancel
        </Button>
      </SheetModal>
      {resumeDialog}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  pickBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  controlsRow: { flexDirection: 'row', gap: 10 },
  flexItem: { flex: 1 },
  formRow: { flexDirection: 'row', gap: 10 },
  listContent: { padding: 16, paddingBottom: 40 },
  listContentPicking: { paddingBottom: 104 },
  pickBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 16,
    borderTopWidth: 1,
  },
  formLabel: { fontSize: 13, fontWeight: '600', marginTop: 18, marginBottom: 8 },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  previewIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeRow: { flexDirection: 'row', gap: 8 },
  typePill: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
  },
});
