// Regras da fuga. Arquivo puro: não usa tela, som nem three.js, para poder ser testado com "npm test".
import { PISTA, CARRO, NITRO, MOTOR, POLICIA, TRAFEGO, BLOQUEIO, GALAO, TIPOS, SALTO, DESAFIO, BURACO, EXPLOSAO, TRILHO, BARREIRA, BOX, TANQUE, PROVA, CHICANE } from './config.js';
import { naPonte, centroDaPonte, acostamento, barreira, centroDoBox, noBox, meia, beiraDaIlha, atalho, emBase, largo } from './pista.js';
import { criarDinamica, criarMotor, andarDinamica, trocarMarcha, noVacuo, criarTrilho, tiraDe } from './dinamica.js';
import { voar, noAr, dirigirTransito, andarPolicia, despistar, velocidadeDaPolicia } from './ia.js';
import { chuvaEm, molhar } from './clima.js';
import { sorteador } from './sorte.js';

export { sorteador };

const limitar = (v, a, b) => (v < a ? a : v > b ? b : v);
const perto = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

/** Um carro novo, com motor, pneus e tanque cheios. Serve para o jogador da fuga e para todos os pilotos da corrida. */
export const criarCarro = (s, op = {}, v = 34) => ({
  s, s0: s, x: 1.75, v, vx: 0, giro: 0, giroV: 0, freando: false, acelerando: false,
  nitro: 0.6, usandoNitro: false, protegido: 0, raspando: 0, descanso: 0,
  forca: 1, motor: Object.assign(criarMotor(v), { manual: !!op.manual }), ...criarDinamica(op), fora: 'asfalto', // forca: quanto o motor ainda tem (1 = 100%)
  danos: { frente: 0, tras: 0, esq: 0, dir: 0 }, raspa: 0, tanque: 1, box: { em: 0, veio: 0, dentro: false, esconde: 0, feito: null, paradas: 0 },
  vTopo: v, batidas: 0, finos: 0, ar: 0, vy: 0, voo: 0, saltos: 0, pontesAvisadas: null, avisos: {}, // ar: altura do carro acima da rua; vy: velocidade para cima
});

/** op: { s: onde começa, manual, tracao, abs, ctrl, tempo: 'ciclo' | 'seco' | 'chuva' } */
export function criarJogo(semente = 1, op = {}) {
  const sorte = sorteador(semente), s = op.s || 0;
  const j = {
    ...criarCarro(s, op), sorte, t: 0, fim: false, motivo: null, nivel: 1, trilho: criarTrilho(),
    tempo: op.tempo || 'ciclo', chuva: 0, molhado: op.tempo === 'chuva' ? 1 : 0, amassos: [],
    amarela: null, pena: 0, penas: 0, chicanes: [], proxChicane: s + 900, despistadas: 0, dribles: 0, km: 0,
    policias: [], transito: [], bloqueios: [], galoes: [], eventos: [],
    vPolicia: POLICIA.v0, perigo: 0, maisPerto: Infinity, proxBote: 3,
    proxBloqueio: 0, proxGalao: s + 300, esperaViatura: 0, contaId: 0, helicoptero: false,
    buracos: [], tambores: [], tanques: [], cones: [], proxDesafio: 0, proxTanque: 0,
  };
  for (let i = 0; i < 4; i++) porTransito(j, 110 + i * 45);
  porViatura(j, -70);
  return j;
}

export const nivelDe = (metros) => POLICIA.niveis.findIndex((n) => metros < n.ate) + 1;
const regra = (j) => POLICIA.niveis[j.nivel - 1];
export const metros = (j) => j.s - j.s0;
/** Acima desta velocidade (m/s), bater num carro tira 10% do motor. */
export const limiteDaBatida = (j) => Math.min(MOTOR.acima, MOTOR.parte * CARRO.vMax * j.forca);

function porTransito(j, frente) {
  const s = j.s + frente;
  // Nunca fecha a rua toda: no máximo 2 faixas ocupadas no mesmo pedaço.
  const vizinhos = j.transito.filter((c) => Math.abs(c.s - s) < 30);
  if (new Set(vizinhos.map((c) => c.faixa)).size >= 2) return false;
  const livres = [0, 1, 2, 3].filter((f) => !j.transito.some((c) => c.faixa === f && Math.abs(c.s - s) < 24));
  if (!livres.length) return false;
  const faixa = livres[Math.floor(j.sorte() * livres.length)];
  const r = j.sorte();
  const tipo = r < 0.52 ? 'seda' : r < 0.78 ? 'suv' : r < 0.89 ? 'onibus' : 'caminhao';
  const grande = tipo === 'onibus' || tipo === 'caminhao';
  const alvo = grande ? TRAFEGO.vDevagar : TRAFEGO.vDevagar + (TRAFEGO.vRapido - TRAFEGO.vDevagar) * j.sorte();
  j.transito.push({
    id: ++j.contaId, tipo, cor: Math.floor(j.sorte() * 97), faixa, s, x: PISTA.faixas[faixa], v: alvo, alvo,
    vx: 0, giro: 0, giroV: 0, ar: 0, vy: 0, batido: 0, freando: false, passou: false, ...TIPOS[tipo],
  });
  return true;
}

