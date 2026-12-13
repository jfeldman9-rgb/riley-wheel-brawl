// Browser policy is selected once at boot. Embed hosts may opt into a profile
// through scene data without mutating global query state between restarts.
export const CLASSIC = Object.freeze({ id: 'classic', remaster: false });
export const REMASTER = Object.freeze({ id: 'remaster', remaster: true });
export function selectRules(query, fallback = REMASTER) {
  const name = query?.get('mode') || query?.get('rules');
  if (name === 'classic' || name === 'remaster') return name === 'classic' ? CLASSIC : REMASTER;
  const flag = query?.get('remaster');
  return flag === '1' ? REMASTER : flag === '0' ? CLASSIC : fallback;
}
export function sceneRules(s, data, q) {
  return selectRules(q, data?.rules === 'remaster' ? REMASTER :
    data?.rules === 'classic' ? CLASSIC : s.game?.rules || CLASSIC);
}

// Title-only link. No new gameplay actions, key listeners or touch bindings.
export function profileLink(s) {
  if (!s.game?.rules || !document.body?.appendChild || !location.href) return;
  const link = document.createElement('a'), url = new URL(location.href);
  const next = s.rules.remaster ? 'classic' : 'remaster';
  url.searchParams.set('mode', next);
  for (const key of ['demo','autostart','skip','rules','remaster']) url.searchParams.delete(key);
  link.textContent = s.rules.remaster ? 'REMASTER  ·  Play Classic' : 'CLASSIC  ·  Play Remaster';
  link.href = url.href;
  link.style.cssText = 'position:fixed;top:max(6px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:5;padding:9px 14px;background:#111725ea;color:#ffe4ac;border:1px solid #ac8857;border-radius:5px;font:600 12px system-ui;white-space:nowrap;touch-action:manipulation';
  link.addEventListener('click', () => { url.searchParams.set('stage', s.titleSel || s.stageNo); link.href = url.href; });
  document.body.appendChild(link);
  s.events.once('shutdown', () => link.remove());
  return link;
}
