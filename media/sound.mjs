// Original, quiet interface sounds. All events follow the video frame clock.
export function soundtrack(frames, fps, clicks, keys) {
  const rate = 48000;
  const audio = new Float32Array(Math.round(rate*frames/fps));
  let seed = 845;
  function random() {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    return seed / 4294967296;
  }
  function tone(start, hz, decay, amplitude, noise=0, attack=.001) {
    const index = Math.round(start*rate);
    let smooth=0;
    for (let i=0; i<rate*decay*8 && i+index<audio.length; i++) {
      const t=i/rate;
      smooth=.72*smooth+.28*(random()*2-1);
      const env=(1-Math.exp(-t/attack))*Math.exp(-t/decay);
      audio[index+i]+=amplitude*env*(Math.sin(2*Math.PI*hz*t)+noise*smooth);
    }
  }
  for(const f of clicks) {
    tone(f/fps,710,.015,.17,1.85);
    tone(f/fps,1730,.006,.10,.5);
    tone(f/fps+.055,960,.011,.09,1.25);
  }
  for(const f of keys) {
    const t=f/fps+random()*.009;
    tone(t,280+random()*180,.013,.075+random()*.04,1.5);
    tone(t+.014,1060+random()*410,.005,.045,1.8);
  }
  for (const [f,hz] of [[148,523.25],[185,659.26],[225,783.99],[238,1046.5],[241,1318.5]]) {
    tone(f/fps,hz,.108,.081,0,.005);
    tone(f/fps,hz/2,.13,.055,0,.008);
  }
  return Buffer.from(audio.buffer);
}
