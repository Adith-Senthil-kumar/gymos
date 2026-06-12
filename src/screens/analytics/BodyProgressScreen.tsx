import { format } from 'date-fns';
import { desc } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { useMemo, useState } from 'react';
import {
  Image,
  Modal as RNModal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import {
  Button,
  FAB,
  IconButton,
  Modal,
  Portal,
  Text,
} from 'react-native-paper';
import { PhotoComparison } from '@/components/analytics/PhotoComparison';
import { SectionCard } from '@/components/analytics/SectionCard';
import { SimpleLineChart } from '@/components/charts/SimpleLineChart';
import { ConfirmDialog, EmptyState, Segmented } from '@/components/ui';
import { db } from '@/db/client';
import {
  addMeasurement,
  addProgressPhoto,
  deleteMeasurement,
  deleteProgressPhoto,
} from '@/db/queries';
import { safeWrite } from '@/utils/dbSafe';
import {
  bodyMeasurements,
  progressPhotos,
  type PhotoPose,
  type ProgressPhoto,
} from '@/db/schema';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useSettingsStore } from '@/store/settingsStore';
import { parseDateKey, toDateKey, todayKey } from '@/utils/date';
import { formatWeight, toDisplayWeight, toKg } from '@/utils/format';

const POSE_LABELS: Record<PhotoPose, string> = {
  front: 'Front',
  back: 'Back',
  side_left: 'Left',
  side_right: 'Right',
};

const LENGTH_FIELDS: { key: keyof FormState; label: string }[] = [
  { key: 'chestCm', label: 'Chest' },
  { key: 'waistCm', label: 'Waist' },
  { key: 'hipsCm', label: 'Hips' },
  { key: 'leftArmCm', label: 'L Arm' },
  { key: 'rightArmCm', label: 'R Arm' },
  { key: 'leftThighCm', label: 'L Thigh' },
  { key: 'rightThighCm', label: 'R Thigh' },
];

interface FormState {
  weight: string;
  bodyFat: string;
  chestCm: string;
  waistCm: string;
  hipsCm: string;
  leftArmCm: string;
  rightArmCm: string;
  leftThighCm: string;
  rightThighCm: string;
}

const EMPTY_FORM: FormState = {
  weight: '',
  bodyFat: '',
  chestCm: '',
  waistCm: '',
  hipsCm: '',
  leftArmCm: '',
  rightArmCm: '',
  leftThighCm: '',
  rightThighCm: '',
};

