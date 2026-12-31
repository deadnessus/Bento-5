// Regras da fuga. Arquivo puro: não usa tela, som nem three.js, para poder ser testado com "npm test".
import { PISTA, CARRO, NITRO, POLICIA, TRAFEGO, BLOQUEIO, GALAO, TIPOS } from './config.js';

const limitar = (v, a, b) => (v < a ? a : v > b ? b : v);
const perto = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export function sorteador(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function criarJogo(semente = 1) {
  const sorte = sorteador(semente);
  const j = {
    sorte, t: 0, fim: false, nivel: 1,
    s: 0, x: 1.75, v: 34, vx: 0, giro: 0, giroV: 0, freando: false, acelerando: false,
    nitro: 0.6, usandoNitro: false, cerco: 0, protegido: 0, raspando: 0,
    vTopo: 34, despistadas: 0, finos: 0, batidas: 0,
    policias: [], transito: [], bloqueios: [], galoes: [], eventos: [],
    proxBloqueio: 0, proxGalao: 300, esperaViatura: 0, contaId: 0,
    helicoptero: false,
  };
  for (let i = 0; i < 4; i++) porTransito(j, 110 + i * 45);
  porViatura(j, -48);
  return j;
}

export const nivelDe = (t) => POLICIA.niveis.findIndex((n) => t < n.ate) + 1;
const regra = (j) => POLICIA.niveis[j.nivel - 1];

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
    vx: 0, giro: 0, giroV: 0, batido: 0, freando: false, passou: false, ...TIPOS[tipo],
  });
  return true;
}

function porViatura(j, atras) {
  const faixa = Math.floor(j.sorte() * 4);
  j.policias.push({
    id: ++j.contaId, s: j.s + atras, x: PISTA.faixas[faixa], v: Math.max(j.v, 30) + 6, vx: 0, giro: 0, giroV: 0,
    modo: 'atras', lado: j.sorte() < 0.5 ? -1 : 1, pensa: 1 + j.sorte() * 2, tonta: 0, fora: false, freando: false, toque: 0,
    fase: j.sorte() * 6, ...TIPOS.policia,
  });
}

/** Anda o jogo dt segundos. ent = { dir: -1..1, acel, freio, nitro } */
export function passo(j, dt, ent) {
  if (j.fim) return j;
  j.t += dt;
  const nivel = nivelDe(j.t);
  if (nivel !== j.nivel) { j.nivel = nivel; j.eventos.push({ tipo: 'nivel', nivel }); }
  const r = regra(j);
  if (r.helicoptero && !j.helicoptero) { j.helicoptero = true; j.eventos.push({ tipo: 'helicoptero' }); }

  andarJogador(j, dt, ent);
  andarTransito(j, dt);
  andarPolicia(j, dt, r);
  bloqueios(j, r, dt);
  galoes(j);
  cerco(j, dt);
  return j;
}

function andarJogador(j, dt, ent) {
  j.protegido = Math.max(0, j.protegido - dt);
  j.raspando = Math.max(0, j.raspando - dt);
  const quer = ent.nitro && j.nitro > (j.usandoNitro ? 0 : NITRO.minimo);
  if (quer && !j.usandoNitro) j.eventos.push({ tipo: 'nitro' });
  j.usandoNitro = !!quer;
  if (quer) j.nitro = Math.max(0, j.nitro - NITRO.gasta * dt);
  else j.nitro = Math.min(1, j.nitro + NITRO.ganhaTempo * dt);

  const max = quer ? CARRO.vNitro : CARRO.vMax;
  j.freando = !!ent.freio; j.acelerando = (!!ent.acel || quer) && !ent.freio;
  if (ent.freio) j.v -= CARRO.freia * dt;
  else if (j.acelerando && j.v < max) j.v = Math.min(max, j.v + (quer ? CARRO.aceleraNitro : CARRO.acelera) * Math.pow(Math.max(0.04, 1 - j.v / (max * 1.03)), 0.6) * dt);
  else j.v -= (j.v > max ? 16 : CARRO.solta) * dt;
  j.v = Math.max(0, j.v);
  j.vTopo = Math.max(j.vTopo, j.v);

  // Devagar, o carro quase não anda para o lado; rápido, desliza mais.
  const lado = limitar(ent.dir || 0, -1, 1) * Math.min(CARRO.lado, j.v * 0.42);
  j.vx = perto(j.vx, lado, j.v > 50 ? 5.5 : 7.5, dt);
  j.x += j.vx * dt;
  j.giroV += (-j.giro * 60 - j.giroV * 9) * dt; // a batida gira o carro e ele volta sozinho
  j.giro += j.giroV * dt;
  if (Math.abs(j.x) > PISTA.meia) {
    const l = Math.sign(j.x);
    j.x = l * PISTA.meia;
    if (Math.abs(j.vx) > 5) j.eventos.push({ tipo: 'mureta', forca: Math.abs(j.vx), lado: l });
    j.vx = -j.vx * 0.25;
    j.v = Math.max(Math.min(j.v, 16), j.v - 16 * dt);
    j.raspando = 0.12; j.ladoRaspa = l;
  }
  j.s += j.v * dt;
}

