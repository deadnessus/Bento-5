// O que só existe na corrida: caixas secretas, foguetes, tiros, bombas, escudos, as luzes da largada e os nomes em cima dos carros.
// As peças sólidas entram nas frotas (instanciamento, PBR, sombra e reflexo na rua molhada, como os carros); escudo e nomes são à parte.
import * as THREE from 'three';
import { U, CURVO } from './materiais.js';
import { GLSL_PONTE, altura } from './pista.js';
import { Malha, caixa, M4, BRILHO, Frota, materialCarro } from './carros.js';

export const CORES_BOTS = ['#12a150', '#7a2be0', '#e0218a', '#00a7b5', '#d8d0c0', '#b01022', '#3b4252', '#8bd000', '#ff8a5c', '#1d3f8f', '#caa14a', '#5d3a1f', '#9ec9ff', '#4d6b3c', '#ffd9ec', '#59616b'];
const OURO = [1.0, 0.62, 0.16], AMARELO = [1, 0.80, 0.26];

function caixaSecreta() { // cubo de vidro com armação dourada e um "?" aceso em cada lado
  const m = new Malha(), L = 0.58, t = 0.085; m.por(caixa(L * 2 - 0.05, L * 2 - 0.05, L * 2 - 0.05, 0.05), [0.10, 0.16, 0.42], [1, 0.35, 0.10, 0]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { m.por(caixa(L * 2 + t, t, t, 0.02), OURO, [0, 1, 0.24, 0], M4(0, a * L, b * L)); m.por(caixa(t, L * 2 + t, t, 0.02), OURO, [0, 1, 0.24, 0], M4(a * L, 0, b * L)); m.por(caixa(t, t, L * 2 + t, 0.02), OURO, [0, 1, 0.24, 0], M4(a * L, b * L, 0)); }
  const arco = new THREE.CatmullRomCurve3([[-0.20, 0.17], [-0.17, 0.30], [0, 0.37], [0.18, 0.29], [0.19, 0.12], [0.05, 0.0], [0, -0.09], [0, -0.17]].map(([x, y]) => new THREE.Vector3(x, y, 0))), tubo = new THREE.TubeGeometry(arco, 16, 0.062, 6), ponto = new THREE.SphereGeometry(0.075, 10, 8);
  for (const [rx, ry] of [[0, 0], [0, Math.PI / 2], [0, Math.PI], [0, -Math.PI / 2], [-Math.PI / 2, 0]]) { const B = M4(0, 0, 0, rx, ry); m.por(tubo, AMARELO, [0, 0, 0.4, BRILHO.lanterna], B.clone().multiply(M4(0, 0, L))); m.por(ponto, AMARELO, [0, 0, 0.4, BRILHO.lanterna], B.clone().multiply(M4(0, -0.32, L))); }
  return m;
}
function foguete() {
  const m = new Malha(), corpo = new THREE.LatheGeometry([[0.001, 0.86], [0.05, 0.80], [0.11, 0.66], [0.15, 0.46], [0.16, 0.2], [0.16, -0.44], [0.13, -0.56], [0.10, -0.60]].map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 18); corpo.rotateX(-Math.PI / 2); m.por(corpo, [0.92, 0.92, 0.90], [0, 0.25, 0.22, 0]);
  const bico = new THREE.LatheGeometry([[0.001, 0.87], [0.054, 0.80], [0.114, 0.66], [0.153, 0.48]].map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 18); bico.rotateX(-Math.PI / 2); m.por(bico, [0.75, 0.03, 0.02], [0, 0.1, 0.25, 0], M4(0, 0, -0.004)); const anel = new THREE.CylinderGeometry(0.163, 0.163, 0.10, 18, 1, true); anel.rotateX(Math.PI / 2); m.por(anel, [0.75, 0.03, 0.02], [0, 0.1, 0.25, 0], M4(0, 0, 0.18));
  for (let k = 0; k < 4; k++) m.por(caixa(0.02, 0.24, 0.30, 0.008), [0.75, 0.03, 0.02], [0, 0.1, 0.3, 0], M4(0, 0, 0, 0, 0, k * Math.PI / 2).multiply(M4(0, 0.22, 0.42, 0.35)));
  const fogo = new THREE.SphereGeometry(0.095, 10, 8); m.por(fogo, [1, 0.55, 0.16], [0, 0, 0.4, BRILHO.lanterna], M4(0, 0, 0.60, 0, 0, 0, 1, 1, 2.2)); return m;
}
function bala() { const m = new Malha(), g = new THREE.CapsuleGeometry(0.075, 0.5, 4, 10); g.rotateX(Math.PI / 2); m.por(g, [0.45, 1, 0.62], [0, 0, 0.4, BRILHO.lanterna]); return m; }
function bomba() { // esfera de ferro com pinos e uma luz vermelha em cima
  const m = new Malha(), f = [0.05, 0.055, 0.065]; m.por(new THREE.SphereGeometry(0.44, 22, 16), f, [0, 0.8, 0.34, 0], M4(0, 0.46, 0)); const g = new THREE.CylinderGeometry(0.035, 0.075, 0.16, 8);
  for (let k = 0; k < 6; k++) for (const q of [0.35, -0.35]) { const a = (k / 6) * 6.283 + (q > 0 ? 0 : 0.52), M = new THREE.Matrix4().makeTranslation(0, 0.46, 0).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2 + q)).multiply(new THREE.Matrix4().makeTranslation(0, 0.49, 0)); m.por(g, [0.55, 0.56, 0.58], [0, 1, 0.28, 0], M); }
  m.por(new THREE.CylinderGeometry(0.13, 0.16, 0.10, 14), [0.55, 0.56, 0.58], [0, 1, 0.28, 0], M4(0, 0.92, 0)); m.por(new THREE.SphereGeometry(0.105, 12, 8), [1, 0.06, 0.03], [0, 0, 0.3, BRILHO.vermelha], M4(0, 0.98, 0)); return m;
}
function semaforo() { // uma coluna do semáforo da largada: luz vermelha em cima, verde embaixo
  const m = new Malha(); m.por(caixa(0.86, 1.62, 0.30, 0.06), [0.012, 0.012, 0.014], [0, 0.2, 0.5, 0]); const d = new THREE.CylinderGeometry(0.30, 0.30, 0.05, 22), a = new THREE.TorusGeometry(0.33, 0.035, 8, 26); d.rotateX(Math.PI / 2);
  for (const l of [1, -1]) for (const [y, c, b] of [[0.39, [1, 0.03, 0.015], BRILHO.vermelha], [-0.39, [0.06, 1, 0.30], BRILHO.azul]]) { m.por(d, c, [0, 0, 0.25, b], M4(0, y, l * 0.15)); m.por(a, [0.06, 0.06, 0.065], [0, 0.6, 0.4, 0], M4(0, y, l * 0.17)); } return m;
}