function porViatura(j, atras) {
  const faixa = Math.floor(j.sorte() * 4);
  j.policias.push({
    id: ++j.contaId, s: j.s + atras, x: PISTA.faixas[faixa], v: Math.max(Math.min(j.v, 60), 24), vx: 0, giro: 0, giroV: 0, ar: 0, vy: 0,
    modo: 'atras', tempo: 0, lado: j.sorte() < 0.5 ? -1 : 1, pensa: 0, plano: null, vacuo: false, fora: false, freando: false, fase: j.sorte() * 6, ...TIPOS.policia,
  });
}

/** Anda o jogo dt segundos. ent = { dir: -1..1, acel, freio, nitro, sobe, desce } (sobe e desce: troca de marcha) */
export function passo(j, dt, ent) {
  if (j.fim) return j;
  j.t += dt;
  const nivel = nivelDe(metros(j)), km = Math.floor(metros(j) / 1000);
  if (nivel > j.nivel) { j.nivel = nivel; j.eventos.push({ tipo: 'nivel', nivel }); }
  if (km > j.km) { j.km = km; j.eventos.push({ tipo: 'km', km, v: velocidadeDaPolicia(metros(j)) }); }
  const r = regra(j);
  if (r.helicoptero && !j.helicoptero) { j.helicoptero = true; j.eventos.push({ tipo: 'helicoptero' }); }
  { const c = chuvaEm(j.t, j.tempo); if (c > 0.05 && j.chuva <= 0.05 && j.t > 1) j.eventos.push({ tipo: 'chuva' }); j.chuva = c; j.molhado = molhar(j.molhado, c, dt); }

  andarCarro(j, dt, ent);
  andarTransito(j, dt);
  box(j, dt); prova(j, dt); emborrachar(j, dt);
  j.policias = j.policias.filter((p) => !(p.fora && p.s < j.s - 90) && p.s > j.s - 420);
  if (j.policias.filter((p) => !p.fora).length < r.viaturas) {
    j.esperaViatura -= dt; if (j.esperaViatura <= 0) { porViatura(j, -80 - j.sorte() * 30); j.esperaViatura = 2.6; }
  }
  andarPolicia(j, dt, r, [...j.transito, ...bloqueados(j), ...j.tanques, ...perigos(j)]);
  desafios(j, dt);
  bloqueios(j, r, dt);
  galoes(j);
  if (!j.fim) toque(j);
  return j;
}

function pegar(j, motivo, extra = {}) { if (j.fim) return; j.fim = true; j.motivo = motivo; j.perigo = 1; j.eventos.push({ tipo: 'pego', motivo, ...extra }); }

/** A polícia encostou, acabou. Também mede quão perto ela está, para o painel. */
function toque(j) {
  let d = Infinity;
  for (const p of j.policias) {
    if (p.fora) continue; const ds = Math.abs(p.s - j.s), dx = Math.abs(p.x - j.x); d = Math.min(d, Math.max(0, Math.hypot(Math.max(0, ds - p.c - CARRO.meioComp), Math.max(0, dx - p.l - CARRO.meiaLarg))));
    if (ds < p.c + CARRO.meioComp - POLICIA.folga && dx < p.l + CARRO.meiaLarg - POLICIA.folga && Math.abs(p.ar - j.ar) < 1.1) pegar(j, j.forca <= 0 ? 'motor' : 'policia', { id: p.id });
  }
  j.maisPerto = d; if (!j.fim) j.perigo = limitar(1 - (d - 3) / 75, 0, 1);
}

/** Bateu num carro: acima de 165 km/h, o motor perde 10%. Cada carro só conta uma vez. */
export function perderMotor(j, v) {
  if (v <= limiteDaBatida(j) || j.forca <= 0) return false;
  j.forca = Math.max(0, Math.round((j.forca - MOTOR.perde) * 100) / 100); j.eventos.push(j.forca > 0 ? { tipo: 'motor', forca: j.forca } : { tipo: 'motorParou' }); return true;
}
const penalizar = (j, seg, porque) => { j.pena += seg; j.penas++; j.eventos.push({ tipo: 'pena', seg, porque }); };
/** O tempo que vale: o da fuga menos as penalidades. */
export const tempoFinal = (j) => Math.max(0, j.t - j.pena);
export const amassar = (j, onde, k) => { j.danos[onde] = Math.min(1, j.danos[onde] + k); };

