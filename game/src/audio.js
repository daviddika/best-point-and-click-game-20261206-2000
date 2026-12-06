// audio.js — "The Last Light of Marrow Bay"
// All sound is synthesized with WebAudio. No audio files, no fetch.
// Ambience: looping rain noise + low wind + lamp hum (only when lit) +
// a sparse music-box motif. SFX are short synth blips/chimes.
//
// Usage (from main.ts):
//   const audio = createAudio();
//   audio.unlock();            // call from the first user gesture
//   audio.sfx('pickup');       // 'pickup'|'combine'|'success'|'talk'|'bell'|'click'|'error'|'step'
//   audio.setLampLit(true);    // start/stop the lamp hum
//   audio.setMuted(true);      // mute / unmute the master gain
//   audio.muted();             // -> boolean

// Music-box motif: a gentle, slightly melancholy arpeggio in A minor,
// played sparsely over a slow bar so it never gets annoying. Frequencies
// are written as note names resolved through NOTE_FREQ below.
const NOTE_FREQ = {
  A3: 220.00, B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23,
  G4: 392.00, A4: 440.00, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25,
  F5: 698.46, G5: 783.99, A5: 880.00, C6: 1046.50, E6: 1318.51,
};

// One bar = 8 slow beats; each entry is [note, beatOffset, lengthBeats].
const MOTIF = [
  ['E5', 0.0, 1.0], ['A5', 1.0, 1.0], ['C6', 2.0, 1.0], ['E6', 3.0, 1.5],
  ['D6', 4.5, 1.0], ['C6', 5.5, 1.0], ['A5', 6.5, 1.0], ['E5', 7.5, 1.0],
];
// A second, lower answering phrase so the loop does not feel identical.
const MOTIF_B = [
  ['A4', 0.0, 1.0], ['C5', 1.0, 1.0], ['E5', 2.0, 1.0], ['A5', 3.0, 1.5],
  ['G5', 4.5, 1.0], ['E5', 5.5, 1.0], ['C5', 6.5, 1.0], ['A4', 7.5, 1.5],
];

