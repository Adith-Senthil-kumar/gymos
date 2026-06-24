import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { loadFont } from '@remotion/google-fonts/Inter';
import { COLORS } from '../theme';

const { fontFamily } = loadFont('normal', { weights: ['400', '600', '700', '800'] });
export const CTA_DURATION = 115;

export const CTA: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const glow = 0.2 + 0.05 * Math.sin((frame / 30) * Math.PI);
  const logo = spring({ frame: frame - 4, fps, config: { damping: 14, stiffness: 140, mass: 0.8 } });
  const logoSc = interpolate(logo, [0, 1], [0.6, 1]);
  const logoOp = interpolate(frame, [4, 16], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const nameOp = interpolate(frame, [20, 32], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const nameY = interpolate(frame, [20, 36], [20, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const urlOp = interpolate(frame, [40, 54], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bgAmoled, fontFamily, alignItems: 'center', justifyContent: 'center' }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 44%, rgba(108,99,255,${glow}), rgba(108,99,255,0) 56%)` }} />
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Img
          src={staticFile('icon.png')}
          style={{ width: 132, height: 132, borderRadius: 30, opacity: logoOp, transform: `scale(${logoSc})`, boxShadow: '0 0 80px rgba(108,99,255,0.5)' }}
        />
        <div style={{ opacity: nameOp, transform: `translateY(${nameY}px)`, textAlign: 'center', marginTop: 44 }}>
          <div style={{ color: COLORS.white, fontWeight: 800, fontSize: 76, letterSpacing: -1 }}>Adith</div>
          <div style={{ color: COLORS.textSecondary, fontWeight: 600, fontSize: 32, marginTop: 10 }}>
            sole designer, architect &amp; developer
          </div>
        </div>
        <div style={{ opacity: urlOp, color: COLORS.brandLight, fontWeight: 700, fontSize: 32, marginTop: 40, letterSpacing: 0.5 }}>
          adith-senthil-kumar.github.io/my-portfolio
        </div>
      </div>
    </AbsoluteFill>
  );
};