/** Um carro com motorista: nitro, marchas, pneus, gasolina, barreira e salto. Vale para você e para os pilotos da corrida. */
export function andarCarro(j, dt, ent) {
  j.protegido = Math.max(0, j.protegido - dt); j.raspando = Math.max(0, j.raspando - dt); j.descanso = Math.max(0, j.descanso - dt);
  if (!ent.nitro || j.nitro > 0.35) j.semNitro = false; else if (j.nitro <= 0) j.semNitro = true; // acabou: só volta depois de soltar o botão ou encher um pouco
  const quer = ent.nitro && j.forca > 0 && !j.semNitro && j.nitro > (j.usandoNitro ? 0 : NITRO.minimo);
  if (quer && !j.usandoNitro) j.eventos.push({ tipo: 'nitro' });
  j.usandoNitro = !!quer;
  if (quer) j.nitro = Math.max(0, j.nitro - NITRO.gasta * dt); else j.nitro = Math.min(1, j.nitro + NITRO.ganhaTempo * dt);
  j.freando = !!ent.freio; j.acelerando = (!!ent.acel || quer) && !ent.freio && j.forca > 0;
  if (ent.sobe || ent.desce) { const d = ent.sobe ? 1 : -1; if (trocarMarcha(j.motor, d, j.v)) j.eventos.push({ tipo: 'marcha', d }); else j.eventos.push({ tipo: 'marchaNao' }); }
  const marcha = j.motor.marcha, fora = acostamento(j.s);

  if (noAr(j)) { // no ar, a roda não empurra, não freia e quase não vira
    j.v = Math.max(0, j.v + (quer ? 4 : -2) * dt); const lado = limitar(ent.dir || 0, -1, 1) * Math.min(CARRO.lado, j.v * 0.42);
    j.vx = perto(j.vx, lado, SALTO.viraNoAr, dt); j.giroV += (-j.giro * 26 - j.giroV * 5) * dt; j.giro += j.giroV * dt; j.deriva = j.patina = j.trava = j.vibra = 0; j.vacuo = false;
  } else { j.vacuo = noVacuo(j, j.transito) || noVacuo(j, j.corredores || j.policias); andarDinamica(j, dt, ent, !!quer, fora); }
  if (!j.motor.manual && j.motor.marcha !== marcha) j.eventos.push({ tipo: 'marcha', d: j.motor.marcha - marcha });
  if (j.motor.marcha < marcha && j.motor.rpm > 4200 && j.t - (j.tEstouro || 0) > 0.35) { j.tEstouro = j.t; j.eventos.push({ tipo: 'estouro' }); } // redução: sobra gasolina e o escapamento cospe fogo
  j.fora = j.rodas.find((q) => q !== 'asfalto') || 'asfalto'; if (noAr(j)) j.fora = 'asfalto';
  j.vTopo = Math.max(j.vTopo, j.v);

  if (j.v > 1 && j.forca > 0) { j.tanque = Math.max(0, j.tanque - (Math.abs(j.v) * dt * (j.acelerando ? 1 : 0.35)) / (j.metrosDoTanque || TANQUE.metros)); // gasta combustível
    if (j.tanque < TANQUE.baixo && !j.avisos.tanque) { j.avisos.tanque = 1; j.eventos.push({ tipo: 'combustivel' }); } if (!j.tanque) { j.semMotor = j.forca; j.forca = 0; j.eventos.push({ tipo: 'motorParou', tanque: true }); } }

  j.x += j.vx * dt; encostarNaBarreira(j, dt);
  const s0 = j.s; j.s += j.v * dt * atalho(j.x, j.s);
  const pouso = voar(j, dt, s0);
  if (noAr(j)) j.voo += dt;
  else if (j.voo && !j.ar) { // só conta quando as rodas encostam mesmo
    if (pouso > SALTO.forte) j.v *= 0.93;
    if (pouso > 1.5) { j.eventos.push({ tipo: 'pouso', forca: pouso }); j.susp.pv -= pouso * 5; }
    if (j.voo > SALTO.bonus) { j.saltos++; j.nitro = Math.min(1, j.nitro + SALTO.nitro); j.eventos.push({ tipo: 'salto', tempo: j.voo }); }
    j.voo = 0;
  }
  const p = centroDaPonte(j.s + 200), d = p - j.s;
  if (d > 0 && d < 250 && j.pontesAvisadas !== p) { j.pontesAvisadas = p; j.eventos.push({ tipo: 'ponte' }); }
}

// A barreira é uma mola com amortecedor: afunda, segura o carro e fica amassada. Não devolve a batida nem gruda.
function encostarNaBarreira(j, dt) {
  const lado = Math.sign(j.x) || 1, dentro = beiraDaIlha(j.s) - Math.abs(j.x), ilha = dentro > 0; // ilha: a barreira do quarteirão que separa as duas ruas
  const l = ilha ? -lado : lado, tipo = ilha ? 'rail' : barreira(j.s), limite = ilha ? beiraDaIlha(j.s) : meia(j.s), velho = j.amassos.reduce((m, a) => (a.lado === l && Math.abs(a.s - j.s) < 5 ? Math.max(m, a.fundo) : m), 0), fundo = ilha ? dentro : Math.abs(j.x) - limite;
  if (fundo <= 0) { j.raspa = Math.max(0, j.raspa - dt); return; }
  const sai = j.vx * l, forte = !j.raspa && sai > 2.5; let a = BARREIRA.mola[tipo] * fundo + BARREIRA.amortece * Math.max(0, sai); if (sai < 0) a *= 0.12; // na volta ela já gastou a força
  if (forte) { j.eventos.push({ tipo: 'mureta', forca: sai, lado: l, de: tipo }); amassar(j, l > 0 ? 'dir' : 'esq', 0.03 + sai * (tipo === 'pneus' ? 0.006 : 0.012)); j.giroV += l * Math.min(1.2, sai * 0.1); }
  j.raspa = 0.35; j.vx -= l * a * dt; if (j.vx * l < -1.2) j.vx = -l * 1.2;
  const max = BARREIRA.fundo[tipo]; if (fundo > max) { j.x = ilha ? lado * (limite - max) : l * (limite + max); if (j.vx * l > 0) j.vx = 0; }
  j.v = Math.max(Math.min(j.v, 12), j.v - (BARREIRA.arrasta + a * 0.05) * dt); j.raspando = 0.12; j.ladoRaspa = l; if (ilha) return;
  if (fundo > velho + 0.02) { const m = j.amassos.find((q) => q.lado === l && Math.abs(q.s - j.s) < 5); if (m) { m.fundo = Math.max(m.fundo, Math.min(max, fundo)); if (fundo > velho + 0.06) m.s = j.s; } else { j.amassos.push({ s: j.s, lado: l, fundo: Math.min(max, fundo) }); if (j.amassos.length > BARREIRA.max) j.amassos.shift(); } }
}

