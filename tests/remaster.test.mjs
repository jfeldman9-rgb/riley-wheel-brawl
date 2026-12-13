import test from 'node:test';
import assert from 'node:assert/strict';
import { stage1Simulation,withSeed } from './helpers/stage1-simulation.mjs';
import { stage8Simulation } from './helpers/stage8-harness.mjs';
import { patch } from './helpers/stage3-harness.mjs';
import { q } from '../src/config.js';
import { selectRules,sceneRules,REMASTER,CLASSIC } from '../src/rules.js';
import { STOPS,meleeExtent } from '../src/hit-outcome.js';
import { enemyCue } from '../src/threats.js';
import { mountCombatView } from '../src/weave-view.js';
import { beginLaunch,updateLaunches,chooseRoute,confirmSwing } from '../src/combat-routes.js';
import { clashInput,specialHeld } from '../src/action-state.js';
import { Lanfear } from '../src/lanfear.js';
import { Sister } from '../src/blackajah.js';
import { burnStrip,burnAge } from '../src/stage8-volley.js';
import { coverSlot,reinforcement,advanceEncounter } from '../src/encounters.js';
import { uploadSize,textureBytes,mobilePlates } from '../src/mobile-plates.js';
import { openingCast,bossReady } from '../src/phase-assets.js';
import { EventEmitter } from 'node:events';

test('browser default, explicit URL and embedded profile survive scene changes',()=>{
  assert.equal(selectRules(new URLSearchParams()),REMASTER);
  for(const name of ['mode','rules']) for(const preset of [REMASTER,CLASSIC])
    assert.equal(selectRules(new URLSearchParams([[name,preset.id]])),preset);
  assert.equal(sceneRules({game:{rules:REMASTER}},{stage:4},new URLSearchParams()),REMASTER);
  assert.equal(sceneRules({game:{rules:REMASTER}},{stage:4,rules:'classic'},new URLSearchParams()),CLASSIC);
  assert.equal(sceneRules({game:{rules:REMASTER}},{stage:4},new URLSearchParams('mode=classic')),CLASSIC);
});

function sim(n,fn,profile='remaster'){
  const saved=q.toString();
  q.set('mode',profile);q.set('story','0');q.set('call8','0');
  let h;
  try{
    h=n===8?stage8Simulation():stage1Simulation({stage:n});
    if(n!==8)patch(h.s);
    assert.equal(h.s.rules.id,profile);
    return fn(h,h.s);
  }finally{
    h?.destroy();
    for(const key of [...q.keys()])q.delete(key);
    new URLSearchParams(saved).forEach((v,k)=>q.append(k,v));
  }
}

for(const mode of ['classic','remaster'])test(mode+' ward consumption, third notch and HP credit',()=>sim(8,(h,s)=>{
  const r=s.riley,e=new Sister(s,400,610);
  e.entering=false; e.silhouette=0;
  s.enemies=[e]; r.saidin=0;
  const a={kind:'light',dmg:5};
  for(let i=0;i<3;i++){
    assert.equal(s.hitTarget(r,e,a),true);
    assert.equal(e.hp,70);
    assert.equal(e.bubble,i<2);
    if(s.remix)assert.equal(s.remix.last.kind,i===2?'break':'absorb');
  }
  const classic=mode==='classic';
  assert.equal(r.combo,classic?3:0);assert.equal(r.score,classic?150:0);assert.equal(r.saidin,classic?9:0);
  s.hitTarget(r,e,a);
  assert.equal(e.hp,65);assert.equal(r.combo,classic?4:1);
},mode));

test('a real fireball cannot farm a ward, confirm a branch or trigger the link',()=>sim(8,(h,s)=>{
  const r=s.riley,e=new Sister(s,400,610);
  e.entering=false;e.silhouette=0;s.enemies=[e];s.kit.link.enable();r.startCombo(2);
  s.hitTarget(r,e,{kind:'heavy',dmg:14,down:true,launch:420},{type:'fireball',x:320,gy:610});
  assert.equal(e.bubbleHits,0);assert.equal(r.route,null);assert.equal(r.combo,0);
  r.startCombo(3);r.x=280;r.y=610;r.facing=1;s.resolveAttack(r,r.atk);
  assert.equal(r.cleanFinish,false);assert.equal(s.kit.link.sparked,false);
}));

