import * as THREE from 'three';
import { CARRO, PISTA, BOX, ITENS, CORRIDA } from './config.js';
import { altura, inclinacao, REPETE, usarPista, pista as qualPista, emBase, acostamento, meia, ilha, largo, curvatura, curvar, ruaEm } from './pista.js';
import { criarJogo, passo, textoDoTempo, tempoFinal } from './jogo.js';
import { criarCorrida, passoCorrida, pilotar } from './corrida.js';
import { Arsenal, frotasDaCorrida, CORES_BOTS, SombraDeContato } from './arsenal.js';
import { solEm } from './clima.js';
import { U, NSOMBRA, NBURACO, criarRuido, carregarTexturas } from './materiais.js';
import { carregarModelos, PINTURA, VIDRO_ESCURO } from './modelo.js';
import { criarFrotas, MODELOS, RODAS_GRANDES, CORES_TRANSITO, DANOS } from './carros.js';
import { Mundo, ambiente, bairro } from './mundo.js';
import { Render, FILTROS } from './render.js';
import { Sombras } from './sombras.js';
import { Particulas, Chuva, Clarao } from './particulas.js';
import { Explosoes } from './explosao.js';
import { Som } from './som.js';
import { Controles } from './controles.js';
import { Marcas } from './marcas.js';
import { Painel } from './painel.js';
import { ICONES } from './icones.js';
import { Gravador, cameraDeTV } from './replay.js';
import { Online } from './sala.js';

const $ = (id) => document.getElementById(id), corpo = document.body, params = new URLSearchParams(location.search);
const mix = (a, b, t) => a + (b - a) * t, limitar = (v, a, b) => Math.min(b, Math.max(a, v)), suave = (t) => t * t * (3 - 2 * t);
const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---------- o que fica guardado (só neste aparelho): melhor tempo e preferências ----------
const CHAVE = 'reta-final:1';
const salvo = { melhor: 0, cambio: 'auto', tracao: 'traseira', abs: true, ctrl: true, ceu: 'sol', tempo: 'seco', cor: 0, pilotos: 8, camera: 'atras', corrida: 0, volta: 0, qualidade: 'auto', filtro: 'cinema', som: true, efeitos: {} };
try { Object.assign(salvo, JSON.parse(localStorage.getItem(CHAVE) || '{}')); } catch { /* aba privada: joga sem guardar */ }
if (salvo.estilo !== 2) Object.assign(salvo, { estilo: 2, ceu: 'sol', tempo: 'seco', cor: 0 }); // visual novo: quem já jogava também começa no fim de tarde, com o carro vermelho
const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(salvo)); } catch { /* aba privada */ } };

const CORES = [['vermelho', '#bb1a0d'], ['amarelo', '#f0b000'], ['branco', '#e9edf2'], ['azul', '#0a53d6'], ['preto', '#14161b']];
const cena = new THREE.Scene(); cena.fog = new THREE.FogExp2(new THREE.Color(0.82, 0.68, 0.54), 0.0013); // a névoa do fim de tarde, da cor do horizonte: quem desenha é o passo final (render.js)
const cam = new THREE.PerspectiveCamera(60, 1, 0.3, 1200); cam.layers.enable(1); cam.layers.enable(3);
let contato, arsenal, marcas, bandeiras, fita, tv, chama = 0; // fita: o replay que está passando
const rec = new Gravador(), painel = new Painel($('telemetria'), $('circuito'), $('mapa'));
let R, mundo, F, part, chuva, clarao, ex, estado = 'carregando', j, ultimo = 0, relogio = 0, base = 0, camera = { modo: 'menu', t: 0 }, tremor = 0, dano = 0, corCarro = new THREE.Color(CORES[0][1]), girando = 0, fimT = 0;
const som = new Som(), MIL = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), UM = new THREE.Vector3(1, 1, 1), V3 = new THREE.Vector3(), BR = new THREE.Color(1, 1, 1), S3 = new THREE.Vector3();
const controles = new Controles(() => (estado === 'jogo' ? pausar() : estado === 'pausa' ? continuar() : estado === 'replay' ? fecharReplay() : 0), () => trocarCamera());

function erro(e) { console.error(e); $('tela-menu').hidden = true; $('tela-erro').hidden = false; }

async function comecar() {
  R = new Render($('tela'), cena);
  let a = 20261; U.uRuido.value = criarRuido(() => (a = (a * 48271) % 2147483647) / 2147483647);
  $('giro-titulo').innerHTML = Array.from({ length: 40 }, (_, i) => `<path d="M${i * 8 + 1.6} 0H${i * 8 + 8}L${i * 8 + 6.4} 12H${i * 8}Z" fill="${i > 34 ? '#ff3b2f' : i > 27 ? '#ffffff30' : '#f5f6f7'}"/>`).join('');
  const b = $('btn-fugir'); await Promise.all([600, 800, 900].map((p) => document.fonts.load(`${p} 30px Overpass`, 'AÇÃO').catch(() => 0)));
  const vemOsCarros = carregarModelos();
  const T = await carregarTexturas(['asfalto', 'calcada', 'parede', 'palmeira', 'areia'], (k) => { b.textContent = `Carregando ${Math.round(k * 100)}%`; });
  AMB.forEach((a) => { a.t = ambiente(R.r, a.k); }); mundo = new Mundo(cena, T); F = { ...criarFrotas(await vemOsCarros, PINTURA, VIDRO_ESCURO), ...frotasDaCorrida() }; arsenal = new Arsenal(cena); for (const k in F) cena.add(F[k].mesh, ...(F[k].partes || []).map((f) => f.mesh)); R.sombras = new Sombras(F, mundo);
  part = new Particulas(cena); chuva = new Chuva(cena); clarao = new Clarao(cena); contato = new SombraDeContato(cena, NSOMBRA); ex = new Explosoes(cena, F, part, clarao); marcas = new Marcas(cena); bandeiras = fazerBandeiras();
  aplicarPreferencias(); cenaDoMenu(); ajustar(); aquecer(); requestAnimationFrame(quadro);
  b.textContent = 'Fugir'; b.disabled = $('btn-corrida').disabled = false; estado = estado === 'carregando' ? 'menu' : estado; atualizarRecorde();
  window.__pilotar = pilotar; window.__acost = acostamento; window.__reta = { get j() { return j; }, set j(v) { j = v; }, R, cam, mundo, arsenal, correr, online, passar: (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) simular(dt); }, ver, F, get estado() { return estado; }, camera, U, hud, som, salvo, ex, rec, marcas, painel, jogar, verReplay, simular, mostrar, get fita() { return fita; } };
}

// Desenha uma vez cada tipo de carro embaixo do chão: as texturas já ficam prontas e o jogo não dá travadinha depois.
function aquecer() {
  bandeiras.count = 1; bandeiras.setMatrixAt(0, MIL.makeTranslation(0, -30, -20)); marcas.riscar('a', 0, j.s, 1); marcas.riscar('a', 0, j.s + 1, 1); simular(1 / 60); montar(); for (const k in F) if (!F[k].n) { F[k].por(MIL.makeTranslation(0, -30, -20), BR); F[k].pronto(); }
  ex.fogo.por(0, -30, -20, 3, 0.3, 1, 0, -40); ex.fogo.pronto(cam); malhaGalao.count = 1; malhaGalao.visible = true; malhaGalao.setMatrixAt(0, MIL.makeTranslation(0, -30, -20)); R.desenhar(cam, { espelho: true });
}

// ---------- telas ----------
const telas = ['tela-menu', 'tela-pausa', 'tela-fim', 'tela-graficos', 'tela-carro', 'tela-corrida', 'tela-entrar', 'tela-conta', 'tela-sala', 'tela-chegada'];
let voltaGraficos = 'tela-menu';
function marcarEspelho() { corpo.classList.toggle('sem-espelho', !!R && !R.q.espelho); corpo.classList.toggle('manual', salvo.cambio === 'manual'); corpo.classList.toggle('dia', !!hud.dia); }
function mostrar(t) { for (const q of telas) $(q).hidden = q !== t; }
function modo(m) { corpo.className = m; marcarEspelho(); controles.jogando = m.startsWith('jogo'); }
/** O nome do modo, com a marca da corrida quando a partida é uma corrida (o painel muda de cara). */
const comCorrida = (m) => (j?.corrida ? `${m} corrida` : m);
function atualizarRecorde() { const r = $('recorde'); r.hidden = !salvo.melhor; r.textContent = `Seu melhor tempo: ${textoDoTempo(salvo.melhor)}`; $('melhor-hud').textContent = salvo.melhor ? `melhor ${textoDoTempo(salvo.melhor)}` : ''; }

