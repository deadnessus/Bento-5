// Mapa de sombras: a cena vista de cada luz (postes perto, farol do jogador, farol da viatura, holofote do helicóptero e o sol),
// guardando só a distância até a primeira coisa no caminho. Depois, cada ponto da rua pergunta ao mapa se a luz chega nele.
// Todas as luzes dividem um quadro só, em casas. Os carros entram com formas simples (geometriaSombra), que são leves.
import * as THREE from 'three';
import { U, NFAROL, CURVO } from './materiais.js';
import { GLSL_PONTE, posteX, pista } from './pista.js';
import { ALARGA_POSTE } from './mundo.js';
import { POSTE, LUZ_POSTE, ENTRE_POSTES, referencia, posteNaVista, casaDoPoste } from './luzes.js';
import { geometriaSombra } from './carros.js';

const ARVORES = ['arvore', 'alta', 'moita', 'palmeira'];

const TIPOS = ['esporte', 'policia', 'seda', 'suv', 'onibus', 'caminhao', 'tanque', 'tambor', 'cone', 'cavalete', 'caixa', 'foguete', 'bomba'], NLUZ = NFAROL + 1; // a última casa é a do sol
const SOL = { larg: 26, alt: 19, longe: 150 }, V = new THREE.Vector3(), W = new THREE.Vector3();
const FEIXE = [{ perto: 0.5, longe: 110 }, { perto: 0.5, longe: 70 }, { perto: 8, longe: 62 }];
const FS = 'void main(){ gl_FragColor=vec4(1.); }';

