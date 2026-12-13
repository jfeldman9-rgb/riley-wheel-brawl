import { headroom } from './gfx-budget.js';
import { LOOKS } from './gfx-stage.js';

const INK=0x0c111c, BONE=0xffebc2, BRASS=0xca9759;
const unit=n=>Math.min(1,Math.max(0,n));
export function styleRank(hits) {
  return hits>=24?'S':hits>=15?'A':hits>=9?'B':hits>=5?'C':hits>=2?'D':'';
}
function jewel(g,x,y,w,h,color,a=1) {
  g.fillStyle(color,a).fillTriangle(x-w,y,x,y-h,x+w,y).fillTriangle(x-w,y,x+w,y,x,y+h);
}

// Display the actual value immediately. Hold the missing portion briefly
// and drain it at a constant rate, independent of simulation tick count.
export function trailing() {
  let actor, prev=0, lag=0, hold=0;
  return (a,dt)=>{
    const f=unit(a.hp/a.maxHp);
    if(a!==actor||f>prev){actor=a;lag=f;hold=0;}
    if(f<prev)hold=.16;
    prev=f;
    if(hold<=0)lag=Math.max(f,lag-dt*.75);
    else hold-=dt;
    return lag;
  };
}

function meter(g,x,y,w,h,value,lag,col,edge=BRASS) {
  const fill=w*unit(value);
  g.fillStyle(INK,1).fillRect(x-3,y-2,w+6,h+4)
    .fillTriangle(x+w+3,y-2,x+w+h*.53+3,y+h/2,x+w+3,y+h+2);
  g.fillStyle(0x2b2532,1).fillRect(x,y,w,h);
  if(lag>value)g.fillStyle(0xffdb99,.92).fillRect(x,y,w*unit(lag),h);
  if(fill>0){
    g.fillStyle(col,1).fillRect(x,y,fill,h);
    g.fillStyle(0xffffff,.24).fillRect(x,y,fill,h*.32);
    g.fillStyle(0x210f28,.33).fillRect(x,y+h*.74,fill,h*.26);
    g.fillStyle(0xfff4bb,.93).fillRect(x+Math.max(0,fill-2),y,Math.min(fill,2),h);
  }
  g.lineStyle(1.5,edge,1).beginPath().moveTo(x-2,y-1.5).lineTo(x+w+2,y-1.5)
    .lineTo(x+w+h*.53+2,y+h/2).lineTo(x+w+2,y+h+1.5).lineTo(x-2,y+h+1.5).strokePath();
}

export function hudArt(s,h,state) {
  const hero=trailing(), foe=trailing(), boss=trailing();
  const look=LOOKS[s.stageNo]||LOOKS[1];
  const title=(s.stageDef?.title||'').split(' — ')[0];
  let age=0, caption, style, rank='';
  // Two fixed, resolution-one canvases. The game HUD owns positioning of
  // all original labels, portraits, slots, captions and touch interactions.
  function label(x,y,w,height,px,family) {
    return h.add.text(x,y,'',{fixedWidth:w,fixedHeight:height,align:'center',resolution:1,
      fontFamily:family,fontSize:px+'px',fontStyle:'bold',color:'#fff1ca',
      stroke:'#0e0b18',strokeThickness:3}).setOrigin(.5).setVisible(false);
  }
  function hide() {
    caption?.setVisible(false);style?.setVisible(false);
  }
  function dispose(){
    if(caption?.scene)caption.destroy();
    if(style?.scene)style.destroy();
  }
  function draw(dt,bale,kind){
    const g=h.g,r=s.riley,b=h.boss,e=h.enemyRef,k=s.kit;
    meter(g,112,42,300,18,r.hp/r.maxHp,hero(r,dt),r.hp>35?0x3bc99b:0xf35143);
    meter(g,112,64,220,8,r.saidin/100,0,bale?0xddfbff:kind?0x56cfff:0x345889,0x85c0dc);
    jewel(g,107,51,4,7,BONE);
    if(e&&h.enemyT>0&&!e.T?.boss)meter(g,112,122,200,8,e.hp/e.maxHp,foe(e,dt),0xe67a43);
    if(b&&h.bossShown>0&&h.bossName?.alpha>0) {
      const w=500*h.bossShown;
      const phase=b.phase||1;
      meter(g,560,44,w,16,b.hp/b.maxHp,boss(b,dt),
        phase>=3?0xff4036:phase===2?0xed852b:0xc73352,0xe89a70);
      for(let i=1;i<=2;i++){
        const x=560+w*i*.33;
        g.fillStyle(INK,.9).fillRect(x-1.5,43,3,18);
        jewel(g,x,43,6,6,INK);jewel(g,x,43,4,4,phase>3-i?0x835647:BONE);
      }
      for(let i=0;i<3;i++)jewel(g,560+w-6-i*15,66,5,3,i<phase?0xffbe71:0x573c39);
    }
    hide();
    if(!h.add?.text||k?.scripted||k?.clash||k?.strike||k?.outro||s.cutscene||
       h.cut||h.card?.list?.length||s.victoryPending||!headroom(s.textureBudget?.current??0))return;
    if(h.comboHold>0&&h.comboT?.alpha>0){
      const current=styleRank(r.combo);
      if(current){
        const a=unit(h.comboHold*6), col=current==='S'?0xffc967:look.bounce;
        g.fillStyle(INK,.84*a).fillRect(1082,176,173,31)
          .fillTriangle(1050,176,1082,176,1082,207);
        g.fillStyle(col,a).fillRect(1082,204,173*unit(h.comboHold/1.4),3);
        jewel(g,1093,190,7,10,col,a);
        style??=label(1178,191,148,28,19,'system-ui');
        if(rank!==current){ rank=current; style.setText('STYLE   '+rank); }
        style.setVisible(true).setAlpha(a);
      }
    }
    if(age>=2.35||h.capT>0||h.flash?.alpha>.02||b||s.zoneI>0||!title)return;
    age+=dt;
    const a=unit(Math.min(age/.25,(2.35-age)/.4));
    const x=640,y=215, w=state.quiet?253:225+28*a, col=look.key;
    g.fillStyle(INK,.89*a).fillRect(x-w,y-27,2*w,54);
    for(let side=-1;side<=1;side+=2) {
      const u=x+side*w;
      g.fillStyle(INK,.89*a).fillTriangle(u,y-27,u+side*41,y,u,y+27);
      g.lineStyle(2,col,a).beginPath().moveTo(x,y-27).lineTo(u,y-27)
        .lineTo(u+side*41,y).lineTo(u,y+27).lineTo(x,y+27).strokePath();
      g.lineStyle(1.5,BONE,a).lineBetween(u+side*41,y,u+side*105,y);
      jewel(g,u+side*15,y,7,13,col,a);
      jewel(g,u+side*57,y,5,5,BONE,a);
    }
    if(!caption) {
      caption=label(x,y+2,468,43,30,'Georgia, serif');
      caption.setText(['','I','II','III','IV','V','VI','VII','VIII'][s.stageNo]+'   /   '+title);
    }
    caption.setAlpha(a).setVisible(true);
  }
  return {draw,hide,dispose};
}
