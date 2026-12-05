// Overlays for the footage demo: drawn on a transparent page over build/base.mp4.
// Shots named "none" have no function here, so only the footage + captions show.
import { T, theme, kinetic, pill, ep, ease, g } from '/reelkit/player/bold.js';
theme('ocean');
export default {
  title: { captions: false, draw: s => pill('REELKIT', 540, 400, { size: 40, o: ep(s.t, 0, .3) })
    + kinetic(s, { y: 860, max: 150, accent: ['footage.'], accentStyle: 'underline', stroke: 'rgba(0,0,0,.85)' }) },
  outro: s => g(pill('OVERLAY', 540, 400, { size: 40, fill: T.accent2 }), { o: ep(s.t, 0, .3), y: (1 - ease.expo(Math.min(1, s.t / .4))) * -40 }),
};