/** Volta para a avenida reta da fuga, se a última partida foi uma corrida. */
function pistaDaFuga() { if (qualPista().corrida) { usarPista(null); mundo.trocar(); } }
const ajustes = () => ({ manual: salvo.cambio === 'manual', tracao: salvo.tracao, abs: salvo.abs, ctrl: salvo.ctrl, tempo: salvo.tempo });
function cenaDoMenu() { // o carro andando com as viaturas atrás, sem trânsito
  ex.limpar(); fita = null; pistaDaFuga(); painel.cor = corDe; const s = PISTA.trecho * 14 + 20; j = criarJogo(5, { ...ajustes(), s }); j.transito = []; j.vitrine = true; j.x = 1.4; j.v = 30; j.motor.rpm = 3600; j.chuva = salvo.tempo === 'chuva' ? 1 : 0; marcas.limpar(s);
  j.policias = [[-13, -2.2], [-19, 3.6], [-27, 0.2]].map(([ds, x], i) => ({ id: i, s: j.s + ds, x, v: 30, giro: 0, vx: 0, ar: 0, fase: i * 0.7, fora: false, c: 2.35, l: 0.95 }));
  camera.modo = 'menu'; camera.t = 0; clima(1);
}
function jogar() {
  som.iniciar(); som.silencio(false); som.ligar(salvo.som); fita = null; $('replay').hidden = true; pistaDaFuga();
  j = criarJogo((Math.random() * 1e9) | 0, { ...ajustes(), s: PISTA.trecho * REPETE * (1 + Math.floor(Math.random() * 60)) }); ex.limpar(); marcas.limpar(j.s); rec.limpar(); mola.y = mola.v = 0; chama = 0; mundo.base = null; clima(1);
  estado = 'jogo'; modo('jogo'); mostrar(null); camera.modo = 'corrida'; camera.t = 0; dano = 0; tremor = 0; R.mFim.uniforms.uCinza.value = 0; hud.limpar(); alerta('Fuja!'); document.activeElement?.blur(); ultimo = 0; controles.soltar();
}
/** Começa a corrida. op: { pilotos, semente, pessoas, eu, dono, rede } (sem pessoas: contra os bots). */
function correr(op = {}) {
  som.iniciar(); som.silencio(false); som.ligar(salvo.som); fita = null; $('replay').hidden = true;
  j = criarCorrida(op.semente || (1 + Math.random() * 1e8) | 0, { pilotos: salvo.pilotos, cor: salvo.cor, ...ajustes(), ...op }); if (op.rede) j.rede = []; mundo.trocar(); ex.limpar(); marcas.limpar(j.s); rec.limpar(); mola.y = mola.v = 0; chama = 0; clima(1); arsenal.de = null;
  estado = 'jogo'; modo('jogo corrida'); mostrar(null); camera.modo = 'corrida'; camera.t = 0; dano = 0; tremor = 0; R.mFim.uniforms.uCinza.value = 0; hud.limpar(); document.activeElement?.blur(); ultimo = 0; controles.soltar(); return j;
}
function pausar() { if (estado !== 'jogo') return; estado = 'pausa'; $('pausa-texto').hidden = !j.rede; $('pausa-titulo').textContent = j.rede ? 'A corrida continua!' : 'Pausado'; modo(comCorrida('pausa')); mostrar('tela-pausa'); som.silencio(true); controles.soltar(); }
function continuar() { if (estado !== 'pausa') return; estado = 'jogo'; modo(comCorrida('jogo')); mostrar(null); som.silencio(false); ultimo = 0; }
function sair() { online.largar(); irParaOMenu(); }
function irParaOMenu() { $('replay').hidden = true; estado = 'menu'; modo('menu'); mostrar('tela-menu'); som.silencio(true); R.mFim.uniforms.uCinza.value = 0; cenaDoMenu(); mundo.base = null; atualizarRecorde(); }
function pego() {
  estado = 'pego'; fimT = 0; modo('fim'); controles.soltar(); camera.modo = 'pego'; camera.t = 0; camera.de = { p: cam.position.clone(), q: cam.quaternion.clone(), s: j.s };
  // as viaturas que faltam chegam para fechar o cerco
  const V = [[-6.2, -0.6, 0.12], [1.2, -2.9, -0.35], [6.4, 1.6, 1.15], [0.2, 3.0, 0.3]];
  j.policias = j.policias.filter((p) => !p.fora).sort((a, b) => Math.abs(a.s - j.s) - Math.abs(b.s - j.s)).slice(0, 4); while (j.policias.length < 3) j.policias.push({ s: j.s - 26 - j.policias.length * 9, x: (j.policias.length - 1) * 3, v: 40, giro: 0, vx: 0, fase: j.policias.length, c: 2.35, l: 0.95 });
  j.policias.forEach((p, i) => { p.destino = V[i]; p.de = [p.s - j.s, p.x, p.giro]; p.freando = true; });
}
// ---------- a chegada da corrida ----------
/** Você cruzou a linha: o carro segue sozinho, a câmera dá a volta nele e o resultado aparece, com quem ainda está correndo. */
function chegou() {
  estado = 'chegada'; fimT = 0; modo('fim'); controles.soltar(); camera.modo = 'chegou'; camera.t = 0; camera.de = { p: cam.position.clone(), q: cam.quaternion.clone(), s: j.s }; som.silencio(false);
  const antes = salvo.corrida, t = j.chegou, melhor = !antes || t < antes, m = j.melhorVolta, vAntes = salvo.volta, volta = m && (!vAntes || m < vAntes); if (melhor) salvo.corrida = Math.round(t * 100) / 100; if (volta) salvo.volta = Math.round(m * 100) / 100; guardar();
  $('chegada-titulo').textContent = j.lugar === 1 ? 'Você venceu!' : `Você chegou em ${j.lugar}º`; $('chegada-tempo').textContent = textoDoTempo(t);
  $('chegada-recorde').textContent = melhor && antes ? `Novo recorde de corrida! O anterior era ${textoDoTempo(antes)}.` : volta && vAntes ? `Sua volta mais rápida: ${textoDoTempo(m)}!` : '';
  $('chegada-voltas').textContent = `Voltas: ${j.tempos.map(textoDoTempo).join(' · ')}`; hud.ant = {};
}
function listaDaChegada() {
  const q = online.botaoDaChegada() || { texto: 'Correr de novo', pode: true }; hud.por('denovo', q.texto, (v) => { $('btn-correr-de-novo').textContent = v; $('btn-correr-de-novo').disabled = !q.pode; });
  const L = j.ordem || j.corredores, k = L.map((c) => `${c.id}:${c.chegou ? 1 : 0}`).join() + j.encerrou; if (hud.ant.lista === k) return; hud.ant.lista = k;
  $('chegada-lista').replaceChildren(...L.map((c, i) => { const li = document.createElement('li'), b = document.createElement('b'), q = document.createElement('i'), s = document.createElement('span'), e = document.createElement('em'); b.textContent = `${i + 1}º`; q.style.setProperty('--c', corDe(c)); s.textContent = c.nome; e.textContent = c.chegou ? textoDoTempo(c.chegou) : j.encerrou ? 'não chegou' : 'correndo'; if (c === j) li.className = 'eu'; li.append(b, q, s, e); return li; })); const eu = $('chegada-lista').querySelector('.eu'); if (eu) $('chegada-lista').scrollTop = eu.offsetTop - $('chegada-lista').offsetTop - $('chegada-lista').clientHeight / 2;
}

