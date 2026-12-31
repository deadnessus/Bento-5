// A física do carro do jogador, roda por roda. Arquivo puro (só contas), para poder ser testado com "npm test".
// O que ela faz: motor turbo com curva de torque e 6 marchas, tração e autoblocante, ABS e controle de tração, resistência do
// ar, downforce, peso que passa de uma roda para a outra, temperatura de pneu e freio, e pneu que só segura até um limite.
import { CARRO, FISICA as K, SALTO, TRILHO } from './config.js';
import { inclinacao, curvatura, rumoDaFaixa, emBase, ilha } from './pista.js';

const limitar = (v, a, b) => (v < a ? a : v > b ? b : v);
const perto = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const G = 9.81, N0 = (K.massa * G) / 4, RAD = 60 / (2 * Math.PI);

// ---------- motor e câmbio ----------
/** Torque (0 a 1) em cada rotação: fraco embaixo, cheio no meio, cai perto do corte. */
export function curvaDeTorque(rpm) {
  const T = K.torque; if (rpm <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) if (rpm <= T[i][0]) { const [a, x] = T[i - 1], [b, y] = T[i]; return x + ((y - x) * (rpm - a)) / (b - a); }
  return T[T.length - 1][1];
}
/** Relação total da marcha (de 1 a 6): quantas voltas o motor dá para cada volta da roda. */
export const relacao = (m) => (K.corte / RAD) * K.raio / K.vMarcha[m - 1];
export const rotacao = (v, m) => (v / K.raio) * relacao(m) * RAD;
/** A velocidade em que cada marcha bate no corte de giro. */
export const vMaxDaMarcha = (m) => K.vMarcha[m - 1];

export function criarMotor(v = 0) { let m = 1; while (m < 6 && rotacao(v, m) > 5200) m++; return { marcha: m, rpm: Math.max(K.lenta, rotacao(v, m)), troca: 0, cortou: 0, manual: false, turbo: 0, re: false }; }

/** Pede para subir (+1) ou descer (-1) a marcha. Devolve falso se não der (a redução passaria do giro). */
export function trocarMarcha(mo, d, v) {
  const m = mo.marcha + d; if (m < 1 || m > 6 || mo.troca > 0) return false;
  if (d < 0 && rotacao(v, m) > K.corte * 1.03) return false;
  mo.marcha = m; mo.troca = K.tempoTroca; return true;
}

function andarMotor(j, dt, acel, u) {
  const mo = j.motor, B = K.turbo; mo.troca = Math.max(0, mo.troca - dt); mo.cortou = Math.max(0, mo.cortou - dt);
  const roda = rotacao(u, mo.marcha);
  if (!mo.manual && !mo.troca) { // automático: sobe perto da potência máxima e reduz quando o giro cai
    if (mo.marcha < 6 && roda > (acel ? K.sobe : K.sobeSolto)) trocarMarcha(mo, 1, u);
    else if (mo.marcha > 1 && rotacao(u, mo.marcha - 1) < (acel ? K.desce : K.desceSolto)) trocarMarcha(mo, -1, u);
  }
  const alvo = Math.max(acel && u < 6 ? 2600 : K.lenta, rotacao(u, mo.marcha) * (1 + 0.10 * j.patina)); // parado, a embreagem deixa o motor girar
  mo.rpm = perto(mo.rpm, alvo, mo.troca ? 16 : 30, dt);
  // o turbo demora a encher: precisa de giro e de pé embaixo
  const cheio = acel ? limitar((mo.rpm - B.de) / (B.ate - B.de), 0, 1) : 0; mo.turbo = perto(mo.turbo, cheio, 1 / (cheio > mo.turbo ? B.sobe : B.desce), dt);
  if (roda >= K.corte) mo.cortou = 0.05; // corte de giro: a marcha não passa daqui
  if (!acel || mo.troca || mo.cortou) return 0;
  return (K.forcaMotor * curvaDeTorque(Math.max(1500, roda)) * (B.sem + B.ganha * mo.turbo) * relacao(mo.marcha)) / K.raio;
}
/** Pressão do turbo no mostrador. */
export const psi = (mo) => mo.turbo * K.turbo.psi;

