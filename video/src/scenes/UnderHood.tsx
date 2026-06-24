import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { loadFont } from '@remotion/google-fonts/Inter';
import { COLORS, SAFE } from '../theme';

const { fontFamily } = loadFont('normal', { weights: ['400', '600', '700', '800'] });
const MONO = 'Menlo, Monaco, "Courier New", monospace';
export const UNDERHOOD_DURATION = 330;

const CALLOUTS: { head: string; detail: string }[] = [
  { head: 'Offline-first', detail: '13-table SQLite via Drizzle ORM · zero server' },
  { head: 'On-device migrations', detail: 'drizzle-kit + useMigrations, applied at launch' },
  { head: 'Survives an app restart', detail: 'Zustand state persisted to AsyncStorage' },
  { head: 'TypeScript 5.9', detail: 'strict mode, across the whole codebase' },
  { head: '47 unit tests', detail: 'Jest (jest-expo) · all passing' },
];

// real code (src/db/migrate.ts), [text, dim?]
const CODE: [string, boolean][] = [
  ['// src/db/migrate.ts', true],
  ['import { useMigrations as useDrizzleMigrations }', false],
  ["  from 'drizzle-orm/expo-sqlite/migrator';", false],
  ["import { db } from './client';", false],
  ["import migrations from './migrations/migrations';", false],
  ['', false],
  ['// applied on mount, before the UI renders', true],
  ['export function useMigrations() {', false],
  ['  return useDrizzleMigrations(db, migrations);', false],
  ['}', false],
];

const Callout: React.FC<{ i: number; head: string; detail: string }> = ({ i, head, detail }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const start = 10 + i * 60;
  const s = spring({ frame: frame - start, fps, config: { damping: 16, stiffness: 130, mass: 0.8 } });
  const op = interpolate(frame, [start, start + 12], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const x = interpolate(s, [0, 1], [-26, 0]);
  return (
    <div style={{ display: 'flex', gap: 22, alignItems: 'flex-start', opacity: op, transform: `translateX(${x}px)` }}>
      <div style={{ width: 16, height: 16, borderRadius: 5, marginTop: 12, background: COLORS.brandLight, boxShadow: `0 0 18px ${COLORS.brand}`, flexShrink: 0 }} />
      <div>
        <div style={{ color: COLORS.white, fontWeight: 800, fontSize: 40, lineHeight: 1.1 }}>{head}</div>
        <div style={{ color: COLORS.textSecondary, fontWeight: 600, fontSize: 26, marginTop: 4 }}>{detail}</div>
      </div>
    </div>
  );
};

export const UnderHood: React.FC = () => {
  const frame = useCurrentFrame();
  const codeOp = interpolate(frame, [6, 28], [0, 0.5], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ backgroundColor: '#09090C', fontFamily }}>
      {/* faint real code panel (right) */}
      <div
        style={{
          position: 'absolute',
          right: SAFE,
          top: '50%',
          transform: 'translateY(-50%)',
          width: 760,
          opacity: codeOp,
          background: 'rgba(23,23,28,0.55)',
          border: `1px solid ${COLORS.border}`,
          borderRadius: 18,
          padding: '34px 38px',
          fontFamily: MONO,
          fontSize: 25,
          lineHeight: 1.55,
        }}
      >
        {CODE.map((l, i) => (
          <div key={i} style={{ color: l[1] ? COLORS.textMuted : '#C3C3D6', whiteSpace: 'pre' }}>
            {l[0] === '' ? ' ' : l[0]}
          </div>
        ))}
      </div>

      {/* callouts (left) */}
      <div style={{ position: 'absolute', left: SAFE, top: 0, bottom: 0, width: 1000, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 30 }}>
        <div style={{ color: COLORS.brandLight, fontWeight: 800, fontSize: 26, letterSpacing: 5, marginBottom: 8 }}>UNDER THE HOOD</div>
        {CALLOUTS.map((c, i) => (
          <Callout key={i} i={i} head={c.head} detail={c.detail} />
        ))}
      </div>
    </AbsoluteFill>
  );
};
