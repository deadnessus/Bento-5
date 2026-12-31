// A sala por código de 5 números. Funciona de dois jeitos, com os mesmos botões e as mesmas regras:
//  1) no queres.games, pelo servidor do site (servidor/reta-final.js), com a conta de apelido;
//  2) na página de teste do Claude, pela sala da própria página (só para quem o dono convidou).
// Só números viajam. Não existe chat nem texto escrito por ninguém. O nome é o apelido da conta ou "Piloto 2".
const MAXIMO = 16, BASE = '/online/reta-final', TEMPOS = ['ciclo', 'seco', 'chuva'];
export const RECADOS = {
  existe: 'Esse código já está em uso. Tente de novo.', nao: 'Não achei essa sala. Confira os 5 números com o dono dela.', cheia: 'Essa sala está cheia: já tem 16 pilotos.', comecou: 'Essa corrida já começou. Espere acabar e tente de novo.',
  aba: 'Você entrou por outra aba.', caiu: 'A internet caiu. Tente entrar de novo.', falta: 'O jogo online ainda não está ligado neste lugar. Você pode correr contra os bots.', versao: 'O jogo do dono da sala é de outra versão. Recarreguem a página.', conta: 'Entre na sua conta para jogar online.',
};
class Recado extends Error { constructor(q) { super(RECADOS[q] || q); this.qual = q; } }
const espera = (ms) => new Promise((r) => setTimeout(r, ms)), num = (v, a, b, p = a) => (Number.isFinite(v) ? Math.min(b, Math.max(a, Math.round(v))) : p);
export const codigoNovo = () => String(10000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 90000));
export const codigoCerto = (t) => /^\d{5}$/.test(t);

// O que toda sala tem: eu, codigo, pessoas [{ id, nome, cor, dono, eu }], bots, e os avisos mudou, comecou, recebeu, saiuAlguem, caiu.
class Sala {
  constructor() { this.pessoas = []; this.bots = true; this.eu = null; this.codigo = ''; this.fechada = false; for (const n of ['mudou', 'comecou', 'recebeu', 'saiuAlguem', 'caiu']) this[n] = () => {}; }
  get souDono() { return !!this.pessoas.find((p) => p.eu)?.dono; }
  /** A internet está de pé agora? */
  get ligada() { return !this.fechada; }
  get dono() { return this.pessoas.find((p) => p.dono); }
}

// ---------- 1) o servidor do queres.games ----------
class SalaDoSite extends Sala {
  constructor(cor) { super(); this.cor = cor; this.tentar = 0; }
  get ligada() { return !this.fechada && this.w?.readyState === 1; }
  static async existe() { try { const r = await fetch(`${BASE}/saude`, { cache: 'no-store' }); return r.ok && (await r.json()).ok === true; } catch { return false; } }
  ligar(codigo, modo) {
    this.codigo = codigo; return new Promise((certo, errado) => {
      let entrou = false; const w = this.w = new WebSocket(`${location.protocol === 'http:' ? 'ws' : 'wss'}://${location.host}${BASE}/sala/${codigo}?modo=${modo}`), fim = setTimeout(() => { w.close(); errado(new Recado('caiu')); }, 9000);
      w.onopen = () => this.mandar({ t: 'join', c: this.cor });
      w.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'welcome') { entrou = true; clearTimeout(fim); this.tentar = 0; } if (m.t === 'error') { clearTimeout(fim); this.fechada = true; const r = new Recado(['', 'existe', 'nao', 'cheia', 'comecou'][m.n] || 'caiu'); if (entrou) this.caiu(r); else errado(r); return; } this.chegou(m); if (m.t === 'welcome') certo(this); };
      w.onclose = (e) => { clearTimeout(fim); clearInterval(this.oi); if (this.fechada) return; if (e.code === 4001) { this.fechada = true; this.caiu(new Recado('aba')); return; } if (!entrou && !this.tentar) return errado(new Recado('caiu')); this.voltar(); };
      clearInterval(this.oi); this.oi = setInterval(() => this.mandar({ t: 'oi' }), 25000);
    });
  }
  async voltar() { if (this.tentar++ >= 5) { this.fechada = true; this.caiu(new Recado('caiu')); return; } await espera(400 * this.tentar); if (!this.fechada) this.ligar(this.codigo, 'voltar').catch((e) => { if (!this.fechada) { if (e.qual === 'caiu') this.voltar(); else { this.fechada = true; this.caiu(e); } } else this.caiu(e); }); }
  chegou(m) {
    const P = this.pessoas;
    if (m.t === 'm') return this.recebeu(m.id, m.d); if (m.t === 'start') return this.comecou({ semente: m.d[0], pilotos: m.d[1], tempo: TEMPOS[m.d[2]] || 'ciclo', lista: m.lista });
    if (m.t === 'welcome') { this.eu = m.id; this.bots = !!m.bots; this.pessoas = m.players.map((p) => ({ id: p.id, nome: p.name, cor: num(p.c, 0, 4), dono: p.id === m.dono, eu: p.id === m.id })); }
    else if (m.t === 'join') { if (!P.some((p) => p.id === m.id)) P.push({ id: m.id, nome: m.name, cor: num(m.c, 0, 4), dono: false, eu: false }); } else if (m.t === 'leave') { this.pessoas = P.filter((p) => p.id !== m.id); this.saiuAlguem(m.id); } else if (m.t === 'dono') for (const p of P) p.dono = p.id === m.id; else if (m.t === 'bots') this.bots = !!m.n; else if (m.t !== 'sala') return; this.mudou();
  }
  mandar(m) { if (this.w?.readyState === 1) this.w.send(JSON.stringify(m)); }
  porBots(b) { this.bots = b; this.mandar({ t: 'bots', n: b ? 1 : 0 }); this.mudou(); }
  comecar(pilotos, tempo) { this.mandar({ t: 'start', d: [pilotos, Math.max(0, TEMPOS.indexOf(tempo))] }); }
  abrirDeNovo() { this.mandar({ t: 'sala' }); }
  enviar(d) { this.mandar({ t: 'm', d }); }
  sair() { this.fechada = true; clearInterval(this.oi); try { this.w?.close(1000, 'tchau'); } catch { /* já fechada */ } }
}

