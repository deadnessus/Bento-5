// Quem dirige os outros carros: o trânsito e a polícia. Arquivo puro, como jogo.js.
// A rua é reta, então o "traçado ideal" aqui é o caminho mais curto e rápido por entre os carros e os buracos: abre antes,
// passa rente e volta. Se não há caminho, o motorista calcula quantos metros precisa para frear e freia antes.
import { PISTA, CARRO, POLICIA, NITRO, FISICA, SALTO } from './config.js';
import { altura, inclinacao } from './pista.js';

const limitar = (v, a, b) => (v < a ? a : v > b ? b : v);
const perto = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const BORDA = PISTA.meia - 0.35, POSTOS = Array.from({ length: 17 }, (_, i) => -BORDA + (i * 2 * BORDA) / 16);

/** Sobe, decola e cai: vale para todos os carros. Devolve a força do pouso (0 se não pousou agora). */
export function voar(c, dt, s0) {
  const chao = altura(c.s), y = altura(s0) + c.ar + c.vy * dt - (SALTO.gravidade / 2) * dt * dt, ladeira = c.v * inclinacao(c.s);
  c.vy -= SALTO.gravidade * dt;
  if (y > chao) { c.ar = y - chao; return 0; }
  const forca = c.ar > 0 ? ladeira - c.vy : 0; c.ar = 0; c.vy = ladeira; return forca;
}
export const noAr = (c) => c.ar > 0.12;

/** Metros para baixar de v até alvo, freando com a (m/s²). */
export const distanciaDeFrear = (v, alvo, a) => (v > alvo ? (v * v - alvo * alvo) / (2 * a) : 0);
/** A maior velocidade agora que ainda dá tempo de chegar a "alvo" daqui a d metros. */
export const velocidadeSegura = (d, alvo, a) => Math.sqrt(alvo * alvo + 2 * a * Math.max(0, d));

/**
 * O traçado: escolhe para onde ir e a que velocidade. c: o carro; quer: onde ele gostaria de estar; coisas: { s, x, v, l, c, mole } (mole: cone, dá para atropelar).
 * Devolve { x, teto, livre }: teto é a velocidade que ainda permite frear a tempo.
 */
export function tracado(c, quer, coisas, freio = 20, postos = POSTOS) {
  let melhor = c.x, menor = Infinity, livre = true;
  const vistos = []; for (const o of coisas) { const d = o.s - c.s; if (o !== c && d > -(o.c || 0) - c.c - 1 && d < 14 + c.v * 1.9) vistos.push([o, d - (o.c || 0) - c.c, (o.l || 0) + c.l + 0.35]); }
  const de = postos[0] - 0.01, ate = postos[postos.length - 1] + 0.01; for (const x of [quer, c.x, ...postos]) { // postos: os lugares da rua que ele pode escolher, da esquerda para a direita
    if (x < de || x > ate) continue; let custo = Math.abs(x - quer) + Math.abs(x - c.x) * 0.35, bate = false, pior = 0;
    for (const [o, d, l] of vistos) {
      const dv = c.v - (o.v || 0), t = d <= 0 ? 0 : dv > 0.5 ? d / dv : 99; if (t > 3.5) continue;
      const passa = Math.abs(o.x - x), meio = (o.x - c.x) * (o.x - x) < 0; // meio: teria que atravessar a frente dele
      if (passa < l) { pior = Math.max(pior, 26 / (0.35 + t)); bate ||= t < 2.2 && !o.mole; } else if (meio && t < Math.abs(x - c.x) / 7) pior = Math.max(pior, 45);
    }
    custo += pior; if (custo < menor) { menor = custo; melhor = x; livre = !bate; }
  }
  let teto = Infinity; // freada preditiva: só para o que está mesmo no caminho até o ponto escolhido
  for (const [o, d, l] of vistos) { if (o.mole) continue; const dx = Math.abs(o.x - c.x), sai = Math.max(0, l - dx) / 6.5, dv = c.v - (o.v || 0); if (dx < l && (!livre || (dv > 0 && d < dv * sai + 1.5))) teto = Math.min(teto, velocidadeSegura(d - 2, o.v || 0, freio)); }
  return { x: melhor, teto, livre };
}

