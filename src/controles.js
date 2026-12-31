// Teclado e toque. O volante do celular é proporcional: quanto mais longe do meio o dedo, mais o carro vira.
export class Controles {
  constructor(aoPausar, aoTrocarCamera = () => {}) {
    this.t = new Set(); this.volante = 0; this.b = {}; this.dir = 0;
    const mapa = { ArrowLeft: 'e', KeyA: 'e', ArrowRight: 'd', KeyD: 'd', ArrowUp: 'acel', KeyW: 'acel', ArrowDown: 'freio', KeyS: 'freio', Space: 'nitro', ShiftLeft: 'nitro', ShiftRight: 'nitro' }; this.sobe = this.desce = this.item = false;
    addEventListener('keydown', (e) => { if (e.code === 'Escape' || e.code === 'KeyP') { aoPausar(); return; } if (!e.repeat && e.code === 'KeyE') this.sobe = true; if (!e.repeat && e.code === 'KeyQ') this.desce = true; if (!e.repeat && this.jogando) { if (e.code === 'KeyF' || e.code === 'KeyX' || e.code === 'Enter') { this.item = true; e.preventDefault(); } if (e.code === 'KeyC') aoTrocarCamera(); } const k = mapa[e.code]; if (k) { this.t.add(k); if (e.target.tagName !== 'BUTTON' || this.jogando) e.preventDefault(); } });
    addEventListener('keyup', (e) => { const k = mapa[e.code]; if (k) this.t.delete(k); });
    addEventListener('blur', () => this.soltar());
    for (const [id, k] of [['btn-acelerar', 'acel'], ['btn-freio', 'freio'], ['btn-nitro', 'nitro']]) {
      const el = document.getElementById(id), liga = (v) => (e) => { e.preventDefault(); if (v) el.setPointerCapture?.(e.pointerId); this.b[k] = v; el.classList.toggle('apertado', v); };
      el.addEventListener('pointerdown', liga(true)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, liga(false)); el.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    for (const [id, k] of [['btn-marcha-sobe', 'sobe'], ['btn-marcha-desce', 'desce'], ['btn-item', 'item']]) { const el = document.getElementById(id); el.addEventListener('pointerdown', (e) => { e.preventDefault(); this[k] = true; el.classList.add('apertado'); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, () => el.classList.remove('apertado')); el.addEventListener('contextmenu', (e) => e.preventDefault()); }
    const v = this.elV = document.getElementById('volante'), mexe = (e) => { const r = v.getBoundingClientRect(); let d = (e.clientX - r.left - r.width / 2) / (r.width * 0.34); d = Math.max(-1, Math.min(1, d)); this.volante = Math.abs(d) < 0.12 ? 0 : d; this.mostra(); };
    v.addEventListener('pointerdown', (e) => { e.preventDefault(); v.setPointerCapture?.(e.pointerId); this.dedo = e.pointerId; mexe(e); }); v.addEventListener('pointermove', (e) => { if (e.pointerId === this.dedo) mexe(e); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) v.addEventListener(n, () => { this.dedo = null; this.volante = 0; this.mostra(); }); v.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  mostra() { this.elV.classList.toggle('esq', this.volante < 0); this.elV.classList.toggle('dir', this.volante > 0); }
  soltar() { this.sobe = this.desce = this.item = false; this.t.clear(); this.b = {}; this.volante = 0; this.mostra(); document.querySelectorAll('.apertado').forEach((e) => e.classList.remove('apertado')); }
  ler() { const { sobe, desce, item } = this; this.sobe = this.desce = this.item = false; const t = this.t, tec = (t.has('d') ? 1 : 0) - (t.has('e') ? 1 : 0); return { sobe, desce, item, dir: tec || this.volante, acel: t.has('acel') || !!this.b.acel, freio: t.has('freio') || !!this.b.freio, nitro: t.has('nitro') || !!this.b.nitro }; }
}
