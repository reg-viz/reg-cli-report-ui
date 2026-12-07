import { globalStyle, keyframes, style } from '@vanilla-extract/css';

// The arc is a circle of this radius in the SVG's own units; the viewBox grows with the stroke
// width so that the keyframes below stay in fixed units whatever the spinner's size.
export const RADIUS = 20;

// The timing of the Material spinner react-md-spinner drew, kept so the spinner looks the same.
const ARC_DURATION = 1333;
const ARC_MIN = 10;
const ARC_MAX = 280;
const TURN_PER_HALF = 135;
const ROOT_DURATION = (360 * ARC_DURATION) / 306;
const EASING = 'cubic-bezier(.4, 0, .2, 1)';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

const circumference = 2 * Math.PI * RADIUS;
const length = (degree: number) => (degree / 360) * circumference;

// Centers an arc of `degree` on 12 o'clock; a circle's stroke starts at 3 o'clock.
const arcAt = (degree: number) => ({
  strokeDasharray: `${length(degree)} ${circumference - length(degree)}`,
  strokeDashoffset: length(degree) / 2 + circumference / 4,
});

const rootRotate = keyframes({
  to: { transform: 'rotate(360deg)' },
});

const layerSteps: Record<string, { transform: string }> = {};
for (let i = 1; i <= 8; i++) {
  layerSteps[`${i * 12.5}%`] = { transform: `rotate(${i * TURN_PER_HALF}deg)` };
}
const layerRotate = keyframes(layerSteps);

const arcResize = keyframes({
  '0%': arcAt(ARC_MIN),
  '50%': arcAt(ARC_MAX),
  '100%': arcAt(ARC_MIN),
});

export const root = style({
  display: 'inline-block',
  position: 'relative',
  verticalAlign: 'middle',
  fontSize: 0,
  animation: `${rootRotate} ${ROOT_DURATION}ms linear infinite`,
  '@media': { [REDUCED_MOTION]: { animation: 'none' } },
});

export const layer = style({
  display: 'block',
  width: '100%',
  height: '100%',
  animation: `${layerRotate} ${ARC_DURATION * 4}ms ${EASING} infinite`,
  '@media': { [REDUCED_MOTION]: { animation: 'none' } },
});

export const svg = style({
  display: 'block',
  width: '100%',
  height: '100%',
  overflow: 'visible',
});

export const arc = style({
  fill: 'none',
  animation: `${arcResize} ${ARC_DURATION}ms ${EASING} infinite`,
  // Held at its longest: the first frame is a 10° dot that hardly reads as a spinner.
  '@media': { [REDUCED_MOTION]: { animation: 'none', ...arcAt(ARC_MAX) } },
});

// The arc animates stroke-dasharray, which the compositor cannot run, so a running spinner costs
// a style recalculation on the main thread in every frame, even where nobody can see it.
export const paused = style({});

globalStyle(`${paused}, ${paused} *`, {
  animationPlayState: 'paused',
});
