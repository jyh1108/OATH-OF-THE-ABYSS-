/**
 * 외부 MP3 파일 없이 Web Audio API로 생성하는 경량 다크 판타지 효과음 모듈
 */
const MUTE_KEY = "oath_abyss_sound_muted_v1";

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      this.muted = false;
    }
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0");
    } catch {
      // ignore
    }
    if (!this.muted) this.playClick();
    return this.muted;
  }

  playTone({ freq = 220, endFreq = 160, duration = 0.08, type = "triangle", gain = 0.07 }) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playClick() {
    this.playTone({ freq: 290, endFreq: 170, duration: 0.055, type: "triangle", gain: 0.055 });
  }

  playSteel() {
    this.playTone({ freq: 640, endFreq: 320, duration: 0.11, type: "sawtooth", gain: 0.045 });
    setTimeout(() => {
      this.playTone({ freq: 980, endFreq: 520, duration: 0.09, type: "triangle", gain: 0.04 });
    }, 35);
  }

  playDeploy() {
    this.playTone({ freq: 145, endFreq: 85, duration: 0.28, type: "sawtooth", gain: 0.06 });
    setTimeout(() => {
      this.playTone({ freq: 440, endFreq: 220, duration: 0.18, type: "triangle", gain: 0.05 });
    }, 60);
  }

  playCoin() {
    this.playTone({ freq: 880, endFreq: 1180, duration: 0.08, type: "sine", gain: 0.06 });
    setTimeout(() => {
      this.playTone({ freq: 1320, endFreq: 1580, duration: 0.12, type: "sine", gain: 0.055 });
    }, 65);
  }

  playCard() {
    this.playTone({ freq: 380, endFreq: 210, duration: 0.075, type: "triangle", gain: 0.06 });
  }
}

export const soundFx = new SoundEngine();
