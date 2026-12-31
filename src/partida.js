// A corrida em vários aparelhos ao mesmo tempo. Cada um dirige o próprio carro e conta para os outros onde ele está; os bots são
// dirigidos por um aparelho só, o do "maestro" (no começo, o dono da sala). A rua, as caixas e o trânsito não viajam: saem iguais
// da mesma semente e do mesmo relógio. Só contas, sem tela e sem internet: por isso dá para testar no Node.
import { receberCarro, receberAcontecimento } from './corrida.js';

export const ENTRE_ENVIOS = 0.11, N_CARRO = 9, N_FATO = 7, CABECA = 4; // segundos entre dois envios; quantos números tem cada carro e cada acontecimento
const SUMIU = 3000, FORA = 8000, FATOS = 14, ATRASO = 0.07;
const inteiro = (v) => Math.round(v) || 0;

/** Um carro em 9 números. */
export function fichaDoCarro(c) {
  const bits = (c.usandoNitro ? 1 : 0) | (c.acelerando ? 2 : 0) | (c.freando ? 4 : 0) | (c.escudo > 0 ? 8 : 0) | (c.fantasma > 0 ? 16 : 0) | (c.item ? 32 : 0) | (c.tombo?.tipo === 'roda' ? 64 : 0) | (c.tombo?.tipo === 'capota' ? 128 : 0) | ((c.tombo?.lado || 1) > 0 ? 256 : 0);
  return [c.id, inteiro(c.s * 10), inteiro(c.x * 100), inteiro(c.v * 10), inteiro(c.vx * 10), inteiro(c.giro * 1000), inteiro(Math.max(0, c.ar) * 100), inteiro(c.forca * 100), bits];
}
export function lerFicha(d, i) {
  const b = d[i + 8]; return { id: d[i], s: d[i + 1] / 10, x: d[i + 2] / 100, v: d[i + 3] / 10, vx: d[i + 4] / 10, giro: d[i + 5] / 1000, ar: d[i + 6] / 100, forca: d[i + 7] / 100, nitro: !!(b & 1), acel: !!(b & 2), freando: !!(b & 4), escudo: !!(b & 8), fantasma: !!(b & 16), item: !!(b & 32), tombo: b & 64 ? 1 : b & 128 ? 2 : 0, lado: b & 256 ? 1 : -1 };
}
/** Só passa lista de números de verdade, do tamanho certo. O que chega de outro aparelho nunca é confiável. */
export function conferir(d) {
  if (!Array.isArray(d) || d.length < CABECA || d.length > 420 || !d.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e7)) return false;
  const n = d[3]; return Number.isInteger(n) && n >= 0 && n <= 16 && (d.length - CABECA - n * N_CARRO) % N_FATO === 0 && d.length >= CABECA + n * N_CARRO;
}

