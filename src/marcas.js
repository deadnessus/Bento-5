// Marcas de borracha: cada pneu que escorrega deixa um rastro preto que fica no asfalto. Um desenho só para todas.
import * as THREE from 'three';
import { altura, GLSL_PONTE } from './pista.js';
import { CURVO } from './materiais.js';

export class Marcas {
  constructor(cena, max = 1100) {
    this.max = max; const g = this.g = new THREE.BufferGeometry(), I = []; for (let i = 0; i < max; i++) { const b = i * 4; I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    this.p = new THREE.BufferAttribute(new Float32Array(max * 12), 3); this.a = new THREE.BufferAttribute(new Float32Array(max * 12), 3); for (const x of [this.p, this.a]) x.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.p); g.setAttribute('aM', this.a); g.setIndex(I);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, // escurece o que está embaixo, como a borracha faz
      uniforms: CURVO, vertexShader: GLSL_PONTE + 'attribute vec3 aM; varying vec3 vM; varying float vD; void main(){ vM=aM; vec4 p=viewMatrix*vec4(curvar((modelMatrix*vec4(position,1.)).xyz),1.); vD=-p.z; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying vec3 vM; varying float vD; void main(){ float u=vM.x, b=smoothstep(1.,.72,abs(u))*(.80+.20*cos(u*15.)); gl_FragColor=vec4(vec3(1.-.80*vM.y*b*smoothstep(190.,60.,vD)),1.); }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.layers.set(1); cena.add(this.mesh); this.limpar(0);
  }
  limpar(s0) { this.s0 = s0; this.i = this.n = 0; this.ult = new Map(); this.g.setDrawRange(0, 0); }
  /** Uma roda (nome) passou por x, s riscando com esta força (0: não risca). */
  riscar(nome, x, s, forca, larg = 0.13) {
    const u = this.ult.get(nome); if (forca < 0.06) { if (u) this.ult.delete(nome); return; }
    if (!u || Math.abs(u.s - s) > 8) { this.ult.set(nome, { x, s, f: 0 }); return; } if (Math.hypot(s - u.s, x - u.x) < 0.55) return;
    const i = this.i, b = i * 4, dx = x - u.x, ds = s - u.s, l = Math.hypot(dx, ds), nx = (ds / l) * larg, ns = (-dx / l) * larg; let k = 0;
    for (const [q, f] of [[u, u.f], [{ x, s }, forca]]) for (const d of [-1, 1]) { const ss = q.s + ns * d; this.p.setXYZ(b + k, q.x + nx * d, altura(ss) + 0.014, -(ss - this.s0)); this.a.setXYZ(b + k, d, f, 0); k++; }
    this.ult.set(nome, { x, s, f: forca }); this.i = (i + 1) % this.max; this.n = Math.min(this.max, this.n + 1); this.g.setDrawRange(0, this.n * 6); this.mudou = true;
  }
  montar(base) { this.mesh.position.z = base - this.s0; this.mesh.visible = this.n > 0; if (this.mudou) { this.p.needsUpdate = this.a.needsUpdate = true; this.mudou = false; } }
}