const MOTIVOS = { policia: 'A polícia te pegou!', explosao: 'A explosão te pegou!', motor: 'Seu carro parou e a polícia chegou!' };
function resultado() {
  estado = 'fim'; const t = tempoFinal(j), antes = salvo.melhor, novo = t > antes; if (novo) { salvo.melhor = Math.round(t * 10) / 10; guardar(); }
  $('fim-titulo').textContent = MOTIVOS[j.motivo] || MOTIVOS.policia; $('fim-rotulo').textContent = j.pena ? `Seu tempo de fuga (com ${j.pena} s de penalidade)` : 'Seu tempo de fuga';
  $('fim-tempo').textContent = textoDoTempo(t); $('fim-recorde').textContent = novo ? (antes ? `Novo recorde! O anterior era ${textoDoTempo(antes)}.` : 'Este é o seu primeiro recorde.') : '';
  $('fim-melhor').textContent = textoDoTempo(salvo.melhor); const m = j.s - j.s0; $('fim-distancia').textContent = m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`; $('fim-topo').textContent = `${Math.round(j.vTopo * 3.6)} km/h`; $('fim-dribles').textContent = j.dribles; $('fim-despistadas').textContent = j.despistadas; $('fim-motor').textContent = `${Math.round((j.semMotor ?? j.forca) * 100)}%`;
  $('btn-replay').hidden = rec.dura < 3; mostrar('tela-fim'); atualizarRecorde(); $('btn-de-novo').focus({ preventScroll: true });
}

// ---------- replay ----------
function verReplay() {
  if (rec.dura < 3) return; fita = { t: 0, dura: rec.dura, real: j }; j = rec.em(0); ex.limpar(); marcas.limpar(j.s); part.limpar(); tv = null; chama = 0; tremor = dano = 0; estado = 'replay'; modo('replay'); mostrar(null); $('replay').hidden = false; som.silencio(false); camera.modo = 'tv'; camera.t = 0; mundo.base = null; R.mFim.uniforms.uCinza.value = 0;
}
function fecharReplay() {
  if (estado !== 'replay') return; j = fita.real; fita = null; $('replay').hidden = true; ex.limpar(); mundo.base = null; estado = 'fim'; modo('fim'); camera.modo = 'pego'; camera.t = 9; mostrar('tela-fim'); $('btn-replay').focus({ preventScroll: true });
}

// ---------- painel ----------
const hud = {
  ant: {}, por(k, v, f) { if (this.ant[k] !== v) { this.ant[k] = v; f(v); } },
  limpar() { this.ant = {}; this.visto = null; $('luzes').className = ''; $('setores').replaceChildren(); $('alerta').className = ''; ate = 0; for (const id of ['pena-hud', 'km-hud']) $(id).textContent = ''; },
  mostrar(dt) {
    this.por('m', relogioDaCorrida(j.t), (v) => { $('tempo').textContent = v; }); this.por('dia', U.uSol.value > 0.6 && U.uChuva.value < 0.5, (v) => { this.dia = v; corpo.classList.toggle('dia', v); });
    qfps.n++; qfps.t += qfps.dt; if (qfps.t > 0.5) { this.por('fp', Math.round(qfps.n / qfps.t), (v) => { $('fps').textContent = `${v} FPS`; }); qfps.n = qfps.t = 0; }
    if (j.corrida) { this.corrida(); painel.desenhar(j, dt, relogio); return; }
    this.por('pe', j.pena, (v) => { $('pena-hud').innerHTML = v ? `−${v} s<span> de penalidade</span>` : ''; });
    const perto = j.maisPerto < 32; this.por('po', perto ? `Polícia a ${Math.max(1, Math.round(j.maisPerto))} m` : j.box.esconde > 0 ? 'A polícia te perdeu de vista' : `Polícia: até ${Math.round((j.vPolicia || 0) * 3.6)} km/h`, (v) => { $('policia-hud').textContent = v; }); this.por('p', j.perigo > 0.9, (v) => $('cerco').classList.toggle('perigo', v));
    this.por('nv', j.nivel, (v) => [...$('nivel').children].forEach((e, i) => e.classList.toggle('on', i < v))); this.por('bx', j.box.em > 0.15, (v) => { if (v) alerta('Trocando pneus, abastecendo e consertando…', 1); });
    painel.desenhar(j, dt, relogio);
  },
  corrida() {
    const p = j.pista; this.por('lg', j.lugar, (v) => { const L = $('lugar'); $('lugar-n').textContent = `${v} / ${j.corredores.length}`; L.className = this.lugar && j.t > 3 ? (v < this.lugar ? 'subiu' : 'desceu') : ''; this.lugar = v; this.lugarAte = relogio + 1.2; }); if (relogio > this.lugarAte) this.por('lc', this.lugarAte, () => { $('lugar').className = ''; });
    this.por('vo', Math.min(j.volta, p.voltas), (v) => { $('volta-n').textContent = `LAP ${v} / ${p.voltas}`; });
    // as cinco luzes da largada, iguais às do pórtico
    const L = luzesAcesas(); this.por('lu', j.largada > 0 ? L : j.t < 1.3 ? 9 : -1, (v) => { const e = $('luzes'); e.className = v < 0 ? '' : v === 9 ? 'ver vale' : 'ver'; [...e.children].forEach((i, n) => i.classList.toggle('on', n < v && v < 9)); });
    // o item: enquanto sorteia, os desenhos passam; depois fica o que saiu
    const N = Object.keys(ITENS), item = j.sorteio > 0 ? N[Math.floor(relogio * 7) % N.length] : j.item || '', tem = !!j.item && !(j.sorteio > 0); this.por('it', item + tem, () => { $('item-icone').innerHTML = ICONES[item] || ICONES['']; $('item-nome').textContent = tem ? ITENS[item].nome : j.sorteio > 0 ? '…' : ''; const b = $('btn-item'); b.classList.toggle('tem', tem); b.setAttribute('aria-label', tem ? `Usar: ${ITENS[item].nome}` : 'Sem item'); });
    const rua = ruaEm(j.s)?.nome || ''; this.por('ru', rua, (v) => { if (this.rua && v !== this.rua) alerta(v, 0, 'rua'); this.rua = v; });
    this.por('st', `${j.volta}-${j.setores.length}`, () => { const S = j.setores.length || j.volta === 1 ? j.setores : j.setoresAntes || [], A = j.setores.length && j.volta > 1 ? j.setoresAntes || [] : []; $('setores').replaceChildren(...S.map((t, i) => { const e = document.createElement('span'), b = document.createElement('b'); b.textContent = `S${i + 1}`; e.append(b, `${t.toFixed(1).replace('.', ',')} s`); if (A[i] && t < A[i]) e.className = 'bom'; return e; }), ...(j.melhorVolta && j.melhorVolta < 1e8 ? [Object.assign(document.createElement('span'), { textContent: `Melhor volta ${textoDoTempo(j.melhorVolta)}` })] : [])); });
    // avisos: a rua que se divide e o foguete que vem atrás
    const q = p.ilhas.find((i) => i.ini > j.s && i.ini < j.s + 330); if (q && this.visto !== q) { this.visto = q; const n = (l) => (q.bom === l ? 'Caixas' : 'Nitro'); alerta(`◀ ${n(-1)} · ${n(1)} ▶`, 2, 'rua'); }
    for (const t of j.tiros) if (t.tipo === 'foguete' && t.alvo === j.id && t.dono !== j.id && !t.avisou && t.s < j.s && j.s - t.s < 150) { t.avisou = true; alerta('Foguete atrás! Desvie!', 2); som.evento({ tipo: 'bote' }); }
  },
};
let ate = 0; const qfps = { n: 0, t: 0, dt: 0 }, relogioDaCorrida = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}.${String(Math.floor((t * 100) % 100)).padStart(2, '0')}`;
/** nivel 2: placa importante; 1: aviso; 0: elogio, que não apaga uma placa que acabou de aparecer. */
function alerta(t, nivel = 1, classe = nivel === 2 ? 'placa' : '') { if (relogio < ate && nivel < 2) return; ate = nivel === 2 ? relogio + 0.9 : 0; const a = $('alerta'); a.className = ''; a.replaceChildren(); const b = document.createElement('b'); b.textContent = t; a.append(b); void a.offsetWidth; a.className = `ver ${classe}`; }

const PENAS = { amarela: 'ultrapassou na bandeira amarela', chicane: 'furou os cones', box: 'entrou rápido demais no box' };
const AVISOS = {
  ponte: () => ['Ponte! Acelere e salte!', 2], aviso: (e) => [e.de === 'buraco' ? 'Buraco na pista: desvie!' : 'Tambores: não encoste!', 2],
  tanque: (e) => [e.lado < 0 ? '◀ Vai explodir! Esquerda!' : 'Vai explodir! Direita! ▶', 2], bloqueio: (e) => [e.lado < 0 ? '◀ Bloqueio!' : e.lado > 0 ? 'Bloqueio! ▶' : 'Bloqueio!', 2],
  bote: (e) => [e.lado < 0 ? '◀ Viatura! Desvie!' : e.lado > 0 ? 'Viatura! Desvie! ▶' : 'Viatura atrás! Desvie!', 2], drible: () => ['Driblou a viatura! Mais nitro', 0],
  salto: (e) => [`Salto de ${e.tempo.toFixed(1).replace('.', ',')} s! Mais nitro`, 0], buraco: () => ['Caiu no buraco!', 1], fino: () => ['Tirou fino! Mais nitro', 0], galao: () => ['Nitro!', 0],
  sacudida: (e) => (e.forca > 0.2 ? ['Cuidado com o fogo!', 1] : null), nivel: (e) => [['', '', 'Mais viaturas!', 'Eles vão fechar a rua!', 'Reforço chegando!', 'Todas as viaturas!'][e.nivel], 1], despistou: () => ['Despistou uma viatura!', 0],
  km: (e) => [`${e.km} km! Polícia mais rápida: ${Math.round(e.v * 3.6)} km/h`, 1], motor: (e) => [`Bateu forte! Motor em ${Math.round(e.forca * 100)}%`, 2], motorParou: (e) => [e.tanque ? 'Acabou a gasolina!' : 'O motor parou!', 2], marchaNao: () => null,
  box: () => ['Box à direita: entre a menos de 80', 2], escondido: () => ['A polícia te perdeu de vista', 0], boxPronto: () => ['Carro novinho! Acelere!', 1], amarela: () => ['Bandeira amarela: não ultrapasse', 2], verde: () => ['Pista livre', 0],
  chicane: (e) => [e.lado < 0 ? '◀ Cones! Depois ▶' : 'Cones! ▶ Depois ◀', 2], pena: (e) => [`−${e.seg} s: ${PENAS[e.porque]}`, 1], combustivel: () => ['Pouca gasolina: pare no box (P)', 1], chuva: () => ['Chuva: os pneus seguram menos', 1],
  // só na corrida
  contagem: (e) => [String(e.n), 1, 'conta'], ja: () => ['Já!', 1, 'conta'], volta: (e) => (e.falta === 1 ? ['Última volta!', 1] : e.falta > 1 ? [`Volta ${e.n}: ${textoDoTempo(e.tempo)}`, 1] : null), lugar: (e) => (e.para === 1 && j.t > 6 && !j.chegou ? ['Você está em primeiro!', 0] : null),
  acertou: (e) => (e.meu ? [e.dono === j.id ? 'Você caiu na sua armadilha!' : e.dono < 0 ? 'O fogo te pegou!' : `${nomeDe(e.dono)} te acertou!`, 1] : e.fui ? [`Acertou ${nomeDe(e.id)}!`, 1] : null), defendeu: (e) => (e.meu ? ['O escudo te salvou!', 1] : e.dono === j.id ? [`${nomeDe(e.id)} se defendeu!`, 0] : null),
  saiu: (e) => [`${nomeDe(e.id)} saiu: um bot assumiu`, 0], reentrou: (e) => [`${nomeDe(e.id)} voltou`, 0],
  guincho: () => ['O guincho está vindo', 1], voltou: () => ['De volta à rua!', 0], chegada: (e) => (e.meu ? null : [`${nomeDe(e.id)} chegou em ${j.corredores[e.id].lugar}º`, 0]),
};
const nomeDe = (id) => j.corredores?.[id]?.nome || 'Alguém';
const claroes = []; /** No máximo 2 clarões fortes por segundo (crianças): os outros saem sem o clarão. */
const semClarao = () => { while (claroes.length && relogio - claroes[0] > 1) claroes.shift(); if (calmo || claroes.length >= 2) return true; claroes.push(relogio); return false; };

/** O que aparece na tela em cada acontecimento (serve para o jogo e para o replay). */
function acontecer(e) {
  if (e.tipo === 'explosao' || e.tipo === 'disparo') e.d = Math.abs(e.s - j.s); som.evento(e); const cx = j.x, cs = j.s;
  if (e.tipo === 'pouso') { mola.v -= limitar(e.forca * 0.16, 0, 1.6); tremor = Math.max(tremor, limitar(e.forca / 20, 0.08, 0.5)); if (e.forca > 5) for (const l of [-0.8, 0.8]) { faiscas(cx + l, 0.15, cs - 1.2, 7); for (let i = 0; i < 4 * j.molhado; i++) part.soltar('agua', cx + l, 0.15, cs + rnd(1.4), l * 3, 1 + Math.random() * 2, j.v * 0.5, 0.3, 0.5, [0.15, 0.165, 0.2], 0.3); } } else if (e.tipo === 'buraco') {
    tremor = Math.max(tremor, 0.62); mola.v -= 1.5; faiscas(cx, 0.2, cs, 12); // água suja e pedras que espirram
    for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28; part.soltar('agua', e.x + Math.cos(a) * 0.8, 0.1, e.s + Math.sin(a) * 0.8, Math.cos(a) * 3, 3 + Math.random() * 3.5, j.v * 0.45 + Math.sin(a) * 3, 0.26, 0.7, [0.17, 0.15, 0.12], 0.5); }
  } else if (e.tipo === 'explosao') { ex.estourar(e.s, e.x, e.forca, R.nomeQ === 'leve', semClarao()); tremor = Math.max(tremor, limitar((e.forca * 14) / (e.d + 14), 0, 0.85)); } else if (e.tipo === 'sacudida') { tremor = Math.max(tremor, 0.5 + 0.4 * e.forca); dano = Math.max(dano, 0.18 * e.forca); } else if (e.tipo === 'batida') {
    const k = limitar(e.forca / 40, 0.2, 1); tremor = Math.max(tremor, k); dano = k * 0.30; faiscas(cx + (e.dx || 0) * 0.5, 0.6, cs + 2.2, 26 * k); for (let i = 0; i < 7; i++) part.soltar('fumaca', cx + rnd(1), 0.6, cs + 2 + rnd(1), rnd(2), 1 + Math.random(), j.v * 0.5, 0.5, 1.1, [0.20, 0.20, 0.22], 0.5);
  } else if (e.tipo === 'raspao') { tremor = Math.max(tremor, 0.35); faiscas(cx + e.lado * 1, 0.6, cs + limitar(e.ds || 0, -2, 2), 12); } else if (e.tipo === 'mureta') { tremor = Math.max(tremor, limitar(e.forca / 20, 0.15, 0.5)); if (e.de === 'rail') faiscas(cx + e.lado, 0.65, cs, 14); else for (let i = 0; i < 6; i++) part.soltar('fumaca', cx + e.lado, 0.4 + Math.random() * 0.5, cs + rnd(1.6), -e.lado * 1.5, 0.8, j.v * 0.4, 0.4, 0.9, [0.12, 0.11, 0.1], 0.5); } else if (e.tipo === 'despistou') { for (let i = 0; i < 10; i++) part.soltar('fumaca', e.x + rnd(1), 0.4, e.s + rnd(2), rnd(2), 1, 12, 0.7, 1.4, [0.22, 0.22, 0.24], 0.5); } else if (e.tipo === 'estouro') chama = 0.2; else if (e.tipo === 'motorParou') for (let i = 0; i < 12; i++) part.soltar('fumaca', cx + rnd(0.5), 0.95, cs + 1.4 + rnd(0.5), rnd(0.8), 1.8, j.v * 0.5, 0.6, 1.8, [0.3, 0.3, 0.32], 0.6); else if (e.tipo === 'pego' && e.motivo === 'policia') { tremor = Math.max(tremor, 0.6); faiscas(cx, 0.6, cs - 2, 20); }
}
function tratarEventos(dt) {
  const L = j.eventos.splice(0); for (const e of L) { acontecer(e); const a = AVISOS[e.tipo]?.(e); if (a) alerta(...a); if (e.tipo === 'km') { const q = j.t - (j.tKm || 0); j.tKm = j.t; $('km-hud').innerHTML = `<span>último </span>km: ${q.toFixed(1).replace('.', ',')} s`; } }
  if (j.corrida) { if (L.some((e) => e.tipo === 'chegada' && e.meu)) chegou(); return; } rec.gravar(j, dt, L, { molaY: mola.y, rodando: girando }); if (L.some((e) => e.tipo === 'pego')) pego();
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
  relogio += dt; U.uTempo.value = relogio; if (estado !== 'replay' && j.trava < 0.5) girando += (j.v / 0.34) * dt;
  if (estado === 'replay') passarFita(dt); else if (j.vitrine) { j.s += j.v * dt; for (const p of j.policias) { p.s += j.v * dt; p.x += Math.sin(relogio * 0.7 + p.fase * 3) * 0.004; } if (j.s > 144 * 50 + 100) { j.s -= 144 * 36; for (const p of j.policias) p.s -= 144 * 36; } } else if (estado === 'jogo' || (j.corrida && (estado === 'chegada' || estado === 'pausa'))) { // na corrida online a pausa não para os outros, e depois da chegada eles continuam
    const e = estado !== 'jogo' ? { dir: 0 } : params.has('robo') && window.__piloto ? window.__piloto(j) : controles.ler(); j.ent = e; let r = dt; while (r > 1e-5 && !j.fim) { const h = Math.min(r, 1 / 60); (j.corrida ? passoCorrida : passo)(j, h, e); e.sobe = e.desce = e.item = false; r -= h; } online.passo(dt); tratarEventos(dt); if (estado === 'chegada') { fimT += dt; if (fimT > 1.5) { if ($('tela-chegada').hidden) { mostrar('tela-chegada'); $('btn-correr-de-novo').focus({ preventScroll: true }); } listaDaChegada(); } }
  } else if (estado === 'pego' || estado === 'fim') {
    fimT += dt; const k = suave(limitar(fimT / 2.0, 0, 1)); j.v = Math.max(0, j.v - Math.max(12, j.v * 1.7) * dt); j.freando = true; j.usandoNitro = j.acelerando = false; j.deriva = j.trava = limitar(j.v / 12, 0, 1); j.patina = 0; j.motor.rpm = mix(j.motor.rpm, 950, 1 - Math.exp(-3 * dt)); j.giro = mix(j.giro, -0.32, 1 - Math.exp(-2.2 * dt)); j.x = mix(j.x, limitar(j.x, -3.4, 3.4), 1 - Math.exp(-2 * dt)); j.s += j.v * dt; j.susp.p = mix(j.susp.p, j.v > 1 ? -9 : 0, 1 - Math.exp(-7 * dt)); j.susp.r = mix(j.susp.r, 0, 1 - Math.exp(-6 * dt));
    for (const c of j.transito) { c.v = Math.max(0, c.v - 7 * dt); if (c.s > j.s - 2 && Math.abs(c.s - j.s) < 14) c.s += (14 - Math.abs(c.s - j.s)) * dt * 2; c.s += c.v * dt; }
    for (const p of j.policias) { const [a, b, c] = p.destino; p.s = j.s + mix(p.de[0], a, k); p.x = limitar(mix(p.de[1], j.x + b, k), -PISTA.meia, PISTA.meia); p.giro = mix(p.de[2], c, k); }
    if (estado === 'pego') rec.gravar(j, dt, [], { molaY: mola.y, rodando: girando }); if (estado === 'pego' && fimT > 2.7) resultado(); for (const c of [j, ...j.policias, ...j.transito]) cair(c, dt);
  }
  if (estado !== 'replay') { for (const c of [j, ...outros(), ...j.policias, ...j.transito]) if (Math.abs(c.s - j.s) < 400) inclinar(c, dt); mola.v += (-mola.y * 170 - mola.v * 15 + (j.ar > 0.12 ? 8 : 0)) * dt; mola.y = limitar(mola.y + mola.v * dt, -0.10, 0.08); for (const t of j.tanques) if (t.estourou) t.k = Math.min(1, (t.k || 0) + dt / 1.1); }
  clima(dt); efeitos(dt); tremor = Math.max(0, tremor - dt * 1.9); dano = Math.max(0, dano - dt * 1.6); chama = Math.max(0, chama - dt);
  base = mundo.ir(ondeOlhar()); mundo.torcer(j.s); ex.andar(dt, j.s); part.andar(dt, base); moverCamera(dt);
}
/** Os outros pilotos da corrida (na fuga não há nenhum). */
const outros = () => (j.corrida ? j.corredores.filter((c) => c !== j) : []);
/** Leva um ponto da rua reta para o lugar dele na curva: [x, z, direção]. */
const naCurva = (x, z) => (U.uCurvaI.value.y ? curvar(U.uCurva.value.image.data, U.uCurvaI.value.x, x, z) : [x, z, 0]);
/** No replay o cenário começa um trecho antes, para haver rua também atrás do carro. */
const ondeOlhar = () => j.s - (estado === 'replay' ? PISTA.trecho : 0);
function passarFita(dt) {
  const falta = fita.dura - fita.t, vel = falta < 3.2 && falta > 1.2 ? 0.4 : 1, t0 = fita.t; fita.t += dt * vel; // o momento em que você é pego passa em câmera lenta
  j = rec.em(fita.t); mola.y = j.molaY; girando = j.rodando; for (const e of rec.entre(t0, fita.t)) acontecer({ ...e }); $('replay-nivel').style.transform = `scaleX(${limitar(fita.t / fita.dura, 0, 1)})`; if (fita.t > fita.dura + 0.8) fecharReplay();
}

