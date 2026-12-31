// As telas do jogo online: criar a sala, entrar com o código, esperar os amigos, começar e voltar para a sala depois da corrida.
// As conversas pela internet ficam no rede.js, e as regras da corrida em vários aparelhos, no partida.js.
import { abrirSala, jeitoOnline, carregarConta, codigoCerto, RECADOS } from './rede.js';
import { Partida } from './partida.js';
import { larguraPara } from './pista.js';

const $ = (id) => document.getElementById(id);
export class Online {
  /** jogo: { mostrar, correr, menu, alerta, salvo, cores } */
  constructor(jogo) { Object.assign(this, { jogo, sala: null, partida: null, pedido: 0 }); }
  get correndo() { return !!this.partida; }

  /** Cria uma sala ("criar") ou entra na de alguém ("entrar", com o código). */
  async abrir(modo, codigo) {
    const n = ++this.pedido, { mostrar, salvo } = this.jogo; this.largar(); if (modo === 'criar') { this.recado('Criando a sala…'); mostrar('tela-sala'); } else { $('entrar-aviso').textContent = 'Procurando a sala…'; $('btn-entrar-ja').disabled = true; }
    try {
      if (await jeitoOnline() === 'site') { const C = await carregarConta(), eu = await C.me(); if (n !== this.pedido) return; if (!eu) throw new Error(RECADOS.falta); if (!eu.logado) return this.pedirConta(C, modo, codigo, n); }
      const s = await abrirSala(modo, codigo, salvo.cor); if (n !== this.pedido) return s.sair(); // a pessoa desistiu de esperar
      this.sala = s; s.mudou = () => this.pintar(); s.comecou = (d) => this.largada(d); s.recebeu = (de, d) => { if (this.partida) this.partida.receber(this.j, de, d, performance.now()); }; s.saiuAlguem = (q) => { if (this.partida) this.partida.saida(this.j, q); }; s.caiu = (e) => this.caiu(e);
      this.pintar(); mostrar('tela-sala');
    } catch (e) { if (n !== this.pedido) return; if (modo === 'criar') this.recado(e.message); else { $('entrar-aviso').textContent = e.message; $('codigo').select(); } } finally { if (n === this.pedido) $('btn-entrar-ja').disabled = false; }
  }
  pedirConta(C, modo, codigo, n) { this.jogo.mostrar('tela-conta'); C.montar($('conta-lugar'), { aoConcluir: () => { if (n === this.pedido) this.abrir(modo, codigo); }, aoFechar: () => this.desistir() }); }
  desistir() { this.pedido++; this.largar(); $('entrar-aviso').textContent = ''; $('btn-entrar-ja').disabled = false; $('conta-lugar').replaceChildren(); this.jogo.mostrar('tela-corrida'); }
  /** Sai da sala, se houver uma. */
  largar() { this.partida = null; this.j = null; if (this.sala) { const s = this.sala; this.sala = null; s.sair(); } }

  /** A tela da sala quando ainda não há sala: só o recado e o botão de voltar. */
  recado(t) { $('sala-codigo').textContent = '·····'; $('sala-texto').textContent = t; $('sala-lista').replaceChildren(); $('sala-bots').hidden = $('btn-comecar').hidden = true; $('btn-sala-sair').textContent = 'Voltar'; }
  pilotos() { const n = this.sala.pessoas.length; return this.sala.bots ? Math.max(n, this.jogo.salvo.pilotos) : n; }
  pintar() {
    const s = this.sala; if (!s) return; const n = s.pessoas.length, dono = s.souDono, total = this.pilotos(); $('sala-codigo').textContent = s.codigo;
    $('sala-texto').textContent = dono ? (n < 2 ? 'Passe este código para os amigos. Eles tocam em Entrar em sala.' : `${n} de 16 pessoas na sala. Quando todos chegarem, toque em Começar.`) : `Esperando ${s.dono?.nome || 'o dono da sala'} começar. ${n} de 16 pessoas na sala.`;
    $('sala-lista').replaceChildren(...s.pessoas.map((p) => { const li = document.createElement('li'), i = document.createElement('i'), q = document.createElement('span'), m = document.createElement('small'); i.style.setProperty('--c', this.jogo.cores[p.cor] || this.jogo.cores[0]); q.textContent = p.nome; m.textContent = [p.eu ? 'você' : '', p.dono ? 'dono' : ''].filter(Boolean).join(', '); if (m.textContent) q.append(m); li.append(i, q); return li; }));
    $('sala-bots').hidden = !dono; $('btn-sala-bots').setAttribute('aria-checked', s.bots); $('sala-bots-texto').textContent = total < 2 ? 'sem bots, a corrida precisa de 2 pessoas' : `${total} pilotos, rua com ${larguraPara(total)} faixas`;
    const b = $('btn-comecar'); b.hidden = !dono; b.disabled = total < 2; $('btn-sala-sair').textContent = 'Sair da sala';
  }
  trocarBots() { if (this.sala?.souDono) this.sala.porBots(!this.sala.bots); }
  comecar() { if (this.sala?.souDono && this.pilotos() > 1) { $('btn-comecar').disabled = true; this.sala.comecar(this.pilotos(), this.jogo.salvo.tempo); } }