function andarTransito(j, dt) {
  const quantos = TRAFEGO.base + TRAFEGO.porNivel * (j.nivel - 1);
  j.transito = j.transito.filter((c) => c.s > j.s - TRAFEGO.atras && c.s < j.s + TRAFEGO.frente + 160);
  const muro = j.bloqueios.find((b) => b.s > j.s);
  if (j.transito.filter((c) => c.s > j.s).length < quantos && !(muro && muro.s < j.s + 760)) {
    porTransito(j, TRAFEGO.frente + j.sorte() * 90);
  }
  for (const c of j.transito) {
    let alvo = c.batido > 0 ? c.alvo * 0.3 : c.alvo;
    for (const o of j.transito) { // não encosta em quem vai na frente
      if (o !== c && Math.abs(o.x - c.x) < 1.9 && o.s > c.s && o.s - c.s < c.c + o.c + 9) alvo = Math.min(alvo, o.v * 0.94);
    }
    c.batido = Math.max(0, c.batido - dt);
    c.freando = c.v > alvo + 1;
    c.v = perto(c.v, alvo, 1.6, dt);
    if (!c.batido) c.vx = limitar((PISTA.faixas[c.faixa] - c.x) * 1.4, -2, 2);
    else c.vx = perto(c.vx, 0, 1.8, dt);
    c.x = limitar(c.x + c.vx * dt, -PISTA.meia, PISTA.meia);
    c.giroV += (-c.giro * 26 - c.giroV * 5) * dt;
    c.giro += c.giroV * dt;
    c.s += c.v * dt;

    const ds = c.s - j.s, dx = c.x - j.x;
    const fs = c.c + CARRO.meioComp - Math.abs(ds), fx = c.l + CARRO.meiaLarg - Math.abs(dx);
    if (fs > 0 && fx > 0) baterNoTransito(j, c, ds, dx, fs, fx);
    else if (!c.passou && ds < 0 && ds > -c.c - 3) {
      c.passou = true;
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
  const dv = j.v - c.v;
  if (fs < fx * 2.2 && Math.abs(dv) > 1) {           // de frente ou de trás
    const forca = Math.abs(dv);
    if (ds > 0) {
      j.v = Math.max(3, c.v * 0.62 - forca * 0.12);
      c.v += forca * 0.45;
      j.s -= fs + 0.05;
    } else { c.v = Math.max(0, j.v * 0.8); c.s -= fs + 0.05; }
    c.batido = 1.6; c.giroV += (dx >= 0 ? 1 : -1) * forca * 0.05; c.vx = (dx >= 0 ? 1 : -1) * forca * 0.06;
    j.giroV += (dx >= 0 ? -1 : 1) * forca * 0.05;
    if (!j.protegido) { j.batidas++; j.eventos.push({ tipo: 'batida', forca, dx: Math.sign(dx) }); j.protegido = 0.5; }
  } else {                                            // de lado
    const l = Math.sign(dx) || 1;
    j.x -= l * fx * 0.6; c.x += l * fx * 0.5;
    const f = Math.abs(j.vx - c.vx);
    j.vx = -l * Math.max(2.5, f * 0.4); c.vx = l * Math.max(2, f * 0.45);
    c.batido = Math.max(c.batido, 0.5); c.giroV += l * 0.5;
    j.v *= 0.965;
    j.eventos.push({ tipo: 'raspao', forca: f, lado: l, ds });
  }
}

function andarPolicia(j, dt, r) {
  const ativas = j.policias.filter((p) => !p.fora);
  if (ativas.length < r.viaturas) {
    j.esperaViatura -= dt;
    if (j.esperaViatura <= 0) { porViatura(j, -75 - j.sorte() * 30); j.esperaViatura = 2.2; }
  }
  let ordem = 0;
  ativas.sort((a, b) => b.s - a.s);
  for (const p of j.policias) {
    p.toque = Math.max(0, p.toque - dt);
    p.giroV += (-p.giro * 40 - p.giroV * 6) * dt;
    p.giro += p.giroV * dt;
    if (p.fora) {
      p.v = Math.max(0, p.v - 22 * dt); p.vx = perto(p.vx, 0, 1.5, dt);
      p.x = limitar(p.x + p.vx * dt, -PISTA.meia, PISTA.meia); p.s += p.v * dt;
      p.giro += p.rodopio * dt; p.rodopio = perto(p.rodopio, 0, 1.3, dt);
      continue;
    }
    const ds = p.s - j.s;
    const pos = ordem++;
    p.pensa -= dt;
    if (p.pensa <= 0) { // de tempos em tempos escolhe o que fazer
      p.pensa = 1.6 + j.sorte() * 2.4;
      const q = j.sorte();
      if (ds > -13 && pos < 3) p.modo = q < r.frente ? 'frente' : q < 0.72 ? 'lado' : 'bate';
      else p.modo = 'atras';
      if (j.sorte() < 0.4) p.lado = -p.lado;
    }
    let alvoS = -6.5 - pos * 3.2, alvoX = j.x + (pos % 2 ? 1 : -1) * (pos > 0 ? 2.4 : 0.4);
    if (p.modo === 'lado') { alvoS = 0.2; alvoX = j.x + p.lado * 2.5; }
    if (p.modo === 'bate') { alvoS = 0.4; alvoX = Math.abs(ds) < 4 ? j.x : j.x + p.lado * 2.2; }
    if (p.modo === 'frente') { alvoS = 8.5; alvoX = ds > 5 ? j.x : j.x + p.lado * 2.6; }
    if (Math.abs(alvoX) > PISTA.meia) { p.lado = -p.lado; alvoX = limitar(alvoX, -PISTA.meia, PISTA.meia); }

    // Desvia do trânsito. De vez em quando se atrapalha, e aí o jogador escapa.
    for (const c of [...j.transito, ...bloqueados(j)]) {
      const d = c.s - p.s;
      if (d > 0 && d < 8 + (p.v - c.v) * 0.75 && Math.abs(c.x - p.x) < c.l + p.l + 0.5) {
        alvoX = c.x + (p.x >= c.x ? 1 : -1) * (c.l + p.l + 0.9);
        if (Math.abs(alvoX) > PISTA.meia) alvoX = c.x - Math.sign(alvoX) * (c.l + p.l + 0.9);
      }
    }
    for (const o of ativas) if (o !== p && Math.abs(o.s - p.s) < 5 && Math.abs(o.x - p.x) < 2.1) alvoX += (p.x >= o.x ? 1 : -1) * 1.4;

    const falta = alvoS - ds;
    const teto = CARRO.vMax + r.sobra + (falta > 35 ? POLICIA.arranque : falta > 16 ? POLICIA.arranque * 0.3 : 0);
    const quer = limitar(j.v + falta * 1.1, 0, teto);
    p.freando = p.v > quer + 2;
    p.v += limitar(quer - p.v, -26 * dt, 17 * dt);
    p.vx = perto(p.vx, limitar((alvoX - p.x) * 2.6, -8, 8) * limitar(p.v / 20, 0, 1), 6, dt);
    p.x = limitar(p.x + p.vx * dt, -PISTA.meia, PISTA.meia);
    p.s += p.v * dt;

    for (const c of j.transito) {
      const fs = c.c + p.c - Math.abs(c.s - p.s), fx = c.l + p.l - Math.abs(c.x - p.x);
      if (fs > 0 && fx > 0.12) {
        const dv = Math.abs(p.v - c.v);
        if (fs < fx * 2.2 && dv > 13) { despistar(j, p, 'transito'); c.batido = 1.5; c.v += dv * 0.4; c.giroV += 1; }
        else { p.x -= Math.sign(c.x - p.x || 1) * fx * 0.6; p.v = Math.min(p.v, Math.max(c.v, p.v * 0.96)); }
      }
    }
    if (!p.fora) encostar(j, p);
  }
  j.policias = j.policias.filter((p) => !(p.fora && p.s < j.s - 90) && p.s > j.s - 260);
}

function despistar(j, p, motivo) {
  p.fora = true; p.rodopio = (j.sorte() < 0.5 ? -1 : 1) * (3 + j.sorte() * 3); p.v *= 0.7;
  j.despistadas++; j.esperaViatura = POLICIA.voltaDepois;
  j.eventos.push({ tipo: 'despistou', motivo, s: p.s, x: p.x });
}

function encostar(j, p) {
  const ds = p.s - j.s, dx = p.x - j.x;
  const fs = p.c + CARRO.meioComp - Math.abs(ds), fx = p.l + CARRO.meiaLarg - Math.abs(dx);
  if (fs <= 0 || fx <= 0) return;
  const novo = p.toque <= 0;
  if (fs < fx * 1.6) {
    if (ds < 0) { p.s -= fs; if (p.v > j.v) { j.v = Math.min(CARRO.vNitro, j.v + 0.6); p.v = j.v - 2; j.giroV += (dx > 0 ? 1 : -1) * 0.5; } } // empurrão por trás
    else { const v = Math.min(j.v, p.v); j.s -= fs; j.v = v * 0.93; p.v = v + 3; }
  } else {
    const l = Math.sign(dx) || 1, f = j.vx * l - p.vx * l;
    j.x -= l * fx * 0.5; p.x += l * fx * 0.5;
    // Jogou a viatura na mureta com força: ela roda e fica para trás.
    if (j.vx * l > 6.5 && Math.abs(p.x) > PISTA.meia - 1.3 && Math.sign(p.x) === l) { despistar(j, p, 'mureta'); j.vx *= 0.4; return; }
    j.vx = -l * Math.max(2, Math.abs(f) * 0.35); p.vx = l * Math.max(3, Math.abs(f) * 0.6);
    j.v *= 0.985;
  }
  if (novo) {
    p.toque = 0.7; p.pensa = Math.min(p.pensa, 0.8);
    j.cerco += POLICIA.cercoBatida;
    j.eventos.push({ tipo: 'viatura', forca: 6 + Math.abs(j.vx - p.vx), lado: Math.sign(dx), ds });
  }
}

const bloqueados = (j) => j.bloqueios.flatMap((b) => (Math.abs(b.s - j.s) < 200 ? b.carros : []));

function bloqueios(j, r, dt) {
  if (r.bloqueio && !j.proxBloqueio) j.proxBloqueio = j.s + 150;
  if (j.proxBloqueio && j.s > j.proxBloqueio) {
    const s = j.s + BLOQUEIO.aparece;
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
        c.bateu = true;
        const forca = j.v;
        j.v *= 0.22; j.cerco += 0.28; j.batidas++; j.protegido = 0.6; j.giroV += (j.x > c.x ? 1 : -1) * 3;
        c.giroV = (j.x > c.x ? -1 : 1) * 3; c.vx = (c.x > j.x ? 1 : -1) * 6; c.v = forca * 0.3;
        j.eventos.push({ tipo: 'batida', forca, dx: Math.sign(c.x - j.x) });
      }
    }
  }
  for (const b of j.bloqueios) for (const c of b.carros) if (c.bateu && c.v > 0.1) { // desliza depois da batida
const k = Math.exp(-3 * dt); c.v *= k; c.vx *= k; c.giroV *= k; c.s += c.v * dt; c.x = limitar(c.x + c.vx * dt, -PISTA.meia, PISTA.meia); c.giro += c.giroV * dt;
  }
  j.bloqueios = j.bloqueios.filter((b) => b.s > j.s - 90);
}