// ---------- o céu, a chuva e a luz do dia ----------
const AMB = [0, 0.12, 0.34, 0.65, 1].map((k) => ({ k })), luzDoCeu = (k) => mix(0.05, 0.34, k), corPoste = new THREE.Color(1, 0.6, 0.29);
function clima(dt) {
  const sol = solEm(j.vitrine ? 0 : j.t, salvo.ceu); U.uSol.value = sol; mundo.hemi.intensity = 0.80 * sol * (1 - 0.4 * j.chuva); U.uSolC.value.set(1, 0.74, 0.48).multiplyScalar(SOL_FORCA * sol * (1 - 0.92 * j.chuva)); U.uChuva.value = j.chuva; U.uMolhado.value = 0.2 + 0.8 * j.molhado;
  const alvo = bairro(Math.floor(j.s / PISTA.trecho)) === 'orla' ? [1, 0.60, 0.29] : [1, 0.72, 0.46], q = Math.min(1, dt * 1.4), acesos = suave(limitar((0.82 - sol) / 0.42, 0, 1)); corPoste.setRGB(mix(corPoste.r, alvo[0], q), mix(corPoste.g, alvo[1], q), mix(corPoste.b, alvo[2], q)); U.uPoste.value.copy(corPoste).multiplyScalar(acesos); // os postes acendem quando escurece
  const l = luzDoCeu(sol), a = AMB.reduce((p, n) => (Math.abs(Math.log(l / luzDoCeu(n.k))) < Math.abs(Math.log(l / luzDoCeu(p.k))) ? n : p)); if (cena.environment !== a.t) cena.environment = a.t; cena.environmentIntensity = (l / luzDoCeu(a.k)) * (1 - 0.35 * j.chuva * sol);
}
const SOL_FORCA = 5.6;

/** O que sai dos pneus, do motor e do escapamento enquanto o carro anda. */
function efeitos(dt) {
  const leve = R.nomeQ === 'leve' ? 0.5 : 1, chao = !(j.ar > 0.12), v = Math.abs(j.v), c = Math.cos(j.giro), s = Math.sin(j.giro), roda = (l, z) => [j.x + l * 0.8 * c - z * s, j.s + l * 0.8 * s + z * c], solta = Math.max(j.deriva, j.trava * 0.9, j.patina * 0.85), seco = 1 - 0.7 * j.molhado, duro = (q) => q === 'asfalto' || q === 'zebra';
  for (const p of j.policias) if (p.queimada && Math.random() < dt * 14) part.soltar('fumaca', p.x + rnd(0.4), 1.1, p.s + 1.3, rnd(0.4), 2.2, p.v * 0.6, 0.6, 1.5, [0.06, 0.055, 0.05], 0.5);
  for (const t of j.tanques) if (t.estourou && Math.random() < dt * 9) part.soltar('fumaca', t.x + rnd(0.8), 5.6, t.s + rnd(1.6), 0.6 + rnd(0.4), 3.2, rnd(0.5), 1.1, 2.6, [0.045, 0.040, 0.038], 0.6);
  // borracha no asfalto, fumaça branca dos pneus de trás, poeira da brita e tufos de grama
  if (!j.vitrine) for (let i = 0; i < 4; i++) {
    const tras = i > 1, [x, z] = roda(i % 2 ? 1 : -1, tras ? -1.36 : 1.28), q = j.rodas[i], f = chao ? (duro(q) ? (tras ? solta : j.trava * 0.9) * (0.35 + 0.65 * seco) : v > 3 ? 0.55 : 0) : 0; marcas.riscar(`j${i}`, x, z, f, tras ? 0.15 : 0.12);
    if (tras && chao && duro(q) && solta > 0.15 && v > 5 && Math.random() < dt * 80 * Math.min(1, solta + 0.25) * seco * leve) part.soltar('fumaca', x + rnd(0.18), 0.16, z - 0.3, rnd(0.8) + j.vx * 0.3, 0.45 + Math.random() * 0.5, j.v * 0.42, 0.30 + Math.random() * 0.14, 1.1 + 0.6 * Math.random(), [0.62, 0.60, 0.58], 0.46 * Math.min(1, solta + 0.35)); // fumaça branca e baixa, que fica perto do carro
    if (chao && !duro(q) && v > 6 && Math.random() < dt * 34 * leve) { const br = q === 'brita'; part.soltar('fumaca', x + rnd(0.2), 0.15, z - 0.4, rnd(1.2), 0.9 + Math.random(), j.v * 0.35, 0.3, 0.9, br ? [0.30, 0.26, 0.20] : Math.random() < 0.3 ? [0.06, 0.09, 0.035] : [0.20, 0.135, 0.075], (br ? 0.5 : 0.46) * (1 - 0.6 * j.molhado)); if (br && Math.random() < 0.5) part.soltar('pedra', x, 0.1, z, rnd(3), 2 + Math.random() * 3, j.v * 0.6, 0.025 + Math.random() * 0.02, 0.6, [0.32, 0.29, 0.25], 1); }
    if (chao && q === 'zebra' && v > 18 && Math.random() < dt * 13) faiscas(x, 0.06, z, 2); // o fundo do carro raspa na zebra
  }
  for (const p of j.policias) marcas.riscar(`p${p.id}`, p.x, p.s, p.fora && p.v > 3 && !(p.ar > 0.1) ? 0.7 * seco : 0, 0.15); for (const t of j.transito) if (Math.abs(t.s - j.s) < 60) marcas.riscar(`t${t.id}`, t.x, t.s, t.batido > 0.7 && t.v > 6 ? 0.6 * seco : 0, 0.15);
  if (j.raspando > 0 && v > 8 && Math.random() < dt * 60) faiscas(j.x + j.ladoRaspa * 0.98, 0.6, j.s - 0.6, 2);
  if (j.forca < 0.75 && !j.vitrine && Math.random() < dt * (26 * (0.8 - j.forca)) * leve) { const k = 0.05 + 0.3 * j.forca; part.soltar('fumaca', j.x + rnd(0.4), 0.95, j.s + 1.3 + rnd(0.4), rnd(0.4), 1.5, j.v * 0.75, 0.42, 1.3, [k, k, k * 1.05], 0.42); } // motor machucado solta fumaça
  if (j.queimado && Math.random() < dt * 16) part.soltar('fumaca', j.x + rnd(0.7), 0.9, j.s + rnd(1.6), rnd(0.4), 2, j.v * 0.5, 0.6, 1.6, [0.05, 0.045, 0.04], 0.55);
  // água levantada pelos pneus: só com o asfalto molhado
  if (chao) sobraAgua += dt * 55 * leve * limitar(v / 45, 0, 1) * j.molhado; while (sobraAgua > 1) { sobraAgua--; borrifo(j, 0.8); for (const p of j.policias) if (Math.abs(p.s - j.s) < 40 && Math.random() < 0.45) borrifo(p, 0.6); for (const t of j.transito) if (t.s - j.s < 60 && t.s > j.s - 10 && Math.random() < 0.10) borrifo(t, 0.5); }
}
function borrifo(c, a) { if (c.ar > 0.12) return; const l = Math.random() < 0.5 ? -1 : 1; part.soltar('agua', c.x + l * (0.78 + rnd(0.12)), 0.12, c.s - (c.c || 2.2) * 0.72, l * (0.3 + Math.random() * 0.8), 0.8 + Math.random() * 1.2, c.v * 0.42, 0.20, 0.42 + Math.random() * 0.22, [0.15, 0.165, 0.20], 0.24 * a * limitar(c.v / 50, 0.2, 1.1)); }

