import { MaterialCommunityIcons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import { useFocusEffect } from '@react-navigation/native';
import { format } from 'date-fns';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { MacroRing } from '@/components/diet/MacroRing';
import { SimpleLineChart } from '@/components/charts/SimpleLineChart';
import { SectionCard } from '@/components/analytics/SectionCard';
import { StepsCard } from '@/components/health/StepsCard';
import { Card, EmojiScale, GradientButton, StarRating } from '@/components/ui';
import { GRADIENTS } from '@/constants/colors';
import { ENERGY_EMOJIS, MOOD_EMOJIS } from '@/constants/ratings';
import {
  computeReadiness,
  getDailyLog,
  getDailyLogHistory,
  getReadinessHistory,
  getRecoverySuggestions,
  hasCheckIn,
  saveDailyLog,
  type ReadinessPoint,
} from '@/db/queries';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { DailyLog } from '@/db/schema';
import { useSettingsStore } from '@/store/settingsStore';
import { notifyDbError } from '@/utils/dbSafe';
import { parseDateKey, todayKey } from '@/utils/date';

const SORENESS_LABELS = ['None', 'Mild', 'Moderate', 'High', 'Severe'];

function readinessMeta(score: number, t: ReturnType<typeof useAppTheme>) {
  if (score < 40)
    return { color: t.colors.danger, label: 'Low — consider rest today', grad: GRADIENTS.danger };
  if (score < 70)
    return { color: t.colors.warning, label: 'Moderate', grad: GRADIENTS.warning };
  return { color: t.colors.success, label: 'High — go crush it', grad: GRADIENTS.success };
}

export default function HealthAndRecoveryScreen() {
  const t = useAppTheme();
  const stepGoal = useSettingsStore((s) => s.stepGoal);
  const [todayLog, setTodayLog] = useState<DailyLog | null>(null);
  const [editing, setEditing] = useState(false);
  const [energy, setEnergy] = useState<number | null>(null);
  const [mood, setMood] = useState<number | null>(null);
  const [soreness, setSoreness] = useState(3);
  const [sleepHours, setSleepHours] = useState('');
  const [sleepQuality, setSleepQuality] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [readinessHistory, setReadinessHistory] = useState<ReadinessPoint[]>([]);
  const [history, setHistory] = useState<DailyLog[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  const hydrate = (l: DailyLog) => {
    setEnergy(l.energyLevel);
    setMood(l.mood);
    setSoreness(l.sorenessLevel ?? 3);
    setSleepHours(l.sleepHours != null ? String(l.sleepHours) : '');
    setSleepQuality(l.sleepQuality);
    setNotes(l.notes ?? '');
  };

  const load = useCallback(() => {
    const today = todayKey();
    getDailyLog(today)
      .then((l) => {
        setTodayLog(l ?? null);
        if (l && hasCheckIn(l)) hydrate(l);
        else setEditing(true);
      })
      .catch(() => undefined);
    getReadinessHistory(7).then(setReadinessHistory).catch(() => undefined);
    getDailyLogHistory(14).then(setHistory).catch(() => undefined);
    getRecoverySuggestions().then(setSuggestions).catch(() => undefined);
  }, []);

  useFocusEffect(load);

  const handleSave = async () => {
    const hours = parseFloat(sleepHours.replace(',', '.'));
    try {
      await saveDailyLog({
        date: todayKey(),
        energyLevel: energy,
        mood,
        sorenessLevel: soreness,
        sleepHours: Number.isFinite(hours)
          ? Math.max(0, Math.min(24, hours))
          : null,
        sleepQuality,
        notes: notes.trim() || null,
      });
    } catch (e) {
      notifyDbError(e);
      return;
    }
    setEditing(false);
    load();
  };

  const saveSteps = async (date: string, steps: number) => {
    try {
      await saveDailyLog({ date, steps });
      // Only the history: reloading today would wipe a half-filled check-in.
      setHistory(await getDailyLogHistory(14));
    } catch (e) {
      notifyDbError(e);
    }
  };

  const todayScore = todayLog ? computeReadiness(todayLog) : null;
  const meta = todayScore != null ? readinessMeta(todayScore, t) : null;
  const heroGrad = t.scheme === 'light' ? GRADIENTS.heroLight : GRADIENTS.heroDark;

  // Days without a full check-in have no score; plotting them as 0 would lie.
  const sparkData = readinessHistory.flatMap((p) =>
    p.score == null
      ? []
      : [{ label: format(parseDateKey(p.date), 'EEEEE'), value: p.score }],
  );

  return (
    <ScrollView
      style={{ backgroundColor: t.colors.background }}
      contentContainerStyle={styles.content}
    >
      {/* Readiness hero */}
      <Card gradient={heroGrad} style={styles.center}>
        <Text style={[styles.heroLabel, { color: t.colors.textMuted }]}>
          READINESS
        </Text>
        {todayScore != null && meta ? (
          <>
            <MacroRing
              consumed={todayScore}
              goal={100}
              color={meta.color}
              gradientColors={meta.grad}
              size={156}
            >
              <Text style={{ color: t.colors.text, fontSize: 38, fontWeight: '900' }}>
                {todayScore}
              </Text>
              <Text style={{ color: t.colors.textMuted, fontSize: 12 }}>/ 100</Text>
            </MacroRing>
            <Text style={{ color: meta.color, fontWeight: '800', marginTop: 10 }}>
              {meta.label}
            </Text>
            {sparkData.length > 1 ? (
              <View style={{ width: '100%', marginTop: 14 }}>
                <SimpleLineChart data={sparkData} height={100} />
              </View>
            ) : null}
          </>
        ) : (
          <Text style={{ color: t.colors.textMuted, marginTop: 8, textAlign: 'center' }}>
            Rate energy, soreness and sleep quality below to see today's
            readiness.
          </Text>
        )}
      </Card>

      {/* Check-in */}
      <SectionCard
        title="Daily check-in"
        icon="heart-pulse"
        right={
          editing ? undefined : (
            <Button compact onPress={() => setEditing(true)}>
              Edit
            </Button>
          )
        }
      >
        {editing ? (
          <>
            <Text style={[styles.label, { color: t.colors.textSecondary, marginTop: 0 }]}>
              Energy
            </Text>
            <EmojiScale emojis={ENERGY_EMOJIS} value={energy} onChange={setEnergy} />
            <Text style={[styles.label, { color: t.colors.textSecondary }]}>Mood</Text>
            <EmojiScale emojis={MOOD_EMOJIS} value={mood} onChange={setMood} />
            <Text style={[styles.label, { color: t.colors.textSecondary }]}>
              Soreness: {SORENESS_LABELS[soreness - 1]}
            </Text>
            <Slider
              minimumValue={1}
              maximumValue={5}
              step={1}
              value={soreness}
              onValueChange={setSoreness}
              minimumTrackTintColor={t.colors.primary}
              maximumTrackTintColor={t.colors.border}
              thumbTintColor={t.colors.primary}
            />
            <View style={styles.sleepRow}>
              {/* Fixed, so five stars always fit beside it. */}
              <View style={{ width: 100 }}>
                <Text style={[styles.label, { color: t.colors.textSecondary }]}>
                  Sleep (hours)
                </Text>
                <TextInput
                  value={sleepHours}
                  onChangeText={setSleepHours}
                  keyboardType="decimal-pad"
                  placeholder="7.5"
                  placeholderTextColor={t.colors.textMuted}
                  style={[
                    styles.input,
                    {
                      color: t.colors.text,
                      backgroundColor: t.colors.surfaceVariant,
                      borderColor: t.colors.border,
                    },
                  ]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: t.colors.textSecondary }]}>
                  Sleep quality
                </Text>
                <StarRating value={sleepQuality} onChange={setSleepQuality} />
              </View>
            </View>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Notes (optional)"
              placeholderTextColor={t.colors.textMuted}
              style={[
                styles.input,
                {
                  color: t.colors.text,
                  backgroundColor: t.colors.surfaceVariant,
                  borderColor: t.colors.border,
                  marginTop: 12,
                },
              ]}
              multiline
            />
            <GradientButton
              label="Save check-in"
              icon="check"
              style={{ marginTop: 18 }}
              onPress={handleSave}
            />
          </>
        ) : (
          <>
            <Text style={{ color: t.colors.textSecondary }}>
              Energy {ENERGY_EMOJIS[(todayLog?.energyLevel ?? 0) - 1] ?? '–'} · Mood{' '}
              {MOOD_EMOJIS[(todayLog?.mood ?? 0) - 1] ?? '–'} · Soreness{' '}
              {SORENESS_LABELS[(todayLog?.sorenessLevel ?? 0) - 1] ?? '–'}
            </Text>
            {todayLog?.sleepHours != null ? (
              <Text style={{ color: t.colors.textSecondary, marginTop: 4 }}>
                Sleep {todayLog.sleepHours}h · quality {todayLog.sleepQuality ?? '–'}/5
              </Text>
            ) : null}
          </>
        )}
      </SectionCard>

      <StepsCard logs={history} goal={stepGoal} onSave={saveSteps} />

      {/* Suggestions */}
      {suggestions.length > 0 ? (
        <SectionCard title="Recovery suggestions" icon="lightbulb-on-outline" iconColor={t.colors.warning}>
          <View style={{ gap: 8 }}>
            {suggestions.map((s, i) => (
              <View
                key={i}
                style={[styles.suggestion, { backgroundColor: `${t.colors.warning}14` }]}
              >
                <MaterialCommunityIcons
                  name="lightbulb-on-outline"
                  size={16}
                  color={t.colors.warning}
                />
                <Text style={{ color: t.colors.textSecondary, flex: 1, fontSize: 13 }}>
                  {s}
                </Text>
              </View>
            ))}
          </View>
        </SectionCard>
      ) : null}

      {/* History */}
      {history.length > 0 ? (
        <SectionCard title="Last 14 days" icon="history">
          <View style={[styles.histHead, { borderBottomColor: t.colors.border }]}>
            {['Date', 'E', 'M', 'S', 'Sleep', 'Steps', 'Score'].map((h) => (
              <Text key={h} style={[styles.histCell, { color: t.colors.textMuted }]}>
                {h}
              </Text>
            ))}
          </View>
          {history.map((l) => {
            const sc = computeReadiness(l);
            const scColor =
              sc == null
                ? t.colors.textMuted
                : sc < 40
                  ? t.colors.danger
                  : sc < 70
                    ? t.colors.warning
                    : t.colors.success;
            return (
              <View key={l.id} style={styles.histRow}>
                <Text style={[styles.histCell, { color: t.colors.textSecondary }]}>
                  {format(parseDateKey(l.date), 'd/M')}
                </Text>
                <Text style={[styles.histCell, { color: t.colors.text }]}>
                  {l.energyLevel ?? '–'}
                </Text>
                <Text style={[styles.histCell, { color: t.colors.text }]}>
                  {l.mood ?? '–'}
                </Text>
                <Text style={[styles.histCell, { color: t.colors.text }]}>
                  {l.sorenessLevel ?? '–'}
                </Text>
                <Text style={[styles.histCell, { color: t.colors.text }]}>
                  {l.sleepHours != null ? `${l.sleepHours}h` : '–'}
                </Text>
                <Text style={[styles.histCell, { color: t.colors.text }]}>
                  {l.steps > 0 ? l.steps.toLocaleString() : '–'}
                </Text>
                <Text style={[styles.histCell, { color: scColor, fontWeight: '800' }]}>
                  {sc ?? '–'}
                </Text>
              </View>
            );
          })}
        </SectionCard>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  center: { alignItems: 'center' },
  heroLabel: { fontSize: 12, fontWeight: '800', letterSpacing: 1, marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', marginTop: 14, marginBottom: 8 },
  sleepRow: { flexDirection: 'row', gap: 16, marginTop: 4 },
  input: { borderWidth: 1, borderRadius: 10, padding: 10, fontSize: 15 },
  suggestion: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
  },
  histHead: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 6,
    marginBottom: 4,
  },
  histRow: { flexDirection: 'row', paddingVertical: 5 },
  histCell: { flex: 1, fontSize: 12, textAlign: 'center' },
});
