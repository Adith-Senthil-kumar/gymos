import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { loadFont } from '@remotion/google-fonts/Inter';
import { COLORS } from '../theme';

const { fontFamily } = loadFont('normal', { weights: ['600', '700', '800'] });
export const THEMEFLIP_DURATION = 70;

const DEV_W = 408;
const DEV_H = 896;

export const ThemeFlip: React.FC = () => {
  const frame = useCurrentFrame();
  const lightOp = interpolate(frame, [0, 20, 26], [1, 1, 0], { extrapolateRight: 'clamp' });
  const darkOp = interpolate(frame, [20, 26, 44, 50], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const amoledOp = interpolate(frame, [44, 50], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const active = frame < 23 ? 0 : frame < 46 ? 1 : 2;
  const labels = ['Light', 'Dark', 'AMOLED'];

  const layer = (src: string, opacity: number) => (
    <Img src={staticFile(src)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity }} />
  );

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bgDark, fontFamily, alignItems: 'center', justifyContent: 'center' }}>
      <div
        style={{
          width: DEV_W,
          height: DEV_H,
          borderRadius: 46,
          overflow: 'hidden',
          border: '5px solid rgba(124,116,255,0.45)',
          backgroundColor: '#000',
          boxShadow: '0 30px 90px rgba(0,0,0,0.6), 0 0 70px rgba(108,99,255,0.22)',
          position: 'relative',
        }}
      >
        {layer('home-light.jpg', lightOp)}
        {layer('home-dark.jpg', darkOp)}
        {layer('home-amoled.png', amoledOp)}
      </div>
      <div style={{ display: 'flex', gap: 34, marginTop: 40 }}>
        {labels.map((l, i) => (
          <div
            key={l}
            style={{
              color: i === active ? COLORS.brandLight : COLORS.textMuted,
              fontWeight: 800,
              fontSize: 32,
              letterSpacing: 1,
            }}
          >
            {l}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
