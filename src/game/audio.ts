export type BgmTempoMode = 'prep' | 'normal' | 'boss';
export type BgmStage = 1 | 2 | 3;

interface PendingTone {
  freq: number;
  endFreq: number;
  duration: number;
  type: OscillatorType;
  vol: number;
  delay: number;
  queuedAt: number;
}

export class CozyAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private silentBuffer: AudioBuffer | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private isResuming = false;
  private warmedUp = false;
  private mediaSessionUnlocked = false;
  private silentAudioEl: HTMLAudioElement | null = null;
  private pendingTones: PendingTone[] = [];
  private listenersBound = false;

  public bgmEnabled = true;
  public sfxEnabled = true;
  public tempoMode: BgmTempoMode = 'prep';
  public bgmStage: BgmStage = 1;
  private shouldPlayCheck: () => boolean = () => true;

  public setPlayCondition(fn: () => boolean): void {
    this.shouldPlayCheck = fn;
  }

  public isRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  public getDiagnostics(): {
    state: string;
    warmedUp: boolean;
    bgmActive: boolean;
    tempoMode: BgmTempoMode;
    bgmStage: BgmStage;
  } {
    return {
      state: this.ctx?.state || 'uninitialized',
      warmedUp: this.warmedUp,
      bgmActive: this.bgmTimer !== null,
      tempoMode: this.tempoMode,
      bgmStage: this.bgmStage,
    };
  }

  public bindGlobalUnlock(): () => void {
    if (typeof window === 'undefined' || this.listenersBound) {
      return () => {};
    }
    this.listenersBound = true;

    const handleGesture = () => {
      this.unlock(() => {
        if (this.bgmEnabled && this.shouldPlayCheck()) {
          this.startBGM(false);
        }
      });
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        this.warmedUp = false;
        this.syncGainLevels();
      }
    };

    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'touchstart',
      'touchend',
      'mousedown',
      'keydown',
      'click',
    ];
    events.forEach((evt) => {
      window.addEventListener(evt, handleGesture, { capture: true, passive: true });
    });
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pageshow', handleVisibility);
    window.addEventListener('focus', handleVisibility);

    return () => {
      this.listenersBound = false;
      events.forEach((evt) => {
        window.removeEventListener(evt, handleGesture, { capture: true });
      });
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pageshow', handleVisibility);
      window.removeEventListener('focus', handleVisibility);
    };
  }

  private ensureContextGraph(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (this.ctx && this.ctx.state === 'closed') {
      this.ctx = null;
      this.masterGain = null;
      this.bgmGain = null;
      this.sfxGain = null;
      this.noiseBuffer = null;
      this.silentBuffer = null;
      this.warmedUp = false;
    }

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      // Gunakan sample rate & latensi default perangkat agar driver Mini-PC/Laptop/HDMI/Bluetooth/Tablet/HP tidak bisu
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(1.0, this.ctx.currentTime);

      // Limiter lembut untuk mencegah clipping tanpa mengecilkan volume lagu
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-6, this.ctx.currentTime);
      compressor.knee.setValueAtTime(12, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(2.5, this.ctx.currentTime);
      compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
      compressor.release.setValueAtTime(0.12, this.ctx.currentTime);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.setValueAtTime(this.bgmEnabled ? 0.92 : 0, this.ctx.currentTime);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.setValueAtTime(this.sfxEnabled ? 1.0 : 0, this.ctx.currentTime);

      this.bgmGain.connect(compressor);
      this.sfxGain.connect(compressor);
      compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      const sampleRate = this.ctx.sampleRate || 44100;
      const bufferSize = Math.max(1, Math.floor(sampleRate * 0.5));
      this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.silentBuffer = this.ctx.createBuffer(1, 256, sampleRate);

      this.ctx.onstatechange = () => {
        if (!this.ctx) return;
        if (this.ctx.state === 'running') {
          this.isResuming = false;
          this.syncGainLevels();
          this.warmUpOutput();
          this.flushPendingTones();
          if (this.bgmEnabled && this.shouldPlayCheck() && this.bgmTimer === null) {
            this.startBGM(false);
          }
        } else {
          this.warmedUp = false;
        }
      };
    }

    return this.ctx;
  }

  private syncGainLevels(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.setValueAtTime(1.0, now);
    }
    if (this.bgmGain) {
      this.bgmGain.gain.setValueAtTime(this.bgmEnabled ? 0.92 : 0, now);
    }
    if (this.sfxGain) {
      this.sfxGain.gain.setValueAtTime(this.sfxEnabled ? 1.0 : 0, now);
    }
  }

  /**
   * Membangunkan jalur audio OS pada iOS Safari / Android Chrome / Desktop (HDMI/Bluetooth)
   * menggunakan elemen <audio> WAV hening mini pada user gesture, lalu langsung melepaskannya
   * agar Web Audio tidak ter-duck oleh sistem.
   */
  private unlockMediaAudioSession(): void {
    if (this.mediaSessionUnlocked || typeof Audio === 'undefined') return;
    try {
      if (!this.silentAudioEl) {
        const silentWav =
          'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
        const el = new Audio(silentWav);
        el.setAttribute('playsinline', 'true');
        el.volume = 0.01;
        this.silentAudioEl = el;
      }
      const el = this.silentAudioEl;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        void playPromise
          .then(() => {
            this.mediaSessionUnlocked = true;
            try {
              el.pause();
              el.currentTime = 0;
            } catch {
              // ignore
            }
          })
          .catch(() => {
            // Akan dicoba lagi pada interaksi berikutnya jika diblokir autoplay
          });
      } else {
        this.mediaSessionUnlocked = true;
      }
    } catch {
      // Abaikan jika browser membatasi Audio element
    }
  }

  /**
   * Memainkan buffer & oscillator hening singkat HANYA ketika AudioContext sudah 'running'
   * agar status warmedUp tidak pernah terkunci palsu saat context masih suspended.
   */
  private warmUpOutput(): void {
    if (!this.ctx || this.ctx.state !== 'running' || !this.silentBuffer || this.warmedUp) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.silentBuffer;
      src.connect(this.ctx.destination);
      src.start(0);

      // Pancing node oscillator ber-gain nyaris nol agar mixer hardware langsung terbuka
      const osc = this.ctx.createOscillator();
      const zeroGain = this.ctx.createGain();
      zeroGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      osc.connect(zeroGain);
      zeroGain.connect(this.ctx.destination);
      osc.start(this.ctx.currentTime);
      osc.stop(this.ctx.currentTime + 0.02);

      this.warmedUp = true;
    } catch {
      // Abaikan jika dipanggil di luar user gesture aktif
    }
  }

  private flushPendingTones(): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running' || !this.sfxEnabled) {
      this.pendingTones = [];
      return;
    }
    const nowMs = Date.now();
    const toPlay = this.pendingTones.filter((t) => nowMs - t.queuedAt < 1100);
    this.pendingTones = [];
    for (const item of toPlay) {
      this.scheduleToneNow(
        item.freq,
        item.endFreq,
        item.duration,
        item.type,
        item.vol,
        item.delay
      );
    }
  }

  public unlock(onReady?: () => void): void {
    try {
      this.unlockMediaAudioSession();
      const ctx = this.ensureContextGraph();
      if (!ctx) return;

      this.syncGainLevels();

      if (ctx.state === 'running') {
        this.isResuming = false;
        this.warmUpOutput();
        this.flushPendingTones();
        if (onReady) onReady();
        return;
      }

      if (this.isResuming) {
        // Jangan biarkan flag lama memblokir gesture baru — tetap panggil resume pada gesture user
        this.isResuming = false;
      }

      this.isResuming = true;
      void ctx
        .resume()
        .then(() => {
          this.isResuming = false;
          this.syncGainLevels();
          this.warmUpOutput();
          this.flushPendingTones();
          if (this.ctx?.state === 'running' && onReady) {
            onReady();
          }
        })
        .catch(() => {
          this.isResuming = false;
        });
    } catch {
      this.isResuming = false;
    }
  }

  public setBGM(enabled: boolean): void {
    this.bgmEnabled = enabled;
    if (enabled) {
      this.unlock(() => {
        this.syncGainLevels();
        if (this.bgmEnabled && this.shouldPlayCheck()) {
          this.startBGM(false);
        }
      });
    } else {
      if (this.bgmGain && this.ctx) {
        this.bgmGain.gain.setValueAtTime(0, this.ctx.currentTime);
      }
      this.stopBGM();
    }
  }

  public setSFX(enabled: boolean): void {
    this.sfxEnabled = enabled;
    if (enabled) {
      this.unlock(() => {
        this.syncGainLevels();
      });
    } else if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setValueAtTime(0, this.ctx.currentTime);
    }
  }

  public setBGMStage(stage: BgmStage): void {
    this.setBGMState(this.tempoMode, stage);
  }

  public setBGMTempoMode(mode: BgmTempoMode, stage?: BgmStage): void {
    this.setBGMState(mode, stage ?? this.bgmStage);
  }

  public setBGMState(mode: BgmTempoMode, stage: BgmStage): void {
    if (this.tempoMode === mode && this.bgmStage === stage) return;
    this.tempoMode = mode;
    this.bgmStage = stage;
    this.bgmStep = 0;
    if (this.bgmEnabled && this.shouldPlayCheck()) {
      this.startBGM(true);
    }
  }

  private getStepIntervalMs(): number {
    if (this.tempoMode === 'boss') {
      return this.bgmStage === 3 ? 128 : this.bgmStage === 2 ? 138 : 150;
    }
    if (this.tempoMode === 'normal') {
      return this.bgmStage === 3 ? 178 : this.bgmStage === 2 ? 194 : 215;
    }
    return this.bgmStage === 3 ? 240 : this.bgmStage === 2 ? 255 : 275;
  }

  public startBGM(forceRestart = false): void {
    if (!this.bgmEnabled) return;
    if (this.bgmTimer !== null && !forceRestart) {
      this.syncGainLevels();
      if (this.ctx?.state === 'running' && this.shouldPlayCheck() && this.bgmStep === 0) {
        this.playBGMStep(this.bgmStep++);
      }
      return;
    }

    this.stopBGM();
    const stepMs = this.getStepIntervalMs();

    this.syncGainLevels();
    if (this.ctx?.state === 'running' && this.shouldPlayCheck()) {
      this.playBGMStep(this.bgmStep++);
    }

    this.bgmTimer = window.setInterval(() => {
      if (!this.bgmEnabled || !this.shouldPlayCheck()) return;
      if (!this.ctx || this.ctx.state !== 'running') {
        // Jangan panggil ctx.resume() di luar user gesture agar Chromium/Safari tidak menggantung
        return;
      }
      this.playBGMStep(this.bgmStep++);
    }, stepMs);
  }

  public stopBGM(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private playBGMNote(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    peakGain: number,
    filterFreq = 0
  ): void {
    if (!this.ctx || !this.bgmGain || this.ctx.state !== 'running') return;
    const safeFreq = Math.max(20, freq);
    const safeEndFreq = Math.max(20, endFreq || freq);
    const safePeak = Math.max(0.005, peakGain);
    const now = this.ctx.currentTime + 0.015;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(safeFreq, now);
    if (safeEndFreq !== safeFreq) {
      osc.frequency.exponentialRampToValueAtTime(safeEndFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(safePeak, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + duration);

    if (filterFreq > 0) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreq, now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(this.bgmGain);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private playBGMNoise(
    duration: number,
    filterType: BiquadFilterType,
    filterFreq: number,
    peakGain: number
  ): void {
    if (!this.ctx || !this.bgmGain || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + 0.015;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.005, peakGain), now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  private playBGMStep(step: number): void {
    if (!this.ctx || this.ctx.state !== 'running') return;

    if (this.tempoMode === 'boss') {
      const s = step % 16;

      if (this.bgmStage === 3) {
        // Babak 3 Boss (Raja Termul Kaisar Final) — C Minor / Chromatic Showdown
        if (s % 4 === 0) {
          this.playBGMNote(116, 32, 0.14, 'sine', 0.5);
          this.playBGMNote(65.41, 28, 0.15, 'triangle', 0.36);
        } else if (s % 8 === 6) {
          this.playBGMNote(96, 30, 0.12, 'sine', 0.36);
        }

        const kaisarBass = [
          65.41, 65.41, 98.0, 65.41,
          103.83, 98.0, 87.31, 98.0,
          77.78, 77.78, 116.54, 77.78,
          73.42, 87.31, 98.0, 123.47,
        ];
        this.playBGMNote(kaisarBass[s], kaisarBass[s], 0.13, 'sawtooth', 0.24, 680);

        const kaisarLead = [
          523.25, 0, 622.25, 587.33,
          523.25, 493.88, 466.16, 440.0,
          392.0, 466.16, 523.25, 622.25,
          783.99, 698.46, 622.25, 587.33,
        ];
        if (kaisarLead[s] > 0) {
          this.playBGMNote(kaisarLead[s], kaisarLead[s] * 0.994, 0.15, 'triangle', 0.25, 2400);
          this.playBGMNote(kaisarLead[s] * 0.5, kaisarLead[s] * 0.5, 0.14, 'sawtooth', 0.14, 1250);
        }

        if (s % 4 === 2 || s === 15) {
          this.playBGMNoise(0.11, 'bandpass', 1800, 0.2);
        } else {
          this.playBGMNoise(0.035, 'highpass', 5800, 0.085);
        }
        return;
      }

      if (this.bgmStage === 2) {
        // Babak 2 Boss (Raja Termul Amuk Ganda) — F# Minor Twin-Strike Duel
        if (s % 8 === 0 || s % 8 === 3) {
          this.playBGMNote(98, 32, 0.15, 'sine', 0.46);
          this.playBGMNote(55, 28, 0.15, 'triangle', 0.34);
        }

        const rageBass = [
          92.5, 92.5, 110.0, 92.5,
          123.47, 138.59, 123.47, 110.0,
          92.5, 110.0, 123.47, 146.83,
          138.59, 123.47, 110.0, 98.0,
        ];
        this.playBGMNote(rageBass[s], rageBass[s], 0.135, 'sawtooth', 0.22, 650);

        const rageLead = [
          369.99, 440.0, 493.88, 0,
          554.37, 493.88, 440.0, 369.99,
          587.33, 0, 554.37, 493.88,
          659.25, 554.37, 493.88, 440.0,
        ];
        if (rageLead[s] > 0) {
          this.playBGMNote(rageLead[s], rageLead[s] * 0.992, 0.15, 'triangle', 0.24, 2250);
          this.playBGMNote(rageLead[s] * 0.5, rageLead[s] * 0.5, 0.15, 'sawtooth', 0.13, 1200);
        }

        if (s % 4 === 2) {
          this.playBGMNoise(0.11, 'bandpass', 1650, 0.18);
        } else if (s % 2 === 1) {
          this.playBGMNoise(0.04, 'highpass', 5600, 0.09);
        }
        return;
      }

      // Babak 1 Boss (Raja Termul Pertama) — E Phrygian Duel
      if (s % 8 === 0) {
        this.playBGMNote(104, 34, 0.15, 'sine', 0.48);
        this.playBGMNote(58, 28, 0.16, 'triangle', 0.34);
      } else if (s % 8 === 2) {
        this.playBGMNote(88, 30, 0.17, 'sine', 0.42);
        this.playBGMNote(52, 26, 0.17, 'triangle', 0.28);
      }

      const bossBass = [
        82.41, 82.41, 87.31, 82.41,
        103.83, 110.0, 98.0, 87.31,
        82.41, 82.41, 98.0, 87.31,
        73.42, 77.78, 82.41, 98.0,
      ];
      this.playBGMNote(bossBass[s], bossBass[s], 0.14, 'sawtooth', 0.22, 620);

      const bossLead = [
        329.63, 0, 349.23, 415.3,
        440.0, 415.3, 349.23, 329.63,
        493.88, 0, 523.25, 493.88,
        440.0, 415.3, 392.0, 329.63,
      ];
      if (bossLead[s] > 0) {
        this.playBGMNote(bossLead[s], bossLead[s] * 0.992, 0.16, 'triangle', 0.24, 2100);
        this.playBGMNote(bossLead[s] * 0.5, bossLead[s] * 0.5, 0.16, 'sawtooth', 0.12, 1150);
      }

      if (s % 4 === 2) {
        this.playBGMNoise(0.11, 'bandpass', 1550, 0.18);
      } else if (s % 2 === 1) {
        this.playBGMNoise(0.04, 'highpass', 5400, 0.09);
      }
      return;
    }

    if (this.tempoMode === 'normal') {
      const s = step % 32;

      if (this.bgmStage === 3) {
        // Babak 3 Normal (Gelombang 11–14, Pasukan Elit Menuju Final) — A Minor Heroic Anthem
        const eliteMelody = [
          440.0, 0, 523.25, 659.25, 587.33, 523.25, 493.88, 440.0,
          659.25, 0, 783.99, 880.0, 783.99, 659.25, 587.33, 0,
          698.46, 659.25, 587.33, 523.25, 493.88, 523.25, 587.33, 659.25,
          880.0, 783.99, 659.25, 587.33, 523.25, 493.88, 440.0, 0,
        ];
        const eliteBass = [
          110.0, 110.0, 164.81, 146.83, 110.0, 0, 164.81, 130.81,
          174.61, 174.61, 220.0, 196.0, 174.61, 0, 196.0, 0,
          146.83, 146.83, 196.0, 174.61, 164.81, 0, 196.0, 164.81,
          130.81, 146.83, 164.81, 196.0, 220.0, 164.81, 110.0, 0,
        ];
        if (eliteMelody[s] > 0) {
          this.playBGMNote(eliteMelody[s], eliteMelody[s], 0.16, 'triangle', 0.25, 2600);
          this.playBGMNote(eliteMelody[s] * 0.5, eliteMelody[s] * 0.5, 0.14, 'sawtooth', 0.085, 1100);
        }
        if (eliteBass[s] > 0) {
          this.playBGMNote(eliteBass[s], eliteBass[s], 0.16, 'triangle', 0.25, 760);
        }
        if (s % 4 === 2) {
          this.playBGMNote(1020, 820, 0.05, 'sine', 0.085);
          this.playBGMNoise(0.065, 'bandpass', 2600, 0.085);
        } else if (s % 2 === 1) {
          this.playBGMNoise(0.032, 'highpass', 5600, 0.065);
        }
        if (s % 8 === 4) {
          const roots = [220.0, 174.61, 146.83, 164.81];
          const root = roots[Math.floor(s / 8)];
          this.playBGMNote(root, root, 0.15, 'triangle', 0.11, 1400);
          this.playBGMNote(root * 1.5, root * 1.5, 0.15, 'sine', 0.085, 1400);
        }
        return;
      }

      if (this.bgmStage === 2) {
        // Babak 2 Normal (Gelombang 6–9, Setelah Raja 1 Kalah) — D Dorian Groove
        const stage2Melody = [
          587.33, 0, 698.46, 587.33, 523.25, 587.33, 659.25, 440.0,
          587.33, 659.25, 698.46, 880.0, 783.99, 698.46, 659.25, 0,
          440.0, 523.25, 587.33, 698.46, 659.25, 587.33, 523.25, 493.88,
          440.0, 493.88, 523.25, 587.33, 659.25, 523.25, 587.33, 0,
        ];
        const stage2Bass = [
          146.83, 0, 220.0, 174.61, 130.81, 0, 196.0, 0,
          146.83, 0, 196.0, 220.0, 174.61, 0, 164.81, 0,
          116.54, 0, 174.61, 146.83, 130.81, 0, 196.0, 0,
          196.0, 0, 164.81, 146.83, 146.83, 0, 220.0, 0,
        ];
        if (stage2Melody[s] > 0) {
          this.playBGMNote(stage2Melody[s], stage2Melody[s], 0.17, 'triangle', 0.24, 2400);
          this.playBGMNote(stage2Melody[s] * 1.5, stage2Melody[s] * 1.5, 0.08, 'sine', 0.065);
        }
        if (stage2Bass[s] > 0) {
          this.playBGMNote(stage2Bass[s], stage2Bass[s], 0.19, 'triangle', 0.24, 740);
        }
        if (s % 4 === 2) {
          this.playBGMNote(840, 690, 0.05, 'sine', 0.08);
          this.playBGMNoise(0.06, 'bandpass', 2200, 0.08);
        } else if (s % 2 === 1) {
          this.playBGMNoise(0.035, 'highpass', 5000, 0.06);
        }
        if (s % 8 === 4) {
          const roots = [293.66, 261.63, 233.08, 220.0];
          const root = roots[Math.floor(s / 8)];
          this.playBGMNote(root, root, 0.16, 'triangle', 0.1, 1350);
          this.playBGMNote(root * 1.189, root * 1.189, 0.16, 'triangle', 0.09, 1350);
        }
        return;
      }

      // Babak 1 Normal (Gelombang 1–4) — C Major Ceria
      const combatMelody = [
        523.25, 659.25, 783.99, 659.25, 587.33, 0, 523.25, 440.0,
        523.25, 587.33, 659.25, 783.99, 880.0, 0, 783.99, 659.25,
        587.33, 659.25, 698.46, 659.25, 587.33, 523.25, 493.88, 392.0,
        440.0, 493.88, 523.25, 659.25, 587.33, 493.88, 523.25, 0,
      ];
      const combatBass = [
        130.81, 0, 196.0, 164.81, 146.83, 0, 196.0, 0,
        110.0, 0, 164.81, 130.81, 174.61, 0, 196.0, 0,
        174.61, 0, 130.81, 174.61, 196.0, 0, 146.83, 0,
        196.0, 0, 164.81, 146.83, 130.81, 0, 196.0, 0,
      ];

      if (combatMelody[s] > 0) {
        this.playBGMNote(combatMelody[s], combatMelody[s], 0.18, 'triangle', 0.25, 2400);
        this.playBGMNote(combatMelody[s] * 2, combatMelody[s] * 2, 0.09, 'sine', 0.075);
      }
      if (combatBass[s] > 0) {
        this.playBGMNote(combatBass[s], combatBass[s], 0.2, 'triangle', 0.24, 720);
      }

      if (s % 4 === 2) {
        this.playBGMNote(920, 760, 0.05, 'sine', 0.08);
        this.playBGMNoise(0.06, 'bandpass', 2400, 0.075);
      } else if (s % 2 === 1) {
        this.playBGMNoise(0.035, 'highpass', 5200, 0.06);
      }

      if (s % 8 === 4) {
        const chordRoots = [261.63, 220.0, 174.61, 196.0];
        const root = chordRoots[Math.floor(s / 8)];
        this.playBGMNote(root, root, 0.16, 'triangle', 0.1, 1350);
        this.playBGMNote(root * 1.25, root * 1.25, 0.16, 'triangle', 0.09, 1350);
      }
      return;
    }

    const s = step % 32;

    if (this.bgmStage === 3) {
      // Babak 3 Prep (Persiapan Menuju Gelombang 11–15) — A Minor Epik
      const prep3Melody = [
        440.0, 0, 523.25, 659.25, 587.33, 0, 523.25, 493.88,
        440.0, 523.25, 659.25, 0, 880.0, 0, 783.99, 0,
        698.46, 0, 659.25, 587.33, 523.25, 0, 493.88, 392.0,
        440.0, 493.88, 523.25, 0, 659.25, 0, 440.0, 0,
      ];
      const prep3Bass = [
        110.0, 0, 0, 164.81, 220.0, 0, 164.81, 0,
        174.61, 0, 0, 130.81, 174.61, 0, 196.0, 0,
        146.83, 0, 0, 174.61, 220.0, 0, 196.0, 0,
        164.81, 0, 0, 196.0, 164.81, 0, 110.0, 0,
      ];
      if (prep3Melody[s] > 0) {
        this.playBGMNote(prep3Melody[s], prep3Melody[s], 0.22, 'triangle', 0.22, 2350);
        this.playBGMNote(prep3Melody[s] * 1.5, prep3Melody[s] * 1.5, 0.1, 'sine', 0.055);
      }
      if (prep3Bass[s] > 0) {
        this.playBGMNote(prep3Bass[s], prep3Bass[s], 0.24, 'triangle', 0.21, 660);
      }
      if (s % 4 === 2) {
        const bar = Math.floor(s / 8);
        const chords = [
          [220.0, 261.63, 329.63],
          [174.61, 220.0, 261.63],
          [146.83, 174.61, 220.0],
          [164.81, 207.65, 246.94],
        ];
        chords[bar].forEach((cf) => {
          this.playBGMNote(cf, cf, 0.18, 'triangle', 0.075, 1150);
        });
      }
      if (s % 2 === 0) {
        this.playBGMNoise(0.036, 'highpass', 5100, 0.055);
      }
      return;
    }

    if (this.bgmStage === 2) {
      // Babak 2 Prep (Persiapan Menuju Gelombang 6–10) — G Major / E Minor Santai Segar
      const prep2Melody = [
        392.0, 0, 493.88, 587.33, 659.25, 0, 587.33, 493.88,
        392.0, 493.88, 587.33, 0, 523.25, 0, 493.88, 0,
        659.25, 0, 587.33, 523.25, 493.88, 0, 440.0, 392.0,
        440.0, 493.88, 523.25, 0, 587.33, 0, 392.0, 0,
      ];
      const prep2Bass = [
        196.0, 0, 0, 146.83, 196.0, 0, 146.83, 0,
        164.81, 0, 0, 123.47, 164.81, 0, 146.83, 0,
        130.81, 0, 0, 164.81, 196.0, 0, 164.81, 0,
        146.83, 0, 0, 174.61, 196.0, 0, 146.83, 0,
      ];
      if (prep2Melody[s] > 0) {
        this.playBGMNote(prep2Melody[s], prep2Melody[s], 0.24, 'triangle', 0.22, 2350);
        this.playBGMNote(prep2Melody[s] * 2, prep2Melody[s] * 2, 0.1, 'sine', 0.05);
      }
      if (prep2Bass[s] > 0) {
        this.playBGMNote(prep2Bass[s], prep2Bass[s], 0.24, 'triangle', 0.2, 640);
      }
      if (s % 4 === 2) {
        const bar = Math.floor(s / 8);
        const chords = [
          [196.0, 246.94, 293.66],
          [164.81, 196.0, 246.94],
          [130.81, 164.81, 196.0],
          [146.83, 185.0, 220.0],
        ];
        chords[bar].forEach((cf) => {
          this.playBGMNote(cf, cf, 0.18, 'triangle', 0.075, 1150);
        });
      }
      if (s % 2 === 0) {
        this.playBGMNoise(0.038, 'highpass', 4900, 0.052);
      }
      return;
    }

    // Babak 1 Prep (Persiapan Awal Gelombang 1) — C Major Hangat
    const prepMelody = [
      523.25, 0, 659.25, 587.33, 523.25, 0, 392.0, 440.0,
      523.25, 587.33, 659.25, 0, 587.33, 0, 523.25, 0,
      440.0, 0, 523.25, 659.25, 587.33, 0, 493.88, 392.0,
      440.0, 493.88, 523.25, 0, 392.0, 0, 523.25, 0,
    ];
    const prepHarmony = [
      329.63, 0, 0, 0, 392.0, 0, 0, 0,
      329.63, 0, 440.0, 0, 392.0, 0, 329.63, 0,
      349.23, 0, 0, 0, 392.0, 0, 0, 0,
      349.23, 0, 392.0, 0, 293.66, 0, 329.63, 0,
    ];

    if (prepMelody[s] > 0) {
      this.playBGMNote(prepMelody[s], prepMelody[s], 0.25, 'triangle', 0.22, 2400);
      this.playBGMNote(prepMelody[s] * 2, prepMelody[s] * 2, 0.11, 'sine', 0.055);
    }
    if (prepHarmony[s] > 0) {
      this.playBGMNote(prepHarmony[s], prepHarmony[s], 0.26, 'triangle', 0.12, 1400);
    }

    if (s % 4 === 2) {
      const bar = Math.floor(s / 8);
      const chords = [
        [261.63, 329.63, 392.0],
        [220.0, 261.63, 329.63],
        [174.61, 220.0, 261.63],
        [196.0, 246.94, 293.66],
      ];
      chords[bar].forEach((cf) => {
        this.playBGMNote(cf, cf, 0.18, 'triangle', 0.075, 1150);
      });
    }

    const prepBass = [
      130.81, 0, 0, 164.81, 196.0, 0, 164.81, 0,
      110.0, 0, 0, 130.81, 164.81, 0, 146.83, 0,
      174.61, 0, 0, 130.81, 174.61, 0, 196.0, 0,
      196.0, 0, 0, 146.83, 196.0, 0, 164.81, 0,
    ];
    if (prepBass[s] > 0) {
      this.playBGMNote(prepBass[s], prepBass[s], 0.25, 'triangle', 0.2, 620);
    }

    if (s % 2 === 0) {
      this.playBGMNoise(0.038, 'highpass', 4800, 0.05);
    }
  }

  private scheduleToneNow(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    vol: number,
    delay: number
  ): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const safeFreq = Math.max(20, freq);
    const safeEndFreq = Math.max(20, endFreq || freq);
    const safeVol = Math.min(0.65, Math.max(0.02, vol * 1.45));
    const now = this.ctx.currentTime + 0.01 + Math.max(0, delay);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(safeFreq, now);
    if (safeEndFreq !== safeFreq) {
      osc.frequency.exponentialRampToValueAtTime(safeEndFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(safeVol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  public playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    vol = 0.14,
    delay = 0
  ): void {
    if (!this.sfxEnabled) return;

    this.ensureContextGraph();
    if (this.ctx && this.ctx.state === 'running') {
      this.scheduleToneNow(freq, endFreq, duration, type, vol, delay);
    } else if (this.pendingTones.length < 18) {
      this.pendingTones.push({
        freq,
        endFreq,
        duration,
        type,
        vol,
        delay,
        queuedAt: Date.now(),
      });
    }
  }

  public playUiClick(): void {
    this.playTone(540, 740, 0.055, 'triangle', 0.14);
  }

  public playPlant(): void {
    this.playTone(300, 520, 0.12, 'triangle', 0.2);
    this.playTone(480, 680, 0.1, 'sine', 0.14, 0.04);
  }

  public playShovel(): void {
    this.playTone(400, 150, 0.18, 'triangle', 0.22);
    this.playTone(220, 115, 0.13, 'sine', 0.15, 0.05);
  }

  public playShoot(): void {
    const jitter = 0.94 + Math.random() * 0.12;
    this.playTone(580 * jitter, 280 * jitter, 0.09, 'triangle', 0.13);
  }

  public playEnemySpit(): void {
    const jitter = 0.92 + Math.random() * 0.15;
    this.playTone(310 * jitter, 175 * jitter, 0.12, 'sawtooth', 0.13);
    this.playTone(470 * jitter, 240 * jitter, 0.08, 'sine', 0.1, 0.03);
  }

  public playLightningSpit(): void {
    const jitter = 0.94 + Math.random() * 0.12;
    this.playTone(880 * jitter, 420 * jitter, 0.1, 'triangle', 0.14);
    this.playTone(1240 * jitter, 660 * jitter, 0.07, 'sine', 0.1, 0.02);
  }

  public playShieldBash(): void {
    this.playTone(165, 62, 0.16, 'triangle', 0.22);
    this.playTone(280, 110, 0.11, 'sawtooth', 0.13, 0.02);
  }

  public playHit(): void {
    const jitter = 0.92 + Math.random() * 0.16;
    this.playTone(255 * jitter, 130 * jitter, 0.085, 'triangle', 0.14);
  }

  public playArmorHit(): void {
    const jitter = 0.95 + Math.random() * 0.1;
    this.playTone(760 * jitter, 420 * jitter, 0.09, 'square', 0.1);
    this.playTone(1140 * jitter, 880 * jitter, 0.08, 'triangle', 0.11, 0.02);
  }

  public playSun(): void {
    this.playTone(659.25, 987.77, 0.14, 'sine', 0.17);
    this.playTone(987.77, 1318.51, 0.16, 'sine', 0.14, 0.05);
  }

  public playFrogCroak(isBoss = false): void {
    if (!this.sfxEnabled) return;
    if (isBoss) {
      this.playTone(120, 78, 0.26, 'sawtooth', 0.22, 0.0);
      this.playTone(98, 140, 0.3, 'sawtooth', 0.24, 0.18);
    } else {
      const pitch = 0.9 + Math.random() * 0.22;
      this.playTone(195 * pitch, 275 * pitch, 0.11, 'sawtooth', 0.14, 0.0);
      this.playTone(180 * pitch, 250 * pitch, 0.11, 'triangle', 0.14, 0.11);
    }
  }

  public playFrogBite(): void {
    this.playTone(185, 105, 0.085, 'triangle', 0.14);
    this.playTone(235, 145, 0.065, 'sine', 0.11, 0.04);
  }

  public playBossHeartbeat(): void {
    if (!this.sfxEnabled) return;
    this.playTone(90, 36, 0.15, 'sine', 0.28, 0.0);
    this.playTone(75, 32, 0.17, 'sine', 0.22, 0.18);
  }

  public playError(): void {
    this.playTone(195, 135, 0.15, 'sawtooth', 0.12);
  }

  public playExplosion(): void {
    this.playTone(145, 34, 0.48, 'sawtooth', 0.3);
    this.playTone(98, 28, 0.52, 'triangle', 0.28, 0.03);
  }

  public playMower(): void {
    this.playTone(250, 460, 0.13, 'triangle', 0.22, 0.0);
    this.playTone(320, 580, 0.16, 'triangle', 0.22, 0.08);
    this.playTone(190, 95, 0.1, 'sine', 0.18, 0.18);
    this.playTone(205, 105, 0.1, 'sine', 0.18, 0.29);
  }

  public playWaveChant(repeats = 3): void {
    if (!this.sfxEnabled) return;
    for (let i = 0; i < repeats; i++) {
      const offset = i * 0.44;
      this.playTone(300, 200, 0.13, 'triangle', 0.16, offset);
      this.playTone(225, 270, 0.15, 'sine', 0.16, offset + 0.14);
    }
  }

  public playBossWarning(): void {
    if (!this.sfxEnabled) return;
    this.playTone(110, 48, 0.5, 'sawtooth', 0.28, 0.0);
    this.playTone(146.83, 138.59, 0.35, 'sawtooth', 0.24, 0.28);
    this.playTone(138.59, 130.81, 0.35, 'sawtooth', 0.25, 0.62);
    this.playTone(110.0, 82.41, 0.78, 'sawtooth', 0.3, 0.96);
    this.playTone(185, 130, 0.22, 'triangle', 0.24, 1.35);
    this.playTone(145, 98, 0.34, 'triangle', 0.25, 1.6);
  }

  public playBossDefeat(): void {
    this.playExplosion();
    this.playTone(392.0, 523.25, 0.25, 'triangle', 0.24, 0.2);
    this.playTone(523.25, 659.25, 0.35, 'triangle', 0.26, 0.42);
    this.playTone(783.99, 1046.5, 0.42, 'triangle', 0.24, 0.65);
  }

  public playWin(): void {
    const notes = [
      { f: 523.25, d: 0.16, t: 0.0 },
      { f: 659.25, d: 0.16, t: 0.15 },
      { f: 783.99, d: 0.18, t: 0.3 },
      { f: 1046.5, d: 0.42, t: 0.48 },
      { f: 783.99, d: 0.18, t: 0.92 },
      { f: 1046.5, d: 0.65, t: 1.12 },
    ];
    notes.forEach((n) => {
      this.playTone(n.f, n.f * 1.01, n.d, 'triangle', 0.24, n.t);
      this.playTone(n.f * 0.5, n.f * 0.5, n.d, 'sine', 0.18, n.t);
    });
  }

  public playLose(): void {
    this.playTone(329.63, 293.66, 0.25, 'triangle', 0.22, 0.0);
    this.playTone(293.66, 261.63, 0.25, 'triangle', 0.22, 0.26);
    this.playTone(246.94, 196.0, 0.55, 'triangle', 0.24, 0.52);
  }
}
