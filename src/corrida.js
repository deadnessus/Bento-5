// Regras da Corrida: até 16 pilotos nas mesmas ruas, da largada à chegada. Arquivo puro (só contas), testado com "npm test".
// Os bots dirigem um carro igual ao seu: a mesma física, o mesmo nitro, os mesmos buracos, explosões, batidas e caixas secretas.
// Não há polícia. O objeto devolvido tem o mesmo formato do jogo de fuga, para o desenho, o painel e o som servirem aos dois.
import { CORRIDA as K, ITENS, ARMA, BOTS, NITRO, MOTOR, TIPOS, CARRO, SALTO, BURACO, DESAFIO, EXPLOSAO, BOX, FISICA } from './config.js';
import { criarPista, usarPista, pista, ilha, meia, largo, faixa, nFaixas, rumoDaFaixa, curvatura, atalho, naPonte, noBox, centroDoBox } from './pista.js';
import { criarCarro, andarCarro, perderMotor, amassar, box, emborrachar, porBuraco, derrubar, emCima, limiteDaBatida } from './jogo.js';
import { criarTrilho } from './dinamica.js';
import { tracado, velocidadeSegura, voar } from './ia.js';
import { chuvaEm, molhar } from './clima.js';
import { sorteador } from './sorte.js';

const limitar = (v, a, b) => (v < a ? a : v > b ? b : v);
const perto = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const PARADO = { dir: 0, acel: false, freio: false, nitro: false };

/**
 * op: { pilotos: quantos no total, pessoas: [{ id, nome, cor }], eu: id desta pessoa, dono: este aparelho dirige os bots,
 *       manual, tracao, abs, ctrl, tempo }. Sem "pessoas" é a corrida contra os bots.
 */
export function criarCorrida(semente = 1, op = {}) {
  const n = limitar(op.pilotos || 8, K.minimo, K.maximo), sorte = sorteador(semente), p = criarPista(semente, n); usarPista(p);
  const pessoas = op.pessoas || [{ id: n - 1, nome: 'Você', cor: op.cor || 0 }], eu = op.eu ?? pessoas[0].id, dono = op.dono !== false;
  const j = {
    corrida: true, sorte, t: 0, largada: K.contagem, fim: false, encerrou: false, motivo: null, nivel: 3, pista: p, semente, pena: 0, penas: 0, km: 0, contaId: 100,
    trilho: criarTrilho(), amassos: [], transito: [], policias: [], bloqueios: [], chicanes: [], amarela: null, galoes: [], caixas: [], tiros: [], buracos: [], tambores: [], tanques: [], cones: [],
    tempo: op.tempo || 'ciclo', chuva: 0, molhado: op.tempo === 'chuva' ? 1 : 0, helicoptero: false, despistadas: 0, dribles: 0, vPolicia: 0, perigo: 0, maisPerto: Infinity, chegaram: 0, setores: [], tempos: [], volta: 1, tVolta: 0,
  };
  const nomes = [...BOTS]; for (let i = nomes.length - 1; i > 0; i--) { const k = Math.floor(sorte() * (i + 1)); [nomes[i], nomes[k]] = [nomes[k], nomes[i]]; }
  // o grid: cada piloto na sua faixa, com as filas intercaladas
  // e cada bot tem o seu jeito: do que dirige como campeão ao que está aprendendo
  const col = nFaixas(), bots = n - pessoas.length, notas = Array.from({ length: bots }, (_, i) => 1 - i / Math.max(1, bots - 1)); for (let i = bots - 1; i > 0; i--) { const k = Math.floor(sorte() * (i + 1)); [notas[i], notas[k]] = [notas[k], notas[i]]; } if (bots === 1) notas[0] = 0.55; let b = 0; j.corredores = [];
  for (let i = 0; i < n; i++) {
    const q = pessoas.find((a) => a.id === i), meu = i === eu, s = p.largada - 7 - Math.floor(i / col) * 11 - ((i % col) % 2) * 5 - Math.floor((i % col) / 2) * 1.3, x = faixa(i % col, s);
    const c = Object.assign(meu ? j : {}, criarCarro(s, meu ? op : { tracao: 'traseira' }, 0), {
      id: i, x, nome: q ? q.nome : nomes[i % nomes.length], cor: q ? q.cor : 5 + i, bot: !q, remoto: q ? !meu : !dono, c: CARRO.meioComp, l: CARRO.meiaLarg, h: 1.2,
      corredores: j.corredores, transito: j.transito, amassos: j.amassos, trilho: j.trilho, eventos: [], metrosDoTanque: K.tanque, lugar: i + 1, chegou: 0,
      item: null, sorteio: 0, escudo: 0, turbo: 0, imune: 0, fantasma: 0, rajada: 0, tombo: null, guincho: 0, roda: 0, capota: 0, parado: 0, contas: new Map(),
      nota: q ? 1 : notas[b], mao: q ? 0.96 : 0.78 + 0.2 * notas[b++], linha: sorte() * 2 - 1, calma: 0.6 + sorte() * 2.2, pensa: sorte() * 0.1, plano: null, ladoIlha: null,
    });
    c.motor.marcha = 1; c.motor.rpm = FISICA.lenta; j.corredores.push(c);
  }
  j.vTopo = 0; montarDesafios(j, sorte); montarTransito(j, sorte); posicoes(j); j.eventos.length = 0; return j;
}

// ---------- o que tem na rua (sorteado pela semente: igual para todo mundo) ----------
const naDivisa = (s) => { const i = ilha(s); return i > 0 && i < 8.2; }; // onde as duas ruas estão se separando ou se juntando
const proibido = (s) => naPonte(s, 34) || naPonte(s - 80, 0) || noBox(s, 64) || naDivisa(s) || naDivisa(s + 34) || naDivisa(s - 34);

