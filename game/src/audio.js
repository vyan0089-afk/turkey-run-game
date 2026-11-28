// All sound is synthesised with WebAudio — no audio files, no network. The context is created
// lazily on the first user gesture (browsers block audio before one), and every effect is a short
// envelope over an oscillator, so nothing allocates during play.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume();
    return context;
  }

  /** One blip: a tone that slides from `from` Hz to `to` Hz over `seconds`. */
  function blip(from, to, seconds, type, volume, delay) {
    if (muted) return;
    const audio = ensure();
    if (audio === null) return;
    const start = audio.currentTime + (delay || 0);
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type || 'sine';
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
    gain.gain.setValueAtTime(volume || 0.12, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  }

  /** A short burst of noise for a thud: a low triangle wave falling fast. */
  function thud() {
    blip(160, 45, 0.22, 'triangle', 0.22);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMuted() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    jump() {
      blip(280, 620, 0.16, 'sine', 0.1);
    },
    gobble() {
      blip(520, 340, 0.09, 'square', 0.05);
      blip(480, 300, 0.09, 'square', 0.05, 0.09);
    },
    corn() {
      blip(880, 1320, 0.1, 'sine', 0.12);
    },
    pie() {
      blip(660, 990, 0.12, 'sine', 0.12);
      blip(990, 1320, 0.12, 'sine', 0.1, 0.1);
    },
    feather() {
      blip(784, 784, 0.09, 'sine', 0.12);
      blip(988, 988, 0.09, 'sine', 0.12, 0.09);
      blip(1175, 1175, 0.16, 'sine', 0.12, 0.18);
    },
    hit() {
      thud();
      blip(220, 90, 0.25, 'sawtooth', 0.1);
    },
    spotted() {
      blip(392, 392, 0.1, 'square', 0.08);
      blip(392, 392, 0.1, 'square', 0.08, 0.14);
    },
    hide() {
      blip(500, 240, 0.2, 'sine', 0.07);
    },
    caught() {
      blip(392, 370, 0.18, 'triangle', 0.14);
      blip(370, 330, 0.18, 'triangle', 0.14, 0.18);
      blip(330, 247, 0.36, 'triangle', 0.14, 0.36);
    },
    escaped() {
      const notes = [523, 659, 784, 1047];
      for (let index = 0; index < notes.length; index += 1) {
        blip(notes[index], notes[index], 0.16, 'sine', 0.13, index * 0.13);
      }
      blip(1319, 1319, 0.3, 'sine', 0.12, 0.52);
    },
    click() {
      blip(700, 700, 0.05, 'sine', 0.08);
    },
  };
}
