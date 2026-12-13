import { meleeExtent, punishable } from './hit-outcome.js';
import { clamp } from './config.js';
import { bandY8 } from './stage8-allies.js';

const EMPTY = [];
const DARK = 0x1a1019, DANGER = 0xff7549, COUNTER = 0xffd469, OPEN = 0xa9f9cc;
const timings = [.55, .48, .48, .6];
export function enemyCue(e) {
  const state = e.state, t = e.st || 0;
  if (!e.alive || e.entering || e.silhouette > 0 || e.beat || e.volleyHold) return;
  if(e.inParry?.())return ['COUNTER',1];
  if(e.overdrawn&&!e.surgeUsed)return ['OPEN',1];
  if(e.type==='grayman'&&state==='lunge'&&!e.counterUsed)return ['COUNTER',t/.26];
  if(e.type==='grayman'&&state==='attack')return ['WINDUP',t/.6];
  if(e.type==='wiseone'&&state==='attack')return ['BREAK',t/1.2];
  if(e.type==='stonedog'&&!e.buckler&&state!=='attack'&&state!=='lunge')return ['OPEN',(e.openUntil-e.scene.kit.clock)/1.8];
  if(e.type==='stonedog'&&state==='lunge')return ['MOVE',1];
  if (e.type==='sister' && state==='attack') return ['MOVE',t/.8];
  if (e.bubble && (!e.circleMember || e.anchor)) return ['WARD', (3 - e.bubbleHits) / 3];
  if (e.buckler && state !== 'attack') return ['GUARD', (3 - e.blocks) / 3];
  if (e.type === 'sister' && e.anchor && !e.bubble)
    return ['OPEN', (e.openUntil - e.scene.kit.clock) / 3];
  if (punishable(e) || state === 'reels' || state === 'counter_down') return ['OPEN', 1];
  if (state === 'parry') return ['WAIT', 1];
  if (state === 'charge') return ['MOVE', e.type === 'chief' ? t / .36 : 1];
  if (state === 'shoot') return ['MOVE', e.fi / 4];
  if (state === 'tether') return [t < .4 ? 'WINDUP' : t < .8 ? 'COUNTER' : 'BREAK', t / .8];
  if (state === 'blinkin' && (e.fi === 2 || e.fi === 3)) return ['COUNTER', 1];
  if (state === 'croon') return ['LIGHT', t / 2.5];
  if (state === 'great') return [e.scene.powers?.castKind(e.scene.riley)==='fireball'?'MEET':'MOVE', t / 1.6];
  if (state === 'grab_tell' || state === 'kiss_tell') return ['MOVE', t / .6];
  if (state === 'swoop_tell' || state === 'rushup' || state === 'chargeup' ||
      state === 'tell' || state === 'chant' || state === 'dropin') return ['WINDUP', t];
  if (state === 'channel') return ['BREAK', t / (e.type==='belal'?1.5:1.8)];
  if (state === 'attack' && e.type === 'belal') {
    const remaining = timings[e.hitI] - t;
    if (remaining <= 0) return;
    return [e.hitI === 3 ? (remaining <= .18 ? 'COUNTER' : 'FOURTH') : 'WINDUP', t / timings[e.hitI]];
  }
  const a = e.atk;
  if ((state === 'attack' || state === 'sweep') && a?.active?.length) {
    if (e.fi > a.active[a.active.length - 1]) return;
    return ['WINDUP', e.fi / Math.max(1, a.active[0])];
  }
  if (state === 'attack') return ['WINDUP', t / (e.type === 'sister' ? .8 : .5)];
  if (e.type === 'zealot' && (state === 'block' || state === 'approach')) return ['GUARD', (3-e.blocks)/3];
}

export function tellBox(g, x, y, w, h, f, col = DANGER) {
  if (![x, y, w, h, f].every(Number.isFinite)) return;
  const u = clamp(f,0,1), left = x - w/2, top = y - h/2;
  g.fillStyle(col,.05+.08*u).fillRect(left,top,w,h);
  g.lineStyle(4,DARK,.78).strokeRect(left,top,w,h);
  g.lineStyle(2,col,.89).strokeRect(left,top,w,h);
  g.fillStyle(col,.95).fillRect(x - w*u/2,top+h-3,w*u,3);
  for (let i=left+8; i<left+w-6; i+=42) g.lineBetween(i-5,top+6,i+5,top+1);
}