// ---------- emborrachamento, box e direção de prova ----------
export function emborrachar(j, dt) {
  const T = j.trilho; j.tTrilho = (j.tTrilho || 0) + dt; if (j.tTrilho < 0.2) return; const h = j.tTrilho; j.tTrilho = 0;
  for (let i = 0; i < T.length; i++) { const x = Math.abs((i - T.length / 2 + 0.5) * TRILHO.larg), sujo = x > 6.9 ? -1 : x > 6 ? -0.6 : -0.25; T[i] += (sujo - T[i]) * TRILHO.perde * h; if (T[i] > 0) T[i] = Math.max(0, T[i] - TRILHO.lava * j.chuva * h); }
  for (const c of j.corredores ? [...j.corredores, ...j.transito] : [j, ...j.transito, ...j.policias]) if (c.v > 4 && !(c.ar > 0.1) && Math.abs(c.s - j.s) < 130) for (const l of [-0.75, 0.75]) { const i = tiraDe(emBase(c.x + l, c.s)); T[i] = Math.min(1, T[i] + TRILHO.ganha * h * (1 - Math.max(0, T[i])) * (c === j ? 2.2 : 0.5)); }
}

/** A vaga do box. Vale para qualquer carro (na corrida, os bots também param). */
export function box(j, dt) {
  const b = j.box, m = centroDoBox(j.s + 200), d = m - j.s, dentro = noBox(j.s) && j.x > BOX.x + largo(j.s); j.distBox = d > -BOX.meio ? d : Infinity;
  if (d > 0 && d < BOX.avisa && b.avisado !== m && j.s - j.s0 > 300) { b.avisado = m; j.eventos.push({ tipo: 'box' }); }
  if (dentro && !b.dentro) { b.veio = j.v; b.rapido = j.v > BOX.limite; } if (b.dentro && !dentro) b.em = 0; b.dentro = dentro;
  // de box, a polícia perde você de vista por alguns segundos
  if (dentro && j.v < BOX.limite && b.escondeu !== m) { b.escondeu = m; b.esconde = BOX.esconde; j.eventos.push({ tipo: 'escondido' }); } b.esconde = Math.max(0, b.esconde - dt); if (b.esconde && b.feito === m && !dentro) b.esconde = Math.min(b.esconde, 1.6);
  if (!dentro || Math.abs(j.v) > 1.2 || b.feito === m) { b.em = Math.max(0, b.em - dt * 2); return; }
  if (!b.em && b.rapido) { b.rapido = false; penalizar(j, PROVA.box, 'box'); } b.em += dt; if (b.em < BOX.tempo) return;
  b.feito = m; b.em = 0; b.paradas++; j.gasto = 0; j.calor = [70, 70, 70, 70]; j.freio = 120; j.tanque = 1; j.avisos.tanque = 0; j.forca = 1; j.nitro = 1; for (const k in j.danos) j.danos[k] = 0; j.eventos.push({ tipo: 'boxPronto' });
}

/** Acidente na pista: bandeira amarela só naquele pedaço. Lá não vale ultrapassar, e a polícia também não ataca. */
export function bandeira(j, s) { if (j.amarela && s < j.amarela.fim) return; j.amarela = { ini: s - PROVA.antes, fim: s + PROVA.depois, t: PROVA.dura, multado: false }; j.eventos.push({ tipo: 'amarela' }); }
export const naAmarela = (j, s = j.s) => !!j.amarela && s > j.amarela.ini && s < j.amarela.fim;

function criarChicane(j, s) { // duas fileiras de cones: passa por um lado e depois pelo outro
  const l = j.sorte() < 0.5 ? -1 : 1, q = { s, lado: l, filas: [], avisou: false };
  for (const [i, k] of [[0, l], [1, -l]]) { const z = s + i * CHICANE.vao, f = { s: z, lado: k, limite: -k * 0.35, passou: false, cones: [] }; // a fila fecha o lado k: quem passa por ele cortou caminho
    for (let n = 0; n < 6; n++) { const c = { s: z - (5 - n) * 1.5, x: k * (0.9 + n * 1.18), y: 0, vs: 0, vx: 0, vy: 0, giro: j.sorte() * 6, tomba: 0, solto: false, fase: 0, luz: false, fica: true }; j.cones.push(c); f.cones.push(c); } q.filas.push(f); }
  j.chicanes.push(q); j.transito = j.transito.filter((c) => c.s < j.s + 215);
}

function prova(j, dt) {
  const a = j.amarela; if (a) { a.t -= dt; if (j.s > a.fim || a.t <= 0) { j.amarela = null; j.eventos.push({ tipo: 'verde' }); } }
  if (j.s > j.proxChicane && j.nivel > 1) { const s = j.s + 460; if (naPonte(s, 30) || naPonte(s + 88, 30) || naPonte(s - 78, 0) || noBox(s, 90) || noBox(s + 88, 90) || temDesafio(j, s + 44, 130) || j.bloqueios.some((q) => Math.abs(q.s - s) < 210)) j.proxChicane = j.s + 20; else { criarChicane(j, s); j.proxChicane = j.s + CHICANE.cada * (0.8 + 0.5 * j.sorte()); } }
  for (const q of j.chicanes) { if (!q.avisou && q.s - j.s < 260) { q.avisou = true; j.eventos.push({ tipo: 'chicane', lado: -q.lado }); }
    for (const f of q.filas) if (!f.passou && j.s > f.s) { f.passou = true; if (j.x * f.lado > 0.75 && j.ar < 1) { if (!q.cortou) penalizar(j, PROVA.chicane, 'chicane'); q.cortou = true; } } }
  j.chicanes = j.chicanes.filter((q) => q.s > j.s - 120);
}

