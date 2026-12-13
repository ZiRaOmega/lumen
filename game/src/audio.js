// Sound and music, made as they play: a footstep on stone, a sigil's chime, a wisp's fright, the door
// opening, and a low held drone underneath. Nothing sounds before the first key or click.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let droneTimer = null;

  function unlock() {
    if (!context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
      startDrone();
    }
    if (context.state === 'suspended') context.resume();
  }

  function tone(freq, duration, { type = 'sine', gain = 0.15, slide = 0, delay = 0 } = {}) {
    const start = context.currentTime + delay;
    const osc = context.createOscillator();
    const envelope = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slide) osc.frequency.linearRampToValueAtTime(Math.max(24, freq + slide), start + duration);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(gain, start + 0.01);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(envelope).connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.04);
  }

  function thud(duration, gain, cutoff) {
    const length = Math.floor(context.sampleRate * duration);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length) ** 2;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    source.buffer = buffer;
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    envelope.gain.value = gain;
    source.connect(filter).connect(envelope).connect(master);
    source.start();
  }

  function pad(freq, duration) {
    const now = context.currentTime;
    const osc = context.createOscillator();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    osc.detune.value = (Math.random() - 0.5) * 10;
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(0.03, now + 3);
    envelope.gain.setValueAtTime(0.03, now + duration - 3);
    envelope.gain.linearRampToValueAtTime(0, now + duration);
    osc.connect(filter).connect(envelope).connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.1);
  }

  function startDrone() {
    const chords = [[55, 82.41], [49, 73.42], [43.65, 65.41], [49, 82.41]];
    let step = 0;
    const play = () => {
      for (const freq of chords[step % chords.length]) pad(freq, 12);
      step += 1;
      droneTimer = setTimeout(play, 11000);
    };
    play();
  }

  const cues = {
    step: () => thud(0.06, 0.16, 900),
    shard: () => [1174, 1568, 2093].forEach((freq, index) => tone(freq, 0.3, { gain: 0.09, delay: index * 0.07 })),
    sconce: () => { tone(392, 0.2, { gain: 0.1 }); tone(587, 0.35, { gain: 0.08, delay: 0.08 }); },
    sealed: () => { tone(110, 0.35, { type: 'square', gain: 0.08, slide: -30 }); },
    scare: () => { thud(0.3, 0.4, 420); tone(220, 0.4, { type: 'sawtooth', gain: 0.07, slide: -120 }); },
    solve: () => [523, 659, 784, 1046, 1318].forEach((freq, index) => tone(freq, 0.4, { gain: 0.1, delay: index * 0.09 })),
    click: () => tone(660, 0.05, { type: 'triangle', gain: 0.08 }),
    start: () => { tone(196, 0.5, { gain: 0.1 }); tone(294, 0.6, { gain: 0.08, delay: 0.12 }); },
  };

  return {
    unlock,
    play: (name) => { if (context && !muted) cues[name]?.(); },
    toggleMute: () => {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },
    stop: () => clearTimeout(droneTimer),
  };
}