// ---------- 2) a sala da página do Claude ----------
let salao; // a ligação com a página é pedida uma vez só
const pegarSalao = () => (salao ||= Promise.resolve(window.claude?.use ? window.claude.use('room') : null).catch(() => null));
class SalaDaPagina extends Sala {
  constructor(cor) { super(); this.cor = cor; this.nInicio = 0; this.eraDono = false; }
  static existe() { return !!window.claude?.use; }
  get ligada() { return !this.fechada && this.r.connected(); }
  async ligar(codigo, modo) {
    const R = await Promise.race([pegarSalao(), espera(12000).then(() => null)]); if (!R) throw new Recado('falta');
    for (let i = 0; i < 40 && !R.connected(); i++) await espera(100);
    for (let vez = 0; ; vez++) { this.r = await R.join(`rf-${codigo}`).catch(() => { throw new Recado('falta'); }); if (modo !== 'criar') break; await espera(1100); if (!this.outros().length) break; await this.r.leave(); if (vez > 4) throw new Recado('existe'); codigo = codigoNovo(); } // o código já era de outra sala: sorteia outro
    this.codigo = codigo; const recusa = async (q) => { await this.r.leave().catch(() => {}); throw new Recado(q); };
    if (modo !== 'criar') { let d; for (let i = 0; i < 50 && !(d = this.outros().find((p) => p.presence.dono === true)); i++) await espera(100); if (!d) await recusa('nao'); if (d.presence.v !== 1) await recusa('versao'); if (d.presence.fase === 1) await recusa('comecou'); if (this.outros().filter((p) => p.presence.v === 1).length >= MAXIMO) await recusa('cheia'); this.nInicio = d.presence.ini?.[0] || 0; }
    this.eraDono = modo === 'criar'; await this.r.presence({ v: 1, cor: this.cor, ent: Date.now(), ...(this.eraDono ? { dono: true, bots: 1, fase: 0 } : {}) });
    this.tira = this.r.onPeers((m) => this.gente(m), () => { if (!this.fechada) { this.fechada = true; this.caiu(new Recado('caiu')); } }); this.arrumar(); return this;
  }
  outros() { return this.r.peers().filter((p) => !p.sameTab && p.kind === 'viewer'); }
  gente(m) { this.arrumar(); for (const p of m.left) this.saiuAlguem(p.peer); for (const p of m.updated) if (!p.sameTab && Array.isArray(p.presence.p) && p.presence.p !== this.vistos?.get(p.peer)) { (this.vistos ||= new Map()).set(p.peer, p.presence.p); this.recebeu(p.peer, p.presence.p); } }
  arrumar() {
    const L = this.r.peers().filter((p) => p.kind === 'viewer' && p.presence.v === 1).sort((a, b) => (b.presence.dono === true) - (a.presence.dono === true) || (a.presence.ent || 0) - (b.presence.ent || 0) || (a.peer < b.peer ? -1 : 1)).slice(0, MAXIMO); if (!L.length) return; const eu = L.find((p) => p.sameTab); if (eu) this.eu = eu.peer;
    if (L[0].presence.dono !== true && L[0].sameTab && !this.eraDono) { this.eraDono = true; this.r.presence({ dono: true, bots: this.bots ? 1 : 0, fase: this.fase || 0, ini: [this.nInicio, 0, 0, 0], lst: [] }); return; } // o dono saiu: o próximo da fila assume
    if (this.eraDono && L[0].presence.dono === true && !L[0].sameTab) { this.eraDono = false; this.r.presence({ dono: null, bots: null, ini: null, lst: null, fase: null }); }
    const d = L[0].presence; if (!L[0].sameTab) { this.bots = d.bots !== 0; this.fase = d.fase === 1 ? 1 : 0; }
    const antes = this.chave, P = L.map((p, i) => ({ id: p.peer, nome: `Piloto ${i + 1}`, cor: num(p.presence.cor, 0, 4), dono: i === 0, eu: p.sameTab })); this.pessoas = P; this.chave = JSON.stringify([P, this.bots]); if (this.chave !== antes) this.mudou();
    if (!L[0].sameTab && Array.isArray(d.ini) && d.ini[0] > this.nInicio && Array.isArray(d.lst)) { this.nInicio = d.ini[0]; if (d.lst.includes(this.eu) && d.ini[1]) this.comecou({ semente: num(d.ini[1], 1, 1e9), pilotos: num(d.ini[2], 2, MAXIMO), tempo: TEMPOS[d.ini[3]] || 'ciclo', lista: d.lst.filter((x) => typeof x === 'string').slice(0, MAXIMO) }); }
  }
  porBots(b) { this.bots = b; this.r.presence({ bots: b ? 1 : 0 }); this.chave = ''; this.arrumar(); }
  comecar(pilotos, tempo) { const lista = this.pessoas.map((p) => p.id), semente = 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 1e8), q = Math.max(0, TEMPOS.indexOf(tempo)); this.fase = 1; this.r.presence({ ini: [++this.nInicio, semente, pilotos, q], lst: lista, fase: 1 }); this.comecou({ semente, pilotos, tempo: TEMPOS[q], lista }); }
  abrirDeNovo() { if (this.souDono) { this.fase = 0; this.r.presence({ fase: 0, p: null }); } else this.r.presence({ p: null }); }
  enviar(d) { this.r.presence({ p: d }).catch(() => {}); }
  sair() { this.fechada = true; this.tira?.(); this.r?.leave().catch(() => {}); }
}

