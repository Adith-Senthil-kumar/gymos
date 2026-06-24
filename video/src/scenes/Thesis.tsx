import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { loadFont } from '@remotion/google-fonts/Inter';
import { COLORS, SAFE } from '../theme';

const { fontFamily } = loadFont('normal', { weights: ['400', '600', '700', '800'] });

/** Scene 1 — Thesis hook (0–4s). Problem beat → "needs none of them" → logo + tagline. */
export const Thesis: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const glow = 0.2 + 0.06 * Math.sin((frame / 30) * Math.PI);

  // beat 1 — the problem
  const b1Op = Math.min(
    interpolate(frame, [0, 14], [0, 1], { extrapolateRight: 'clamp' }),
    interpolate(frame, [44, 56], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
  );
  const b1Y = interpolate(frame, [0, 14], [24, 0], { extrapolateRight: 'clamp' });

  // beat 2 — the thesis (spring in at f56)
  const b2 = spring({ frame: frame - 56, fps, config: { damping: 16, stiffness: 120, mass: 0.9 } });
  const b2Op = interpolate(frame, [56, 66], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const b2Y = interpolate(b2, [0, 1], [28, 0]);

  // logo (spring at f80) + tagline (fade at f96)
  const lg = spring({ frame: frame - 80, fps, config: { damping: 14, stiffness: 140, mass: 0.8 } });
  const lgScale = interpolate(lg, [0, 1], [0.5, 1]);
  const lgOp = interpolate(frame, [80, 92], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const subOp = interpolate(frame, [96, 110], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bgAmoled, fontFamily }}>
      <AbsoluteFill
        style={{ background: `radial-gradient(circle at 50% 40%, rgba(108,99,255,${glow}), rgba(108,99,255,0) 58%)` }}
      />

      {/* beat 1 */}
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', padding: SAFE, opacity: b1Op }}>
        <div
          style={{
            transform: `translateY(${b1Y}px)`,
            textAlign: 'center',
            color: COLORS.text,
            fontWeight: 600,
            fontSize: 58,
            lineHeight: 1.32,
            maxWidth: 1520,
          }}
        >
          Most fitness apps need an account,
          <br />a subscription, and a signal.
        </div>
      </AbsoluteFill>

      {/* reveal group (fixed slots → no reflow) */}
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', padding: SAFE }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 30 }}>
          <div style={{ height: 150, display: 'flex', alignItems: 'center' }}>
            <Img
              src={staticFile('icon.png')}
              style={{
                width: 150,
                height: 150,
                borderRadius: 34,
                opacity: lgOp,
                transform: `scale(${lgScale})`,
                boxShadow: '0 0 90px rgba(108,99,255,0.55)',
              }}
            />
          </div>
          <div
            style={{
              opacity: b2Op,
              transform: `translateY(${b2Y}px)`,
              textAlign: 'center',
              color: COLORS.white,
              fontWeight: 800,
              fontSize: 92,
              letterSpacing: -1,
            }}
          >
            GymOS needs <span style={{ color: COLORS.brandLight }}>none</span> of them.
          </div>
          <div
            style={{
              opacity: subOp,
              color: COLORS.textSecondary,
              fontWeight: 600,
              fontSize: 32,
              letterSpacing: 2,
            }}
          >
            Offline-first · on-device SQLite · account-free
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
