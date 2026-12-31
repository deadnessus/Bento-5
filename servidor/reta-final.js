// Reta Final online: sala por código de 5 números para até 16 pilotos correrem juntos.
// Roda DENTRO do Worker do Fúria (furia-online), que já está publicado e é atualizado sozinho a cada merge na main do
// repositório do site; o index.js do Fúria manda para cá tudo o que chega em /online/reta-final/. Salas próprias
// (Durable Object SalaReta, ligação SALAS_RF): nada é dividido com os outros jogos.
// O arquivo original fica no repositório do jogo (Bento-5/servidor/reta-final.js). Passo a passo: servidor/LEIA-ME.md.
//
// Regras deste servidor (site infantil):
//  - só entra quem está LOGADO na conta do site (cookie qg_sessao); o nome mostrado é o APELIDO da conta, nunca um texto digitado;
//  - NÃO existe chat: as mensagens da corrida só podem ter NÚMEROS; qualquer outra coisa faz a mensagem ser descartada;
//  - só o dono da sala começa a corrida, e ninguém entra depois que ela começou;
//  - o servidor só repassa. Guarda o número de cada conta na sala enquanto ela existe (nada de IP, nome real ou histórico);
//    a sala some 10 min depois que o último sai.
//
// Rotas (todas sob /online/reta-final):
//   GET /saude                                    -> { ok: true, banco: true|false }
//   GET /sala/<5 números>?modo=criar|entrar|voltar   (WebSocket)   (precisa de login)
//
// Do jogo para cá:  join {c: cor}, bots {n: 0|1}, start {d: [pilotos, tempo]}, sala, m {d: [números]}, oi
// Daqui para o jogo: welcome, join, leave, dono, bots, start {d: [semente, pilotos, tempo], lista}, sala, m {id, d}, error {n}

const CODIGO_RE = /^[1-9]\d{4}$/, BASE = '/online/reta-final';
const MAX_PILOTOS = 16, MAX_BYTES = 6 * 1024, MAX_NUMEROS = 420;
const FICHAS_MAX = 40, FICHAS_POR_S = 14; // o jogo manda 9 por segundo
const SALA_EXPIRA_MS = 10 * 60 * 1000;
const EXISTE = 1, NAO_EXISTE = 2, CHEIA = 3, COMECOU = 4; // os textos ficam no jogo

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

function origemPermitida(req, url) {
  const o = req.headers.get('Origin');
  if (!o) return false;
  try {
    const h = new URL(o).hostname;
    return h === url.hostname || h === 'localhost' || h === '127.0.0.1';
  } catch { return false; }
}

async function sha256Hex(texto) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Quem está logado? { id, apelido } ou null. Mesma lógica de functions/_lib/conta.js do site (só leitura).
async function contaAtual(req, env) {
  if (!env.DB) return null;
  const m = /(?:^|; )qg_sessao=([0-9a-f]{64})/.exec(req.headers.get('cookie') || '');
  if (!m) return null;
  let linha;
  try {
    linha = await env.DB.prepare(
      'SELECT c.id, c.apelido, s.expira_em FROM sessoes s JOIN contas c ON c.id = s.conta_id WHERE s.token_hash = ?',
    ).bind(await sha256Hex(m[1])).first();
  } catch { return null; }
  if (!linha || linha.expira_em < Math.floor(Date.now() / 1000)) return null;
  return { id: linha.id, apelido: linha.apelido };
}

export async function fetchReta(req, env) {
  const url = new URL(req.url);
  if (!url.pathname.startsWith(BASE + '/')) return new Response('Not found', { status: 404 });
  const rota = url.pathname.slice(BASE.length);
  if (rota === '/saude') return json({ ok: true, banco: !!env.DB });

  const m = /^\/sala\/(\d{5})$/.exec(rota);
  if (!m) return new Response('Not found', { status: 404 });
  if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected WebSocket', { status: 426 });
  if (!origemPermitida(req, url)) return new Response('Forbidden', { status: 403 });
  const codigo = m[1];
  if (!CODIGO_RE.test(codigo)) return new Response('Bad code', { status: 400 });
  const conta = await contaAtual(req, env);
  if (!conta) return new Response('Unauthorized', { status: 401 });
  // O Durable Object só aceita quem passou por aqui: a identidade vai em cabeçalhos que o jogo não controla.
  const interno = new Request(req);
  interno.headers.set('x-qg-conta', String(conta.id));
  interno.headers.set('x-qg-apelido', encodeURIComponent(conta.apelido));
  interno.headers.set('x-qg-codigo', codigo);
  return env.SALAS_RF.get(env.SALAS_RF.idFromName(codigo)).fetch(interno);
}

