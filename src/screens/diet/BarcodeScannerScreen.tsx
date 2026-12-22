import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Text } from 'react-native-paper';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { ConfirmDialog } from '@/components/ui';
import { getFoodByBarcode, saveFoodItem } from '@/db/queries';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { DietStackParamList } from '@/types/navigation';
import { fetchOpenFoodFactsByBarcode } from '@/utils/openFoodFacts';

type Nav = StackNavigationProp<DietStackParamList, 'BarcodeScanner'>;
type Rt = RouteProp<DietStackParamList, 'BarcodeScanner'>;

const BOX = 240;

export default function BarcodeScannerScreen() {
  const t = useAppTheme();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const mealType = route.params?.mealType;
  const date = route.params?.date;

  const [permission, requestPermission] = useCameraPermissions();
  const [processing, setProcessing] = useState(false);
  const [problem, setProblem] = useState<{
    kind: 'unknown' | 'failed';
    code: string;
  } | null>(null);
  const handledRef = useRef(false);
  const scanY = useSharedValue(0);

  useEffect(() => {
    scanY.value = withRepeat(
      withTiming(BOX - 8, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [scanY]);

  const lineStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scanY.value }],
  }));

  const onScan = async ({ data }: { data: string }) => {
    if (handledRef.current) return;
    handledRef.current = true;
    setProcessing(true);
    try {
      const local = await getFoodByBarcode(data);
      if (local) {
        navigation.replace('FoodDetail', {
          foodItemId: local.id,
          mealType,
          date,
        });
        return;
      }
      const fetched = await fetchOpenFoodFactsByBarcode(data);
      if (fetched) {
        const saved = await saveFoodItem(fetched);
        navigation.replace('FoodDetail', {
          foodItemId: saved.id,
          mealType,
          date,
        });
        return;
      }
      setProblem({ kind: 'unknown', code: data });
    } catch {
      setProblem({ kind: 'failed', code: data });
    }
  };

  const scanAgain = () => {
    setProblem(null);
    handledRef.current = false;
    setProcessing(false);
  };

  if (!permission) {
    return (
      <View style={[styles.center, { backgroundColor: t.colors.background }]}>
        <ActivityIndicator color={t.colors.primary} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.center, { backgroundColor: t.colors.background }]}>
        <MaterialCommunityIcons
          name="camera-outline"
          size={56}
          color={t.colors.primary}
        />
        <Text style={[styles.permTitle, { color: t.colors.text }]}>
          Camera access needed
        </Text>
        <Text style={[styles.permMsg, { color: t.colors.textSecondary }]}>
          GymOS uses the camera to scan food barcodes and pull nutrition data
          automatically.
        </Text>
        <Button
          mode="contained"
          style={{ marginTop: 20 }}
          onPress={() =>
            permission.canAskAgain
              ? requestPermission()
              : Linking.openSettings()
          }
        >
          {permission.canAskAgain ? 'Grant Permission' : 'Open Settings'}
        </Button>
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        onBarcodeScanned={processing ? undefined : onScan}
        barcodeScannerSettings={{
          barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128'],
        }}
      />
      <View style={styles.overlay}>
        <View style={[styles.box, { borderColor: t.colors.primary }]}>
          {!processing ? (
            <Animated.View
              style={[styles.scanLine, { backgroundColor: t.colors.primary }, lineStyle]}
            />
          ) : (
            <View style={styles.processing}>
              <ActivityIndicator color="#fff" />
              <Text style={styles.processingText}>Looking up…</Text>
            </View>
          )}
        </View>
        <Text style={styles.hint}>Align the barcode within the frame</Text>
      </View>
      <ConfirmDialog
        visible={problem !== null}
        icon={problem?.kind === 'failed' ? 'wifi-off' : 'barcode-off'}
        title={
          problem?.kind === 'failed' ? "Couldn't look that up" : 'Food not found'
        }
        message={
          problem?.kind === 'failed'
            ? 'Check your connection and scan again, or add the food yourself.'
            : `Nothing found for barcode ${problem?.code ?? ''}. Add it once and the next scan will find it.`
        }
        confirmLabel="Add food"
        cancelLabel="Scan again"
        onConfirm={() =>
          navigation.replace('CustomFood', {
            mealType,
            date,
            barcode: problem?.code,
          })
        }
        onDismiss={scanAgain}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  permTitle: { fontSize: 20, fontWeight: '800', marginTop: 16 },
  permMsg: { textAlign: 'center', marginTop: 8, lineHeight: 20 },
  overlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  box: {
    width: BOX,
    height: BOX,
    borderWidth: 3,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  scanLine: { height: 3, width: '100%', opacity: 0.9 },
  processing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  processingText: { color: '#fff', fontWeight: '600' },
  hint: {
    color: '#fff',
    marginTop: 20,
    fontSize: 14,
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
});
