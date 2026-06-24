import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { TransitionSeries, linearTiming } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { Thesis } from './scenes/Thesis';
import { ProductTour, TOUR_DURATION } from './scenes/ProductTour';
import { UnderHood, UNDERHOOD_DURATION } from './scenes/UnderHood';
import { Stack, STACK_DURATION } from './scenes/Stack';
import { ThemeFlip, THEMEFLIP_DURATION } from './scenes/ThemeFlip';
import { CTA, CTA_DURATION } from './scenes/CTA';

const TR = 15; // crossfade frames
const timing = linearTiming({ durationInFrames: TR });

// 120 + 360 + 330 + 130 + 70 + 115 = 1125 ; minus 5*15 transitions = 1050 (35s)
export const Main: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: '#000000' }}>
      <Audio src={staticFile('music.m4a')} />
      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={120}>
          <Thesis />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={timing} />
        <TransitionSeries.Sequence durationInFrames={TOUR_DURATION}>
          <ProductTour />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={timing} />
        <TransitionSeries.Sequence durationInFrames={UNDERHOOD_DURATION}>
          <UnderHood />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={timing} />
        <TransitionSeries.Sequence durationInFrames={STACK_DURATION}>
          <Stack />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={timing} />
        <TransitionSeries.Sequence durationInFrames={THEMEFLIP_DURATION}>
          <ThemeFlip />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={timing} />
        <TransitionSeries.Sequence durationInFrames={CTA_DURATION}>
          <CTA />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </AbsoluteFill>
  );
};