function andarTransito(j, dt) {
  const quantos = TRAFEGO.base + TRAFEGO.porNivel * (j.nivel - 1);
  j.transito = j.transito.filter((c) => c.s > j.s - TRAFEGO.atras && c.s < j.s + TRAFEGO.frente + 160);
  const muro = [...j.bloqueios, ...j.tanques, ...j.chicanes].find((b) => b.s > j.s);
  if (j.transito.filter((c) => c.s > j.s).length < quantos && !(muro && muro.s < j.s + 760)) {
    porTransito(j, TRAFEGO.frente + j.sorte() * 90);
  }
  const ruins = perigos(j);
  for (const c of j.transito) {
    const alvo = dirigirTransito(j, c, dt, ruins);
    c.batido = Math.max(0, c.batido - dt); c.solto = Math.max(0, (c.solto || 0) - dt);
    c.freando = c.v > alvo + 1;
    c.v = perto(c.v, alvo, 1.6, dt);
    if (!c.batido) c.vx = perto(c.vx, limitar((PISTA.faixas[c.faixa] - c.x) * 1.4, -2.6, 2.6), 3, dt);
    else c.vx = perto(c.vx, 0, 1.8, dt);
    c.x = limitar(c.x + c.vx * dt, -PISTA.meia, PISTA.meia);
    c.giroV += (-c.giro * 26 - c.giroV * 5) * dt;
    c.giro += c.giroV * dt;
    const s0 = c.s; c.s += c.v * dt; voar(c, dt, s0);

    const ds = c.s - j.s, dx = c.x - j.x;
    const fs = c.c + CARRO.meioComp - Math.abs(ds), fx = c.l + CARRO.meiaLarg - Math.abs(dx);
    if (fs > 0 && fx > 0 && j.ar > c.ar + c.h - 0.3) continue; // passou voando por cima
    if (fs > 0 && fx > 0 && j.ar > c.ar + 0.5) { // caiu no teto: quica e segue
      j.vy = Math.max(j.vy, c.vy + 5); c.batido = 1; j.eventos.push({ tipo: 'raspao', forca: 5, lado: Math.sign(dx) || 1, ds }); continue;
    }
    if (fs > 0 && fx > 0) { if (!c.solto) baterNoTransito(j, c, ds, dx, fs, fx); }
    else if (!c.passou && ds < 0 && ds > -c.c - 3) {
      c.passou = true; if (naAmarela(j, c.s) && naAmarela(j) && !j.amarela.multado && c.v > 5) { j.amarela.multado = true; penalizar(j, PROVA.amarela, 'amarela'); }
      const folga = -fx;
      if (folga > 0 && folga < 0.75 && j.v - c.v > 14) {
        j.finos++; j.nitro = Math.min(1, j.nitro + NITRO.ganhaFino);
        j.eventos.push({ tipo: 'fino', lado: Math.sign(dx) });
      }
    }
  }
}

function baterNoTransito(j, c, ds, dx, fs, fx) {
  c.passou = true;
  const v = j.v, dv = v - c.v, l = Math.sign(dx) || 1, conta = !c.contou && perderMotor(j, v); c.contou ||= conta;
  if (fs < fx * 2.2 && Math.abs(dv) > 1) {           // de frente ou de trás
    const forca = Math.abs(dv);
    if (ds > 0) { // o carro da frente é jogado para o lado, e o seu perde velocidade
      j.v = Math.max(Math.min(v, c.v * 0.9), v * (1 - (1 - MOTOR.freiaFrente) * Math.min(1, forca / 30))); c.v = Math.max(c.v, j.v * 0.92); c.vx = l * (3.5 + forca * 0.10); c.solto = 0.45; j.s -= Math.min(fs, 0.4); amassar(j, 'frente', 0.06 + forca * 0.008);
    } else { c.v = Math.max(0, v * 0.8); c.s -= fs + 0.05; amassar(j, 'tras', 0.06); }
    c.batido = 1.6; c.giroV += l * forca * 0.05; j.giroV += -l * forca * 0.03; j.vx -= l * Math.min(3, forca * 0.06);
    if (!j.protegido) { j.batidas++; j.eventos.push({ tipo: 'batida', forca, dx: Math.sign(dx), conta }); j.protegido = 0.5; }
  } else {                                            // de lado
    j.x -= l * fx * 0.6; c.x += l * fx * 0.5; const f = Math.abs(j.vx - c.vx);
    j.vx = -l * Math.max(2.2, f * 0.35); c.vx = l * Math.max(2, f * 0.45); c.batido = Math.max(c.batido, 0.5); c.giroV += l * 0.5;
    j.v *= MOTOR.freiaLado; amassar(j, l > 0 ? 'dir' : 'esq', 0.05 + f * 0.01); j.eventos.push({ tipo: 'raspao', forca: f, lado: l, ds, conta });
  }
  if (conta) bandeira(j, j.s + 60);
  j.descanso = Math.max(j.descanso, 1.1); // dá um respiro antes do próximo bote
}

const bloqueados = (j) => j.bloqueios.flatMap((b) => (Math.abs(b.s - j.s) < 200 ? b.carros : []));

