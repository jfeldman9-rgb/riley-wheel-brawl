import { GFX } from './gfx-budget.js';

// Sky grade, street grade, key, bounce, particles, drift in world units/sec.
// The grade multiplies the original four corner tints once per plate.
function look(sky, street, key, bounce, air, dx, dy) {
  return Object.freeze({sky,street,key,bounce,air,dx,dy});
}
export const LOOKS=Object.freeze([null,
  look(0xb6ceff,0xffe5d3,0xff8238,0x85c9ff,'cinder', 44,-92),
  look(0xabc6eb,0xe1f6ff,0xffb561,0x98caff,'rain',-155,570),
  look(0xffdae0,0xd4d1fa,0xffbb77,0xb58fff,'dust',-46,30),
  look(0xb1c6e8,0xcbf8ed,0xb8ffed,0x859eff,'mist',53,-17),
  look(0xd2e4ad,0xe2ffd7,0xc8f575,0x68cba1,'spore',24,-46),
  look(0xa8bfee,0xd3ddff,0xffa452,0x85e7ff,'storm',-280,780),
  look(0xffe3c4,0xffedce,0xffc060,0x97f9ff,'glass',221,-29),
  look(0xc3b9f7,0xf7dbeb,0x7adbff,0xcc82ff,'ash',-91,62)
]);

export function multiplyTint(a,b) {
  return (Math.round((a>>16&255)*(b>>16&255)/255)<<16) |
    (Math.round((a>>8&255)*(b>>8&255)/255)<<8) | Math.round((a&255)*(b&255)/255);
}
const plate=/^(?:bg[4-8]|s[4-8])?(?:far|mid|floor)/i;
const wrap=(v,n)=>v-Math.floor(v/n)*n;