// Shape and position communicate state even without colour. The teeth
// converge on the strike. Guard plates empty one segment per real block.
export function crest(g,x,y,kind,f,color,guard,chance,armor) {
  g.fillStyle(DARK,.96).fillRect(x-32,y-6,64,12)
    .fillTriangle(x-32,y-6,x-39,y,x-32,y+6)
    .fillTriangle(x+32,y-6,x+39,y,x+32,y+6);
  if(guard) {
    for(let i=0;i<3;i++) {
      const u=x+21*(i-1);
      g.fillStyle(color,i<Math.round(f*3)?1:.19).fillRect(u-9,y-4,18,7)
        .fillTriangle(u-9,y+3,u+9,y+3,u,y+9);
      if(kind==='WARD')g.lineStyle(2,color,.91).beginPath().arc(u,y,10,3.39,6.02).strokePath();
    }
    return;
  }
  g.fillStyle(color,1).fillRect(x-30*f,y-3,60*f,6);
  for(let side=-1;side<=1;side+=2) {
    const u=x+side*(36-30*f);
    if(armor)g.lineStyle(3,0xb9d9ff,1).beginPath().moveTo(x+side*21,y-9)
      .lineTo(x+side*34,y-9).lineTo(x+side*42,y).lineTo(x+side*34,y+9).strokePath();
    if(chance)g.lineStyle(3,color,1).beginPath().moveTo(x+side*17,y+7)
      .lineTo(x+side*7,y+16).lineTo(x,y+10).strokePath();
    else if(kind==='OPEN') {
      const a=side===1?0:Math.PI;
      g.lineStyle(3,color,1).beginPath().arc(x,y,14,a-1.18,a+1.18).strokePath();
    } else g.fillStyle(color,1).fillTriangle(u-side*4,y+8,u+side*5,y+8,u-side*4,y+15);
  }
}

