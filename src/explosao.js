// Explosões. Cada uma junta: uma bola de fogo em volume (o raio do olhar atravessa o fogo somando a luz que ele emite e
// descontando a que a fumaça segura), a luz que bate na rua e nos carros, faíscas, fumaça, chapas voando, asfalto queimado e
// uma onda de choque. O clarão é um só, sobe e desce devagar e não pisca: é um jogo para crianças.
import * as THREE from 'three';
import { U, NMANCHA, CURVO } from './materiais.js';
import { altura, meia, GLSL_PONTE } from './pista.js';

const MAX = 10, rnd = (a) => (Math.random() * 2 - 1) * a;

class Fogo { // bolas de fogo e incêndios: um desenho só, com cópias
  constructor(cena) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.g = g;
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); for (const x of [this.a, this.b]) x.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iPos', this.a); g.setAttribute('iEst', this.b);
    this.uPassosF = { value: 14 };
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...CURVO, uRuido: U.uRuido, uTempo: U.uTempo, uPoste: U.uPoste, uPassosF: this.uPassosF },
      vertexShader: `${GLSL_PONTE} attribute vec4 iPos, iEst; varying vec3 vP; flat varying vec4 vC, vE;
        void main(){ vC=vec4(curvar(iPos.xyz),iPos.w); vE=iEst; float R=iPos.w; vec3 v=vC.xyz-cameraPosition; float d=max(length(v),.01), k=min(R/d,.86); vec3 f=v/d, l=normalize(cross(f,vec3(0.,1.,.001))), u=cross(l,f); float pe=max(d-R*.9,d*.35);
          vP=cameraPosition+f*pe+(l*position.x+u*position.y)*(pe*k/sqrt(1.-k*k)); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: `varying vec3 vP; flat varying vec4 vC, vE; uniform sampler2D uRuido; uniform float uTempo, uPassosF; uniform vec3 uPoste;
        // cor de corpo negro: quanto mais quente, mais forte (T^4) e mais perto do branco; esfriando, passa por laranja e vermelho
        vec3 brasa(float t){ float e=t*t; return vec3(1.,.56*t*sqrt(t),.20*e*t)*(e*e*8.5); }
        float ruido(vec3 w){ return textureLod(uRuido,vec2(w.x+w.z*.71,w.y-w.z*.37)*.21,1.).r*.60+textureLod(uRuido,vec2(w.z-w.y*.6,w.x+.53*w.y)*.47,1.).g*.40; }
        void main(){
          float R=vC.w, idade=vE.x; vec3 rd=normalize(vP-cameraPosition), ro=cameraPosition-vC.xyz; float b=dot(ro,rd), D=b*b-dot(ro,ro)+R*R; if (D<=0.) discard; float q=sqrt(D), t0=max(-b-q,.05), t1=-b+q, yc=cameraPosition.y-vE.w;
          if (yc>0.) { if (rd.y<0.) t1=min(t1,yc/-rd.y); } else { if (rd.y<=0.) discard; t0=max(t0,-yc/rd.y); } if (t1<=t0) discard; // o fogo não passa do chão
          float ds=(t1-t0)/uPassosF, A=0., ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec3 C=vec3(0.);
          for (int i=0;i<20;i++) {
            if (float(i)>=uPassosF || A>.985) break; vec3 p=(ro+rd*(t0+(float(i)+ig)*ds))/R; float f, T, k=1.;
            if (vE.z<.5) { // bola de fogo: cresce, sobe, esfria e vira fumaça
              float n=ruido(p*(1.9-idade*.5)+vec3(vE.y,vE.y*.7-idade*1.6,vE.y*1.3)), n2=ruido(p*5.+vE.y*2.); n=n*.75+n2*.25; f=1.02-length(p)-(1.-n)*(.62+.35*idade);
              T=clamp((f*1.7+.62)*(1.12-idade*1.55),0.,1.); k=1.-smoothstep(.50,1.,idade);
            } else { // incêndio: línguas de fogo que sobem e fumaça em cima
              float h=clamp((p.y+.62)/1.62,0.,1.); vec3 w=vec3(p.x*2.2,p.y*1.5-uTempo*1.15,p.z*2.2)+vE.y; float n=ruido(w)*.62+ruido(w*2.3+3.)*.38; vec2 c=p.xz+vec2(sin(uTempo*1.7+p.y*3.),cos(uTempo*1.3+p.y*2.6))*.06*h; f=1.-length(c)/mix(.72,.40,h)-(1.-n)*(.55+1.15*h)+.14; T=clamp(.98-h*1.02+f*.45,0.,1.); k=smoothstep(1.,.80,h)*smoothstep(1.,.78,length(p))*vE.x;
            }
            float de=smoothstep(0.,.20,f)*k; if (de<.004) continue; float a=1.-exp(-de*ds/R*9.);
            vec3 fum=(uPoste*.030+vec3(.012,.014,.018))*(1.+p.y*.6)+vec3(.42,.13,.035)*T*T; C+=(1.-A)*a*(brasa(T)+fum*(1.-T)); A+=(1.-A)*a; }
          float perto=smoothstep(R*.35,R*.95,length(ro)); gl_FragColor=vec4(C*mix(.38,1.,smoothstep(R*1.1,R*3.2,length(ro))),A)*perto; /* de perto o fogo ofusca menos: a tela não fica branca */ if (A<.003) discard; }`,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 18; cena.add(this.mesh); this.n = 0; this.lista = [];
  }
  por(x, y, z, R, idade, sem, tipo, chao) { this.lista.push([x, y, z, R, idade, sem, tipo, chao]); }
  pronto(cam) {
    const c = cam.position, L = this.lista.sort((p, q) => Math.hypot(q[0] - c.x, q[2] - c.z) - Math.hypot(p[0] - c.x, p[2] - c.z)).slice(-MAX); L.forEach((l, i) => { this.a.setXYZW(i, l[0], l[1], l[2], l[3]); this.b.setXYZW(i, l[4], l[5], l[6], l[7]); });
    this.g.instanceCount = L.length; this.mesh.visible = L.length > 0; this.a.needsUpdate = this.b.needsUpdate = true; this.lista.length = 0;
  }
}

export class Explosoes {
  constructor(cena, F, part, clarao) { this.fogo = new Fogo(cena); this.F = F; this.part = part; this.clarao = clarao; this.M = new THREE.Matrix4(); this.Q = new THREE.Quaternion(); this.E = new THREE.Euler(); this.P = new THREE.Vector3(); this.UM = new THREE.Vector3(1, 1, 1); this.C = new THREE.Color(1, 1, 1); this.limpar(); }
  limpar() { this.bolas = []; this.pecas = []; this.manchas = []; this.luzes = [{ k: 0, alvo: 0 }, { k: 0, alvo: 0 }]; this.onda = null; }

  /** f: força (tambor 1, caminhão-tanque 2,1). */
  estourar(s, x, f, leve, calmo) {
    const vida = 1.5 + f * 0.55; this.bolas.push({ s, x, f, t: 0, vida, sem: Math.random() * 40 }); if (f > 1.5) for (const l of [-1, 1]) this.bolas.push({ s: s + l * 2.4, x: x + rnd(0.8), f: f * 0.62, t: -0.12 - Math.random() * 0.1, vida: vida * 0.9, sem: Math.random() * 40 });
    // a luz: explosões em corrente reaproveitam a mesma, para o clarão ser um só
    let L = this.luzes.find((l) => l.k + l.alvo > 0.03 && Math.abs(l.s - s) < 14); if (!L) L = this.luzes.reduce((a, b) => (a.k + a.alvo <= b.k + b.alvo ? a : b)); const junta = L.k > 0.25 ? 0.5 : 1; L.s = L.k > 0.25 ? (L.s + s) / 2 : s; L.x = L.k > 0.25 ? (L.x + x) / 2 : x; L.f = Math.max(L.k > 0.03 ? L.f : 0, f); L.alvo = calmo ? 0.45 : Math.min(1, L.k * junta + 1); L.t = 0;
    const m = this.manchas.find((q) => Math.abs(q.s - s) < 2.6 && Math.abs(q.x - x) < 2.6); if (m) { m.r = Math.min(5.5, m.r + 0.35); m.calor = 1; } else { this.manchas.unshift({ s, x, r: 2.0 + f * 1.2, calor: 1 }); this.manchas.length = Math.min(this.manchas.length, NMANCHA); }
    const p = this.part, n = leve ? 0.5 : 1;
    for (let i = 0; i < (26 + 16 * f) * n; i++) { const a = Math.random() * 6.28, v = 5 + Math.random() * 11 * Math.sqrt(f); p.soltar('faisca', x + rnd(0.4), 0.6 + Math.random() * 0.6, s + rnd(0.4), Math.cos(a) * v, 4 + Math.random() * 9, Math.sin(a) * v, 0.035 + Math.random() * 0.045, 0.5 + Math.random() * 0.9, [11, 4.8, 1.2], 1); }
    for (let i = 0; i < (9 + 7 * f) * n; i++) { const a = Math.random() * 6.28; p.soltar('fumaca', x + rnd(1), 0.4 + Math.random(), s + rnd(1), Math.cos(a) * (3 + 3 * f), 0.8 + Math.random() * 1.6, Math.sin(a) * (3 + 3 * f), 0.7 + 0.4 * f, 1.6 + Math.random() * 1.1, [0.075, 0.066, 0.060], 0.62); }
    for (let i = 0; i < (6 + 8 * f) * n; i++) { const a = Math.random() * 6.28, v = 4 + Math.random() * 8; this.pecas.push({ s, x, y: 0.7 + Math.random() * f, vs: Math.sin(a) * v, vx: Math.cos(a) * v, vy: 6 + Math.random() * 7, g: [Math.random() * 6, Math.random() * 6, Math.random() * 6], w: [rnd(9), rnd(9), rnd(9)], t: 0, k: 0.5 + Math.random() * 0.9 }); } if (this.pecas.length > 60) this.pecas.splice(0, this.pecas.length - 60);
    if (!calmo && !leve) this.onda = { s, x, f, t: 0 };
  }

  andar(dt, sAtual) {
    for (const b of this.bolas) b.t += dt; this.bolas = this.bolas.filter((b) => b.t < b.vida);
    for (const l of this.luzes) { if (l.alvo) { l.k += (l.alvo - l.k) * (1 - Math.exp(-26 * dt)); l.t += dt; if (l.t > 0.10) l.alvo = 0; } else l.k *= Math.exp(-2.9 * dt); if (l.k < 0.004) l.k = 0; }
    for (const m of this.manchas) m.calor *= Math.exp(-0.22 * dt); this.manchas = this.manchas.filter((m) => m.s > sAtual - 60);
    for (const p of this.pecas) { p.t += dt; p.vy -= 15 * dt; p.y += p.vy * dt; p.s += p.vs * dt; p.x += p.vx * dt; { const m = meia(p.s) + 0.85; if (Math.abs(p.x) > m) { p.x = Math.sign(p.x) * m; p.vx *= -0.4; } } if (p.y < 0.07) { p.y = 0.07; p.vy = Math.abs(p.vy) > 1.5 ? -p.vy * 0.32 : 0; p.vx *= 0.7; p.vs *= 0.7; for (let i = 0; i < 3; i++) p.w[i] *= 0.6; } for (let i = 0; i < 3; i++) p.g[i] += p.w[i] * dt; } this.pecas = this.pecas.filter((p) => p.t < 9 && p.s > sAtual - 40);
    if (this.onda && (this.onda.t += dt) > 0.55) this.onda = null;
  }

  /** Põe tudo na cena deste quadro. luz(i, x, y, z, raio, r, g, b) acende uma luz pontual; incendios: caminhões queimando. */
  montar(base, cam, luz, incendios, tempo) {
    const F = this.fogo; for (const b of this.bolas) if (b.t > 0) { const a = b.t / b.vida, R = (1.5 + 2.5 * Math.sqrt(b.f) * 1.25) * (1 - 0.86 * Math.exp(-b.t * 8.5)) * (1 + 0.30 * a), h = altura(b.s); F.por(b.x, h + 0.75 + 0.35 * R + b.t * 1.7, -(b.s - base), R, a, b.sem, 0, h); if (b.t < 0.22) { const k = Math.sin((b.t / 0.22) * Math.PI) * b.f; this.clarao.por(b.x, h + 1.1, -(b.s - base), 3.6, 2.0 * k, 0.9 * k, 0.28 * k); } }
    for (const c of incendios) { const h = altura(c.s), z = -(c.s - base); F.por(c.x, h + 2.9, z - 0.2, 4.6, c.k, c.sem, 1, h); F.por(c.x - c.lado * 1.1, h + 1.7, z + 2.6, 2.7, c.k, c.sem + 9, 1, h); }
    F.pronto(cam); let n = 0; const vai = (l, s, x, y, k, r) => luz(6 + n++, x, altura(s) + y, -(s - base), r, k, k * 0.46, k * 0.13);
    const L = [...this.luzes.filter((l) => l.k > 0).map((l) => [l, l.s, l.x, 2.6 + l.f * 0.8, 330 * Math.sqrt(l.f) * l.k, 40 + 10 * l.f]), ...incendios.map((c) => [c, c.s, c.x * 0.8, 3.2, 85 * c.k * (1 + 0.10 * Math.sin(tempo * 5.3 + c.sem) + 0.07 * Math.sin(tempo * 8.9)), 34])].sort((a, b) => b[4] - a[4]); for (const l of L.slice(0, 2)) vai(...l); while (n < 2) luz(6 + n++, 0, 0, 0, 0, 0, 0, 0);
    for (const p of this.pecas) { this.F.estilhaco.por(this.M.compose(this.P.set(p.x, altura(p.s) + p.y, -(p.s - base)), this.Q.setFromEuler(this.E.set(...p.g)), this.UM.setScalar(p.k)), this.C.setScalar(1), 2.6 * Math.exp(-p.t * 0.9)); }
    const mm = U.uMancha.value; for (let i = 0; i < NMANCHA; i++) { const m = this.manchas[i]; if (m) mm[i].set(m.x, -(m.s - base), m.r, m.calor); else mm[i].z = 0; }
  }
}