export class Partida {
  /** lista: quem corre, na ordem combinada; eu: a minha posição nela; primeiro: o id do 1º deles no grid (os bots vêm antes). */
  constructor(lista, eu, primeiro, agora = 0) { Object.assign(this, { lista, eu, primeiro, epoca: 0, maestro: 0, falta: 0, seq: 0, fatos: [], chegadas: [], ultimo: lista.map(() => 0), visto: lista.map(() => agora + 5000), fora: new Set(), saiu: new Set(), antes: agora, voltei: 0 }); }
  idDe(k) { return this.primeiro + k; }
  vivo(k, agora) { return k === this.eu || (!this.saiu.has(k) && agora - this.visto[k] < SUMIU); }
  /** Quem dirige cada carro: eu o meu; cada pessoa o dela; o maestro os bots e os de quem saiu. */
  acertar(j) {
    for (const c of j.corredores) { if (c === j) continue; const k = c.id - this.primeiro, pessoa = k >= 0, longe = pessoa && this.fora.has(k), antes = c.remoto; c.bot = !pessoa || longe; c.remoto = c.bot ? this.maestro !== this.eu : true; if (antes && !c.remoto) { c.rede = null; c.plano = null; c.pensa = 0; c.linha ??= 0; c.nota = Math.min(c.nota, 0.7); } }
  }
  /** Chame a cada quadro. agora em ms. Devolve a lista de números para mandar, ou null se ainda não é hora. */
  passo(j, dt, agora) {
    if (agora - this.antes > 2500) { this.voltei = agora; for (let k = 0; k < this.lista.length; k++) this.visto[k] = agora; } this.antes = agora; // a aba estava escondida: espera ouvir os outros antes de falar
    let mudou = false; for (let k = 0; k < this.lista.length; k++) { if (k === this.eu) continue; const f = this.saiu.has(k) || agora - this.visto[k] > FORA; if (f !== this.fora.has(k)) { mudou = true; if (f) this.fora.add(k); else this.fora.delete(k); j.eventos.push({ tipo: f ? 'saiu' : 'reentrou', id: this.idDe(k) }); } }
    if (this.maestro !== this.eu && !this.vivo(this.maestro, agora)) { let k = 0; while (!this.vivo(k, agora)) k++; if (k === this.eu) { this.epoca++; this.maestro = k; mudou = true; } } // o maestro sumiu: assume o primeiro da lista que ainda está aqui
    if (mudou) this.acertar(j);
    for (const e of j.rede) { const f = [++this.seq, ...e.map(inteiro)]; if (e[0] === 7) this.chegadas.push(f); else { this.fatos.push(f); if (this.fatos.length > FATOS) this.fatos.shift(); } } j.rede.length = 0;
    this.falta -= dt; if (this.falta > 0 || (this.voltei && agora - this.voltei < 700)) return null; this.voltei = 0; this.falta = Math.max(0, this.falta + ENTRE_ENVIOS); return this.escrever(j);
  }
  escrever(j) {
    const L = [j, ...(this.maestro === this.eu ? j.corredores.filter((c) => c !== j && !c.remoto) : [])], F = [...this.chegadas.slice(-16), ...this.fatos].sort((a, b) => a[0] - b[0]);
    return [this.epoca, this.maestro, inteiro((j.largada > 0 ? -j.largada : j.t) * 100), L.length, ...L.flatMap(fichaDoCarro), ...F.flat()];
  }
  /** Chegou uma lista de números de "quem" (o nome dele na sala). */
  receber(j, quem, d, agora) {
    const k = this.lista.indexOf(quem); if (k < 0 || k === this.eu || !conferir(d)) return false; this.visto[k] = agora; this.saiu.delete(k); const [ep, maestro, t, n] = d;
    if (maestro >= 0 && maestro < this.lista.length && Number.isInteger(maestro) && (ep > this.epoca || (ep === this.epoca && maestro < this.maestro))) { this.epoca = ep; this.maestro = maestro; this.acertar(j); }
    const manda = k === this.maestro; if (manda) this.relogio(j, t / 100);
    for (let i = 0; i < n; i++) {
      const f = lerFicha(d, CABECA + i * N_CARRO), c = j.corredores[f.id]; if (!c || Math.abs(f.x) > 40 || f.v < -20 || f.v > 160) continue;
      if (c === j) { if (manda && this.voltei && f.s > j.s && !j.chegou) { Object.assign(j, { s: f.s, x: f.x, v: f.v }); this.voltei = 0; } continue; } // um bot guiou o meu carro enquanto eu estava fora
      if (f.id === this.idDe(k)) receberCarro(j, c, f); else if (manda && c.bot && c.remoto) receberCarro(j, c, f);
    }
    for (let i = CABECA + n * N_CARRO; i < d.length; i += N_FATO) { if (d[i] <= this.ultimo[k]) continue; this.ultimo[k] = d[i]; const de = d[i + 2], c = j.corredores[de]; if (c && (de === this.idDe(k) || c.bot)) receberAcontecimento(j, d.slice(i + 1, i + N_FATO)); }
    return true;
  }
  /** O relógio da corrida é o do maestro: o trânsito sai dele. */
  relogio(j, t) {
    if (t < 0) { if (j.largada > 0) { const q = -t - ATRASO; j.largada = Math.abs(q - j.largada) > 0.5 ? Math.max(0.01, q) : Math.max(0.01, j.largada + (q - j.largada) * 0.15); } return; }
    if (j.largada > 0) { j.largada = 0.001; return; } const dif = t + ATRASO - j.t; if (Math.abs(dif) > 1) j.t = Math.max(0, t + ATRASO); else j.t += dif * 0.06;
  }
  /** Alguém fechou o jogo (ou a internet daqui caiu de vez: quem = null, e todos viram bots daqui). */
  saida(j, quem) { if (quem === null) { this.lista.forEach((_, k) => { if (k !== this.eu) this.saiu.add(k); }); } else { const k = this.lista.indexOf(quem); if (k >= 0 && k !== this.eu) this.saiu.add(k); } }
}