// ---------- pneu e chão ----------
/** O que tem embaixo de cada roda. acost: o tipo do acostamento daqui ('zebra', 'grama' ou 'brita'). */
export const superficie = (x, acost) => (Math.abs(x) < K.bordaDaPista ? 'asfalto' : acost);
/** O mesmo para as ruas da corrida: x de verdade, com a rua mais larga e o quarteirão do meio (a beira dele tem zebra). */
const chaoEm = (x, s, acost) => { const i = ilha(s); return i > 0.3 && Math.abs(x) < i + 0.35 ? 'zebra' : superficie(emBase(x, s), acost); };
export const tiraDe = (x) => limitar(Math.floor(x / TRILHO.larg + TRILHO.tiras / 2), 0, TRILHO.tiras - 1);
/** O asfalto no começo: limpo no meio, com pedrisco nas beiras. */
export const criarTrilho = () => Array.from({ length: TRILHO.tiras }, (_, i) => { const x = Math.abs((i - TRILHO.tiras / 2 + 0.5) * TRILHO.larg); return x > 6.9 ? -0.7 : x > 6 ? -0.3 : 0; });

// Força de um pneu: cresce com o ângulo, chega a um pico e depois cai (é aí que ele canta e escorrega).
const pneu = (alfa) => Math.sin(K.C * Math.atan(K.B * alfa));
export const PICO = Math.tan(Math.PI / (2 * K.C)) / K.B; // ângulo em que o pneu segura mais

/** Pneu frio ou quente demais segura menos. */
export const aderenciaDoCalor = (c) => 1 - K.pneuFrio * limitar((K.frioAte - c) / 45, 0, 1) - K.pneuQuente * limitar((c - K.quenteDe) / 40, 0, 1);
/** Quanto o freio ainda segura (1 = inteiro). */
export const forcaDoFreio = (c) => 1 - K.freioPerde * limitar((c - K.freioCansa) / (K.freioFim - K.freioCansa), 0, 1);
/** Quanto de aderência o conjunto tem agora, com a chuva e o desgaste (1 = pneu novo no seco). */
export const aderencia = (j) => (1 - K.perdeChuva * (j.molhado || 0)) * (1 - K.perdeGasto * (j.gasto || 0));

export function criarDinamica(op = {}) {
  return {
    tracao: K.tracao[op.tracao] === undefined ? 'traseira' : op.tracao, abs: op.abs !== false, ctrl: op.ctrl !== false, luzAbs: 0, luzCtrl: 0,
    patina: 0, deriva: 0, trava: 0, vibra: 0, ax: 0, ay: 0, susp: { p: 0, pv: 0, r: 0, rv: 0 }, esterco: 0, puxao: 0, gasto: 0, vacuo: false,
    rodas: ['asfalto', 'asfalto', 'asfalto', 'asfalto'], carga: [N0, N0, N0, N0], calor: [58, 58, 60, 60], freio: 120,
  };
}

/**
 * Anda a física dt segundos. j: { v, vx, giro, giroV, ... } (v para a frente, vx para o lado, giro positivo para a esquerda).
 * ent: { dir, acel, freio }, nitro: ligado, acost: tipo do acostamento.
 */
export function andarDinamica(j, dt, ent, nitro, acost) {
  j.luzAbs = Math.max(0, j.luzAbs - dt); j.luzCtrl = Math.max(0, j.luzCtrl - dt);
  j.puxao = ent.freio && Math.abs(ent.dir || 0) > 0.6 && j.v > 13 ? j.puxao + dt : 0; // freio com o volante virado por um instante solta a traseira
  // ré: parado, segurando o freio
  if (j.v <= 0.35 && ent.freio && !ent.acel && (j.forca ?? 1) > 0) { j.motor.re = true; }
  if (j.motor.re) {
    if (!ent.freio || ent.acel) { j.v = Math.min(0, j.v + 14 * dt); if (j.v >= 0) j.motor.re = false; } else j.v = Math.max(-K.re, j.v - 6 * dt);
    j.vx = perto(j.vx, 0, 8, dt); j.giroV = perto(j.giroV, -(ent.dir || 0) * j.v * 0.12 - j.giro * 2, 8, dt); j.giro = limitar(j.giro + j.giroV * dt, -0.6, 0.6); j.vx = -Math.sin(j.giro) * j.v; j.motor.rpm = perto(j.motor.rpm, 1200 + Math.abs(j.v) * 420, 8, dt); j.patina = j.deriva = j.trava = 0; return;
  }
  const n = 4, h = dt / n, v0 = j.v, x0 = j.vx; for (let i = 0; i < n; i++) passoFino(j, h, ent, nitro, acost);
  // a suspensão: uma mola que inclina a carroceria para trás na arrancada, para a frente na freada e para fora na curva
  const s = j.susp; j.ax = perto(j.ax, limitar((j.v - v0) / dt, -40, 40), 14, dt); j.ay = perto(j.ay, limitar((j.vx - x0) / dt, -40, 40), 14, dt);
  s.pv += ((j.ax - s.p) * K.mola - s.pv * K.amortece) * dt; s.p += s.pv * dt; s.rv += ((j.ay - s.r) * K.mola - s.rv * K.amortece) * dt; s.r += s.rv * dt;
  j.gasto = Math.min(1, j.gasto + dt * (K.gastaTempo * (j.v / 60) + K.gastaDeriva * Math.max(j.deriva, j.trava * 0.8, j.patina * 0.5)));
  // calor: o pneu esquenta rodando e escorregando; o freio, com a velocidade que ele tira. O vento e a chuva esfriam
  const frio = 0.035 + 0.05 * (j.molhado || 0); for (let i = 0; i < 4; i++) { const t = i > 1; j.calor[i] += dt * ((0.7 + 1.55 * Math.min(1, j.v / 45)) * (j.carga[i] / N0) * 0.9 + (t ? 26 : 9) * j.deriva + (t ? 15 : 4) * j.patina + 16 * j.trava - (j.calor[i] - 24) * frio * 1.15); }
  if (ent.freio) j.freio += dt * Math.min(330, j.v * Math.max(0, -j.ax) * 0.34); j.freio -= dt * (j.freio - 60) * (0.045 + 0.0016 * j.v);
}

