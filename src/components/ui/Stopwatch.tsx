import { useEffect, useState } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';
import { formatDuration } from '@/utils/format';

interface StopwatchProps {
  startedAt: number | null;
  style?: StyleProp<TextStyle>;
}

/**
 * Live elapsed-time display that ticks on its own, so the parent screen does
 * NOT re-render every second (keeps the active-workout list smooth).
 */
export function Stopwatch({ startedAt, style }: StopwatchProps) {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (startedAt == null) return;
    const id = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [startedAt]);
  const elapsed = startedAt ? Math.floor((Date.now() - startedAt) / 1000) : 0;
  return <Text style={style}>{formatDuration(elapsed)}</Text>;
}