// ---------- câmera ----------
const tvz = { v: 0 }, alvoCam = new THREE.Vector3(), posCam = new THREE.Vector3();
const chase = { x: 0, fov: 60, z: 6.6, zv: 0, rola: 0, ar: 0 };
/** No replay, um carro do trânsito entre a câmera e o seu carro some, para não tapar a cena. */
function tapaCamera(c) { if (camera.modo !== 'tv' || !tv || Math.abs(c.s - j.s) < 7) return false; const k = (c.s - tv.s) / (j.s - tv.s || 1); if (Math.abs(c.s - tv.s) < 9) return true; return k > 0 && k < 1 && Math.abs(c.x - mix(tv.x, j.x, k)) < c.l + 1.6 * k && mix(tv.y, 0.7, k) < (c.h || 1.5) + 0.8; }
function moverCamera(dt) {
  camera.t += dt; const z = -(j.s - base), retrato = innerHeight > innerWidth, x = j.x, alt = altura(j.s), rua = (zz) => altura(base - zz);
  if (camera.modo === 'tv') { // câmeras de TV: paradas na beira da avenida, seguem o carro com zoom
    const n = cameraDeTV(j.s, tv), corte = n !== tv, zc = -(n.s - base); tv = n; cam.position.set(n.x, altura(n.s) + n.y, zc); P.set(j.x, alt + 0.7 + (j.ar || 0) * 0.8, z); if (corte) alvoCam.copy(P); else { alvoCam.x = mix(alvoCam.x, P.x, 1 - Math.exp(-9 * dt)); alvoCam.y = mix(alvoCam.y, P.y, 1 - Math.exp(-9 * dt)); tvz.v = mix(tvz.v, j.s, 1 - Math.exp(-16 * dt)) + j.v * dt * 0.8; tvz.v = limitar(tvz.v, j.s - 1.2, j.s + 1.2); alvoCam.z = -(tvz.v - base); } if (corte || Math.abs(tvz.v - j.s) > 20) tvz.v = j.s;
    const d = cam.position.distanceTo(P), alvoF = limitar((2 * Math.atan((retrato ? 7.5 : 4.6) / d) * 180) / Math.PI, 7, 62); cam.fov = corte ? alvoF : mix(cam.fov, alvoF, 1 - Math.exp(-5 * dt)); cam.up.set(0, 1, 0); if (!calmo) { alvoCam.x += Math.sin(relogio * 1.7) * 0.02; } cam.lookAt(alvoCam);
  } else if (camera.modo === 'menu') {
    const a = Math.sin(camera.t * 0.10) * 0.22; const lado = retrato ? 0 : 0.7; posCam.set(x - 3.1 + a * 5 + (retrato ? 1.4 : 0), 1.02 + Math.sin(camera.t * 0.13) * 0.18, z - (retrato ? 8.2 : 6.2)); posCam.y += mix(rua(posCam.z), alt, 0.4); alvoCam.set(x + lado, 0.8 + alt, z + 1.2); cam.position.copy(posCam); cam.up.set(0, 1, 0); cam.lookAt(alvoCam); cam.fov = retrato ? 52 : 42;
  } else if (camera.modo === 'pego') {
    const t = camera.t, a = retrato ? 0.42 + t * 0.05 : 0.9 + Math.sin(t * 0.12) * 0.7, k = suave(limitar(t / 1.7, 0, 1)), r = retrato ? 15 : 9.6; posCam.set(x + Math.sin(a) * r, 2.7 + Math.sin(t * 0.3) * 0.3, z - Math.cos(a) * r); { const m = meia(j.s) + 0.8; posCam.x = limitar(posCam.x, -m, m); } posCam.y += Math.max(alt, rua(posCam.z)); alvoCam.set(x, 0.6 + alt, z); cam.position.copy(posCam); cam.up.set(0, 1, 0); cam.lookAt(alvoCam);
    if (k < 1) { const p0 = camera.de.p.clone(); p0.z -= j.s - camera.de.s; p0.y += alt - altura(camera.de.s); cam.position.lerpVectors(p0, posCam, k); cam.quaternion.slerpQuaternions(camera.de.q, cam.quaternion.clone(), k); } cam.fov = mix(cam.fov, retrato ? 56 : 46, 1 - Math.exp(-2 * dt)); R.mFim.uniforms.uCinza.value = 0.18 * k;
  } else if (camera.modo === 'chegou') { // depois da chegada: a câmera dá a volta no carro, que segue devagar
    const t = camera.t, a = 0.5 + t * 0.13, k = suave(limitar(t / 1.5, 0, 1)), r = retrato ? 13 : 8.4, m = meia(j.s) + 0.8; posCam.set(limitar(x + Math.sin(a) * r, -m, m), 2.1 + Math.sin(t * 0.3) * 0.4, z - Math.cos(a) * r); posCam.y += Math.max(alt, rua(posCam.z)); { const [px, pz] = naCurva(posCam.x, posCam.z); posCam.x = px; posCam.z = pz; } const [ax, az] = naCurva(x, z); alvoCam.set(ax, 0.7 + alt + (j.ar || 0), az); cam.position.copy(posCam); cam.up.set(0, 1, 0); cam.lookAt(alvoCam);
    if (k < 1) { const p0 = camera.de.p.clone(); p0.z -= j.s - camera.de.s; cam.position.lerpVectors(p0, posCam, k); cam.quaternion.slerpQuaternions(camera.de.q, cam.quaternion.clone(), k); } cam.fov = mix(cam.fov, retrato ? 56 : 46, 1 - Math.exp(-2 * dt));
  } else {
    const v = j.v / CARRO.vMax, kk = 1 - Math.exp(-7 * dt), entra = suave(limitar(camera.t / 1.1, 0, 1)); chase.x = camera.t < 0.05 ? x : mix(chase.x, x * 0.90, kk); const nit = j.usandoNitro ? 1 : 0; { // braço com mola: estica quando o carro arranca e em alta velocidade, encolhe na freada
      const alvo = 6.3 + v * 0.8 + nit * 1.0 + limitar(j.ax * 0.035, -0.95, 0.35), n = Math.ceil(dt / 0.01); for (let i = 0; i < n; i++) { chase.zv += ((alvo - chase.z) * 46 - chase.zv * 10.5) * (dt / n); chase.z += chase.zv * (dt / n); } chase.z = limitar(chase.z, 5.0, 9.8); if (camera.t < 0.05) { chase.z = 6.5; chase.zv = 0; } } chase.fov = mix(chase.fov, (retrato ? 70 : 54) + v * 12 + nit * 9, 1 - Math.exp(-3.5 * dt)); chase.rola = mix(chase.rola, -j.vx * 0.0032, kk); chase.gira = mix(chase.gira || 0, limitar(j.giro, -0.6, 0.6), 1 - Math.exp(-4 * dt)); chase.ar = camera.t < 0.05 ? 0 : mix(chase.ar, j.ar, 1 - Math.exp(-6 * dt)); const zc = z + mix(12, chase.z, entra), hc = Math.max(rua(zc), mix(rua(zc), alt, 0.55)) + chase.ar * 0.8, hv = alt + inclinacao(j.s) * 5.5 + chase.ar * 0.72;
    { const m = meia(base - zc) + 0.7, i = ilha(base - zc); chase.lim = limitar(chase.x + chase.gira * 1.5, -m, m); if (i > 1) chase.lim = (chase.lim < 0 ? -1 : 1) * Math.max(i + 0.6, Math.abs(chase.lim)); }
    cam.position.set(chase.lim, hc + mix(4.4, 2.08 + v * 0.12, entra), zc); alvoCam.set(mix(chase.x, x, 0.55), hv + (retrato ? -0.75 : 0.30), z - 9); chase.inclina = 0; torcerCamera(dt); cam.up.set(chase.rola + chase.inclina, 1, 0); cam.lookAt(alvoCam); cam.fov = chase.fov; if (salvo.camera !== 'atras') noCarro(v, nit, retrato, alt, z);
    if (!calmo) { const q = tremor * tremor * 0.35 + v * v * 0.006 + (j.ar > 0.1 ? 0 : j.vibra * 0.032); cam.position.x += Math.sin(relogio * 61) * q; cam.position.y += Math.sin(relogio * 73 + 1) * q * 0.8; }
  }
  // deixa o carro na parte livre da tela, ao lado (ou acima) da placa
  const alvoL = camera.modo === 'corrida' || camera.modo === 'tv' ? 0 : 1; chase.lado = camera.modo === 'menu' ? 1 : camera.modo === 'tv' ? 0 : mix(chase.lado ?? 0, alvoL, 1 - Math.exp(-2.2 * dt)); const w = innerWidth, h = innerHeight; if (chase.lado > 0.002) cam.setViewOffset(w, h, retrato ? 0 : -w * 0.17 * chase.lado, retrato ? h * 0.24 * chase.lado : 0, w, h); else cam.clearViewOffset();
  cam.updateProjectionMatrix();
}

// ---------- põe tudo na cena ----------
/** Na curva, a câmera fica na rua atrás do carro e olha para dentro da curva, com o horizonte um pouco inclinado. */
function torcerCamera(dt) {
  if (!U.uCurvaI.value.y) return; const p = cam.position, [x, z] = naCurva(p.x, p.z), k = curvatura(j.s + 22); chase.curva = camera.t < 0.05 ? k : mix(chase.curva || 0, k, 1 - Math.exp(-2.6 * dt)); p.x = x; p.z = z; const [a, b] = naCurva(alvoCam.x, alvoCam.z); alvoCam.x = a + chase.curva * 190; alvoCam.z = b; chase.inclina = limitar(chase.curva * 7, -0.045, 0.045);
}
/** Câmera presa no carro: em cima do capô ou no para-choque, rente ao chão. Ela balança junto com a suspensão. */
function noCarro(v, nit, retrato, alt, z) {
  const capo = salvo.camera === 'capo', g = j.giro + (j.roda || 0), zl = capo ? -0.98 : -2.42, yl = capo ? 1.08 : 0.44, bico = (j.arfa || 0) + limitar(j.susp.p * 0.0042, -0.055, 0.042) * 0.8, rola = limitar(j.susp.r * 0.0052, -0.075, 0.075);
  cam.position.set(j.x + zl * Math.sin(g), alt + (j.ar || 0) + mola.y * 0.7 + yl - zl * Math.tan(bico), z + zl * Math.cos(g)); alvoCam.set(cam.position.x - Math.sin(g) * 12 + (chase.curva || 0) * 60, cam.position.y + 12 * Math.tan(bico) - (capo ? 0.75 : 0.1), cam.position.z - Math.cos(g) * 12); cam.up.set(-rola * 0.7 + (chase.inclina || 0), 1, 0); cam.lookAt(alvoCam); cam.fov = (retrato ? 78 : 60) + v * 12 + nit * 8;
}
const CAMERAS = { atras: 'Câmera atrás do carro', capo: 'Câmera do capô', parachoque: 'Câmera do para-choque' };
function trocarCamera() { if (estado !== 'jogo') return; const L = Object.keys(CAMERAS); salvo.camera = L[(L.indexOf(salvo.camera) + 1) % L.length]; guardar(); alerta(CAMERAS[salvo.camera], 0); }
const VB = new THREE.Color(0.93, 0.95, 0.98);
const pisca = (f) => { const p = (relogio * 1.45 + f) % 1, o = (c) => { let d = Math.abs(p - c); d = Math.min(d, 1 - d); return Math.pow(Math.max(0, 1 - d / 0.27), 0.6); }; return [o(0.25), o(0.75)]; }; // devagar, sem estrobo (crianças)
const QL = new THREE.Quaternion(), EIXO_X = new THREE.Vector3(1, 0, 0);
function matriz(x, y, s, giro, incl = 0, arf = 0, ladeira = 0) { Q.setFromEuler(E.set(arf, giro, incl, 'YXZ')); if (ladeira) Q.premultiply(QL.setFromAxisAngle(EIXO_X, ladeira)); return MIL.compose(P.set(x, y, -(s - base)), Q, UM); }
const alturaDe = (c) => altura(c.s) + (c.ar || 0); // onde o carro está: a altura da rua mais o quanto ele voou
const naZebra = (x, s) => { const d = Math.abs(emBase(x, s)) - 7.2; return d > 0 && acostamento(s) === 'zebra' ? 0.075 * suave(limitar(d / 0.28, 0, 1)) : 0; }; // a zebra é alta: quem passa por ela sobe daquele lado
function doCarro(c, giro, incl = 0, arf = 0, dy = 0) { if (c.susp && !(c.ar > 0)) { const a = naZebra(c.x - 0.8, c.s), b = naZebra(c.x + 0.8, c.s); if (a || b) { dy += (a + b) / 2; incl += Math.atan((b - a) / 1.6); } } const k = c.capota || 0, g = giro + (c.roda || 0), h = 0.62; return matriz(c.x + h * Math.sin(k) * Math.cos(g), alturaDe(c) + dy + h * (1 - Math.cos(k)), c.s, g, incl + k, arf, c.arfa || 0); } // roda: rodopiando; capota: rolando em volta do meio do carro
function rodas(md, m, dir, gira, freio) { const m0 = m.clone(), FR = md === MODELOS.esporte ? F.rodasE : F.rodas; md.eixos.forEach((ez, e) => { for (const l of [1, -1]) { Q.setFromEuler(E.set(0, (e ? 0 : dir) + (l < 0 ? Math.PI : 0), 0, 'YXZ')); const r = new THREE.Matrix4().compose(P.set(l * md.bitola[e], md.roda[e], ez), Q, S3.set(md.larguraRoda[e], md.roda[e], md.roda[e])); if (FR.pincas && Math.hypot(m0.elements[12] - FR.olho.x, m0.elements[14] - FR.olho.z) < 16) FR.pincas.por(MP.multiplyMatrices(m0, r), BR); r.multiply(MR.makeRotationX(l < 0 ? gira : -gira)); FR.por(r.premultiply(m0), BR, freio); } }); }
const MP = new THREE.Matrix4(), MR = new THREE.Matrix4();
function luz(i, x, y, z, raio, r, g, b) { U.uPL.value[i].set(x, y, z, raio); U.uPLc.value[i].set(r, g, b); }
function sombra(i, c, giro, w, l, f = 1 / (1 + (c.ar || 0) * 1.7)) { MIL.compose(P.set(c.x, altura(c.s) + 0.03 + naZebra(c.x, c.s), -(c.s - base)), Q.setFromEuler(E.set(Math.atan(inclinacao(c.s)), giro, 0, 'YXZ')), V3.set(w * 1.32, 1, l * 1.17)); contato.por(MIL, f * f); U.uSombra.value[i].set(c.x, -(c.s - base), Math.sin(giro), Math.cos(giro)); U.uSombraT.value[i].set(w, l, f); }