function bloqueios(j, r, dt) {
  if (r.bloqueio && !j.proxBloqueio) j.proxBloqueio = j.s + 150;
  const s = j.s + BLOQUEIO.aparece;
  if (j.proxBloqueio && j.s > j.proxBloqueio && !naPonte(s, 14) && !naPonte(s - 80, 0) && !noBox(s, 90) && !temDesafio(j, s, 130)) { // longe da ponte: ninguém pula em cima do que não viu
    const livres = j.nivel >= 4 ? 1 : 2;
    const vao = Math.floor(j.sorte() * (5 - livres)); // primeira faixa aberta
    const carros = [];
    for (let f = 0; f < 4; f++) {
      if (f >= vao && f < vao + livres) continue;
      carros.push({ s: s + (j.sorte() - 0.5) * 1.5, x: PISTA.faixas[f], v: 0, giro: (f < vao ? 1 : -1) * (1.05 + j.sorte() * 0.3), c: 1.5, l: 1.72, bateu: false, fase: j.sorte() * 6 });
    }
    j.bloqueios.push({ s, vao, livres, carros, avisou: false, centro: (PISTA.faixas[vao] + PISTA.faixas[vao + livres - 1]) / 2 });
    j.transito = j.transito.filter((c) => c.s < j.s + 215);
    j.proxBloqueio = j.s + BLOQUEIO.intervalo[0] + j.sorte() * (BLOQUEIO.intervalo[1] - BLOQUEIO.intervalo[0]);
  }
  for (const b of j.bloqueios) {
    const d = b.s - j.s;
    if (!b.avisou && d < 330) { b.avisou = true; j.eventos.push({ tipo: 'bloqueio', lado: Math.sign(b.centro - j.x) * (Math.abs(b.centro - j.x) > 1.2 ? 1 : 0) }); }
    for (const c of b.carros) {
      if (c.bateu) continue;
      if (Math.abs(c.s - j.s) < c.c + CARRO.meioComp && Math.abs(c.x - j.x) < c.l + CARRO.meiaLarg - 0.35) {
        if (j.ar > 1.3) continue; c.bateu = true; const forca = j.v; j.v *= 0.22; j.batidas++; amassar(j, 'frente', 0.5); // viatura parada também é polícia: encostou, acabou
        c.giroV = (j.x > c.x ? -1 : 1) * 3; c.vx = (c.x > j.x ? 1 : -1) * 6; c.v = forca * 0.3;
        j.eventos.push({ tipo: 'batida', forca, dx: Math.sign(c.x - j.x) }); pegar(j, 'policia', { bloqueio: true });
      }
    }
  }
  for (const b of j.bloqueios) for (const c of b.carros) if (c.bateu && c.v > 0.1) { // desliza depois da batida
const k = Math.exp(-3 * dt); c.v *= k; c.vx *= k; c.giroV *= k; c.s += c.v * dt; c.x = limitar(c.x + c.vx * dt, -PISTA.meia, PISTA.meia); c.giro += c.giroV * dt;
  }
  j.bloqueios = j.bloqueios.filter((b) => b.s > j.s - 90);
}

// ---------- buracos, tambores e caminhão-tanque ----------
const temDesafio = (j, s, folga) => [...j.buracos, ...j.tambores, ...j.tanques].some((d) => Math.abs(d.s - s) < folga) || j.chicanes.some((q) => s > q.s - folga && s < q.s + CHICANE.vao + folga);
/** O que a polícia tenta desviar (nem sempre dá tempo). */
const vagaDoBox = (j) => { const m = centroDoBox(j.s + 60); return Math.abs(m - j.s) < 330 ? [-27, -9, 9, 27].map((d) => ({ s: m + d, x: 6.2, l: 1.5, v: 0, c: 9 })) : []; };
const filas = (j) => j.chicanes.flatMap((q) => q.filas.flatMap((f) => [1.6, 4.2, 6.6].map((x) => ({ s: f.s - 2, x: f.lado * x, l: 1.3, v: 0, mole: true }))));
const perigos = (j) => [...vagaDoBox(j), ...filas(j), ...j.buracos.map((b) => ({ s: b.s, x: b.x, l: b.r - 0.2, v: 0 })), ...j.tambores.map((t) => ({ s: t.s, x: t.x, l: 0.4, v: 0 }))];

export function porBuraco(j, s, x, r, cones = true) {
  const b = { id: ++j.contaId, s, x, r, fundo: 0.24 + r * 0.12, sem: j.sorte(), ja: new Set() }; j.buracos.push(b);
  if (cones) for (const [ds, dx, luz] of [[-r - 5.5, 0, true], [-r - 2.6, -r * 0.75], [-r - 2.6, r * 0.75]]) j.cones.push({ luz: !!luz, s: s + ds, x: x + dx, y: 0, vs: 0, vx: 0, vy: 0, giro: j.sorte() * 6, tomba: 0, solto: false, fase: b.sem });
  return b;
}

