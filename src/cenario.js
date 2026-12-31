// Os enfeites da beira da rua: árvores variadas, moitas, grama 3D, alambrado, arquibancada com torcida, pórticos de patrocínio
// (marcas de mentira), placas de 300, 200 e 100 m e setas nas curvas. Tudo com instanciamento.
import * as THREE from 'three';
import { iluminar, U, GLSL_LUGAR } from './materiais.js';
import { Malha } from './carros.js';
import { naPonte, noBox, ilha, trechoTemPonte } from './pista.js';
import { PISTA, CURVA } from './config.js';

const C = PISTA.trecho;
const M4 = (x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz));
const cor = (h) => new THREE.Color(h);
const malhaDe = (P, N, uv, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I); return g; };

// ---------- árvores e moitas ----------
/** Tronco com três galhos e uma copa feita de cartões de folhas. As normais da copa apontam para fora: a luz desenha uma bola de folhas. */
export function geometriaArvore(sorte) {
  const m = new Malha(), galho = (a, b, r0, r1) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), 7, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.por(g, [1, 1, 1], [0, 0, 0, 0]); };
  galho([0, 0, 0], [0.08, 2.5, 0.03], 0.19, 0.13); for (const a of [0.3, 2.4, 4.5]) galho([0.08, 2.4, 0.03], [Math.cos(a) * 1.1, 4.1, Math.sin(a) * 1.1], 0.10, 0.04);
  const c0 = [0.05, 4.75, 0], miolo = new THREE.IcosahedronGeometry(1, 1); miolo.scale(1.45, 1.05, 1.45); miolo.translate(...c0); m.por(miolo, [1, 1, 1], [2, 0, 0, 0]);
  for (let i = 0; i < 46; i++) { // espiral de cartões em volta da copa, cada um virado mais ou menos para fora
    const t = (i + 0.5) / 46, y = 1 - 1.72 * t, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, n = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), k = 0.86 + sorte() * 0.28, p = new THREE.Vector3(c0[0] + n.x * 1.75 * k, c0[1] + n.y * 1.35 * k, c0[2] + n.z * 1.75 * k), l = 0.72 + sorte() * 0.28;
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n.clone().add(new THREE.Vector3(sorte() - 0.5, sorte() - 0.5, sorte() - 0.5).multiplyScalar(0.9)).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), sorte() * 6.28)), P = [], N = [];
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = new THREE.Vector3(x * l, z * l, 0).applyQuaternion(q).add(p), w = v.clone().sub(new THREE.Vector3(c0[0], c0[1] - 0.5, c0[2])).normalize(); P.push(v.x, v.y, v.z); N.push(w.x, w.y, w.z); } m.por(malhaDe(P, N, [0, 0, 1, 0, 1, 1, 0, 1], [0, 1, 2, 0, 2, 3]), [1, 1, 1], [1, 0, 0, 0]);
  }
  return m.geometria();
}
/** Um ramo cheio de folhas, em tons de cinza: a cor de cada árvore entra depois. */
export function texturaCopa(sorte) {
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), g = c.getContext('2d'); g.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 190; i++) { const a = sorte() * 6.283, r = Math.sqrt(sorte()) * 104, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, t = 9 + sorte() * 9, l = Math.round(70 + 120 * (i / 190) + sorte() * 60); g.save(); g.translate(x, y); g.rotate(a + (sorte() - 0.5) * 2); g.fillStyle = `rgb(${l},${l},${l})`; g.beginPath(); g.moveTo(-t, 0); g.quadraticCurveTo(0, -t * 0.62, t, 0); g.quadraticCurveTo(0, t * 0.62, -t, 0); g.fill(); g.strokeStyle = `rgba(255,255,255,.28)`; g.lineWidth = 1; g.beginPath(); g.moveTo(-t, 0); g.lineTo(t, 0); g.stroke(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
export function materialArvore(copa) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide }); mat.envMapIntensity = 0.7;
  return iluminar(mat, {
    chave: 'arvore', alarga: 'alargar(vMundo)', uniforms: { tCopa: { value: copa } },
    vPars: 'attribute vec4 aMat; attribute vec3 iCor; varying vec2 vUvA; varying float vCopa, vAlto; varying vec3 vTom; uniform float uTempo;',
    vCorpo: 'vUvA=uv; vCopa=aMat.x; vTom=iCor; vAlto=clamp((position.y-3.2)/2.8,0.,1.); { float fa=instanceMatrix[3].z*.37+instanceMatrix[3].x, k=vCopa>.5?1.:.15; transformed.x+=sin(uTempo*1.2+fa+position.z)*.05*k; transformed.y+=sin(uTempo*1.9+fa+position.x*1.6)*.04*k; }',
    fPars: 'uniform sampler2D tCopa; varying vec2 vUvA; varying float vCopa, vAlto; varying vec3 vTom;',
    fCor: 'float tr_=0.; if (vCopa>1.5) { diffuseColor.rgb=vTom*.10; rug_=.9; } else if (vCopa>.5) { vec4 f=texture2D(tCopa,vUvA); if (f.a<.45) discard; float l=f.r/max(f.a,.5); diffuseColor.rgb=vTom*(.25+l*1.05)*mix(.45,1.1,vAlto); rug_=.55; tr_=1.; } else { float s_=texture2D(uRuido,vec2(vUvA.x*2.,vMundo.y*.35)).g; diffuseColor.rgb=vec3(.16,.115,.08)*(.5+s_); rug_=.9; }',
    // a luz do sol atravessa as folhas quando a gente olha contra ela
    fBrilho: 'if (tr_>.5) totalEmissiveRadiance += diffuseColor.rgb*uSolC*(.10+.55*pow(max(dot(-normalize(vOlho),uSolD),0.),3.))*solAqui(vMundo)*uSol;',
  });
}
/** As cores: três verdes, e os ipês amarelo e rosa. */
export const TONS = [[0.17, 0.27, 0.07], [0.22, 0.30, 0.09], [0.12, 0.23, 0.08], [0.95, 0.66, 0.06], [0.78, 0.30, 0.48]];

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
    fBrilho: 'totalEmissiveRadiance += diffuseColor.rgb*uSolC*(.05+.6*pow(max(dot(-normalize(vOlho),uSolD),0.),3.))*vG.x*solAqui(vMundo)*uSol;',
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.layers.set(1); m.porTufo = I.length / N; m.usar = (n) => { g.setDrawRange(0, Math.min(N, n) * m.porTufo); m.visible = n > 0; }; return m;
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

