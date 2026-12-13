// Optional remote Web Inspector probe. Never imported by the game.
// const p = await import(new URL('tools/remaster/phone-check.mjs',document.baseURI))
// const trace = p.capture(window); ...play a stage...; trace.stop()
const MiB=1024*1024;
const powerOfTwo=n=>n>0&&!(n&(n-1));

export function snapshot(root) {
  const s=root.__stage,game=root.__game;
  if(!s?.remix || !game?.renderer?.glTextureWrappers)throw Error('Wait for Remaster to load in WebGL');
  const renderer=game.renderer;
  const sources=new Set();
  for(const texture of Object.values(game.textures.list)) {
    for(const group of [texture.source,texture.dataSource])
      for(const source of group||[])sources.add(source);
  }
  let logical=0,physical=0,targets=0;
  for(const src of sources)logical+=4*src.width*src.height;
  const entries=new Set(renderer.glTextureWrappers.filter(t=>t.webGLTexture));
  for(const t of entries) {
    const bytes=4*t.width*t.height;
    physical+=bytes*(powerOfTwo(t.width)&&powerOfTwo(t.height)?4/3:1);
    if(t.isRenderTexture||t.isFramebuffer)targets+=bytes;
  }
  const voice=s.remix.voiceBudget();
  return {stage:s.stageNo,run:s.runId,zone:s.zoneI,sourceCount:sources.size,wrappers:entries.size,
    logicalSourceBytes:logical,estimatedGLBytes:Math.ceil(physical),flaggedTargetBytes:targets,
    uploadPeak:s.textureBudget?.peak||0,avoidedUploads:s.textureBudget?.avoided||0,
    voice,stats:{...s.remix.stats},quality:s.fx.quality};
}

export function capture(root=window) {
  const events=root.__game.events,rows=[],seen=new Set();
  let row,stopped=false;
  const sample=()=>{
    const s=root.__stage;
    if(!s?.remix||!s.riley||s.sys?.isActive?.()===false)return;
    if(!row||s.runId!==row.run||s.stageNo!==row.stage){
      row={stage:s.stageNo,run:s.runId,peak:0,peakVoice:0,peakDecodes:0};
      rows.push(row);
    }
    const meter=s.textureBudget;
    const audio=s.remix.voiceBudget();
    row.peakVoice=Math.max(row.peakVoice,audio.bytes);
    row.peakDecodes=Math.max(row.peakDecodes,audio.active);
    if(meter?.peak>row.peak||!row.last||s.zoneI!==row.last.zone){
      const snap=snapshot(root);
      row.last=snap;
      row.peak=Math.max(row.peak,snap.uploadPeak,snap.estimatedGLBytes);
    }
    if(!row.preFight&&s.enemies.some(e=>e.alive&&!e.entering)){
      const media=/\.(mp4|webm|mov)(\?|$)/i;
      let bytes=0,stream=0,unknown=0;
      for(const entry of root.performance.getEntriesByType('resource')){
        if(seen.has(entry.startTime+' '+entry.name))continue;
        seen.add(entry.startTime+' '+entry.name);
        if(!entry.encodedBodySize)unknown++;
        else if(media.test(entry.name))stream+=entry.encodedBodySize;
        else bytes+=entry.encodedBodySize;
      }
      row.preFight={observedCompletedNonVideoBytes:bytes,observedCompletedVideoBytes:stream,
        unknown,limit:s.stageNo===8?21000000:25000000};
    }
    if(row.preFight)for(const entry of root.performance.getEntriesByType('resource'))
      seen.add(entry.startTime+' '+entry.name);
    row.stats={...s.remix.stats};
    row.estimatedUnderCap=row.peak<120*MiB;
    row.withinVoiceBudget=row.peakVoice<=12*MiB&&row.peakDecodes<=2;
  };
  root.performance.setResourceTimingBufferSize?.(2500);
  // Use a low sampling rate. The game's upload ledger holds the high water
  // mark across samples. Run frame pacing measurements without this probe.
  let last=-Infinity;
  const step=()=>{const t=root.performance.now();if(t-last>=250){last=t;sample();}};
  sample();events.on('poststep',step);
  return {rows,stop(){
    if(!stopped){events.off('poststep',step);stopped=true;sample();}
    return {rows,method:'Estimated unique GL wrappers, RGBA8 plus power-of-two mip reserve. Logical source and GL ledgers overlap. Voice cache excludes transient decodes. Network entries are partial and can include cached or previous-stage resources. Capture a fresh visit for each stage. Inspect Safari network and memory separately.'};
  }};
}