function montarDesafios(j, r) {
  const p = j.pista, n = nFaixas(), sortear = (L) => L[Math.floor(r() * L.length)], raio = () => BURACO.raio[0] + (BURACO.raio[1] - BURACO.raio[0]) * r();
  const fila = (s, lado) => { for (let i = 0; i < n; i++) { const x = faixa(i, s); if (!lado || Math.sign(x) === lado) j.caixas.push({ id: j.caixas.length, s, x, volta: 0 }); } };
  const galao = (s, x) => j.galoes.push({ s, x, volta: 0 });
  const buracos = (s, lado) => { const L = [...Array(n).keys()].filter((i) => !lado || Math.sign(faixa(i, s)) === lado), q = Math.max(1, Math.round((lado ? 0.34 : 0.40) * L.length * (0.6 + 0.5 * r()))); const usa = []; if (!lado && r() < 0.6) usa.push(n - 1); while (usa.length < q) { const i = sortear(L); if (!usa.includes(i)) usa.push(i); } usa.forEach((i, k) => porBuraco(j, s + k * 21, faixa(i, s + k * 21) + (r() - 0.5) * 0.7, raio(), k < 3)); };
  const tambores = (s, lado) => { const L = [...Array(n).keys()].filter((i) => !lado || Math.sign(faixa(i, s)) === lado), q = Math.max(1, Math.round(L.length * 0.3)), usa = []; while (usa.length < q) { const i = sortear(L); if (!usa.includes(i)) usa.push(i); } usa.forEach((i, k) => { const z = s + k * 18, x = faixa(i, z); for (const [ds, dx] of [[0, -0.42], [0.25, 0.42], [1, 0]]) j.tambores.push({ id: ++j.contaId, s: z + ds, x: x + dx, giro: r() * 6, pavio: 0 }); }); };
  // no quarteirão dividido, uma rua dá caixas e a outra dá nitro. As duas têm os seus perigos
  for (const i of p.ilhas1) { const a = i.ini + 112, b = i.fim - 112; fila(a + 22, i.bom); galao(a + 30, faixa(i.bom > 0 ? 0 : n - 1, a + 30)); galao(a + 95, faixa(i.bom > 0 ? p.porLado - 1 : p.porLado, a + 95)); if (b - a > 150) { fila(b - 22, i.bom); galao(b - 26, faixa(i.bom > 0 ? 0 : n - 1, b - 26)); } (r() < 0.5 ? buracos : tambores)((a + b) / 2 - 6, i.bom); (r() < 0.6 ? buracos : tambores)((a + b) / 2 - 12, -i.bom); }
  let proxTanque = p.largada + 900, ultimo = 'nada', caixaEm = p.largada + 190, galaoEm = p.largada + 330; const fim = p.largada + p.volta - 60;
  for (let s = p.largada + 190; s < fim;) {
    if (proibido(s) || ilha(s) > 0 || proibido(s + 44)) { s += 12; continue; } const f = (s - p.largada) / p.volta;
    if (s >= caixaEm) { fila(s); caixaEm = s + 430 + r() * 130; s += 105; continue; }
    const q = r();
    if (q > 0.72 && s > proxTanque) { const x = ilha(s) + p.HW - 1.65; j.tanques.push({ id: ++j.contaId, s, x, giro: -0.16, lado: 1, c: 4.4, l: 1.35, h: 3.3, v: 0, estourou: false, avisou: false }); proxTanque = s + 1500; ultimo = 'tanque'; }
    else if (q > 0.46 && ultimo !== 'tambores') { tambores(s); ultimo = 'tambores'; } else { buracos(s); ultimo = 'buracos'; }
    if (s > galaoEm) { galao(s + 62, faixa(Math.floor(r() * n), s + 62)); galaoEm = s + 420; }
    s += 190 - 60 * f + r() * 90;
  }
  // nas outras voltas, tudo fica nos mesmos lugares (e o que explodiu é reposto)
  const copiar = (L, ids) => { const base = [...L]; for (let v = 1; v < p.voltas; v++) for (const q of base) L.push({ ...q, s: q.s + v * p.volta, ...(ids ? { id: ids() } : {}) }); }, outro = () => ++j.contaId; copiar(j.caixas, () => j.caixas.length); copiar(j.galoes); for (const n of ['buracos', 'tambores', 'tanques', 'cones']) copiar(j[n], outro);
}

// O trânsito anda em velocidade certa em cada faixa: a posição dele sai só do relógio da corrida, igual em todos os aparelhos.
// A faixa da direita fica livre (é a do box e a do caminhão-tanque), e por isso ganha mais buracos.
function montarTransito(j, r) {
  const p = j.pista, n = nFaixas() - 1, V = Array.from({ length: n }, (_, i) => 16 + ((i * 7) % 5) * 1.6), perigos = [...j.buracos.map((b) => [b.s, b.x]), ...j.tambores.map((t) => [t.s, t.x])]; j.desvios = V.map((_, i) => perigos.filter(([s, x]) => Math.abs(faixa(i, s) - x) < 2.4).map(([s, x]) => [s, faixa(i, s) >= x ? 1 : -1]).sort((a, b) => a[0] - b[0]));
  for (let i = 0; i < n; i++) for (let s = p.largada + 330 + r() * 500; s < p.chegada + 200; s += (125 * n) * (0.55 + 0.9 * r())) {
    const q = r(), tipo = q < 0.50 ? 'seda' : q < 0.76 ? 'suv' : q < 0.88 ? 'onibus' : 'caminhao'; j.transito.push({ id: ++j.contaId, tipo, cor: Math.floor(r() * 97), faixa: i, ini: s, s, x: faixa(i, s), v: V[i], alvo: V[i], vx: 0, giro: 0, giroV: 0, ar: 0, vy: 0, batido: 0, freando: false, solta: false, ...TIPOS[tipo] });
  }
}
/** Onde um carro do trânsito está: no meio da faixa, saindo para o lado perto de um buraco ou tambor. */
export function lugarDoTransito(j, c, t) { const s = c.ini + c.v * t; let d = 0; for (const [z, l] of j.desvios[c.faixa]) { const k = 1 - Math.abs(s - z) / 46; if (k > 0) { const v = l * 3.1 * k * k * (3 - 2 * k); if (Math.abs(v) > Math.abs(d)) d = v; } } const m = meia(s) - 0.5, i = ilha(s), x = faixa(c.faixa, s) + d; return [s, i > 0.3 ? Math.sign(faixa(c.faixa, s)) * limitar(Math.abs(x), i + 1.6, m) : limitar(x, -m, m)]; }

function andarTransito(j, dt) {
  for (const c of j.transito) {
    if (!c.solta) { const [s, x] = lugarDoTransito(j, c, j.t); c.vx = dt ? limitar((x - c.x) / dt, -8, 8) - rumoDaFaixa(x, s) * c.v : 0; c.s = s; c.x = x; continue; }
    c.batido = Math.max(0, c.batido - dt); c.v = perto(c.v, 0, c.batido ? 0.5 : 0.9, dt); c.vx = perto(c.vx, 0, 1.8, dt); c.x = limitar(c.x + c.vx * dt, -meia(c.s), meia(c.s)); c.giroV += (-c.giro * 6 - c.giroV * 2.5) * dt; c.giro += c.giroV * dt; const s0 = c.s; c.s += c.v * dt; voar(c, dt, s0); c.freando = true;
    { const i = ilha(c.s) + 1.6; if (i > 2 && Math.abs(c.x) < i) c.x = (c.x < 0 ? -1 : 1) * i; } if (c.v < 1.5 && !c.batido) c.some = (c.some || 0) + dt; // bateu: encosta, pisca o alerta e some depois de um tempo
  }
  for (let i = j.transito.length - 1; i >= 0; i--) { const c = j.transito[i]; if (c.some > 2.5 || c.s > j.pista.chegada + 500) j.transito.splice(i, 1); }
}

