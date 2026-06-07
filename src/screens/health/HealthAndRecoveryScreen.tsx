import { MaterialCommunityIcons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import { useFocusEffect } from '@react-navigation/native';
import { format } from 'date-fns';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { MacroRing } from '@/components/diet/MacroRing';
import { SimpleLineChart } from '@/components/charts/SimpleLineChart';
import { Card, EmojiScale, StarRating } from '@/components/ui';
import {
  computeReadiness,
  getDailyLog,
  getDailyLogHistory,
  getReadinessHistory,
  getRecoverySuggestions,
  saveDailyLog,
  type ReadinessPoint,
} from '@/db/queries';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { DailyLog } from '@/db/schema';
import { parseDateKey, todayKey } from '@/utils/date';

const ENERGY = ['😴', '😕', '😐', '🙂', '⚡'];
const MOOD = ['😞', '😕', '😐', '😊', '🤩'];
const SORENESS_LABELS = ['None', 'Mild', 'Moderate', 'High', 'Severe'];

function readinessMeta(score: number, t: ReturnType<typeof useAppTheme>) {
  if (score < 40)
    return { color: t.colors.danger, label: 'Low — consider rest today' };
  if (score < 70) return { color: t.colors.warning, label: 'Moderate' };
  return { color: t.colors.success, label: 'High — go crush it' };
}

export default function HealthAndRecoveryScreen() {
  const t = useAppTheme();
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
        if (l) hydrate(l);
        else setEditing(true);
      })
      .catch(() => undefined);
    getReadinessHistory(7).then(setReadinessHistory).catch(() => undefined);
    getDailyLogHistory(14).then(setHistory).catch(() => undefined);
    getRecoverySuggestions().then(setSuggestions).catch(() => undefined);
  }, []);

  useFocusEffect(load);

  const handleSave = async () => {
    await saveDailyLog({
      date: todayKey(),
      energyLevel: energy,
      mood,
      sorenessLevel: soreness,
      sleepHours: sleepHours ? parseFloat(sleepHours.replace(',', '.')) : null,
      sleepQuality,
      notes: notes.trim() || null,
    });
    setEditing(false);
    load();
  };

  const todayScore = todayLog ? computeReadiness(todayLog) : null;
  const meta = todayScore != null ? readinessMeta(todayScore, t) : null;

  const sparkData = readinessHistory.map((p) => ({
    label: format(parseDateKey(p.date), 'EEEEE'),
    value: p.score ?? 0,
  }));

  return (
    <ScrollView
      style={{ backgroundColor: t.colors.background }}
      contentContainerStyle={styles.content}
    >
      {/* Check-in */}
      <Card style={styles.card}>
        {editing ? (
          <>
            <Text style={[styles.cardTitle, { color: t.colors.text }]}>
              How are you feeling today?
            </Text>
            <Text style={[styles.label, { color: t.colors.textSecondary }]}>
              Energy
            </Text>
            <EmojiScale emojis={ENERGY} value={energy} onChange={setEnergy} />
            <Text style={[styles.label, { color: t.colors.textSecondary }]}>
              Mood
            </Text>
            <EmojiScale emojis={MOOD} value={mood} onChange={setMood} />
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
              <View style={{ flex: 1 }}>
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
            <Button mode="contained" style={{ marginTop: 16 }} onPress={handleSave}>
              Save check-in
            </Button>
          </>
        ) : (
          <>
            <View style={styles.summaryHeader}>
              <Text style={[styles.cardTitle, { color: t.colors.text }]}>
                Today's check-in
              </Text>
              <Button compact onPress={() => setEditing(true)}>
                Edit
              </Button>
            </View>
            <Text style={{ color: t.colors.textSecondary }}>
              Energy {ENERGY[(todayLog?.energyLevel ?? 1) - 1]} · Mood{' '}
              {MOOD[(todayLog?.mood ?? 1) - 1]} · Soreness{' '}
              {SORENESS_LABELS[(todayLog?.sorenessLevel ?? 1) - 1]}
            </Text>
            {todayLog?.sleepHours != null ? (
              <Text style={{ color: t.colors.textSecondary, marginTop: 4 }}>
                Sleep {todayLog.sleepHours}h · quality {todayLog.sleepQuality ?? '–'}/5
              </Text>
            ) : null}
          </>
        )}
      </Card>

      {/* Readiness */}
      <Card style={[styles.card, styles.center]}>
        <Text style={[styles.cardTitle, { color: t.colors.text }]}>
          Readiness
        </Text>
        {todayScore != null && meta ? (
          <>
            <MacroRing consumed={todayScore} goal={100} color={meta.color} size={160}>
              <Text style={{ color: t.colors.text, fontSize: 36, fontWeight: '900' }}>
                {todayScore}
              </Text>
            </MacroRing>
            <Text style={{ color: meta.color, fontWeight: '700', marginTop: 8 }}>
              {meta.label}
            </Text>
            {sparkData.length > 1 ? (
              <View style={{ width: '100%', marginTop: 12 }}>
                <SimpleLineChart data={sparkData} height={110} />
              </View>
            ) : null}
          </>
        ) : (
          <Text style={{ color: t.colors.textMuted }}>
            Complete your check-in to see today's readiness.
          </Text>
        )}
      </Card>

      {/* Suggestions */}
      {suggestions.length > 0 ? (
        <Card style={styles.card}>
          <Text style={[styles.cardTitle, { color: t.colors.text }]}>
            Recovery suggestions
          </Text>
          {suggestions.map((s, i) => (
            <View key={i} style={styles.suggestionRow}>
              <MaterialCommunityIcons
                name="lightbulb-on-outline"
                size={18}
                color={t.colors.warning}
              />
              <Text style={{ color: t.colors.textSecondary, flex: 1 }}>{s}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      {/* History */}
      {history.length > 0 ? (
        <Card style={styles.card}>
          <Text style={[styles.cardTitle, { color: t.colors.text }]}>
            Last 14 days
          </Text>
          <View style={styles.histHead}>
            {['Date', 'E', 'M', 'S', 'Sleep', 'Score'].map((h) => (
              <Text
                key={h}
                style={[styles.histCell, { color: t.colors.textMuted }]}
              >
                {h}
              </Text>
            ))}
          </View>
          {history.map((l) => (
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
              <Text style={[styles.histCell, { color: t.colors.primary, fontWeight: '700' }]}>
                {computeReadiness(l) ?? '–'}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  card: { marginTop: 16 },
  center: { alignItems: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '800', marginBottom: 10 },
  label: { fontSize: 13, fontWeight: '600', marginTop: 14, marginBottom: 8 },
  sleepRow: { flexDirection: 'row', gap: 16, marginTop: 4 },
  input: { borderWidth: 1, borderRadius: 10, padding: 10, fontSize: 15 },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 8 },
  connectRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  suggestionRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', paddingVertical: 5 },
  histHead: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 6, marginBottom: 4 },
  histRow: { flexDirection: 'row', paddingVertical: 5 },
  histCell: { flex: 1, fontSize: 12, textAlign: 'center' },
});
