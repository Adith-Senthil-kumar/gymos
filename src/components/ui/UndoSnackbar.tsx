import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Portal, Text } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';

export interface UndoableItem {
  /** Shown as "Deleted {label}". */
  label: string;
  /** Restore the row(s) — clear soft-delete + re-insert any store state. */
  onUndo: () => void;
  /** Finalize the deletion — hard-delete the soft-deleted row(s). */
  onExpire: () => void;
}

/**
 * Single-slot undo controller. `trigger` shows the snackbar for a deleted item
 * and starts the undo window; if a previous item is still pending it is
 * finalized (purged) first. Pending deletions are purged on the timer, and also
 * if the screen unmounts.
 */
export function useUndoableDelete(durationMs = 4000) {
  const [item, setItem] = useState<UndoableItem | null>(null);
  const ref = useRef<UndoableItem | null>(null);
  ref.current = item;

  const trigger = useCallback((next: UndoableItem) => {
    if (ref.current) ref.current.onExpire();
    ref.current = next;
    setItem(next);
  }, []);

  const undo = useCallback(() => {
    const cur = ref.current;
    ref.current = null;
    setItem(null);
    cur?.onUndo();
  }, []);

  // Auto-purge once the window closes.
  useEffect(() => {
    if (!item) return;
    const id = setTimeout(() => {
      const cur = ref.current;
      ref.current = null;
      setItem(null);
      cur?.onExpire();
    }, durationMs);
    return () => clearTimeout(id);
  }, [item, durationMs]);

  // Purge anything still pending when the screen goes away.
  useEffect(
    () => () => {
      if (ref.current) {
        ref.current.onExpire();
        ref.current = null;
      }
    },
    [],
  );

  return { item, trigger, undo, durationMs };
}

interface UndoSnackbarProps {
  item: UndoableItem | null;
  onUndo: () => void;
  durationMs?: number;
}

/**
 * Floating undo toast: a dark pill (so it never reads as a plain-white bar) with
 * a primary-tinted "Undo" and a progress bar that depletes over the undo window.
 */
export function UndoSnackbar({
  item,
  onUndo,
  durationMs = 4000,
}: UndoSnackbarProps) {
  const t = useAppTheme();
  const insets = useSafeAreaInsets();
  const progress = useRef(new Animated.Value(1)).current;
  const enter = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!item) return;
    progress.setValue(1);
    enter.setValue(0);
    Animated.timing(enter, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    }).start();
    const bar = Animated.timing(progress, {
      toValue: 0,
      duration: durationMs,
      useNativeDriver: false,
    });
    bar.start();
    return () => bar.stop();
  }, [item, durationMs, progress, enter]);

  if (!item) return null;

  // Dark surface in every theme (light theme's surface is white), light text.
  const light = t.scheme === 'light';
  const bg = light ? t.colors.text : t.colors.surfaceVariant;
  const fg = light ? '#FFFFFF' : t.colors.text;
  const muted = light ? 'rgba(255,255,255,0.6)' : t.colors.textMuted;

  const barWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });
  const translateY = enter.interpolate({
    inputRange: [0, 1],
    outputRange: [-28, 0],
  });

  return (
    <Portal>
      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.wrap,
          { top: insets.top + 14, opacity: enter, transform: [{ translateY }] },
        ]}
      >
        <View style={[styles.card, { backgroundColor: bg, borderRadius: t.radius.lg }]}>
          <View style={styles.row}>
            <MaterialCommunityIcons
              name="trash-can-outline"
              size={18}
              color={muted}
            />
            <Text numberOfLines={1} style={[styles.msg, { color: fg }]}>
              Deleted {item.label}
            </Text>
            <Pressable
              onPress={onUndo}
              hitSlop={8}
              style={[styles.undo, { backgroundColor: `${t.colors.danger}29` }]}
            >
              <MaterialCommunityIcons
                name="undo-variant"
                size={16}
                color={t.colors.danger}
              />
              <Text style={[styles.undoText, { color: t.colors.danger }]}>
                Undo
              </Text>
            </Pressable>
          </View>
          <View style={styles.track}>
            <Animated.View
              style={[
                styles.fill,
                { width: barWidth, backgroundColor: t.colors.danger },
              ]}
            />
          </View>
        </View>
      </Animated.View>
    </Portal>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12 },
  card: {
    overflow: 'hidden',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  msg: { flex: 1, fontSize: 14, fontWeight: '600' },
  undo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  undoText: { fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  track: { height: 3, backgroundColor: 'rgba(255,255,255,0.14)' },
  fill: { height: 3 },
});