// ---------- o passo ----------
/** Anda a corrida dt segundos. ent: os comandos desta pessoa (os da fuga, mais "item"). */
export function passoCorrida(j, dt, ent) {
  if (j.largada > 0) {
    const a = Math.ceil(j.largada - 0.6); j.largada -= dt; const b = Math.ceil(j.largada - 0.6);
    if (b < a && b > 0) j.eventos.push({ tipo: 'contagem', n: b }); if (j.largada > 0) { for (const c of j.corredores) if (c.remoto) andarRemoto(j, c, dt); else { const acel = c.bot ? j.sorte() < 0.7 : ent.acel; c.motor.rpm = perto(c.motor.rpm, acel ? 5200 : FISICA.lenta, 7, dt); c.acelerando = false; } return j; }
    j.eventos.push({ tipo: 'ja' }); for (const c of j.corredores) if (!c.remoto) c.v = 1;
  }
  j.t += dt; { const c = chuvaEm(j.t, j.tempo); if (c > 0.05 && j.chuva <= 0.05 && j.t > 1) j.eventos.push({ tipo: 'chuva' }); j.chuva = c; const m = molhar(j.molhado, c, dt); for (const q of j.corredores) { q.molhado = m; q.t = j.t; } }
  for (const c of j.corredores) {
    for (const k of ['imune', 'fantasma', 'escudo', 'turbo']) c[k] = Math.max(0, c[k] - dt); for (const [k, v] of c.contas) if (v < j.t) c.contas.delete(k);
    if (c.remoto) { andarRemoto(j, c, dt); continue; }
    if (c.sorteio > 0) { c.sorteio -= dt; if (c.sorteio <= 0) { c.sorteio = 0; c.item = sortearItem(j, c); c.eventos.push({ tipo: 'item', item: c.item }); c.esperaItem = c.calma; } }
    if (c.rajada > 0) { c.proxTiro -= dt; if (c.proxTiro <= 0) { c.rajada--; c.proxTiro = ARMA.tiros.entre; atirar(j, c, 'tiro'); } }
    if (c.tombo) { tombado(j, c, dt); continue; }
    const e = c === j && !c.chegou ? ent : pilotar(j, c, dt); if (e.item && c.item && !c.chegou) usarItem(j, c);
    if (c.turbo > 0) { c.nitro = 1; e.nitro = true; } andarCarro(c, dt, e); box(c, dt); socorro(j, c, dt, e);
  }
  andarTransito(j, dt); batidas(j); caixas(j); perigosDaRua(j, dt); tiros(j, dt); emborrachar(j, dt); posicoes(j);
  for (const c of j.corredores) if (c !== j) { for (const e of c.eventos) if (e.tipo === 'batida' || e.tipo === 'raspao' || e.tipo === 'pouso' || e.tipo === 'buraco') j.eventos.push({ tipo: 'rival', de: e.tipo, id: c.id, s: c.s, x: c.x, forca: e.forca || 1 }); c.eventos.length = 0; }
  return j;
}

/** Motor em 0% ou carro preso: o guincho chega e devolve o carro à rua. Na corrida ninguém é eliminado. */
function socorro(j, c, dt, e) {
  if (c.forca <= 0) { if (!c.guincho) { c.guincho = K.guincho; c.eventos.push({ tipo: 'guincho' }); } c.guincho -= dt; if (c.guincho <= 0) { c.guincho = 0; c.forca = K.devolve; c.tanque = Math.max(c.tanque, 0.4); voltar(j, c, 12); c.eventos.push({ tipo: 'voltou' }); } return; }
  const preso = c.v < 3 && !c.box.dentro && (c !== j || e.acel); c.parado = preso ? c.parado + dt : 0; if (c.parado > (c === j ? 3.5 : 2)) { c.parado = 0; voltar(j, c, 12); }
}
/** Põe o carro de volta no meio da faixa livre mais perto. */
function voltar(j, c, v) {
  let melhor = 0, menor = 1e9; for (let i = 0; i < nFaixas(); i++) { const x = faixa(i, c.s), ruim = [...j.buracos, ...j.tambores, ...j.tanques].some((d) => d.s > c.s - 6 && d.s < c.s + 40 && Math.abs(d.x - x) < 2.4), m = Math.abs(x - c.x) + (ruim ? 50 : 0); if (m < menor) { menor = m; melhor = x; } }
  Object.assign(c, { x: melhor, v, vx: 0, giro: 0, giroV: 0, ar: 0, vy: 0, voo: 0, roda: 0, capota: 0, fantasma: K.fantasma, queimado: false, fuligem: 0 }); c.motor.marcha = 1; c.motor.re = false; c.susp = { p: 0, pv: 0, r: 0, rv: 0 };
}

