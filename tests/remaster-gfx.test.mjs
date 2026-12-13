import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { EventEmitter } from 'node:events';
import './helpers/stage1-simulation.mjs';
import { Stage1 } from '../src/stage1.js';
import { GFX, cadence, headroom } from '../src/gfx-budget.js';
import { localEmitter, fragmentSource } from '../src/gfx-local.js';
import { LOOKS, stageAir, multiplyTint } from '../src/gfx-stage.js';
import { braid, scars, slash, sparks } from '../src/gfx-strokes.js';
import { mountFightArt, silhouette, shadowScale } from '../src/gfx-fight.js';
import { styleRank, trailing } from '../src/gfx-hud.js';
import { crest } from '../src/threats.js';
import { bindCombatHud } from '../src/combat-hud.js';
import { frameStats } from '../src/perf.js';

function recorder(data={}) {
  const calls=[];
  const proxy=new Proxy({calls,...data},{get(obj,key){
    if(key in obj)return obj[key];
    return (...args)=>{
      for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n),key+' got '+n);
      calls.push([key,...args]);
      if(key==='setVisible')obj.visible=args[0];
      if(key==='setTexture')obj.texture={key:args[0]};
      return proxy;
    };
  }});
  return proxy;
}
const count=(o,name)=>o.calls.filter(c=>c[0]===name).length;
function setup(stageNo=1) {
  const nodes=[];
  function node(props){const n=recorder(props);nodes.push(n);return n;}
  const riley={x:290,y:630,z:0,id:1,alive:true,state:'idle',facing:1,hp:95,maxHp:100,
    sprite:{visible:true,alpha:1,texture:{key:'riley0'},frame:{name:6},x:292,y:629,depth:1630,
      originX:.49,originY:.89,scaleX:.8,scaleY:.8,flipX:true,flipY:false}};
  const s={camX:0,zoneI:0,stageNo,riley,stageDef:{title:'RHUIDEAN'},fx:{quality:0},
    started:true,lightsOn:true,enemies:[],fireballs:[],textures:{exists:()=>true},
    add:{image:(x,y,key)=>node({texture:{key}}),graphics:()=>node({}),
      shader:()=>node({renderWebGL(){}})},children:{list:[]}};
  return {nodes,s,riley};
}

