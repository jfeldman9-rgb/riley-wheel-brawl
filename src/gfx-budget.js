// Hard limits on the additional presentation layer. No scene-sized surfaces.
export const GFX = Object.freeze({
  side:192, motes:42, marks:12, echoes:4, rims:3, contacts:7,
  textureLimit:120*1024*1024, reserve:512*1024, frame:16.7, window:120
});

export function headroom(bytes) {
  return Number.isFinite(bytes) && bytes>=0 && bytes+GFX.reserve<GFX.textureLimit;
}

// Same conservative percentile rank as perf.frameStats, without a sort or
// retained samples. Step back quickly and recover only after stable play.
// Never let a graphics decision influence simulation, tells or input timing.
export function cadence() {
  let n=0, late=0, clean=0, level=0;
  return function sample(ms, quality=0, bytes=0) {
    if(ms>0 && Number.isFinite(ms)) {
      if(ms>GFX.frame)late++;
      if(++n===GFX.window) {
        if(late>=n-Math.floor(n*.95)){
          level=Math.min(3,level+1); clean=0;
        } else if(++clean===4) {
          level=Math.max(0,level-1); clean=0;
        }
        late=n=0;
      }
    }
    return Math.max(level,!headroom(bytes)||quality>=4?3:quality>=3?2:quality>=2?1:0);
  };
}