export default function BodyProgressScreen() {
  const t = useAppTheme();
  const weightUnit = useSettingsStore((s) => s.weightUnit);
  const measureUnit = useSettingsStore((s) => s.measureUnit);

  const { data: measurements } = useLiveQuery(
    db.select().from(bodyMeasurements).orderBy(desc(bodyMeasurements.date)),
  );
  const { data: photos } = useLiveQuery(
    db.select().from(progressPhotos).orderBy(desc(progressPhotos.date)),
  );

  const [period, setPeriod] = useState<'30D' | '90D' | 'All'>('90D');
  const [logOpen, setLogOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [poseOpen, setPoseOpen] = useState(false);
  const [viewer, setViewer] = useState<ProgressPhoto | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [compare, setCompare] = useState<{
    a: ProgressPhoto;
    b: ProgressPhoto;
  } | null>(null);
  const [pendingMeasure, setPendingMeasure] = useState<number | null>(null);
  const [pendingPhoto, setPendingPhoto] = useState<ProgressPhoto | null>(null);

  const sinceKey = useMemo(() => {
    if (period === 'All') return '';
    const d = new Date();
    d.setDate(d.getDate() - (period === '30D' ? 30 : 90));
    return toDateKey(d);
  }, [period]);

  const weightData = useMemo(
    () =>
      measurements
        .filter((m) => m.weightKg != null && m.date >= sinceKey)
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((m) => ({
          label: format(parseDateKey(m.date), 'd/M'),
          value: Math.round(toDisplayWeight(m.weightKg ?? 0, weightUnit) * 10) / 10,
        })),
    [measurements, sinceKey, weightUnit],
  );

  const bfData = useMemo(
    () =>
      measurements
        .filter((m) => m.bodyFatPct != null && m.date >= sinceKey)
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((m) => ({
          label: format(parseDateKey(m.date), 'd/M'),
          value: m.bodyFatPct ?? 0,
        })),
    [measurements, sinceKey],
  );

  const latest = measurements[0];
  const photosByMonth = useMemo(() => {
    const map = new Map<string, ProgressPhoto[]>();
    for (const p of photos) {
      const key = format(parseDateKey(p.date), 'MMMM yyyy');
      const arr = map.get(key) ?? [];
      arr.push(p);
      map.set(key, arr);
    }
    return [...map.entries()];
  }, [photos]);

  const measurementByDate = useMemo(
    () => new Map(measurements.map((m) => [m.date, m])),
    [measurements],
  );

  const num = (s: string): number | null => {
    const n = parseFloat(s.replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  };
  const toCm = (s: string): number | null => {
    const n = num(s);
    if (n == null) return null;
    return measureUnit === 'inches' ? n * 2.54 : n;
  };

  const handleSaveMeasurement = async () => {
    const weight = num(form.weight);
    await addMeasurement({
      date: todayKey(),
      weightKg: weight != null ? toKg(weight, weightUnit) : null,
      bodyFatPct: num(form.bodyFat),
      chestCm: toCm(form.chestCm),
      waistCm: toCm(form.waistCm),
      hipsCm: toCm(form.hipsCm),
      leftArmCm: toCm(form.leftArmCm),
      rightArmCm: toCm(form.rightArmCm),
      leftThighCm: toCm(form.leftThighCm),
      rightThighCm: toCm(form.rightThighCm),
      notes: null,
    });
    setForm(EMPTY_FORM);
    setLogOpen(false);
  };

  const addPhoto = async (pose: PhotoPose) => {
    setPoseOpen(false);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });
    const asset = res.assets?.[0];
    if (res.canceled || !asset) return;
    const dir = `${FileSystem.documentDirectory}progress/`;
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(
      () => undefined,
    );
    const dest = `${dir}photo_${Date.now()}.jpg`;
    await FileSystem.copyAsync({ from: asset.uri, to: dest });
    await addProgressPhoto({ date: todayKey(), fileUri: dest, pose, notes: null });
  };

  const togglePhotoSelect = (p: ProgressPhoto) => {
    setSelected((prev) => {
      const next = prev.includes(p.id)
        ? prev.filter((x) => x !== p.id)
        : [...prev, p.id];
      if (next.length === 2) {
        const a = photos.find((x) => x.id === next[0]);
        const b = photos.find((x) => x.id === next[1]);
        if (a && b) setCompare({ a, b });
        return [];
      }
      return next;
    });
  };

  return (
    <View style={[styles.flex, { backgroundColor: t.colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Segmented
          value={period}
          onChange={setPeriod}
          options={[
            { value: '30D', label: '30D' },
            { value: '90D', label: '90D' },
            { value: 'All', label: 'All' },
          ]}
        />

        <SectionCard title={`Body weight (${weightUnit})`} icon="scale-bathroom">
          <SimpleLineChart data={weightData} height={200} />
        </SectionCard>

        <SectionCard title="Body fat %" icon="water-percent">
          {bfData.length > 0 ? (
            <SimpleLineChart data={bfData} color={t.colors.warning} height={180} />
          ) : (
            <Text style={{ color: t.colors.textMuted }}>
              Start logging body fat to see the trend.
            </Text>
          )}
        </SectionCard>

        <SectionCard
          title="Measurements"
          icon="tape-measure"
          right={
            <Button compact icon="plus" onPress={() => setLogOpen(true)}>
              Log
            </Button>
          }
        >
          {latest ? (
            <View style={styles.measureGrid}>
              {LENGTH_FIELDS.map((f) => {
                const val = latest[f.key as keyof typeof latest] as
                  | number
                  | null;
                return (
                  <View
                    key={f.key}
                    style={[styles.measureTile, { backgroundColor: t.colors.surfaceVariant }]}
                  >
                    <Text style={{ color: t.colors.text, fontWeight: '800', fontSize: 16 }}>
                      {val != null
                        ? `${measureUnit === 'inches' ? Math.round((val / 2.54) * 10) / 10 : Math.round(val * 10) / 10}`
                        : '—'}
                    </Text>
                    <Text style={{ color: t.colors.textMuted, fontSize: 11, marginTop: 2 }}>
                      {f.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : (
            <Text style={{ color: t.colors.textMuted }}>
              No measurements logged yet.
            </Text>
          )}
        </SectionCard>

        {measurements.length > 0 ? (
          <SectionCard title="History" icon="history">
            {measurements.slice(0, 5).map((m, i) => {
              const older = measurements[i + 1];
              const delta =
                older && m.weightKg != null && older.weightKg != null
                  ? m.weightKg - older.weightKg
                  : null;
              return (
                <View key={m.id} style={styles.historyRow}>
                  <Text style={{ color: t.colors.textSecondary, width: 90 }}>
                    {format(parseDateKey(m.date), 'd MMM yy')}
                  </Text>
                  <Text style={{ color: t.colors.text, fontWeight: '600', flex: 1 }}>
                    {m.weightKg != null
                      ? formatWeight(m.weightKg, weightUnit)
                      : '—'}
                  </Text>
                  {delta != null && Math.abs(delta) > 0.01 ? (
                    <Text
                      style={{
                        color: delta > 0 ? t.colors.danger : t.colors.success,
                        fontSize: 12,
                      }}
                    >
                      {delta > 0 ? '↑' : '↓'}
                      {formatWeight(Math.abs(delta), weightUnit)}
                    </Text>
                  ) : null}
                  <IconButton
                    icon="trash-can-outline"
                    size={16}
                    iconColor={t.colors.textMuted}
                    onPress={() => setPendingMeasure(m.id)}
                  />
                </View>
              );
            })}
          </SectionCard>
        ) : null}

        {/* Photos */}
        <Text style={[styles.section, { color: t.colors.text, marginTop: 22 }]}>
          Progress Photos
        </Text>
        {selected.length === 1 ? (
          <Text style={{ color: t.colors.textMuted, fontSize: 12, marginBottom: 8 }}>
            Long-press another photo to compare.
          </Text>
        ) : null}
        {photos.length === 0 ? (
          <EmptyState
            icon="camera-plus"
            title="No photos yet"
            message="Add progress photos to track visible change over time."
          />
        ) : (
          photosByMonth.map(([month, monthPhotos]) => (
            <View key={month} style={{ marginTop: 8 }}>
              <Text style={{ color: t.colors.textSecondary, fontWeight: '700', marginBottom: 6 }}>
                {month}
              </Text>
              <View style={styles.photoGrid}>
                {monthPhotos.map((p) => (
                  <Pressable
                    key={p.id}
                    onPress={() => setViewer(p)}
                    onLongPress={() => togglePhotoSelect(p)}
                    style={[
                      styles.photo,
                      selected.includes(p.id) && {
                        borderColor: t.colors.primary,
                        borderWidth: 3,
                      },
                    ]}
                  >
                    <Image source={{ uri: p.fileUri }} style={styles.photoImg} />
                    <View style={styles.poseTag}>
                      <Text style={styles.poseTagText}>{POSE_LABELS[p.pose]}</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <FAB
        icon="camera-plus"
        style={[styles.fab, { backgroundColor: t.colors.primary }]}
        color={t.colors.onPrimary}
        onPress={() => setPoseOpen(true)}
      />

      {/* Log measurement modal */}
      <Portal>
        <Modal
          visible={logOpen}
          onDismiss={() => setLogOpen(false)}
          contentContainerStyle={[
            styles.modal,
            { backgroundColor: t.colors.surface, borderRadius: t.radius.lg },
          ]}
        >
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text variant="titleLarge" style={{ color: t.colors.text, fontWeight: '800', marginBottom: 12 }}>
              Log Measurement
            </Text>
            <View style={styles.formGrid}>
              <FormField
                label={`Weight (${weightUnit})`}
                value={form.weight}
                onChange={(v) => setForm((f) => ({ ...f, weight: v }))}
              />
              <FormField
                label="Body fat %"
                value={form.bodyFat}
                onChange={(v) => setForm((f) => ({ ...f, bodyFat: v }))}
              />
              {LENGTH_FIELDS.map((f) => (
                <FormField
                  key={f.key}
                  label={`${f.label} (${measureUnit === 'inches' ? 'in' : 'cm'})`}
                  value={form[f.key]}
                  onChange={(v) => setForm((s) => ({ ...s, [f.key]: v }))}
                />
              ))}
            </View>
            <View style={styles.modalActions}>
              <Button onPress={() => setLogOpen(false)}>Cancel</Button>
              <Button mode="contained" onPress={handleSaveMeasurement}>
                Save
              </Button>
            </View>
          </ScrollView>
        </Modal>
      </Portal>

      {/* Pose chooser */}
      <Portal>
        <Modal
          visible={poseOpen}
          onDismiss={() => setPoseOpen(false)}
          contentContainerStyle={[
            styles.modal,
            { backgroundColor: t.colors.surface, borderRadius: t.radius.lg },
          ]}
        >
          <Text variant="titleMedium" style={{ color: t.colors.text, fontWeight: '700', marginBottom: 12 }}>
            Photo pose
          </Text>
          {(Object.keys(POSE_LABELS) as PhotoPose[]).map((pose) => (
            <Button
              key={pose}
              mode="outlined"
              style={{ marginBottom: 8 }}
              onPress={() => addPhoto(pose)}
            >
              {POSE_LABELS[pose]}
            </Button>
          ))}
        </Modal>
      </Portal>

      {/* Full-screen viewer */}
      <RNModal visible={viewer !== null} transparent onRequestClose={() => setViewer(null)}>
        <View style={styles.viewer}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setViewer(null)} />
          {viewer ? (
            <Image source={{ uri: viewer.fileUri }} style={styles.viewerImg} resizeMode="contain" />
          ) : null}
          <IconButton
            icon="close"
            iconColor="#fff"
            size={26}
            style={styles.viewerClose}
            onPress={() => setViewer(null)}
          />
          <IconButton
            icon="trash-can"
            iconColor="#fff"
            size={24}
            style={styles.viewerDelete}
            onPress={() => {
              const p = viewer;
              setViewer(null);
              setPendingPhoto(p);
            }}
          />
        </View>
      </RNModal>

      {/* Delete confirms */}
      <ConfirmDialog
        visible={pendingMeasure !== null}
        destructive
        icon="trash-can-outline"
        title="Delete measurement?"
        message="This removes this logged measurement entry."
        confirmLabel="Delete"
        onConfirm={() => {
          if (pendingMeasure != null) safeWrite(deleteMeasurement(pendingMeasure));
          setPendingMeasure(null);
        }}
        onDismiss={() => setPendingMeasure(null)}
      />
      <ConfirmDialog
        visible={pendingPhoto !== null}
        destructive
        icon="trash-can-outline"
        title="Delete photo?"
        message="This permanently removes this progress photo."
        confirmLabel="Delete"
        onConfirm={() => {
          if (pendingPhoto) safeWrite(deleteProgressPhoto(pendingPhoto.id));
          setPendingPhoto(null);
        }}
        onDismiss={() => setPendingPhoto(null)}
      />

      {/* Comparison */}
      {compare ? (
        <PhotoComparison
          visible
          leftUri={compare.a.fileUri}
          rightUri={compare.b.fileUri}
          leftLabel={format(parseDateKey(compare.a.date), 'd MMM yy')}
          rightLabel={format(parseDateKey(compare.b.date), 'd MMM yy')}
          leftSub={
            measurementByDate.get(compare.a.date)?.weightKg != null
              ? formatWeight(
                  measurementByDate.get(compare.a.date)?.weightKg ?? 0,
                  weightUnit,
                )
              : undefined
          }
          rightSub={
            measurementByDate.get(compare.b.date)?.weightKg != null
              ? formatWeight(
                  measurementByDate.get(compare.b.date)?.weightKg ?? 0,
                  weightUnit,
                )
              : undefined
          }
          onClose={() => setCompare(null)}
        />
      ) : null}
    </View>
  );
}

function FormField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const t = useAppTheme();
  return (
    <View style={styles.field}>
      <Text style={{ color: t.colors.textSecondary, fontSize: 12, marginBottom: 4 }}>
        {label}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType="decimal-pad"
        style={[
          styles.fieldInput,
          {
            color: t.colors.text,
            backgroundColor: t.colors.surfaceVariant,
            borderColor: t.colors.border,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 90 },
  section: { fontSize: 18, fontWeight: '800' },
  measureGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  measureTile: {
    width: '22%',
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 12,
  },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photo: { width: '48%', aspectRatio: 0.8, borderRadius: 12, overflow: 'hidden' },
  photoImg: { width: '100%', height: '100%' },
  poseTag: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  poseTagText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  fab: { position: 'absolute', right: 16, bottom: 16 },
  modal: { margin: 20, padding: 20, maxHeight: '85%' },
  formGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  field: { width: '45%' },
  fieldInput: { borderWidth: 1, borderRadius: 10, padding: 10, fontSize: 15 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 16 },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center' },
  viewerImg: { width: '100%', height: '80%' },
  viewerClose: { position: 'absolute', top: 40, right: 8 },
  viewerDelete: { position: 'absolute', top: 40, left: 8 },
});