/** As frotas da corrida. Junte às dos carros antes de criar as sombras. */
export function frotasDaCorrida() {
  const mat = materialCarro(null, false), F = {}; for (const [n, f, q] of [['caixa', caixaSecreta, 40], ['foguete', foguete, 14], ['bala', bala, 26], ['bomba', bomba, 14], ['semaforo', semaforo, 5]]) F[n] = new Frota(f().geometria(), mat, q); return F;
}

const MAXE = 17, V = new THREE.Vector3();
class Quadros { // retângulos virados para a câmera, num desenho só
  constructor(cena, max, attrs, mat, ordem) {
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = {}; for (const [k, n] of attrs) { const b = this.a[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); }
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = ordem; this.mesh.visible = false; cena.add(this.mesh); this.max = max; this.n = 0;
  }
  por(v) { if (this.n >= this.max) return; for (const k in v) v[k].forEach((q, i) => { this.a[k].array[this.n * this.a[k].itemSize + i] = q; }); this.n++; }
  pronto() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const k in this.a) this.a[k].needsUpdate = true; }
}

export class Arsenal {
  constructor(cena) {
    // escudo: bolha de energia com favos; a borda brilha mais (fresnel)
    this.esc = new Quadros(cena, MAXE, [['iPos', 4], ['iCor', 4]], new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...CURVO, uTempo: U.uTempo },
      vertexShader: `${GLSL_PONTE} attribute vec4 iPos, iCor; varying vec2 v; flat varying vec4 c; void main(){ v=position.xy; c=iCor; vec4 p=viewMatrix*vec4(curvar(iPos.xyz),1.); p.xy+=position.xy*iPos.w*vec2(1.,.74); p.z+=iPos.w*.5; gl_Position=projectionMatrix*p; }`,
      fragmentShader: `varying vec2 v; flat varying vec4 c; uniform float uTempo; float favo(vec2 p){ p*=vec2(1.,1.1547); p=abs(fract(p+vec2(0.,floor(p.x)*.5))-.5); return max(p.x*1.5+p.y,p.y*2.); }
        void main(){ float r=dot(v,v); if (r>1.) discard; float z=sqrt(1.-r), f=pow(1.-z,2.2); vec2 q=v/(.55+.45*z)*3.4+vec2(uTempo*.12,0.); float h=smoothstep(.80,.97,favo(q)); float on=.5+.5*sin(v.y*5.-uTempo*2.2); gl_FragColor=vec4(c.rgb*(f*1.5+h*(.10+.35*f)*(.5+on)+.03)*c.a*smoothstep(1.,.93,r),1.); }` }), 21);
    // nomes: uma linha por piloto num desenho só
    this.cv = Object.assign(document.createElement('canvas'), { width: 512, height: 1024 }); this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.nom = new Quadros(cena, MAXE, [['iPos', 4], ['iUv', 2]], new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...CURVO, t: { value: this.tex } },
      vertexShader: `${GLSL_PONTE} attribute vec4 iPos; attribute vec2 iUv; varying vec2 v; varying float a; void main(){ v=vec2(position.x*.5+.5,1.-(iUv.x+.5-position.y*.5)/16.); vec4 p=viewMatrix*vec4(curvar(iPos.xyz),1.); float d=-p.z; float k=iPos.w*mix(1.,d/16.,.62); p.xy+=vec2(position.x*4.,position.y)*k; a=smoothstep(3.,7.,d)*smoothstep(120.,80.,d); gl_Position=projectionMatrix*p; }`,
      fragmentShader: 'varying vec2 v; varying float a; uniform sampler2D t; void main(){ vec4 c=texture2D(t,v); if (c.a*a<.02) discard; gl_FragColor=vec4(c.rgb*1.5,c.a*a); }' }), 30);
    this.lugares = '';
  }
  /** Escreve os nomes (só quando a ordem muda). */
  escrever(j, cores) {
    const k = j.corredores.map((c) => c.lugar).join(); if (k === this.lugares && this.de === j) return; this.lugares = k; this.de = j; const g = this.cv.getContext('2d'); g.clearRect(0, 0, 512, 1024); g.textBaseline = 'middle';
    for (const c of j.corredores) { const y = c.id * 64 + 32, t = `${c.lugar}º`; g.font = '900 40px Overpass, sans-serif'; const w1 = g.measureText(t).width; g.font = '800 36px Overpass, sans-serif'; const w2 = g.measureText(c.nome).width, w = w1 + w2 + 54, x = 256 - w / 2; g.fillStyle = '#0b1220d8'; g.beginPath(); g.roundRect(x, y - 27, w, 54, 14); g.fill(); g.fillStyle = cores(c); g.beginPath(); g.roundRect(x, y - 27, w1 + 26, 54, 14); g.fill(); g.lineWidth = 7; g.strokeStyle = '#0b1220'; g.lineJoin = 'round'; g.fillStyle = '#fff'; g.font = '900 40px Overpass, sans-serif'; g.strokeText(t, x + 13, y + 3); g.fillText(t, x + 13, y + 3); g.font = '800 36px Overpass, sans-serif'; g.fillText(c.nome, x + w1 + 40, y + 3); }
    this.tex.needsUpdate = true;
  }
  zerar() { this.esc.n = this.nom.n = 0; }
  bolha(x, y, z, r, cor, f) { this.esc.por({ iPos: [x, y, z, r], iCor: [...cor, f] }); }
  nome(c, x, y, z) { this.nom.por({ iPos: [x, y, z, 0.62], iUv: [c.id, 0] }); }
  pronto() { this.esc.pronto(); this.nom.pronto(); }

  /** Caixas, tiros e bombas perto de quem olha. matriz(x, y, s, giro, incl, arfa) monta a posição na cena; clarao e part são os brilhos e as partículas. */
  coisas(j, s, F, matriz, clarao, part, tempo, base, dt) {
    const BR = this.br || (this.br = new THREE.Color(1, 1, 1)), z = (q) => -(q - base);
    for (const q of j.caixas) { if (q.s < s - 40 || q.s > s + 300) continue; const falta = q.volta - j.t; if (falta > 0.35) continue; const k = falta > 0 ? 1 - falta / 0.35 : 1, y = altura(q.s) + 1.05 + Math.sin(tempo * 2.2 + q.id) * 0.10, m = matriz(q.x, y, q.s, tempo * 1.3 + q.id * 0.7, 0, 0.42); m.scale(V.setScalar(Math.max(0.01, k))); const h = (q.id * 0.618) % 1; F.caixa.por(m, (this.co || (this.co = new THREE.Color())).setHSL(h, 0.85, 0.55), 0.22 + 0.08 * Math.sin(tempo * 3 + q.id)); if (q.s - s > 6) clarao.por(q.x, y, z(q.s), 1.5, 0.42, 0.30, 0.10); }
    for (const t of j.tiros) {
      if (t.s < s - 60 || t.s > s + 320) continue; const h = altura(t.s);
      if (t.tipo === 'foguete') { const y = h + t.y, g = -Math.atan2(t.vx, Math.max(20, t.v)); F.foguete.por(matriz(t.x, y, t.s, g, tempo * 9, 0), BR, 0.55); clarao.por(t.x, y, z(t.s - 0.9), 0.75, 4.2, 1.7, 0.4); clarao.por(t.x, y, z(t.s - 1.5), 0.45, 3.2, 1.0, 0.2); if (dt && Math.random() < dt * 80) part.soltar('fumaca', t.x + (Math.random() - 0.5) * 0.2, t.y, t.s - 1.4, (Math.random() - 0.5) * 0.8, 0.4, t.v * 0.12, 0.24, 0.7, [0.34, 0.33, 0.34], 0.5); }
      else if (t.tipo === 'tiro') { const y = h + t.y; F.bala.por(matriz(t.x, y, t.s, 0), BR, 0.7); clarao.por(t.x, y, z(t.s), 0.5, 0.9, 2.6, 1.3); }
      else if (t.tipo === 'bomba') { const p = 0.5 + 0.5 * Math.sin(tempo * 5 + t.id); F.bomba.por(matriz(t.x, h, t.s, t.id), BR, 0, 0.1 + 0.5 * p); clarao.por(t.x, h + 1, z(t.s), 0.5, 2.6 * p, 0.12 * p, 0.08 * p); }
    }
  }
}