function montar() {
  base = mundo.ir(ondeOlhar()); mundo.torcer(j.s); for (const k in F) { F[k].zerar(); if (F[k].olho) { F[k].olho.set(cam.position.x, 0, cam.position.z); F[k].raio = R.nomeQ === 'leve' ? 20 : 34; } } clarao.zerar(); arsenal.zerar(); contato.zerar(); let ns = 0; const z0 = -(j.s - base);
  const rola = limitar(j.susp.r * 0.0052, -0.075, 0.075), arf = limitar(j.susp.p * 0.0042, -0.055, 0.042), giro = j.giro; // a suspensão inclina o carro: para trás na arrancada, para a frente na freada e para fora na curva
  if (j.queimado) j.fuligem = Math.min(0.85, (j.fuligem || 0) + 0.04); else if (j.corrida && j.fuligem) j.fuligem = Math.max(0, j.fuligem - 0.01); DANOS.uDanos.value.set(j.danos.frente, j.danos.tras, j.danos.esq, j.danos.dir); { const A = U.uAmasso.value; for (let i = 0; i < A.length; i++) { const a = j.amassos[i]; if (a) A[i].set(-(a.s - base), a.lado, a.fundo); else A[i].z = 0; } } if (j.trilho) U.uTrilho.value = j.trilho;
  const re = !!j.motor.re, fogo = chama > 0 ? Math.sin((1 - chama / 0.2) * Math.PI) : 0, hj = alturaDe(j), lj = Math.tan(j.arfa || 0), m = doCarro(j, giro, rola, arf, mola.y); F.esporte.por(m, corCarro, j.fuligem ? -j.fuligem : j.freando && !re ? 1 : 0, j.usandoNitro ? 1 : fogo * 0.5, re ? 1 : 0, j.forca > 0 ? 1 : 0.25); rodas(MODELOS.esporte, doCarro(j, giro), -limitar(j.esterco || 0, -0.5, 0.5), girando, j.freando ? 0.4 + 0.6 * limitar((j.freio - 150) / 400, 0, 1) || 0.6 : 0); sombra(ns++, j, giro, 0.86, 2.0);
  { const cg = Math.cos(giro), sg = Math.sin(giro), tras = (l, d) => [j.x + l * cg + d * sg, z0 + d * cg - l * sg]; // coisas presas na traseira, com o carro virado
    if (re) { const [x, z] = tras(0, 3.0); luz(0, x, hj + 0.5, z, 9, 5, 5, 4.6); } else { const [x, z] = tras(0, 3.1); luz(0, x, hj + 0.42 - lj * 3.1, z, 8, j.freando ? 5 : 1.1, 0.05, 0.03); }
    if (j.usandoNitro) { const [x, z] = tras(0, 3.4); luz(1, x, hj + 0.40 - lj * 3.4, z, 12, 1.0, 3.4, 9); for (const l of [-0.585, 0.585]) for (let k = 0; k < 4; k++) { const d = 2.27 + k * 0.26 * (0.8 + Math.random() * 0.4), [a, b] = tras(l, d); clarao.por(a, hj + 0.34 + mola.y - lj * d, b, 0.20 - k * 0.036, 0.5, 1.3, 3.6); } }
    else if (fogo > 0) { const [x, z] = tras(0, 3.0); luz(1, x, hj + 0.42, z, 9, 6 * fogo, 2.2 * fogo, 0.7 * fogo); for (const l of [-0.585, 0.585]) for (let k = 0; k < 4; k++) { const d = 2.24 + k * 0.16 * fogo, [a, b] = tras(l, d), c = k < 1 ? [0.5, 1.1, 3.4] : [3.4, 1.25, 0.18]; clarao.por(a, hj + 0.34 + mola.y - lj * d, b, (0.15 - k * 0.02) * (0.6 + 0.4 * fogo), c[0] * fogo, c[1] * fogo, c[2] * fogo); } } // estouro: azul na boca do cano, laranja na ponta
    else luz(1, 0, 0, 0, 0, 0, 0, 0); }
  const fx = -Math.sin(giro) * 0.9; U.uFarol.value[0].set(j.x, hj + 1.0 + lj * 1.9, z0 - 1.9, j.corrida ? 2300 * (1 - 0.72 * U.uSol.value) : 3600); normal3(0, fx, lj - 0.055, -1, 0.915); U.uFarolC.value[0].set(1, 0.93, 0.80);

  if (j.corrida) ns = porRivais(ns);
  const vis = j.policias.filter((p) => p.s < j.s + 220 && p.s > j.s - 160), perto = [...vis].sort((a, b) => Math.abs(a.s - j.s) - Math.abs(b.s - j.s)); let np = 0;
  const parados = j.bloqueios.flatMap((b) => b.carros).filter((c) => c.s < j.s + 480);
  perto.forEach((p, i) => {
    const [r, b] = p.fora ? [0, 0] : pisca(p.fase * 0.16), g = p.giro - (p.fora ? 0 : Math.atan2(p.vx, Math.max(12, p.v)) * 0.8), z = -(p.s - base), h = alturaDe(p), lp = Math.tan(p.arfa || 0); const mt = doCarro(p, g, limitar(-p.vx * 0.006, -0.06, 0.06)); if (p.queimada) p.fuligem = Math.min(0.8, (p.fuligem || 0) + 0.05); F.policia.por(mt, VB, p.fuligem ? -p.fuligem : p.freando ? 1 : 0, r, b, 1); p.vira = (p.vira || 0) + (limitar(-p.vx * 0.05, -0.35, 0.35) - (p.vira || 0)) * 0.2; rodas(MODELOS.policia, doCarro(p, g), p.fora ? 0.3 : p.vira, p.rodando = (p.rodando || p.fase) + (p.v || 0) * 0.05, p.freando ? 0.7 : 0);
    if (ns < NSOMBRA) sombra(ns++, p, g, 0.84, 2.1); if (np < 3 && !p.fora) { luz(2 + np, p.x + (r > b ? -0.3 : 0.3), h + 1.85, z + 0.3, 24, r * 12 + b * 0.4, b * 2.0, b * 18 + r * 0.4); np++; }
    clarao.por(p.x - 0.3, h + 1.55, z + 0.25, 0.55, r * 2.6, r * 0.10, r * 0.14); clarao.por(p.x + 0.3, h + 1.55, z + 0.25, 0.55, b * 0.12, b * 0.55, b * 3.2); const cg = Math.cos(g), sg = Math.sin(g); if (cam.position.z < z || true) for (const l of [-0.64, 0.64]) clarao.por(p.x + l * cg - 2.42 * sg, h + 0.66 + lp * 2.42, z - 2.42 * cg - l * sg * -1, 0.34, 1.5, 1.4, 1.15);
  });
  parados.forEach((c) => { const [r, b] = pisca(c.fase * 0.16), z = -(c.s - base); F.policia.por(matriz(c.x, 0, c.s, c.giro), VB, 0, r, b, 0.6); rodas(MODELOS.policia, matriz(c.x, 0, c.s, c.giro), 0, 0, 0); if (ns < NSOMBRA && c.s - j.s < 120) sombra(ns++, c, c.giro, 0.84, 2.1); clarao.por(c.x - 0.3, 1.6, z, 0.9, r * 2.6, r * 0.1, r * 0.14); clarao.por(c.x + 0.3, 1.6, z, 0.9, b * 0.12, b * 0.55, b * 3.2); });
  if (parados.length) { const c = parados[0], [r, b] = pisca(0.1), z = -(c.s - base); if (np < 3 || Math.abs(c.s - j.s) < 70) luz(5, c.x, 1.9, z, 30, r * 16, b * 2.6, b * 24); else luz(5, 0, 0, 0, 0, 0, 0, 0); } else luz(5, 0, 0, 0, 0, 0, 0, 0); for (; np < 3; np++) luz(2 + np, 0, 0, 0, 0, 0, 0, 0);

  const pf = j.corrida ? null : perto.find((p) => !p.fora); if (j.corrida) farolDoRival(); else if (pf) { const z = -(pf.s - base), s = -Math.sin(pf.giro), lp = Math.tan(pf.arfa || 0); U.uFarol.value[1].set(pf.x, alturaDe(pf) + 0.95 + lp * 2.4, z - 2.4, 1000); normal3(1, s, lp - 0.05, -1, 0.925); U.uFarolC.value[1].set(1, 0.92, 0.80); } else U.uFarol.value[1].w = 0;
  if (j.helicoptero && !j.fim || j.fim && j.helicoptero) { const hx = Math.sin(relogio * 0.43) * 9, hz = z0 - 6 + Math.sin(relogio * 0.31) * 9, tx = j.x + Math.sin(relogio * 0.9) * 2.6, tz = z0 - 7 + Math.cos(relogio * 0.7) * 5; U.uFarol.value[2].set(hx, altura(j.s) + 40, hz + 12, 26000); normal3(2, tx - hx, -40, tz - hz - 12, 0.9935); U.uFarolC.value[2].set(0.72, 0.86, 1); } else U.uFarol.value[2].w = 0;

  for (const c of j.transito.filter((c) => c.s < j.s + 620 && c.s > j.s - 90).sort((a, b) => Math.abs(a.s - j.s) - Math.abs(b.s - j.s))) { if (tapaCamera(c)) continue; const g = c.giro - Math.atan2(c.vx, 24) * 0.8; F[c.tipo].por(doCarro(c, g), c.tipo === 'onibus' || c.tipo === 'caminhao' ? CORES_TRANSITO[[0, 9, 3, 4][c.cor % 4]] : CORES_TRANSITO[c.cor % CORES_TRANSITO.length], c.freando || c.batido > 0 ? 1 : 0.05, 0, 0, 0.8); c.rodando = (c.rodando || 0) + (c.v || 0) * 0.05; rodas(MODELOS[c.tipo] || RODAS_GRANDES[c.tipo], doCarro(c, g), limitar(-(c.vx || 0) * 0.06, -0.3, 0.3), c.rodando, c.freando ? 0.5 : 0); if (ns < NSOMBRA && Math.abs(c.s - j.s) < 110) sombra(ns++, c, g, c.l - 0.08, c.c - 0.12); const z = -(c.s - base), h = alturaDe(c); if (cam.position.z < z) for (const l of [-0.65, 0.65]) clarao.por(c.x + l, h + 0.68, z - c.c - 0.05, 0.3, 1.3, 1.2, 1.0); }
  // buracos (desenhados dentro do shader da rua), cones, tambores e caminhão-tanque
  const bu = U.uBuraco.value, B = j.buracos.filter((b) => b.s < j.s + 330 && b.s > j.s - 40).sort((a, b) => a.s - b.s).slice(0, NBURACO); bu.forEach((u, i) => { const b = B[i]; if (b) u.set(b.x, -(b.s - base), b.r, b.r > 1.6 ? -b.fundo : b.fundo); else u.z = 0; });
  const ambar = (x, y, s, fase) => { const k = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(relogio * 5.2 + fase * 6)), d = s - j.s; clarao.por(x, y, -(s - base), 0.42 + limitar(d * 0.011, 0, 1.5), 3.8 * k, 1.5 * k, 0.12 * k); return k; }; // luz de aviso: pulsa devagar e cresce com a distância, para dar tempo de desviar
  for (const q of j.chicanes) for (const f of q.filas) if (f.s < j.s + 330 && f.s > j.s - 12) for (const [d, x] of [[0, 0.9], [-7.5, 6.8]]) ambar(f.lado * x, altura(f.s) + 0.95, f.s + d, x); // luzes nas pontas de cada fileira
  for (const c of j.cones) { if (c.s > j.s + 300 || c.s < j.s - 60) continue; const h = altura(c.s) + c.y + Math.abs(Math.sin(c.tomba)) * (c.luz ? 0.1 : 0.15); if (!c.luz) F.cone.por(matriz(c.x, h, c.s, c.giro, 0, c.tomba), BR); else F.cavalete.por(matriz(c.x, h, c.s, c.solto ? c.giro : 0, 0, c.tomba), BR, c.solto ? 0 : ambar(c.x, h + 1.14, c.s, c.fase)); }
  for (const t of j.tambores) { if (t.s > j.s + 300 || t.s < j.s - 60) continue; F.tambor.por(matriz(t.x, altura(t.s), t.s, t.giro), BR); if (t.id % 3 === 0) ambar(t.x, altura(t.s) + 0.98, t.s, t.giro); if (ns < NSOMBRA && t.s - j.s < 70) sombra(ns++, t, 0, 0.2, 0.2); }
  for (const t of j.tanques) { if (t.s > j.s + 480 || t.s < j.s - 90) continue; const p = 0.5 + 0.5 * Math.sin(relogio * 6), z = -(t.s - base); F.tanque.por(matriz(t.x, altura(t.s), t.s, t.giro), BR, t.estourou ? -limitar((t.k || 0) * 4, 0.35, 1) : 0.25); rodas(RODAS_GRANDES.tanque, matriz(t.x, altura(t.s), t.s, t.giro), 0, 0, 0); if (ns < NSOMBRA) sombra(ns++, t, t.giro, 1.1, 4.2); if (!t.estourou) for (const l of [-0.95, 0.95]) clarao.por(t.x + l + 4.5 * Math.sin(t.giro), 1.45, z + 4.5, 0.55, 3.4 * p, 1.4 * p, 0.1 * p); }
  ex.montar(base, cam, luz, j.tanques.filter((t) => t.estourou && t.k > 0 && Math.abs(t.s - j.s) < 480).map((t) => { t.sem = t.id * 7.3; return t; }), relogio);
  for (; ns < NSOMBRA; ns++) U.uSombraT.value[ns].z = 0;
  if (j.corrida) { arsenal.coisas(j, j.s, F, matriz, clarao, part, relogio, base, estado === 'pausa' ? 0 : 1 / 60); semaforoDaLargada(); const O = j.tiros.filter((t) => t.tipo === 'oleo' && t.s > j.s - 40 && t.s < j.s + 200).sort((a, b) => a.s - b.s); U.uOleo.value.forEach((u, i) => { const o = O[i]; if (o) u.set(o.x, -(o.s - base), 2.1 * Math.min(1, 0.3 + o.t * 2.5)); else u.z = 0; }); } else for (const u of U.uOleo.value) u.z = 0; arsenal.pronto();
  galoesNaCena(); for (const k in F) F[k].pronto(); clarao.pronto(); contato.pronto();
  marcas.montar(base); porBandeiras();
}
// ---------- os outros pilotos ----------
const TINTA = new Map(), tinta = (css) => { if (!TINTA.has(css)) TINTA.set(css, new THREE.Color(css)); return TINTA.get(css); };
const corDe = (c) => (c === j || !c.bot ? (CORES[c.cor] || CORES[0])[1] : CORES_BOTS[(c.cor - 5 + 16) % 16]);
function porRivais(ns) {
  const L = outros().filter((c) => c.s < j.s + 420 && c.s > j.s - 130 && !tapaCamera(c)).sort((a, b) => Math.abs(a.s - j.s) - Math.abs(b.s - j.s)); let nl = 2; arsenal.escrever(j, corDe);
  for (const c of L) {
    const g = c.giro - (c.tombo ? 0 : Math.atan2(c.vx, Math.max(14, c.v)) * 0.35), z = -(c.s - base), h = alturaDe(c), lp = Math.tan(c.arfa || 0), cg = Math.cos(g + (c.roda || 0)), sg = Math.sin(g + (c.roda || 0)), rola = limitar((c.susp?.r || 0) * 0.0052, -0.075, 0.075), arf = limitar((c.susp?.p || 0) * 0.0042, -0.055, 0.042);
    if (c.queimado) c.fuligem = Math.min(0.8, (c.fuligem || 0) + 0.05); else c.fuligem = Math.max(0, (c.fuligem || 0) - 0.01); c.rodando = (c.rodando || 0) + c.v * 0.05;
    F.esporte.por(doCarro(c, g, rola, arf), tinta(corDe(c)), c.fuligem ? -c.fuligem : c.freando ? 1 : 0, c.usandoNitro ? 1 : 0, 0, 1); rodas(MODELOS.esporte, doCarro(c, g), -limitar(c.esterco || 0, -0.5, 0.5), c.rodando, c.freando ? 0.7 : 0); if (ns < NSOMBRA - 2) sombra(ns++, c, g + (c.roda || 0), 0.86, 2.0);
    const em = (l, d, y) => [c.x + l * cg + d * sg, h + y - lp * d, z + d * cg - l * sg];
    if (c.usandoNitro) { for (const l of [-0.585, 0.585]) for (let k = 0; k < 3; k++) { const [a, b, q] = em(l, 2.27 + k * 0.30 * (0.8 + Math.random() * 0.4), 0.34); clarao.por(a, b, q, 0.21 - k * 0.045, 0.5, 1.3, 3.6); } if (nl < 5) { const [a, b, q] = em(0, 3.4, 0.4); luz(nl++, a, b, q, 11, 0.9, 3.0, 8); } }
    if (cam.position.z < z) for (const l of [-0.66, 0.66]) clarao.por(...em(l, -2.3, 0.60), 0.34, 1.5, 1.4, 1.15); // faróis de quem vem atrás
    if (c.escudo > 0) arsenal.bolha(c.x, h + 0.72, z, 2.55, [0.25, 0.75, 1.5], c.escudo < 2 && !c.remoto ? 0.5 + 0.35 * Math.sin(relogio * 6) : 0.85); else if (c.fantasma > 0) arsenal.bolha(c.x, h + 0.72, z, 2.55, [0.8, 0.85, 0.95], 0.3);
    if (camera.modo !== 'tv') arsenal.nome(c, c.x, h + 2.15, z);
  }
  if (j.escudo > 0) arsenal.bolha(j.x, alturaDe(j) + 0.72, -(j.s - base), 2.6, [0.25, 0.75, 1.5], j.escudo < 2 ? 0.35 + 0.25 * Math.sin(relogio * 6) : 0.62); else if (j.fantasma > 0) arsenal.bolha(j.x, alturaDe(j) + 0.72, -(j.s - base), 2.6, [0.8, 0.85, 0.95], 0.22);
  for (; nl < 5; nl++) luz(nl, 0, 0, 0, 0, 0, 0, 0); const f = j.tiros.find((t) => t.tipo === 'foguete' && Math.abs(t.s - j.s) < 60); if (f) luz(5, f.x, altura(f.s) + 0.9, -(f.s - base) + 1, 14, 9, 3.6, 0.9); else luz(5, 0, 0, 0, 0, 0, 0, 0); return ns;
}
/** O segundo feixe de farol da cena é do piloto que está logo atrás (ou do mais perto à frente). */
function farolDoRival() {
  let m = null, k = 70; for (const c of outros()) { const d = j.s - c.s, q = d > 0 ? d : -d * 1.8; if (d > -40 && q < k && !c.tombo) { k = q; m = c; } } if (!m) { U.uFarol.value[1].w = 0; return; }
  const z = -(m.s - base), s = -Math.sin(m.giro), lp = Math.tan(m.arfa || 0); U.uFarol.value[1].set(m.x, alturaDe(m) + 0.95 + lp * 2.3, z - 2.35, 1100 * (1 - 0.7 * U.uSol.value)); normal3(1, s, lp - 0.05, -1, 0.92); U.uFarolC.value[1].set(1, 0.93, 0.80);
}
/** Quantas das cinco luzes da largada já acenderam. */
function luzesAcesas() { if (!(j.largada > 0)) return 0; const foi = CORRIDA.contagem - j.largada; return limitar(Math.floor((foi - 0.35) / 0.68) + 1, 0, 5); }
/** As cinco luzes da largada: acendem uma a uma e apagam juntas quando a corrida começa. */
function semaforoDaLargada() {
  const p = j.pista, s = p.largada + Math.round((j.s - p.largada) / p.volta) * p.volta, d = s - j.s; if (d < -150 || d > 400) return; const acesas = luzesAcesas(), vale = j.largada <= 0 && j.t < 5 ? 1 : 0;
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 1.02, on = i < acesas ? 1 : 0, m = matriz(x, 4.55, s, 0); F.semaforo.por(m, BR, 0, on * 0.55, vale * 0.5); if (on || vale) clarao.por(x, 4.55 + (on ? 0.39 : -0.39), -(s - base) + 0.3, 1.0, on ? 2.4 : 0.1, vale ? 1.9 : 0.06, vale ? 0.5 : 0.03); }
}
function normal3(i, x, y, z, w) { const l = Math.hypot(x, y, z); U.uFarolD.value[i].set(x / l, y / l, z / l, w); }