let jeito; /** Qual dos dois jeitos existe aqui: 'site', 'pagina' ou null. */
export async function jeitoOnline() { if (jeito) return jeito; if (SalaDaPagina.existe()) { pegarSalao(); return (jeito = 'pagina'); } if (location.protocol.startsWith('http') && await SalaDoSite.existe()) return (jeito = 'site'); return null; }
/** A conta do site só é carregada quando alguém quer jogar online. */
export function carregarConta() { if (window.QGConta) return Promise.resolve(window.QGConta); return new Promise((certo, errado) => { const s = document.createElement('script'); s.src = '/conta.js?v=2'; s.onload = () => certo(window.QGConta); s.onerror = () => errado(new Recado('falta')); document.head.append(s); }); }
/** Cria a sala (código sorteado) ou entra na de alguém. Se não der, lança um erro com o recado pronto para mostrar. */
export async function abrirSala(modo, codigo, cor) {
  const q = await jeitoOnline(); if (!q) throw new Recado('falta'); if (q === 'pagina') return new SalaDaPagina(cor).ligar(modo === 'criar' ? codigoNovo() : codigo, modo);
  for (let i = 0; ; i++) { try { return await new SalaDoSite(cor).ligar(modo === 'criar' ? codigoNovo() : codigo, modo); } catch (e) { if (modo !== 'criar' || e.qual !== 'existe' || i > 5) throw e; } }
}
