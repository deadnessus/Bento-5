// O servidor da sala, com um Cloudflare de mentira: só o que ele usa (WebSocketPair, Durable Object e o banco das contas).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fetchReta, SalaReta } from '../servidor/reta-final.js';

class Ponta { constructor() { this.fila = []; } send(d) { this.outra.fila.push(JSON.parse(d)); } close(c) { this.fechou = c; this.outra.fechou = c; } serializeAttachment(a) { this.a = structuredClone(a); } deserializeAttachment() { return structuredClone(this.a); } }
globalThis.WebSocketPair = class { constructor() { const a = new Ponta(), b = new Ponta(); a.outra = b; b.outra = a; this[0] = a; this[1] = b; } };
const RespostaDeVerdade = globalThis.Response; globalThis.Response = class extends RespostaDeVerdade { constructor(c, o = {}) { super(c, { ...o, status: o.status === 101 ? 200 : o.status }); if (o.webSocket) { this.webSocket = o.webSocket; } this.codigo = o.status || 200; } };

function mundo() {
  const salas = new Map(), token = (n) => String(n).padStart(64, 'a'), hash = (t) => createHash('sha256').update(t).digest('hex');
  const env = {
    DB: { prepare: () => ({ bind: (h) => ({ first: async () => { for (let n = 1; n < 30; n++) if (hash(token(n)) === h) return { id: n, apelido: `Lobo Azul ${n}`, expira_em: 4e9 }; return null; } }) }) },
    SALAS_RF: { idFromName: (n) => n, get(n) { if (!salas.has(n)) { const ws = [], g = new Map(); const ctx = { ws, acceptWebSocket: (w) => ws.push(w), getWebSockets: () => ws.filter((w) => !w.fechou), waitUntil() {}, storage: { get: async (k) => structuredClone(g.get(k)), put: async (k, v) => g.set(k, structuredClone(v)), deleteAlarm: async () => { ctx.alarme = 0; }, setAlarm: async (t) => { ctx.alarme = t; }, deleteAll: async () => g.clear() } }; salas.set(n, Object.assign(new SalaReta(ctx, env), { ctx })); } return salas.get(n); } },
  };
  const ligar = async (n, codigo, modo, extra = {}) => {
    const r = await fetchReta(new Request(`https://queres.games/online/reta-final/sala/${codigo}?modo=${modo}`, { headers: { Upgrade: 'websocket', Origin: 'https://queres.games', cookie: `qg_sessao=${token(n)}`, ...extra } }), env); if (!r.webSocket) return r.codigo;
    const sala = salas.get(codigo), w = r.webSocket; return { w, tudo: w.fila, manda: (m) => sala.webSocketMessage(w.outra, typeof m === 'string' ? m : JSON.stringify(m)), cai: () => { w.outra.fechou = 1006; return sala.webSocketClose(w.outra); }, veio: (t) => w.fila.filter((q) => q.t === t), ultima: (t) => w.fila.filter((q) => q.t === t).at(-1) };
  };
  return { env, salas, ligar, entra: async (n, c, modo = 'entrar') => { const p = await ligar(n, c, modo); await p.manda({ t: 'join', c: n % 5 }); return p; } };
}
globalThis.Request = class { constructor(u, o) { if (u instanceof globalThis.Request) { Object.assign(this, u); this.headers = new Map(u.headers); } else { this.url = u; this.method = 'GET'; this.headers = new Map(Object.entries(o.headers).map(([k, v]) => [k.toLowerCase(), v])); } const h = this.headers, g = h.get.bind(h), s = h.set.bind(h); h.get = (k) => g(k.toLowerCase()) ?? null; h.set = (k, v) => s(k.toLowerCase(), v); } };