// ---------- batidas ----------
function batidas(j) {
  const L = j.corredores;
  for (const c of L) if (!c.remoto && !c.tombo && !c.fantasma) for (const t of j.transito) {
    const ds = t.s - c.s, dx = t.x - c.x, fs = t.c + c.c - Math.abs(ds), fx = t.l + c.l - Math.abs(dx); if (fs <= 0) continue;
    if (fx > 0 && c.ar > t.ar + t.h - 0.3) continue; if (fx > 0) { if (c.ar > t.ar + 0.5) { c.vy = Math.max(c.vy, t.vy + 5); continue; } if (!c.contas.has(t.id)) baterNoCarro(j, c, t, ds, dx, fs, fx); }
    else if (ds < 0 && ds > -t.c - 3 && -fx < 0.75 && c.v - t.v > 14 && !c.contas.has(-t.id)) { c.contas.set(-t.id, j.t + 9); c.finos++; c.nitro = Math.min(1, c.nitro + NITRO.ganhaFino); c.eventos.push({ tipo: 'fino', lado: Math.sign(dx) }); }
  }
  for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) encostao(j, L[a], L[b]);
}
function baterNoCarro(j, c, t, ds, dx, fs, fx) {
  const v = c.v, dv = v - t.v, l = Math.sign(dx) || 1, frente = fs < fx * 2.2 && Math.abs(dv) > 1; c.contas.set(t.id, j.t + 0.7); const conta = !t.contou && perderMotor(c, v); t.contou ||= conta; if (!t.solta) t.solta = true;
  if (frente) { const f = Math.abs(dv); if (ds > 0) { c.v = Math.max(Math.min(v, t.v * 0.9), v * (1 - (1 - MOTOR.freiaFrente) * Math.min(1, f / 30))); t.v = Math.max(t.v, c.v * 0.92); t.vx = l * (3.5 + f * 0.1); c.s -= Math.min(fs, 0.4); amassar(c, 'frente', 0.06 + f * 0.008); } else t.v = v; t.batido = 1.6; t.giroV += l * f * 0.05; c.giroV -= l * f * 0.03; c.vx -= l * Math.min(3, f * 0.06); c.batidas++; c.eventos.push({ tipo: 'batida', forca: f, dx: l, conta }); }
  else { c.x -= l * fx * 0.6; t.x += l * fx * 0.5; const f = Math.abs(c.vx - t.vx); c.vx = -l * Math.max(2.2, f * 0.35); t.vx = l * Math.max(2, f * 0.45); t.batido = 0.6; t.giroV += l * 0.5; c.v *= MOTOR.freiaLado; amassar(c, l > 0 ? 'dir' : 'esq', 0.05 + f * 0.01); c.eventos.push({ tipo: 'raspao', forca: f, lado: l, ds, conta }); }
}
/** Dois pilotos se encostam: quem vem atrás empurra; de lado, os dois se afastam. O carro de outro aparelho não sai do lugar aqui. */
export function encostao(j, a, b) {
  if (a.remoto && b.remoto) return; const ds = b.s - a.s; if (Math.abs(ds) > 4.4) return; const dx = b.x - a.x, fs = 4.4 - Math.abs(ds), fx = 1.92 - Math.abs(dx); if (fx <= 0 || Math.abs(a.ar - b.ar) > 1 || a.fantasma || b.fantasma || a.tombo?.tipo === 'capota' || b.tombo?.tipo === 'capota') return;
  const pa = a.remoto ? 0 : b.remoto ? 1 : 0.5, pb = 1 - pa, l = Math.sign(dx) || 1, novo = !a.contas.has(b.id + 1000), dir = (c) => (l > 0) === (c === a) ? 'dir' : 'esq'; // l: o lado em que b está
  if (fs < fx * 2.2) { const [T, F, pt, pf] = ds > 0 ? [a, b, pa, pb] : [b, a, pb, pa], dv = T.v - F.v; if (pt) T.s -= fs * pt; if (pf) F.s += fs * pf; if (dv <= 0) return; if (pt) T.v -= dv * 0.62 * (pt === 1 ? 1.2 : 1); if (pf) F.v += dv * 0.42;
    if (novo && dv > 2) { a.contas.set(b.id + 1000, j.t + 0.8); if (dv > K.toco) { const conta = pt && perderMotor(T, T.v + dv * 0.6); if (pt) { T.batidas++; amassar(T, 'frente', 0.05 + dv * 0.006); T.eventos.push({ tipo: 'batida', forca: dv, dx: Math.sign(F.x - T.x), conta }); } if (pf) { amassar(F, 'tras', 0.05 + dv * 0.006); F.giroV += (F.x > T.x ? -1 : 1) * dv * 0.05; F.eventos.push({ tipo: 'batida', forca: dv * 0.6, dx: 0 }); } } else for (const c of [a, b]) if (!c.remoto) c.eventos.push({ tipo: 'raspao', forca: dv, lado: 0, ds: c === T ? 2 : -2 }); }
  } else { const va = a.vx, vb = b.vx, f = Math.max(0, (va - vb) * l); if (pa) { a.x -= l * fx * pa; a.vx = va - l * (f * 0.7 * (pa === 1 ? 1.3 : 1) + 0.5); } if (pb) { b.x += l * fx * pb; b.vx = vb + l * (f * 0.7 * (pb === 1 ? 1.3 : 1) + 0.5); } if (novo && f > 1.5) { a.contas.set(b.id + 1000, j.t + 0.6); for (const c of [a, b]) if (!c.remoto) { amassar(c, dir(c), 0.02 + f * 0.006); c.eventos.push({ tipo: 'raspao', forca: f, lado: c === a ? l : -l, ds }); } } }
}

// ---------- caixas secretas ----------
/** Quem está atrás tira mais foguete e turbo; quem está na frente, mais defesa. */
export function sortearItem(j, c, r = j.sorte()) { const n = j.corredores.length, k = n > 1 ? (c.lugar - 1) / (n - 1) : 0.5, L = Object.entries(ITENS).map(([i, q]) => [i, q.frente + (q.atras - q.frente) * k]); let v = r * L.reduce((a, q) => a + q[1], 0); for (const [i, q] of L) if ((v -= q) <= 0) return i; return 'tiros'; }
function caixas(j) {
  for (const c of j.corredores) { if (c.ar > 2.2 || c.tombo || c.chegou) continue;
    for (const q of j.caixas) if (q.volta <= j.t && Math.abs(q.s - c.s) < 2.9 && Math.abs(q.x - c.x) < 1.6) { q.volta = j.t + ARMA.caixaVolta; j.eventos.push({ tipo: 'caixa', s: q.s, x: q.x, meu: c === j }); if (!c.remoto && !c.item && !c.sorteio && !c.rajada) c.sorteio = ARMA.sorteia; }
    for (const g of j.galoes) if (g.volta <= j.t && Math.abs(g.s - c.s) < 2.8 && Math.abs(g.x - c.x) < 1.7) { g.volta = j.t + ARMA.galaoVolta; if (!c.remoto) { c.nitro = Math.min(1, c.nitro + NITRO.ganhaGalao); c.eventos.push({ tipo: 'galao' }); } } }
}
/** O próximo carro à frente (d > 0) ou atrás (d < 0) dentro de "ate" metros. */
export function vizinho(j, c, d, ate) { let m = null, k = ate; for (const o of j.corredores) { if (o === c || o.chegou) continue; const q = (o.s - c.s) * d; if (q > 0 && q < k) { k = q; m = o; } } return m; }

export function usarItem(j, c) {
  const i = c.item; c.item = null; c.esperaItem = 0; c.eventos.push({ tipo: 'usou', item: i });
  if (i === 'foguete') atirar(j, c, 'foguete'); else if (i === 'tiros') { c.rajada = ARMA.tiros.vezes - 1; c.proxTiro = ARMA.tiros.entre; atirar(j, c, 'tiro'); } else if (i === 'bomba' || i === 'oleo') largar(j, c, i); else if (i === 'escudo') c.escudo = ARMA.escudo; else if (i === 'turbo') { c.turbo = ARMA.turbo; c.v = Math.min(CARRO.vNitro, c.v + 4); }
}
const novoTiro = (j, t) => { t.id = ++j.contaId; t.t = 0; j.tiros.push(t); j.eventos.push({ tipo: 'disparo', arma: t.tipo, dono: t.dono, s: t.s, x: t.x, meu: t.dono === j.id }); return t; };
function atirar(j, c, tipo) { const A = tipo === 'foguete' ? ARMA.foguete : ARMA.tiros, alvo = tipo === 'foguete' ? vizinho(j, c, 1, A.alcance) : null, t = novoTiro(j, { tipo, dono: c.id, s: c.s + 3.4, x: c.x, y: 0.7 + c.ar, v: Math.max(c.v, 30) + A.mais, vx: 0, alvo: alvo ? alvo.id : -1, vida: A.vida }); avisarRede(j, c, tipo === 'foguete' ? 1 : 2, t); }
function largar(j, c, tipo) { const t = novoTiro(j, { tipo, dono: c.id, s: c.s - 3.8, x: c.x, y: 0, v: 0, vx: 0, alvo: -1, vida: ARMA[tipo].vida }); avisarRede(j, c, tipo === 'bomba' ? 3 : 4, t); }