function passoFino(j, dt, ent, nitro, acost) {
  const psi = -j.giro, om = -j.giroV, c = Math.cos(psi), s = Math.sin(psi), u = j.v * c + j.vx * s, w = j.vx * c - j.v * s, forca = j.forca ?? 1;
  const dir = limitar(ent.dir || 0, -1, 1), U = Math.max(Math.abs(u), 4), anda = (!!ent.acel || nitro) && !ent.freio && forca > 0;
  const curva = curvatura(j.s), abre = rumoDaFaixa(j.x, j.s), gira = curva * j.v, foge = Math.abs(curva) * j.v * j.v; // na curva a rua vira embaixo do carro: os pneus é que seguram
  const alvoL = dir * Math.min(CARRO.lado, j.v * K.vira) + abre * j.v, alvo = Math.atan2(alvoL, Math.max(j.v, 7));
  // direção: aponta para onde a pessoa pediu e contraesterça sozinha quando a traseira sai
  const max = K.estercoMin + (K.estercoMax - K.estercoMin) * Math.exp(-j.v / 16), beta = Math.atan2(w, U);
  j.esterco = perto(j.esterco, limitar(K.guia * (alvo - psi) - K.firme * om, -max, max) + limitar(beta, -0.5, 0.5), 26, dt);

  // carga em cada pneu (dianteiro esquerdo, dianteiro direito, traseiro esquerdo, traseiro direito)
  const peso = K.massa * G, df = K.downforce * j.v * j.v, lon = (K.massa * j.susp.p * K.altura) / (2 * (K.a + K.b)), lat = (K.massa * j.susp.r * K.altura) / (2 * K.bitola);
  const Nf = (peso * K.b) / (K.a + K.b) / 2 + df * 0.23, Nt = (peso * K.a) / (K.a + K.b) / 2 + df * 0.27, N = j.carga;
  N[0] = Math.max(150, Nf - lon + lat); N[1] = Math.max(150, Nf - lon - lat); N[2] = Math.max(150, Nt + lon + lat); N[3] = Math.max(150, Nt + lon - lat);

  const ad = K.aderencia * aderencia(j), mao = j.puxao > 0.22, seg = forcaDoFreio(j.freio), naFrente = K.tracao[j.tracao];
  let puxa = andarMotor(j, dt, anda, Math.max(0, u)) * (forca < 1 ? 0.45 + 0.55 * forca : 1), corpo = nitro ? K.nitro : 0;
  { const lim = (nitro ? CARRO.vNitro : j.vacuo ? CARRO.vVacuo : CARRO.vMax) * forca, k = limitar((lim - j.v) / 2.5, 0, 1); if (forca < 1) puxa *= k; if (nitro) { puxa *= k; corpo *= k; } if (j.v > lim + 0.5) corpo -= K.massa * 5; }
  if (!anda && !ent.freio) corpo -= K.massa * K.freioMotor * Math.min(1, j.motor.rpm / K.corte);
  let Fx = corpo, Fy = 0, M = 0, patina = 0, deriva = 0, vib = 0, trava = 0;
  for (let i = 0; i < 4; i++) {
    const tras = i > 1, lado = i % 2 ? 1 : -1, px = (lado * K.bitola) / 2, pz = tras ? -K.b : K.a, xr = j.x + px * c + pz * s, x = emBase(xr, j.s), sup = j.rodas[i] = chaoEm(xr, j.s, acost), S = K.superficies[sup], tr = j.trilho ? j.trilho[tiraDe(x)] : 0;
    const D = ad * S.adere * aderenciaDoCalor(j.calor[i]) * (sup === 'asfalto' ? 1 + tr * (tr > 0 ? TRILHO.gruda : TRILHO.escorrega) : 1) * N[i] * Math.pow(N[i] / N0, -0.12), alfa = (tras ? 0 : j.esterco) - Math.atan2(w + pz * (om + gira), U);
    // autoblocante: a roda com mais peso recebe mais força que a outra do mesmo eixo
    const o = i ^ 1, parte = 0.5 * (1 + (K.blocante * (N[i] - N[o])) / (N[i] + N[o]) * 2), eixo = tras ? 1 - naFrente : naFrente;
    let fx = puxa * eixo * parte, giraFalso = false; const quer = fx / D;
    if (fx > 0) { const lim = D * (j.ctrl ? 0.82 : 0.80); if (quer > (j.ctrl ? 0.82 : 0.96)) { fx = lim; if (j.ctrl) { if (quer > 0.95) j.luzCtrl = 0.25; } else { giraFalso = true; patina = Math.max(patina, limitar(quer - 0.7, 0, 1)); } } }
    let preso = false; if (ent.freio && j.v > 0.3) { const f = 1.45 * seg * (tras && mao ? 0.55 : 1); if (f > 0.96 && !(tras && mao)) { if (j.abs) { fx = -D * 0.95; if (j.v > 8) j.luzAbs = 0.2; } else { fx = -D * 0.80; preso = true; trava = 1; } } else fx = -D * Math.min(0.95, f); }
    let fy = D * pneu(alfa) * Math.sqrt(Math.max(0.05, 1 - (fx / D) ** 2 * (ent.freio && !(tras && mao) ? 0.62 : 1))); if (tras && mao) fy *= K.maoSolta; if (preso) fy *= 0.35; if (giraFalso) fy *= 0.62;
    fx -= Math.sign(u) * (K.massa / 4) * S.segura * Math.min(1, Math.abs(u) / 6); vib = Math.max(vib, S.vibra * Math.min(1, j.v / 16)); if (tras) deriva = Math.max(deriva, limitar((Math.abs(alfa) - PICO * 0.9) / 0.26, 0, 1));
    const cd = tras ? 1 : Math.cos(j.esterco), sd = tras ? 0 : Math.sin(j.esterco), bx = fx * cd - fy * sd, by = fy * cd + fx * sd; Fx += bx; Fy += by; M += pz * by - px * bx;
  }
  Fx -= K.arrasto * (j.vacuo ? 1 - K.vacuo : 1) * j.v * Math.hypot(j.v, j.vx); // o ar segura com o quadrado da velocidade
  j.patina = perto(j.patina, patina, 12, dt); j.deriva = perto(j.deriva, j.v > 8 ? deriva : 0, 14, dt); j.trava = perto(j.trava, trava && j.v > 6 ? 1 : 0, 14, dt); j.vibra = perto(j.vibra, vib, 12, dt);
  j.v = Math.max(0, j.v + ((Fx * c - Fy * s) / K.massa) * dt); j.vx += ((Fx * s + Fy * c) / K.massa - gira * j.v) * dt;
  let o = om + (M / K.inercia) * dt; o -= Math.max(0, Math.abs(psi) - 0.55) * Math.sign(psi) * 60 * dt; o *= Math.exp(-K.gira * dt); // não deixa rodar de vez
  if (Math.abs(dir) < 0.12) j.vx = perto(j.vx, abre * j.v, K.ajuda * aderencia(j) * (1 - limitar(foge / K.puxaNaCurva, 0, 0.85)), dt); // soltou o volante: o carro endireita sozinho
  if (forca <= 0) j.v = Math.max(0, j.v - 6 * dt); // motor quebrado ou tanque vazio: só rola até parar
  if (j.v < 5) { const k = 1 - j.v / 5; o = perto(o, psi * -3, 8 * k, dt); j.vx = perto(j.vx, Math.tan(psi) * j.v, 10 * k, dt); }
  j.giroV = -limitar(o, -6, 6); j.giro += j.giroV * dt; j.v -= SALTO.ladeira * inclinacao(j.s) * dt; j.v = limitar(j.v, 0, CARRO.vNitro);
}

/** Tem um carro logo à frente, na mesma linha? Atrás dele o ar está mais fino (vácuo). */
export const noVacuo = (eu, outros) => eu.v > 18 && (eu.ar || 0) < 0.3 && outros.some((o) => { const d = o.s - (o.c || 2.2) - eu.s - (eu.c || 2.2); return d > 0 && d < K.vacuoAte && Math.abs(o.x - eu.x) < 1.15; });