const BEAT_SECONDS = 0.62; // slow, lullaby-like
const MOTIF_BAR_SECONDS = 8 * BEAT_SECONDS;

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function createAudio() {
  let ac = null;            // AudioContext, created lazily on unlock()
  let master = null;        // master GainNode
  let mutedFlag = false;
  let started = false;      // ambience nodes built?
  let rainNode = null;
  let windNode = null;
  let windFilter = null;
  let windLfo = null;
  let humOsc = null;
  let humOsc2 = null;
  let humGain = null;
  let lampLit = false;
  let motifTimer = null;
  let motifBar = 0;
  let stepAlternate = false;

  // -- lazy context -------------------------------------------------------
  function ensureContext() {
    if (ac) return ac;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = mutedFlag ? 0 : 0.9;
    master.connect(ac.destination);
    return ac;
  }

  // -- noise buffer shared by rain + wind ---------------------------------
  function makeNoiseBuffer(seconds) {
    const len = Math.floor(ac.sampleRate * seconds);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // Slightly pink-ish: blend white noise with a slow random walk so
      // the rain sounds soft rather than harsh.
      const white = Math.random() * 2 - 1;
      last = last * 0.94 + white * 0.06;
      data[i] = (white * 0.55 + last * 2.2) * 0.6;
    }
    return buf;
  }

  // -- ambience: rain ------------------------------------------------------
  function startRain() {
    const src = ac.createBufferSource();
    src.buffer = makeNoiseBuffer(3);
    src.loop = true;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    filter.Q.value = 0.45;
    const gain = ac.createGain();
    gain.gain.value = 0.05;
    // Slow swell: rain gusts in and out over ~9 seconds.
    const lfo = ac.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ac.createGain();
    lfoGain.gain.value = 0.018;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
    lfo.start();
    rainNode = { src, lfo, gain };
  }

  // -- ambience: wind ------------------------------------------------------
  function startWind() {
    const src = ac.createBufferSource();
    src.buffer = makeNoiseBuffer(4);
    src.loop = true;
    src.playbackRate.value = 0.5;
    windFilter = ac.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 320;
    windFilter.Q.value = 0.8;
    const gain = ac.createGain();
    gain.gain.value = 0.06;
    windLfo = ac.createOscillator();
    windLfo.type = 'sine';
    windLfo.frequency.value = 0.07;
    const lfoGain = ac.createGain();
    lfoGain.gain.value = 170;
    windLfo.connect(lfoGain);
    lfoGain.connect(windFilter.frequency);
    // A second, faster LFO for gusts on the gain.
    const gust = ac.createOscillator();
    gust.frequency.value = 0.13;
    const gustGain = ac.createGain();
    gustGain.gain.value = 0.025;
    gust.connect(gustGain);
    gustGain.connect(gain.gain);
    src.connect(windFilter);
    windFilter.connect(gain);
    gain.connect(master);
    src.start();
    windLfo.start();
    gust.start();
    windNode = { src, gust, gain };
  }

  // -- ambience: lamp hum (55 Hz + harmonics, only while the lamp is lit) --
  function buildHum() {
    humGain = ac.createGain();
    humGain.gain.value = 0;
    humGain.connect(master);
    humOsc = ac.createOscillator();
    humOsc.type = 'sine';
    humOsc.frequency.value = 55;
    humOsc.connect(humGain);
    humOsc2 = ac.createOscillator();
    humOsc2.type = 'sine';
    humOsc2.frequency.value = 110;
    const g2 = ac.createGain();
    g2.gain.value = 0.35;
    humOsc2.connect(g2);
    g2.connect(humGain);
    const humOsc3 = ac.createOscillator();
    humOsc3.type = 'triangle';
    humOsc3.frequency.value = 165;
    const g3 = ac.createGain();
    g3.gain.value = 0.12;
    humOsc3.connect(g3);
    g3.connect(humGain);
    humOsc.start();
    humOsc2.start();
    humOsc3.start();
    humOsc._extra = humOsc3;
  }

  function applyHum() {
    if (!ac || !humGain) return;
    const target = lampLit ? 0.035 : 0;
    humGain.gain.setTargetAtTime(target, ac.currentTime, 0.8);
  }

  // -- ambience: music-box motif -------------------------------------------
  function playMotifNote(freq, when, dur) {
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const osc2 = ac.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 3.01; // faint bell partial
    const g = ac.createGain();
    const g2 = ac.createGain();
    g2.gain.value = 0.12;
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(0.055, when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g);
    osc2.connect(g2);
    g2.connect(g);
    g.connect(master);
    osc.start(when);
    osc2.start(when);
    osc.stop(when + dur + 0.1);
    osc2.stop(when + dur + 0.1);
  }

  function scheduleMotifBar() {
    if (!ac) return;
    const phrase = motifBar % 2 === 0 ? MOTIF : MOTIF_B;
    const barStart = ac.currentTime + 0.05;
    for (const [note, beat, lenBeats] of phrase) {
      const freq = NOTE_FREQ[note] || 440;
      playMotifNote(freq, barStart + beat * BEAT_SECONDS, lenBeats * BEAT_SECONDS * 1.8);
    }
    motifBar++;
  }

  function startMotif() {
    scheduleMotifBar();
    // Re-schedule a bar at a time; the interval is a little longer than a
    // bar so there is a breath of silence between phrases.
    motifTimer = window.setInterval(() => {
      if (!ac) return;
      scheduleMotifBar();
    }, (MOTIF_BAR_SECONDS + 2.4) * 1000);
  }

  function startAmbience() {
    if (started || !ac) return;
    started = true;
    startRain();
    startWind();
    buildHum();
    applyHum();
    startMotif();
  }

  // -- generic tone helper for SFX -----------------------------------------
  function tone({ freq = 440, freqEnd = null, type = 'sine', dur = 0.15, vol = 0.12, when = 0, attack = 0.008 }) {
    if (!ac || !master) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd != null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst({ dur = 0.08, vol = 0.1, freq = 1800, type = 'bandpass', when = 0 }) {
    if (!ac || !master) return;
    const t0 = ac.currentTime + when;
    const src = ac.createBufferSource();
    src.buffer = makeNoiseBuffer(Math.max(0.1, dur + 0.05));
    const filter = ac.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = 0.8;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  // -- SFX definitions ------------------------------------------------------
  const SFX = {
    pickup() {
      // Bright two-note pluck: a small thing found.
      tone({ freq: 660, dur: 0.12, vol: 0.12 });
      tone({ freq: 990, dur: 0.18, vol: 0.1, when: 0.07 });
    },
    combine() {
      // A soft click, then a warm chord blooming.
      noiseBurst({ dur: 0.05, vol: 0.08, freq: 2600 });
      tone({ freq: 392, dur: 0.3, vol: 0.09, when: 0.05 });
      tone({ freq: 494, dur: 0.3, vol: 0.08, when: 0.05 });
      tone({ freq: 587, dur: 0.35, vol: 0.08, when: 0.08 });
    },
    success() {
      // Rising major arpeggio — a puzzle solved, the lamp catching.
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => tone({ freq: f, dur: 0.4, vol: 0.11, when: i * 0.09 }));
      tone({ freq: 1318.5, dur: 0.6, vol: 0.08, when: 0.38 });
    },
    talk() {
      // A soft wooden blip, like a voice clearing its throat.
      tone({ freq: 300, freqEnd: 240, type: 'triangle', dur: 0.09, vol: 0.07 });
      tone({ freq: 360, freqEnd: 300, type: 'triangle', dur: 0.08, vol: 0.05, when: 0.08 });
    },
    bell() {
      // Ship's bell / tower bell: struck sine with a long decay + partial.
      tone({ freq: 784, dur: 1.4, vol: 0.14 });
      tone({ freq: 1176, dur: 1.0, vol: 0.05 });
      tone({ freq: 1568, dur: 0.7, vol: 0.03 });
    },
    click() {
      // UI click: very short, quiet.
      noiseBurst({ dur: 0.03, vol: 0.06, freq: 3200 });
      tone({ freq: 900, freqEnd: 700, type: 'square', dur: 0.04, vol: 0.03 });
    },
    error() {
      // Low dull buzz — that doesn't work here.
      tone({ freq: 180, freqEnd: 140, type: 'sawtooth', dur: 0.22, vol: 0.06 });
      tone({ freq: 120, freqEnd: 100, type: 'square', dur: 0.2, vol: 0.04, when: 0.02 });
    },
    step() {
      // Footstep: filtered noise thud, alternating pitch so walking
      // doesn't sound like a metronome.
      stepAlternate = !stepAlternate;
      noiseBurst({
        dur: 0.07,
        vol: 0.05,
        freq: stepAlternate ? 420 : 340,
        type: 'lowpass',
      });
    },
  };

  // -- public API -----------------------------------------------------------
  function unlock() {
    const ctx = ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    startAmbience();
  }

  function sfx(name) {
    if (!ac || !master) return;
    if (ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }
    const fn = SFX[name];
    if (fn) fn();
  }

  function setMuted(b) {
    mutedFlag = !!b;
    if (master && ac) {
      master.gain.setTargetAtTime(mutedFlag ? 0 : 0.9, ac.currentTime, 0.05);
    }
  }

  function muted() {
    return mutedFlag;
  }

  function setLampLit(b) {
    lampLit = !!b;
    applyHum();
  }

  return { unlock, sfx, setMuted, muted, setLampLit };
}
