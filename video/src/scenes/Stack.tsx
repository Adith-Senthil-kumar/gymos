import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { loadFont } from '@remotion/google-fonts/Inter';
import { COLORS, SAFE } from '../theme';

const { fontFamily } = loadFont('normal', { weights: ['400', '600', '700', '800'] });
export const STACK_DURATION = 130;

const BADGES = [
  'TypeScript',
  'React Native 0.81',
  'React 19',
  'Expo SDK 54',
  'Drizzle ORM',
  'expo-sqlite',
  'Zustand',
  'React Navigation',
  'Reanimated',
  'Skia',
  'victory-native',
  'EAS Build',
  'EAS Update',
];

const Badge: React.FC<{ label: string; i: number }> = ({ label, i }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - (8 + i * 3), fps, config: { damping: 14, stiffness: 160, mass: 0.6 } });
  const op = interpolate(s, [0, 1], [0, 1]);
  const sc = interpolate(s, [0, 1], [0.8, 1]);
  return (
    <div
      style={{
        opacity: op,
        transform: `scale(${sc})`,
        background: COLORS.surface,
        border: `1.5px solid rgba(124,116,255,0.35)`,
        color: COLORS.text,
        fontWeight: 700,
        fontSize: 30,
        padding: '16px 28px',
        borderRadius: 999,
      }}
    >
      {label}
    </div>
  );
};

export const Stack: React.FC = () => {
  const frame = useCurrentFrame();
  const titleOp = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: 'clamp' });
  const capOp = interpolate(frame, [70, 86], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const accent = { color: COLORS.brandLight, fontWeight: 800 };
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bgDark, fontFamily, alignItems: 'center', justifyContent: 'center', padding: SAFE }}>
      <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 42%, rgba(108,99,255,0.12), rgba(108,99,255,0) 55%)' }} />
      <div style={{ opacity: titleOp, color: COLORS.brandLight, fontWeight: 800, fontSize: 28, letterSpacing: 6, marginBottom: 40 }}>BUILT WITH</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, justifyContent: 'center', maxWidth: 1640 }}>
        {BADGES.map((b, i) => (
          <Badge key={b} label={b} i={i} />
        ))}
      </div>
      <div style={{ opacity: capOp, color: COLORS.textSecondary, fontWeight: 600, fontSize: 34, marginTop: 48 }}>
        <span style={accent}>~24</span> screens · one codebase · <span style={accent}>100%</span> offline
      </div>
    </AbsoluteFill>
  );
};