/**
 * A sombra de contato: um plano com gradiente radial, escuro no meio, logo abaixo do chassi de cada carro.
 * Acompanha a posição, o giro e a ladeira. Não depende do sol: é o escuro de onde a luz quase não entra.
 */
export class SombraDeContato {
  constructor(cena, max) {
    const g = new THREE.PlaneGeometry(2, 2, 1, 4); g.rotateX(-Math.PI / 2);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: CURVO,
      vertexShader: `${GLSL_PONTE} attribute float iForca; varying vec2 q; varying float f; void main(){ q=position.xz; f=iForca; gl_Position=projectionMatrix*viewMatrix*vec4(curvar((instanceMatrix*vec4(position,1.)).xyz),1.); }`,
      fragmentShader: 'varying vec2 q; varying float f; void main(){ float r=pow(pow(abs(q.x),2.6)+pow(abs(q.y),2.6),1./2.6); float a=smoothstep(1.,.42,r); gl_FragColor=vec4(vec3(.004,.004,.006),a*(.62+.30*smoothstep(.7,.2,r))*f); }' });
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); g.setAttribute('iForca', this.a); this.mesh = new THREE.InstancedMesh(g, m, max); this.mesh.name = 'sombra_de_contato'; this.mesh.frustumCulled = false; this.mesh.renderOrder = -1; this.mesh.layers.set(1); this.n = 0; this.max = max; cena.add(this.mesh);
  }
  zerar() { this.n = 0; }
  por(m, f) { if (this.n >= this.max) return; this.mesh.setMatrixAt(this.n, m); this.a.setX(this.n++, f); }
  pronto() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = this.a.needsUpdate = true; }
}
