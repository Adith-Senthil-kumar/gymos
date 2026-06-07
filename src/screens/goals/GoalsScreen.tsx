import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { format } from 'date-fns';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Button, IconButton, Modal, Portal, Text } from 'react-native-paper';
import { Card, EmptyState } from '@/components/ui';
import {
  completeGoal,
  deleteGoal,
  getActiveGoals,
  getCompletedGoals,
  getLatestMeasurement,
  getWeeklySummary,
  saveGoal,
  updateGoalProgress,
  type WeeklySummary,
} from '@/db/queries';
import { GOAL_TYPES, type Goal, type GoalType } from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { IconName } from '@/types/icons';
import { useSettingsStore } from '@/store/settingsStore';
import { parseDateKey, toDateKey } from '@/utils/date';
import { formatWeight, toDisplayWeight } from '@/utils/format';

const GOAL_META: Record<
  GoalType,
  { icon: IconName; label: string; defaultTitle: string }
> = {
  weight: { icon: 'scale-bathroom', label: 'Body Weight', defaultTitle: 'Reach target weight' },
  strength: { icon: 'arm-flex', label: 'Strength', defaultTitle: 'Target 1RM' },
  body_fat: { icon: 'percent', label: 'Body Fat', defaultTitle: 'Target body fat' },
  habit: { icon: 'calendar-check', label: 'Habit', defaultTitle: 'Workouts / week' },
};

const DEADLINE_OPTIONS = [
  { label: '1 month', months: 1 },
  { label: '3 months', months: 3 },
  { label: '6 months', months: 6 },
  { label: '1 year', months: 12 },
];

