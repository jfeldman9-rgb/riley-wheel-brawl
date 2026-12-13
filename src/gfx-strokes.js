import { GFX } from './gfx-budget.js';

const WHITE=0xfffcf1, GOLD=0xffb752, ICE=0x86e6ff;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));

// Cross the two satellite filaments along the local normal. The inner
// strand travels from the actual source to the actual endpoint at all LODs.
export function braid(g,x,y,u,v,color,t,bend=22,level=0) {
  if(!Number.isFinite(x+y+u+v+t+bend))return;
  const dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
  if(len<1)return;
  const nx=-dy/len, ny=dx/len, wave=Math.min(13,len*.085), a=t-Math.floor(t);
  const steps=level>=2?6:len>250?16:10;
  for(let layer=level>=2?2:level===1?3:4;layer;layer--){
    const outer=layer>=3;
    g.lineStyle(outer?2:layer===2?9:2.6,layer===1?WHITE:color,
      outer?.83:layer===2?.47:.98).beginPath().moveTo(x,y);
    for(let i=1;i<=steps;i++){
      const f=i/steps, w=4*f*(1-f);
      const side=outer?wave*w*Math.sin(12.56637*f-6.28318*a)*(layer===4?-1:1):0;
      g.lineTo(x+dx*f+nx*side,y+dy*f-bend*w+ny*side);
    }
    g.strokePath();
  }
  const px=x+dx*a,py=y+dy*a-4*bend*a*(1-a);
  g.fillStyle(color,.41).fillCircle(px,py,8);
  g.fillStyle(WHITE,1).fillTriangle(px-ny*12,py+nx*12,px+nx*4,py+ny*4,px-nx*4,py-ny*4);
}

const swings={
  combo1:[130,160,45,-1], combo2:[112,166,65,1], combo3:[141,180,107,-1],
  knee:[90,118,79,-1], airkick:[55,165,96,1], runkick:[110,180,71,1], back:[112,173,78,1]
};

// A two-tone ribbon swept through the active pose, with a fine leading edge.
// World-space origin is frozen at contact so hitstop and recoil don't drag it.
export function slash(g,swing,f,level) {
  const {x,y,dir,name}=swing;
  const [height,w,h,sign]=swings[name];
  const heavy=name==='combo3'||name==='back'||name==='airkick';
  const n=level>=2?6:10;
  for(let layer=level>=2?1:2;layer>=0;layer--) {
    let ox,oy,ix,iy;
    g.fillStyle(layer===0?WHITE:heavy?GOLD:ICE,(layer===2?.26:layer===1?.83:.99)*(1-f*f));
    for(let i=0;i<=n;i++) {
      const q=i/n, a=-1.18+q*1.88+f*.54;
      const c=Math.cos(a),sn=Math.sin(a)*sign;
      const r=(heavy?1.3:1)*(layer===2?23:layer===1?12:4)*Math.sin(Math.PI*q)*(.45+q);
      const px=x+dir*(w*c+14),py=y-height+h*sn;
      const bx=px-dir*c*r,by=py-sn*r;
      if(i)g.fillTriangle(ox,oy,ix,iy,px,py).fillTriangle(ix,iy,px,py,bx,by);
      ox=px;oy=py;ix=bx;iy=by;
    }
  }
}

export function sparks(g,hit,f,level) {
  const {x,y,dir,color,big}=hit;
  const n=level>=2?5:big?13:8, a=1-f;
  for(let i=0;i<n;i++){
    const angle=i*2.4, c=Math.cos(angle), sn=Math.sin(angle);
    const size=(big?100:67)*(.63+.3*Math.cos(i*7))*(1-a*a*.72);
    const width=(i%3?4:8)*a, sx=x+dir*(c+.4)*size*f*.64, sy=y+sn*size*f*.64;
    const ex=sx+dir*(c+.45)*size*a, ey=sy+sn*size*a;
    g.fillStyle(i%3===0?WHITE:color,a).fillTriangle(sx+dir*sn*width,sy-c*width,sx-dir*sn*width,sy+c*width,ex,ey);
  }
  g.fillStyle(WHITE,a).fillCircle(x,y,(big?12:7)*a);
}

// Fixed ring. Marks persist until displaced. Rebuild only on a new mark or
// a camera page change, never redraw an accumulating canvas texture.
export function scars(g) {
  const marks=Array.from({length:GFX.marks},()=>({live:false}));
  let next=0, dirty=false, page=-1;
  function add(x,y,material,dir=1) {
    if(!Number.isFinite(x+y+dir))return;
    const m=marks[next++%marks.length];
    m.live=dirty=true; m.x=x; m.y=clamp(y,570,696); m.mat=material; m.dir=dir;
    m.seed=next*1.89;
  }
  function draw(cam){
    if(!dirty&&page===Math.floor(cam/240))return;
    g.clear(); dirty=false; page=Math.floor(cam/240);
    for(const m of marks){
      const {x,y,mat,seed,dir}=m;
      if(!m.live||x<page*240-96||x>page*240+1620)continue;
      const burn=mat==='weave', wood=mat==='wood', glass=mat==='glass';
      g.fillStyle(0x16101e,burn?.44:.23).fillEllipse(x,y,burn?121:75,burn?32:19,12);
      if(burn)g.fillStyle(0x180d14,.59).fillEllipse(x+4,y,79,21,10);
      for(let i=0;i<5;i++) {
        const a=seed+i*1.26, u=Math.cos(a)*dir, v=Math.sin(a);
        const dx=x+u*(46+9*(i%3)),dy=y+v*16;
        if(!wood&&!glass){
          g.lineStyle(2,0x1d121c,.79).beginPath().moveTo(x+u*8,y+v*3)
            .lineTo(x+u*24-v*10,y+v*9+u*3).lineTo(dx,dy).strokePath();
        }
        const tint=wood?0xe6a361:glass?0xbefaff:burn?0xff9848:mat==='metal'?0xa6b5d9:0xb08f77;
        const w=(wood?15:glass?9:5)*dir;
        g.fillStyle(0x17131d,.69).fillTriangle(dx-w,dy+2,dx+w,dy+2,dx,dy-3);
        g.fillStyle(tint,.72).fillTriangle(dx-w,dy,dx+w*.68,dy-2,dx+u,dy-3-(i%3));
      }
    }
  }
  return {add,draw};
}
