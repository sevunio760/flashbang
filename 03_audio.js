// ===================================================================
//  AUDIO: синтезированные звуки (WebAudio), позиционирование
// ===================================================================
const SFX = {
  ctx: null, master: null, noiseBuf: null, muted: false, listener: { x: 0, z: 0, yaw: 0 },
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.55;
      const comp = this.ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
      this.master.connect(comp); comp.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.5, b = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = b;
      this.startAmbient();
    } catch (e) { this.ctx = null; }
  },
  startAmbient() {
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.13; const lg = c.createGain(); lg.gain.value = 140; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    const g = c.createGain(); g.gain.value = 0.035; src.connect(f); f.connect(g); g.connect(this.master); src.start();
  },
  setListener(x, z, yaw) { this.listener.x = x; this.listener.z = z; this.listener.yaw = yaw; },
  // громкость и панорама по положению источника
  spatial(x, z, maxD = 80) {
    if (x === undefined) return { vol: 1, pan: 0 };
    const dx = x - this.listener.x, dz = z - this.listener.z, d = Math.hypot(dx, dz);
    const vol = Math.pow(clamp(1 - d / maxD, 0, 1), 1.6);
    const y = this.listener.yaw;
    const rx = Math.cos(y), rz = -Math.sin(y);          // вектор «вправо» камеры
    const pan = d > 0.5 ? clamp((dx * rx + dz * rz) / d, -1, 1) : 0;
    return { vol, pan };
  },
  _out(pan, vol) {
    const c = this.ctx, g = c.createGain(); g.gain.value = vol;
    let node = g;
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.master); } else g.connect(this.master);
    return g;
  },
  noise(o) {
    if (!this.ctx || this.muted) return;
    const sp = this.spatial(o.x, o.z, o.range || 80); if (sp.vol < 0.01) return;
    const c = this.ctx, t = c.currentTime + (o.delay || 0);
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.playbackRate.value = rand(0.9, 1.1);
    const f = c.createBiquadFilter(); f.type = o.type || 'lowpass'; f.frequency.setValueAtTime(o.f0 || 2000, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, o.f1 || o.f0 || 2000), t + o.dur); f.Q.value = o.q || 0.8;
    const g = this._out(sp.pan, 0);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((o.vol || 0.5) * sp.vol, t + (o.att || 0.004)); g.gain.exponentialRampToValueAtTime(0.0008, t + o.dur);
    src.connect(f); f.connect(g); src.start(t, rand(0, 0.8)); src.stop(t + o.dur + 0.05);
  },
  tone(o) {
    if (!this.ctx || this.muted) return;
    const sp = this.spatial(o.x, o.z, o.range || 80); if (sp.vol < 0.01) return;
    const c = this.ctx, t = c.currentTime + (o.delay || 0);
    const osc = c.createOscillator(); osc.type = o.wave || 'sine';
    osc.frequency.setValueAtTime(o.f0, t); if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    const g = this._out(sp.pan, 0);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((o.vol || 0.3) * sp.vol, t + (o.att || 0.005)); g.gain.exponentialRampToValueAtTime(0.0008, t + o.dur);
    osc.connect(g); osc.start(t); osc.stop(t + o.dur + 0.05);
  },
  shot(kind, x, z, id) {
    const o = { x, z, range: 110 };
    if (id === 'revolver') { this.noise({ ...o, dur: 0.38, f0: 2600, f1: 160, vol: 0.9 }); this.tone({ ...o, f0: 130, f1: 38, dur: 0.3, vol: 0.85, wave: 'triangle' }); this.noise({ ...o, dur: 0.5, f0: 600, f1: 90, vol: 0.3, delay: 0.05 }); return; }
    if (id === 'rifle2') { this.noise({ ...o, dur: 0.26, f0: 2900, f1: 250, vol: 0.82 }); this.tone({ ...o, f0: 128, f1: 34, dur: 0.2, vol: 0.8, wave: 'triangle' }); return; }
    if (id === 'rifle3') { this.noise({ ...o, dur: 0.32, f0: 2400, f1: 200, vol: 0.85 }); this.tone({ ...o, f0: 118, f1: 34, dur: 0.24, vol: 0.8, wave: 'triangle' }); this.noise({ ...o, dur: 0.5, f0: 480, f1: 80, vol: 0.25, delay: 0.06 }); return; }
    if (id === 'smg3' || id === 'smg2') { this.noise({ ...o, dur: 0.09, f0: id === 'smg3' ? 5200 : 3600, f1: 900, vol: 0.5, type: 'bandpass', q: 1.1 }); this.tone({ ...o, f0: 210, f1: 70, dur: 0.07, vol: 0.4, wave: 'triangle' }); return; }
    switch (kind) {
      case 'lmg': this.noise({ ...o, dur: 0.24, f0: 3000, f1: 220, vol: 0.85 }); this.tone({ ...o, f0: 120, f1: 32, dur: 0.18, vol: 0.85, wave: 'triangle' }); this.noise({ ...o, dur: 0.12, f0: 900, f1: 120, vol: 0.3, delay: 0.02 }); break;
      case 'pistol': this.noise({ ...o, dur: 0.13, f0: 3800, f1: 600, vol: 0.55, type: 'bandpass', q: 0.9 }); this.tone({ ...o, f0: 220, f1: 60, dur: 0.1, vol: 0.5, wave: 'triangle' }); break;
      case 'smg': this.noise({ ...o, dur: 0.1, f0: 4200, f1: 700, vol: 0.5, type: 'bandpass', q: 0.8 }); this.tone({ ...o, f0: 180, f1: 55, dur: 0.08, vol: 0.45, wave: 'triangle' }); break;
      case 'rifle': this.noise({ ...o, dur: 0.22, f0: 3200, f1: 300, vol: 0.75 }); this.tone({ ...o, f0: 150, f1: 40, dur: 0.16, vol: 0.7, wave: 'triangle' }); break;
      case 'sniper': this.noise({ ...o, dur: 0.6, f0: 2600, f1: 120, vol: 1.0 }); this.tone({ ...o, f0: 120, f1: 30, dur: 0.4, vol: 0.9, wave: 'triangle' }); this.noise({ ...o, dur: 0.9, f0: 500, f1: 80, vol: 0.35, delay: 0.08 }); break;
      case 'shotgun': this.noise({ ...o, dur: 0.32, f0: 2400, f1: 150, vol: 0.95 }); this.tone({ ...o, f0: 110, f1: 35, dur: 0.25, vol: 0.85, wave: 'triangle' }); break;
      case 'knife': this.noise({ ...o, dur: 0.16, f0: 1500, f1: 5000, vol: 0.28, type: 'highpass', att: 0.05 }); break;
    }
  },
  reload(x, z) { this.noise({ x, z, range: 30, dur: 0.05, f0: 3000, vol: 0.4, type: 'bandpass', q: 3 }); this.noise({ x, z, range: 30, dur: 0.06, f0: 2200, vol: 0.45, type: 'bandpass', q: 3, delay: 0.55 }); this.noise({ x, z, range: 30, dur: 0.07, f0: 1700, vol: 0.5, type: 'bandpass', q: 2, delay: 1.35 }); },
  step(x, z, loud) { this.noise({ x, z, range: 26, dur: 0.07, f0: 520, f1: 180, vol: loud ? 0.5 : 0.28 }); },
  hitMarker(head) { this.tone({ f0: head ? 1900 : 1200, f1: head ? 1300 : 900, dur: 0.07, vol: head ? 0.35 : 0.22, wave: 'square' }); },
  hurt() { this.tone({ f0: 120, f1: 55, dur: 0.18, vol: 0.55, wave: 'sawtooth' }); this.noise({ dur: 0.1, f0: 900, f1: 200, vol: 0.3 }); },
  beep(x, z, hi) { this.tone({ x, z, range: 60, f0: hi ? 1650 : 1100, dur: 0.12, vol: 0.4, wave: 'square' }); },
  click() { this.tone({ f0: 900, f1: 700, dur: 0.04, vol: 0.12, wave: 'square' }); },
  buy() { this.tone({ f0: 700, dur: 0.06, vol: 0.2, wave: 'triangle' }); this.tone({ f0: 1050, dur: 0.09, vol: 0.2, wave: 'triangle', delay: 0.06 }); },
  deny() { this.tone({ f0: 180, dur: 0.14, vol: 0.25, wave: 'sawtooth' }); },
  plantTick(x, z) { this.tone({ x, z, range: 40, f0: 1400, dur: 0.03, vol: 0.2, wave: 'square' }); },
  planted(x, z) { for (let i = 0; i < 3; i++) this.tone({ x, z, range: 120, f0: 900 + i * 220, dur: 0.14, vol: 0.4, wave: 'square', delay: i * 0.14 }); },
  defused(x, z) { for (let i = 0; i < 3; i++) this.tone({ x, z, range: 120, f0: 1400 - i * 220, dur: 0.14, vol: 0.4, wave: 'triangle', delay: i * 0.12 }); },
  explosion(x, z) { this.noise({ x, z, range: 220, dur: 2.2, f0: 1800, f1: 50, vol: 1.2, att: 0.01 }); this.tone({ x, z, range: 220, f0: 90, f1: 22, dur: 1.6, vol: 1.1, wave: 'triangle' }); },
  roundStart() { this.tone({ f0: 520, dur: 0.18, vol: 0.28, wave: 'triangle' }); this.tone({ f0: 780, dur: 0.3, vol: 0.28, wave: 'triangle', delay: 0.2 }); },
  win() { [523, 659, 784, 1047].forEach((f, i) => this.tone({ f0: f, dur: 0.3, vol: 0.28, wave: 'triangle', delay: i * 0.12 })); },
  lose() { [392, 330, 262, 196].forEach((f, i) => this.tone({ f0: f, dur: 0.35, vol: 0.28, wave: 'triangle', delay: i * 0.15 })); },
  tick() { this.tone({ f0: 1000, dur: 0.05, vol: 0.2, wave: 'square' }); },
  nadeThrow(x, z) { this.noise({ x, z, range: 30, dur: 0.12, f0: 1200, f1: 5000, vol: 0.2, type: 'highpass', att: 0.04 }); this.tone({ x, z, range: 30, f0: 1800, f1: 1400, dur: 0.03, vol: 0.12, wave: 'square' }); },
  nadeHit(x, z) { this.noise({ x, z, range: 40, dur: 0.06, f0: 1800, f1: 600, vol: 0.32, type: 'bandpass', q: 2.5 }); this.tone({ x, z, range: 40, f0: 900, f1: 500, dur: 0.05, vol: 0.14, wave: 'triangle' }); },
  fragBang(x, z) { this.noise({ x, z, range: 170, dur: 1.4, f0: 2400, f1: 60, vol: 1.0, att: 0.005 }); this.tone({ x, z, range: 170, f0: 120, f1: 28, dur: 1.0, vol: 0.9, wave: 'triangle' }); this.noise({ x, z, range: 170, dur: 0.5, f0: 6000, f1: 800, vol: 0.4, type: 'highpass', delay: 0.02 }); },
  flashBang(x, z) { this.noise({ x, z, range: 150, dur: 0.5, f0: 8000, f1: 1200, vol: 1.0, type: 'highpass', att: 0.002 }); this.tone({ x, z, range: 150, f0: 160, f1: 50, dur: 0.4, vol: 0.7, wave: 'triangle' }); },
  smokePop(x, z) { this.noise({ x, z, range: 90, dur: 0.5, f0: 900, f1: 300, vol: 0.55, att: 0.01 }); this.noise({ x, z, range: 60, dur: 2.2, f0: 4200, f1: 1500, vol: 0.12, type: 'highpass', att: 0.2, delay: 0.1 }); },
  ring(dur) { if (!this.ctx || this.muted) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = 4300; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + 0.05); g.gain.setValueAtTime(0.22, t + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.5); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.6); },
  shellDrop(x, z) { this.tone({ x, z, range: 18, f0: 4200 + Math.random() * 1200, f1: 3400, dur: 0.05, vol: 0.05, wave: 'triangle' }); },
  caseTick() { this.tone({ f0: 1250, f1: 900, dur: 0.035, vol: 0.12, wave: 'square' }); },
  caseReveal(tier) { const base = [440, 494, 554, 622, 740, 880, 988][tier] || 440; [1, 1.25, 1.5, 2].slice(0, tier >= 4 ? 4 : (tier >= 3 ? 3 : 2)).forEach((m, i) => this.tone({ f0: base * m, dur: 0.5, vol: 0.2, wave: 'triangle', delay: i * 0.1 })); if (tier >= 5) this.noise({ dur: 1.2, f0: 6000, f1: 2000, vol: 0.15, type: 'highpass', att: 0.3 }); },
  coin() { this.tone({ f0: 1568, dur: 0.08, vol: 0.14, wave: 'square' }); this.tone({ f0: 2093, dur: 0.18, vol: 0.14, wave: 'square', delay: 0.07 }); },
};