function criarDesafio(j, s) {
  const [b, t] = DESAFIO.chance[j.nivel - 1], q = j.sorte(), F = PISTA.faixas, raio = () => BURACO.raio[0] + (BURACO.raio[1] - BURACO.raio[0]) * j.sorte();
  if (q >= t && s > j.proxTanque) { // caminhão-tanque numa ponta e cratera na faixa do lado: as outras duas ficam livres
    const l = j.sorte() < 0.5 ? -1 : 1, x = l * 5.35;
    j.tanques.push({ id: ++j.contaId, s, x, giro: -l * 0.16, lado: l, c: 4.4, l: 1.35, h: 3.3, v: 0, estourou: false, avisou: false, bateu: false });
    j.transito = j.transito.filter((c) => c.s < j.s + 215); j.proxTanque = s + DESAFIO.tanqueCada; return;
  }
  if (q < b || q >= t) {
    const f = Math.floor(j.sorte() * 4), n = j.nivel >= 4 ? 3 : j.nivel >= 2 ? 2 : 1, passo = j.sorte() < 0.5 ? 1 : 3;
    for (let i = 0; i < n; i++) porBuraco(j, s + i * 24, F[(f + i * passo) % 4] + (j.sorte() - 0.5) * 0.7, raio());
    return;
  }
  const f = Math.floor(j.sorte() * 4), n = j.nivel >= 3 ? 2 : 1; // um grupo de tambores por faixa, nunca nas 4
  for (let i = 0; i < n; i++) { const x = F[(f + i * 2) % 4], z = s + i * 20; for (const [ds, dx] of [[0, -0.42], [0.25, 0.42], [1.0, 0]]) j.tambores.push({ id: ++j.contaId, s: z + ds, x: x + dx, giro: j.sorte() * 6, pavio: 0 }); }
}

/** Estoura: empurra quem está perto, tira viaturas da corrida e acende os tambores vizinhos. */
function explodir(j, s, x, forca, motivo) {
  const raio = EXPLOSAO.raio + EXPLOSAO.porForca * forca, k = (c) => 1 - Math.hypot(c.s - s, (c.x - x) * 1.3) / raio;
  j.eventos.push({ tipo: 'explosao', s, x, forca, motivo });
  const q = k(j);
  if (q > 1 - EXPLOSAO.pega && j.ar < 3) { // dentro da bola de fogo: a explosão pegou
    j.vy += EXPLOSAO.sobe * (0.5 + 0.5 * q); j.ar = Math.max(j.ar, 0.13); j.v *= 0.45; j.vx += (j.x >= x ? 1 : -1) * 5 * q; j.giroV += (j.x >= x ? 1 : -1) * 3.5 * q; j.queimado = true;
    for (const d in j.danos) amassar(j, d, 0.6); j.eventos.push({ tipo: 'sacudida', forca: q }); pegar(j, 'explosao', { s, x });
  } else if (q > 0 && j.ar < 5) { j.vx += (j.x >= x ? 1 : -1) * 4 * q; j.giroV += (j.x >= x ? 1 : -1) * 2 * q; j.eventos.push({ tipo: 'sacudida', forca: q * 0.6 }); }
  for (const p of j.policias) { const w = k(p); if (p.fora || w <= 0) continue; p.vy = 4 + 4 * w; p.ar = Math.max(p.ar, 0.13); p.vx = (p.x >= x ? 1 : -1) * 5 * w; p.queimada = true; despistar(j, p, 'explosao'); }
  for (const c of j.transito) { const w = k(c); if (w <= 0) continue; c.vy += 3 + 3 * w; c.ar = Math.max(c.ar, 0.13); c.batido = 2.2; c.vx = (c.x >= x ? 1 : -1) * 5 * w; c.giroV += (c.x >= x ? 1 : -1) * 2 * w; }
  for (const t of j.tambores) if (!t.pavio && Math.hypot(t.s - s, t.x - x) < 3) t.pavio = 0.09 + j.sorte() * 0.06;
  for (const c of j.cones) if (Math.hypot(c.s - s, c.x - x) < raio) derrubar(j, c, (c.s - s) * 2, (c.x - x) * 2, 7);
}
export function derrubar(j, c, vs, vx, vy) { c.solto = true; c.vs = vs; c.vx = vx + (j.sorte() - 0.5) * 3; c.vy = vy; c.vt = 4 + j.sorte() * 6; }

export const emCima = (c, d, fs, fx) => !noAr(c) && Math.abs(c.s - d.s) < fs && Math.abs(c.x - d.x) < fx;