// ---------- trânsito ----------
/** Escolhe a velocidade e a faixa de um carro do trânsito: freia antes, ultrapassa pela faixa livre e desvia de buraco e tambor. */
export function dirigirTransito(j, c, dt, perigos) {
  let alvo = c.batido > 0 ? c.alvo * 0.3 : c.alvo, atras = null;
  for (const o of j.transito) if (o !== c && Math.abs(o.x - c.x) < 1.9 && o.s > c.s) {
    const d = o.s - c.s - c.c - o.c; if (d > 60) continue; alvo = Math.min(alvo, velocidadeSegura(d - 6, o.v * 0.96, 4)); if (d < 34 && o.v < c.alvo - 1.5) atras = o;
  }
  let foge = null; for (const p of perigos) { const d = p.s - c.s; if (d > 0 && d < 12 + c.v * 2.4 && Math.abs(p.x - c.x) < p.l + c.l + 0.25) foge = p; }
  c.troca = Math.max(0, (c.troca || 0) - dt);
  if (!c.batido && !c.troca && (atras || foge)) {
    c.troca = foge ? 0.25 : 1.2; const f = c.faixa, livre = (k) => k >= 0 && k < 4 && !perigos.some((p) => Math.abs(p.x - PISTA.faixas[k]) < 1.9 && p.s > c.s && p.s < c.s + 90)
      && !j.transito.some((o) => o !== c && (o.faixa === k || Math.abs(o.x - PISTA.faixas[k]) < 1.8) && o.s > c.s - 17 - o.c && o.s < c.s + 26 + o.c)
      && !(Math.abs(j.x - PISTA.faixas[k]) < 2.6 && j.s < c.s + 8 && j.s > c.s - 10 - Math.max(0, j.v - c.v) * 2.4); // olha o retrovisor antes de mudar
    const ops = [f - 1, f + 1].filter(livre); if (ops.length) { c.faixa = ops.length > 1 && j.sorte() < 0.5 ? ops[1] : ops[0]; c.troca = 5; } else if (foge) alvo = Math.min(alvo, velocidadeSegura(foge.s - c.s - c.c - 4, 3, 6));
  }
  return alvo;
}

// ---------- polícia ----------
/** Quanto mais longe você foge, mais rápida a polícia fica. */
export const velocidadeDaPolicia = (metros) => Math.min(POLICIA.vMax, POLICIA.v0 + (POLICIA.porKm * metros) / 1000);

export function despistar(j, p, motivo) {
  p.fora = true; p.rodopio = (j.sorte() < 0.5 ? -1 : 1) * (3 + j.sorte() * 3); p.v *= 0.7;
  j.despistadas++; j.esperaViatura = POLICIA.voltaDepois; j.eventos.push({ tipo: 'despistou', motivo, s: p.s, x: p.x });
}

