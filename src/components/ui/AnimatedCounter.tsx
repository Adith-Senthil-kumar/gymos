import { useEffect, useState } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';

interface AnimatedCounterProps {
  value: number;
  duration?: number;
  style?: StyleProp<TextStyle>;
  format?: (n: number) => string;
}

/** Counts up from 0 to `value` on mount / value change (ease-out). */
export function AnimatedCounter({
  value,
  duration = 800,
  style,
  format,
}: AnimatedCounterProps) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let raf = 0;
    const start = Date.now();
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - (1 - p) * (1 - p);
      setDisplay(Math.round(value * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return <Text style={style}>{format ? format(display) : String(display)}</Text>;
}