function tiros(j, dt) {
  for (const t of j.tiros) {
    t.t += dt; if (t.t > t.vida) { t.fim = true; continue; }
    if (t.v) { // voa seguindo a rua
      const alvo = t.alvo >= 0 ? j.corredores[t.alvo] : null; if (alvo && alvo.s > t.s - 2 && !alvo.chegou) { const A = ARMA.foguete, d = alvo.s - t.s, m = d < A.perto ? A.miraPerto : A.mira; t.vx = perto(t.vx, limitar((alvo.x - t.x) * 3, -m, m), 9, dt); t.v = Math.max(t.v - 6 * dt, alvo.v + 22); } else t.vx = perto(t.vx, 0, 4, dt);
      t.x += (t.vx + rumoDaFaixa(t.x, t.s) * t.v) * dt; t.s += t.v * dt * atalho(t.x, t.s); t.y = perto(t.y, 0.7, 2, dt); { const i = ilha(t.s) + 0.5; if (i > 1 && Math.abs(t.x) < i) t.x = (t.x < 0 ? -1 : 1) * i; const m = meia(t.s); if (Math.abs(t.x) > m) t.x = Math.sign(t.x) * m; }
      for (const b of j.tambores) if (!b.pavio && Math.abs(b.s - t.s) < 2 && Math.abs(b.x - t.x) < 0.8) { b.fim = true; t.fim = true; }
      for (const c of j.transito) if (!t.fim && Math.abs(c.s - t.s) < c.c + 0.8 && Math.abs(c.x - t.x) < c.l + 0.3) { t.fim = true; Object.assign(c, { solta: true, batido: 1.8 }); c.vx = (c.x > t.x ? 1 : -1) * 4; c.giroV += c.x > t.x ? 2 : -2; j.eventos.push({ tipo: 'explosao', s: t.s, x: t.x, forca: 0.35, motivo: 'tiro' }); }
      for (const o of j.tiros) if (!t.fim && o.tipo === 'bomba' && Math.abs(o.s - t.s) < 2.4 && Math.abs(o.x - t.x) < 1.3) { t.fim = o.fim = true; j.eventos.push({ tipo: 'explosao', s: o.s, x: o.x, forca: 0.6, motivo: 'bomba' }); }
    }
    if (t.fim) continue; const larga = t.v ? 0 : ARMA[t.tipo].raio;
    for (const c of j.corredores) {
      if (c.fantasma || c.chegou || (c.id === t.dono && (t.v || t.t < 1.6)) || c.ar > 1.6) continue; const fs = t.v ? 3 : larga + 1.5, fx = t.v ? 1.25 : t.tipo === 'oleo' ? 1.7 : larga * 0.75;
      if (Math.abs(c.s - t.s) > fs || Math.abs(c.x - t.x) > fx || (t.tipo === 'bomba' && t.t < ARMA.bomba.arma)) continue;
      if (c.remoto) { if (t.v) { t.perto = (t.perto || 0) + dt; if (t.perto > 0.25) t.fim = true; } continue; } // quem dirige aquele carro é que decide se pegou
      t.fim = t.tipo !== 'oleo'; if (t.tipo === 'oleo' && c.imune) continue; atingir(j, c, t); break;
    }
  }
  for (let i = j.tiros.length - 1; i >= 0; i--) if (j.tiros[i].fim) j.tiros.splice(i, 1);
}
/** Um golpe: o escudo segura; sem escudo o carro roda (tiro, foguete, óleo) ou capota (bomba). */
export function atingir(j, c, t) {
  const boom = t.tipo !== 'oleo'; if (boom) j.eventos.push({ tipo: 'explosao', s: c.s + (t.v ? -1.5 : 0), x: t.x, forca: t.tipo === 'tiro' ? 0.3 : t.tipo === 'foguete' ? 0.55 : ARMA.bomba.forca, motivo: t.tipo });
  if (c.escudo > 0) { c.escudo = 0; c.imune = 1; j.eventos.push({ tipo: 'defendeu', id: c.id, dono: t.dono, meu: c === j }); avisarRede(j, c, 6, t); return; }
  if (c.imune) return; c.imune = ARMA.imune; if (t.tipo === 'bomba') capotar(c); else rodar(c, t.x); if (boom) c.batidas++;
  j.eventos.push({ tipo: 'acertou', id: c.id, dono: t.dono, arma: t.tipo, meu: c === j, fui: t.dono === j.id }); avisarRede(j, c, 5, t);
}
function rodar(c, x) { c.tombo = { tipo: 'roda', t: 0, dura: K.rodopia, lado: c.x >= x ? 1 : -1 }; c.item && (c.esperaItem = 1); }
function capotar(c) { c.tombo = { tipo: 'capota', t: 0, dura: K.tomba, lado: c.vx >= 0 ? 1 : -1 }; c.vy = Math.max(c.vy, 0) + 6; c.ar = Math.max(c.ar, 0.13); c.v *= 0.6; for (const d in c.danos) amassar(c, d, 0.25); c.queimado = true; }
/** Rodando ou capotando: ninguém dirige. */
function tombado(j, c, dt) {
  const q = c.tombo, k = (q.t += dt) / q.dura; c.acelerando = c.usandoNitro = false; c.freando = true; c.esterco = 0; c.motor.rpm = perto(c.motor.rpm, 1500, 4, dt); c.giro = perto(c.giro, 0, 5, dt); c.giroV = 0;
  const e = 1 - (1 - Math.min(1, k)) ** 2; if (q.tipo === 'roda') { c.roda = q.lado * e * Math.PI * 4; c.v = Math.max(9, c.v - c.v * 0.75 * dt - 4 * dt); c.deriva = 1 - k; c.vx = perto(c.vx, rumoDaFaixa(c.x, c.s) * c.v, 2.5, dt); } else { c.capota = q.lado * Math.min(1, e * 1.25) * Math.PI * 2; c.v = Math.max(0, c.v - 17 * dt); c.vx = perto(c.vx, q.lado * 1.5, 2, dt); }
  c.x += c.vx * dt; { const m = meia(c.s), i = ilha(c.s) + 1.3; c.x = limitar(c.x, -m, m); if (i > 1.8 && Math.abs(c.x) < i) c.x = (c.x < 0 ? -1 : 1) * i; } const s0 = c.s; c.s += c.v * dt * atalho(c.x, c.s); voar(c, dt, s0);
  if (k >= 1) { c.tombo = null; c.roda = c.capota = 0; c.deriva = 0; if (q.tipo === 'capota') voltar(j, c, 14); else { c.vx = 0; c.fantasma = 0.6; let m = 1; while (m < 6 && c.v > FISICA.vMarcha[m - 1] * 0.62) m++; c.motor.marcha = m; } }
}