function desafios(j, dt) {
  if (!j.proxDesafio) j.proxDesafio = j.s + DESAFIO.primeiro;
  if (j.s > j.proxDesafio) {
    const s = j.s + DESAFIO.aparece, [a, b] = DESAFIO.intervalo[j.nivel - 1], perto_ = j.bloqueios.some((q) => Math.abs(q.s - s) < 150);
    if (naPonte(s, 24) || naPonte(s + 50, 24) || naPonte(s - 78, 0) || noBox(s, 60) || noBox(s + 50, 60) || perto_ || temDesafio(j, s, 100)) j.proxDesafio = j.s + 25;
    else { criarDesafio(j, s); j.proxDesafio = j.s + a + j.sorte() * (b - a); }
  }

  for (const b of j.buracos) {
    const d = b.s - j.s;
    if (!j.avisos.buraco && d < 190) { j.avisos.buraco = 1; j.eventos.push({ tipo: 'aviso', de: 'buraco' }); }
    if (Math.abs(d) < 6 && !b.ja.has(0) && emCima(j, b, b.r + 0.9, b.r + 0.45)) {
      b.ja.add(0); const k = b.r / BURACO.cratera;
      j.v *= 1 - BURACO.perde * (0.6 + 0.6 * k); j.vy = Math.max(j.vy, 0) + 2.6 + 1.4 * k; j.ar = 0.13; j.giroV += (j.x > b.x ? 1 : -1) * 1.6; j.batidas++; j.descanso = Math.max(j.descanso, 1); j.susp.pv += 40;
      j.eventos.push({ tipo: 'buraco', forca: k, s: b.s, x: b.x });
    }
    for (const p of j.policias) if (!p.fora && !b.ja.has(p.id) && emCima(p, b, b.r + 0.8, b.r + 0.3)) {
      b.ja.add(p.id); p.v *= 0.78; p.vy = 3; p.ar = 0.13; if (j.sorte() < BURACO.viaturaRoda) despistar(j, p, 'buraco');
    }
    for (const c of j.transito) if (!b.ja.has(c.id) && emCima(c, b, b.r + 0.6, b.r + 0.3)) { b.ja.add(c.id); c.v *= 0.8; c.vy = 1.8; c.ar = 0.13; }
  }

  for (const t of j.tambores) {
    if (!j.avisos.tambor && t.s - j.s < 190) { j.avisos.tambor = 1; j.eventos.push({ tipo: 'aviso', de: 'tambor' }); }
    if (t.pavio) { t.pavio -= dt; if (t.pavio <= 0) t.fim = true; continue; }
    const bate = (c, m) => c.ar < 0.9 && Math.abs(c.s - t.s) < (c.c || CARRO.meioComp) + 0.3 && Math.abs(c.x - t.x) < (c.l || CARRO.meiaLarg) + m;
    if (bate(j, 0.22) || j.policias.some((p) => !p.fora && bate(p, 0.2)) || j.transito.some((c) => bate(c, 0))) t.fim = true;
  }
  for (const t of j.tambores) if (t.fim && !t.foi) { t.foi = true; explodir(j, t.s, t.x, EXPLOSAO.tambor, 'tambor'); }

  for (const t of j.tanques) {
    const d = t.s - j.s;
    if (!t.avisou && d < 300) { t.avisou = true; j.eventos.push({ tipo: 'tanque', lado: -t.lado }); }
    if (!t.estourou && d < DESAFIO.estouraA) { t.estourou = true; explodir(j, t.s, t.x, EXPLOSAO.tanque, 'tanque'); bandeira(j, t.s); porBuraco(j, t.s - 1.5, t.lado * 1.9, BURACO.cratera, false); }
    if (!t.bateu && j.ar < t.h - 0.3 && Math.abs(d) < t.c + CARRO.meioComp && Math.abs(t.x - j.x) < t.l + CARRO.meiaLarg - 0.3) {
      t.bateu = true; const forca = j.v; perderMotor(j, j.v); j.v *= 0.22; j.batidas++; j.protegido = 0.6; amassar(j, 'frente', 0.45); j.giroV += (j.x > t.x ? 1 : -1) * 3; j.x += (j.x > t.x ? 1 : -1) * 0.6;
      j.eventos.push({ tipo: 'batida', forca, dx: Math.sign(t.x - j.x) });
    }
  }

  for (const c of j.cones) {
    if (c.solto) {
      if (c.y > 0 || c.vy > 0) { c.vy -= SALTO.gravidade * dt; c.y = Math.max(0, c.y + c.vy * dt); c.tomba += c.vt * dt; if (!c.y) c.vy = Math.abs(c.vy) > 2 ? -c.vy * 0.35 : 0; } else { const k = Math.exp(-3 * dt); c.vs *= k; c.vx *= k; c.tomba += (Math.PI / 2 - (c.tomba % Math.PI)) * Math.min(1, 9 * dt); }
      c.s += c.vs * dt; c.x = limitar(c.x + c.vx * dt, -8.3, 8.3);
    } else for (const q of [j, ...j.policias]) if (q.ar < 0.6 && Math.abs(q.s - c.s) < (q.c || 2.2) + 0.2 && Math.abs(q.x - c.x) < (q.l || 0.96) + (c.luz ? 0.7 : 0.15)) { derrubar(j, c, q.v * 0.75, (c.x - q.x) * 6, 3 + q.v * 0.05); break; }
  }
  const fica = (d) => d.s > j.s - 60;
  j.buracos = j.buracos.filter(fica); j.tambores = j.tambores.filter((t) => !t.foi && fica(t)); j.tanques = j.tanques.filter(fica); j.cones = j.cones.filter(fica);
}

function galoes(j) {
  if (j.s > j.proxGalao) {
    j.galoes.push({ s: j.s + 300, x: PISTA.faixas[Math.floor(j.sorte() * 4)] });
    j.proxGalao = j.s + GALAO.intervalo[0] + j.sorte() * (GALAO.intervalo[1] - GALAO.intervalo[0]);
  }
  j.galoes = j.galoes.filter((g) => {
    if (Math.abs(g.s - j.s) < 2.8 && Math.abs(g.x - j.x) < 1.7 && j.ar < 1.6) {
      j.nitro = Math.min(1, j.nitro + NITRO.ganhaGalao);
      j.eventos.push({ tipo: 'galao' });
      return false;
    }
    return g.s > j.s - 30;
  });
}

/** 83.42 -> { min: '1', seg: '23', dec: '4' } */
export function partesDoTempo(t) {
  const d = Math.floor(t * 10 + 1e-6);
  return { min: String(Math.floor(d / 600)), seg: String(Math.floor(d / 10) % 60).padStart(2, '0'), dec: String(d % 10) };
}
export const textoDoTempo = (t) => { const p = partesDoTempo(t); return `${p.min}:${p.seg},${p.dec}`; };