test('linked clean third hit earns exactly one six-point answer',()=>sim(8,(h,s)=>{
  const r=s.riley;s.zone=s.zones[0];s.kit.link.enable();r.startCombo(3);
  r.x=430;r.y=610;r.facing=1;
  const a=s.spawn('dancer','R'),b=s.spawn('dancer','L');
  for(const [e,x] of [[a,540],[b,311]])Object.assign(e,{x,y:610,entering:false,silhouette:0});
  s.enemies=[a,b];const hp=b.hp;
  s.resolveAttack(r,r.atk);s.resolveAttack(r,r.atk);
  assert.ok(r.cleanFinish);assert.equal(b.hp,hp-6);assert.equal(s.remix.stats.answers,1);
  assert.equal(s.kit.link.spark.x,b.x);
}));

for(const [key,expected] of [['special',2],['power',0],['touch',2],['keyboard',2],['padTaps',2]])
test('Lanfear input through the real frozen clash - '+key,()=>sim(8,(h,s)=>{
  h.setController(null);
  const k=s.kit,b=s.boss=new Lanfear(s,4660,630);
  b.phase=3;b.hp=200;s.enemies=[b];s.riley.x=4250;
  k.link.enable();k.beginClash(false);
  const old=navigator.getGamepads,pad={index:0,id:'pad',buttons:[],axes:[0,0]};
  try{
    for(let i=0;i<255&&k.clash;i++) {
      const pulse=i<144&&i%18<4;
      if(key==='touch'||key==='keyboard'){
        const store=key==='touch'?s.inp.touchHeld:s.inp.held;
        store.special=pulse;
        if(pulse&&i%18===0)s.inp.press('special');
      }else{
        pad.buttons[key==='power'?1:3]={pressed:key==='padTaps'?pulse:true};
        navigator.getGamepads=()=>[pad];
      }
      h.step();
    }
    const log=k.clashLog.at(-1);
    assert.equal(log.won,!!expected);assert.ok(Math.abs(log.push-expected)<1e-6);
    if(key==='special')assert.ok(Math.abs(log.t-2)<.02);
    if(key==='touch'||key==='keyboard'||key==='padTaps')assert.equal(log.presses,8);
  }finally{navigator.getGamepads=old;}
}));
test('held skip, pad replacement and disconnected pad cannot leak into a clash',()=>{
  const i={take:()=>true,padId:'a',padPrev:{3:true},touchHeld:{pad3:true}};
  const c={pad:'a',hold:0,presses:0,push:0,waitRelease:true};
  clashInput(c,i,.02);i.padId='b';clashInput(c,i,.02);assert.equal(c.push,0);
  i.padId=null;assert.equal(specialHeld(i),false);
});

for(const dir of [1,-1])test('earth and fire share time and spatial boundaries in direction '+dir,()=>{
  const a={dir,origin:dir>0?-120:1400,t:3.4};
  assert.equal(burnStrip(a,0),null);
  for(let i=0;i<75;i++){
    a.t=3.401+i*.05;
    const strip=burnStrip(a,0);
    for(let x=1;x<1280;x+=13){
      const age=burnAge(a,x);
      assert.equal(!!strip&&Math.abs(x-strip.x)<strip.width/2,age>=0&&age<1.6);
    }
  }
});

test('route accepts a real confirm, priority is legal cast then reverse then ordinary Attack',()=>{
  const a={anim:'combo2',active:[2]};
  let kind='fireball';
  const r={st:.1,atk:a,state:'combo2',next:true,facing:1,scene:{powers:{castKind:()=>kind}}};
  const input={x:-1,take:()=>true};
  confirmSwing(r,{...a});assert.equal(chooseRoute(r,input,2),undefined);
  confirmSwing(r,a);assert.equal(chooseRoute(r,input,2),undefined);
  r.st=.25;
  assert.equal(chooseRoute(r,input,3),'fireball');kind=null;assert.equal(chooseRoute(r,input,3),'back');
  r.route=null;confirmSwing(r,a);r.st+=.15;assert.equal(chooseRoute(r,input,3),undefined);
});

