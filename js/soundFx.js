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

  playForge() {
    this.playTone({ freq: 180, endFreq: 90, duration: 0.14, type: "sawtooth", gain: 0.065 });
    setTimeout(() => {
      this.playTone({ freq: 1120, endFreq: 680, duration: 0.18, type: "triangle", gain: 0.06 });
    }, 40);
    setTimeout(() => {
      this.playTone({ freq: 1480, endFreq: 960, duration: 0.14, type: "sine", gain: 0.045 });
    }, 115);
  }

  playLoot() {
    this.playTone({ freq: 580, endFreq: 860, duration: 0.09, type: "sine", gain: 0.055 });
    setTimeout(() => {
      this.playTone({ freq: 920, endFreq: 1240, duration: 0.11, type: "triangle", gain: 0.05 });
    }, 55);
  }

  playClassSelect(themeKey = "iron") {
    if (themeKey === "shadow") {
      this.playTone({ freq: 520, endFreq: 260, duration: 0.12, type: "sine", gain: 0.055 });
      setTimeout(() => {
        this.playTone({ freq: 860, endFreq: 620, duration: 0.14, type: "triangle", gain: 0.045 });
      }, 45);
      return;
    }
    if (themeKey === "sanctum") {
      this.playTone({ freq: 440, endFreq: 660, duration: 0.16, type: "sine", gain: 0.055 });
      setTimeout(() => {
        this.playTone({ freq: 880, endFreq: 1100, duration: 0.2, type: "triangle", gain: 0.045 });
      }, 50);
      return;
    }
    if (themeKey === "arcane") {
      this.playTone({ freq: 360, endFreq: 740, duration: 0.14, type: "sine", gain: 0.055 });
      setTimeout(() => {
        this.playTone({ freq: 1040, endFreq: 680, duration: 0.16, type: "sine", gain: 0.045 });
      }, 55);
      return;
    }
    if (themeKey === "hunter") {
      this.playTone({ freq: 780, endFreq: 240, duration: 0.09, type: "triangle", gain: 0.06 });
      setTimeout(() => {
        this.playTone({ freq: 520, endFreq: 390, duration: 0.09, type: "sawtooth", gain: 0.035 });
      }, 40);
      return;
    }
    if (themeKey === "blood") {
      this.playTone({ freq: 120, endFreq: 72, duration: 0.2, type: "sawtooth", gain: 0.065 });
      setTimeout(() => {
        this.playTone({ freq: 240, endFreq: 165, duration: 0.16, type: "triangle", gain: 0.05 });
      }, 50);
      return;
    }
    if (themeKey === "locked") {
      this.playTone({ freq: 140, endFreq: 95, duration: 0.12, type: "square", gain: 0.04 });
      return;
    }
    this.playTone({ freq: 155, endFreq: 88, duration: 0.18, type: "triangle", gain: 0.075 });
    setTimeout(() => {
      this.playTone({ freq: 720, endFreq: 420, duration: 0.11, type: "sawtooth", gain: 0.038 });
    }, 35);
  }

  playConfirmOath() {
    this.playTone({ freq: 130, endFreq: 196, duration: 0.24, type: "sawtooth", gain: 0.055 });
    setTimeout(() => {
      this.playTone({ freq: 392, endFreq: 523, duration: 0.26, type: "triangle", gain: 0.065 });
    }, 70);
    setTimeout(() => {
      this.playTone({ freq: 659, endFreq: 784, duration: 0.22, type: "sine", gain: 0.05 });
    }, 145);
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

  playFootstep() {
    this.playTone({ freq: 118, endFreq: 56, duration: 0.085, type: "triangle", gain: 0.07 });
    setTimeout(() => {
      this.playTone({ freq: 165, endFreq: 78, duration: 0.07, type: "sine", gain: 0.045 });
    }, 65);
  }

  playImpact() {
    this.playTone({ freq: 210, endFreq: 68, duration: 0.14, type: "sawtooth", gain: 0.08 });
    setTimeout(() => {
      this.playTone({ freq: 520, endFreq: 190, duration: 0.09, type: "triangle", gain: 0.05 });
    }, 25);
  }

  playShield() {
    this.playTone({ freq: 420, endFreq: 640, duration: 0.11, type: "triangle", gain: 0.06 });
    setTimeout(() => {
      this.playTone({ freq: 760, endFreq: 540, duration: 0.12, type: "sine", gain: 0.045 });
    }, 40);
  }

  playCard() {
    this.playTone({ freq: 380, endFreq: 210, duration: 0.075, type: "triangle", gain: 0.06 });
  }
}

export const soundFx = new SoundEngine();
