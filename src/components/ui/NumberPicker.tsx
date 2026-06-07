import { useEffect, useMemo, useRef } from 'react';
import {
  FlatList,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';

const ITEM_HEIGHT = 44;
const VISIBLE = 5;

interface NumberPickerProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  formatValue?: (value: number) => string;
}

/** Snap scroll-wheel number selector for bounded values (sets/reps/rest). */
export function NumberPicker({
  value,
  min,
  max,
  step = 1,
  onChange,
  formatValue,
}: NumberPickerProps) {
  const t = useAppTheme();
  const ref = useRef<FlatList<number>>(null);

  const data = useMemo(() => {
    const arr: number[] = [];
    for (let v = min; v <= max + 1e-9; v += step) {
      arr.push(Math.round(v * 100) / 100);
    }
    return arr;
  }, [min, max, step]);

  const initialIndex = Math.max(
    0,
    Math.min(data.length - 1, Math.round((value - min) / step)),
  );

  useEffect(() => {
    const id = setTimeout(() => {
      ref.current?.scrollToOffset({
        offset: initialIndex * ITEM_HEIGHT,
        animated: false,
      });
    }, 0);
    return () => clearTimeout(id);
    // mount only — re-centering on every value change would fight the scroll
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onMomentumScrollEnd = (
    e: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    const idx = Math.round(e.nativeEvent.contentOffset.y / ITEM_HEIGHT);
    const clamped = Math.max(0, Math.min(data.length - 1, idx));
    const next = data[clamped];
    if (next != null && next !== value) onChange(next);
  };

  return (
    <View style={[styles.container, { height: ITEM_HEIGHT * VISIBLE }]}>
      <View
        pointerEvents="none"
        style={[
          styles.band,
          {
            top: ITEM_HEIGHT * 2,
            height: ITEM_HEIGHT,
            borderColor: t.colors.border,
            backgroundColor: `${t.colors.primary}14`,
          },
        ]}
      />
      <FlatList
        ref={ref}
        data={data}
        keyExtractor={(item) => String(item)}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        getItemLayout={(_, index) => ({
          length: ITEM_HEIGHT,
          offset: ITEM_HEIGHT * index,
          index,
        })}
        onMomentumScrollEnd={onMomentumScrollEnd}
        contentContainerStyle={{ paddingVertical: ITEM_HEIGHT * 2 }}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <Text
              style={[
                styles.itemText,
                {
                  color:
                    item === value ? t.colors.primary : t.colors.textSecondary,
                  fontWeight: item === value ? '800' : '500',
                },
              ]}
            >
              {formatValue ? formatValue(item) : String(item)}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%' },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderRadius: 8,
  },
  item: { height: ITEM_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  itemText: { fontSize: 20 },
});
