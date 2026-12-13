import { mountFightArt } from './gfx-fight.js';
import { braid } from './gfx-strokes.js';
import { combatCue } from './audio.js';
import { STOPS } from './hit-outcome.js';
import { HINTS } from './encounters.js';
import { drawThreats } from './threats.js';
import { clamp } from './config.js';
import { bandY } from './stage7-street.js';

const palette={metal:0xffe6a6,glass:0xc4fbff,wood:0xdf9757,body:0xffbd74,weave:0x82d8ff};
const silver=0x90dcff, gold=0xffcf68, violet=0xd2a6ff;

export function mountCombatView(s,state,quiet) {
  const art=mountFightArt(s,state,quiet);
  let level=0;
  function thread(g,x,y,u,v,color,t,bend){
    braid(g,x,y,u,v,color,t,bend,quiet?2:level);
  }
  const marks=s.add.graphics().setDepth(1980), g=s.add.graphics().setDepth(3990);
  const light=s.add.image(0,0,'glow').setBlendMode('ADD').setDepth(998).setVisible(false);
  const label=size=>s.add.text(0,0,'',{fontFamily:'system-ui',fontSize:size+'px',fontStyle:'bold',
    color:'#fff5de',stroke:'#10131e',strokeThickness:5}).setDepth(4110).setOrigin(.5).setVisible(false);
  const cue=label(18), hint=label(20);
  const pool=Array.from({length:64},()=>({life:0}));
  let seed=17, time=0, warning, lastClash, lastBeat, lastPhrase, flash=0, arc;
  const roll=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function burst(x,y,m,d,count) {
    art.debris(x,y,m,d);
    if(quiet || !Number.isFinite(x+y)) return;
    const cap=s.fx.quality>=4||level>=2?12:s.fx.quality>=2||level?32:64;
    for(let i=0;i<cap&&count>0;i++) {
      const p=pool[i]; if(p.life>0) continue;
      count--;
      p.life=.13+roll()*.23; p.x=x; p.y=y;
      p.vx=d*(80+roll()*440); p.vy=-360+roll()*460; p.color=palette[m]||gold;
      p.size=m==='wood'?5:m==='glass'||m==='weave'?3:2;
    }
  }
  function impact(h) {
    const n=STOPS[h.kind]||3;
    combatCue(h.material,h.kind,n);
    if(!Number.isFinite(h.x+h.y))return;
    art.impact(h,palette[h.material]||gold,n>=5);
    if(h.kind==='absorb'||h.broken) arc={...h,until:time+.17};
    burst(h.x,h.y,h.material,h.dir,Math.min(14,n*2));
    if(quiet||s.fx.quality>=4) return;
    const L=s.fx.hitLight;
    if (L && s.lightsOn) {
      L.x=h.x; L.y=h.y+40; L.intensity=Math.min(1.8,.48+n*.15); L.radius=115+n*12;
    }
    flash=.15;
    light.setTint(palette[h.material]||gold).setPosition(h.x,h.y+72).setDisplaySize(160+n*12,58);
  }
  function advance(dt) {
    art.advance(dt);
    time+=dt; flash-=dt;
    for(const p of pool) if(p.life>0) {
      p.life-=dt; p.vy+=1180*dt; p.x+=p.vx*dt; p.y+=p.vy*dt;
    }
  }
  function clear() {
    art.clear();
    g.clear(); marks.clear(); light.setVisible(false); hint.setVisible(false); cue.setVisible(false);
    for(const p of pool)p.life=0;
    flash=0; arc=null; warning=null;
  }
  function draw() {
    const k=s.kit,r=s.riley;
    if(!s.started||s.paused||s.gameOver||s.ended||k?.outro||k?.strike||s.cutscene||k?.scripted&&!k.clash){
      clear();return;
    }
    level=art.draw(time);
    marks.clear(); g.clear();
    light.setVisible(flash>0).setAlpha(Math.max(0,flash*3));
    if(k?.clash){
      hint.setVisible(false); cue.setVisible(false);
      const x=state.clashPoint, a=k.clash.push/2;
      if(Number.isFinite(x)) {
        g.fillStyle(0x14192b,.9).fillCircle(x,498,26);
        g.lineStyle(5,silver,1).beginPath().arc(x,498,22,-1.57,6.28*a-1.57).strokePath();
        thread(g,r.x,510,x,520,silver,k.clash.t*2,8);
        thread(g,s.boss.x,510,x,520,violet,k.clash.t*2,-9);
      }
      if(lastClash!==a) { combatCue('weave','clash',a); lastClash=a; }
      return;
    }
    const focus=drawThreats(s,marks,state);
    cue.setVisible(!!focus);
    if(focus) {
      cue.setText(focus.kind).setPosition(clamp(focus.x,s.camX+68,s.camX+1212),focus.y-21);
      const off=focus.e.x<s.camX||focus.e.x>s.camX+1280;
      if(off && warning!==focus.e) combatCue('metal','warning');
      warning=off?focus.e:null;
    } else warning=null;
    const line=state.time<state.hintUntil&&HINTS[s.stageNo]?.[s.zoneI];
    hint.setVisible(!!line);
    if(line) hint.setText(line).setPosition(s.camX+640,156);
    for(const p of pool) if(p.life>0)
      g.lineStyle(p.size,p.color,Math.min(1,p.life*9)).lineBetween(p.x,p.y,p.x-p.vx*.025,p.y-p.vy*.025);
    if(arc && arc.until>time){
      const a=arc.dir>0?Math.PI:0, f=1-(arc.until-time)/.17;
      for(const d of [-1,1])g.lineStyle(4,palette[arc.material],1-f).beginPath()
        .arc(arc.x+arc.dir*25,arc.y+d*(arc.broken?f*32:0),36,a+d*.02,a+d*1.12,d<0).strokePath();
    }
    const t=quiet?.5:time*2;
    for(const f of s.fireballs)thread(g,f.x-f.dir*118,f.y+10,f.x,f.y,f.linked?silver:gold,t,15);
    if(s.beam) {
      const B=s.beam;
      thread(g,B.x0,B.y,B.x0+B.dir*B.len,B.y,silver,t,8);
    }
    if (s.boss?.dispelT>0) {
      const b=s.boss;
      g.lineStyle(3,silver,.85).beginPath().arc(b.x,b.y-6,42,-1.57,6.28*b.dispelT/4-1.57).strokePath();
    }
    if(s.boss?.state==='tether')thread(g,r.x,r.y-105,s.boss.x,s.boss.y-148,violet,t,52);
    if(state.moon && s.zone && !s.zone.boss) {
      const m=state.moon;
      thread(g,m.x-65,185,m.x,m.y,silver,t*.4,-18);
      g.lineStyle(2,silver,.65).strokeEllipse(m.x,m.y,m.r*2,54);
    }
    if(k?.arena?.oak?.open && s.boss?.state==='tether'){
      const oak=k.arena.oak;
      thread(g,oak.x,oak.y-30,r.x,r.y-85,0x9dfaaf,t,26);
    }
    if(k?.notes) {
      for(const n of k.notes.notes)if(n.gold&&!n.counterUsed)
        thread(g,n.x-(n.dir||1)*90,bandY(n.band)-95,n.x,bandY(n.band)-95,gold,t);
      const beat=k.notes.pending[0];
      if((beat&&beat!==lastBeat)||(state.phrase&&state.phrase.index!==lastPhrase))combatCue('glass','beat');
      lastBeat=beat;lastPhrase=state.phrase?.index;
    }
    for(const c of s.carts) {
      const u=Math.min(1,c.t/c.T);
      marks.lineStyle(3,gold,.87).beginPath().arc(c.tx,c.ty,28,-1.57,u*6.28-1.57).strokePath();
    }
    if(k?.circle && s.zoneI===2&&!k.circle.done)
      for(const e of s.enemies)if(e.alive&&e.circleMember&&e.bubble)
        thread(g,e.x,e.y-108,3730,504,e.anchor?gold:violet,t*.55,65);
    if(k?.link?.enabled) {
      const c=k.link.companion, p=k.link.spark, y=c.y-c.z-78;
      thread(g,c.x,y,r.x,r.y-r.z-94,silver,t,12);
      if(level<2&&!quiet)thread(g,r.x,r.y-r.z-94,c.x,y,0xf6c4ff,t*.7,-15);
      if(p?.until>k.clock)thread(g,c.x,y,p.x,p.y-120,silver,1-(p.until-k.clock)*4,68);
    }
  }
  return { impact,burst,advance,clear,draw };
}
