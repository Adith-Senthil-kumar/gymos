import Svg, { Circle, Ellipse, Rect } from 'react-native-svg';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { MuscleGroup } from '@/db/schema';

interface MuscleMapBodyProps {
  setsByMuscle: Partial<Record<MuscleGroup, number>>;
  selected: MuscleGroup | null;
  onSelect: (muscle: MuscleGroup) => void;
  width?: number;
}

interface RectRegion {
  muscle: MuscleGroup;
  x: number;
  y: number;
  w: number;
  h: number;
  rx: number;
}
interface EllipseRegion {
  muscle: MuscleGroup;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

const RECTS: RectRegion[] = [
  { muscle: 'chest', x: 66, y: 80, w: 30, h: 32, rx: 8 },
  { muscle: 'chest', x: 104, y: 80, w: 30, h: 32, rx: 8 },
  { muscle: 'biceps', x: 40, y: 92, w: 18, h: 54, rx: 8 },
  { muscle: 'biceps', x: 142, y: 92, w: 18, h: 54, rx: 8 },
  { muscle: 'core', x: 78, y: 118, w: 44, h: 72, rx: 8 },
  { muscle: 'legs', x: 70, y: 205, w: 24, h: 86, rx: 10 },
  { muscle: 'legs', x: 106, y: 205, w: 24, h: 86, rx: 10 },
  { muscle: 'legs', x: 74, y: 300, w: 20, h: 70, rx: 10 },
  { muscle: 'legs', x: 106, y: 300, w: 20, h: 70, rx: 10 },
];

const ELLIPSES: EllipseRegion[] = [
  { muscle: 'shoulders', cx: 62, cy: 78, rx: 18, ry: 12 },
  { muscle: 'shoulders', cx: 138, cy: 78, rx: 18, ry: 12 },
];

export function MuscleMapBody({
  setsByMuscle,
  selected,
  onSelect,
  width = 200,
}: MuscleMapBodyProps) {
  const t = useAppTheme();
  const height = width * 2;

  const fillFor = (muscle: MuscleGroup): string => {
    const sets = setsByMuscle[muscle] ?? 0;
    if (sets <= 0) return t.colors.surfaceVariant;
    let alpha = 0.25;
    if (sets >= 20) alpha = 1;
    else if (sets >= 13) alpha = 0.75;
    else if (sets >= 7) alpha = 0.5;
    const a = Math.round(alpha * 255).toString(16).padStart(2, '0');
    return `${t.colors.primary}${a}`;
  };

  const strokeFor = (muscle: MuscleGroup) =>
    selected === muscle ? t.colors.primary : t.colors.border;
  const strokeW = (muscle: MuscleGroup) => (selected === muscle ? 2.5 : 1);

  return (
    <Svg width={width} height={height} viewBox="0 0 200 400">
      {/* Decorative head + neck */}
      <Circle cx={100} cy={32} r={20} fill={t.colors.surfaceVariant} />
      <Rect x={92} y={50} width={16} height={14} fill={t.colors.surfaceVariant} />

      {ELLIPSES.map((r, i) => (
        <Ellipse
          key={`e${i}`}
          cx={r.cx}
          cy={r.cy}
          rx={r.rx}
          ry={r.ry}
          fill={fillFor(r.muscle)}
          stroke={strokeFor(r.muscle)}
          strokeWidth={strokeW(r.muscle)}
          onPress={() => onSelect(r.muscle)}
        />
      ))}

      {RECTS.map((r, i) => (
        <Rect
          key={`r${i}`}
          x={r.x}
          y={r.y}
          width={r.w}
          height={r.h}
          rx={r.rx}
          fill={fillFor(r.muscle)}
          stroke={strokeFor(r.muscle)}
          strokeWidth={strokeW(r.muscle)}
          onPress={() => onSelect(r.muscle)}
        />
      ))}
    </Svg>
  );
}
