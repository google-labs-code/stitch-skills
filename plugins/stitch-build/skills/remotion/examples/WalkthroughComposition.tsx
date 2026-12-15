import React from 'react';
import {Composition, staticFile} from 'remotion';
import {fade} from '@remotion/transitions/fade';
import {slide} from '@remotion/transitions/slide';
import {TransitionSeries, linearTiming} from '@remotion/transitions';
import {ScreenSlide} from './ScreenSlide';
import screensManifest from '../screens.json';

const TRANSITION_FRAMES = 20;

// Calculate total duration in frames. Each transition overlaps the two
// screens around it, so it shortens the video by TRANSITION_FRAMES.
const calculateDuration = () => {
  const totalSeconds = screensManifest.screens.reduce(
    (sum, screen) => sum + screen.duration,
    0
  );
  const transitionCount = Math.max(screensManifest.screens.length - 1, 0);
  return (
    totalSeconds * screensManifest.videoConfig.fps -
    transitionCount * TRANSITION_FRAMES
  );
};

export const WalkthroughComposition: React.FC = () => {
  const {fps} = screensManifest.videoConfig;

  return (
    <TransitionSeries>
      {screensManifest.screens.map((screen, index) => {
        const durationInFrames = screen.duration * fps;

        // Select transition based on screen config
        const transition =
          screen.transitionType === 'slide'
            ? slide()
            : screen.transitionType === 'zoom'
            ? fade() // Can customize with zoom effect
            : fade();

        // Sequence and Transition must be siblings directly under
        // TransitionSeries (fragments are fine). A Transition nested inside
        // a Sequence is ignored. imagePath is relative to public/, so it is
        // resolved with staticFile().
        return (
          <React.Fragment key={screen.id}>
            <TransitionSeries.Sequence durationInFrames={durationInFrames}>
              <ScreenSlide
                imageSrc={staticFile(screen.imagePath)}
                title={screen.title}
                description={screen.description}
                width={screen.width}
                height={screen.height}
              />
            </TransitionSeries.Sequence>
            {index < screensManifest.screens.length - 1 && (
              <TransitionSeries.Transition
                presentation={transition}
                timing={linearTiming({durationInFrames: TRANSITION_FRAMES})}
              />
            )}
          </React.Fragment>
        );
      })}
    </TransitionSeries>
  );
};

// Register composition
export const RemotionRoot: React.FC = () => {
  const {fps, width, height} = screensManifest.videoConfig;
  const durationInFrames = calculateDuration();

  return (
    <>
      <Composition
        id="WalkthroughComposition"
        component={WalkthroughComposition}
        durationInFrames={durationInFrames}
        fps={fps}
        width={width}
        height={height}
      />
    </>
  );
};
