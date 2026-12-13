import { queueCharPages, makeCharAnims, releaseChars } from './assets.js';
import { showStuck } from './recovery.js';

export function openingCast(s,chars,skip) {
  s.phaseAssets=null;
  const key=[null,'chief','byar','fade'][s.loadedStage];
  if (!key || skip || !s.rules?.remaster || !s.mobileNormals) return chars;
  // Restart on the same stage may still have the previous boss resident.
  if (s.cache.json.get(key+'.A')) releaseChars(s,[key]);
  s.phaseAssets={key,tries:0,loading:false,ready:false};
  return chars.filter(k=>k!==key);
}

// Start in the walk between the street and boss locks. Keep the lock
// unopened until all atlas pages and their animation frame objects exist.
export function bossReady(s) {
  const a=s.phaseAssets;
  if(!a || a.ready) return true;
  if(a.loading || a.failed) return false;
  const {key}=a, m=s.cache.json.get(key+'.A'), run=s.runId;
  const valid=()=>s.runId===run && a===s.phaseAssets && !a.dead;
  const fail=()=>{
    if(!valid() || a.failed)return;
    a.failed=true;
    showStuck(window,new Error('Missing boss art '+key),s.game);
  };
  if(!m){fail();return false;}
  if(s.stageNo===1 && !a.retired) {
    if(s.pending.length||s.enemies.some(e=>e.type==='grunt'||e.type==='spear'))return false;
    releaseChars(s,['grunt','spear']);a.retired=true;
  }
  if(m.pages.every(p=>s.textures.exists(p))) {
    Object.assign(s.metas,makeCharAnims(s,[key]));
    a.ready=true;return true;
  }
  if(a.tries>=2){fail();return false;}
  a.tries++;a.loading=true;
  const done=()=>{
    clearTimeout(timer);
    if(!valid())return;
    a.loading=false;
    bossReady(s);
  };
  const timer=setTimeout(fail,20000);
  s.remix.onDispose(()=>{a.dead=true; clearTimeout(timer);s.load.off('complete',done);});
  queueCharPages(s,[key]);
  s.load.once('complete',done);
  if(!s.load.isLoading?.())s.load.start();
  return false;
}
