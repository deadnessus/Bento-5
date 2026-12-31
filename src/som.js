// Sons feitos na hora pelo navegador (nenhum arquivo de som). Só começam depois do primeiro toque e param com a aba escondida.
export class Som {
  constructor() { this.ligado = true; this.ctx = null; }
  iniciar() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A();
    this.saida = c.createGain(); this.saida.gain.value = 0; const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; this.saida.connect(comp).connect(c.destination);
    const n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; this.chiado = b;
    // motor: três ondas com filtro que abre junto com a rotação
    this.motorG = this.g(0); this.filtroM = c.createBiquadFilter(); this.filtroM.type = 'lowpass'; this.filtroM.Q.value = 1.2; const forma = c.createWaveShaper(), cv = new Float32Array(257); for (let i = 0; i < 257; i++) cv[i] = Math.tanh((i / 128 - 1) * 2.4); forma.curve = cv; this.filtroM.connect(forma).connect(this.motorG);
    this.osc = [['sawtooth', 1, 0.34], ['square', 0.5, 0.26], ['sawtooth', 1.503, 0.13]].map(([t, k, v]) => { const o = c.createOscillator(), g = c.createGain(); o.type = t; g.gain.value = v; o.connect(g).connect(this.filtroM); o.start(); return [o, k]; });
    // vento, pneu, nitro e chuva de fundo: chiado filtrado
    this.vento = this.ruido('bandpass', 700, 0.5); this.pneu = this.ruido('bandpass', 2100, 6); this.jato = this.ruido('highpass', 900, 0.4); this.assobio = this.ruido('bandpass', 3000, 22); this.cascalho = this.ruido('bandpass', 700, 1.4); this.chuva = this.ruido('highpass', 2600, 0.3);
    this.canto = this.g(0); this.cantoO = c.createOscillator(); this.cantoO.type = 'sawtooth'; { const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 2.2; this.cantoO.connect(f).connect(this.canto); this.cantoO.start(); }
    this.ronca = this.g(0); this.roncaO = c.createOscillator(); this.roncaO.type = 'square'; { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220; this.roncaO.connect(f).connect(this.ronca); this.roncaO.start(); }
    // duas sirenes
    this.sir = [0, 1].map((i) => { const o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = this.g(0), p = c.createStereoPanner ? c.createStereoPanner() : null; o.type = 'square'; o2.type = 'triangle'; f.type = 'bandpass'; f.frequency.value = 1150; f.Q.value = 0.8; const g1 = c.createGain(); g1.gain.value = 0.22; o.connect(g1).connect(f); o2.connect(f); f.disconnect(); f.connect(g); if (p) { g.disconnect(); g.connect(p).connect(this.saida); } o.start(); o2.start(); return { o, o2, g, p, fase: i * 2.3 }; });
    this.helice = this.ruido('lowpass', 190, 2); this.heliL = c.createOscillator(); this.heliL.frequency.value = 11; const hg = c.createGain(); hg.gain.value = 0; this.heliL.connect(hg).connect(this.helice.g.gain); this.heliL.start(); this.heliG = hg;
    this.volume();
  }
  g(v) { const g = this.ctx.createGain(); g.gain.value = v; g.connect(this.saida); return g; }
  ruido(tipo, f, q) { const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = this.g(0); s.buffer = this.chiado; s.loop = true; fl.type = tipo; fl.frequency.value = f; fl.Q.value = q; s.connect(fl).connect(g); s.start(0, Math.random()); return { fl, g }; }
  volume() { if (this.ctx) this.saida.gain.setTargetAtTime(this.ligado && !this.quieto ? 0.75 : 0, this.ctx.currentTime, 0.06); }
  ligar(v) { this.ligado = v; this.volume(); }
  silencio(v) { this.quieto = v; this.volume(); }
  suspender(v) { if (this.ctx) v ? this.ctx.suspend() : this.ctx.resume(); }
  quadro(e) { // e: { v, rpm, acel, troca, turbo, forca, nitro, derrapa, asfalto, molhado, brita, zebra, chuva, policias: [{ d, lado }], heli, mudo }
    if (!this.ctx || !this.ligado) return; const t = this.ctx.currentTime, st = (p, v, k = 0.06) => p.setTargetAtTime(v, t, k);
    // motor: o tom vem dos giros de verdade (4 cilindros: 2 explosões por volta) e o filtro abre com o giro e com o pé no acelerador
    const r = Math.min(1, e.rpm / 7800), hz = (e.rpm / 60) * 1.02, carga = e.acel ? 1 : 0.25; for (const [o, k] of this.osc) st(o.frequency, Math.max(26, hz * k), 0.03);
    st(this.filtroM.frequency, 210 + r * r * (700 + 2300 * carga) + r * 420 + (e.nitro ? 700 : 0)); st(this.motorG.gain, e.mudo ? 0 : (0.07 + 0.11 * carga) * (0.75 + 0.35 * r) * (e.troca ? 0.45 : 1) * (e.forca > 0 ? 1 : 0), 0.04);
    st(this.assobio.g.gain, e.mudo ? 0 : 0.028 * e.turbo * e.turbo * carga, 0.09); st(this.assobio.fl.frequency, 1900 + 3600 * e.turbo, 0.12);
    const vel = Math.min(1, (e.v / 80) ** 2); st(this.vento.g.gain, 0.15 * vel); st(this.vento.fl.frequency, 420 + e.v * 11); st(this.jato.g.gain, e.nitro ? 0.13 : 0, 0.08);
    // pneu cantando: quanto mais ele escorrega, mais alto e mais agudo. No molhado, só chia
    const canta = e.asfalto ? Math.min(1, e.derrapa) : 0; st(this.pneu.g.gain, canta * 0.15 * (1 - 0.65 * e.molhado), 0.05); st(this.pneu.fl.frequency, 1150 + 700 * canta + 5 * e.v, 0.05); st(this.canto.gain, canta * 0.030 * (1 - 0.9 * e.molhado), 0.06); st(this.cantoO.frequency, 720 + 330 * canta + 30 * Math.sin(t * 23), 0.03);
    st(this.cascalho.g.gain, e.mudo ? 0 : e.brita * 0.26 * Math.min(1, e.v / 14), 0.05); st(this.cascalho.fl.frequency, 480 + 420 * Math.random(), 0.02); // pedrinhas batendo embaixo do carro
    st(this.chuva.g.gain, e.mudo ? 0 : 0.045 * e.chuva, 0.6); st(this.ronca.gain, e.mudo ? 0 : e.zebra * 0.10 * Math.min(1, e.v / 12), 0.03); st(this.roncaO.frequency, Math.max(18, e.v * 1.25), 0.05);
    this.sir.forEach((s, i) => { const p = e.policias[i], lig = p ? Math.min(0.15, 1.5 / (p.d + 7)) : 0; st(s.g.gain, lig, 0.12); s.fase += 0.016; const w = i ? (Math.sin(t * 7.5 + s.fase) > 0 ? 1 : 0) * 260 + 640 : 760 + 420 * Math.sin(t * 1.5 + s.fase); st(s.o.frequency, w, 0.05); st(s.o2.frequency, w, 0.05); if (s.p && p) st(s.p.pan, Math.max(-0.8, Math.min(0.8, p.lado)), 0.1); });
    st(this.helice.g.gain, e.heli ? 0.16 : 0, 0.8); st(this.heliG.gain, e.heli ? 0.13 : 0, 0.8);
  }
  estouro(f, dur, vol, tipo = 'lowpass') { if (!this.ctx || !this.ligado) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.chiado; fl.type = tipo; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(Math.max(60, f * 0.18), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(fl).connect(g).connect(this.saida); s.start(t, Math.random()); s.stop(t + dur + 0.05); }
  nota(f, quando, dur, vol, tipo = 'triangle', f2) { if (!this.ctx || !this.ligado) return; const c = this.ctx, t = c.currentTime + quando, o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(this.saida); o.start(t); o.stop(t + dur + 0.05); }
  metal(k) { for (const [f, d, v] of [[412, 0.34, 0.12], [667, 0.28, 0.09], [1083, 0.22, 0.07], [1721, 0.15, 0.05]]) this.nota(f * (0.94 + Math.random() * 0.12), 0, d * (0.6 + 0.6 * k), v * k, 'square', f * 0.93); } // chapa batendo: vários tons que não combinam
  evento(e) {
    if (e.tipo === 'marcha') { this.estouro(1400, 0.07, 0.10, 'bandpass'); return; } if (e.tipo === 'marchaNao') { this.nota(210, 0, 0.12, 0.10, 'square', 170); return; }
    if (e.tipo === 'estouro') { for (const q of [0, 0.09]) setTimeout(() => { this.estouro(900, 0.13, 0.30); this.nota(120, 0, 0.09, 0.22, 'sine', 55); }, q * 1000); return; }
    if (e.tipo === 'motor') { this.nota(420, 0.12, 0.16, 0.13, 'square', 300); this.nota(300, 0.3, 0.24, 0.13, 'square', 200); return; }
    if (e.tipo === 'motorParou') { this.nota(190, 0, 0.9, 0.24, 'sawtooth', 38); this.estouro(500, 0.9, 0.2); return; }
    if (e.tipo === 'bote') { this.nota(980, 0, 0.09, 0.15, 'square'); this.nota(980, 0.13, 0.09, 0.15, 'square'); return; }
    if (e.tipo === 'drible' || e.tipo === 'boxPronto' || e.tipo === 'verde') { this.nota(660, 0, 0.1, 0.13); this.nota(990, 0.08, 0.1, 0.13); this.nota(1320, 0.16, 0.2, 0.13); return; }
    if (e.tipo === 'km') { this.nota(740, 0, 0.12, 0.11, 'square'); return; } if (e.tipo === 'pena') { this.nota(300, 0, 0.18, 0.16, 'square'); this.nota(240, 0.18, 0.3, 0.16, 'square'); return; }
    if (e.tipo === 'chicane' || e.tipo === 'box' || e.tipo === 'amarela' || e.tipo === 'combustivel') { this.nota(560, 0, 0.12, 0.12, 'square'); this.nota(700, 0.15, 0.14, 0.12, 'square'); return; }
    if (e.tipo === 'mureta' && e.de === 'pneus') { this.estouro(420, 0.26, 0.34); this.nota(80, 0, 0.18, 0.3, 'sine', 45); return; }
    if (e.tipo === 'batida' || e.tipo === 'raspao' || e.tipo === 'mureta') this.metal(Math.min(1, 0.25 + (e.forca || 0) / 30));
    if (e.tipo === 'batida') { const k = Math.min(1, e.forca / 45); this.estouro(900 + k * 1500, 0.35 + k * 0.3, 0.35 + k * 0.4); this.nota(95, 0, 0.3, 0.45 * k + 0.15, 'sine', 38); } else if (e.tipo === 'viatura' || e.tipo === 'raspao' || e.tipo === 'mureta') { this.estouro(1700, 0.2, 0.22); this.nota(130, 0, 0.14, 0.2, 'sine', 60); } else if (e.tipo === 'fino') { this.estouro(1500, 0.28, 0.16, 'bandpass'); this.nota(880, 0.02, 0.12, 0.10); this.nota(1320, 0.09, 0.16, 0.10); } else if (e.tipo === 'galao') { this.nota(520, 0, 0.12, 0.14); this.nota(780, 0.07, 0.12, 0.14); this.nota(1170, 0.14, 0.2, 0.14); } else if (e.tipo === 'nitro') this.estouro(3200, 0.6, 0.24, 'bandpass'); else if (e.tipo === 'explosao') { const k = Math.min(1, 26 / ((e.d || 0) + 24)) * Math.min(1.25, 0.75 + e.forca * 0.25); this.estouro(1100, 1.5 + e.forca * 0.5, 0.62 * k); this.estouro(260, 2.2, 0.6 * k); this.nota(72, 0, 0.9, 0.55 * k, 'sine', 27); this.estouro(3800, 0.35, 0.10 * k, 'bandpass'); } else if (e.tipo === 'buraco') { this.estouro(520, 0.28, 0.5); this.nota(105, 0, 0.22, 0.42, 'sine', 42); this.nota(310, 0.05, 0.12, 0.10, 'square', 180); this.estouro(2600, 0.35, 0.12, 'bandpass'); } else if (e.tipo === 'pouso') { const k = Math.min(1, e.forca / 10); this.estouro(700, 0.24, 0.32 * k); this.nota(88, 0, 0.2, 0.38 * k, 'sine', 40); } else if (e.tipo === 'salto') { this.nota(620, 0, 0.1, 0.12); this.nota(930, 0.08, 0.1, 0.12); this.nota(1240, 0.16, 0.2, 0.12); } else if (e.tipo === 'nivel' || e.tipo === 'bloqueio' || e.tipo === 'aviso' || e.tipo === 'tanque' || e.tipo === 'ponte') { this.nota(660, 0, 0.14, 0.13, 'square'); this.nota(660, 0.2, 0.14, 0.13, 'square'); } else if (e.tipo === 'despistou') { this.nota(500, 0, 0.1, 0.12); this.nota(1000, 0.09, 0.22, 0.12); } else if (e.tipo === 'pego') { if (e.motivo === 'explosao') this.estouro(300, 1.6, 0.4); else if (e.motivo === 'policia') this.metal(0.7); this.nota(330, 0, 0.3, 0.2, 'sawtooth', 300); this.nota(262, 0.26, 0.3, 0.2, 'sawtooth', 240); this.nota(196, 0.52, 0.7, 0.22, 'sawtooth', 150); }
  }
}
