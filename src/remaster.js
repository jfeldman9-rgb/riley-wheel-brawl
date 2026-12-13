import { combatCue, voiceBudget, voiceWindow } from './audio.js';
import { STOPS } from './hit-outcome.js';
import { advanceEncounter, coverSlot } from './encounters.js';
import { updateLaunches } from './combat-routes.js';
import { projectileView } from './projectile-view.js';
import { bindCombatHud } from './combat-hud.js';
import { mountCombatView } from './weave-view.js';

// One instance per Stage1.create. World time is advanced by the existing
// stage clock. Presentation commits once, after all of its simulation slices.
export function createRemaster(s, query) {
  voiceWindow(true);
  const quiet = query.get('motion') === '0' || !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let view, best, age=1, kick=0, dead=false, pad;
  const offset = [0,0], cleanup=[];
  const state = {
    quiet, shader:query.get('shader')!=='0', time:0, zone:-2, elapsed:0, lightUntil:0, hintUntil:0, launches:[], cover:coverSlot,
    shots:projectileView(s), voiceBudget, attackId:0, resolving:0, history:new Array(64), sequence:0,
    stats:{ hazards:0, overdraws:0, chants:0, circleTimeouts:0, contacts:0, absorbed:0, breaks:0, answers:0, counters:0, launches:0 },
    onDispose(fn) { cleanup.push(fn); },
    mount() {
      pad=s.inp.padId;
      if (!s.add?.graphics || !s.events?.on) return;
      bindCombatHud(s,state);
      view=mountCombatView(s,state,quiet);
      const render=()=>{
        if (dead) return;
        if (best) { view.impact(best); best=null; }
        view.draw();
      };
      s.events.on('postupdate',render);
      cleanup.push(()=>s.events.off('postupdate',render));
    },
    interrupt() {
      if(s.riley) { s.riley.next=false; s.riley.route=null; }
      age=1; best=null; view?.clear();
    },
    breakChant(e) {
      state.stats.chants++;
      state.lightUntil=state.time+3;
      state.pulse(e.x,e.y,'weave');
    },
    log(event) {
      state.history[state.sequence++ % state.history.length]=event;
      state.last=event;
    },
    hazard(before,source,fromX,material='weave') {
      const r=s.riley, damage=before-r.hp;
      if(!(damage>0)||state.resolving)return;
      state.stats.hazards++;
      const event={source,damage,kind:r.hp<=0?'ko':'light',material,
        x:r.x,y:r.y-(r.z||0)-106,id:r.id,dir:Math.sign(r.x-fromX)||1};
      // Preserve the hazard's timing, even for overlapping damage ticks.
      state.log(event);
      if(!best)best=event;
    },
    counter(e,source) {
      if(!state.resolving)state.record({kind:'counter',counter:true,source,
        x:e.x,y:e.y-135,dir:s.riley.facing,material:'weave',id:e.id});
    },
    record(hit) {
      const n=STOPS[hit.kind] || STOPS.medium;
      state.log(hit); state.stats.contacts++;
      if(hit.kind==='absorb') state.stats.absorbed++;
      if(hit.broken) state.stats.breaks++;
      if(hit.counter) state.stats.counters++;
      s.fx.hitstop=Math.max(s.fx.hitstop || 0,n/60);
      if(n>=9) s.fx.slowmo=Math.max(s.fx.slowmo || 0,.085);
      if(best && (STOPS[best.kind] || 3)>=n) return;
      best=hit;
      if(!quiet && n>1) {
        kick=hit.dir * (n>=10?4:n>=7?2.75:n>=5?1.6:.72);
        age=0;
      }
    },
    answer(e) {
      state.stats.answers++;
      state.pulse(e.x,e.y-130,'weave');
      combatCue('weave','answer');
    },
    pulse(x,y,material) { view?.burst(x,y,material,1,7); },
    frame(dt) {
      if (pad!==s.inp.padId) {
        if (pad!=null) s.inp.flushPresses?.();
        pad=s.inp.padId;
        state.interrupt();
      }
      age+=dt;
      if (!view) best=null;
      view?.advance(dt);
    },
    recoil() {
      const d=age>=.16?0:kick*Math.exp(-23*age)*Math.cos(47*age);
      offset[0]=d; offset[1]=-Math.abs(d)*.38; return offset;
    },
    step(dt) {
      if (!s.started || s.gameOver || s.ended || s.paused || s.victoryPending) return;
      if (s.boss?.overdrawn && !state.overdrawn) state.stats.overdraws++;
      state.overdrawn=s.boss?.overdrawn;
      state.time+=dt;
      advanceEncounter(s,state,dt);
      updateLaunches(s,dt);
    },
    destroy() {
      if(dead) return;
      dead=true;
      while(cleanup.length) cleanup.pop()();
      state.shots.clear(); state.launches.length=0;
      best=view=null;
      voiceWindow(false);
    }
  };
  return state;
}
