import { clamp } from './config.js';
import { safeStripWidth } from './stage4-hazards.js';
import { PHRASES, NOTES } from './stage7-notes.js';
import { bandY } from './stage7-street.js';
import { strikeRiley } from './stage6-hurt.js';

export const HINTS = [
  null, ['TWO KICKS   /   FINISH, REVERSE OR CAST', 'TURN THE FLANK', 'SEND THEM THROUGH THE BARRELS', 'BAIT THE CHARGE INTO THE WALL'],
  ['BREAK THE SHIELD LINE', 'PULL THE BOW OUT OF COVER', 'LURE THEM UNDER A BEAM', 'WAIT OUT HIS PARRY'],
  ['WATCH THE ROOFS', 'KEEP MOVING', 'LEAD THEM INTO THE TILES', 'HIT AS THE SHADOW RETURNS'],
  ['STAY IN THE LIGHT', 'BREAK A CHANT FOR MOONLIGHT', 'CROSS BETWEEN THE SHAFTS', 'LIGHT BREAKS THE CROON'],
  ['BURN A PATH', 'FIRE CLEARS SPORES', 'IGNITE THE SEEPS', 'CUT THE TETHER OR REACH THE OAK'],
  ['TURN THE NET ON THEM', 'LIGHT REVEALS THE GRAY MAN', 'DROP A LAMP WITH FIRE', 'READ THE FOURTH SWING'],
  ['WATCH THE WIND', 'BREAK THEIR FORMATION', 'FOUR BEATS   /   BAIT THE GLASS', 'RETURN THE GOLD NOTE'],
  ['FIND THE CLEAR LANE', 'DRAW THEM INTO THE WAVE', 'THREE KICKS BREAK A WARD', 'MEET THE GREAT WEAVE HEAD-ON']
];

// Early release of the existing second wave only. No parallel spawn queue,
// no new enemies and no alternate zone-clear path.
export function reinforcement(s, elapsed) {
  if (s.zoneI !== 1 || s.wave !== 0 || s.pending.length || !s.zone || s.riley.grabbedBy) return false;
  if (s.stageNo === 2) return elapsed > 4 && s.enemies.some(e => e.alive && e.type === 'zealot');
  if (s.stageNo !== 3) return false;
  const mid = (s.zone.l + s.zone.r) / 2;
  return elapsed > 2 && (s.riley.x >= mid || s.enemies.some(e => e.alive && !e.entering && e.x < mid));
}

export function arrangeSpawn(s, e) {
  if (s.stageNo === 1 && s.zoneI === 0 && s.wave === 0) e.y = 608;
  if (s.stageNo === 2 && e.type === 'archer') {
    const guard = s.enemies.find(o => o.type === 'zealot' && o.alive &&
      Math.sign(o.x-s.riley.x)===Math.sign(e.x-s.riley.x));
    if (guard) { e.y = guard.y; e.cover = guard; }
  }
  if (s.stageNo === 3 && e.state === 'dropin') e.roofMark = true;
}

export function coverSlot(e, desired) {
  const guard = e.cover;
  if (!guard?.alive || guard.entering || !['approach','block'].includes(guard.state)) return desired;
  const dir = Math.sign(guard.x - e.scene.riley.x);
  if (!dir || dir !== Math.sign(e.x - e.scene.riley.x)) return desired;
  return { x: clamp(guard.x + dir * 220, e.scene.bounds.l + 80, e.scene.bounds.r - 80), y: guard.y };
}

export function scatterCart(s, x, y) {
  for (const e of s.enemies) if (e.type === 'hound' && e.canBeHit &&
    Math.abs(x - e.x) < 120 && Math.abs(y - e.y) < 44 && e.z < 80)
    e.takeHit({ dmg: 14, kind: 'heavy', down: true, kb: 320, launch: 300 }, { x });
}

// The original shafts are permanent. The extra shaft crosses the street.
// If withdrawing it closes the last exit, leave it until the fog recedes.
function moonCrossing(s, state, dt) {
  const k = s.kit;
  if (!k.fog || !s.zone || s.zone.boss) return;
  let shaft = state.moon;
  if (!shaft) {
    shaft = state.moon = { x: s.riley.x, y: 630, r: 105 };
    k.shafts.push(shaft);
    k.fog.setMoonshafts(k.shafts);
  }
  const prior = shaft.x, size = shaft.r;
  const goal = s.zone.l + 640 + Math.sin(state.time * .56) * 425;
  shaft.x += clamp(goal - shaft.x, -dt * 130, dt * 130);
  shaft.r = state.lightUntil > state.time ? 210 : 105;
  if (k.fog.tendrils.length && safeStripWidth(k.fog.tendrils, k.shafts, s.riley) < 200) {
    shaft.x = prior; shaft.r = size;
  }
  Object.assign(k.fog.moonshafts[k.fog.moonshafts.length - 1], shaft);
}

function clearGrowth(s, state) {
  const b = s.kit.blight;
  for (const t of b.trees) {
    if (t.zone !== s.zoneI || t.dormant < 4 || t.pathOpen) continue;
    t.pathOpen = true;
    const near = b.thorns.filter(a => a.zone === s.zoneI)
      .sort((a, b) => Math.abs(a.x - t.x) - Math.abs(b.x - t.x))[0];
    if (near) near.burn = Math.max(near.burn, 12);
    state.pulse(t.x,t.y,'weave');
  }
  for (let i = s.clouds.length - 1; i >= 0; i--) {
    const c = s.clouds[i];
    if (s.fireballs.some(f => Math.hypot(f.x - c.x, f.gy - c.y) < c.r + 40)) {
      s.clouds.splice(i,1);
      state.pulse(c.x,c.y,'weave');
    }
  }
}

function glassPhrase(s, state, dt) {
  if (s.zoneI !== 2 || !s.zone || !s.riley.alive) { state.phrase = null; return; }
  if (!state.phrase && !state.played && state.elapsed >= 1 && s.wave >= 0 &&
      !s.riley.grabbedBy && s.enemies.some(e=>e.alive&&!e.entering) &&
      !s.kit.street.ring && s.kit.street.t > 3.2) {
    state.played = true;
    const bands = PHRASES[Math.floor(Math.random()*PHRASES.length)];
    state.phrase = { x: s.riley.x, bands, age: 0, index: 0 };
    s.kit.notes.rehearsal = bands;
  }
  const p = state.phrase;
  if (!p) return;
  p.age += dt;
  if (p.age < (p.index + 2) * NOTES.beat) return;
  const y = bandY(p.bands[p.index++]);
  const inside = a => Math.abs(a.x - p.x) < 72 && Math.abs(a.y - y) < 22 && a.z < 30;
  for (const e of s.enemies) if (e.canBeHit && inside(e))
    e.takeHit({ dmg: 12, down: true, hazard: true }, p);
  if (inside(s.riley) && !s.riley.grabbedBy) strikeRiley(s, 6, { source: 'street.echo', fromX: p.x });
  state.pulse(p.x,y,'glass');
  if (p.index === 4) state.phrase = null;
}

export function advanceEncounter(s, state, dt) {
  if (s.zoneI !== state.zone) {
    state.zone = s.zoneI;
    state.elapsed = 0;
    state.hintUntil = state.time + 2.4;
  }
  state.elapsed += dt;
  if (!s.kit || s.kit.scripted || s.kit.outro) return;
  if (s.stageNo === 4) moonCrossing(s, state, dt);
  if (s.stageNo === 5) clearGrowth(s, state);
  if (s.stageNo === 7) glassPhrase(s, state, dt);
}
