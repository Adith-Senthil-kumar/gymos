import { format } from 'date-fns';
import { desc } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { File } from 'expo-file-system';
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
import { Button, IconButton, Snackbar, Text } from 'react-native-paper';
import { PhotoComparison } from '@/components/analytics/PhotoComparison';
import { SectionCard } from '@/components/analytics/SectionCard';
import { SimpleLineChart } from '@/components/charts/SimpleLineChart';
import {
  ConfirmDialog,
  EmptyState,
  GradientButton,
  Segmented,
  SheetModal,
} from '@/components/ui';
import { db } from '@/db/client';
import {
  addProgressPhoto,
  deleteMeasurement,
  deleteProgressPhoto,
  saveMeasurement,
} from '@/db/queries';
import { notifyDbError, safeWrite } from '@/utils/dbSafe';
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
import { deletePhotoFile, newPhotoFile, photoFile } from '@/utils/photoFiles';

const POSE_LABELS: Record<PhotoPose, string> = {
  front: 'Front',
  back: 'Back',
  side_left: 'Left',
  side_right: 'Right',
};

type LengthKey = Exclude<keyof FormState, 'weight' | 'bodyFat'>;

const LENGTH_FIELDS: { key: LengthKey; label: string }[] = [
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
    db.select().from(bodyMeasurements).orderBy(desc(bodyMeasurements.date), desc(bodyMeasurements.id)),
  );
  const { data: photos } = useLiveQuery(
    db.select().from(progressPhotos).orderBy(desc(progressPhotos.date)),
  );

  const [period, setPeriod] = useState<'30D' | '90D' | 'All'>('90D');
  const [logOpen, setLogOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [poseOpen, setPoseOpen] = useState(false);
  const [photoSource, setPhotoSource] = useState<'camera' | 'library'>('camera');
  const [showAll, setShowAll] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const setProfile = useSettingsStore((s) => s.setProfile);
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

  // Latest value per field: a weight-only log shouldn't blank the tape measures.
  const latestLength = (key: LengthKey): number | null =>
    measurements.find((m) => m[key] != null)?.[key] ?? null;
  const hasLengths = LENGTH_FIELDS.some((fld) => latestLength(fld.key) != null);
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
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const toCm = (s: string): number | null => {
    const n = num(s);
    if (n == null) return null;
    return measureUnit === 'inches' ? n * 2.54 : n;
  };

  const hasEntry = Object.values(form).some((v) => num(v) != null);

  const handleSaveMeasurement = async () => {
    const weight = num(form.weight);
    const weightKg = weight != null ? toKg(weight, weightUnit) : null;
    try {
      await saveMeasurement(todayKey(), {
        weightKg,
        bodyFatPct: num(form.bodyFat),
        chestCm: toCm(form.chestCm),
        waistCm: toCm(form.waistCm),
        hipsCm: toCm(form.hipsCm),
        leftArmCm: toCm(form.leftArmCm),
        rightArmCm: toCm(form.rightArmCm),
        leftThighCm: toCm(form.leftThighCm),
        rightThighCm: toCm(form.rightThighCm),
      });
    } catch (e) {
      notifyDbError(e);
      return;
    }
    // Keep the TDEE profile on the weight the user actually logs.
    if (weightKg != null) setProfile({ bodyWeightKg: weightKg });
    setForm(EMPTY_FORM);
    setLogOpen(false);
  };

  const addPhoto = async (pose: PhotoPose) => {
    setPoseOpen(false);
    try {
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        quality: 0.7,
      };
      if (photoSource === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setToast('Allow camera access in system settings to take photos');
          return;
        }
      }
      const res =
        photoSource === 'camera'
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
      const asset = res.assets?.[0];
      if (res.canceled || !asset) return;
      const dest = newPhotoFile();
      new File(asset.uri).copy(dest);
      await addProgressPhoto({
        date: todayKey(),
        fileUri: dest.uri,
        pose,
        notes: null,
      });
    } catch (e) {
      notifyDbError(e);
    }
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
          <SimpleLineChart data={weightData} height={200} fitRange />
        </SectionCard>

        <SectionCard title="Body fat %" icon="water-percent">
          {bfData.length > 0 ? (
            <SimpleLineChart data={bfData} color={t.colors.warning} height={180} fitRange />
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
          {hasLengths ? (
            <View style={styles.measureGrid}>
              {LENGTH_FIELDS.map((f) => {
                const val = latestLength(f.key);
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
            {measurements.slice(0, showAll ? undefined : 5).map((m, i) => {
              const older = measurements
                .slice(i + 1)
                .find((x) => x.weightKg != null);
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
                        color: t.colors.textSecondary,
                        fontSize: 12,
                      }}
                    >
                      {delta > 0 ? '↑' : '↓'}
                      {formatWeight(Math.abs(delta), weightUnit)}
                    </Text>
                  ) : null}
                  <IconButton
                    icon="trash-can-outline"
                    accessibilityLabel="Delete measurement"
                    size={16}
                    iconColor={t.colors.textMuted}
                    onPress={() => setPendingMeasure(m.id)}
                  />
                </View>
              );
            })}
            {measurements.length > 5 ? (
              <Button compact onPress={() => setShowAll((v) => !v)}>
                {showAll ? 'Show less' : `Show all ${measurements.length}`}
              </Button>
            ) : null}
          </SectionCard>
        ) : null}

        {/* Photos */}
        <View style={styles.photoHead}>
          <Text style={[styles.section, { color: t.colors.text }]}>
            Progress photos
          </Text>
          <Button compact icon="camera-plus" onPress={() => setPoseOpen(true)}>
            Add
          </Button>
        </View>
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
            actionLabel="Add photo"
            onAction={() => setPoseOpen(true)}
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
                    <Image source={{ uri: photoFile(p.fileUri).uri }} style={styles.photoImg} />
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

      <SheetModal
        visible={logOpen}
        onDismiss={() => setLogOpen(false)}
        title="Log measurement"
        subtitle="Fill in only what you measured today"
      >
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
        <GradientButton
          label="Save"
          icon="check"
          style={{ marginTop: 20 }}
          disabled={!hasEntry}
          onPress={handleSaveMeasurement}
        />
      </SheetModal>

      <SheetModal
        visible={poseOpen}
        onDismiss={() => setPoseOpen(false)}
        title="Add progress photo"
        subtitle="Choose a source, then the pose"
      >
        <Segmented
          value={photoSource}
          onChange={setPhotoSource}
          options={[
            { value: 'camera', label: 'Camera' },
            { value: 'library', label: 'Library' },
          ]}
        />
        <View style={styles.poses}>
          {(Object.keys(POSE_LABELS) as PhotoPose[]).map((pose) => (
            <Button
              key={pose}
              mode="outlined"
              style={styles.pose}
              onPress={() => addPhoto(pose)}
            >
              {POSE_LABELS[pose]}
            </Button>
          ))}
        </View>
      </SheetModal>

      <Snackbar
        visible={toast !== null}
        onDismiss={() => setToast(null)}
        duration={3000}
      >
        {toast ?? ''}
      </Snackbar>

      {/* Full-screen viewer */}
      <RNModal visible={viewer !== null} transparent onRequestClose={() => setViewer(null)}>
        <View style={styles.viewer}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setViewer(null)} />
          {viewer ? (
            <Image source={{ uri: photoFile(viewer.fileUri).uri }} style={styles.viewerImg} resizeMode="contain" />
          ) : null}
          <IconButton
            icon="close"
            accessibilityLabel="Close photo"
            iconColor="#fff"
            size={26}
            style={styles.viewerClose}
            onPress={() => setViewer(null)}
          />
          <IconButton
            icon="trash-can"
            accessibilityLabel="Delete photo"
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
          if (pendingPhoto) {
            const { id, fileUri } = pendingPhoto;
            safeWrite(
              deleteProgressPhoto(id).then(() => deletePhotoFile(fileUri)),
            );
          }
          setPendingPhoto(null);
        }}
        onDismiss={() => setPendingPhoto(null)}
      />

      {/* Comparison */}
      {compare ? (
        <PhotoComparison
          visible
          leftUri={photoFile(compare.a.fileUri).uri}
          rightUri={photoFile(compare.b.fileUri).uri}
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
  content: { padding: 16, paddingBottom: 40 },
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
  photoHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 22,
  },
  poses: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  pose: { flexBasis: '45%', flexGrow: 1 },
  formGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  field: { width: '48%' },
  fieldInput: { borderWidth: 1, borderRadius: 10, padding: 10, fontSize: 15 },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center' },
  viewerImg: { width: '100%', height: '80%' },
  viewerClose: { position: 'absolute', top: 40, right: 8 },
  viewerDelete: { position: 'absolute', top: 40, left: 8 },
});
