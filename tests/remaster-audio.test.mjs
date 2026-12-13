import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { VOICE_FILES } from '../src/stage8-voice-files.js';

const turn=()=>new Promise(resolve=>setImmediate(resolve));
function sound() {
  const source=readFileSync('src/audio.js','utf8').replace(/^export /gm,'');
  const waiting=[],requests=[];
  class AudioContext{
    constructor(){this.currentTime=0;this.state='running';this.sampleRate=48000;}
    createGain(){return {gain:{},connect(){}};}
    createDynamicsCompressor(){return {threshold:{},knee:{},ratio:{},attack:{},release:{},connect(){}};}
    decodeAudioData(data,done){waiting.push(()=>done({duration:11,length:524288,numberOfChannels:2}));}
  }
  const api=vm.runInNewContext(source+'\n({voiceWindow,voiceBudget,preloadClips,registerLines,releaseClips,residentClipIds,loadClip})',{
    window:{AudioContext},document:{hidden:false},Audio:class{},setTimeout,clearTimeout,
    fetch:async url=>{requests.push(url);return {ok:true,arrayBuffer:async()=>({})};}
  });
  api.registerLines(Object.fromEntries(VOICE_FILES.map(k=>[k,['N','voice']])));
  return {api,waiting,requests};
}
test('windowed Stage 8 skips bulk decode, caps concurrent loads and evicts by actual channel count',async()=>{
  const {api,waiting,requests}=sound();
  api.voiceWindow(true);
  api.preloadClips(VOICE_FILES);
  await turn();assert.equal(requests.length,0);
  api.preloadClips(VOICE_FILES.slice(0,6));await turn();
  assert.equal(requests.length,2);assert.equal(waiting.length,2);
  const priority=api.loadClip(VOICE_FILES[6],true);
  waiting.shift()();await turn();assert.ok(requests[2].includes(VOICE_FILES[6]));
  while(waiting.length){
    assert.ok(waiting.length<=2);
    waiting.shift()();await turn();
    assert.ok(api.voiceBudget().bytes<=12*1048576);
  }
  await priority;
  assert.equal(api.voiceBudget().bytes,12*1048576);
  assert.equal(api.residentClipIds().length,3);
  api.releaseClips(VOICE_FILES);assert.equal(api.voiceBudget().bytes,0);
});
test('late audio callbacks cannot repopulate a restarted run',async()=>{
  const {api,waiting}=sound();
  api.voiceWindow(true);api.preloadClips(VOICE_FILES.slice(0,4));
  await turn();api.voiceWindow(false);api.voiceWindow(true);
  while(waiting.length)waiting.shift()();
  await turn();assert.equal(api.voiceBudget().bytes,0);assert.equal(api.voiceBudget().active,0);
  assert.equal(api.residentClipIds().length,0);
});
test('Classic continues to preload the complete recorded bank',async()=>{
  const {api,requests}=sound();
  api.preloadClips(VOICE_FILES);
  assert.equal(requests.length,65);
});
