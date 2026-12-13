// From the repo root: node tools/remaster/verify-stages.mjs [1 2 ...]
// Logic coverage only. Uses the same controls and scene as the existing bot.
import { stage1Simulation, withSeed, FULL_STAGE_SEEDS } from '../../tests/helpers/stage1-simulation.mjs';
import { patch } from '../../tests/helpers/stage3-harness.mjs';
import { q } from '../../src/config.js';

const seeds = process.argv.length>2 ? process.argv.slice(2).map(Number) : FULL_STAGE_SEEDS;
if(!seeds.every(Number.isInteger)) throw Error('Supply integer seeds');
q.set('mode','remaster');
q.set('story','0');
q.set('call8','0');

for(let stage=1;stage<=8;stage++)for(const seed of seeds)withSeed(seed,()=>{
  const h=stage1Simulation({stage}), s=h.s;
  try{
    patch(s);
    if (s.rules.id!=='remaster'||s.god) throw Error('Unexpected rules');
    let frame=0;
    for(;frame<54000&&!s.ended&&!s.gameOver;frame++)h.step();
    const outcome=s.ended?'clear':s.gameOver?'gameOver':'timeout';
    const clashes=(s.kit?.clashLog||[]).map(c=>({won:c.won,final:c.final,automatic:c.final&&c.push<2-1e-6}));
    console.log(JSON.stringify({stage,seed,frame,outcome,zone:s.zoneI,lives:s.riley.lives,
      score:s.riley.score,stats:s.remix.stats,clashes}));
    if(outcome==='timeout')process.exitCode=1;
  }finally{h.destroy();}
});
