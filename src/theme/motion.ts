import { Easing } from 'react-native';

/**
 * The only place animation timings and curves are defined. Never write a raw `duration:` or
 * `Easing.out(Easing.cubic)` in a component: pick a token here. Rules and reasoning: docs/MOTION.md.
 */
export const motion = {
  /** Strong ease-out. The default for anything that enters, exits or responds to a touch. */
  ease: {
    out: Easing.bezier(0.23, 1, 0.32, 1),
    /** For things that move or morph while staying on screen. */
    inOut: Easing.bezier(0.77, 0, 0.175, 1),
    /** Sheets and drawers: fast start, long soft landing. */
    drawer: Easing.bezier(0.32, 0.72, 0, 1),
  },
  duration: {
    /** Colour, opacity and state swaps. */
    fast: 140,
    /** Small reveals, text crossfades. */
    base: 200,
    /** Rows and cards arriving. */
    enter: 320,
    /** Sheets and modals opening; closing is faster. */
    sheetOpen: 280,
    sheetClose: 200,
    /** Page pushes. */
    page: 220,
    /** The connect-to-Screens reveal. */
    reveal: 420,
    /** A highlight washing out after something arrives. */
    settle: 1000,
    /** Ambient loops (pulses, shimmer). Only while visible. */
    ambient: 900,
  },
  /** Symmetric sine for looping motion only. */
  loop: Easing.inOut(Easing.sin),
  /** Gentle spring for arrivals: a hint of overshoot, never a bounce. */
  spring: { friction: 10, tension: 130 },
  stagger: 40,
  /** Press feedback: noticeable but never a bounce. In is quick, release is a touch slower. */
  pressScale: 0.975,
  pressInMs: 90,
  pressOutMs: 160,
};