export function drawThreats(s, g, state) {
  const k=s.kit, r=s.riley, mid=s.camX+640;
  let focus=null, weight=-Infinity;
  for (const e of s.enemies) {
    const cue = enemyCue(e);
    if (!cue || !Number.isFinite(e.x + e.y)) continue;
    const [kind,raw]=cue, f=clamp(raw || 0,0,1), guard=kind==='GUARD'||kind==='WARD',
      chance=kind==='COUNTER'||kind==='FOURTH'||kind==='MEET'||kind==='BREAK';
    const color=guard?0x99d8ff:kind==='OPEN'?OPEN:chance?COUNTER:DANGER;
    const x=clamp(e.x,s.camX+28,s.camX+1252), y=Math.max(170,e.y-(e.z||0)-(e.T?.boss?312:238));
    const value=(chance?5:kind==='MOVE'?4:kind==='OPEN'||e.anchor?3:guard?1:2)-Math.abs(e.x-r.x)/1400;
    if (value>weight) { weight=value; focus={kind,x,y,color,e}; }
    crest(g,x,y,kind,f,color,guard,chance,e.armor&&kind==='WINDUP');
    if (x!==e.x) {
      const d=Math.sign(e.x-x);
      g.fillStyle(color,1).fillTriangle(x+18*d,y-20,x,y-27,x,y-13);
    }
    if (kind==='OPEN' && e.anchor)
      g.lineStyle(3,OPEN,1).beginPath().arc(x,y,20,-1.57,6.28*f-1.57).strokePath();
    if (kind==='WINDUP' && e.atk?.active?.length && ['sweep','attack'].includes(e.state)) {
      const [a,b]=meleeExtent(e.atk,r.def.shadowW);
      tellBox(g,e.x+(a+b)/2*e.facing,e.y,b-a,68,f);
    }
    if(e.type==='belal'&&e.state==='attack')
      tellBox(g,e.x,e.y,352,72,f,kind==='COUNTER'?COUNTER:DANGER);
    if(e.type==='grayman'&&e.state==='attack')
      tellBox(g,e.x+160*e.facing,e.y,320,72,f);
    if(e.type==='stonedog'&&e.state==='attack')
      tellBox(g,e.x+189*e.facing,e.y,548,60,f);
    if(e.state==='grab_tell'&&Number.isFinite(e.grabY))
      tellBox(g,e.x+195*e.grabDir,e.grabY,560,56,f);
    if(e.type==='sister'&&e.state==='attack')tellBox(g,mid,e.aimY,1280,56,f);
    if (e.state==='charge'||e.state==='chargeup'||e.state==='shoot') {
      const edge=s.camX+(e.facing>0?1280:0);
      tellBox(g,(e.x+edge)/2,e.y,Math.abs(edge-e.x),e.state==='shoot'?48:68,f);
    }
    if (e.state==='dropin') tellBox(g,e.x,e.y,105,40,f);
  }
  for (const c of s.carts) tellBox(g,c.tx,c.ty,240,88,c.t/c.T);
  for (const p of s.patches) if(p.t<6.5)tellBox(g,p.x,p.y,160,52,1-p.t/6.5);
  for (const b of k?.beams || EMPTY) if (b.hurts&&!b.landed) tellBox(g,b.x,b.y,240,52,b.t);
  for (const t of k?.tiles || EMPTY)
    for(const i of t.bands)tellBox(g,t.x??mid,bandY8(i),t.x==null?1280:120,39,t.t/.9);
  for (const t of k?.towers?.towers || EMPTY) if (t.phase==='tell'&&!t.harmless)
    tellBox(g,t.x,t.along&&t.band?(t.band[0]+t.band[1])/2:631,t.width,t.along?39:118,t.t/1.6);
  for (const t of k?.blight?.trees || EMPTY) if (t.lashed) tellBox(g,t.x,bandY8(t.band),600,39,t.st/1.1);
  for (const p of s.spores || EMPTY) g.lineStyle(2,DANGER,.9).strokeCircle(p.tx,p.ty,p.r);
  for (const n of k?.stone?.nets || EMPTY) if(n.phase==='tell')tellBox(g,n.x,bandY8(n.band),400,39,n.t);
  for (const n of k?.stone?.lamps || EMPTY) if(n.phase==='swing')
    g.lineStyle(3,DANGER,.8).strokeCircle(n.x,n.y,80);
  for (const n of k?.stone?.lines || EMPTY) if(n.phase==='tell')tellBox(g,mid,bandY8(n.band),1280,39,n.t/1.2);
  const ring=k?.street?.ring;
  if(ring)tellBox(g,ring.x,ring.y,144,48,ring.t/1.1);
  const oak=k?.arena?.oak;
  if(oak?.open)g.lineStyle(3,OPEN,.8).strokeCircle(oak.x,oak.y,oak.r);
  for(const thorn of k?.blight?.thorns||EMPTY) if(thorn.zone===s.zoneI&&thorn.burn>0)
    g.lineStyle(3,OPEN,.85).lineBetween(thorn.x-thorn.w/2,bandY8(thorn.band),thorn.x+thorn.w/2,bandY8(thorn.band));
  const p=state.phrase;
  if (p) for(let i=p.index;i<4;i++) {
    const y=bandY8(p.bands[i]);
    g.fillStyle(COUNTER,i===p.index?1:.4).fillCircle(p.x-50+i*32,y,5);
    if (i===p.index) tellBox(g,p.x,y,144,44,p.age/.625-i);
  }
  for (const n of k?.notes?.pending || EMPTY) if(n.fire-k.notes.clock<=.625)
    tellBox(g,mid,bandY8(n.band),1280,36,1-(n.fire-k.notes.clock)/.625,n.gold?COUNTER:DANGER);
  for (const n of k?.arena?.stars || EMPTY) if(!n.counterUsed)tellBox(g,n.x,n.y,140,60,n.t/.9);
  for (const t of k?.arena?.tells || EMPTY) if(t.kind==='great')
    tellBox(g,t.x,bandY8(t.band),240,80,t.t/t.tell,COUNTER);
  for(const b of k?.bursts || EMPTY) if(!b.counterUsed)tellBox(g,b.x,b.y,144,60,b.t);
  for(const b of k?.arena?.balls||EMPTY) if(b.kind==='great'&&!b.counterUsed)
    tellBox(g,b.x,b.y,160,80,1,COUNTER);
  const whip=k?.circle?.whip;
  if(whip&&!whip.counterUsed)tellBox(g,mid,bandY8(whip.band),1280,39,whip.t);
  const wave=k?.volley?.active;
  if(wave?.t<3)for(let i=0;i<3;i++){
    if(i===wave.safe)g.lineStyle(3,OPEN,1).lineBetween(mid-560,bandY8(i),mid+560,bandY8(i));
    else tellBox(g,mid,bandY8(i),1280,39,wave.t/3);
  }
  if(wave?.t>=3)for(let i=0;i<3;i++)if(i!==wave.safe)tellBox(g,wave.x,bandY8(i),280,39,1);
  return focus;
}
