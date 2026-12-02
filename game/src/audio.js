// The desk's ears: every sound is synthesized with WebAudio — pencil scratches, the FIXED
// stamp's thud, the press rumble — so the game ships no audio files and never touches the
// network. The context wakes on the first click or key, as browsers require.

export class DeskAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  /** Create the context on first use (called from a user gesture). */
  wake() {
    if (this.ctx !== null) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  /** A short burst of filtered noise: pencil lead, paper, presses. */
  noise(duration, frequency, gain, type = 'bandpass') {
    if (this.ctx === null || this.muted) return;
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * duration)), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    source.connect(filter).connect(amp).connect(this.master);
    source.start();
  }

  /** A pitched blip with a soft envelope: chimes, buzzes, ticks. */
  tone(frequency, duration, gain, type = 'sine', slideTo = null, delay = 0) {
    if (this.ctx === null || this.muted) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(amp).connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  /** Play the sound a game event names. */
  play(event) {
    if (this.ctx === null || this.muted) return;
    switch (event) {
      case 'circle':
        this.noise(0.16, 2600, 0.25);
        break;
      case 'stamp':
        this.tone(150, 0.16, 0.5, 'sine', 55);
        this.noise(0.09, 700, 0.3, 'lowpass');
        this.tone(660, 0.1, 0.12, 'triangle', null, 0.03);
        break;
      case 'wrong':
        this.tone(190, 0.14, 0.22, 'square', 140);
        break;
      case 'strike':
        this.tone(130, 0.26, 0.3, 'sawtooth', 70);
        this.noise(0.12, 500, 0.2, 'lowpass');
        break;
      case 'tick':
        this.tone(980, 0.04, 0.1, 'square');
        break;
      case 'page':
        this.noise(0.14, 1400, 0.12);
        break;
      case 'pagefixed':
        this.tone(523, 0.11, 0.16, 'triangle');
        this.tone(784, 0.16, 0.16, 'triangle', null, 0.09);
        break;
      case 'press':
        this.noise(0.7, 220, 0.4, 'lowpass');
        this.tone(70, 0.7, 0.3, 'sine', 45);
        break;
      case 'frontpage':
        this.tone(523, 0.13, 0.18, 'triangle');
        this.tone(659, 0.13, 0.18, 'triangle', null, 0.11);
        this.tone(784, 0.24, 0.2, 'triangle', null, 0.22);
        break;
      case 'gameover':
        this.tone(392, 0.22, 0.2, 'triangle');
        this.tone(330, 0.22, 0.2, 'triangle', null, 0.18);
        this.tone(262, 0.4, 0.22, 'triangle', null, 0.36);
        this.noise(0.8, 180, 0.25, 'lowpass');
        break;
      case 'start':
        this.noise(0.18, 1800, 0.14);
        this.tone(440, 0.09, 0.12, 'triangle', null, 0.04);
        break;
      default:
        break;
    }
  }
}
