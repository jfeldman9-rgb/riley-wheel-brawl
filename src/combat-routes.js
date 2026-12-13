// A route belongs to one swing, never to a projectile from an earlier cast.
export function confirmSwing(r, attack) {
  if (r.atk !== attack || r.state !== attack.anim) return;
  if (r.state === 'combo3') r.cleanFinish = true;
  if (r.state === 'combo2' && !r.route) {
    r.route = { until: r.st + .14, facing: r.facing, cast: false, reverse: false };
  }
}

export function chooseRoute(r, input, frame) {
  const p = r.route;
  if (!p || r.state !== 'combo2') return;
  // A held animation frame can cross the deadline. Honour only choices
  // sampled on time, then commit them on the first legal post-active pose.
  if (r.st <= p.until + 1e-6) {
    if (input.take('special')) p.cast = true;
    if (r.next && input.x * p.facing < -.5) p.reverse = true;
  }
  if (frame <= r.atk.active[0]) return;
  if (p.cast) {
    const kind = r.scene.powers.castKind(r);
    if (kind) return kind;
  }
  if (p.reverse) return 'back';
}

// One body per finisher. Sweep the travel interval so a long frame cannot
// skip an object. Existing throws retain their own multi-target rules.
export function beginLaunch(s, e, swing) {
  if (swing.launched || e.T?.boss || e.circleMember || !e.alive || e.state !== 'down' ||
      !e.vx || !(e.vz > 0)) return;
  swing.launched = true;
  if (s.remix.stats) s.remix.stats.launches++;
  s.remix.launches.push({ body: e, x: e.x, dir: Math.sign(e.vx), t: 0, swing });
}

export function updateLaunches(s, dt) {
  const list = s.remix.launches;
  for (let i = list.length - 1; i >= 0; --i) {
    const a = list[i], e = a.body;
    a.t += dt;
    if (!e.alive || e.gone || e.state !== 'down' || e.z <= 0 || a.t > .48) {
      list.splice(i, 1); continue;
    }
    let nearest = null, best = Infinity, prop = false;
    const reach = Math.max(0, (e.x - a.x) * a.dir) + 74;
    for (const o of s.enemies) {
      if (o === e || !o.canBeHit || o.T?.boss || o.circleMember || o.entering ||
          o.heldBy || a.swing.direct.has(o.id) || Math.abs(o.y - e.y) >= 30) continue;
      const d = (o.x - a.x) * a.dir;
      if (d >= 0 && d <= reach && d < best) { best = d; nearest = o; }
    }
    for (const b of s.barrels) {
      const d = (b.x - a.x) * a.dir;
      if (!b.broken && Math.abs(b.y - e.y) < 34 && d >= 0 && d <= reach && d < best) {
        best = d; nearest = b; prop = true;
      }
    }
    a.x = e.x;
    if (!nearest) continue;
    list.splice(i, 1);
    if (prop) s.breakBarrel(nearest, a.dir);
    else {
      a.swing.direct.add(nearest.id);
      s.hitTarget(s.riley, nearest, { kind: 'heavy', dmg: 6, down: true,
        kb: a.dir * 260, noMeter: true, secondary: true }, e);
    }
  }
}