// ---------- buracos, tambores e caminhão-tanque ----------
function explodir(j, s, x, forca, motivo) {
  const raio = EXPLOSAO.raio + EXPLOSAO.porForca * forca; j.eventos.push({ tipo: 'explosao', s, x, forca, motivo });
  for (const c of j.corredores) { if (c.remoto || c.tombo || c.fantasma || c.chegou || c.ar > 3) continue; const q = 1 - Math.hypot(c.s - s, (c.x - x) * 1.3) / raio; if (q <= 0) continue; const l = c.x >= x ? 1 : -1;
    if (q > 1 - EXPLOSAO.pega && !c.imune) { if (c.escudo > 0) { c.escudo = 0; c.imune = 1; j.eventos.push({ tipo: 'defendeu', id: c.id, dono: -1, meu: c === j }); } else { c.imune = ARMA.imune; capotar(c); c.eventos.push({ tipo: 'sacudida', forca: q }); j.eventos.push({ tipo: 'acertou', id: c.id, dono: -1, arma: 'fogo', meu: c === j }); } } else { c.vx += l * 4 * q; c.giroV += l * 2 * q; c.eventos.push({ tipo: 'sacudida', forca: q * 0.6 }); } }
  for (const c of j.transito) { const w = 1 - Math.hypot(c.s - s, (c.x - x) * 1.3) / raio; if (w > 0) { c.solta = true; c.vy += 3 + 3 * w; c.ar = Math.max(c.ar, 0.13); c.batido = 2; c.vx = (c.x >= x ? 1 : -1) * 5 * w; c.giroV += (c.x >= x ? 1 : -1) * 2 * w; } }
  for (const t of j.tambores) if (!t.pavio && !t.foi && Math.hypot(t.s - s, t.x - x) < 3) t.pavio = 0.09 + j.sorte() * 0.06; for (const c of j.cones) if (Math.hypot(c.s - s, c.x - x) < raio) derrubar(j, c, (c.s - s) * 2, (c.x - x) * 2, 7);
}
function perigosDaRua(j, dt) {
  const L = j.corredores, frente = Math.max(...L.map((c) => c.s));
  for (const b of j.buracos) for (const c of L) if (!c.remoto && Math.abs(b.s - c.s) < 6 && !c.contas.has(b.id) && !c.tombo && !c.fantasma && emCima(c, b, b.r + 0.9, b.r + 0.45)) { c.contas.set(b.id, j.t + 5); const k = b.r / BURACO.cratera; c.v *= 1 - BURACO.perde * (0.6 + 0.6 * k); c.vy = Math.max(c.vy, 0) + 2.6 + 1.4 * k; c.ar = 0.13; c.giroV += (c.x > b.x ? 1 : -1) * 1.6; c.batidas++; c.susp.pv += 40; c.eventos.push({ tipo: 'buraco', forca: k, s: b.s, x: b.x }); }
  if (!j.avisos.buraco && j.buracos.some((b) => b.s > j.s && b.s - j.s < 190)) { j.avisos.buraco = 1; j.eventos.push({ tipo: 'aviso', de: 'buraco' }); } if (!j.avisos.tambor && j.tambores.some((b) => b.s > j.s && b.s - j.s < 190)) { j.avisos.tambor = 1; j.eventos.push({ tipo: 'aviso', de: 'tambor' }); }
  for (const t of j.tambores) { if (t.pavio) { t.pavio -= dt; if (t.pavio <= 0) t.fim = true; continue; } if (L.some((c) => c.ar < 0.9 && !c.fantasma && Math.abs(c.s - t.s) < c.c + 0.3 && Math.abs(c.x - t.x) < c.l + 0.22)) t.fim = true; }
  for (const t of j.tambores) if (t.fim && !t.foi) { t.foi = true; explodir(j, t.s, t.x, EXPLOSAO.tambor, 'tambor'); } if (j.tambores.some((t) => t.foi)) j.tambores = j.tambores.filter((t) => !t.foi);
  for (const t of j.tanques) { const d = t.s - j.s; if (!t.avisou && d > 0 && d < 300) { t.avisou = true; j.eventos.push({ tipo: 'tanque', lado: -t.lado }); }
    if (!t.estourou && t.s - frente < DESAFIO.estouraA) { t.estourou = true; explodir(j, t.s, t.x, EXPLOSAO.tanque, 'tanque'); porBuraco(j, t.s - 1.5, t.x - t.lado * 3.45, BURACO.cratera, false); }
    for (const c of L) if (!c.remoto && !c.tombo && !c.fantasma && !c.contas.has(t.id) && c.ar < t.h - 0.3 && Math.abs(t.s - c.s) < t.c + c.c && Math.abs(t.x - c.x) < t.l + c.l - 0.3) { c.contas.set(t.id, j.t + 2); const f = c.v; perderMotor(c, c.v); c.v *= 0.22; c.batidas++; amassar(c, 'frente', 0.45); c.giroV += (c.x > t.x ? 1 : -1) * 3; c.x -= t.lado * 0.8; c.eventos.push({ tipo: 'batida', forca: f, dx: Math.sign(t.x - c.x) }); } }
  for (const c of j.cones) {
    if (c.solto) { if (c.y > 0 || c.vy > 0) { c.vy -= SALTO.gravidade * dt; c.y = Math.max(0, c.y + c.vy * dt); c.tomba += c.vt * dt; if (!c.y) c.vy = Math.abs(c.vy) > 2 ? -c.vy * 0.35 : 0; } else { const k = Math.exp(-3 * dt); c.vs *= k; c.vx *= k; c.tomba += (Math.PI / 2 - (c.tomba % Math.PI)) * Math.min(1, 9 * dt); } c.s += c.vs * dt; c.x = limitar(c.x + c.vx * dt, -meia(c.s) - 0.8, meia(c.s) + 0.8); }
    else for (const q of L) if (Math.abs(q.s - c.s) < 2.4 && q.ar < 0.6 && Math.abs(q.x - c.x) < 0.96 + (c.luz ? 0.7 : 0.15)) { derrubar(j, c, q.v * 0.75, (c.x - q.x) * 6, 3 + q.v * 0.05); break; }
  }
  const atras = Math.min(...L.map((c) => c.s)) - 80; for (const n of ['buracos', 'cones', 'tanques']) if (j[n].length && j[n][0].s < atras - 60) j[n] = j[n].filter((d) => d.s > atras);
}

