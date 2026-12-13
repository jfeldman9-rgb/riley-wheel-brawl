import { GFX } from './gfx-budget.js';

// Phaser 4 ShaderQuad. Local UV warp only. No camera sampling, intermediate
// target, textures or time-dependent program variants. Premultiplied output.
export const fragmentSource = `
#pragma phaserTemplate(shaderName)
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 outTexCoord;
uniform float uClock;
uniform float uMode;
uniform vec3 uHue;
uniform float uGain;
void main() {
  vec2 p = outTexCoord * 2.0 - 1.0;
  float r = length(p);
  float fade = 1.0 - smoothstep(0.68, 0.995, r);
  float t = uClock;
  float field;
  if (uMode < 0.5) {
    // One Power. Spiral the filament coordinates around a travelling pulse.
    vec2 q = p + vec2(-p.y, p.x) * (0.75 * sin(r*9.0-t*4.0));
    float wave = abs(q.y + 0.17*sin(q.x*9.0-t*6.0));
    float band = abs(r-0.46-0.07*sin(q.x*13.0+t*5.0));
    field = 0.32/(1.0+6.0*r*r) + 0.65/(1.0+1900.0*wave*wave)
      + 0.42/(1.0+2300.0*band*band);
  } else if (uMode < 1.5) {
    // Fire. Narrow the tongues as heat rises (+Y in the default shader UV).
    float u = p.x*(1.35+p.y*0.8)+0.12*sin(11.0*p.y-8.0*t);
    float heat = max(0.0, 1.0-length(vec2(u,p.y+0.24)));
    field = heat*heat*(1.0+0.26*sin(t*7.0+p.x*18.0-p.y*12.0));
  } else if (uMode < 2.5) {
    float bolt = abs(p.x+0.17*sin(p.y*8.0+t*4.0)+0.047*sin(33.0*p.y-t*7.0));
    field = 0.79/(1.0+3500.0*bolt*bolt)+0.26/(1.0+42.0*bolt*bolt);
  } else {
    vec2 q = p + vec2(-p.y,p.x)*sin(t*2.0)*0.3;
    float ring = abs(r-0.64+0.045*sin(q.x*14.0-t*3.0)*sin(q.y*16.0+t*4.0));
    field = 0.18+0.55/(1.0+1500.0*ring*ring);
  }
  float a = min(1.0,field)*fade*uGain;
  gl_FragColor = vec4(mix(uHue,vec3(1.0),smoothstep(0.42,1.0,field))*a,a);
}`;

// Phaser 4.2.1 drops the ShaderQuad node in preDestroy, but the renderer
// still owns its private 4-vertex buffer and VAO wrappers. Release only
// these two resources. The shader program and index buffer are shared.
function prepareQuad(quad) {
  const node=quad.renderNode;
  if(!node?.programManager || !quad.once)return;
  const r=node.renderer, buffer=node.vertexBufferLayout?.buffer;
  quad.once('destroy',()=>{
    if(!r?.gl)return;
    for(const {vao} of Object.values(node.programManager.programs||{})){
      const i=r.glVAOWrappers?.indexOf(vao)??-1;
      if(i>=0){
        r.glVAOWrappers.splice(i,1);
        vao.destroy();
      }
    }
    if(buffer&&r.glBufferWrappers?.includes(buffer))r.deleteBuffer(buffer);
  });
  // Start compilation during scene creation, before the first combat frame.
  // The renderer polls an asynchronous compile until a program is ready.
  node.programManager.getCurrentProgramSuite?.();
}

// A single reusable quad, including during the duet. The sprite halo and
// vector paths underneath it are sufficient on Canvas or on driver failure.
export function localEmitter(s, enabled) {
  const gl=s.sys?.renderer?.gl;
  if(!enabled || !gl || !s.add.shader || gl.isContextLost?.())return null;
  let quad, failed=false;
  try {
    quad=s.add.shader({shaderName:'RwbLocalWeave',fragmentSource},0,0,GFX.side,GFX.side);
    quad.setBlendMode('ADD').setVisible(false);
    prepareQuad(quad);
    const render=quad.renderWebGL;
    quad.renderWebGL=function(...args){
      if(failed)return;
      try { return render.apply(this,args); }
      catch { failed=true; this.setVisible(false); }
    };
  } catch { quad?.setVisible(false); return null; }
  let hue=-1;
  return {
    hide(){ quad.setVisible(false); },
    place(x,y,size,color,mode,clock,gain,depth) {
      if(failed || gl.isContextLost?.() || !Number.isFinite(x+y+size+clock+gain) || size<=0) {
        quad.setVisible(false); return;
      }
      try {
        if(hue!==color) {
          hue=color;
          quad.setUniform('uHue',[(color>>16&255)/255,(color>>8&255)/255,(color&255)/255]);
        }
        quad.setUniform('uMode',mode).setUniform('uClock',clock%256).setUniform('uGain',gain);
        quad.setPosition(x,y).setScale(Math.min(1,size/GFX.side)).setDepth(depth).setVisible(true);
      } catch { failed=true; quad.setVisible(false); }
    }
  };
}
