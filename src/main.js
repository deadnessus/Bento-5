import * as THREE from 'three';
import { CARRO, PISTA } from './config.js';
import { altura, inclinacao } from './pista.js';
import { criarJogo, passo, partesDoTempo, textoDoTempo } from './jogo.js';
import { U, NSOMBRA, NBURACO, criarRuido, carregarTexturas } from './materiais.js';
import { criarFrotas, MODELOS, CORES_TRANSITO } from './carros.js';
import { Mundo, ambiente, bairro } from './mundo.js';
import { Render, FILTROS } from './render.js';
import { Sombras } from './sombras.js';
import { Particulas, Chuva, Clarao } from './particulas.js';
import { Explosoes } from './explosao.js';
import { Som } from './som.js';
import { Controles } from './controles.js';

const $ = (id) => document.getElementById(id), corpo = document.body, params = new URLSearchParams(location.search);
const mix = (a, b, t) => a + (b - a) * t, limitar = (v, a, b) => Math.min(b, Math.max(a, v)), suave = (t) => t * t * (3 - 2 * t);
const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---------- o que fica guardado (só neste aparelho): melhor tempo e preferências ----------
const CHAVE = 'reta-final:1';
const salvo = { melhor: 0, cor: 0, qualidade: 'auto', filtro: 'cinema', som: true, efeitos: {} };
try { Object.assign(salvo, JSON.parse(localStorage.getItem(CHAVE) || '{}')); } catch { /* aba privada: joga sem guardar */ }
const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(salvo)); } catch { /* aba privada */ } };

const CORES = [['laranja', '#ff4a08'], ['amarelo', '#ffc400'], ['branco', '#e9edf2'], ['azul', '#0a53d6'], ['preto', '#14161b']];
const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.3, 1200); cam.layers.enable(1);
let R, mundo, F, part, chuva, clarao, ex, estado = 'carregando', j, ultimo = 0, relogio = 0, base = 0, camera = { modo: 'menu', t: 0 }, tremor = 0, dano = 0, corCarro = new THREE.Color(CORES[0][1]), girando = 0, fimT = 0;
const som = new Som(), MIL = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), UM = new THREE.Vector3(1, 1, 1), BR = new THREE.Color(1, 1, 1), S3 = new THREE.Vector3();
const controles = new Controles(() => (estado === 'jogo' ? pausar() : estado === 'pausa' ? continuar() : 0));

function erro(e) { console.error(e); $('tela-menu').hidden = true; $('tela-erro').hidden = false; }

async function comecar() {
  R = new Render($('tela'), cena);
  let a = 20261; U.uRuido.value = criarRuido(() => (a = (a * 48271) % 2147483647) / 2147483647);
  const b = $('btn-fugir'); await Promise.all([600, 800, 900].map((p) => document.fonts.load(`${p} 30px Overpass`, 'AÇÃO').catch(() => 0)));
  const T = await carregarTexturas(['asfalto', 'calcada', 'parede', 'palmeira', 'areia'], (k) => { b.textContent = `Carregando ${Math.round(k * 100)}%`; });
  cena.environment = ambiente(R.r); mundo = new Mundo(cena, T); F = criarFrotas(); for (const k in F) cena.add(F[k].mesh); R.sombras = new Sombras(F, mundo);
  part = new Particulas(cena); chuva = new Chuva(cena); clarao = new Clarao(cena); ex = new Explosoes(cena, F, part, clarao);
  aplicarPreferencias(); cenaDoMenu(); ajustar(); aquecer(); requestAnimationFrame(quadro);
  b.textContent = 'Fugir'; b.disabled = false; estado = estado === 'carregando' ? 'menu' : estado; atualizarRecorde();
  window.__reta = { get j() { return j; }, set j(v) { j = v; }, R, cam, mundo, passar: (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) simular(dt); }, ver, F, get estado() { return estado; }, camera, U, hud, som, salvo, ex };
}

// Desenha uma vez cada tipo de carro embaixo do chão: as texturas já ficam prontas e o jogo não dá travadinha depois.
function aquecer() {
  simular(1 / 60); montar(); for (const k in F) if (!F[k].n) { F[k].por(MIL.makeTranslation(0, -30, -20), BR); F[k].pronto(); }
  ex.fogo.por(0, -30, -20, 3, 0.3, 1, 0, -40); ex.fogo.pronto(cam); malhaGalao.count = 1; malhaGalao.visible = true; malhaGalao.setMatrixAt(0, MIL.makeTranslation(0, -30, -20)); R.desenhar(cam, { espelho: true });
}

// ---------- telas ----------
const telas = ['tela-menu', 'tela-pausa', 'tela-fim', 'tela-graficos'];
let voltaGraficos = 'tela-menu';
function marcarEspelho() { corpo.classList.toggle('sem-espelho', !!R && !R.q.espelho); }
function mostrar(t) { for (const q of telas) $(q).hidden = q !== t; }
function modo(m) { corpo.className = m; marcarEspelho(); controles.jogando = m === 'jogo'; }
function atualizarRecorde() { const r = $('recorde'); r.hidden = !salvo.melhor; r.textContent = `Seu melhor tempo: ${textoDoTempo(salvo.melhor)}`; $('melhor-hud').textContent = salvo.melhor ? `melhor ${textoDoTempo(salvo.melhor)}` : ''; }