function galoes(j) {
  if (j.s > j.proxGalao) {
    j.galoes.push({ s: j.s + 300, x: PISTA.faixas[Math.floor(j.sorte() * 4)] });
    j.proxGalao = j.s + GALAO.intervalo[0] + j.sorte() * (GALAO.intervalo[1] - GALAO.intervalo[0]);
  }
  j.galoes = j.galoes.filter((g) => {
    if (Math.abs(g.s - j.s) < 2.8 && Math.abs(g.x - j.x) < 1.7) {
      j.nitro = Math.min(1, j.nitro + NITRO.ganhaGalao);
      j.eventos.push({ tipo: 'galao' });
      return false;
    }
    return g.s > j.s - 30;
  });
}

function cerco(j, dt) {
  let n = 0, colada = Infinity;
  for (const p of j.policias) {
    if (p.fora) continue;
    const d = Math.hypot(p.s - j.s, (p.x - j.x) * 0.6);
    colada = Math.min(colada, d);
    if (d < POLICIA.perto) n++;
  }
  j.maisPerto = colada; j.emVolta = n;
  if (n > 0) {
    const devagar = j.v < 9 ? 6 : j.v < 25 ? 2.6 : j.v < 42 ? 1.4 : 1;
    j.cerco += (POLICIA.cercoBase + POLICIA.cercoPorViatura * n) * devagar * dt;
  } else j.cerco -= POLICIA.cercoAlivio * (j.helicoptero ? 0.75 : 1) * dt;
  j.cerco = limitar(j.cerco, 0, 1);
  if (j.cerco >= 1) { j.fim = true; j.eventos.push({ tipo: 'pego' }); }
}

/** 83.42 -> { min: '1', seg: '23', dec: '4' } */
export function partesDoTempo(t) {
  const d = Math.floor(t * 10 + 1e-6);
  return { min: String(Math.floor(d / 600)), seg: String(Math.floor(d / 10) % 60).padStart(2, '0'), dec: String(d % 10) };
}
export const textoDoTempo = (t) => { const p = partesDoTempo(t); return `${p.min}:${p.seg},${p.dec}`; };
