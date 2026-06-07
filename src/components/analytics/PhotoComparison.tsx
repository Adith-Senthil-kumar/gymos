import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Dimensions, Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import { Text } from 'react-native-paper';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

interface PhotoComparisonProps {
  visible: boolean;
  leftUri: string;
  rightUri: string;
  leftLabel: string;
  rightLabel: string;
  leftSub?: string;
  rightSub?: string;
  onClose: () => void;
}

const { width: W, height: SH } = Dimensions.get('window');
const H = Math.min(SH * 0.62, W * 1.3);

export function PhotoComparison({
  visible,
  leftUri,
  rightUri,
  leftLabel,
  rightLabel,
  leftSub,
  rightSub,
  onClose,
}: PhotoComparisonProps) {
  const split = useSharedValue(W / 2);

  const pan = Gesture.Pan().onChange((e) => {
    const next = split.value + e.changeX;
    split.value = Math.max(20, Math.min(W - 20, next));
  });

  const topStyle = useAnimatedStyle(() => ({ width: split.value }));
  const handleStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: split.value - 1 }],
  }));

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.root}>
        <Pressable style={styles.close} onPress={onClose} hitSlop={12}>
          <MaterialCommunityIcons name="close" size={28} color="#fff" />
        </Pressable>

        <GestureDetector gesture={pan}>
          <View style={[styles.stack, { width: W, height: H }]}>
            <Image
              source={{ uri: rightUri }}
              style={{ width: W, height: H }}
              resizeMode="cover"
            />
            <Animated.View style={[styles.topClip, { height: H }, topStyle]}>
              <Image
                source={{ uri: leftUri }}
                style={{ width: W, height: H }}
                resizeMode="cover"
              />
            </Animated.View>
            <Animated.View style={[styles.divider, { height: H }, handleStyle]}>
              <View style={styles.knob}>
                <MaterialCommunityIcons
                  name="arrow-left-right"
                  size={16}
                  color="#111"
                />
              </View>
            </Animated.View>
          </View>
        </GestureDetector>

        <View style={styles.labels}>
          <View style={styles.labelCol}>
            <Text style={styles.label}>{leftLabel}</Text>
            {leftSub ? <Text style={styles.sub}>{leftSub}</Text> : null}
          </View>
          <View style={[styles.labelCol, { alignItems: 'flex-end' }]}>
            <Text style={styles.label}>{rightLabel}</Text>
            {rightSub ? <Text style={styles.sub}>{rightSub}</Text> : null}
          </View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000', justifyContent: 'center' },
  close: { position: 'absolute', top: 48, right: 20, zIndex: 10 },
  stack: { alignSelf: 'center', overflow: 'hidden' },
  topClip: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  divider: {
    position: 'absolute',
    top: 0,
    width: 2,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  knob: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  labels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    marginTop: 20,
  },
  labelCol: { gap: 2 },
  label: { color: '#fff', fontWeight: '700' },
  sub: { color: '#bbb', fontSize: 12 },
});