test('graphics budget follows the strict perf p95 rank and recovers with hysteresis',()=>{
  const sample=cadence();
  function window(n){
    const rows=Array.from({length:GFX.window},(_,i)=>i<n?16.701:16.7);
    return [frameStats(rows).p95,rows.map(v=>sample(v)).at(-1)];
  }
  assert.deepEqual(window(5),[16.7,0]);assert.deepEqual(window(6),[16.701,1]);
  assert.equal(window(120)[1],2);assert.equal(window(16)[1],3);
  for(let i=0;i<300;i++)assert.equal(sample(null),3);
  for(let i=0;i<3;i++)assert.equal(window(0)[1],3);
  assert.equal(window(0)[1],2);
  assert.equal(sample(16,5),3);
});
test('new HUD reserves room below the GL ceiling and shader side is bounded',()=>{
  assert.equal(GFX.textureLimit,120*1024*1024);
  const edge=120*1024*1024-GFX.reserve;
  assert.equal(headroom(edge-1),true);assert.equal(headroom(edge),false);
  assert.equal(headroom(NaN),false);assert.equal(cadence()(16,0,edge),3);
  assert.ok(GFX.side**2<=192**2);
  assert.ok((468*43+148*28)*4*4/3<GFX.reserve);
});
test('graphics imports stay within the source allowance and both pre-fight gates',()=>{
  const files=readdirSync('src').filter(f=>/^gfx-.*\.js$/.test(f));
  const bytes=files.reduce((n,f)=>n+statSync('src/'+f).size,0);
  assert.ok(bytes>0&&bytes<40000);
  const pin=JSON.parse(readFileSync('tests/fixtures/stage8-bytes.json'));
  assert.equal(pin.baseline+pin.delta,pin.bytes);
  assert.ok(pin.bytes<21000000 && pin.bytes<25000000);
  for(const file of files)assert.doesNotMatch(readFileSync('src/'+file,'utf8'),
    /addParallelFilters|setRenderToTexture|\.load\.|Math\.random\(|new Audio\(|fetch\(/);
});
test('Remaster skips even forced bloom while Classic keeps the original pipeline',()=>{
  let calls=0;
  const pf={top:{addThreshold(){},addBlur(){}},blend:{}};
  const s={remix:{},cameras:{main:{filters:{internal:{addParallelFilters(){calls++;return pf;}}}}}};
  Stage1.prototype.setBloom.call(s,true);assert.equal(calls,0);
  s.remix=null;Stage1.prototype.setBloom.call(s,true);assert.equal(calls,1);
});
test('one Phaser 4 shader is reused, clamps the quad, and fails closed on lost context or draw failure',()=>{
  const {s,nodes}=setup();
  assert.equal(localEmitter(s,true),null);
  let lost=false,n=0;
  s.sys={renderer:{gl:{isContextLost:()=>lost}}};
  assert.equal(localEmitter(s,false),null);
  const cfg=[];
  s.add.shader=(...args)=>{
    cfg.push(args);
    const obj=recorder({renderWebGL(){n++;throw Error('driver');}});nodes.push(obj);return obj;
  };
  const shader=localEmitter(s,true);
  for(let i=0;i<4;i++)shader.place(2,3,2000,0x80ffff,i,293,.8,840);
  assert.equal(cfg.length,1);assert.deepEqual(cfg[0].slice(1),[0,0,192,192]);
  assert.equal(cfg[0][0].fragmentSource,fragmentSource);
  assert.doesNotMatch(fragmentSource,/sampler|texture2D|gl_FragCoord/);
  const obj=nodes[0];assert.equal(count(obj,'setScale'),4);
  assert.ok(obj.calls.filter(c=>c[0]==='setScale').every(c=>c[1]===1));
  lost=true;shader.place(0,0,100,0,1,1,1,1);assert.equal(obj.visible,false);
  lost=false;obj.renderWebGL();obj.renderWebGL();assert.equal(n,1);
  shader.place(0,0,100,0,1,1,1,1);assert.equal(obj.visible,false);
  s.add.shader=()=>{throw Error('unsupported');};assert.equal(localEmitter(s,true),null);
});

for(let stage=1;stage<=8;stage++)test('grade '+stage+' affects streamed plates once and leaves fighters alone',()=>{
  const {s,nodes}=setup(stage);
  const a=recorder({tintTopLeft:0xffffff,tintTopRight:0xffffff,tintBottomLeft:0xffffff,
    tintBottomRight:0xffffff,texture:{key:stage<4?'mid'+stage:'bg'+stage+'mid'}}),b=recorder({texture:{key:'riley0'}});
  s.children.list=[a,b];
  const air=stageAir(s,LOOKS[stage],false);
  air.draw(1,0);air.draw(1.1,1);s.zoneI++;air.draw(2,2);
  assert.equal(count(a,'setTint'),1);assert.equal(count(b,'setTint'),0);
  assert.equal(a.calls[0][1],LOOKS[stage].sky);
  a.texture.key+='2';s.zoneI++;air.draw(3,3);assert.equal(count(a,'setTint'),2);
  assert.equal(multiplyTint(0xffffff,LOOKS[stage].street),LOOKS[stage].street);
  air.hide();assert.equal(nodes.some(n=>n.visible===true),false);
});
test('swing contour mirrors around the pivot and impact fans follow strike direction',()=>{
  const l=recorder(),r=recorder();
  for(const dir of [-1,1]){
    const g=dir===1?r:l;
    slash(g,{name:'back',x:500,y:640,dir},.45,0);
    sparks(g,{x:500,y:600,color:0xffcc00,big:true,dir},.35,0);
  }
  const mirror=g=>g.calls.filter(c=>c[0]==='fillTriangle');
  const a=mirror(l),b=mirror(r);assert.ok(a.length>20);
  for(let i=0;i<a.length;i++)for(let j=1;j<=6;j++)
    assert.ok(Math.abs(j%2?a[i][j]+b[i][j]-1000:a[i][j]-b[i][j])<1e-8);
  assert.ok(shadowScale(0)>shadowScale(120)&&shadowScale(400)>0);
});
test('braided and reduced paths still terminate at the same endpoints, even on vertical links',()=>{
  for(const level of [0,1,2,3]){
    const g=recorder();braid(g,330,600,330,180,0xffffff,-.6,25,level);
    assert.ok(count(g,'strokePath')>=2);
    for(let i=0;i<g.calls.length;i++)if(g.calls[i][0]==='strokePath')
      assert.deepEqual(g.calls[i-1],['lineTo',330,180]);
    const n=g.calls.length;braid(g,1,2,1,2,0,0);assert.equal(g.calls.length,n);
  }
});
test('world decals evict oldest, cull by camera page and stay cached across unchanged frames',()=>{
  const g=recorder(),ring=scars(g);
  for(let i=0;i<40;i++)ring.add(100+i,610,'wood');
  ring.draw(0);assert.equal(count(g,'fillEllipse'),GFX.marks);
  assert.ok(g.calls.filter(c=>c[0]==='fillEllipse').every(c=>c[1]>=128));
  const n=g.calls.length;ring.draw(30);assert.equal(g.calls.length,n);
  ring.draw(3000);assert.equal(count(g,'fillEllipse'),GFX.marks);
  ring.add(3190,650,'weave');ring.draw(3000);assert.equal(count(g,'fillEllipse'),GFX.marks+2);
});
test('silhouettes require FILL, preserve frame + pivot and skip disguised actors',()=>{
  const {riley:r}=setup(),image=recorder({texture:{key:'dot'}});
  assert.equal(silhouette(image,r,1,2,3,.5),false);
  const old=Phaser.TintModes;
  try {
    Phaser.TintModes={FILL:1};
    assert.equal(silhouette(image,r,1,2,3,.5),true);
    assert.deepEqual(image.calls.slice(0,2),[['setTexture','riley0',6],['setOrigin',.49,.89]]);
    assert.equal(count(image,'setTintMode'),1);
    for(const state of [{type:'fadecopy'},{isCopy:true},{silhouette:.4},{entering:true}])
      assert.equal(silhouette(image,{...r,...state},1,2,3,.5),false);
    r.sprite.alpha=.24;assert.equal(silhouette(image,r,1,2,3,.5),false);
  } finally {Phaser.TintModes=old;}
});
test('bounded display objects handle launches, boss, linked shots and clash with no new images',()=>{
  const {s,nodes,riley}=setup(8), old=Phaser.TintModes;
  try {
    Phaser.TintModes={FILL:1};s.sys={renderer:{gl:{}}};
    const state={launches:[],clashPoint:700};
    const art=mountFightArt(s,state,false), fixed=nodes.length;
    riley.state='combo3';riley.attackFrame=true;riley.attackId=1;
    s.boss={...riley,id:4,x:660,state:'great'};s.enemies=[s.boss];
    state.launches.push({body:s.boss,dir:1});
    art.impact({x:340,y:520,dir:1,id:4,material:'metal'},0xefffff,true);
    art.draw(0);s.fireballs=[{x:630,y:510,linked:true}];
    for(let i=0;i<80;i++){art.advance(1/60);art.draw(i/60);}
    s.kit={clash:{t:.1}};art.draw(1.5);
    assert.equal(nodes.length,fixed);
    assert.equal(nodes.filter(x=>count(x,'setUniform')).length,1);
    art.clear();assert.ok(nodes.every(n=>n.visible!==true||count(n,'clear')>0));
  } finally{Phaser.TintModes=old;}
});
test('guard, ward, open, armor and counter have distinct shape paths',()=>{
  const shapes=new Set();
  for(const kind of ['GUARD','WARD','OPEN','COUNTER','WINDUP']){
    const g=recorder();crest(g,250,310,kind,.65,0xadaaff,['GUARD','WARD'].includes(kind),
      kind==='COUNTER',kind==='WINDUP');
    shapes.add(g.calls.map(c=>c[0]).join(','));
  }
  assert.equal(shapes.size,5);
});
test('lag chips drain after a delay, reset on heal or target change, and ranks follow the combo',()=>{
  const lag=trailing(),e={hp:90,maxHp:100};
  assert.equal(lag(e,.1),.9);e.hp=40;
  assert.equal(lag(e,.1),.9);lag(e,.1);assert.ok(lag(e,.1)<.9);
  e.hp=65;assert.equal(lag(e,.1),.65);assert.equal(lag({...e,hp:12},.1),.12);
  assert.deepEqual([0,2,5,9,15,24].map(styleRank),['','D','C','B','A','S']);
});
test('HUD defers banners for captions, reuses text and detaches its listener',()=>{
  const {s,riley}=setup(7),labels=[];
  let dispose;
  s.powers={castCost:()=>34,castKind:()=>false};
  riley.saidin=5;riley.combo=7;
  const h=s.hud={events:new EventEmitter(),stage:s,g:recorder({active:true}),comboHold:1,
    comboT:{alpha:1},capT:1,add:{text(){const o=recorder({scene:true});labels.push(o);return o;}}};
  bindCombatHud(s,{onDispose:f=>{dispose=f;}});
  const tick=()=>h.events.emit('postupdate',10,16);
  tick();assert.equal(labels.length,1);h.capT=0;tick();tick();
  assert.equal(labels.length,2);assert.equal(count(labels[0],'setText'),1);
  h.boss={hp:60,maxHp:100,phase:2};h.bossName={alpha:1};h.bossShown=1;
  tick();assert.equal(labels[1].visible,false);
  s.paused=true;tick();assert.equal(labels[0].visible,false);
  dispose();assert.equal(h.events.listenerCount('postupdate'),0);
  assert.ok(labels.every(l=>count(l,'destroy')===1));
});

test('scene shutdown releases private quad allocations and preserves shared renderer resources',()=>{
  const events=new EventEmitter(), calls=[];
  const shared={},buffer={},vao={destroy(){calls.push('vao');}};
  const renderer={gl:{},glBufferWrappers:[shared,buffer],glVAOWrappers:[shared,vao],
    deleteBuffer(b){assert.equal(b,buffer);this.glBufferWrappers.pop();calls.push('buffer');}};
  const programManager={programs:{fx:{vao}},getCurrentProgramSuite(){calls.push('compile');}};
  const quad=recorder({once:events.once.bind(events),renderNode:{renderer,programManager,vertexBufferLayout:{buffer}}});
  const s={sys:{renderer},add:{shader:()=>quad}};
  assert.ok(localEmitter(s,true));
  assert.deepEqual(calls,['compile']);
  events.emit('destroy');events.emit('destroy');
  assert.deepEqual(calls,['compile','vao','buffer']);
  assert.deepEqual(renderer.glBufferWrappers,[shared]);assert.deepEqual(renderer.glVAOWrappers,[shared]);
});
test('reduced motion suppresses the custom pass, hit bursts and afterimages but retains grounding',()=>{
  const {s,nodes,riley}=setup();
  s.sys={renderer:{gl:{}}};
  s.add.shader=()=>assert.fail('reduced motion should never create a quad');
  riley.attackFrame=true;riley.state='combo3';riley.attackId=3;
  const art=mountFightArt(s,{launches:[]},true);
  art.impact({x:364,y:530,material:'weave',dir:1},0xffd431,true);
  art.draw(0);
  assert.ok(nodes.some(n=>n.texture?.key==='shadow'&&n.visible===true));
  assert.ok(nodes.every(n=>!count(n,'setUniform')&&!count(n,'setTintMode')));
  const ellipses=nodes.reduce((v,n)=>v+count(n,'fillEllipse'),0);
  assert.equal(ellipses,2);
});
test('companion shadow follows only the live linked pose and never survives the clash',()=>{
  const {s,nodes}=setup(8);
  const c={x:234,y:628,z:20};
  s.kit={link:{enabled:true,companion:c},view:{fx:new Map([['twinkle',{visible:true,alpha:1}]])}};
  const art=mountFightArt(s,{launches:[],clashPoint:632},false);
  const shadows=()=>nodes.filter(n=>n.texture?.key==='shadow'&&n.visible===true);
  art.draw(.2);assert.equal(shadows().length,2);
  s.kit.clash={t:.2};art.draw(.3);assert.equal(shadows().length,1);
});
