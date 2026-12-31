// Água levantada pelos pneus, fumaça, faíscas, chuva fina e os clarões das luzes. Tudo em poucas chamadas de desenho.
import * as THREE from 'three';
import { U, CURVO } from './materiais.js';
import { altura, GLSL_PONTE } from './pista.js';

const VENTO = 1.15; // a brisa do mar leva a fumaça e a poeira para o lado da cidade

export class Particulas {
  constructor(cena, max = 560) {
    this.max = max; this.i = 0; this.p = Array.from({ length: max }, () => ({ vida: 0 }));
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    for (const x of [this.a, this.b, this.c]) x.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iPos', this.a); g.setAttribute('iCor', this.b); g.setAttribute('iVel', this.c); this.g = g;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...CURVO, uRuido: U.uRuido, uSol: U.uSol },
      vertexShader: GLSL_PONTE + 'attribute vec4 iPos, iCor, iVel; varying vec2 q; varying vec4 vC; varying float vT; void main(){ q=position.xy; vC=iCor; vT=iVel.w; float th; vec4 p=viewMatrix*vec4(curvarT(iPos.xyz,th),1.); vec2 o=position.xy*iPos.w; if (iVel.w<0.) { vec3 v=(viewMatrix*vec4(cos(th)*iVel.x-sin(th)*iVel.z,iVel.y,cos(th)*iVel.z+sin(th)*iVel.x,0.)).xyz; vec2 d=normalize(v.xy+vec2(1e-4)); o=d*position.x*(iPos.w+length(v)*.012)+vec2(-d.y,d.x)*position.y*iPos.w*.35; } p.xy+=o; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying vec2 q; varying vec4 vC; varying float vT; uniform sampler2D uRuido; uniform float uSol; void main(){ float r=dot(q,q); if(r>1.) discard; if (vT<0.) { gl_FragColor=vec4(vC.rgb*(1.-r),0.); return; } float n=texture2D(uRuido,q*.16+vT).g; float a=vC.a*(1.-r)*(1.-r)*smoothstep(.15,.8,n+.25*(1.-r)); gl_FragColor=vec4(vC.rgb*mix(vec3(1.),vec3(2.5,1.9,1.7),uSol)*a,a); }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.layers.set(1); cena.add(this.mesh);
  }
  limpar() { for (const p of this.p) p.vida = 0; }
  /** x, z na cena da rua (s em metros), y acima da rua, v = velocidade no mundo. tipo: 'agua', 'fumaca', 'faisca', 'pedra' */
  soltar(tipo, x, y, s, vx, vy, vs, tam, vida, cor, alfa) { const p = this.p[this.i = (this.i + 1) % this.max]; Object.assign(p, { tipo, x, y: y + altura(s), s, vx, vy, vs, tam, vida, total: vida, cor, alfa, sem: Math.random() }); }
  andar(dt, base) {
    let n = 0;
    for (const p of this.p) {
      if (p.vida <= 0) continue; p.vida -= dt; if (p.vida <= 0) continue; const k = p.vida / p.total, fa = p.tipo === 'faisca' || p.tipo === 'pedra';
      p.x += p.vx * dt; p.y += p.vy * dt; p.s += p.vs * dt; if (fa) { p.vy -= 15 * dt; const chao = altura(p.s) + 0.03; if (p.y < chao) { p.y = chao; p.vy *= -0.4; } } else { p.vy *= 1 - 1.6 * dt; p.vx += ((p.tipo === 'agua' ? 0.2 : VENTO) - p.vx) * 1.2 * dt; p.vs *= 1 - 2.2 * dt; p.tam += dt * (p.tipo === 'agua' ? 1.5 : 1.9); }
      this.a.setXYZW(n, p.x, p.y, -(p.s - base), p.tam); const al = p.alfa * (fa ? k : Math.min(1, (1 - k) * 8) * k); this.b.setXYZW(n, p.cor[0] * (fa ? al : 1), p.cor[1] * (fa ? al * k : 1), p.cor[2] * (fa ? al * k : 1), al); this.c.setXYZW(n, p.vx, p.vy, -p.vs, fa ? -1 : p.sem); n++;
    }
    this.g.instanceCount = n; this.mesh.visible = n > 0; this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
  }
}

export class Chuva {
  constructor(cena, max = 520) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const a = new Float32Array(max * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('iS', new THREE.InstancedBufferAttribute(a, 4)); this.g = g; g.instanceCount = 0;
    this.u = { uTempo: U.uTempo, uAnda: { value: 0 }, uVel: { value: 0 }, uPoste: U.uPoste };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: 'attribute vec4 iS; uniform float uTempo,uAnda,uVel; varying float vA; void main(){ vec3 b=vec3(22.,11.,34.); vec3 c=cameraPosition; vec3 p=vec3(iS.x*b.x, iS.y*b.y-uTempo*(11.+3.*iS.w), iS.z*b.z+uAnda*0.); p=mod(p-c+b*.5,b)-b*.5+c; vec3 dir=normalize(vec3(.05,1.,-uVel*.045)); vec3 v=normalize(p-c), l=normalize(cross(dir,v)); p+=dir*position.y*(.34+uVel*.006)+l*position.x*.0055; float lz=exp(-pow((mod(p.z+9.,18.)-9.)/6.,2.)); vA=(.25+lz*.9)*smoothstep(.8,3.,length(p-c))*smoothstep(17.,9.,length(p-c)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
      fragmentShader: 'varying float vA; uniform vec3 uPoste; void main(){ gl_FragColor=vec4((uPoste*.5+vec3(.10,.13,.18))*vA*.30,1.); }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 21; this.mesh.layers.set(1); cena.add(this.mesh);
  }
}

/** Clarões redondos em volta de faróis e sirenes (aparecem também no retrovisor e no reflexo). */
export class Clarao {
  constructor(cena, max = 150) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.max = max; this.n = 0;
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); g.setAttribute('iPos', this.a); g.setAttribute('iCor', this.b); this.g = g;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: CURVO, vertexShader: GLSL_PONTE + 'attribute vec4 iPos; attribute vec3 iCor; varying vec2 q; varying vec3 c; void main(){ q=position.xy; c=iCor; vec4 p=viewMatrix*vec4(curvar(iPos.xyz),1.); p.xyz+=normalize(-p.xyz)*.25; p.xy+=position.xy*iPos.w*(1.+length(p.xyz)*.012); gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec2 q; varying vec3 c; void main(){ float r=length(q); if(r>1.) discard; float a=pow(1.-r,3.)+.35*exp(-abs(q.y)*26.)*pow(1.-abs(q.x),2.)*(1.-r); gl_FragColor=vec4(c*a,1.); }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 19; cena.add(this.mesh);
  }
  zerar() { this.n = 0; }
  por(x, y, z, t, r, g, b) { if (this.n >= this.max) return; this.a.setXYZW(this.n, x, y, z, t); this.b.setXYZ(this.n, r, g, b); this.n++; }
  pronto() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; this.a.needsUpdate = this.b.needsUpdate = true; }
}