for(const cost of [34,17,0,28])test('confirmed cast pays live cost once at the post-active frame '+cost,()=>sim(cost===28?8:1,(h,s)=>{
  const r=s.riley;
  if(cost===28)s.kit.link.enable();
  if(cost===17||cost===0)s.powers.boost={kind:cost?'angreal':'saangreal'};
  r.saidin=70;r.startCombo(2);r.st=.11;
  let frame=2;
  Object.defineProperty(r,'fi',{get:()=>frame});
  s.resolveAttack=(att,a)=>confirmSwing(att,a);
  s.inp.press('special');s.inp.press('attack');r.attack(.016,s.inp);
  assert.equal(r.state,'combo2');assert.equal(r.saidin,70);
  frame=3;r.st=.24;r.attack(.016,s.inp);
  assert.equal(r.state,'cast');assert.equal(r.saidin,70-cost);assert.equal(r.next,false);
  assert.equal(s.fireballs.length,0);
  s.powers.boost=null;
}));

for(const dt of [1/30,1/60,1/120,.1])test('swept body hit excludes direct and boss, pays no new meter at '+dt,()=>{
  const body={id:1,x:0,y:600,z:1,vx:550,vz:300,state:'down',alive:true},contacts=[];
  const enemy=id=>({id,canBeHit:true,x:110,y:600});
  const s={remix:{launches:[]},barrels:[],enemies:[body,enemy(2),{...enemy(3),T:{boss:true}},enemy(4),enemy(5)],hitTarget:(_,e,a)=>contacts.push([e.id,a.dmg,a.noMeter])};
  const swing={direct:new Set([2])};beginLaunch(s,body,swing);beginLaunch(s,body,swing);
  for(let i=0;i<30;i++){body.x+=550*dt;updateLaunches(s,dt);}
  assert.deepEqual(contacts,[[4,6,true]]);
});

test('one dominant reaction, bounded camera and explicit punish cues',()=>sim(1,(h,s)=>{
  const m=s.remix;
  for(const kind of ['medium','finisher','light'])m.record({kind,dir:1});
  assert.equal(s.fx.hitstop,6/60);assert.equal(s.fx.slowmo,0);
  assert.equal(STOPS.light+STOPS.medium+STOPS.finisher,11);
  m.record({kind:'counter',dir:-1});assert.equal(s.fx.hitstop,9/60);
  assert.ok(Math.abs(m.recoil()[0])<=4);m.interrupt();assert.equal(m.recoil()[0],0);
  assert.deepEqual(meleeExtent({x0:20,x1:185},120),[-22,197.6]);
  const e={alive:true,type:'belal',state:'attack',hitI:3,st:.46};
  assert.equal(enemyCue(e)[0],'COUNTER');
  e.state='stunned';assert.equal(enemyCue(e)[0],'OPEN');
}));

test('cover ends on guard break, reinforcement is limited to the correct lock',()=>{
  const guard={x:450,y:610,state:'block',alive:true,type:'zealot'};
  const s={zoneI:1,zone:{},stageNo:2,wave:0,pending:[],riley:{x:100},bounds:{l:0,r:1280},enemies:[guard]};
  const archer={scene:s,x:800,cover:guard},dest={x:999,y:642};
  assert.deepEqual(coverSlot(archer,dest),{x:670,y:610});guard.state='guardbreak';
  assert.equal(coverSlot(archer,dest),dest);assert.ok(reinforcement(s,4.1));
  s.wave++;assert.ok(!reinforcement(s,5));
});