/** Onde ficam as arquibancadas: na largada e do lado de fora das curvas, sempre do lado do mar, longe de ponte e de box. */
export function arquibancadas(P, bairro) {
  if (P.plateias) return P.plateias; const L = [], livre = (a, b) => { for (let s = a - 6; s <= b + 6; s += 6) if (naPonte(s, 8) || noBox(s, 4) || ilha(s) > 0 || bairro(Math.floor(s / C)) !== 'orla') return false; return !L.some((q) => a < q.b + 14 && b > q.a - 14); };
  const tentar = (a, b) => { if (livre(a, b)) L.push({ a, b }); };
  for (let v = -1; v <= P.voltas + 1; v++) { const d = v * P.volta, l = P.largada + d; tentar(l - 60, l + 12); tentar(l + 30, l + 102); for (const c of P.curvas1) if (c.a >= P.largada && c.a < P.largada + P.volta) { const m = (c.a + c.b) / 2 + d; tentar(m - 32, m + 32); } } return (P.plateias = L);
}

/** Tudo isso num trecho da rua. f: as ferramentas de mundo.js. */
export function enfeitar(P, n, o, r, { peca, pista, H, bairro, centro, noCanal, comBox, zBox }) {
  const S = n * C, fim = S + C, Z = (s) => -(s - S), aqui = (s) => s >= S && s < fim, aco = cor(0x9aa2a8), escuro = cor(0x15171a), tom = () => { const k = r(); return TONS[k < 0.3 ? 0 : k < 0.58 ? 1 : k < 0.82 ? 2 : k < 0.92 ? 3 : 4]; }, plateia = P.corrida ? arquibancadas(P, bairro).filter((q) => q.b > S - 4 && q.a < fim + 4) : [], naPlateia = (s, folga = 0) => plateia.some((q) => s > q.a - folga && s < q.b + folga);
  // canteiros com moitas na calçada (a moita é a copa da árvore, pequena, com o tronco escondido no chão)
  for (let k = 0; k < 8; k++) for (const l of [1, -1]) { const z = -k * 18 - 3.5; if (r() < 0.35 || noCanal(z, 6) || H(z) > 0.3 || (comBox && l > 0 && Math.abs(z - zBox) < 30)) continue; const y = 0.18 + H(z), x = l * 10.15; peca(x, y + 0.2, z, 0.95, 0.42, 3.4, cor(0x8e8a80), 0, 0.85); for (const d of [-1.05, 0, 1.05]) { const q = 0.26 + r() * 0.08; o.push(['arvore', M4(x, y + 0.42 - 3.9 * q, z + d, q * 0.95, q, q * 1.15, r() * 6.3), { iCor: TONS[(k + (d > 0)) % 3] }]); } }
  if (!P.corrida) return;
  // ---- arquibancadas ----
  for (const q of plateia) {
    const F = 9, x0 = 17.0, dx = 0.86, dy = 0.46, blocos = Math.round((q.b - q.a) / 8), assento = [cor(0x1f63c8), cor(0xf2b31b), cor(0xe8e6df), cor(0xd2362a)];
    for (let b = 0; b < blocos; b++) { const s = q.a + (b + 0.5) * 8; if (!aqui(s)) continue; const z = Z(s);
      for (let f = 0; f < F; f++) { const x = -(x0 + f * dx), y = 1.25 + f * dy; peca(x, y / 2, z, dx, y, 7.7, cor(0x8f8d86), 0, 0.85); peca(x - 0.18, y + 0.16, z, 0.34, 0.32, 7.5, assento[(b + (f > 4 ? 1 : 0)) % 4], 0, 0.5);
        for (let c = 0; c < 11; c++) { if (r() < 0.24) continue; const k = r(), zc = z - 3.45 + c * 0.69 + (r() - 0.5) * 0.16, e = 0.92 + r() * 0.2; o.push(['torcida', M4(x + 0.12, y + 0.04, zc, e, e, e, -Math.PI / 2 + (r() - 0.5) * 0.7), { iCor: k < 0.22 ? [0.72, 0.10, 0.07] : k < 0.42 ? [0.80, 0.56, 0.05] : k < 0.58 ? [0.06, 0.20, 0.55] : k < 0.72 ? [0.72, 0.72, 0.68] : k < 0.84 ? [0.05, 0.38, 0.16] : [0.35 + r() * 0.3, 0.2, 0.4] }]); } }
      peca(-(x0 - 0.62), 0.95, z, 0.10, 1.9, 7.9, cor(0x1c2230), 0.2, 0.5); peca(-(x0 - 0.62), 2.15, z, 0.05, 0.05, 7.9, aco, 0.7, 0.4); // mureta da frente, com a marca
      o.push(['letreiro', M4(-(x0 - 0.68), 1.05, z, 5.6, 1.4, 1, Math.PI / 2), { iUv: marca((b * 3 + 1) % 6), iForca: [0.85, 0] }]);
      const xt = -(x0 + F * dx), yt = 1.25 + F * dy + 3.1; peca(xt - 0.3, yt / 2, z, 0.18, yt, 7.7, cor(0x39424e), 0.2, 0.6); for (const e of [-3.8, 0]) { peca(xt + 0.2, yt / 2 + 0.2, z + e, 0.26, yt + 0.4, 0.26, cor(0xe8e6df), 0.3, 0.5); o.push(['peca', new THREE.Matrix4().makeRotationZ(-0.10).setPosition(xt + 4.1, yt + 0.15, z + e).multiply(new THREE.Matrix4().makeScale(9.2, 0.22, 0.16)), { iCor: [0.8, 0.79, 0.75], iMat: [0.3, 0.5, 0] }]); }
      o.push(['peca', new THREE.Matrix4().makeRotationZ(-0.10).setPosition(xt + 4.1, yt + 0.34, z).multiply(new THREE.Matrix4().makeScale(9.6, 0.10, 8.02)), { iCor: [0.16, 0.24, 0.42], iMat: [0.3, 0.45, 0] }]); peca(xt + 8.7, yt - 0.18, z, 0.12, 0.42, 8.0, assento[b % 4], 0, 0.5, 0.15);
    }
  }
  // ---- alambrado: na frente das arquibancadas e nas retas, atrás do guard-rail ----
  for (let k = 0; k < C / 4; k++) { const s = S + k * 4 + 2, z = Z(s); if (naPonte(s, 12) || noBox(s, 10)) continue; const pl = naPlateia(s, 12), reta = P.curvas.every((c) => s < c.a - 6 || s > c.b + 6), alto = reta && Math.floor(s / 48) % 3 === 0;
    for (const l of [-1, 1]) { if (!(pl || alto)) continue; o.push(['alambrado', M4(l * 8.98, 0.18, z, 1, 1, 1, l > 0 ? Math.PI : 0), {}]); peca(l * 9.0, 1.65, z - 2, 0.07, 3.3, 0.07, aco, 0.7, 0.45); if (k % 1 === 0) peca(l * 8.99, 3.04, z, 0.045, 0.045, 4.02, aco, 0.7, 0.45); } }
  // ---- placas de distância e setas nas curvas, sempre do lado de fora ----
  for (const c of P.curvas) { if (c.b < S - 320 || c.a > fim + 320) continue; const l = c.k > 0 ? -1 : 1, ini = c.a + CURVA.rampa * 0.35;
    for (const d of [300, 200, 100]) { const s = ini - d; if (!aqui(s) || ilha(s) > 0 || P.curvas.some((e) => e !== c && s > e.a && s < e.b)) continue; for (const q of [-1, 1]) { const z = Z(s), y0 = H(z); peca(q * 9.72, y0 + 1.5, z, 0.09, 3.0, 0.09, aco, 0.7, 0.5); peca(q * 9.72, y0 + 3.0, z - 0.05, 1.56, 1.56, 0.06, escuro, 0.3, 0.6); o.push(['placa', M4(q * 9.72, y0 + 3.0, z + 0.01, 1.5, 1.5, 1), { chave: `n${d}`, iForca: [0.55, 0] }]); } }
    for (let s = Math.ceil((c.a + 26) / 14) * 14; s < c.b - 16; s += 14) { if (!aqui(s) || naPonte(s, 6)) continue; const z = Z(s); peca(l * 9.55, 1.05, z, 0.08, 2.1, 0.08, aco, 0.7, 0.5); peca(l * 9.55, 1.72, z - 0.05, 1.32, 1.02, 0.06, escuro, 0.3, 0.6); o.push(['placa', M4(l * 9.55, 1.72, z + 0.01, 1.26, 0.96, 1), { chave: c.k > 0 ? 'seta1' : 'seta-1', iForca: [0.7, 0] }]); }
    for (let s = Math.ceil((c.a + 20) / 7) * 7; s < c.b - 12; s += 7) if (aqui(s) && !naPonte(s, 6) && !naPlateia(s, 12) && !(ilha(s) > 0) && Math.floor(s / 7) % 4) o.push(['letreiro', M4(l * 8.80, 1.62, Z(s), 5.6, 1.15, 1, l < 0 ? Math.PI / 2 : -Math.PI / 2), { iUv: marca(Math.floor(s / 7) % 5), iForca: [0.8, 0] }]); // painéis de propaganda
  }
  // ---- pórticos de patrocínio ----
  if (((n % 5) + 5) % 5 === 4 && !trechoTemPonte(n) && !comBox) { const s = S + 70; if (ilha(s) === 0 && !naPlateia(s) && Math.abs(((s - P.largada) % P.volta + P.volta) % P.volta) > 60) { const z = Z(s), i = ((n % 4) + 4) % 4, nb = Math.max(2, Math.round((2 * P.HW + 2.4) / 9.2)), w = (2 * P.HW + 2.4) / nb, k = [cor(0xd8102a), cor(0xffc21a), cor(0x16255a), cor(0xff7a1a)][i];
    for (const l of [-1, 1]) { for (const e of [-0.5, 0.5]) for (const g of [-0.5, 0.5]) peca(l * 9.75 + e, 3.9, z + g, 0.10, 7.8, 0.10, aco, 0.8, 0.4); for (let a = 0; a < 7; a++) for (const g of [-0.5, 0.5]) o.push(['peca', new THREE.Matrix4().makeRotationZ(a % 2 ? 0.78 : -0.78).setPosition(l * 9.75, 0.8 + a * 1.05, z + g).multiply(new THREE.Matrix4().makeScale(0.06, 1.4, 0.06)), { iCor: [aco.r, aco.g, aco.b], iMat: [0.8, 0.4, 0] }]); peca(l * 9.75, 0.7, z, 1.2, 1.4, 1.2, k, 0.1, 0.5); }
    for (const [y, g] of [[6.0, -0.5], [6.0, 0.5], [8.2, -0.5], [8.2, 0.5]]) peca(1000, y, z + g, 2 * P.HW + 5.4, 0.12, 0.12, aco, 0.8, 0.4); for (let b = 0; b < nb; b++) for (const g of [1, -1]) o.push(['letreiro', M4(1000 + (b - (nb - 1) / 2) * w, 7.1, z + g * 0.62, w - 0.12, 2.0, 1, g < 0 ? Math.PI : 0), { iUv: marca((i + b) % 5 === 4 ? 4 : i), iForca: [1.35, 0] }]); peca(1000, 7.1, z, nb * w + 0.2, 2.14, 1.16, escuro, 0.3, 0.5); } }
}
/** O pedaço do quadro de painéis onde está cada marca. */
const marca = (i) => [(i % 2) / 2, 1 - (Math.floor(i / 2) + 5) / 8, 1 / 2, 1 / 8];