export default function GoalsScreen() {
  const t = useAppTheme();
  const weightUnit = useSettingsStore((s) => s.weightUnit);

  const [active, setActive] = useState<Goal[]>([]);
  const [completed, setCompleted] = useState<Goal[]>([]);
  const [summary, setSummary] = useState<WeeklySummary | null>(null);
  const [showCompleted, setShowCompleted] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [type, setType] = useState<GoalType>('weight');
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const [deadline, setDeadline] = useState<Date | null>(null);

  const [detail, setDetail] = useState<Goal | null>(null);
  const [progressStr, setProgressStr] = useState('');

  const unitFor = (gt: GoalType): string =>
    gt === 'weight' || gt === 'strength' ? weightUnit : gt === 'body_fat' ? '%' : 'days/wk';

  const load = useCallback(() => {
    getActiveGoals().then(setActive).catch(() => undefined);
    getCompletedGoals().then(setCompleted).catch(() => undefined);
    getWeeklySummary().then(setSummary).catch(() => undefined);
  }, []);

  useFocusEffect(load);

  const handleCreate = async () => {
    const targetValue = parseFloat(target.replace(',', '.')) || 0;
    if (targetValue <= 0) return;
    let currentValue = 0;
    if (type === 'weight' || type === 'body_fat') {
      const m = await getLatestMeasurement();
      if (type === 'weight' && m?.weightKg != null) {
        currentValue = Math.round(toDisplayWeight(m.weightKg, weightUnit) * 10) / 10;
      } else if (type === 'body_fat' && m?.bodyFatPct != null) {
        currentValue = m.bodyFatPct;
      }
    }
    await saveGoal({
      type,
      title: title.trim() || GOAL_META[type].defaultTitle,
      targetValue,
      currentValue,
      unit: unitFor(type),
      deadline: deadline ? toDateKey(deadline) : null,
      isActive: true,
    });
    setCreateOpen(false);
    setTitle('');
    setTarget('');
    setDeadline(null);
    setType('weight');
    load();
  };

  const goalView = (g: Goal) => {
    const now = new Date();
    const pct =
      g.targetValue > 0
        ? Math.max(0, Math.min(1, g.currentValue / g.targetValue))
        : 0;
    let daysLeft: number | null = null;
    let color = t.colors.success;
    if (g.deadline) {
      const dl = parseDateKey(g.deadline);
      daysLeft = Math.ceil((dl.getTime() - now.getTime()) / 86400000);
      if (daysLeft < 0) {
        color = t.colors.danger;
      } else {
        const total = dl.getTime() - g.createdAt.getTime();
        const frac = total > 0 ? (now.getTime() - g.createdAt.getTime()) / total : 0;
        color = pct >= frac ? t.colors.success : t.colors.warning;
      }
    }
    return { pct, daysLeft, color };
  };

  return (
    <View style={[styles.flex, { backgroundColor: t.colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Weekly summary */}
        {summary ? (
          <Card style={[styles.card, { backgroundColor: t.colors.primary }]}>
            <Text style={{ color: t.colors.onPrimary, fontWeight: '800', fontSize: 15 }}>
              This week
            </Text>
            <Text style={{ color: t.colors.onPrimary, marginTop: 6 }}>
              {summary.workoutDays} workout day{summary.workoutDays === 1 ? '' : 's'}
              {summary.avgCalories > 0
                ? ` · ${summary.avgCalories} kcal/day avg`
                : ''}
              {summary.weightChangeKg != null
                ? ` · ${summary.weightChangeKg >= 0 ? '+' : ''}${formatWeight(summary.weightChangeKg, weightUnit)}`
                : ''}
            </Text>
          </Card>
        ) : null}

        {active.length === 0 ? (
          <EmptyState
            icon="target"
            title="No active goals"
            message="Set a goal to stay focused and track your progress."
            actionLabel="Create Goal"
            onAction={() => setCreateOpen(true)}
          />
        ) : (
          active.map((g) => {
            const v = goalView(g);
            return (
              <Pressable
                key={g.id}
                onPress={() => {
                  setDetail(g);
                  setProgressStr(String(g.currentValue));
                }}
              >
                <Card style={styles.card}>
                  <View style={styles.goalHeader}>
                    <MaterialCommunityIcons
                      name={GOAL_META[g.type].icon}
                      size={22}
                      color={t.colors.primary}
                    />
                    <Text style={{ color: t.colors.text, fontWeight: '700', flex: 1 }}>
                      {g.title ?? GOAL_META[g.type].label}
                    </Text>
                    {v.daysLeft != null ? (
                      <Text style={{ color: v.color, fontSize: 12 }}>
                        {v.daysLeft >= 0 ? `${v.daysLeft}d left` : 'overdue'}
                      </Text>
                    ) : null}
                  </View>
                  <View style={[styles.track, { backgroundColor: t.colors.surfaceVariant }]}>
                    <View
                      style={{
                        width: `${v.pct * 100}%`,
                        height: '100%',
                        borderRadius: 4,
                        backgroundColor: v.color,
                      }}
                    />
                  </View>
                  <Text style={{ color: t.colors.textSecondary, fontSize: 13, marginTop: 6 }}>
                    {g.currentValue} / {g.targetValue} {g.unit ?? ''}
                  </Text>
                </Card>
              </Pressable>
            );
          })
        )}

        {/* Completed */}
        {completed.length > 0 ? (
          <View style={{ marginTop: 16 }}>
            <Pressable
              style={styles.completedHeader}
              onPress={() => setShowCompleted((s) => !s)}
            >
              <Text style={{ color: t.colors.text, fontWeight: '700' }}>
                Completed ({completed.length})
              </Text>
              <MaterialCommunityIcons
                name={showCompleted ? 'chevron-up' : 'chevron-down'}
                size={22}
                color={t.colors.textMuted}
              />
            </Pressable>
            {showCompleted
              ? completed.map((g) => (
                  <Card key={g.id} style={styles.completedCard}>
                    <MaterialCommunityIcons
                      name="trophy"
                      size={20}
                      color={t.colors.warning}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: t.colors.text }}>
                        {g.title ?? GOAL_META[g.type].label}
                      </Text>
                      <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>
                        {g.completedAt
                          ? format(g.completedAt, 'd MMM yyyy')
                          : ''}
                      </Text>
                    </View>
                  </Card>
                ))
              : null}
          </View>
        ) : null}
      </ScrollView>

      <Button
        mode="contained"
        icon="plus"
        style={styles.createBtn}
        onPress={() => setCreateOpen(true)}
      >
        New Goal
      </Button>

      {/* Create modal */}
      <Portal>
        <Modal
          visible={createOpen}
          onDismiss={() => setCreateOpen(false)}
          contentContainerStyle={[
            styles.modal,
            { backgroundColor: t.colors.surface, borderRadius: t.radius.lg },
          ]}
        >
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text variant="titleLarge" style={{ color: t.colors.text, fontWeight: '800' }}>
              New Goal
            </Text>
            <Text style={[styles.label, { color: t.colors.textSecondary }]}>Type</Text>
            <View style={styles.chips}>
              {GOAL_TYPES.map((gt) => (
                <Pressable
                  key={gt}
                  onPress={() => setType(gt)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: type === gt ? t.colors.primary : t.colors.surfaceVariant,
                      borderColor: type === gt ? t.colors.primary : t.colors.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: type === gt ? t.colors.onPrimary : t.colors.textSecondary,
                      fontWeight: '600',
                      fontSize: 13,
                    }}
                  >
                    {GOAL_META[gt].label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder={GOAL_META[type].defaultTitle}
              placeholderTextColor={t.colors.textMuted}
              style={[styles.input, inputColors(t)]}
            />
            <View style={styles.targetRow}>
              <TextInput
                value={target}
                onChangeText={setTarget}
                keyboardType="decimal-pad"
                placeholder="Target"
                placeholderTextColor={t.colors.textMuted}
                style={[styles.input, inputColors(t), { flex: 1 }]}
              />
              <Text style={{ color: t.colors.textSecondary }}>{unitFor(type)}</Text>
            </View>
            <Text style={[styles.label, { color: t.colors.textSecondary }]}>
              Deadline {deadline ? `· ${format(deadline, 'd MMM yyyy')}` : ''}
            </Text>
            <View style={styles.chips}>
              {DEADLINE_OPTIONS.map((opt) => {
                const d = new Date();
                d.setMonth(d.getMonth() + opt.months);
                const selected =
                  deadline != null && toDateKey(deadline) === toDateKey(d);
                return (
                  <Pressable
                    key={opt.label}
                    onPress={() => setDeadline(d)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? t.colors.primary : t.colors.surfaceVariant,
                        borderColor: selected ? t.colors.primary : t.colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: selected ? t.colors.onPrimary : t.colors.textSecondary,
                        fontSize: 13,
                      }}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.modalActions}>
              <Button onPress={() => setCreateOpen(false)}>Cancel</Button>
              <Button mode="contained" onPress={handleCreate}>
                Set Goal
              </Button>
            </View>
          </ScrollView>
        </Modal>
      </Portal>

      {/* Detail modal */}
      <Portal>
        <Modal
          visible={detail !== null}
          onDismiss={() => setDetail(null)}
          contentContainerStyle={[
            styles.modal,
            { backgroundColor: t.colors.surface, borderRadius: t.radius.lg },
          ]}
        >
          {detail ? (
            <>
              <Text variant="titleLarge" style={{ color: t.colors.text, fontWeight: '800' }}>
                {detail.title ?? GOAL_META[detail.type].label}
              </Text>
              <Text style={{ color: t.colors.textSecondary, marginTop: 4 }}>
                Target: {detail.targetValue} {detail.unit ?? ''}
              </Text>
              <Text style={[styles.label, { color: t.colors.textSecondary }]}>
                Update progress ({detail.unit ?? ''})
              </Text>
              <TextInput
                value={progressStr}
                onChangeText={setProgressStr}
                keyboardType="decimal-pad"
                style={[styles.input, inputColors(t)]}
              />
              <Button
                mode="contained"
                style={{ marginTop: 12 }}
                onPress={async () => {
                  await updateGoalProgress(
                    detail.id,
                    parseFloat(progressStr.replace(',', '.')) || 0,
                  );
                  setDetail(null);
                  load();
                }}
              >
                Save Progress
              </Button>
              <Button
                style={{ marginTop: 4 }}
                onPress={async () => {
                  Haptics.notificationAsync(
                    Haptics.NotificationFeedbackType.Success,
                  ).catch(() => undefined);
                  await completeGoal(detail.id);
                  setDetail(null);
                  load();
                }}
              >
                Mark Complete
              </Button>
              <Button
                textColor={t.colors.danger}
                onPress={async () => {
                  await deleteGoal(detail.id);
                  setDetail(null);
                  load();
                }}
              >
                Delete Goal
              </Button>
            </>
          ) : null}
        </Modal>
      </Portal>
    </View>
  );
}

function inputColors(t: ReturnType<typeof useAppTheme>) {
  return {
    color: t.colors.text,
    backgroundColor: t.colors.surfaceVariant,
    borderColor: t.colors.border,
  };
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 90 },
  card: { marginBottom: 12 },
  goalHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  completedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  completedCard: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  createBtn: { position: 'absolute', left: 16, right: 16, bottom: 16 },
  modal: { margin: 20, padding: 20, maxHeight: '85%' },
  label: { fontSize: 13, fontWeight: '600', marginTop: 16, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  input: { borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 15, marginTop: 12 },
  targetRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 20 },
});
