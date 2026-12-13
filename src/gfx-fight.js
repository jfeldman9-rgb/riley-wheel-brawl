import { GFX, cadence } from './gfx-budget.js';
import { localEmitter } from './gfx-local.js';
import { LOOKS, stageAir } from './gfx-stage.js';
import { scars, slash, sparks } from './gfx-strokes.js';
import { perf } from './perf.js';

const ICE=0x89e6ff, VIOLET=0xd088ff, EMBER=0xff9a47;
const poses=new Set(['combo1','combo2','combo3','back','runkick','airkick','knee']);
const moving=new Set(['run','runkick','airkick','combo3','back','balefire','cast']);

export function shadowScale(z) {
  return Math.max(.27,1-Math.max(0,z)/265);
}
function visible(a) {
  return a?.alive && !a.isCopy && a.type!=='fadecopy' && a.sprite?.visible!==false && a.sprite?.active!==false &&
    !(a.silhouette>0) && !(a.sprite?.alpha<.76) && !a.entering && Number.isFinite(a.x+a.y);
}

// Only reproduce the opaque shape of the current frame. A backend without
// FILL support never gets a duplicate image. Preserve the animation pivot.
export function silhouette(img,a,color,dx,dy,alpha,front=false) {
  const sp=a?.sprite, fill=globalThis.Phaser?.TintModes?.FILL;
  if(fill==null || !img?.setTintMode || !visible(a) || !sp?.texture?.key ||
     !sp.frame || sp.isCropped || !Number.isFinite(sp.scaleX+sp.scaleY+sp.x+sp.y+sp.depth))return false;
  const key=sp.texture.key, frame=sp.frame.name;
  if(img.texture?.key!==key || img.frame?.name!==frame)img.setTexture(key,frame);
  img.setOrigin(sp.originX,sp.originY).setScale(sp.scaleX,sp.scaleY).setFlipX(sp.flipX)
    .setFlipY(sp.flipY).setRotation(sp.rotation||0).setPosition(sp.x+dx,sp.y+dy)
    .setDepth(sp.depth+(front?.1:-.2)).setTint(color).setTintMode(fill)
    .setAlpha(alpha*(sp.alpha??1)).setVisible(true);
  return true;
}