// Bandeiras amarelas balançando dos dois lados do trecho do acidente
function fazerBandeiras() {
  const g = new THREE.PlaneGeometry(1.15, 0.8, 12, 4); g.translate(0.575, 0, 0); const h = new THREE.CylinderGeometry(0.022, 0.022, 2.3, 6); h.translate(0, -0.75, 0);
  const p = [], n = [], u = [], I = []; for (const [q, pano] of [[g, 1], [h, 0]]) { const b = p.length / 3; p.push(...q.attributes.position.array); n.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) u.push(pano); I.push(...[...q.index.array].map((k) => k + b)); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); G.setAttribute('aP', new THREE.Float32BufferAttribute(u, 1)); G.setIndex(I);
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTempo: U.uTempo }, vertexShader: 'attribute float aP; uniform float uTempo; varying float vL, vP; void main(){ vec3 p=position; float f=uTempo*7.+instanceMatrix[3].z*.7, k=p.x*4.2-f; p.z+=aP*sin(k)*.16*p.x; p.y-=aP*p.x*p.x*.10; vL=.72+.28*cos(k)*aP; vP=aP; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(p,1.); }', fragmentShader: 'varying float vL, vP; void main(){ gl_FragColor=vec4(mix(vec3(.12),vec3(1.7,1.02,.03),vP)*vL,1.); }' });
  const b = new THREE.InstancedMesh(G, m, 14); b.frustumCulled = false; cena.add(b); return b;
}
function porBandeiras() { let n = 0; const a = j.amarela; if (a) for (let s = Math.max(a.ini, j.s - 40); s < Math.min(a.fim, j.s + 200) && n < 14; s += 40) { const q = Math.round(s / 40) * 40; for (const l of [-1, 1]) if (n < 14) bandeiras.setMatrixAt(n++, MIL.makeRotationY(l > 0 ? Math.PI : 0).setPosition(l * 8.75, altura(q) + 2.1, -(q - base))); } if (n || bandeiras.count > 1 || !bandeiras.aquecida) { bandeiras.count = n; bandeiras.visible = n > 0; bandeiras.instanceMatrix.needsUpdate = true; bandeiras.aquecida = true; } }

