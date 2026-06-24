import { Composition } from 'remotion';
import { Main } from './Main';
import { ProductTour, TOUR_DURATION } from './scenes/ProductTour';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="GymOS"
        component={Main}
        durationInFrames={TOUR_DURATION + 690}
        fps={30}
        width={1920}
        height={1080}
      />
      {/* isolated scene previews */}
      <Composition
        id="Scene2"
        component={ProductTour}
        durationInFrames={TOUR_DURATION}
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
};
