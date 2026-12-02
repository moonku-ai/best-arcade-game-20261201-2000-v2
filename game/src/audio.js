// All audio is synthesised at runtime with the Web Audio API — no audio files.
// A small synth voice per sound (oscillator + noise buffer + envelope), a
// master/SFX/music bus structure, and a scheduled sequencer for the music so
// it never depends on setInterval. The context is created lazily and resumed
// on the first user gesture; until then the game stays silent, never broken.
export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    sfxBus: null,
    musicBus: null,
    muted: false,
    musicOn: true,
    nextNoteTime: 0,
    noteIndex: 0,
    intensity: 0,
    volumes: { master: 0.5, sfx: 0.9, music: 0.32 },
  };

  try {
    const saved = JSON.parse(localStorage.getItem('emberfall.settings') || '{}');
    if (typeof saved.muted === 'boolean') audio.muted = saved.muted;
    if (typeof saved.music === 'number') audio.volumes.music = saved.music;
  } catch {
    // A failing LocalStorage must never crash the game.
  }

  function ensure() {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') void audio.ctx.resume();
      return true;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      audio.ctx = new Ctx();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = audio.muted ? 0 : audio.volumes.master;
      audio.master.connect(audio.ctx.destination);
      audio.sfxBus = audio.ctx.createGain();
      audio.sfxBus.gain.value = audio.volumes.sfx;
      audio.sfxBus.connect(audio.master);
      audio.musicBus = audio.ctx.createGain();
      audio.musicBus.gain.value = audio.volumes.music;
      audio.musicBus.connect(audio.master);
      audio.nextNoteTime = audio.ctx.currentTime + 0.1;
    } catch {
      return false;
    }
    return true;
  }

  function tone({ type = 'sine', from = 440, to = null, dur = 0.15, vol = 0.2, when = 0, bus = null }) {
    if (!audio.ctx) return;
    const t0 = audio.ctx.currentTime + when;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, from), t0);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(bus || audio.sfxBus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise({ dur = 0.2, vol = 0.25, filterFreq = 1200, when = 0, type = 'lowpass' }) {
    if (!audio.ctx) return;
    const t0 = audio.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
    const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audio.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.sfxBus);
    src.start(t0);
  }

  // One voice per game moment; repeated sounds vary ±5% in pitch so rapid
  // fire never turns into a machine-gun drone.
  const sfx = {
    shoot() { tone({ type: 'square', from: 660 * (0.95 + Math.random() * 0.1), to: 320, dur: 0.07, vol: 0.08 }); },
    hit() { tone({ type: 'triangle', from: 220, to: 90, dur: 0.09, vol: 0.16 }); noise({ dur: 0.06, vol: 0.1, filterFreq: 2400, type: 'highpass' }); },
    die() { noise({ dur: 0.35, vol: 0.3, filterFreq: 900 }); tone({ type: 'sawtooth', from: 180, to: 40, dur: 0.3, vol: 0.14 }); },
    pickup() { tone({ type: 'sine', from: 880, to: 1320, dur: 0.09, vol: 0.12 }); },
    levelup() {
      [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.22, vol: 0.16, when: i * 0.07 }));
    },
    hurt() { tone({ type: 'sawtooth', from: 140, to: 60, dur: 0.25, vol: 0.25 }); noise({ dur: 0.18, vol: 0.2, filterFreq: 700 }); },
    dash() { noise({ dur: 0.14, vol: 0.14, filterFreq: 3000, type: 'bandpass' }); },
    bomb() { noise({ dur: 0.6, vol: 0.4, filterFreq: 500 }); tone({ type: 'sine', from: 90, to: 28, dur: 0.55, vol: 0.35 }); },
    boss() { tone({ type: 'sawtooth', from: 65, to: 130, dur: 0.7, vol: 0.2 }); tone({ type: 'sawtooth', from: 98, to: 196, dur: 0.7, vol: 0.12, when: 0.1 }); },
    click() { tone({ type: 'square', from: 1200, to: 900, dur: 0.04, vol: 0.08 }); },
    gameover() { [392, 311, 262, 196].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.4, vol: 0.16, when: i * 0.16 })); },
    waveclear() { [523, 784].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.18, vol: 0.14, when: i * 0.09 })); },
  };

  // Music: A-minor bass pulse with a sparse pentatonic arpeggio; a drum-ish
  // noise tick joins when the wave number climbs (intensity 0..1).
  const BASS = [55, 55, 65.41, 49];
  const ARP = [220, 261.63, 329.63, 440, 329.63, 261.63];
  function musicTick() {
    if (!audio.ctx || !audio.musicOn || audio.muted) return;
    const stepDur = 0.21;
    while (audio.nextNoteTime < audio.ctx.currentTime + 0.25) {
      const i = audio.noteIndex;
      const t = audio.nextNoteTime;
      const when = Math.max(0, t - audio.ctx.currentTime);
      const bassNote = BASS[Math.floor(i / 2) % BASS.length];
      if (i % 2 === 0) tone({ type: 'triangle', from: bassNote, dur: stepDur * 1.8, vol: 0.22, when, bus: audio.musicBus });
      if (i % 4 === 2) {
        const arpNote = ARP[(Math.floor(i / 4) + Math.floor(i / 16)) % ARP.length];
        tone({ type: 'sine', from: arpNote * 2, dur: 0.16, vol: 0.07, when, bus: audio.musicBus });
      }
      if (audio.intensity > 0.35 && i % 4 === 0) {
        noise({ dur: 0.05, vol: 0.05 + audio.intensity * 0.06, filterFreq: 5000, type: 'highpass', when });
      }
      audio.nextNoteTime += stepDur;
      audio.noteIndex += 1;
    }
  }

  audio.ensure = ensure;
  audio.sfx = sfx;
  audio.musicTick = musicTick;
  audio.setMuted = function setMuted(muted) {
    audio.muted = muted;
    if (audio.master) audio.master.gain.value = muted ? 0 : audio.volumes.master;
    try { localStorage.setItem('emberfall.settings', JSON.stringify({ muted })); } catch { /* ignore */ }
  };
  return audio;
}