export function mountFightArt(s,state,quiet) {
  const palette=LOOKS[s.stageNo]||LOOKS[1], air=stageAir(s,palette,quiet);
  const marks=s.add.graphics().setDepth(850), floor=scars(marks);
  const fight=s.add.graphics().setDepth(1960);
  const halo=s.add.image(0,0,'dust').setBlendMode('ADD').setVisible(false);
  const quad=localEmitter(s,!quiet&&state.shader!==false);
  const cadenceLevel=cadence(), burned=new WeakSet();
  // Keep companion lighting attached to the same world-space pose as
  // the stage-owned Twinkle Toes image, including jumps and scene handoffs.
  const companion={alive:true,def:{shadowW:82},z:0};
  const canFill=s.sys?.renderer?.gl && globalThis.Phaser?.TintModes?.FILL!=null;
  const images=(n,key)=>Array.from({length:n},()=>s.add.image(0,0,key).setVisible(false));
  const rims=images(canFill?GFX.rims:0,'dot');
  const contacts=images(GFX.contacts,'shadow');
  const echoes=images(canFill&&!quiet?GFX.echoes:0,'dot').map(img=>({img,until:0}));
  let next=0, sampleAt=0, swing, hit, previousZ=0, land=0, level=0, t=0;
  const release=img=>{
    img.setVisible(false);
    if(img.texture?.key!=='dot')img.setTexture('dot');
  };
  function impact(h,color,big){
    hit={x:h.x,y:h.y,dir:h.dir||1,id:h.id,color,big,start:t,weave:h.material==='weave'};
    if(big||hit.weave) {
      const actor=h.id===s.riley.id?s.riley:s.enemies.find(e=>e.id===h.id);
      floor.add(h.x,actor?.y??(h.y+122),h.material,hit.dir);
    }
  }
  function debris(x,y,material,d) {
    if(material==='wood'||material==='glass') floor.add(x,y+(material==='wood'?50:0),material,d);
  }
  function echo(a,color,dir) {
    const e=echoes[next++%echoes.length];
    if(silhouette(e.img,a,color,-dir*9,0,.32))e.until=t+.135;
  }
  function ghosts(r) {
    for(const e of echoes) {
      if(e.until===0)continue;
      if(level>1 || t>=e.until || !s.textures.exists(e.img.texture.key)) {
        e.until=0; release(e.img);
      } else e.img.setAlpha(.32*((e.until-t)/.135)**2);
    }
    if(!echoes.length||level>1||t<sampleAt)return;
    sampleAt=t+(level?.076:.049);
    if(moving.has(r.state))echo(r,r.state==='cast'||r.state==='balefire'?ICE:palette.bounce,r.facing);
    const launch=state.launches[0];
    if(launch&&level===0)echo(launch.body,palette.key,launch.dir);
  }
  function actorLight(l,r,b) {
    let ri=0, ci=0;
    const flash=hit&&t-hit.start<.089&&!quiet;
    const f=s.fireballs[0];
    function ground(a) {
      if(!visible(a)||a.x<s.camX-128||a.x>s.camX+1408||a.shadow?.visible===false)return;
      const z=a.z||0;
      const k=shadowScale(z), width=a.def?.shadowW||106;
      if(ci<contacts.length) {
        const press=a===r?Math.max(0,land-t)*5:0;
        contacts[ci++].setPosition(a.x+Math.sign(a.x-l.x)*Math.min(28,z*.12),a.y+3)
          .setDisplaySize(width*(.68+press)*k,(13+z*.045)*k)
          .setDepth(901).setAlpha(.89*k).setVisible(true);
      }
      const struck=flash&&(hit.id==null?a===r:a.id===hit.id);
      if(ri>=rims.length || level===3 || (!struck&&a!==b&&a!==r&&level>=1))return;
      const cast=s.kit?.link?.enabled&&(a===r||a===companion);
      const close=f&&Math.abs(f.x-a.x)<230&&Math.abs(f.y-a.y+112)<180;
      const keyX=close?f.x:l.x;
      const color=struck?0xfff9e7:close?(f.linked?ICE:EMBER):cast?ICE:
        a===b&&s.stageNo===8?VIOLET:l.color;
      const dx=struck?0:(a.x<keyX?2.7:-2.7);
      if(silhouette(rims[ri],a,color,dx,struck?0:-1.6,
        struck?.57:cast?.9:.42+.42*Math.max(0,1-Math.abs(a.x-keyX)/510),struck))ri++;
    }
    ground(r);
    if(b)ground(b);
    const link=s.kit?.link;
    if(link?.enabled&&!s.kit.clash){
      const c=link.companion;
      companion.x=c.x;companion.y=c.y;companion.z=c.z;
      companion.sprite=s.kit.view?.fx?.get?.('twinkle');
      if(companion.sprite)ground(companion);
    }
    for(const e of s.enemies)if(e!==b)ground(e);
    for(;ci<contacts.length;ci++)contacts[ci].setVisible(false);
    for(;ri<rims.length;ri++)if(rims[ri].visible)release(rims[ri]);
  }
  function source(x,y,size,color,mode,clock,depth,strength) {
    if(!Number.isFinite(x+y+size+clock) || x<s.camX-160||x>s.camX+1440)return;
    halo.setTint(color).setDepth(depth).setPosition(x,y).setDisplaySize(size,size)
      .setAlpha(.53*strength).setVisible(true);
    if(level===0)quad?.place(x,y,size,color,mode,clock,strength,depth+.05);
  }
  function magic(l,k,r,b) {
    halo.setVisible(false);quad?.hide();
    if(s.lightsOn===false)return;
    if(k?.clash) {
      source(state.clashPoint,520,170,ICE,0,k.clash.t,1945,.95);return;
    }
    const f=s.fireballs[0];
    if(hit?.weave&&t-hit.start<.17)
      source(hit.x,hit.y,140,hit.color,0,t,1950,1-(t-hit.start)/.17);
    else if(s.beam) source(s.beam.x0,s.beam.y,174,ICE,0,t,1950,.96);
    else if(f) source(f.x,f.y,122,f.linked?ICE:EMBER,f.linked?0:1,t,1950,.91);
    else if(k?.link?.spark?.until>k?.clock) {
      const a=k.link.spark;
      source(a.x,a.y-120,156,ICE,0,t,1950,.89);
    } else if(l.bolt)source(l.x,l.y,192,l.color,2,t,840,.85);
    else if(visible(b)&&!b.copies?.length&&b.state!=='defeated') {
      const spell=b.state==='great'||b.state==='channel'||b.state==='tether';
      const phase=b.phase||1;
      source(b.x,b.y-(b.z||0)-132,spell?192:174,s.stageNo===8?VIOLET:palette.key,
        spell?0:3,t,995,spell?.94:.42+Math.min(3,phase)*.1);
    } else if(r.state==='cast'||r.state==='balefire')
      source(r.x+r.facing*72,r.y-132,125,ICE,0,t,1950,.8);
    else if(l.fire&&level<2)source(l.x,l.y,136,EMBER,1,t,835,.64);
  }
  function draw(clock) {
    const r=s.riley,b=s.boss,k=s.kit;
    level=cadenceLevel(perf.lastSampleMs,s.fx.quality,s.textureBudget?.current);
    const l=air.draw(clock,level);
    if(s.patches?.length)for(const p of s.patches)if(!burned.has(p)) {
      burned.add(p);floor.add(p.x,p.y,'weave');
    }
    marks.setVisible(true);floor.draw(s.camX);
    fight.clear();
    if(previousZ>0&&r.z===0&&!quiet)land=t+.125;
    previousZ=r.z;
    actorLight(l,r,b); magic(l,k,r,b);
    if(k?.clash){
      for(const e of echoes)if(e.until){release(e.img);e.until=0;}
      return level;
    }
    ghosts(r);
    if(!quiet&&r.attackFrame&&poses.has(r.state)&&swing?.id!==r.attackId)
      swing={id:r.attackId,x:r.x,y:r.y-r.z,dir:r.facing*(r.state==='back'?-1:1),name:r.state,start:t};
    if(swing&&t-swing.start<.148)slash(fight,swing,(t-swing.start)/.148,level);
    if(hit&&!quiet&&t-hit.start<.145)sparks(fight,hit,(t-hit.start)/.145,level);
    return level;
  }
  function clear(){
    air.hide(); marks.setVisible(false); fight.clear(); halo.setVisible(false); quad?.hide();
    for(const img of contacts)img.setVisible(false);
    for(const img of rims)if(img.visible)release(img);
    for(const e of echoes)if(e.until){release(e.img);e.until=0;}
    swing=hit=null; previousZ=0;
  }
  return {draw,impact,debris,clear,advance(dt){t+=dt;}};
}
