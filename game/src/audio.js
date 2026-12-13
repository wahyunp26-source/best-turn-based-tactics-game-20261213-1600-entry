// audio.js — every sound is synthesised with WebAudio at runtime: bowstrings,
// fire, healing chimes and the thud of a shield. No audio files, no network.

let context = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

/** Create the context lazily, on the first user gesture. */
function audioContext() {
  if (muted) return null;
  if (!context) {
    const Factory = window.AudioContext || window.webkitAudioContext;
    if (!Factory) return null;
    context = new Factory();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone({ from, to, seconds, type = 'sine', volume = 0.16, delay = 0 }) {
  const ctx = audioContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + seconds);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + seconds + 0.02);
}

function noiseBurst({ seconds, volume = 0.14, delay = 0, lowpass = 900 }) {
  const ctx = audioContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(start);
}

/** Play one named effect: move, bow, fire, heal, hit, miss, death, victory... */
export function playSound(name) {
  switch (name) {
    case 'select':
      tone({ from: 660, to: 880, seconds: 0.07, type: 'triangle', volume: 0.08 });
      break;
    case 'move':
      tone({ from: 220, to: 180, seconds: 0.06, type: 'triangle', volume: 0.05 });
      tone({ from: 240, to: 190, seconds: 0.06, type: 'triangle', volume: 0.05, delay: 0.09 });
      break;
    case 'bow':
      noiseBurst({ seconds: 0.12, volume: 0.1, lowpass: 3200 });
      tone({ from: 1200, to: 500, seconds: 0.14, type: 'sawtooth', volume: 0.04 });
      break;
    case 'fire':
      noiseBurst({ seconds: 0.45, volume: 0.2, lowpass: 700 });
      tone({ from: 160, to: 60, seconds: 0.4, type: 'sawtooth', volume: 0.1 });
      break;
    case 'hex':
      tone({ from: 900, to: 1400, seconds: 0.25, type: 'sine', volume: 0.1 });
      tone({ from: 1350, to: 700, seconds: 0.3, type: 'triangle', volume: 0.08, delay: 0.08 });
      break;
    case 'heal':
      tone({ from: 523, to: 523, seconds: 0.18, type: 'sine', volume: 0.1 });
      tone({ from: 784, to: 784, seconds: 0.22, type: 'sine', volume: 0.1, delay: 0.12 });
      tone({ from: 1046, to: 1046, seconds: 0.3, type: 'sine', volume: 0.08, delay: 0.24 });
      break;
    case 'hit':
      noiseBurst({ seconds: 0.14, volume: 0.18, lowpass: 500 });
      tone({ from: 140, to: 70, seconds: 0.16, type: 'square', volume: 0.1 });
      break;
    case 'crit':
      noiseBurst({ seconds: 0.22, volume: 0.22, lowpass: 900 });
      tone({ from: 880, to: 220, seconds: 0.22, type: 'sawtooth', volume: 0.12 });
      break;
    case 'miss':
      noiseBurst({ seconds: 0.16, volume: 0.07, lowpass: 4000 });
      break;
    case 'death':
      tone({ from: 392, to: 196, seconds: 0.5, type: 'triangle', volume: 0.14 });
      break;
    case 'turn':
      tone({ from: 440, to: 440, seconds: 0.09, type: 'triangle', volume: 0.07 });
      tone({ from: 587, to: 587, seconds: 0.12, type: 'triangle', volume: 0.07, delay: 0.09 });
      break;
    case 'victory':
      [523, 659, 784, 1046].forEach((note, i) =>
        tone({ from: note, to: note, seconds: 0.34, type: 'triangle', volume: 0.13, delay: i * 0.16 }));
      break;
    case 'defeat':
      [392, 330, 262, 196].forEach((note, i) =>
        tone({ from: note, to: note * 0.97, seconds: 0.4, type: 'triangle', volume: 0.12, delay: i * 0.2 }));
      break;
    default:
      break;
  }
}