test('burned trunk clears a thorn, fire clears spores and neither effect stacks',()=>{
  const tree={x:170,y:604,zone:1,dormant:5},thorn={x:195,zone:1,burn:0};
  const state={time:2,elapsed:1,pulse(){}},s={stageNo:5,zoneI:1,kit:{blight:{trees:[tree],thorns:[thorn]}},clouds:[{x:180,y:610,r:20}],fireballs:[{x:177,gy:612}]};
  advanceEncounter(s,state,.02);assert.equal(thorn.burn,12);assert.equal(s.clouds.length,0);
  thorn.burn--;advanceEncounter(s,state,.02);assert.equal(thorn.burn,11);
});

test('static upload budget keeps logical data, restores adapter, counts mip allowance',()=>{
  const original=globalThis.HTMLImageElement,create=document.createElement;
  globalThis.HTMLImageElement=class{width=4000;height=2000;};
  document.createElement=()=>({getContext:()=>({drawImage(){}})});
  const originalUpload=function(src){this.glTextureWrappers.push(src);return src;};
  const r={gl:{},createTextureFromSource:originalUpload,glTextureWrappers:[]};
  const s={mobileNormals:true,game:{renderer:r},rules:REMASTER,events:new EventEmitter(),loadedStage:1};
  try{
    mobilePlates(s);const image=new HTMLImageElement();
    const out=r.createTextureFromSource(image);assert.equal(image.width,4000);assert.ok(out.width<4000);
    const dyn={width:128,height:128};assert.equal(r.createTextureFromSource(dyn),dyn);
    assert.ok(textureBytes(r)>out.width*out.height*4+128*128*4);
    for(let stage=1;stage<=8;stage++){
      const [w,h]=uploadSize(stage,4000,2000,90*1048576);
      assert.ok(w*h*4<=4*1048576);
    }
    s.events.emit('shutdown');assert.equal(r.createTextureFromSource,originalUpload);
  }finally{globalThis.HTMLImageElement=original;document.createElement=create;}
});

test('mobile phase transitions wait for dying actors and reject late loader completion',()=>{
  const load=new EventEmitter(),dispose=[];
  const page={pages:['chief-0'],anims:[]};
  const s={loadedStage:1,stageNo:1,rules:REMASTER,mobileNormals:true,load,cache:{json:{get:()=>page}},anims:{},textures:{exists:()=>false},remix:{onDispose:f=>dispose.push(f)},runId:1,enemies:[{type:'spear'}],pending:[],metas:{}};
  let starts=0;load.atlas=()=>{};load.start=()=>starts++;
  assert.deepEqual(openingCast(s,['riley','chief'],false),['riley']);
  assert.equal(bossReady(s),false);assert.equal(starts,0);s.enemies=[];
  assert.equal(bossReady(s),false);assert.equal(starts,1);
  s.runId++;dispose.forEach(f=>f());load.emit('complete');assert.equal(starts,1);assert.deepEqual(s.metas,{});
});

// Exercise the live world and presenter with the source-only harness. Catch
// invalid stage-specific field names and NaN draw calls before a phone run.
for(let n=1;n<=8;n++)test('Remaster stage '+n+' clears with finite presentation geometry',()=>withSeed(1,()=>sim(n,(h,s)=>{
  const fake=new Proxy({},{get:(_,method)=>(...args)=>{
    for(const x of args)if(typeof x==='number')assert.ok(Number.isFinite(x),String(method));
    return fake;
  }});
  const original=s.add;
  let view;
  try {
    s.add={graphics:()=>fake,image:()=>fake,text:()=>fake};
    view=mountCombatView(s,s.remix,false);
  }finally{s.add=original;}
  for(let i=0;i<54000&&!s.ended&&!s.gameOver;i++){
    h.step();
    if(i%5===0){view.advance(5/60);view.draw();}
  }
  assert.ok(s.ended,'stage '+n+' zone '+s.zoneI+' did not finish');
  assert.equal(s.remix.stats.circleTimeouts,0);
  if(n===8)assert.ok(s.kit.clashLog.some(c=>c.final&&c.won));
})));

