// Os enfeites da beira da pista: grama do acostamento, alambrado, a torcida e o lugar das arquibancadas, pórticos de patrocínio
// (marcas de mentira), placas de 300, 200 e 100 m e setas nas curvas. Tudo com instanciamento.
import * as THREE from 'three';
import { iluminar, GLSL_LUGAR } from './materiais.js';
import { Malha } from './carros.js';
import { naPonte, noBox, ilha, trechoTemPonte } from './pista.js';
import { PISTA, CURVA } from './config.js';
import { PLATEIA } from './campo.js';
import { painel } from './mundo.js';

const C = PISTA.trecho;
const M4 = (x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz));
const cor = (h) => new THREE.Color(h);
const malhaDe = (P, N, uv, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I); return g; };

// ---------- grama 3D ----------
/** Tufos de grama que acompanham o carro: a placa de vídeo decide onde há grama. Nenhuma conta no processador. */
export function criarGrama(sorte, N = 3000) {
  const P = [], B = [], K = [], I = [];
  for (let i = 0; i < N; i++) { const lado = i % 2 ? 1 : -1, x = lado * (7.40 + sorte() * 0.98), z = sorte() * C, sem = sorte();
    for (let f = 0; f < 5; f++) { const a = f * 1.2566 + sem * 6, h = (0.10 + sorte() * 0.13) * (0.7 + 0.6 * sem), t = 0.02 + sorte() * 0.03, w = 0.011, cx = Math.cos(a), sx = Math.sin(a), b = P.length / 3; for (const [u, y] of [[-1, 0], [1, 0], [-0.7, 0.55], [0.7, 0.55], [0, 1]]) { const o = t + 0.09 * y * y; P.push(cx * o - sx * w * u, y * h, sx * o + cx * w * u); B.push(x, z, sem); K.push(y); } I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aBase', new THREE.Float32BufferAttribute(B, 3)); g.setAttribute('aAlto', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }); mat.envMapIntensity = 0.8;
  iluminar(mat, {
    chave: 'grama', alarga: 'alargar(vMundo)', vPars: `${GLSL_LUGAR} attribute vec3 aBase; attribute float aAlto; varying vec2 vG; uniform float uTempo;`,
    vCorpo: `float zc=cameraPosition.z, z0=mod(aBase.y-(zc-${(C - 12).toFixed(1)}),${C.toFixed(1)})+zc-${(C - 12).toFixed(1)}; float ha=acostamento(z0)==1?1.:0.; ha*=1.-smoothstep(70.,120.,zc-z0); transformed*=ha*(1.+.6*aBase.z); { float ve=sin(uTempo*2.1+z0*.5+aBase.x)*.5+sin(uTempo*3.7+z0*1.3)*.25; transformed.x+=ve*.035*aAlto*aAlto*ha; } transformed+=vec3(aBase.x,ha>0.?0.:-3.,z0); vG=vec2(aAlto,aBase.z);`,
    fPars: 'varying vec2 vG;', fCor: 'diffuseColor.rgb=mix(vec3(.035,.055,.014),mix(vec3(.17,.25,.06),vec3(.30,.27,.09),vG.y*vG.y),vG.x); rug_=.6;',
    fBrilho: 'totalEmissiveRadiance += diffuseColor.rgb*uSolC*(.05+.6*pow(max(dot(-normalize(vOlho),uSolD),0.),3.))*vG.x*uSol;',
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.layers.set(3); m.porTufo = I.length / N; m.usar = (n) => { g.setDrawRange(0, Math.min(N, n) * m.porTufo); m.visible = n > 0; }; return m;
}

// ---------- alambrado ----------
export function geometriaAlambrado() { // 4 m de tela, com a ponta de cima dobrada para a rua. Olha para +x
  const P = [], N = [], uv = [], I = []; const perfil = [[0, 0.35, 0], [0, 2.9, 0.62], [0.5, 3.5, 0.8]]; for (const [x, y, v] of perfil) for (const z of [2, -2]) { P.push(x, y, z); N.push(1, 0, 0); uv.push(z, y + v * 0.2); } for (let i = 0; i < 2; i++) { const b = i * 2; I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } return malhaDe(P, N, uv, I);
}
export function materialAlambrado() { // os losangos do arame saem de uma conta; de longe viram uma névoa fina, sem chiado
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.7, side: THREE.DoubleSide, transparent: true, depthWrite: false });
  return iluminar(mat, { chave: 'alambrado', alarga: 'alargar(vMundo)', vPars: 'varying vec2 vUvT;', vCorpo: 'vUvT=uv;', fPars: 'varying vec2 vUvT;',
    fCor: 'vec2 t_=vec2(vUvT.x+vUvT.y,vUvT.x-vUvT.y)/.115, w_=fwidth(t_); vec2 l_=abs(fract(t_)-.5), c_=smoothstep(.055+w_*.8,vec2(.03),.5-l_); float a_=max(c_.x,c_.y); float lg=clamp(max(w_.x,w_.y)*1.3-.25,0.,1.); diffuseColor.rgb=vec3(.42,.45,.47); diffuseColor.a=mix(a_,.17,lg)*.85; rug_=.4; met_=.6;' });
}

// ---------- torcida ----------
export function geometriaTorcida() { // corpo, cabeça e dois braços para cima
  const m = new Malha(); m.por(new THREE.CylinderGeometry(0.15, 0.20, 0.62, 6, 1, true).translate(0, 0.31, 0), [1, 1, 1], [1, 0, 0, 0]); m.por(new THREE.IcosahedronGeometry(0.115, 0).translate(0, 0.76, 0), [1, 1, 1], [0, 0, 0, 0]); m.por(new THREE.ConeGeometry(0.125, 0.12, 6, 1, true).translate(0, 0.84, 0), [1, 1, 1], [2, 0, 0, 0]);
  for (const l of [1, -1]) { const g = new THREE.CylinderGeometry(0.035, 0.05, 0.46, 4, 1, true); g.translate(0, 0.23, 0); g.rotateZ(-l * 0.35); g.translate(l * 0.17, 0.50, 0); m.por(g, [1, 1, 1], [3, 0, 0, 0]); } return m.geometria();
}
export function materialTorcida() {
  return iluminar(new THREE.MeshStandardMaterial({ roughness: 0.8 }), { chave: 'torcida', alarga: 'alargar(vMundo)', vPars: 'attribute vec4 aMat; attribute vec3 iCor; varying vec3 vCt; uniform float uTempo;',
    vCorpo: 'float se_=fract(instanceMatrix[3].z*3.17+instanceMatrix[3].y*7.3), on_=sin(uTempo*1.3+instanceMatrix[3].z*.13), an_=smoothstep(-.2,.8,on_+se_*.6-.3); transformed.y+=abs(sin(uTempo*(5.+se_*2.)+se_*30.))*.13*an_; if (aMat.x>2.5) { float k_=step(.35,se_)*an_; transformed.y=mix(1.0-transformed.y,transformed.y,.15+.85*k_); } vec3 pe_=mix(vec3(.62,.42,.30),vec3(.20,.12,.08),fract(se_*13.7)); vCt=aMat.x<.5?pe_:aMat.x>2.5?pe_:aMat.x>1.5?(se_>.6?iCor.zxy:vec3(.05,.035,.03)):iCor;',
    fPars: 'varying vec3 vCt;', fCor: 'diffuseColor.rgb=vCt; rug_=.8;' });
}

/** Uma pessoa a cada dois lugares, mais ou menos, em pé na frente do banco. z: o meio do pedaço de 24 m. */
export function torcida(o, r, l, z) {
  const { x0, dx, dy, y0, degraus } = PLATEIA; for (let f = 0; f < degraus; f++) for (let c = 0; c < 32; c++) { const zc = -11.2 + c * 0.72; if (r() > 0.46 - f * 0.016 || Math.abs(Math.abs(zc) - 4.45) < 0.7) continue; const k = r(), e = 0.96 + r() * 0.2; o.push(['torcida', M4(l * (x0 + f * dx + 0.26), y0 + f * dy + 0.02, z + zc + (r() - 0.5) * 0.16, e, e, e, l * Math.PI / 2 + (r() - 0.5) * 0.7), { iCor: k < 0.22 ? [0.72, 0.10, 0.07] : k < 0.42 ? [0.80, 0.56, 0.05] : k < 0.58 ? [0.06, 0.20, 0.55] : k < 0.72 ? [0.72, 0.72, 0.68] : k < 0.84 ? [0.05, 0.38, 0.16] : [0.35 + r() * 0.3, 0.2, 0.4] }]); }
}
/** Onde ficam as arquibancadas (a: começo, b: fim, l: lado). Na corrida: na largada e nas curvas. Na fuga: em alguns trechos de campo aberto. Sempre longe das pontes; o box fica do lado direito, por isso na corrida elas ficam do esquerdo. */
export function arquibancadas(P, bairro) {
  if (P.plateias) return P.plateias; const L = [], T = PLATEIA.comp;
  if (!P.corrida) { for (let n = 0; n < 1200; n++) { const m = n % 12, q = { 0: [36, 3, -1], 2: [24, 2, 1], 5: [60, 3, -1], 9: [48, 2, 1] }[m]; if (!q) continue; const a = n * C + q[0], b = a + q[1] * T; if (!naPonte(a, 16) && !naPonte(b, 16) && !noBox(a, 20) && !noBox(b, 20)) L.push({ a, b, l: q[2] }); } return (P.plateias = L); }
  const livre = (a, b) => { for (let s = a - 6; s <= b + 6; s += 6) if (naPonte(s, 14) || ilha(s) > 0) return false; return !L.some((q) => a < q.b + 14 && b > q.a - 14); }, tentar = (a, k) => { if (livre(a, a + k * T)) L.push({ a, b: a + k * T, l: -1 }); };
  for (let v = -1; v <= P.voltas + 1; v++) { const d = v * P.volta, l = P.largada + d; tentar(l - 60, 3); tentar(l + 30, 3); for (const c of P.curvas1) if (c.a >= P.largada && c.a < P.largada + P.volta) tentar((c.a + c.b) / 2 + d - T, 2); } return (P.plateias = L);
}

/** O que só a corrida tem na beira da pista: placas de distância, setas, propaganda nas curvas e pórticos. f: as ferramentas de mundo.js. */
export function enfeitar(P, n, o, r, { peca, H, comBox, obras }) {
  if (!P.corrida) return; const S = n * C, fim = S + C, Z = (s) => -(s - S), aqui = (s) => s >= S && s < fim, aco = cor(0x9aa2a8), escuro = cor(0x15171a), naPlateia = (s, folga = 0) => obras.some((q) => s > q.a - folga && s < q.b + folga);
  // ---- placas de distância e setas nas curvas, sempre do lado de fora ----
  for (const c of P.curvas) { if (c.b < S - 320 || c.a > fim + 320) continue; const l = c.k > 0 ? -1 : 1, ini = c.a + CURVA.rampa * 0.35;
    for (const d of [300, 200, 100]) { const s = ini - d; if (!aqui(s) || ilha(s) > 0 || P.curvas.some((e) => e !== c && s > e.a && s < e.b)) continue; for (const q of [-1, 1]) { const z = Z(s), y0 = H(z); peca(q * 9.72, y0 + 1.5, z, 0.09, 3.0, 0.09, aco, 0.7, 0.5); peca(q * 9.72, y0 + 3.0, z - 0.05, 1.56, 1.56, 0.06, escuro, 0.3, 0.6); o.push(['placa', M4(q * 9.72, y0 + 3.0, z + 0.01, 1.5, 1.5, 1), { chave: `n${d}`, iForca: [0.55, 0] }]); } }
    for (let s = Math.ceil((c.a + 26) / 14) * 14; s < c.b - 16; s += 14) { if (!aqui(s) || naPonte(s, 6)) continue; const z = Z(s); peca(l * 9.55, 1.05, z, 0.08, 2.1, 0.08, aco, 0.7, 0.5); peca(l * 9.55, 1.72, z - 0.05, 1.32, 1.02, 0.06, escuro, 0.3, 0.6); o.push(['placa', M4(l * 9.55, 1.72, z + 0.01, 1.26, 0.96, 1), { chave: c.k > 0 ? 'seta1' : 'seta-1', iForca: [0.7, 0] }]); }
    for (let s = Math.ceil((c.a + 20) / 7) * 7; s < c.b - 12; s += 7) if (aqui(s) && !naPonte(s, 6) && !naPlateia(s, 12) && !(ilha(s) > 0) && Math.floor(s / 7) % 4) o.push(['letreiro', M4(l * 8.80, 1.62, Z(s), 5.6, 1.15, 1, l < 0 ? Math.PI / 2 : -Math.PI / 2), { iUv: painel(Math.floor(s / 7) % 5), iForca: [0.8, 0] }]); // painéis de propaganda
  }
  // ---- pórticos de patrocínio ----
  if (((n % 5) + 5) % 5 === 4 && !trechoTemPonte(n) && !comBox) { const s = S + 70; if (ilha(s) === 0 && !naPlateia(s) && Math.abs(((s - P.largada) % P.volta + P.volta) % P.volta) > 60) { const z = Z(s), i = ((n % 4) + 4) % 4, nb = Math.max(2, Math.round((2 * P.HW + 2.4) / 9.2)), w = (2 * P.HW + 2.4) / nb, k = [cor(0xd8102a), cor(0xffc21a), cor(0x16255a), cor(0xff7a1a)][i];
    for (const l of [-1, 1]) { for (const e of [-0.5, 0.5]) for (const g of [-0.5, 0.5]) peca(l * 9.75 + e, 3.9, z + g, 0.10, 7.8, 0.10, aco, 0.8, 0.4); for (let a = 0; a < 7; a++) for (const g of [-0.5, 0.5]) o.push(['peca', new THREE.Matrix4().makeRotationZ(a % 2 ? 0.78 : -0.78).setPosition(l * 9.75, 0.8 + a * 1.05, z + g).multiply(new THREE.Matrix4().makeScale(0.06, 1.4, 0.06)), { iCor: [aco.r, aco.g, aco.b], iMat: [0.8, 0.4, 0] }]); peca(l * 9.75, 0.7, z, 1.2, 1.4, 1.2, k, 0.1, 0.5); }
    for (const [y, g] of [[6.0, -0.5], [6.0, 0.5], [8.2, -0.5], [8.2, 0.5]]) peca(1000, y, z + g, 2 * P.HW + 5.4, 0.12, 0.12, aco, 0.8, 0.4); for (let b = 0; b < nb; b++) for (const g of [1, -1]) o.push(['letreiro', M4(1000 + (b - (nb - 1) / 2) * w, 7.1, z + g * 0.62, w - 0.12, 2.0, 1, g < 0 ? Math.PI : 0), { iUv: painel((i + b) % 5 === 4 ? 4 : i), iForca: [1.35, 0] }]); peca(1000, 7.1, z, nb * w + 0.2, 2.14, 1.16, escuro, 0.3, 0.5); } }
}