export class Sombras {
  constructor(frotas, mundo) {
    this.F = frotas; this.mundo = mundo; this.casas = []; this.vazio = new THREE.Matrix4();
    // desenha as faces de trás: assim nenhum carro faz sombra errada em cima dele mesmo
    this.mat = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: FS, side: THREE.BackSide, colorWrite: false });
    // o cenário acompanha a largura da rua, com a mesma conta do desenho
    const fixo = (conta) => new THREE.ShaderMaterial({ uniforms: CURVO, vertexShader: `${GLSL_PONTE} void main(){ vec3 vMundo=(instanceMatrix*vec4(position,1.)).xyz; vMundo=${conta}; gl_Position=projectionMatrix*viewMatrix*vec4(vMundo,1.); }`, fragmentShader: FS, side: THREE.BackSide, colorWrite: false }); this.matFixo = fixo('alargar(vMundo)'); this.matPoste = fixo(ALARGA_POSTE);
    const planta = (tRel, uv) => new THREE.ShaderMaterial({
      uniforms: { ...CURVO, tRel: { value: tRel } }, side: THREE.DoubleSide, colorWrite: false,
      vertexShader: `${GLSL_PONTE} attribute vec4 aMat; varying vec3 v; void main(){ v=vec3(${uv},aMat.x); gl_Position=projectionMatrix*viewMatrix*vec4(alargar((instanceMatrix*vec4(position,1.)).xyz),1.); }`,
      fragmentShader: 'varying vec3 v; uniform sampler2D tRel; void main(){ if (v.z>.5 && v.z<1.5 && texture2D(tRel,v.xy).b<.40) discard; gl_FragColor=vec4(1.); }',
    }); this.matArvore = planta(mundo.T.folhasRel, 'uv*.5+vec2(0.,.5)'); this.matPalmeira = planta(mundo.T.palmeiraRel, 'uv');
    this.geo = Object.fromEntries(TIPOS.map((t) => [t, geometriaSombra(t)])); this.cubo = new THREE.BoxGeometry(1, 1, 1);
  }

  /** q = { postes, casa (pontos de cada casa), amostras } */
  usar(q) {
    if (this.q === q) return; this.q = q; for (const c of this.casas) for (const m of c.malhas) m.dispose(); this.casas = []; this.rt?.depthTexture.dispose(); this.rt?.dispose();
    const n = q.postes + NLUZ, col = Math.max(Math.ceil(q.sol / q.casa), Math.ceil(Math.sqrt(n - 1))), lin = Math.ceil((n - 1) / col), w = col * q.casa, h = lin * q.casa + q.sol; // o sol tem uma casa só dele, maior, embaixo das outras
    const prof = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); prof.compareFunction = THREE.LessEqualCompare; prof.minFilter = prof.magFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(w, h, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: prof, generateMipmaps: false }); this.rt.scissorTest = true;
    U.uMapa.value = prof; U.uMapaC.value.set(col, h / q.casa, q.postes, q.amostras); U.uSolR.value.set(q.sol / w, q.sol / h, (lin * q.casa) / h, 1 / q.sol); U.uMapaP.value.x = 1 / q.casa;
    for (let i = 0; i < n; i++) {
      const poste = i < q.postes, sol = i === n - 1, cena = new THREE.Scene(), malha = (g, mat, max) => { const m = new THREE.InstancedMesh(g, mat, max); m.frustumCulled = false; m.count = 0; m.visible = false; cena.add(m); return m; };
      const cam = poste ? new THREE.PerspectiveCamera(2 * Math.atan(LUZ_POSTE.tan) * 180 / Math.PI, 1, LUZ_POSTE.perto, LUZ_POSTE.longe) : sol ? new THREE.OrthographicCamera(-SOL.larg, SOL.larg, SOL.alt, -SOL.alt, 1, SOL.longe * 2) : new THREE.PerspectiveCamera(50, 1, FEIXE[i - q.postes].perto, FEIXE[i - q.postes].longe);
      const c = { cena, cam, x: sol ? 0 : (i % col) * q.casa, y: sol ? lin * q.casa : Math.floor(i / col) * q.casa, chave: null, sujo: true, tinha: false, carros: Object.fromEntries(TIPOS.map((t) => [t, malha(this.geo[t], this.mat, 16)])), peca: malha(this.cubo, this.matFixo, poste ? 400 : 1000), poste: malha(this.mundo.L.poste.mesh.geometry, this.matPoste, 16), ...Object.fromEntries(ARVORES.map((t) => [t, malha(this.mundo.L[t].mesh.geometry, t === 'palmeira' ? this.matPalmeira : this.matArvore, sol ? 40 : 8)])), pneus: malha(this.mundo.L.pneus.mesh.geometry, this.matFixo, sol ? 260 : 60) };
      c.malhas = [...Object.values(c.carros), c.peca, c.poste, ...ARVORES.map((t) => c[t]), c.pneus]; this.casas.push(c);
    }
  }

  // Só as peças perto da pista fazem sombra (mureta, cerca, placas, pórticos, box) e as árvores mais próximas dela.
  indexar() {
    const L = this.mundo.L; this.fixas = [];
    for (const lista of ['peca', 'longa', 'rail']) { const a = L[lista].mesh.instanceMatrix.array, mt = L[lista].at.iMat.array; for (let i = 0; i < L[lista].n; i++) { const k = i * 16, h = a[k + 5], y = a[k + 13]; if (mt[i * 3 + 2] > 0 || Math.abs(a[k + 12]) > 24) continue; const chao = this.mundo.alturaEm(a[k + 14]); if (y - h / 2 > chao + 7.5 || y + h / 2 < chao + 0.1) continue; this.fixas.push(['peca', k, a[k + 14], (Math.abs(a[k + 10]) + Math.abs(a[k + 2])) / 2, a]); } }
    for (const t of ['poste', ...ARVORES, 'pneus']) { const b = L[t].mesh.instanceMatrix.array; for (let i = 0; i < L[t].n; i++) if (Math.abs(b[i * 16 + 12]) < 34) this.fixas.push([t, i * 16, b[i * 16 + 14], ARVORES.includes(t) ? 3 : 0.3, b]); }
    this.base = this.mundo.base; for (const c of this.casas) c.chave = null;
  }
  fixar(c, chave, z0, z1) { // coloca na casa o que não se mexe, entre z0 e z1
    if (c.chave === chave) return; c.chave = chave; c.sujo = true; const n = { peca: 0, poste: 0, arvore: 0, alta: 0, moita: 0, palmeira: 0, pneus: 0 };
    for (const [t, k, z, d, de] of this.fixas) { if (z + d < z0 || z - d > z1) continue; const m = c[t]; if (n[t] >= m.instanceMatrix.count) continue; const o = n[t]++ * 16, para = m.instanceMatrix.array; for (let e = 0; e < 16; e++) para[o + e] = de[k + e]; }
    for (const t in n) { const m = c[t]; m.count = n[t]; m.visible = n[t] > 0; m.instanceMatrix.needsUpdate = true; }
  }
  carros(c, z0, z1) {
    let total = 0;
    for (const t of TIPOS) {
      const f = this.F[t], de = f.mesh.instanceMatrix.array, m = c.carros[t], para = m.instanceMatrix.array, meio = t === 'onibus' ? 6 : t === 'caminhao' || t === 'tanque' ? 4.6 : 2.4; let n = 0;
      for (let i = 0; i < f.n && n < 16; i++) { const k = i * 16, z = de[k + 14]; if (z + meio < z0 || z - meio > z1 || de[k + 13] < -5) continue; const o = n++ * 16; for (let e = 0; e < 16; e++) para[o + e] = de[k + e]; }
      m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true; total += n;
    }
    return total;
  }

  desenhar(r, cam) {
    if (this.base !== this.mundo.base) this.indexar(); this.sol(r, cam); const { postes, casa } = this.q, e = cam.matrixWorld.elements, sg = e[10] > 0 ? 1 : -1, ref = referencia(e[14], sg); // olhando para -z ou para +z
    U.uMapaP.value.y = ref; U.uMapaP.value.z = sg;
    for (let i = 0; i < postes; i++) {
      const m = posteNaVista(ref, sg, i), c = this.casas[casaDoPoste(m, postes)], z = m * ENTRE_POSTES;
      this.fixar(c, m, z - 17.5, z + 17.5); const tem = this.carros(c, z - 17, z + 17) > 0;
      if (!c.sujo && !tem && !c.tinha) continue; // nada mudou: aproveita o mapa do quadro anterior
      c.cam.position.set((m % 2 ? -1 : 1) * posteX(this.mundo.base * 144 - z), POSTE.y + this.mundo.alturaEm(z), z); c.cam.up.set(0, 0, -1); c.cam.lookAt(c.cam.position.x, -99, z); c.tinha = tem; this.casa(r, c, casa);
    }
    for (let i = 0; i < NFAROL; i++) {
      const p = U.uFarol.value[i], d = U.uFarolD.value[i], c = this.casas[postes + i], N = U.uFarolN.value[i]; if (p.w <= 0) { N.set(0, 0); continue; } const f = FEIXE[i], alto = i === 2;
      if (alto) { const z = p.z - (d.z / d.y) * (p.y - this.mundo.alturaEm(p.z)); this.fixar(c, Math.floor(z / 8), Math.floor(z / 8) * 8 - 12, Math.floor(z / 8) * 8 + 20); this.carros(c, z - 14, z + 14); } else { const k = Math.floor(p.z / 8); this.fixar(c, k, k * 8 - f.longe, k * 8 + 8); this.carros(c, p.z - f.longe, p.z - f.perto); }
      c.cam.fov = Math.acos(d.w) * 2.08 * 180 / Math.PI; c.cam.updateProjectionMatrix(); c.cam.position.set(p.x, p.y, p.z); c.cam.up.set(0, alto ? 0 : 1, alto ? -1 : 0); c.cam.lookAt(p.x + d.x, p.y + d.y, p.z + d.z); this.casa(r, c, casa);
      U.uFarolM.value[i].multiplyMatrices(c.cam.projectionMatrix, c.cam.matrixWorldInverse); N.set(f.perto, f.longe);
    }
  }
  // O sol: raios paralelos. A câmera dele acompanha a rua em passos do tamanho de um ponto do mapa, para a sombra não tremer.
  sol(r, cam) {
    U.uSolN.value = 0; if (U.uSol.value < 0.02) return; const { postes, sol: casa } = this.q, c = this.casas[postes + NFAROL], d = U.uSolD.value, e = cam.matrixWorld.elements, sg = e[10] > 0 ? 1 : -1;
    const z = e[14] - sg * 27, y = this.mundo.alturaEm(z), k = Math.floor(z / 8); this.fixar(c, k, k * 8 - 62, k * 8 + 46); this.carros(c, z - 60, z + 44);
    c.cam.up.set(0, 0, -1); c.cam.position.set(0, 0, 0); c.cam.lookAt(-d.x, -d.y, -d.z); c.cam.updateMatrixWorld(); V.set(c.cam.matrixWorld.elements[0], c.cam.matrixWorld.elements[1], c.cam.matrixWorld.elements[2]); W.set(c.cam.matrixWorld.elements[4], c.cam.matrixWorld.elements[5], c.cam.matrixWorld.elements[6]);
    const px = (2 * SOL.larg) / casa, py = (2 * SOL.alt) / casa, xc = pista().corrida ? e[12] * 0.7 : 0, a = xc * V.x + y * V.y + z * V.z, b = xc * W.x + y * W.y + z * W.z, da = Math.round(a / px) * px - a, db = Math.round(b / py) * py - b;
    c.cam.position.set(xc, y, z).addScaledVector(d, SOL.longe).addScaledVector(V, da).addScaledVector(W, db); this.casa(r, c, casa); U.uSolM.value.multiplyMatrices(c.cam.projectionMatrix, c.cam.matrixWorldInverse); U.uSolN.value = 1;
  }
  casa(r, c, t) { this.rt.viewport.set(c.x, c.y, t, t); this.rt.scissor.set(c.x, c.y, t, t); r.setRenderTarget(this.rt); r.clear(); r.render(c.cena, c.cam); c.sujo = false; }
}
