import {
  AbsoluteFill,
  Img,
  Sequence,
  Video,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { loadFont } from '@remotion/google-fonts/Inter';
import { COLORS, SAFE } from '../theme';

const { fontFamily } = loadFont('normal', { weights: ['400', '600', '700', '800'] });

const T = 12; // crossfade frames
// per-beat durations — the live session is held longer than the rest
const DUR = [126, 66, 66, 66, 66];
const START = DUR.map((_, i) => DUR.slice(0, i).reduce((a, b) => a + b, 0));
export const TOUR_DURATION = DUR.reduce((a, b) => a + b, 0); // 390

type Beat = { type: 'video' | 'img'; src: string; n: string; head: string; sub: string };
const BEATS: Beat[] = [
  { type: 'video', src: 'p-live.mp4', n: '01', head: 'Live session', sub: 'rest timer · automatic PR detection' },
  { type: 'video', src: 'p-builder.mp4', n: '02', head: 'Routine builder', sub: 'training days · supersets · drag to reorder' },
  { type: 'video', src: 'p-barcode.mp4', n: '03', head: 'Barcode → macros', sub: 'scanned and cached on-device' },
  { type: 'img', src: 'p-muscle.jpg', n: '04', head: 'Muscle-volume map', sub: 'volume & recovery, per muscle group' },
  { type: 'img', src: 'p-strength2.jpg', n: '05', head: 'Training analytics', sub: 'volume by muscle · consistency · PRs' },
];

const DEV_W = 410;
const DEV_H = 900;
const DEV_X = 172;
const DEV_Y = (1080 - DEV_H) / 2;

const ScreenContent: React.FC<{ beat: Beat; dur: number }> = ({ beat, dur }) => {
  const f = useCurrentFrame();
  const op = interpolate(f, [0, T, dur, dur + T], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ opacity: op }}>
      {beat.type === 'video' ? (
        <Video src={staticFile(beat.src)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} muted />
      ) : (
        <Img src={staticFile(beat.src)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      )}
    </AbsoluteFill>
  );
};

const Caption: React.FC<{ beat: Beat; dur: number }> = ({ beat, dur }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: f, fps, config: { damping: 18, stiffness: 110, mass: 0.9 } });
  const op = interpolate(f, [0, T, dur, dur + T], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const y = interpolate(s, [0, 1], [28, 0]);
  return (
    <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, transform: 'translateY(-50%)' }}>
      <div style={{ opacity: op, transform: `translateY(${y}px)` }}>
        <div style={{ color: COLORS.brandLight, fontWeight: 800, fontSize: 28, letterSpacing: 5, marginBottom: 16 }}>{beat.n}</div>
        <div style={{ color: COLORS.white, fontWeight: 800, fontSize: 58, letterSpacing: -1, marginBottom: 18, lineHeight: 1.05 }}>{beat.head}</div>
        <div style={{ color: COLORS.textSecondary, fontWeight: 600, fontSize: 32, lineHeight: 1.35, maxWidth: 780 }}>{beat.sub}</div>
      </div>
    </div>
  );
};

export const ProductTour: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bgDark, fontFamily }}>
      <AbsoluteFill style={{ background: 'radial-gradient(circle at 26% 50%, rgba(108,99,255,0.16), rgba(108,99,255,0) 46%)' }} />

      {/* persistent device frame */}
      <div
        style={{
          position: 'absolute',
          left: DEV_X,
          top: DEV_Y,
          width: DEV_W,
          height: DEV_H,
          borderRadius: 46,
          border: '5px solid rgba(124,116,255,0.45)',
          overflow: 'hidden',
          backgroundColor: '#000',
          boxShadow: '0 30px 90px rgba(0,0,0,0.6), 0 0 70px rgba(108,99,255,0.22)',
        }}
      >
        {BEATS.map((b, i) => (
          <Sequence key={i} from={Math.max(0, START[i] - T)} durationInFrames={DUR[i] + T} layout="none">
            <ScreenContent beat={b} dur={DUR[i]} />
          </Sequence>
        ))}
      </div>

      {/* caption area (right) */}
      <div style={{ position: 'absolute', left: 660, top: 0, bottom: 0, right: SAFE }}>
        {BEATS.map((b, i) => (
          <Sequence key={i} from={Math.max(0, START[i] - T)} durationInFrames={DUR[i] + T} layout="none">
            <Caption beat={b} dur={DUR[i]} />
          </Sequence>
        ))}
      </div>
    </AbsoluteFill>
  );
};