export function andarPolicia(j, dt, r, coisas) {
  const base = j.vPolicia = velocidadeDaPolicia(j.s - j.s0), ativas = j.policias.filter((p) => !p.fora).sort((a, b) => b.s - a.s);
  const calma = j.amarela && j.s > j.amarela.ini && j.s < j.amarela.fim, some = j.box.esconde > 0; // bandeira amarela: ninguém ataca. No box: a polícia procura você lá atrás
  const aperto = j.v > 10 && coisas.filter((c) => c.s > j.s - 9 && c.s < j.s + 22 + j.v * 0.55 && Math.abs(c.x - j.x) < 5.4).length > 1; // cercado de carros, ninguém dá o bote: tem que haver por onde desviar
  j.proxBote -= dt; const atacando = ativas.some((p) => p.modo === 'bote' || p.modo === 'frente');
  for (const p of j.policias) {
    p.giroV += (-p.giro * 40 - p.giroV * 6) * dt; p.giro += p.giroV * dt;
    if (p.fora) {
      p.v = Math.max(0, p.v - 22 * dt); p.vx = perto(p.vx, 0, 1.5, dt); p.x = limitar(p.x + p.vx * dt, -PISTA.meia, PISTA.meia);
      const s0 = p.s; p.s += p.v * dt; voar(p, dt, s0); p.giro += p.rodopio * dt; p.rodopio = perto(p.rodopio, 0, 1.3, dt); continue;
    }
    const ds = p.s - j.s, dx = p.x - j.x, pos = ativas.indexOf(p), parado = j.v < 10; p.tempo += dt;
    // o vácuo: colada atrás de outro carro, a viatura também corre mais
    p.vacuo = [...ativas, ...j.transito].some((o) => { const d = o.s - o.c - p.s - p.c; return o !== p && d > 0 && d < FISICA.vacuoAte && Math.abs(o.x - p.x) < 1.15; });
    const teto = (base + limitar((-ds - POLICIA.longe) * POLICIA.puxa, 0, POLICIA.puxaMax) + (p.vacuo ? 3 : 0)) * (1 - 0.30 * Math.max(0, inclinacao(p.s)));
    let alvoS = (some ? -92 : calma ? -24 : -POLICIA.segue) - pos * POLICIA.entre, alvoX = pos ? PISTA.faixas[(p.id + pos) % 4] : j.x + p.lado * 1.2, quer, lado = 8;

    if (p.modo === 'atras' && !atacando && !aperto && !j.descanso && !calma && !some && j.proxBote <= 0 && ds > -26 && ds < -5 && (parado || teto + 6 > j.v + 3)) {
      p.modo = 'bote'; p.tempo = 0; j.proxBote = r.bote * (0.8 + 0.4 * j.sorte()); if (!parado) j.eventos.push({ tipo: 'bote', lado: Math.abs(dx) > 1 ? Math.sign(dx) : 0 });
    } else if (p.modo === 'atras' && ds > -4.5) p.modo = 'volta'; // foi ultrapassada sem querer: sai de perto
    if (some && (p.modo === 'bote' || p.modo === 'frente')) p.modo = 'volta';
    if (p.modo === 'bote') {
      quer = Math.min(j.v + POLICIA.boteV, Math.max(teto + 6, 16)); alvoX = j.x; lado = parado ? 7 : ds > -8.5 ? 0.9 : ds > -12 ? POLICIA.boteMira : 6; // de perto, já não dá tempo de corrigir a mira: é a hora de desviar
      if (ds > (parado ? 9 : 1.5) || (p.tempo > POLICIA.boteTempo + (parado ? 9 : 0) && ds < -7)) { // passou do lado: errou o bote
        const errou = ds > -3; p.tempo = 0; p.modo = errou && j.sorte() < r.defende ? 'frente' : 'volta'; if (errou && !parado) { j.dribles++; j.nitro = Math.min(1, j.nitro + NITRO.ganhaDrible); j.eventos.push({ tipo: 'drible', lado: Math.sign(dx) || 1 }); }
      }
    } else if (p.modo === 'frente') { // defesa: fica na frente, fechando a passagem devagar
      alvoS = p.tempo < 2 ? 21 : 15; alvoX = ds > 9 ? j.x : p.x + (Math.abs(dx) < 2.7 ? (dx >= 0 ? 1 : -1) * 3 : 0); lado = ds > 9 ? 2.1 : 6; if (p.tempo > 5) { p.tempo = 0; p.modo = 'volta'; }
    } else if (p.modo === 'volta') {
      if (ds > -6 && ds < 7) { alvoX = j.x + (dx >= 0 ? 1 : -1) * 3.1; if (Math.abs(alvoX) > BORDA) alvoX = limitar(alvoX, -BORDA, BORDA); } else alvoX = p.x;
      if (ds < -POLICIA.segue + 2) { p.modo = 'atras'; p.lado = j.sorte() < 0.5 ? -1 : 1; }
    }
    if (quer === undefined) quer = limitar(j.v + (alvoS - ds) * 1.1, p.modo === 'volta' ? 0 : 0, teto);
    if (p.modo === 'volta' && some && ds > -POLICIA.segue) quer = ds > 0 ? 0 : 4; else if (p.modo === 'volta') quer = ds > 8 ? j.v - 9 : ds > -9 ? j.v - 10 : quer;
    alvoX = limitar(alvoX, -BORDA, BORDA);

    // sensores e traçado. Fora do bote, o próprio jogador também é um carro para não encostar.
    p.pensa -= dt; if (p.pensa <= 0) {
      p.pensa = 0.09; const ve = p.modo === 'bote' ? coisas : [...coisas, { s: j.s, x: j.x, v: j.v, c: CARRO.meioComp + 2.5, l: CARRO.meiaLarg + 0.4 }];
      p.plano = tracado(p, alvoX, [...ve, ...ativas.filter((o) => o !== p)], POLICIA.trava);
    }
    const plano = p.plano; quer = Math.min(quer, plano.teto); if (p.modo === 'bote' && Math.abs(plano.x - alvoX) < 0.5) plano.x = alvoX;
    p.freando = p.v > quer + 2; p.v = Math.max(0, p.v + limitar(quer - p.v, -POLICIA.trava * dt, 19 * dt));
    p.vx = perto(p.vx, limitar((plano.x - p.x) * 3, -lado, lado) * limitar(p.v / 14, 0, 1), 7, dt); p.x = limitar(p.x + p.vx * dt, -PISTA.meia, PISTA.meia);
    const s0 = p.s; p.s += p.v * dt; voar(p, dt, s0);

    for (const c of j.transito) {
      const fs = c.c + p.c - Math.abs(c.s - p.s), fx = c.l + p.l - Math.abs(c.x - p.x); if (fs <= 0 || fx <= 0.12) continue; const dv = Math.abs(p.v - c.v);
      if (fs < fx * 2.2 && dv > 13) { despistar(j, p, 'transito'); c.batido = 1.5; c.v += dv * 0.4; c.giroV += 1; break; }
      p.x -= Math.sign(c.x - p.x || 1) * fx * 0.6; p.v = Math.min(p.v, Math.max(c.v, p.v * 0.96));
    }
  }
}

