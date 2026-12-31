// Os carros vêm de modelos 3D de verdade: modelos/carro.glb (o seu), policia.glb, seda.glb e suv.glb, lidos com o GLTFLoader do three.js.
// Aqui o jogo percorre as peças (traverse), dá a cada uma o material certo pelo nome e separa as 4 rodas, para elas girarem e esterçarem.
// Depois tudo vira peças instanciadas: os 16 carros da corrida saem do mesmo arquivo, com poucas chamadas de desenho.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Malha, MODELOS, BRILHO } from './carros.js';

// O que cada nome quer dizer (em português ou em inglês, para dar para trocar o arquivo por outro carro).
const ACENDE = [[/giroflex.*(verm|red)/i, BRILHO.vermelha], [/giroflex.*(azul|blue)/i, BRILHO.azul], [/freio.*disco|disco|brake.?dis[ck]|rotor/i, BRILHO.disco], [/fogo/i, BRILHO.fogo], [/luz_de_re|reverse/i, BRILHO.re], [/lanterna|tail|brake.?light|stop/i, BRILHO.lanterna], [/farol|farois|head.?light|drl/i, BRILHO.farol], [/aceso|screen|display/i, BRILHO.desenho]];
const VIDRO = /vidro|lente|glass|lens|window|windshield|windscreen/i, LATARIA = /lataria|carroceria|pintado|paint|body|carpaint/i, RODA = /^(?!.*(caixa|arch|well|liner|housing)).*(roda|wheel|tyre|tire|\brim)/i, PINCA = /pinca|caliper/i;

/** Os materiais pedidos: tinta metálica com verniz e vidro escuro que reflete. */
export const PINTURA = () => new THREE.MeshPhysicalMaterial({ metalness: 0.7, roughness: 0.2, clearcoat: 1.0, clearcoatRoughness: 0.05 });
export const VIDRO_ESCURO = () => new THREE.MeshPhysicalMaterial({ color: 0x06080b, metalness: 0, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.93, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); // o reflexo entra inteiro; só o fundo escurece

const V = new THREE.Vector3(), M = new THREE.Matrix4(), N3 = new THREE.Matrix3();
function juntar(malha, o, mundo) { // copia uma peça do modelo para a malha instanciada, já com cor, metal, aspereza e luz por ponto
  const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv, mt = o.material, c = mt.color || new THREE.Color(1, 1, 1), nome = `${mt.name} ${o.userData.original || ''}`, tinta = LATARIA.test(mt.name) ? 1 : mt.userData.tinta || 0, desenho = mt.userData.pintura === 'projetada';
  const luz = (ACENDE.find(([r]) => r.test(nome)) || [0, 0])[1], b = malha.p.length / 3, vira = mundo.determinant() < 0; N3.getNormalMatrix(mundo);
  for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i).applyMatrix4(mundo); malha.p.push(V.x, V.y, V.z); V.fromBufferAttribute(N, i).applyMatrix3(N3).normalize(); malha.n.push(V.x, V.y, V.z); malha.uv.push(T ? T.getX(i) : 0, T ? T.getY(i) : 0); if (tinta > 0) malha.c.push(1, 1, 1); else malha.c.push(c.r, c.g, c.b); malha.m.push(desenho ? -1 : tinta, mt.metalness ?? 0, mt.roughness ?? 0.6, luz); }
  const I = g.index ? g.index.array : Array.from({ length: P.count }, (_, i) => i); for (let i = 0; i < I.length; i += 3) malha.i.push(b + I[i], b + I[i + (vira ? 2 : 1)], b + I[i + (vira ? 1 : 2)]);
}