// ---------- posições e chegada ----------
function posicoes(j) {
  { // o tempo de cada volta e de cada terço dela
    const p = j.pista, ini = p.largada + (j.volta - 1) * p.volta, n = j.setores.length, soma = (L) => L.reduce((a, b) => a + b, 0); j.tVolta = j.chegou ? j.tVolta : j.t - soma(j.tempos);
    if (j.volta <= p.voltas && j.s >= ini + (p.volta * (n + 1)) / K.setores) { const q = j.tVolta - soma(j.setores); j.setores.push(q); j.eventos.push({ tipo: 'setor', n: n + 1, tempo: q });
      if (n + 1 === K.setores) { const t = j.tVolta; j.tempos.push(t); j.melhorVolta = Math.min(j.melhorVolta || 1e9, t); j.setoresAntes = j.setores; if (j.volta < p.voltas) { j.setores = []; j.tVolta = 0; } j.volta++; j.eventos.push({ tipo: 'volta', n: j.volta - 1, tempo: t, falta: p.voltas - j.volta + 1 }); } }
  }
  for (const c of j.corredores) if (!c.chegou && !c.remoto && c.s >= j.pista.chegada) cruzar(j, c, j.t);
  const L = [...j.corredores].sort((a, b) => (a.chegou && b.chegou ? a.chegou - b.chegou : a.chegou ? -1 : b.chegou ? 1 : b.s - a.s)); L.forEach((c, i) => { if (c === j && c.lugar !== i + 1) j.eventos.push({ tipo: 'lugar', de: c.lugar, para: i + 1 }); c.lugar = i + 1; }); j.ordem = L;
  const p = L[0]; if (!j.encerrou && p.chegou && (L.every((c) => c.chegou) || j.t > p.chegou + K.espera)) { j.encerrou = true; j.eventos.push({ tipo: 'encerrou' }); }
}
export function cruzar(j, c, t) { if (c.chegou) return; c.chegou = t; j.chegaram++; c.item = null; c.sorteio = c.rajada = 0; j.eventos.push({ tipo: 'chegada', id: c.id, meu: c === j }); avisarRede(j, c, 7, { s: 0, x: 0, dono: c.id, alvo: Math.round(t * 100) }); }

// ---------- quem dirige os bots (e o seu carro, depois da chegada) ----------
const LUGARES = 15;
export function pilotar(j, c, dt) {
  const v = c.v, p = j.pista, e = c.e || (c.e = { ...PARADO }), kA = curvatura(c.s + v * 0.35); c.pensa -= dt;
  if (c.pensa <= 0 || !c.plano) {
    c.pensa = 0.07; const longe = Math.max(16, v * 0.8), iA = ilha(c.s + longe), M = meia(c.s + longe) - 0.5, prox = p.ilhas.find((i) => i.fim > c.s + 20);
    // na rua que se divide: quem não tem nada na mão vai pela das caixas; quem já tem, muitas vezes pela do nitro
    if (prox && prox.ini - c.s < 230) { if (c.ilhaVista !== prox) { c.ilhaVista = prox; c.ladoIlha = (c.item ? j.sorte() < 0.35 : j.sorte() < 0.72) ? prox.bom : -prox.bom; } if (ilha(c.s) > 1.2) c.ladoIlha = Math.sign(c.x) || 1; } else c.ladoIlha = null;
    const lado = c.ladoIlha, dentro = iA > 0.6 ? iA + 1.7 : 0, de = lado > 0 ? Math.max(dentro, 0.4) : -M, ate = lado < 0 ? -Math.max(dentro, 0.4) : M, meio = (de + ate) / 2, larg = (ate - de) / 2;
    let quer = meio + c.linha * larg * 0.8; const kF = curvatura(c.s + v * 1.1); if (Math.abs(kF) > 0.0008) quer += (meio + Math.sign(kF) * larg * 0.86 - quer) * Math.min(0.8, Math.abs(kF) * 170); // por dentro da curva o caminho é mais curto
    if (!c.item && !c.chegou) { let m = 1e9; for (const q of j.caixas) { const d = q.s - c.s; if (d > 10 && d < 60 + v * 2 && q.volta < j.t + d / Math.max(20, v) && q.x > de - 1 && q.x < ate + 1) { const w = Math.abs(q.x - c.x) + d * 0.05; if (w < m) { m = w; quer = q.x; } } } }
    if (c.nitro < 0.7) for (const g of j.galoes) { const d = g.s - c.s; if (d > 10 && d < 20 + v * 2 && g.volta < j.t && Math.abs(g.x - c.x) < d * 0.09 && g.x > de && g.x < ate) quer = g.x; }
    const N = (d) => d > -8 && d < 24 + v * 2.1, coisas = []; for (const b of j.buracos) if (N(b.s - c.s)) coisas.push({ s: b.s, x: b.x, l: b.r + 0.1, v: 0, c: 0.6 }); for (const t of j.tambores) if (N(t.s - c.s)) coisas.push({ s: t.s, x: t.x, l: 0.7, v: 0, c: 0.4 }); for (const t of j.tanques) if (N(t.s - c.s)) coisas.push(t); for (const t of j.tiros) if (!t.v && N(t.s - c.s)) coisas.push({ s: t.s, x: t.x, l: t.tipo === 'oleo' ? 1.3 : 1.6, v: 0, c: 0.5 });
    for (const t of j.transito) if (N(t.s - c.s)) coisas.push(t); for (const o of j.corredores) if (o !== c && N(o.s - c.s) && o.s > c.s - 5) coisas.push(o);
    let meta = null; if (c.forca < 0.45 && !c.chegou) { const m = centroDoBox(c.s + 150), d = m - c.s; if (d > -3 && d < 330 && c.box.feito !== m) meta = m; } c.meta = meta; if (meta) quer = 5.7 + largo(meta);
    const postos = Array.from({ length: LUGARES }, (_, i) => de + ((ate - de) * i) / (LUGARES - 1)); c.plano = tracado(c, limitar(quer, de, ate), coisas, 16, postos);
    // freia antes da curva: calcula a maior velocidade em que os pneus ainda seguram cada pedaço da rua à frente
    let teto = Infinity; const A = 18.5 * (1 - 0.27 * j.molhado) * (1 - 0.2 * c.gasto) * c.mao; for (let d = 0; d < 170; d += 14) { const k = Math.abs(curvatura(c.s + d)); if (k > 0.0012) teto = Math.min(teto, velocidadeSegura(d, Math.sqrt(A / k), 13)); } c.tetoCurva = teto;
    c.quieto = !coisas.some((o) => o.s > c.s && Math.abs(o.x - c.x) < 3 && o.s - c.s < 24 + (v - (o.v || 0)) * 1.6);
    e.item = !c.chegou && c.item && decidirItem(j, c);
  }
  let teto = Math.min(c.plano.teto, c.tetoCurva); if (c.meta) teto = Math.min(teto, velocidadeSegura(c.meta - c.s - 1, 0, 11), c.meta - c.s < BOX.meio + 20 ? BOX.limite - 2 : 99); if (c.chegou) teto = Math.min(teto, c.s > p.chegada + 700 ? 0 : 24);
  // o bot que abriu muito de todas as pessoas alivia o pé; o que ficou para trás anda tudo o que sabe
  if (c.bot) { let m = -1e9; for (const o of j.corredores) if (!o.bot && o.s > m) m = o.s; c.frente = c.s - m; const alivia = limitar(c.frente / 260, 0, 1); teto = Math.min(teto, (39 + 23 * c.nota) * (1 - 0.3 * alivia) + (c.frente < -150 ? 4 : 0) + (c.usaNitro ? 20 : 0)); }
  const vl = limitar((c.plano.x - c.x) * 2.1 - c.vx * 0.25 + rumoDaFaixa(c.x, c.s) * v * 0.25, -12, 12), f = Math.abs(kA) * v * v; e.dir = limitar(vl / Math.max(4, Math.min(CARRO.lado, v * FISICA.vira)) + Math.sign(kA) * limitar(f * 0.017, 0, 0.6), -1, 1);
  e.freio = v > teto + 1.5 && v > 1; e.acel = !e.freio && v < teto - 0.3; if (c.meta && Math.abs(c.meta - c.s) < 3 && v < 2) e.acel = e.freio = false;
  if (c.nitro > (c.frente > 100 ? 2 : 0.5) && c.quieto && c.tetoCurva > 78 && (!c.bot || c.nota > 0.3)) c.usaNitro = true; if (c.nitro < 0.1 || c.tetoCurva < 66 || c.frente > 160 || !c.quieto) c.usaNitro = false; e.nitro = !!c.usaNitro && !c.chegou && v > 24; return e;
}
function decidirItem(j, c) {
  c.esperaItem = (c.esperaItem || 0) - 0.07; if (c.esperaItem > 0) return false; const f = vizinho(j, c, 1, 210), a = vizinho(j, c, -1, 60), i = c.item;
  if (i === 'foguete') return !!f && f.s - c.s > 14 && Math.sign(f.x) * ilha(f.s) === Math.sign(c.x) * ilha(c.s) * (ilha(f.s) ? 1 : 0) + 0 && !f.imune || (!!f && !ilha(f.s) && f.s - c.s > 14);
  if (i === 'tiros') return !!f && f.s - c.s < 75 && f.s - c.s > 8 && Math.abs(f.x - c.x) < 1.5; if (i === 'bomba' || i === 'oleo') return !!a && c.s - a.s > 9 && Math.abs(a.x - c.x) < 2.6; if (i === 'escudo') return j.tiros.some((t) => t.alvo === c.id) || j.sorte() < 0.012; return Math.abs(curvatura(c.s + 60)) < 0.002 && c.v > 25;
}