let malhaGalao;
function galoesNaCena() {
  if (!malhaGalao) { const g = new THREE.CapsuleGeometry(0.26, 0.55, 6, 14), m = new THREE.ShaderMaterial({ vertexShader: 'varying vec3 n; varying vec3 v; varying float y; void main(){ n=normalize(mat3(viewMatrix*instanceMatrix)*normal); y=position.y; vec4 p=viewMatrix*instanceMatrix*vec4(position,1.); v=-p.xyz; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec3 n,v; varying float y; void main(){ float f=pow(1.-abs(dot(normalize(n),normalize(v))),1.6); float a=smoothstep(.03,.0,abs(abs(y)-.20)-.02); gl_FragColor=vec4(vec3(.10,.75,1.5)*(.5+f*3.5)+vec3(1.4,2.2,2.6)*a,1.); }' }); malhaGalao = new THREE.InstancedMesh(g, m, 6); malhaGalao.frustumCulled = false; cena.add(malhaGalao); }
  let n = 0; for (const g of j.galoes) { if (n >= 6 || g.s > j.s + 260 || g.s < j.s - 30 || g.volta > j.t) continue; const h = altura(g.s) + 0.85; MIL.compose(P.set(g.x, h + Math.sin(relogio * 3) * 0.1, -(g.s - base)), Q.setFromEuler(E.set(0, relogio * 2, 0.42)), UM); malhaGalao.setMatrixAt(n++, MIL); clarao.por(g.x, h, -(g.s - base), 1.3, 0.12, 0.6, 1.1); } malhaGalao.count = n; malhaGalao.visible = n > 0; malhaGalao.instanceMatrix.needsUpdate = true;
}

function ver() {
  mundo.enfeites(R.nomeQ); montar(); const op = { espelho: false }; const u = R.mFim.uniforms, jogando = estado === 'jogo' || estado === 'pausa';
  if (jogando) { const r = $('espelho').getBoundingClientRect(), z = -(j.s - base); op.espelho = r.width > 0; op.caixaEspelho = { x: r.left, y: r.top, w: r.width, h: r.height }; const h = alturaDe(j); R.camEspelho.position.set(j.x * 0.9, h + 1.75, z + 2.35); R.camEspelho.lookAt(j.x * 0.9, h + 1.0 - Math.tan(j.arfa || 0) * 34, z + 40); R.camEspelho.updateMatrixWorld(); }
  let sr = 0, sb = 0; if (estado === 'jogo') for (const p of j.policias) if (!p.fora) { const k = limitar(1 - Math.abs(p.s - j.s) / 16, 0, 1), [r, b] = pisca(p.fase * 0.16); sr = Math.max(sr, k * r); sb = Math.max(sb, k * b); } u.uSirene.value.set(sr * 0.22, sb * 0.22);
  R.forcaVol = camera.modo === 'tv' ? 0.4 : 1; u.uGotas.value = R.efeitos.gotas && !calmo ? j.chuva * (camera.modo === 'corrida' ? 1 : 0.6) : 0; u.uVel.value = calmo || !R.efeitos.desfoque || camera.modo !== 'corrida' ? 0 : limitar((j.v - 38) / 40, 0, 1) * 0.10 + (j.usandoNitro ? 0.13 : 0); u.uCentro.value.set(0.5, 0.56); u.uDano.value = dano;
  // ar quente saindo do escapamento
  { const w = u.uCalor.value, q = j.usandoNitro ? 1 : j.acelerando ? 0.62 : 0.3, vento = 1 - 0.55 * limitar(Math.abs(j.v) / 70, 0, 1); w.w = 0; if (!calmo && R.efeitos.desfoque && camera.modo === 'corrida' && salvo.camera === 'atras' && estado === 'jogo') { const g = j.giro + (j.roda || 0), [x, z, th] = naCurva(j.x - 2.45 * Math.sin(g), -(j.s - base) + 2.45 * Math.cos(g)); void th; P.set(x, alturaDe(j) + 0.42, z); const d = P.distanceTo(cam.position); P.project(cam); if (P.z < 1) w.set(P.x * 0.5 + 0.5, P.y * 0.5 + 0.5, 0.62 / (d * Math.tan(cam.fov * Math.PI / 360)), q * vento); } }
  // o espelho da rua: o plano da pista uns metros à frente do olhar
  { const e = cam.matrixWorld.elements, zp = cam.position.z + (e[10] > 0 ? -9 : 9), s = base - zp; const [xq, zq, th] = naCurva(0, zp); op.espelhoDaRua = { x: xq, z: zq, th, y: altura(s), a: Math.atan(inclinacao(s)) }; }
  { const o = ex.onda, w = u.uOnda.value; w.w = 0; if (o) { P.set(o.x, altura(o.s) + 1, -(o.s - base)); const d = P.distanceTo(cam.position); P.project(cam); if (P.z < 1) { const k = o.t / 0.55; w.set(P.x * 0.5 + 0.5, P.y * 0.5 + 0.5, (o.f * 26 * Math.sqrt(k)) / (d * 1.1 + 4), 0.020 * (1 - k) * (1 - k) * Math.min(1, 40 / d)); } } }
  ex.fogo.uPassosF.value = R.q.fogo; chuva.u.uVel.value = camera.modo === 'tv' ? 0 : j.v; const gotas = Math.round(R.q.chuva * j.chuva); chuva.g.instanceCount = gotas; chuva.mesh.visible = gotas > 0; R.dentro = camera.modo === 'corrida' && salvo.camera !== 'atras'; R.desenhar(cam, op);
}

// ---------- quadro a quadro ----------
let soma = 0, quadros = 0;
function quadro(t) {
  requestAnimationFrame(quadro); if (window.__parado) return; if (document.hidden) { ultimo = 0; return; }
  const dt = ultimo ? Math.min(0.05, (t - ultimo) / 1000) : 1 / 60, real = ultimo ? t - ultimo : 16; ultimo = t; qfps.dt = real / 1000;
  if (estado !== 'pausa' || j.rede) { const lento = estado === 'pego' ? mix(0.35, 1, limitar(fimT / 1.4, 0, 1)) : 1; simular(dt * lento); }
  ver(); if (estado === 'jogo') hud.mostrar(dt);
  if (som.ctx) som.quadro({ v: Math.abs(j.v), rpm: j.motor.rpm, turbo: j.motor.turbo || 0, troca: j.motor.troca > 0, forca: j.forca, acel: j.acelerando, nitro: j.usandoNitro, derrapa: j.ar > 0.12 ? 0 : Math.max(j.deriva, j.trava, j.patina * 0.8), asfalto: j.fora === 'asfalto' || j.fora === 'zebra', molhado: j.molhado, chuva: j.chuva, brita: j.fora === 'brita' ? 1 : j.fora === 'grama' ? 0.35 : 0, zebra: j.fora === 'zebra' && !(j.ar > 0.12) ? 1 : 0, policias: j.policias.filter((p) => !p.fora).map((p) => ({ d: Math.abs(p.s - j.s), lado: (p.x - j.x) / 5 })).sort((a, b) => a.d - b.d).slice(0, 2), heli: j.helicoptero && estado === 'jogo', mudo: estado !== 'jogo' && estado !== 'replay' && estado !== 'chegada' });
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
  document.querySelectorAll('[data-ajuste]').forEach((b) => { const [k, v] = b.dataset.ajuste.split(':'); b.setAttribute('aria-pressed', salvo[k] === v); }); document.querySelectorAll('[data-ajuda]').forEach((b) => { b.setAttribute('aria-checked', salvo[b.dataset.ajuda]); b.setAttribute('aria-label', b.parentElement.querySelector('span').firstChild.textContent); });
  document.querySelectorAll('[data-pilotos]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.pilotos === salvo.pilotos)); $('btn-som').textContent = salvo.som ? 'Som ligado' : 'Som desligado'; $('btn-som').setAttribute('aria-pressed', salvo.som); corCarro.set((CORES[salvo.cor] || CORES[0])[1]); document.querySelectorAll('#cores button').forEach((b, i) => b.setAttribute('aria-pressed', i === salvo.cor));
}
CORES.forEach(([n, c], i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.cor = n; b.style.setProperty('--c', c); b.setAttribute('aria-label', `Carro ${n}`); b.onclick = () => { salvo.cor = i; guardar(); pintarBotoes(); }; $('cores').append(b); });
$('btn-fugir').onclick = jogar; $('btn-de-novo').onclick = jogar; $('btn-pausar').onclick = pausar; $('btn-continuar').onclick = continuar; $('btn-sair').onclick = sair; $('btn-menu').onclick = sair;
$('btn-som').onclick = () => { salvo.som = !salvo.som; guardar(); som.ligar(salvo.som); pintarBotoes(); };
for (const id of ['btn-graficos', 'btn-graficos-pausa']) $(id).onclick = () => { voltaGraficos = id === 'btn-graficos' ? 'tela-menu' : 'tela-pausa'; mostrar('tela-graficos'); };
$('btn-camera').onclick = () => { trocarCamera(); $('btn-camera').blur(); };
$('btn-corrida').onclick = () => mostrar('tela-corrida'); $('btn-corrida-volta').onclick = () => mostrar('tela-menu'); $('btn-correr').onclick = () => correr(); $('btn-correr-de-novo').onclick = () => { const q = online.botaoDaChegada(); if (q && !q.sozinho) online.voltarParaSala(); else { online.largar(); correr(); } }; $('btn-chegada-menu').onclick = sair;
document.querySelectorAll('[data-pilotos]').forEach((b) => { b.onclick = () => { salvo.pilotos = +b.dataset.pilotos; guardar(); pintarBotoes(); }; });
$('btn-carro').onclick = () => mostrar('tela-carro'); $('btn-carro-pronto').onclick = () => mostrar('tela-menu'); $('btn-replay').onclick = verReplay; $('btn-replay-sair').onclick = fecharReplay;
const mudarCarro = () => { guardar(); pintarBotoes(); marcarEspelho(); if (estado === 'menu') { const s = j.s; cenaDoMenu(); const d = s - j.s; j.s += d; for (const p of j.policias) p.s += d; } };
document.querySelectorAll('[data-ajuste]').forEach((b) => { b.onclick = () => { const [k, v] = b.dataset.ajuste.split(':'); salvo[k] = v; mudarCarro(); }; }); document.querySelectorAll('[data-ajuda]').forEach((b) => { b.onclick = () => { const k = b.dataset.ajuda; salvo[k] = !salvo[k]; mudarCarro(); }; });
$('btn-graficos-pronto').onclick = () => mostrar(voltaGraficos);
document.querySelectorAll('[data-qualidade]').forEach((b) => { b.onclick = () => { salvo.qualidade = b.dataset.qualidade; guardar(); params.delete('qualidade'); aplicarPreferencias(); ajustar(); }; });
document.querySelectorAll('[data-filtro]').forEach((b) => { b.onclick = () => { R.filtro = salvo.filtro = b.dataset.filtro; R.efeitos.cor = salvo.efeitos.cor = true; guardar(); pintarBotoes(); }; });
document.querySelectorAll('[data-efeito]').forEach((b) => { b.onclick = () => { const k = b.dataset.efeito; R.efeitos[k] = salvo.efeitos[k] = !R.efeitos[k]; guardar(); pintarBotoes(); }; });
addEventListener('resize', () => R && ajustar());
document.addEventListener('visibilitychange', () => { if (document.hidden) { pausar(); som.suspender(true); } else som.suspender(false); });
$('tela').addEventListener('webglcontextlost', (e) => { e.preventDefault(); pausar(); });
const online = new Online({ mostrar, correr, menu: irParaOMenu, alerta, salvo, cores: CORES.map((c) => c[1]) }); online.ligarBotoes();
comecar().catch(erro);