export function stageAir(s,p,quiet) {
  const graded=new WeakMap();
  const near=s.add.graphics().setDepth(1940), far=s.add.graphics().setDepth(842);
  // Shared, generated soft sprites. These add zero texture uploads.
  const pool=()=>s.add.image(0,0,'dust').setBlendMode('ADD').setVisible(false);
  const shaft=pool().setDepth(805).setRotation(-.39);
  const floor=pool().setDepth(808);
  const hearth=pool().setDepth(807);
  const wet=p.air==='rain'||p.air==='storm';
  let sweep=0, lastZone=-2;
  const light={x:0,y:0,color:p.key,fire:false,bolt:false};
  function grade(){
    // Streaming can reuse an Image with a new texture. Retain the initial
    // colour so a handoff cannot multiply the previous grade again.
    const list=s.children?.list;
    if(!list)return;
    for(const o of list) {
      const key=o.texture?.key;
      if(!key || !plate.test(key) || !o.setTint)continue;
      let a=graded.get(o);
      if(a?.key===key)continue;
      if(!a) a={tl:o.tintTopLeft??0xffffff,tr:o.tintTopRight??0xffffff,
        bl:o.tintBottomLeft??0xffffff,br:o.tintBottomRight??0xffffff};
      const top=key.includes('floor')?p.street:p.sky;
      o.setTint(multiplyTint(a.tl,top),multiplyTint(a.tr,top),
        multiplyTint(a.bl,p.street),multiplyTint(a.br,p.street));
      a.key=key; graded.set(o,a);
    }
  }
  function hide(){
    near.clear();far.clear();shaft.setVisible(false);floor.setVisible(false);hearth.setVisible(false);
  }
  function draw(t,level){
    if(--sweep<=0||lastZone!==s.zoneI) { grade(); sweep=30; lastZone=s.zoneI; }
    far.clear(); near.clear();
    const cam=s.camX, x=cam+wrap(318+s.stageNo*197-cam*.57,1690)-205;
    const moon=s.zone?.boss?null:s.remix?.moon;
    const mx=moon?.x??x, my=moon?.y??(604+24*Math.cos(x*.004));
    const drift=quiet?0:t;
    const flash=wet && level<2 && !quiet && drift%8.6>8.29 ?
      Math.sin((drift%8.6-8.29)*Math.PI/.31):0;
    const flicker=.82+.11*Math.sin(drift*9)+.07*Math.sin(drift*21);
    const lit=s.lightsOn!==false;
    const cold=moon?0xb8f4ff:p.bounce;
    shaft.setVisible(lit&&level<2).setTint(cold).setPosition(mx-98,my-247)
      .setDisplaySize(135,619).setAlpha(.13+flash*.28);
    floor.setVisible(lit).setTint(cold).setPosition(mx,my)
      .setDisplaySize(moon?moon.r*2+54:332,wet?79:114).setAlpha(moon?.42:.24+flash*.19);
    let fire, dist=750;
    for(const f of s.fires||[]) {
      const d=Math.abs(f.x-s.riley.x);
      if(f.visible!==false&&d<dist&&f.x>cam-60&&f.x<cam+1340&&f.intensity>0){ dist=d; fire=f; }
    }
    const fx=fire?.x??(cam+wrap(1080-cam*.78,1490)-90);
    const fy=fire?.y??(wet?437:524);
    hearth.setVisible(lit&&level<3).setTint(p.key).setPosition(fx,fy)
      .setDisplaySize(fire?258:310,fire?245:126).setAlpha(flicker*(fire?.47:.18));
    light.x=flash>0?mx-130:fire?fx:mx;
    light.y=flash>0?254:fire?fy:my;
    light.color=fire&&!flash?p.key:cold;
    light.fire=!!fire; light.bolt=flash>0;
    if(flash>0) {
      far.lineStyle(2,0xdcfaff,.85*flash).beginPath().moveTo(mx-156,121)
        .lineTo(mx-118,206).lineTo(mx-140,194).lineTo(mx-107,271)
        .lineTo(mx-124,261).lineTo(mx-90,347).strokePath();
    }
    if(quiet||level>=3)return light;
    const n=level===2?9:level===1?21:GFX.motes;
    for(let i=0;i<n;i++) {
      const close=(i&3)===0, g=close?near:far, seed=i*2.39996;
      const z=close?1.16:.46+.17*(i%3);
      const phase=seed+drift*z;
      const u=wrap(293*i+67+(t*p.dx-cam)*z,1410)-60;
      const v=wrap(157*i+t*p.dy*z+Math.sin(phase)*15,735);
      const ax=cam+u, ay=v-15;
      const a=(close?.6:.39)*Math.min(1,v/75,(735-v)/85);
      if(wet) {
        g.lineStyle(close?1.8:1,cold,a).lineBetween(ax,ay,ax+z*8,ay-z*24);
        if(ay>570&&i%2)g.lineBetween(ax-8,ay,ax+8,ay-2);
      } else if(p.air==='mist') {
        if(i%3===0)g.lineStyle(2,p.key,a*.64).beginPath().moveTo(ax,440+v*.19)
          .lineTo(ax+22,436+v*.19).lineTo(ax+59,437+v*.19+5*Math.sin(phase)).strokePath();
      } else if(p.air==='glass' && i%4===0){
        const size=2+Math.pow(Math.cos(phase),12)*9;
        g.fillStyle(cold,a+.15).fillTriangle(ax-size,ay,ax+size,ay,ax,ay+2)
          .fillTriangle(ax,ay-size,ax+2,ay,ax,ay+size);
      } else {
        const col=p.air==='ash'?(i%4?0xe8cef5:0xff9357):p.key;
        const span=p.air==='glass'?14:p.air==='dust'?2:4;
        g.lineStyle(close?3:1.7,col,a*(.76+.24*Math.sin(phase*4)))
          .lineBetween(ax,ay,ax+z*span,ay+(p.air==='glass'?0:4*z*Math.cos(phase)));
      }
    }
    return light;
  }
  return {draw,hide};
}