// ---------- carros que outro aparelho dirige ----------
/** Guarda o que chegou da rede: s, x, v, vx, giro, altura e os sinais do carro. */
export function receberCarro(j, c, d) { c.rede = { ...d, t: 0 }; if (Math.abs(d.s - c.s) > 45 || !c.viu) { c.s = d.s; c.x = d.x; c.v = d.v; } c.viu = true; Object.assign(c, { forca: d.forca, freando: d.freando, usandoNitro: d.nitro, acelerando: d.acel, escudo: d.escudo ? 1 : 0, fantasma: d.fantasma ? 0.3 : 0, item: d.item ? 'x' : null }); if (d.tombo && !c.tombo) c.tombo = { tipo: d.tombo === 2 ? 'capota' : 'roda', t: 0, dura: d.tombo === 2 ? K.tomba : K.rodopia, lado: d.lado || 1 }; if (!d.tombo && c.tombo && c.tombo.t > 0.5) { c.tombo = null; c.roda = c.capota = 0; } }
function andarRemoto(j, c, dt) {
  const r = c.rede; if (!r) return; r.t += dt; const h = Math.min(r.t, 0.8), anda = r.v * atalho(c.x, c.s), s = r.s + anda * h, x = r.x + (r.vx + (r.tombo ? 0 : 0)) * Math.min(h, 0.35); c.v = perto(c.v, r.v, 10, dt); c.vx = r.vx; const s0 = c.s;
  c.s += anda * dt * (r.t < 0.8 ? 1 : 0); c.s = perto(c.s, s, 6, dt); c.x = perto(c.x, x, 9, dt); c.giro = perto(c.giro, r.giro, 10, dt); c.ar = perto(c.ar, r.ar, 12, dt); if (c.s < s0 && r.v > 2) c.s = s0; c.esterco = limitar(-c.giro * 0.6, -0.3, 0.3); c.motor.rpm = 3000 + c.v * 40; c.deriva = r.tombo === 1 ? 0.8 : 0;
  if (c.tombo) { const q = c.tombo, k = Math.min(1, (q.t += dt) / q.dura), e = 1 - (1 - k) ** 2; if (q.tipo === 'roda') c.roda = q.lado * e * Math.PI * 4; else c.capota = q.lado * Math.min(1, e * 1.25) * Math.PI * 2; if (k >= 1) { c.tombo = null; c.roda = c.capota = 0; } }
}
/** Acontecimentos que os outros aparelhos precisam saber. tipo: 1 foguete, 2 tiro, 3 bomba, 4 óleo, 5 acertou, 6 defendeu, 7 chegou. */
function avisarRede(j, c, tipo, t) { if (j.rede && !c.remoto) j.rede.push([tipo, c.id, Math.round(t.s * 10), Math.round(t.x * 100), tipo === 5 || tipo === 6 ? t.dono : t.alvo ?? -1, tipo === 5 ? ['tiro', 'foguete', 'bomba', 'oleo'].indexOf(t.tipo) : Math.round((t.v || 0) * 10)]); }
/** Refaz aqui o que aconteceu em outro aparelho. */
export function receberAcontecimento(j, [tipo, de, s, x, alvo, v]) {
  const c = j.corredores[de]; if (!c || !c.remoto) return; s /= 10; x /= 100;
  if (tipo <= 2) novoTiro(j, { tipo: tipo === 1 ? 'foguete' : 'tiro', dono: de, s, x, y: 0.7, v: v / 10, vx: 0, alvo, vida: tipo === 1 ? ARMA.foguete.vida : ARMA.tiros.vida }); else if (tipo <= 4) novoTiro(j, { tipo: tipo === 3 ? 'bomba' : 'oleo', dono: de, s, x, y: 0, v: 0, vx: 0, alvo: -1, vida: ARMA[tipo === 3 ? 'bomba' : 'oleo'].vida });
  else if (tipo === 5 || tipo === 6) { const arma = ['tiro', 'foguete', 'bomba', 'oleo'][v] || 'tiro'; for (const t of j.tiros) if (t.tipo !== 'oleo' && Math.abs(t.s - c.s) < 9 && Math.abs(t.x - c.x) < 3) t.fim = true; if (arma !== 'oleo') j.eventos.push({ tipo: 'explosao', s: c.s, x: c.x, forca: tipo === 6 ? 0.3 : arma === 'bomba' ? 0.8 : 0.45, motivo: arma }); j.eventos.push(tipo === 5 ? { tipo: 'acertou', id: de, dono: alvo, arma, meu: false, fui: alvo === j.id } : { tipo: 'defendeu', id: de, dono: alvo, meu: false }); }
  else if (tipo === 7 && alvo > 0) cruzar(j, c, alvo / 100);
}
export { limiteDaBatida, pista };