function cenaDoMenu() { // o carro andando com as viaturas atrás, sem trânsito
  ex.limpar(); j = criarJogo(5); j.transito = []; j.vitrine = true; j.s = 144 * 14 + 20; j.x = 1.4; j.v = 30; j.proxGalao = 1e9;
  j.policias = [[-13, -2.2], [-19, 3.6], [-27, 0.2]].map(([ds, x], i) => ({ id: i, s: j.s + ds, x, v: 30, giro: 0, vx: 0, fase: i * 0.7, fora: false, c: 2.35, l: 0.95 }));
  camera.modo = 'menu'; camera.t = 0;
}
function jogar() {
  som.iniciar(); som.silencio(false); som.ligar(salvo.som); j = criarJogo((Math.random() * 1e9) | 0); j.s = PISTA.trecho * (100 + Math.floor(Math.random() * 5000)); for (const l of [j.transito, j.policias]) for (const c of l) c.s += j.s; j.s0 = j.s; ex.limpar(); mola.y = mola.v = 0; j.proxGalao += j.s; mundo.base = null;
  estado = 'jogo'; modo('jogo'); mostrar(null); camera.modo = 'corrida'; camera.t = 0; dano = 0; tremor = 0; R.mFim.uniforms.uCinza.value = 0; hud.limpar(); alerta('Fuja!'); document.activeElement?.blur(); ultimo = 0; controles.soltar();
}
function pausar() { if (estado !== 'jogo') return; estado = 'pausa'; modo('pausa'); mostrar('tela-pausa'); som.silencio(true); controles.soltar(); }
function continuar() { if (estado !== 'pausa') return; estado = 'jogo'; modo('jogo'); mostrar(null); som.silencio(false); ultimo = 0; }
function sair() { estado = 'menu'; modo('menu'); mostrar('tela-menu'); som.silencio(true); R.mFim.uniforms.uCinza.value = 0; cenaDoMenu(); mundo.base = null; atualizarRecorde(); }
function pego() {
  estado = 'pego'; fimT = 0; som.evento({ tipo: 'pego' }); modo('fim'); controles.soltar(); camera.modo = 'pego'; camera.t = 0; camera.de = { p: cam.position.clone(), q: cam.quaternion.clone(), s: j.s };
  // as viaturas que faltam chegam para fechar o cerco
  const V = [[-6.2, -0.6, 0.12], [1.2, -2.9, -0.35], [6.4, 1.6, 1.15], [0.2, 3.0, 0.3]];
  j.policias = j.policias.filter((p) => !p.fora).sort((a, b) => Math.abs(a.s - j.s) - Math.abs(b.s - j.s)).slice(0, 4); while (j.policias.length < 3) j.policias.push({ s: j.s - 26 - j.policias.length * 9, x: (j.policias.length - 1) * 3, v: 40, giro: 0, vx: 0, fase: j.policias.length, c: 2.35, l: 0.95 });
  j.policias.forEach((p, i) => { p.destino = V[i]; p.de = [p.s - j.s, p.x, p.giro]; p.freando = true; });
}
function resultado() {
  estado = 'fim'; const novo = j.t > salvo.melhor; const antes = salvo.melhor; if (novo) { salvo.melhor = Math.round(j.t * 10) / 10; guardar(); }
  $('fim-tempo').textContent = textoDoTempo(j.t); $('fim-recorde').textContent = novo ? (antes ? `Novo recorde! O anterior era ${textoDoTempo(antes)}.` : 'Este é o seu primeiro recorde.') : '';
  $('fim-melhor').textContent = textoDoTempo(salvo.melhor); const m = j.s - j.s0; $('fim-distancia').textContent = m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`; $('fim-topo').textContent = `${Math.round(j.vTopo * 3.6)} km/h`; $('fim-despistadas').textContent = j.despistadas; mostrar('tela-fim'); atualizarRecorde(); $('btn-de-novo').focus({ preventScroll: true });
}

// ---------- painel ----------
const hud = {
  ant: {}, por(k, v, f) { if (this.ant[k] !== v) { this.ant[k] = v; f(v); } },
  limpar() { this.ant = {}; $('alerta').className = ''; },
  mostrar() {
    const t = partesDoTempo(j.t), n = $('tempo').children; this.por('m', t.min, (v) => { n[0].textContent = v; }); this.por('s', t.seg, (v) => { n[1].textContent = v[0]; n[2].textContent = v[1]; }); this.por('d', t.dec, (v) => { n[3].textContent = v; });
    this.por('v', Math.round(j.v * 3.6), (v) => { $('kmh').textContent = v; }); this.por('n', Math.round(j.nitro * 100), (v) => { $('nitro-nivel').style.transform = `scaleX(${v / 100})`; });
    this.por('c', Math.round(j.cerco * 100), (v) => { $('cerco-nivel').style.transform = `scaleX(${v / 100})`; }); this.por('p', j.cerco > 0.55, (v) => $('cerco').classList.toggle('perigo', v)); this.por('nv', j.nivel, (v) => [...$('nivel').children].forEach((e, i) => e.classList.toggle('on', i < v)));
  },
};
function alerta(t, placa = false) { const a = $('alerta'); a.className = ''; a.replaceChildren(); const b = document.createElement('b'); b.textContent = t; a.append(b); void a.offsetWidth; a.className = placa ? 'ver placa' : 'ver'; }

function tratarEventos() {
  for (const e of j.eventos) {
    if (e.tipo === 'explosao') e.d = Math.abs(e.s - j.s); som.evento(e);
    const cx = j.x, cs = j.s;
    if (e.tipo === 'ponte') alerta('Ponte! Acelere e salte!', true);
    else if (e.tipo === 'aviso') alerta(e.de === 'buraco' ? 'Buraco na pista: desvie!' : 'Tambores: não encoste!', true);
    else if (e.tipo === 'tanque') alerta(e.lado < 0 ? '◀ Fuja para a esquerda!' : 'Fuja para a direita! ▶', true);
    else if (e.tipo === 'salto') alerta(`Salto de ${e.tempo.toFixed(1).replace('.', ',')} s! Mais nitro`);
    else if (e.tipo === 'pouso') { mola.v -= limitar(e.forca * 0.16, 0, 1.6); tremor = Math.max(tremor, limitar(e.forca / 20, 0.08, 0.5)); if (e.forca > 5) for (const l of [-0.8, 0.8]) { faiscas(cx + l, 0.15, cs - 1.2, 7); for (let i = 0; i < 4; i++) part.soltar('agua', cx + l, 0.15, cs + rnd(1.4), l * 3, 1 + Math.random() * 2, j.v * 0.5, 0.3, 0.5, [0.15, 0.165, 0.2], 0.3); } } else if (e.tipo === 'buraco') {
      tremor = Math.max(tremor, 0.62); mola.v -= 1.5; alerta('Caiu no buraco!'); faiscas(cx, 0.2, cs, 12); // água suja e pedras que espirram
      for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28; part.soltar('agua', e.x + Math.cos(a) * 0.8, 0.1, e.s + Math.sin(a) * 0.8, Math.cos(a) * 3, 3 + Math.random() * 3.5, j.v * 0.45 + Math.sin(a) * 3, 0.26, 0.7, [0.17, 0.15, 0.12], 0.5); }
    } else if (e.tipo === 'explosao') { ex.estourar(e.s, e.x, e.forca, R.nomeQ === 'leve', calmo); tremor = Math.max(tremor, limitar((e.forca * 14) / (e.d + 14), 0, 0.85)); } else if (e.tipo === 'sacudida') { tremor = Math.max(tremor, 0.5 + 0.4 * e.forca); dano = Math.max(dano, 0.18 * e.forca); if (e.forca > 0.25) alerta('Cuidado com o fogo!'); } else if (e.tipo === 'batida') { const k = limitar(e.forca / 40, 0.2, 1); tremor = Math.max(tremor, k); dano = k * 0.30; faiscas(cx + (e.dx || 0) * 0.5, 0.6, cs + 2.2, 26 * k); for (let i = 0; i < 7; i++) part.soltar('fumaca', cx + rnd(1), 0.6, cs + 2 + rnd(1), rnd(2), 1 + Math.random(), j.v * 0.5, 0.5, 1.1, [0.20, 0.20, 0.22], 0.5); } else if (e.tipo === 'viatura' || e.tipo === 'raspao') { tremor = Math.max(tremor, 0.35); faiscas(cx + e.lado * 1, 0.6, cs + limitar(e.ds || 0, -2, 2), 12); } else if (e.tipo === 'mureta') { tremor = Math.max(tremor, limitar(e.forca / 20, 0.15, 0.5)); faiscas(cx + e.lado, 0.65, cs, 14); } else if (e.tipo === 'fino') alerta('Tirou fino! Mais nitro'); else if (e.tipo === 'galao') alerta('Nitro!'); else if (e.tipo === 'nivel') alerta(['', '', 'Mais viaturas!', 'Eles vão fechar a rua!', 'Reforço chegando!', 'Todas as viaturas!'][e.nivel]); else if (e.tipo === 'despistou') { alerta('Despistou uma viatura!'); for (let i = 0; i < 10; i++) part.soltar('fumaca', e.x + rnd(1), 0.4, e.s + rnd(2), rnd(2), 1, 12, 0.7, 1.4, [0.22, 0.22, 0.24], 0.5); } else if (e.tipo === 'bloqueio') alerta(e.lado < 0 ? '◀ Bloqueio: vá pela esquerda' : e.lado > 0 ? 'Bloqueio: vá pela direita ▶' : 'Bloqueio: siga em frente', true); else if (e.tipo === 'helicoptero') setTimeout(() => estado === 'jogo' && alerta('Helicóptero!'), 1500); else if (e.tipo === 'pego') pego();
  }
  j.eventos.length = 0;
}
const rnd = (a) => (Math.random() * 2 - 1) * a;
function faiscas(x, y, s, n) { for (let i = 0; i < n; i++) part.soltar('faisca', x + rnd(0.2), y + rnd(0.2), s + rnd(0.4), rnd(5), 1 + Math.random() * 4, j.v * 0.85 + rnd(7), 0.03 + Math.random() * 0.03, 0.25 + Math.random() * 0.45, [9, 4.6, 1.4], 1); }

// ---------- um passo do tempo ----------
let sobraAgua = 0;
const mola = { y: 0, v: 0 }; // amortecedor do carro do jogador
/** Inclina o carro junto com a ladeira; no ar, o bico segue a queda. */
function inclinar(c, dt) { const voa = c.ar > 0.12, alvo = voa ? limitar(Math.atan2(c.vy || 0, Math.max(14, c.v)) * 0.75, -0.26, 0.26) : Math.atan(inclinacao(c.s)); c.arfa = c.arfa === undefined ? alvo : mix(c.arfa, alvo, 1 - Math.exp(-(voa ? 3.5 : 26) * dt)); }
function cair(c, dt) { if (c.ar > 0) { c.vy = (c.vy || 0) - 15 * dt; c.ar = Math.max(0, c.ar + c.vy * dt); } else c.vy = 0; }
function simular(dt) {
  relogio += dt; U.uTempo.value = relogio; girando += (j.v / 0.34) * dt;
  if (j.vitrine) { j.s += j.v * dt; for (const p of j.policias) { p.s += j.v * dt; p.x += Math.sin(relogio * 0.7 + p.fase * 3) * 0.004; } if (j.s > 144 * 50 + 100) { j.s -= 144 * 36; for (const p of j.policias) p.s -= 144 * 36; } } else if (estado === 'jogo') {
    const e = params.has('robo') && window.__piloto ? window.__piloto(j) : controles.ler(); j.ent = e; let r = dt; while (r > 1e-5) { const h = Math.min(r, 1 / 60); passo(j, h, e); r -= h; } tratarEventos();
    if (j.raspando > 0 && j.v > 8) faiscas(j.x + j.ladoRaspa * 0.98, 0.6, j.s - 0.6, 2);
  } else if (estado === 'pego' || estado === 'fim') {
    fimT += dt; const k = suave(limitar(fimT / 2.0, 0, 1)); j.v = Math.max(0, j.v - Math.max(12, j.v * 1.7) * dt); j.freando = true; j.giro = mix(j.giro, -0.32, 1 - Math.exp(-2.2 * dt)); j.x = mix(j.x, limitar(j.x, -3.4, 3.4), 1 - Math.exp(-2 * dt)); j.s += j.v * dt; for (const c of j.transito) { c.v = Math.max(0, c.v - 7 * dt); if (c.s > j.s - 2 && Math.abs(c.s - j.s) < 14) c.s += (14 - Math.abs(c.s - j.s)) * dt * 2; c.s += c.v * dt; }
    for (const p of j.policias) { const [a, b, c] = p.destino; p.s = j.s + mix(p.de[0], a, k); p.x = limitar(mix(p.de[1], j.x + b, k), -PISTA.meia, PISTA.meia); p.giro = mix(p.de[2], c, k); }
    if (estado === 'pego' && fimT > 2.7) resultado(); for (const c of [j, ...j.policias, ...j.transito]) cair(c, dt);
  }
  for (const c of [j, ...j.policias, ...j.transito]) inclinar(c, dt);
  mola.v += (-mola.y * 170 - mola.v * 15 + (j.ar > 0.12 ? 8 : 0)) * dt; mola.y = limitar(mola.y + mola.v * dt, -0.10, 0.08);
  for (const p of j.policias) if (p.queimada && Math.random() < dt * 14) part.soltar('fumaca', p.x + rnd(0.4), 1.1, p.s + 1.3, rnd(0.4), 2.2, p.v * 0.6, 0.6, 1.5, [0.06, 0.055, 0.05], 0.5);
  for (const t of j.tanques) if (t.estourou) { t.k = Math.min(1, (t.k || 0) + dt / 1.1); if (Math.random() < dt * 9) part.soltar('fumaca', t.x + rnd(0.8), 5.6, t.s + rnd(1.6), 0.6 + rnd(0.4), 3.2, rnd(0.5), 1.1, 2.6, [0.045, 0.040, 0.038], 0.6); }
  // água dos pneus
  if (j.ar < 0.12) sobraAgua += dt * (R.nomeQ === 'leve' ? 24 : 55) * limitar(j.v / 45, 0, 1); while (sobraAgua > 1) { sobraAgua--; borrifo(j, 0.8); for (const p of j.policias) if (Math.abs(p.s - j.s) < 40 && Math.random() < 0.45) borrifo(p, 0.6); for (const c of j.transito) if (c.s - j.s < 60 && c.s > j.s - 10 && Math.random() < 0.10) borrifo(c, 0.5); }
  if (j.freando && j.v > 25 && !j.vitrine && j.ar < 0.12 && Math.random() < 0.5) for (const l of [-0.8, 0.8]) part.soltar('fumaca', j.x + l, 0.2, j.s - 1.5, rnd(0.6), 0.7, j.v * 0.3, 0.35, 0.7, [0.24, 0.24, 0.26], 0.35);
  tremor = Math.max(0, tremor - dt * 1.9); dano = Math.max(0, dano - dt * 1.6); base = mundo.ir(j.s); ex.andar(dt, j.s); part.andar(dt, base); moverCamera(dt);
}
function borrifo(c, a) { if (c.ar > 0.12) return; const l = Math.random() < 0.5 ? -1 : 1; part.soltar('agua', c.x + l * (0.78 + rnd(0.12)), 0.12, c.s - (c.c || 2.2) * 0.72, l * (0.3 + Math.random() * 0.8), 0.8 + Math.random() * 1.2, c.v * 0.42, 0.20, 0.42 + Math.random() * 0.22, [0.15, 0.165, 0.20], 0.24 * a * limitar(c.v / 50, 0.2, 1.1)); }

// ---------- câmera ----------
const alvoCam = new THREE.Vector3(), posCam = new THREE.Vector3();
const chase = { x: 0, fov: 60, z: 6.6, rola: 0, ar: 0 };
function moverCamera(dt) {
  camera.t += dt; const z = -(j.s - base), retrato = innerHeight > innerWidth, x = j.x, alt = altura(j.s), rua = (zz) => altura(base - zz);
  if (camera.modo === 'menu') {
    const a = Math.sin(camera.t * 0.10) * 0.22; const lado = retrato ? 0 : 0.7; posCam.set(x - 3.1 + a * 5 + (retrato ? 1.4 : 0), 1.02 + Math.sin(camera.t * 0.13) * 0.18, z - (retrato ? 8.2 : 6.2)); posCam.y += mix(rua(posCam.z), alt, 0.4); alvoCam.set(x + lado, 0.8 + alt, z + 1.2); cam.position.copy(posCam); cam.up.set(0, 1, 0); cam.lookAt(alvoCam); cam.fov = retrato ? 52 : 42;
  } else if (camera.modo === 'pego') {
    const t = camera.t, a = retrato ? 0.42 + t * 0.05 : 0.9 + Math.sin(t * 0.12) * 0.7, k = suave(limitar(t / 1.7, 0, 1)), r = retrato ? 15 : 9.6; posCam.set(x + Math.sin(a) * r, 2.7 + Math.sin(t * 0.3) * 0.3, z - Math.cos(a) * r); posCam.x = limitar(posCam.x, -8.1, 8.1); posCam.y += Math.max(alt, rua(posCam.z)); alvoCam.set(x, 0.6 + alt, z); cam.position.copy(posCam); cam.up.set(0, 1, 0); cam.lookAt(alvoCam);
    if (k < 1) { const p0 = camera.de.p.clone(); p0.z -= j.s - camera.de.s; p0.y += alt - altura(camera.de.s); cam.position.lerpVectors(p0, posCam, k); cam.quaternion.slerpQuaternions(camera.de.q, cam.quaternion.clone(), k); } cam.fov = mix(cam.fov, retrato ? 56 : 46, 1 - Math.exp(-2 * dt)); R.mFim.uniforms.uCinza.value = 0.18 * k;
  } else {
    const v = j.v / CARRO.vMax, kk = 1 - Math.exp(-7 * dt), entra = suave(limitar(camera.t / 1.1, 0, 1)); chase.x = camera.t < 0.05 ? x : mix(chase.x, x * 0.90, kk); const nit = j.usandoNitro ? 1 : 0; chase.z = mix(chase.z, 6.0 + v * 0.7 + nit * 1.1 + (j.emVolta > 0 ? 0.7 : 0), 1 - Math.exp(-3 * dt)); chase.fov = mix(chase.fov, (retrato ? 70 : 54) + v * 12 + nit * 9, 1 - Math.exp(-3.5 * dt)); chase.rola = mix(chase.rola, -j.vx * 0.0032, kk); chase.ar = camera.t < 0.05 ? 0 : mix(chase.ar, j.ar, 1 - Math.exp(-6 * dt)); const zc = z + mix(12, chase.z, entra), hc = Math.max(rua(zc), mix(rua(zc), alt, 0.55)) + chase.ar * 0.8, hv = alt + inclinacao(j.s) * 5.5 + chase.ar * 0.72;
    cam.position.set(chase.x, hc + mix(4.4, 2.02 + v * 0.12, entra), zc); alvoCam.set(mix(chase.x, x, 0.55), hv + (retrato ? 0.55 : 1.02), z - 9); cam.up.set(chase.rola, 1, 0); cam.lookAt(alvoCam); cam.fov = chase.fov;
    if (!calmo) { const q = tremor * tremor * 0.35 + v * v * 0.007; cam.position.x += Math.sin(relogio * 61) * q; cam.position.y += Math.sin(relogio * 73 + 1) * q * 0.8; }
  }
  // deixa o carro na parte livre da tela, ao lado (ou acima) da placa
  const alvoL = camera.modo === 'corrida' ? 0 : 1; chase.lado = camera.modo === 'menu' ? 1 : mix(chase.lado ?? 0, alvoL, 1 - Math.exp(-2.2 * dt)); const w = innerWidth, h = innerHeight; if (chase.lado > 0.002) cam.setViewOffset(w, h, retrato ? 0 : -w * 0.17 * chase.lado, retrato ? h * 0.24 * chase.lado : 0, w, h); else cam.clearViewOffset();
  cam.updateProjectionMatrix();
}

// ---------- põe tudo na cena ----------
const VB = new THREE.Color(0.93, 0.95, 0.98);
const pisca = (f) => { const p = (relogio * 1.45 + f) % 1, o = (c) => { let d = Math.abs(p - c); d = Math.min(d, 1 - d); return Math.pow(Math.max(0, 1 - d / 0.27), 0.6); }; return [o(0.25), o(0.75)]; }; // devagar, sem estrobo (crianças)
const QL = new THREE.Quaternion(), EIXO_X = new THREE.Vector3(1, 0, 0);
function matriz(x, y, s, giro, incl = 0, arf = 0, ladeira = 0) { Q.setFromEuler(E.set(arf, giro, incl, 'YXZ')); if (ladeira) Q.premultiply(QL.setFromAxisAngle(EIXO_X, ladeira)); return MIL.compose(P.set(x, y, -(s - base)), Q, UM); }
const alturaDe = (c) => altura(c.s) + (c.ar || 0); // onde o carro está: a altura da rua mais o quanto ele voou
function doCarro(c, giro, incl = 0, arf = 0, dy = 0) { return matriz(c.x, alturaDe(c) + dy, c.s, giro, incl, arf, c.arfa || 0); }
function rodas(md, m, dir, gira, freio) { const m0 = m.clone(); md.eixos.forEach((ez, e) => { for (const l of [1, -1]) { Q.setFromEuler(E.set(0, (e ? 0 : dir) + (l < 0 ? Math.PI : 0), 0, 'YXZ')); const r = new THREE.Matrix4().compose(P.set(l * md.bitola[e], md.roda[e], ez), Q, S3.set(md.larguraRoda[e], md.roda[e], md.roda[e])); r.multiply(new THREE.Matrix4().makeRotationX(l < 0 ? gira : -gira)); F.rodas.por(r.premultiply(m0), BR, freio); } }); }
function luz(i, x, y, z, raio, r, g, b) { U.uPL.value[i].set(x, y, z, raio); U.uPLc.value[i].set(r, g, b); }
function sombra(i, c, giro, w, l, f = 1 / (1 + (c.ar || 0) * 1.7)) { U.uSombra.value[i].set(c.x, -(c.s - base), Math.sin(giro), Math.cos(giro)); U.uSombraT.value[i].set(w, l, f); }

function montar() {
  base = mundo.ir(j.s); for (const k in F) F[k].zerar(); clarao.zerar(); let ns = 0; const z0 = -(j.s - base);
  const rola = limitar(-j.vx * 0.006, -0.07, 0.07), arf = limitar((j.freando ? 0.018 : 0) - (j.acelerando ? 0.010 : 0) - (j.usandoNitro ? 0.012 : 0), -0.03, 0.03), giro = j.giro - Math.atan2(j.vx, Math.max(12, j.v)) * 0.9;
  const hj = alturaDe(j), lj = Math.tan(j.arfa || 0), m = doCarro(j, giro, rola, -arf, mola.y); F.esporte.por(m, corCarro, j.freando ? 1 : 0, j.usandoNitro ? 1 : 0, 0, 1); rodas(MODELOS.esporte, doCarro(j, giro), limitar(-j.vx * 0.035, -0.4, 0.4), girando, j.freando ? 1 : 0); sombra(ns++, j, giro, 0.86, 2.0);
  luz(0, j.x, hj + 0.42 - lj * 3.1, z0 + 3.1, 8, j.freando ? 5 : 1.1, 0.05, 0.03); if (j.usandoNitro) { luz(1, j.x, hj + 0.40 - lj * 3.4, z0 + 3.4, 12, 1.0, 3.4, 9); for (const l of [-0.16, 0.16]) for (let k = 0; k < 4; k++) clarao.por(j.x + l, hj + 0.42 + mola.y - lj * (2.45 + k * 0.28), z0 + 2.45 + k * 0.28 * (0.8 + Math.random() * 0.4), 0.20 - k * 0.036, 0.5, 1.3, 3.6); } else luz(1, 0, 0, 0, 0, 0, 0, 0);
  const fx = -Math.sin(giro) * 0.9; U.uFarol.value[0].set(j.x, hj + 1.0 + lj * 1.9, z0 - 1.9, 3600); normal3(0, fx, lj - 0.055, -1, 0.915); U.uFarolC.value[0].set(1, 0.93, 0.80);

  const vis = j.policias.filter((p) => p.s < j.s + 220 && p.s > j.s - 160), perto = [...vis].sort((a, b) => Math.abs(a.s - j.s) - Math.abs(b.s - j.s)); let np = 0;
  const parados = j.bloqueios.flatMap((b) => b.carros).filter((c) => c.s < j.s + 480);
  perto.forEach((p, i) => {
    const [r, b] = p.fora ? [0, 0] : pisca(p.fase * 0.16), g = p.giro - (p.fora ? 0 : Math.atan2(p.vx, Math.max(12, p.v)) * 0.8), z = -(p.s - base), h = alturaDe(p), lp = Math.tan(p.arfa || 0); const mt = doCarro(p, g, limitar(-p.vx * 0.006, -0.06, 0.06)); if (p.queimada) p.fuligem = Math.min(0.8, (p.fuligem || 0) + 0.05); F.policia.por(mt, VB, p.fuligem ? -p.fuligem : p.freando ? 1 : 0, r, b, 1); rodas(MODELOS.policia, doCarro(p, g), 0, girando * 1.02 + p.fase, 0);
    if (ns < NSOMBRA) sombra(ns++, p, g, 0.84, 2.1); if (np < 3 && !p.fora) { luz(2 + np, p.x + (r > b ? -0.3 : 0.3), h + 1.85, z + 0.3, 24, r * 12 + b * 0.4, b * 2.0, b * 18 + r * 0.4); np++; }
    clarao.por(p.x - 0.3, h + 1.55, z + 0.25, 0.55, r * 2.6, r * 0.10, r * 0.14); clarao.por(p.x + 0.3, h + 1.55, z + 0.25, 0.55, b * 0.12, b * 0.55, b * 3.2); const cg = Math.cos(g), sg = Math.sin(g); if (cam.position.z < z || true) for (const l of [-0.64, 0.64]) clarao.por(p.x + l * cg - 2.42 * sg, h + 0.66 + lp * 2.42, z - 2.42 * cg - l * sg * -1, 0.34, 1.5, 1.4, 1.15);
  });
  parados.forEach((c) => { const [r, b] = pisca(c.fase * 0.16), z = -(c.s - base); F.policia.por(matriz(c.x, 0, c.s, c.giro), VB, 0, r, b, 0.6); rodas(MODELOS.policia, matriz(c.x, 0, c.s, c.giro), 0, 0, 0); if (ns < NSOMBRA && c.s - j.s < 120) sombra(ns++, c, c.giro, 0.84, 2.1); clarao.por(c.x - 0.3, 1.6, z, 0.9, r * 2.6, r * 0.1, r * 0.14); clarao.por(c.x + 0.3, 1.6, z, 0.9, b * 0.12, b * 0.55, b * 3.2); });
  if (parados.length) { const c = parados[0], [r, b] = pisca(0.1), z = -(c.s - base); if (np < 3 || Math.abs(c.s - j.s) < 70) luz(5, c.x, 1.9, z, 30, r * 16, b * 2.6, b * 24); else luz(5, 0, 0, 0, 0, 0, 0, 0); } else luz(5, 0, 0, 0, 0, 0, 0, 0); for (; np < 3; np++) luz(2 + np, 0, 0, 0, 0, 0, 0, 0);

  const pf = perto.find((p) => !p.fora); if (pf) { const z = -(pf.s - base), s = -Math.sin(pf.giro), lp = Math.tan(pf.arfa || 0); U.uFarol.value[1].set(pf.x, alturaDe(pf) + 0.95 + lp * 2.4, z - 2.4, 1000); normal3(1, s, lp - 0.05, -1, 0.925); U.uFarolC.value[1].set(1, 0.92, 0.80); } else U.uFarol.value[1].w = 0;
  if (j.helicoptero && !j.fim || j.fim && j.helicoptero) { const hx = Math.sin(relogio * 0.43) * 9, hz = z0 - 6 + Math.sin(relogio * 0.31) * 9, tx = j.x + Math.sin(relogio * 0.9) * 2.6, tz = z0 - 7 + Math.cos(relogio * 0.7) * 5; U.uFarol.value[2].set(hx, altura(j.s) + 40, hz + 12, 26000); normal3(2, tx - hx, -40, tz - hz - 12, 0.9935); U.uFarolC.value[2].set(0.72, 0.86, 1); } else U.uFarol.value[2].w = 0;

  for (const c of [...j.transito].sort((a, b) => Math.abs(a.s - j.s) - Math.abs(b.s - j.s))) { const g = c.giro - Math.atan2(c.vx, 24) * 0.8; F[c.tipo].por(doCarro(c, g), c.tipo === 'onibus' || c.tipo === 'caminhao' ? CORES_TRANSITO[[0, 9, 3, 4][c.cor % 4]] : CORES_TRANSITO[c.cor % CORES_TRANSITO.length], c.freando || c.batido > 0 ? 1 : 0.05, 0, 0, 0.8); if (ns < NSOMBRA && Math.abs(c.s - j.s) < 110) sombra(ns++, c, g, c.l - 0.08, c.c - 0.12); const z = -(c.s - base), h = alturaDe(c); if (cam.position.z < z) for (const l of [-0.65, 0.65]) clarao.por(c.x + l, h + 0.68, z - c.c - 0.05, 0.3, 1.3, 1.2, 1.0); }
  // buracos (desenhados dentro do shader da rua), cones, tambores e caminhão-tanque
  const bu = U.uBuraco.value, B = j.buracos.filter((b) => b.s < j.s + 330).sort((a, b) => a.s - b.s).slice(0, NBURACO); bu.forEach((u, i) => { const b = B[i]; if (b) u.set(b.x, -(b.s - base), b.r, b.r > 1.6 ? -b.fundo : b.fundo); else u.z = 0; });
  const ambar = (x, y, s, fase) => { const k = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(relogio * 5.2 + fase * 6)), d = s - j.s; clarao.por(x, y, -(s - base), 0.42 + limitar(d * 0.011, 0, 1.5), 3.8 * k, 1.5 * k, 0.12 * k); return k; }; // luz de aviso: pulsa devagar e cresce com a distância, para dar tempo de desviar
  for (const c of j.cones) { if (c.s > j.s + 300) continue; const h = altura(c.s) + c.y + Math.abs(Math.sin(c.tomba)) * (c.luz ? 0.1 : 0.15); if (!c.luz) F.cone.por(matriz(c.x, h, c.s, c.giro, 0, c.tomba), BR); else F.cavalete.por(matriz(c.x, h, c.s, c.solto ? c.giro : 0, 0, c.tomba), BR, c.solto ? 0 : ambar(c.x, h + 1.14, c.s, c.fase)); }
  for (const t of j.tambores) { if (t.s > j.s + 300) continue; F.tambor.por(matriz(t.x, altura(t.s), t.s, t.giro), BR); if (t.id % 3 === 0) ambar(t.x, altura(t.s) + 0.98, t.s, t.giro); if (ns < NSOMBRA && t.s - j.s < 70) sombra(ns++, t, 0, 0.2, 0.2); }
  for (const t of j.tanques) { if (t.s > j.s + 480) continue; const p = 0.5 + 0.5 * Math.sin(relogio * 6), z = -(t.s - base); F.tanque.por(matriz(t.x, altura(t.s), t.s, t.giro), BR, t.estourou ? -limitar((t.k || 0) * 4, 0.35, 1) : 0.25); if (ns < NSOMBRA) sombra(ns++, t, t.giro, 1.1, 4.2); if (!t.estourou) for (const l of [-0.95, 0.95]) clarao.por(t.x + l + 4.5 * Math.sin(t.giro), 1.45, z + 4.5, 0.55, 3.4 * p, 1.4 * p, 0.1 * p); }
  ex.montar(base, cam, luz, j.tanques.filter((t) => t.estourou && t.k > 0).map((t) => { t.sem = t.id * 7.3; return t; }), relogio);
  for (; ns < NSOMBRA; ns++) U.uSombraT.value[ns].z = 0;
  galoesNaCena(); for (const k in F) F[k].pronto(); clarao.pronto();
  // cor dos postes muda devagar de um bairro para o outro
  const alvo = bairro(Math.floor(j.s / PISTA.trecho)) === 'orla' ? [1, 0.60, 0.29] : [1, 0.72, 0.46], cp = U.uPoste.value; cp.setRGB(mix(cp.r, alvo[0], 0.02), mix(cp.g, alvo[1], 0.02), mix(cp.b, alvo[2], 0.02));
}
function normal3(i, x, y, z, w) { const l = Math.hypot(x, y, z); U.uFarolD.value[i].set(x / l, y / l, z / l, w); }

let malhaGalao;
function galoesNaCena() {
  if (!malhaGalao) { const g = new THREE.CapsuleGeometry(0.26, 0.55, 6, 14), m = new THREE.ShaderMaterial({ vertexShader: 'varying vec3 n; varying vec3 v; varying float y; void main(){ n=normalize(mat3(viewMatrix*instanceMatrix)*normal); y=position.y; vec4 p=viewMatrix*instanceMatrix*vec4(position,1.); v=-p.xyz; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec3 n,v; varying float y; void main(){ float f=pow(1.-abs(dot(normalize(n),normalize(v))),1.6); float a=smoothstep(.03,.0,abs(abs(y)-.20)-.02); gl_FragColor=vec4(vec3(.10,.75,1.5)*(.5+f*3.5)+vec3(1.4,2.2,2.6)*a,1.); }' }); malhaGalao = new THREE.InstancedMesh(g, m, 6); malhaGalao.frustumCulled = false; cena.add(malhaGalao); }
  let n = 0; for (const g of j.galoes) { if (n >= 6 || g.s > j.s + 260) continue; const h = altura(g.s) + 0.85; MIL.compose(P.set(g.x, h + Math.sin(relogio * 3) * 0.1, -(g.s - base)), Q.setFromEuler(E.set(0, relogio * 2, 0.42)), UM); malhaGalao.setMatrixAt(n++, MIL); clarao.por(g.x, h, -(g.s - base), 1.3, 0.12, 0.6, 1.1); } malhaGalao.count = n; malhaGalao.visible = n > 0; malhaGalao.instanceMatrix.needsUpdate = true;
}

function ver() {
  montar(); const op = { espelho: false }; const u = R.mFim.uniforms, jogando = estado === 'jogo' || estado === 'pausa';
  if (jogando) { const r = $('espelho').getBoundingClientRect(), z = -(j.s - base); op.espelho = r.width > 0; op.caixaEspelho = { x: r.left, y: r.top, w: r.width, h: r.height }; const h = alturaDe(j); R.camEspelho.position.set(j.x * 0.9, h + 1.75, z + 2.35); R.camEspelho.lookAt(j.x * 0.9, h + 1.0 - Math.tan(j.arfa || 0) * 34, z + 40); R.camEspelho.updateMatrixWorld(); }
  let sr = 0, sb = 0; if (estado === 'jogo') for (const p of j.policias) if (!p.fora) { const k = limitar(1 - Math.abs(p.s - j.s) / 16, 0, 1), [r, b] = pisca(p.fase * 0.16); sr = Math.max(sr, k * r); sb = Math.max(sb, k * b); } u.uSirene.value.set(sr * 0.22, sb * 0.22);
  u.uVel.value = calmo || camera.modo !== 'corrida' ? 0 : limitar((j.v - 38) / 40, 0, 1) * 0.10 + (j.usandoNitro ? 0.13 : 0); u.uCentro.value.set(0.5, 0.56); u.uDano.value = dano;
  // o espelho da rua: o plano da pista uns metros à frente do olhar
  { const e = cam.matrixWorld.elements, zp = cam.position.z + (e[10] > 0 ? -9 : 9), s = base - zp; op.espelhoDaRua = { z: zp, y: altura(s), a: Math.atan(inclinacao(s)) }; }
  { const o = ex.onda, w = u.uOnda.value; w.w = 0; if (o) { P.set(o.x, altura(o.s) + 1, -(o.s - base)); const d = P.distanceTo(cam.position); P.project(cam); if (P.z < 1) { const k = o.t / 0.55; w.set(P.x * 0.5 + 0.5, P.y * 0.5 + 0.5, (o.f * 26 * Math.sqrt(k)) / (d * 1.1 + 4), 0.020 * (1 - k) * (1 - k) * Math.min(1, 40 / d)); } } }
  ex.fogo.uPassosF.value = R.q.fogo; chuva.u.uVel.value = j.v; chuva.g.instanceCount = R.q.chuva; chuva.mesh.visible = R.q.chuva > 0; R.desenhar(cam, op);
}

// ---------- quadro a quadro ----------
let soma = 0, quadros = 0;
function quadro(t) {
  requestAnimationFrame(quadro); if (window.__parado) return; if (document.hidden) { ultimo = 0; return; }
  const dt = ultimo ? Math.min(0.05, (t - ultimo) / 1000) : 1 / 60, real = ultimo ? t - ultimo : 16; ultimo = t;
  if (estado !== 'pausa') { const lento = estado === 'pego' ? mix(0.35, 1, limitar(fimT / 1.4, 0, 1)) : 1; simular(dt * lento); }
  ver(); if (estado === 'jogo') hud.mostrar();
  if (som.ctx) som.quadro({ v: j.v, acel: j.acelerando, nitro: j.usandoNitro, derrapa: limitar((Math.abs(j.vx) - 8) / 6, 0, 1) + (j.freando && j.v > 15 ? 0.7 : 0), policias: j.policias.filter((p) => !p.fora).map((p) => ({ d: Math.abs(p.s - j.s), lado: (p.x - j.x) / 5 })).sort((a, b) => a.d - b.d).slice(0, 2), heli: j.helicoptero && estado === 'jogo', mudo: estado !== 'jogo' });
  // qualidade automática: baixa ou sobe a nitidez conforme a velocidade do aparelho
  if (salvo.qualidade === 'auto' && real < 400) { soma += real; if (++quadros >= 50) { const ms = soma / quadros; soma = quadros = 0; if (ms > 21.5) { if (R.escala > 0.68) R.escala *= 0.86; else if (R.nomeQ !== 'leve') { R.usar(R.nomeQ === 'alta' ? 'media' : 'leve'); R.escala = 1; } ajustar(); } else if (ms < 13.5 && R.escala < 1) { R.escala = Math.min(1, R.escala * 1.08); ajustar(); } } }
  if (!$('tela-graficos').hidden && R.quadro % 20 === 0) $('contagem').textContent = `Instanciamento: ${(mundo.total + 0).toLocaleString('pt-BR')} objetos do cenário em só ${Object.keys(mundo.L).length} desenhos. Quadro todo: ${R.info.chamadas} desenhos.`;
}
function ajustar() { marcarEspelho(); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); R.tamanho(innerWidth, innerHeight, devicePixelRatio || 1); }

// ---------- preferências e botões ----------
function aplicarPreferencias() {
  const q = params.get('qualidade') || salvo.qualidade; if (params.has('qualidade')) salvo.qualidade = q; const celular = matchMedia('(pointer:coarse)').matches; R.usar(q === 'auto' || !['leve', 'media', 'alta'].includes(q) ? (celular ? 'media' : 'alta') : q); R.escala = 1; Object.assign(R.efeitos, salvo.efeitos); R.filtro = FILTROS[salvo.filtro] ? salvo.filtro : 'cinema'; pintarBotoes();
}
function pintarBotoes() {
  document.querySelectorAll('[data-qualidade]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.qualidade === salvo.qualidade)); document.querySelectorAll('[data-filtro]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.filtro === R.filtro));
  document.querySelectorAll('[data-efeito]').forEach((b) => { const v = R.efeitos[b.dataset.efeito]; b.setAttribute('aria-checked', v); b.setAttribute('aria-label', b.parentElement.querySelector('span').firstChild.textContent); }); $('nome-filtro').textContent = `filtro ${FILTROS[R.filtro].nome}`;
  $('btn-som').textContent = salvo.som ? 'Som ligado' : 'Som desligado'; $('btn-som').setAttribute('aria-pressed', salvo.som); corCarro.set((CORES[salvo.cor] || CORES[0])[1]); document.querySelectorAll('#cores button').forEach((b, i) => b.setAttribute('aria-pressed', i === salvo.cor));
}
CORES.forEach(([n, c], i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.cor = n; b.style.setProperty('--c', c); b.setAttribute('aria-label', `Carro ${n}`); b.onclick = () => { salvo.cor = i; guardar(); pintarBotoes(); }; $('cores').append(b); });
$('btn-fugir').onclick = jogar; $('btn-de-novo').onclick = jogar; $('btn-pausar').onclick = pausar; $('btn-continuar').onclick = continuar; $('btn-sair').onclick = sair; $('btn-menu').onclick = sair;
$('btn-som').onclick = () => { salvo.som = !salvo.som; guardar(); som.ligar(salvo.som); pintarBotoes(); };
for (const id of ['btn-graficos', 'btn-graficos-pausa']) $(id).onclick = () => { voltaGraficos = id === 'btn-graficos' ? 'tela-menu' : 'tela-pausa'; mostrar('tela-graficos'); };
$('btn-graficos-pronto').onclick = () => mostrar(voltaGraficos);
document.querySelectorAll('[data-qualidade]').forEach((b) => { b.onclick = () => { salvo.qualidade = b.dataset.qualidade; guardar(); params.delete('qualidade'); aplicarPreferencias(); ajustar(); }; });
document.querySelectorAll('[data-filtro]').forEach((b) => { b.onclick = () => { R.filtro = salvo.filtro = b.dataset.filtro; R.efeitos.cor = salvo.efeitos.cor = true; guardar(); pintarBotoes(); }; });
document.querySelectorAll('[data-efeito]').forEach((b) => { b.onclick = () => { const k = b.dataset.efeito; R.efeitos[k] = salvo.efeitos[k] = !R.efeitos[k]; guardar(); pintarBotoes(); }; });
addEventListener('resize', () => R && ajustar());
document.addEventListener('visibilitychange', () => { if (document.hidden) { pausar(); som.suspender(true); } else som.suspender(false); });
$('tela').addEventListener('webglcontextlost', (e) => { e.preventDefault(); pausar(); });
comecar().catch(erro);