for (const dest of ['back','cast','combo3']) test('actual combo2 contact and hitstop branch to '+dest,()=>sim(1,(h,s)=>{
  h.setController(null);h.step();
  const r=s.riley;
  s.zone=s.zones[0];s.zoneI=0;s.updateZones=()=>{};
  const e=s.spawn('grunt','R');Object.assign(e,{entering:false,x:r.x+130,y:r.y,cool:9});
  r.startCombo(2);
  for(let i=0;i<20 && !r.route;i++)h.step();
  assert.ok(r.route);assert.equal(s.fx.hitstop,3/60);
  if(dest==='back')s.inp.held.left=true;
  s.inp.press(dest==='cast'?'special':'attack');
  for(let i=0;i<24 && r.state==='combo2';i++)h.step();
  assert.equal(r.state,dest);
  if(dest==='cast')assert.equal(r.saidin,66);
}));
for(const dir of [1,-1])test('Chief plants, commits, hits wall and exposes the 1.25x punish '+dir,()=>sim(1,(h,s)=>{
  s.zone=s.zones[3];s.zoneI=3;
  const c=s.spawn('chief','R');
  Object.assign(c,{x:640,y:594,entering:false});
  s.riley.x=640+dir*250;s.riley.y=677;c.startCharge();c.st=.35;
  c.charging(1/60);assert.equal(c.x,640);s.riley.x=640-dir*250;
  for(let i=0;i<90&&c.state==='charge';i++){c.st+=1/60;c.charging(1/60);}
  assert.equal(c.state,'stunned');assert.equal(enemyCue(c)[0],'OPEN');
  const hp=c.hp;s.hitTarget(s.riley,c,{dmg:8,kind:'medium'});
  assert.equal(c.hp,hp-10);assert.ok(s.remix.last.punish);
}));
test('the last speech or menu press cannot replay as a combo branch',()=>sim(1,(h,s)=>{
  s.riley.startCombo(2);confirmSwing(s.riley,s.riley.atk);
  s.riley.next=true;s.setPauseReason('menu',true);
  assert.equal(s.riley.next,false);assert.equal(s.riley.route,null);
}));
test('a chant interruption opens the moving shaft and synchronizes the fog copy',()=>sim(4,(h,s)=>{
  s.zone=s.zones[0];s.zoneI=0;
  const c=s.spawn('cultist','R');c.entering=false;c.state='chant';
  c.takeHit({dmg:3},s.riley);s.remix.time+=.03;advanceEncounter(s,s.remix,.03);
  assert.equal(s.remix.moon.r,210);assert.equal(s.kit.fog.moonshafts.at(-1).r,210);
  s.remix.time+=3;advanceEncounter(s,s.remix,.03);assert.equal(s.remix.moon.r,105);
}));
test('a swinging lamp reveals a distant Gray Man, and a spent lamp does not',async()=>{
  const {grayVisible}=await import('../src/grayman.js');
  const lamp={x:500,phase:'swing'},e={x:530,y:611,age:1,scene:{remix:{},riley:{x:50,y:611},kit:{stone:{lamps:[lamp]}}}};
  assert.ok(grayVisible(e));lamp.phase='fall';assert.ok(!grayVisible(e));
});
test('the glass rehearsal is reused once as Asmodean’s first phrase',()=>sim(7,(h,s)=>{
  s.zoneI=2;s.zone=s.zones[2];s.wave=0;s.remix.zone=2;s.remix.elapsed=2;
  s.enemies=[{x:200,y:605,z:0,alive:true}];
  advanceEncounter(s,s.remix,.01);const p=s.remix.phrase;
  assert.ok(p);const notes=s.kit.notes;
  notes.step(.01,s,{alive:true,phase:1});
  assert.deepEqual(notes.pending.map(n=>n.band),p.bands);assert.equal(notes.rehearsal,null);
}));
test('a remaster charge clears on release even when two sources press together',()=>{
  let edge=true;
  const c={presses:0,push:0},i={take:()=>edge,touchHeld:{special:true},held:{special:true}};
  for(let j=0;j<10;j++)clashInput(c,i,1/60);
  assert.equal(c.presses,1);assert.equal(c.push,.25);
  edge=false;i.held.special=i.touchHeld.special=false;
  clashInput(c,i,1/60);assert.equal(c.hold,0);
});