const inteiro = (v, a, b) => (Number.isFinite(v) ? Math.min(b, Math.max(a, Math.trunc(v))) : a);
const soNumeros = (d) => Array.isArray(d) && d.length >= 4 && d.length <= MAX_NUMEROS && d.every((v) => typeof v === 'number' && Number.isFinite(v));

export class SalaReta {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.limites = new WeakMap(); // limite de mensagens por conexão (só em memória)
    this.guardada = undefined;    // a sala: { codigo, bots, fase, lista, dono, ordem, contas }
  }
  async sala() { return (this.guardada ??= (await this.ctx.storage.get('sala')) || null); }
  async guardar(s) { this.guardada = s; await this.ctx.storage.put('sala', s); }

  conexoes(menos) {
    return this.ctx.getWebSockets().filter((w) => w !== menos).map((w) => ({ w, a: w.deserializeAttachment() || {} })).filter(({ a }) => a.id && !a.recusado);
  }
  pilotos(menos) { return this.conexoes(menos).filter(({ a }) => a.entrou); }
  enviar(w, msg) { try { w.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); } catch { /* conexão caída */ } }
  enviarTodos(msg, menos) { const dados = JSON.stringify(msg); for (const { w } of this.pilotos(menos)) this.enviar(w, dados); }

  async fetch(req) {
    const conta = req.headers.get('x-qg-conta'), apelido = req.headers.get('x-qg-apelido'), codigo = req.headers.get('x-qg-codigo');
    if (!conta || !apelido || !codigo) return new Response('Forbidden', { status: 403 });
    const modo = new URL(req.url).searchParams.get('modo');

    const { 0: cliente, 1: servidor } = new WebSocketPair();
    this.ctx.acceptWebSocket(servidor);
    const recusar = (motivo) => {
      servidor.serializeAttachment({ recusado: true });
      this.enviar(servidor, { t: 'error', n: motivo });
      this.ctx.waitUntil(new Promise((fim) => setTimeout(fim, 150)).then(() => { try { servidor.close(4000, 'recusado'); } catch { /* já fechada */ } }));
      return new Response(null, { status: 101, webSocket: cliente });
    };

    const outros = this.conexoes(servidor);
    let s = await this.sala();
    if (modo === 'criar') {
      if (s || outros.length) return recusar(EXISTE);
      s = { codigo, bots: 1, fase: 0, lista: [], dono: 0, ordem: 0, contas: {} };
    } else if (!s) return recusar(NAO_EXISTE);
    // depois que a corrida começa, só volta quem estava nela (a internet caiu e voltou)
    if (s.fase === 1 && !(modo === 'voltar' && s.lista.includes(s.contas[conta]))) return recusar(COMECOU);
    if (outros.filter(({ a }) => a.conta !== conta).length >= MAX_PILOTOS) return recusar(CHEIA);
    // cada conta tem sempre o mesmo número nesta sala, mesmo que caia e volte
    if (!s.contas[conta]) s.contas[conta] = ++s.ordem;
    const id = s.contas[conta];
    servidor.serializeAttachment({ id, conta, codigo, name: decodeURIComponent(apelido), c: 0, entrou: false });
    if (!outros.some(({ a }) => a.id === s.dono)) s.dono = outros.length ? Math.min(...outros.map(({ a }) => a.id)) : id;
    await this.guardar(s);
    await this.ctx.storage.deleteAlarm();
    // a mesma conta em outra aba (ou voltando depois de cair): a conexão antiga sai
    for (const { w, a } of outros) if (a.conta === conta) { await this.sair(w, true); try { w.close(4001, 'outra-aba'); } catch { /* ignorar */ } }
    return new Response(null, { status: 101, webSocket: cliente });
  }

  async webSocketMessage(ws, bruto) {
    if (typeof bruto !== 'string' || bruto.length > MAX_BYTES) return;
    const agora = Date.now(), lim = this.limites.get(ws) || { fichas: FICHAS_MAX, t: agora };
    lim.fichas = Math.min(FICHAS_MAX, lim.fichas + ((agora - lim.t) / 1000) * FICHAS_POR_S); lim.t = agora; this.limites.set(ws, lim);
    if (lim.fichas < 1) return;
    lim.fichas -= 1;

    let m; try { m = JSON.parse(bruto); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    const a = ws.deserializeAttachment(), s = await this.sala();
    if (!a || a.recusado || !s) return;
    if (m.t === 'join') return this.entrar(ws, a, s, m);
    if (!a.entrou) return;

    if (m.t === 'm') { // a corrida: só passam números, e só de quem está nela
      if (s.fase === 1 && s.lista.includes(a.id) && soNumeros(m.d)) this.enviarTodos({ t: 'm', id: a.id, d: m.d }, ws);
      return;
    }
    if (a.id !== s.dono) return; // daqui para baixo, só o dono da sala
    if (m.t === 'bots') { s.bots = m.n ? 1 : 0; await this.guardar(s); this.enviarTodos({ t: 'bots', n: s.bots }, ws); }
    else if (m.t === 'start' && s.fase === 0 && Array.isArray(m.d)) {
      const ids = this.pilotos().map(({ a: x }) => x.id).sort((p, q) => (q === s.dono) - (p === s.dono) || p - q).slice(0, MAX_PILOTOS);
      const pilotos = Math.max(ids.length, inteiro(m.d[0], 1, MAX_PILOTOS)); if (pilotos < 2) return;
      s.fase = 1; s.lista = ids; await this.guardar(s);
      this.enviarTodos({ t: 'start', d: [1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 1e8), pilotos, inteiro(m.d[1], 0, 2)], lista: ids });
    } else if (m.t === 'sala') { s.fase = 0; s.lista = []; await this.guardar(s); this.enviarTodos({ t: 'sala' }, ws); }
  }

  entrar(ws, a, s, m) {
    if (a.entrou) return;
    a.entrou = true; a.c = inteiro(m.c, 0, 4);
    ws.serializeAttachment(a);
    this.enviar(ws, { t: 'welcome', id: a.id, dono: s.dono, bots: s.bots, players: this.pilotos().map(({ a: x }) => ({ id: x.id, name: x.name, c: x.c })).sort((p, q) => (q.id === s.dono) - (p.id === s.dono) || p.id - q.id) });
    this.enviarTodos({ t: 'join', id: a.id, name: a.name, c: a.c }, ws);
  }

  async sair(ws, voltou = false) {
    const a = ws.deserializeAttachment();
    if (!a || a.recusado || !a.id) return;
    const entrou = a.entrou;
    a.entrou = false; a.recusado = true;
    try { ws.serializeAttachment(a); } catch { /* conexão já fechada */ }
    if (entrou) this.enviarTodos({ t: 'leave', id: a.id }, ws);
    if (voltou) return;
    const ficam = this.conexoes(ws), s = await this.sala(); if (!s) return;
    if (!ficam.length) { s.fase = 0; s.lista = []; await this.guardar(s); await this.ctx.storage.setAlarm(Date.now() + SALA_EXPIRA_MS); return; }
    if (a.id === s.dono) { s.dono = Math.min(...ficam.map(({ a: x }) => x.id)); await this.guardar(s); this.enviarTodos({ t: 'dono', id: s.dono }, ws); } // o dono saiu: o mais antigo assume
  }
  async webSocketClose(ws) { try { ws.close(1000, 'tchau'); } catch { /* já fechada */ } await this.sair(ws); }
  async webSocketError(ws) { await this.sair(ws); }

  async alarm() { if (!this.conexoes().length) { this.guardada = null; await this.ctx.storage.deleteAll(); } }
}
