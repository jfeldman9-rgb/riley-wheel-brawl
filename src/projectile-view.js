// Core and glow stay together for their whole lifetime. The shared weave
// renderer supplies the trail, so no follower, particles or timers survive a cast.
export function projectileView(s) {
  const idle=[];
  return {
    take(x,y,big,color) {
      const pair=idle.pop()||{
        core:s.add.image(x,y,'core').setBlendMode('ADD').setDepth(4003),
        glow:s.add.image(x,y,'glow').setBlendMode('ADD').setDepth(4003)
      };
      pair.core.setVisible(true).setPosition(x,y).setScale(.9*big);
      pair.glow.setVisible(true).setPosition(x,y).setScale(1.4*big).setAlpha(.8).setTint(color||0xffffff);
      return pair;
    },
    release({core,glow}) {
      if(idle.length>=9){core.destroy(); glow.destroy();return;}
      core.setVisible(false); glow.setVisible(false);
      idle.push({core,glow});
    },
    clear(){idle.length=0;}
  };
}