/** Lê um modelo e devolve as malhas prontas: { perto, longe, vidros, roda, pinca }. As medidas das rodas vão para MODELOS[nome]. */
export async function carregarCarro(url, nome = 'esporte') {
  const ler = new GLTFLoader(); let gltf;
  try { gltf = await ler.loadAsync(url); } catch (e) { // há hospedagem que não entrega .glb: aí o mesmo arquivo vai escrito em texto (base64), ao lado
    const r = await fetch(url.replace(/\.glb$/, '.txt')); if (!r.ok) throw e; const t = atob((await r.text()).trim()), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); gltf = await ler.parseAsync(b.buffer, '');
  }
  const cena = gltf.scene; cena.updateMatrixWorld(true); const pintura = PINTURA(), vidro = VIDRO_ESCURO(), rodas = [], pincas = [], pecas = [];
  const daRoda = (o, r) => { let q = o, a = null; while (q) { if (r.test(q.name)) a = q; q = q.parent; } return a; }; // o grupo de fora, com todas as partes da roda
  cena.traverse((o) => {
    if (!o.isMesh) return; const nome = `${o.material.name} ${o.name}`, de = o.material;
    if (LATARIA.test(de.name)) { o.material = pintura.clone(); o.material.name = de.name; Object.assign(o.material.userData, de.userData); } else if (VIDRO.test(nome)) { o.material = vidro.clone(); o.material.name = de.name; Object.assign(o.material.userData, de.userData); }
    else if (/lanterna|tail/i.test(nome)) { o.material = de.clone(); o.material.emissive = new THREE.Color(1, 0.02, 0.015); } // a força da luz vem do freio de cada carro, no shader (BRILHO.lanterna)
    const r = daRoda(o, RODA), p = daRoda(o, PINCA); if (p) pincas.push([p, o]); else if (r) rodas.push([r, o]); else pecas.push(o);
  });
  // as 4 rodas pelo nome do objeto; a posição diz qual é cada uma
  const grupos = [...new Set(rodas.map(([r]) => r))].map((r) => { const cx = new THREE.Box3(); rodas.filter(([q]) => q === r).forEach(([, o]) => cx.expandByObject(o)); return { r, c: cx.getCenter(new THREE.Vector3()), t: cx.getSize(new THREE.Vector3()) }; }).filter((g) => g.t.y > 0);
  if (grupos.length < 4) throw new Error('o modelo precisa de 4 rodas com nome (roda_… ou wheel…)'); const zs = grupos.map((g) => g.c.z), meio = (Math.min(...zs) + Math.max(...zs)) / 2, frente = grupos.filter((g) => /frente|front|_f|fl|fr/i.test(g.r.name)), viradoPraTras = frente.length ? frente[0].c.z > meio : false;
  // encaixe: entre-eixos igual ao do jogo, rodas no chão e a frente para -z (a física e as sombras contam com isso)
  const md = MODELOS[nome], e = (md.eixos[1] - md.eixos[0]) / (Math.max(...zs) - Math.min(...zs)), chao = Math.min(...grupos.map((g) => g.c.y - g.t.y / 2)), cx = grupos.reduce((a, g) => a + g.c.x, 0) / grupos.length, gira = viradoPraTras ? -1 : 1;
  const fixo = new THREE.Matrix4().makeTranslation(0, 0, (md.eixos[0] + md.eixos[1]) / 2).multiply(new THREE.Matrix4().makeScale(e * gira, e, e * gira)).multiply(new THREE.Matrix4().makeTranslation(-cx, -chao, -meio)), quase = Math.abs(e - 1) < 1e-3 && Math.abs(chao) < 0.02 && gira > 0; if (quase) fixo.identity();
  const S = { perto: new Malha(), longe: new Malha(), vidros: new Malha(), roda: new Malha(), pinca: new Malha() };
  for (const o of pecas) { const longe = o.userData.longe || o.parent?.userData.longe; juntar(longe ? S.longe : VIDRO.test(`${o.material.name} ${o.name}`) ? S.vidros : S.perto, o, M.multiplyMatrices(fixo, o.matrixWorld)); }
  grupos.forEach((g) => { g.c.applyMatrix4(fixo); g.t.multiplyScalar(e); }); const doEixo = (z) => grupos.filter((g) => Math.abs(g.c.z - z) < 0.6); [0, 1].forEach((k) => { const L = doEixo(md.eixos[k]), m = (f) => L.reduce((a, g) => a + f(g), 0) / L.length; if (!L.length) return; md.bitola[k] = m((g) => Math.abs(g.c.x)); md.roda[k] = m((g) => g.t.y / 2); md.larguraRoda[k] = m((g) => g.t.x) / 1.03; md.eixos[k] = m((g) => g.c.z); });
  // uma roda só serve para as quatro: a da frente, do lado direito, guardada com raio 1 e largura 1
  const dir = grupos.filter((g) => g.c.x > 0).sort((a, b) => a.c.z - b.c.z)[0], k = 0, base = new THREE.Matrix4().makeScale(1 / md.larguraRoda[k], 1 / md.roda[k], 1 / md.roda[k]).multiply(new THREE.Matrix4().makeTranslation(-dir.c.x, -dir.c.y, -dir.c.z)).multiply(fixo);
  rodas.filter(([r]) => r === dir.r).forEach(([, o]) => juntar(S.roda, o, M.multiplyMatrices(base, o.matrixWorld))); const pc = pincas.map(([p, o]) => [p, o, new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).applyMatrix4(fixo)]).filter(([, , c]) => c.x > 0 && Math.abs(c.z - dir.c.z) < 0.6); pc.forEach(([, o]) => juntar(S.pinca, o, M.multiplyMatrices(base, o.matrixWorld)));
  return S;
}

/** Os quatro modelos do jogo. Se um não abrir, o jogo avisa no console e monta aquele carro mais simples. */
export async function carregarModelos() {
  const L = await Promise.all([['esporte', 'carro'], ['policia', 'policia'], ['seda', 'seda'], ['suv', 'suv']].map(async ([nome, arquivo]) => [nome, await carregarCarro(`./modelos/${arquivo}.glb`, nome).catch((e) => { console.warn(`O modelo ${arquivo} não abriu; uso o carro simples.`, e); return null; })]));
  return Object.fromEntries(L);
}
