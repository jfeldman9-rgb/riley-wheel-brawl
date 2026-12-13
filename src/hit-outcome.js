import { beginLaunch, confirmSwing } from './combat-routes.js';

export const STOPS = Object.freeze({ light: 2, medium: 3, heavy: 5, finisher: 6,
  absorb: 1, break: 7, counter: 9, ko: 11 });
const open = new Set(['recover','staggered','guardbreak','stunned','stagger','open','tantrum','dazed','grounded']);
export const punishable = e => open.has(e.state);
export function meleeExtent(a, width) {
  const body = width * .35;
  return [a.x0 - body, a.x1 + body * .3];
}

export function resolveContact(s, att, target, a, h, src) {
  const before = target.hp, alive = target.alive, state = target.state;
  const ward = target.bubble, buckler = target.buckler, blocks = target.blocks;
  const player = att === s.riley && target !== s.riley;
  let consumed;
  s.remix.resolving++;
  try { consumed = target.takeHit(h, src || att); }
  finally { s.remix.resolving--; }
  const blocked = target.type === 'zealot' && target.blocks > blocks;
  const parried = state === 'parry' && target.state === 'riposte';
  if (!consumed && !blocked && !parried) return false;
  const damage = Math.max(0, before - Math.max(0, target.hp)) || 0;
  const broken = !!((ward && !target.bubble) || (buckler && !target.buckler) ||
    (blocked && target.state === 'guardbreak'));
  const ko = !!(alive && !target.alive);
  const counter = !broken && state !== target.state &&
    (target.state === 'stagger' || target.state === 'staggered' ||
     state === 'lunge' && target.counterUsed && target.state === 'down');
  const armor = !!(damage && state === target.state && !punishable(target) &&
    (target.armor || damage < a.dmg));
  const kind = ko ? 'ko' : broken ? 'break' : !damage ? 'absorb' :
    counter ? 'counter' : a.kind || 'medium';
  const material = ward || h.power || src?.type==='fireball' ? 'weave' : buckler || blocked || armor || parried ? 'metal' : 'body';
  const origin = src || att, dir = Math.sign(target.x - origin.x) || origin.facing || 1;
  const point = contactPoint(origin, target, a, dir);
  const result = { kind, material, damage, attempted: a.dmg, armor, broken, ko, counter,
    consumed:true, attack: a.anim || a.kind, attackId:att.attackId, punish:open.has(state),
    guarded:blocked || parried || !!ward || !!buckler,
    source: origin.type || att.type || 'riley', id: target.id, ...point, dir };
  s.remix.record(result);
  if (player) {
    s.hud.target(target);
    if (damage && !a.secondary) {
      s.riley.landedHit(a.dmg, a.noMeter);
      s.hud.combo(s.riley.combo);
      if (!src) {
        confirmSwing(att, a);
        if (att.state === 'combo3' && att.swing) beginLaunch(s, target, att.swing);
      }
    }
  }
  // Contact consumes the swing even if a guard took all of its energy.
  return true;
}

const height = { combo1: 138, combo2: 112, combo3: 176, knee: 94, back: 130,
  runkick: 116, airkick: 18 };
export function contactPoint(from, target, a, dir) {
  const reach = Math.min(Math.abs(target.x - from.x), Math.max(Math.abs(a.x0 || 0), Math.abs(a.x1 || 0)) || 110);
  const foot = target.y - (target.z || 0);
  const y = (from.gy ?? from.y ?? target.y) - (from.z || 0) - (height[a.anim] || 148);
  return { x: from.x + dir * reach, y: Math.min(foot - 30, Math.max(foot - (target.T?.boss ? 250 : 180), y)) };
}
