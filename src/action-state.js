import { PAD_MAP } from './input.js';

const specialPad = Object.keys(PAD_MAP).find(id => PAD_MAP[id] === 'special');
export function specialHeld(input) {
  return !!(input?.held?.special || input?.touchHeld?.special ||
    (input?.padId != null && input.padPrev?.[specialPad]));
}

// A tap is worth 250 ms or its continuous duration, whichever is longer.
// Credit the floor at the edge. Don't add held frames again until it expires.
export function clashInput(c, input, dt) {
  const pressed = !!input?.take?.('special');
  const down = specialHeld(input);
  const changed = c.pad != null && c.pad !== input?.padId;
  c.pad = input?.padId;
  if (changed && !input?.held?.special && !input?.touchHeld?.special) c.waitRelease = down;
  if (c.waitRelease || !down && !pressed) {
    c.waitRelease = down;
    c.hold = 0;
    c.wasHeld = down;
    return;
  }
  if (pressed && !c.wasHeld) {
    c.presses++;
    c.hold = 0;
    c.push += .25;
  }
  c.wasHeld = down;
  if (down) {
    const t = c.hold || 0;
    c.hold = t + dt;
    c.push += Math.max(0, c.hold - .25) - Math.max(0, t - .25);
  } else c.hold = 0;
  c.push = Math.min(2, c.push);
}