  /** O dono começou: todos os aparelhos montam a mesma corrida, com a mesma semente. */
  largada({ semente, pilotos, tempo, lista }) {
    const s = this.sala, eu = lista.indexOf(s.eu); if (eu < 0) return; const total = Math.max(pilotos, lista.length), prim = total - lista.length, quem = (id) => s.pessoas.find((p) => p.id === id);
    this.j = this.jogo.correr({ semente, pilotos: total, tempo, pessoas: lista.map((id, k) => ({ id: prim + k, nome: quem(id)?.nome || `Piloto ${k + 1}`, cor: quem(id)?.cor || 0 })), eu: prim + eu, dono: eu === 0, rede: true }); this.partida = new Partida(lista, eu, prim, performance.now());
  }
  /** A cada quadro da corrida: manda onde estou e o que fiz. Sem internet, espera calado até ela voltar. */
  passo(dt) { const s = this.sala; if (!this.partida || !s) return; if (!s.ligada && !s.fechada) { this.j.rede.length = Math.min(this.j.rede.length, 40); return; } const d = this.partida.passo(this.j, dt, performance.now()); if (d && !s.fechada) s.enviar(d); }
  caiu(e) { if (this.partida) { this.partida.saida(this.j, null); this.jogo.alerta('Você saiu da sala: os bots assumiram', 1); } else { this.sala = null; this.recado(e.message); this.jogo.mostrar('tela-sala'); } }

  /** Depois da chegada: o que o botão da tela diz. A sala só reabre quando ninguém mais está correndo. */
  botaoDaChegada() { if (!this.partida) return null; if (!this.sala || this.sala.fechada) return { texto: 'Correr de novo', pode: true, sozinho: true }; const pode = this.j.encerrou || this.j.corredores.every((c) => c.bot || c.chegou); return { texto: pode ? 'Voltar para a sala' : 'Esperando os outros chegarem', pode }; }
  voltarParaSala() { this.partida = null; this.j = null; this.jogo.menu(); this.sala.abrirDeNovo(); this.pintar(); this.jogo.mostrar('tela-sala'); }

  ligarBotoes() {
    $('btn-online').onclick = () => this.abrir('criar'); $('btn-entrar').onclick = () => { $('codigo').value = ''; $('entrar-aviso').textContent = ''; this.jogo.mostrar('tela-entrar'); $('codigo').focus({ preventScroll: true }); };
    $('codigo').oninput = (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 5); $('entrar-aviso').textContent = ''; };
    $('form-entrar').onsubmit = (e) => { e.preventDefault(); const c = $('codigo').value; if (codigoCerto(c)) this.abrir('entrar', c); else $('entrar-aviso').textContent = 'O código tem 5 números.'; };
    for (const id of ['btn-entrar-volta', 'btn-conta-volta', 'btn-sala-sair']) $(id).onclick = () => this.desistir(); $('btn-sala-bots').onclick = () => this.trocarBots(); $('btn-comecar').onclick = () => this.comecar();
  }
}
