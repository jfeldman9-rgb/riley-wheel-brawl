// Phaser 4.2.1 holds frame cuts and UVs in source coordinates. Only the
// physical, static colour/normal upload is resized. Canvas, video, typed
// array, dynamic texture, text and render-target updates are left alone.
const MiB=1024*1024;
const pow2=n=>n>0 && !(n&(n-1));
export function textureBytes(renderer) {
  let n=0;
  for(const w of renderer.glTextureWrappers||[]) {
    const x=w.width||0,y=w.height||0;
    n+=x*y*4*(pow2(x)&&pow2(y)?4/3:1);
  }
  return Math.ceil(n);
}
export function uploadSize(stage,width,height,used) {
  const pixels=width*height;
  if (pixels<65536) return [width,height];
  // Leave space for the HUD, procedurally generated art and target overlap.
  // Prefer source detail on large actor pages over background layers.
  const scale=stage<=3?(pixels>=2500000?.79:.61):stage<=6?.76:.9;
  const factor=Math.min(scale,Math.sqrt(Math.max(4096,94*MiB-used)/(4*pixels)));
  let w=Math.max(1,Math.floor(width*factor)), h=Math.max(1,Math.floor(height*factor));
  if (pow2(w)&&pow2(h)&&w>1) w--;
  return [w,h];
}

export function mobilePlates(s) {
  const r=s.game?.renderer;
  if (!s.rules.remaster || !s.mobileNormals || !r?.gl || !r.createTextureFromSource) return;
  const previous=r.createTextureFromSource;
  const ledger=s.textureBudget={stage:s.loadedStage,peak:0,current:0,uploads:0,avoided:0};
  const sample=()=>{
    ledger.current=textureBytes(r);
    ledger.peak=Math.max(ledger.current,ledger.peak);
  };
  // Scope the upload adapter to this renderer and this scene run. Phaser
  // stores the reduced source in its GL wrapper for context restoration.
  function upload(src,w,h,...args) {
    const still=src instanceof HTMLImageElement ||
      (typeof ImageBitmap !== 'undefined' && src instanceof ImageBitmap);
    if (!still || src.width*src.height<65536)
      return previous.call(this,src,w,h,...args);
    const [x,y]=uploadSize(ledger.stage,src.width,src.height,textureBytes(this));
    const canvas=document.createElement('canvas');
    canvas.width=x;canvas.height=y;
    const ctx=canvas.getContext('2d');
    if(!ctx) return previous.call(this,src,w,h,...args);
    ctx.imageSmoothingEnabled=true;
    ctx.drawImage(src,0,0,x,y);
    const out=previous.call(this,canvas,x,y,...args);
    ledger.avoided+=(src.width*src.height-x*y)*4; ledger.uploads++;
    sample();
    return out;
  }
  r.createTextureFromSource=upload;
  s.events.on('postupdate',sample);
  s.events.once('shutdown',()=>{
    s.events.off('postupdate',sample);
    if(r.createTextureFromSource===upload)r.createTextureFromSource=previous;
  });
}
