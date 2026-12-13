import { hudArt } from './gfx-hud.js';

// The HUD may already be live before a restart. Draw over its legacy meter
// only, after the cached sceneUpdate, and leave provider ownership intact.
export function bindCombatHud(s,state) {
  const h=s.hud;
  if(!h?.events?.on)return;
  const art=hudArt(s,h,state);
  const draw=(_at,delta=16.67)=>{
    if(h.stage!==s || !h.g?.active)return;
    if(!s.started || s.paused || s.gameOver || s.ended){art.hide();return;}
    const r=s.riley, k=s.kit, p=s.powers;
    const free=!k?.clash&&!k?.scripted&&!k?.strike&&r.alive;
    const kind=free && p.castKind(r), bale=free && r.saidin>=100 && s.canBalefire();
    art.draw(Math.min(.1,delta/1000),bale,kind);
    h.g.fillStyle(0xfbeabe,.97).fillRect(112+2.2*p.castCost(),62,2,12);
    if(kind && kind!=='fireball')h.g.fillStyle(0xfbf2bc,1).fillTriangle(95,64,104,68,95,72);
    if(!bale)h.baleT?.setAlpha(0);
    if(r.saidin>=100) {
      const button=document.getElementById('tbB');
      button?.classList.toggle('off',!bale);
      button?.classList.toggle('ready',!!bale);
    }
  };
  h.events.on('postupdate',draw);
  state.onDispose(()=>{h.events.off('postupdate',draw);art.dispose();});
}