test('só entra quem está logado, no próprio site e com código de 5 números', async () => {
  const M = mundo(); assert.equal(await M.ligar(99, '12345', 'criar'), 401); assert.equal(await M.ligar(1, '12345', 'criar', { Origin: 'https://outro.com' }), 403); assert.equal(await M.ligar(1, '01234', 'criar'), 400); assert.equal(await M.ligar(1, '1234', 'criar'), 404);
});
test('código que não existe, código repetido e sala cheia são recusados', async () => {
  const M = mundo(); assert.equal((await M.ligar(1, '55555', 'entrar')).ultima('error').n, 2); await M.entra(1, '12345', 'criar'); assert.equal((await M.ligar(2, '12345', 'criar')).ultima('error').n, 1);
  for (let n = 2; n <= 16; n++) assert.equal((await M.entra(n, '12345')).ultima('welcome').players.length, n); assert.equal((await M.ligar(17, '12345', 'entrar')).ultima('error').n, 3);
});
test('só o dono começa, todos recebem a mesma largada e ninguém entra depois', async () => {
  const M = mundo(), a = await M.entra(1, '12345', 'criar'), b = await M.entra(2, '12345'), c = await M.entra(3, '12345'); assert.equal(b.ultima('welcome').players[0].name, 'Lobo Azul 1'); assert.equal(b.ultima('welcome').dono, 1);
  await b.manda({ t: 'start', d: [8, 0] }); assert.equal(a.veio('start').length, 0, 'quem não é dono não começa'); await b.manda({ t: 'bots', n: 0 }); assert.equal(a.veio('bots').length, 0);
  await a.manda({ t: 'start', d: [8, 2] }); for (const p of [a, b, c]) { assert.deepEqual(p.ultima('start').lista, [1, 2, 3]); assert.deepEqual(p.ultima('start').d, a.ultima('start').d); } assert.deepEqual(a.ultima('start').d.slice(1), [8, 2]);
  assert.equal((await M.ligar(4, '12345', 'entrar')).ultima('error').n, 4); assert.equal((await M.ligar(4, '12345', 'voltar')).ultima('error').n, 4); await a.manda({ t: 'sala' }); assert.equal((await M.entra(4, '12345')).ultima('welcome').players.length, 4);
});
test('na corrida só passam números', async () => {
  const M = mundo(), a = await M.entra(1, '12345', 'criar'), b = await M.entra(2, '12345'); await a.manda({ t: 'm', d: [0, 0, 1, 0] }); assert.equal(b.veio('m').length, 0, 'antes da largada nada passa'); await a.manda({ t: 'start', d: [2, 0] });
  await a.manda({ t: 'm', d: [0, 0, 1, 0] }); assert.deepEqual(b.ultima('m'), { t: 'm', id: 1, d: [0, 0, 1, 0] }); for (const d of [['oi', 0, 0, 0], [0, 0, 1, [2]], 'oi', { a: 1 }, [0, 0, null, 0], Array(500).fill(1), [1]]) await a.manda({ t: 'm', d }); await a.manda('isto não é json'); await a.manda({ t: 'chat', texto: 'oi' }); assert.equal(b.veio('m').length, 1); assert.ok(b.tudo.every((m) => !JSON.stringify(m).includes('oi"')));
});
test('quem cai no meio da corrida volta com o mesmo número; se o dono sai, outro assume; a sala vazia some', async () => {
  const M = mundo(), a = await M.entra(1, '12345', 'criar'), b = await M.entra(2, '12345'), c = await M.entra(3, '12345'); await a.manda({ t: 'start', d: [6, 0] });
  await a.cai(); assert.equal(b.ultima('leave').id, 1); assert.equal(b.ultima('dono').id, 2); const a2 = await M.entra(1, '12345', 'voltar'); assert.equal(a2.ultima('welcome').id, 1); assert.equal(a2.ultima('welcome').dono, 2); assert.equal(c.ultima('join').id, 1); await a2.manda({ t: 'm', d: [0, 0, 1, 0] }); assert.equal(b.ultima('m').id, 1);
  const b2 = await M.entra(2, '12345', 'voltar'); assert.equal(b.w.fechou, 4001, 'a aba antiga sai'); assert.equal(b2.ultima('welcome').dono, 2, 'e continua dono'); for (const p of [a2, b2, c]) await p.cai(); const s = M.salas.get('12345'); assert.ok(s.ctx.alarme > Date.now()); await s.alarm(); assert.equal((await M.ligar(4, '12345', 'entrar')).ultima('error').n, 2);
});
test('o limite de mensagens segura quem manda demais', async () => {
  const M = mundo(), a = await M.entra(1, '12345', 'criar'), b = await M.entra(2, '12345'); await a.manda({ t: 'start', d: [2, 0] }); for (let i = 0; i < 300; i++) await a.manda({ t: 'm', d: [0, 0, i, 0] }); assert.ok(b.veio('m').length < 60, String(b.veio('m').length));
});
