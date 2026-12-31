// Todos os números que mudam a dificuldade ficam aqui. Distâncias em metros, tempo em segundos, velocidade em m/s (x 3,6 = km/h).
export const PISTA = {
  faixas: [-5.25, -1.75, 1.75, 5.25], // centro de cada faixa
  meia: 7.45,      // até onde o centro do carro pode ir antes de raspar na mureta
  trecho: 144,     // tamanho de cada trecho do cenário (múltiplo do espaço entre os postes)
};

// A ponte: sobe em curva suave por "rampa" metros, fica plana em cima e desce igual. Rápido, o carro decola no fim da subida.
export const PONTE = { alt: 6.5, topo: 23, rampa: 68, canal: 19, cada: 6, primeira: 4 };
export const SALTO = {
  gravidade: 15, ladeira: 20,          // ladeira: quanto a subida segura o carro (e a descida empurra)
  viraNoAr: 1.3, bonus: 0.6, nitro: 0.2,  // tempo mínimo no ar para ganhar nitro
  forte: 7,                            // pouso mais forte que isso tira velocidade
};

export const CARRO = {
  vMax: 60,        // 216 km/h
  vVacuo: 66,      // 238 km/h, com um carro abrindo o ar na frente
  vNitro: 80,      // 288 km/h
  lado: 13,        // velocidade máxima para os lados
  meioComp: 2.2, meiaLarg: 0.96,
};

// A física do carro (src/dinamica.js). Peso em kg, força em newtons, rotação em giros por minuto.
export const FISICA = {
  massa: 1350, inercia: 2000, a: 1.28, b: 1.36, altura: 0.46, bitola: 1.6, raio: 0.345, // a e b: do centro até o eixo da frente e o de trás
  forcaMotor: 793, lenta: 950, corte: 7600,
  torque: [[1000, 0.55], [2000, 0.80], [3000, 0.95], [4000, 1], [5000, 1], [6000, 0.95], [7000, 0.85], [7600, 0.76]],
  vMarcha: [19, 30, 42, 54, 67, 83],     // onde cada marcha bate no corte de giro: 68, 108, 151, 194, 241 e 299 km/h
  tempoTroca: 0.15, sobe: 7150, sobeSolto: 5600, desce: 5600, desceSolto: 3000,
  nitro: 9000, freioMotor: 1.5,
  tracao: { traseira: 0, integral: 0.42, dianteira: 1 }, blocante: 0.7, // quanto da força vai para a frente; blocante: passa força para a roda que tem mais peso
  turbo: { sem: 0.84, ganha: 0.22, de: 2300, ate: 4300, sobe: 0.55, desce: 0.12, psi: 18 }, // sobe: o atraso do turbo, em segundos
  pneuFrio: 0.12, pneuQuente: 0.10, frioAte: 78, quenteDe: 122,  // perda de aderência e as temperaturas (°C)
  freioCansa: 480, freioFim: 880, freioPerde: 0.42,               // acima de 480 °C o freio cansa; em 880 °C perde 42%
  re: 7,                                   // velocidade máxima de ré
  arrasto: 2.0, vacuo: 0.25, vacuoAte: 15, // o ar segura com o quadrado da velocidade; o vácuo tira 25% até 15 m
  downforce: 2.4,                          // aperta o carro no chão, também com o quadrado da velocidade
  aderencia: 1.85, B: 11, C: 1.42, perdeChuva: 0.30, perdeGasto: 0.30,
  gastaTempo: 0.0016, gastaDeriva: 0.022,
  estercoMax: 0.55, estercoMin: 0.17, guia: 1.7, firme: 0.20, vira: 0.42, gira: 1.6, maoSolta: 0.42, ajuda: 3.2, puxaNaCurva: 9, // puxaNaCurva: com o volante solto numa curva forte (m/s²), o carro vai abrindo
  mola: 95, amortece: 11,
  bordaDaPista: 7.15,
  superficies: { // adere: aderência; segura: quanto freia (m/s²); vibra: 0 a 1
    asfalto: { adere: 1, segura: 0.1, vibra: 0 }, zebra: { adere: 0.88, segura: 0.5, vibra: 0.45 }, grama: { adere: 0.55, segura: 7, vibra: 0.6 }, brita: { adere: 0.50, segura: 12, vibra: 1 },
  },
};

export const NITRO = { gasta: 0.34, ganhaTempo: 0.03, ganhaFino: 0.16, ganhaGalao: 0.5, ganhaDrible: 0.22, minimo: 0.08 };

// O motor começa em 100%. Cada batida num carro acima de "acima" tira "perde"; em 0% o carro não anda mais.
// Com o motor fraco o carro nem chega a 165, então o limite desce junto: "parte" da velocidade máxima que ainda sobra.
export const MOTOR = { acima: 165 / 3.6, perde: 0.10, parte: 0.9, freiaFrente: 0.72, freiaLado: 0.95 };

export const POLICIA = {
  v0: 37, porKm: 3.4, vMax: 84,        // velocidade da polícia: começa em 133 km/h e ganha 12 km/h a cada km que você foge
  longe: 26, puxa: 0.5, puxaMax: 24,   // ficou muito para trás: corre mais para não perder você de vista
  segue: 13, entre: 7,                 // distância que a viatura guarda antes de dar o bote, e entre uma e outra
  boteV: 8.5, boteMira: 2.2, boteTempo: 2.3, trava: 27, // o bote: quanto vem mais rápido e quanto consegue seguir você para o lado
  folga: 0.12,                         // o toque só vale se encostar mesmo
  // Uma linha por nível. ate: metros de fuga; bote: segundos entre um bote e outro; defende: chance de ficar na frente fechando
  niveis: [
    { ate: 1400, viaturas: 1, bote: 6.5, defende: 0, bloqueio: false, helicoptero: false },
    { ate: 3000, viaturas: 2, bote: 5.4, defende: 0, bloqueio: false, helicoptero: false },
    { ate: 5000, viaturas: 3, bote: 4.6, defende: 0.2, bloqueio: true, helicoptero: false },
    { ate: 8000, viaturas: 3, bote: 3.8, defende: 0.35, bloqueio: true, helicoptero: true },
    { ate: Infinity, viaturas: 4, bote: 3.1, defende: 0.45, bloqueio: true, helicoptero: true },
  ],
  voltaDepois: 5,
};

export const TRAFEGO = { base: 4, porNivel: 1.1, vDevagar: 20, vRapido: 28, frente: 250, atras: 70 };
export const BLOQUEIO = { aparece: 520, intervalo: [900, 1500] };
export const GALAO = { intervalo: [420, 760] };

// Buracos, tambores de combustível e caminhão-tanque. Sempre sobra faixa livre, e nunca ficam na ponte nem perto do bloqueio.
export const DESAFIO = {
  aparece: 430, primeiro: 130,
  intervalo: [[230, 380], [200, 340], [180, 310], [165, 290], [150, 270]], // por nível
  chance: [[0.62, 1], [0.46, 0.78], [0.42, 0.74], [0.42, 0.72], [0.40, 0.70]], // até o 1º número: buraco; até o 2º: tambores; o resto: caminhão-tanque
  tanqueCada: 1100, estouraA: 92,
};
export const BURACO = { raio: [1.05, 1.45], cratera: 1.75, perde: 0.26, viaturaRoda: 0.35 };
// pega: dentro dessa parte do raio (a bola de fogo), a explosão pega você. Mais longe, só sacode.
export const EXPLOSAO = { tambor: 1, tanque: 2.1, raio: 5.2, porForca: 3, pega: 0.6, sobe: 5.5 };

// Meio comprimento, meia largura e altura de cada tipo de carro do trânsito.
export const TIPOS = {
  seda: { c: 2.25, l: 0.9, h: 1.4 },
  suv: { c: 2.3, l: 0.97, h: 1.65 },
  onibus: { c: 6.0, l: 1.27, h: 3.2 },
  caminhao: { c: 4.4, l: 1.22, h: 3.5 },
  policia: { c: 2.35, l: 0.95, h: 1.4 },
};

// O asfalto ganha borracha por onde os carros passam, e junta pedrisco fora do traçado. 18 tiras de 0,9 m.
export const TRILHO = { tiras: 18, larg: 0.9, gruda: 0.07, escorrega: 0.12, ganha: 0.10, perde: 0.012, lava: 0.10 };
// A barreira da beira amassa e segura o carro aos poucos, em vez de devolver a batida. O pneu cede mais que o guard-rail.
export const BARREIRA = { fundo: { rail: 0.38, pneus: 0.60 }, mola: { rail: 210, pneus: 110 }, amortece: 13, arrasta: 5, max: 6 };
// O box: uma vaga à direita, com limite de 80 km/h. Parou nela: pneus novos, tanque cheio e carro consertado.
export const BOX = { cada: 21, primeira: 15, meio: 36, x: 4.0, limite: 80 / 3.6, tempo: 2.4, esconde: 8, avisa: 420 };
export const TANQUE = { metros: 7600, baixo: 0.18 };
// Direção de prova: na bandeira amarela não vale ultrapassar, e furar a chicane também custa tempo.
export const PROVA = { amarela: 3, chicane: 5, box: 5, antes: 90, depois: 150, dura: 9 };
export const CHICANE = { cada: 1300, vao: 88 }; // vao: metros entre uma fila de cones e a outra

// O tempo que passa: a fuga começa no pôr do sol, a noite cai, a chuva vem e vai. (segundos de corrida)
export const CLIMA = { solAte: 34, noiteEm: 78, chuvaEm: 62, chuvaDura: 60, secaDura: 46, muda: 9, molha: 7, enxuga: 16 };
// O acostamento muda a cada 72 m: z (zebra), g (grama) ou b (brita). Na ponte é sempre zebra.
export const ACOSTAMENTO = { bloco: 72, desenho: 'zggbzzgbbzgz' };

// ---------- modo Corrida ----------
// Um circuito de várias ruas em volta da cidade, que chega de novo na largada. A rua faz curvas e, em alguns lugares, um quarteirão no meio separa duas ruas lado a lado.
export const CORRIDA = {
  largada: 260, volta: 24, voltas: 3, box: 2, minimo: 2, maximo: 16, // volta: quantos trechos tem o circuito (24 x 144 m = 3,4 km); box: o trecho dele, logo depois da largada
  contagem: 3.8,          // 3, 2, 1, já
  toco: 7,                // batida entre pilotos: diferença de velocidade (m/s) que já conta como batida forte
  guincho: 3.2, devolve: 0.6, // motor em 0%: o guincho demora isso e devolve o carro com 60% do motor
  tomba: 2.4, rodopia: 1.5, // pego pela bola de fogo: capota; atingido por foguete, tiro ou óleo: roda
  fantasma: 2.2,          // depois de voltar, ninguém encosta em você por este tempo
  espera: 75,             // depois que o primeiro chega, os outros têm este tempo
  tanque: 15500,          // na corrida, o tanque dá para chegar, com folga
  setores: 3,             // cada volta é dividida em três pedaços, cada um com o seu tempo
};
export const CURVA = { rampa: 44, passo: 8 };                    // a curva entra e sai aos poucos
export const ILHA = { rampa: 105, meia: 8.5, comp: [400, 500] }; // o quarteirão do meio: 17 m de largura

// As caixas secretas. Cada linha diz a chance de cada coisa para quem está em primeiro e para quem está em último.
export const ITENS = {
  foguete: { nome: 'Foguete', frente: 0.02, atras: 0.32 },   // persegue o carro da frente
  tiros: { nome: 'Tiro triplo', frente: 0.16, atras: 0.24 }, // três tiros retos
  bomba: { nome: 'Bomba', frente: 0.28, atras: 0.06 },       // fica para trás e estoura quando alguém chega perto
  oleo: { nome: 'Óleo', frente: 0.28, atras: 0.06 },         // poça que faz rodar
  escudo: { nome: 'Escudo', frente: 0.24, atras: 0.08 },     // segura um golpe
  turbo: { nome: 'Turbo', frente: 0.02, atras: 0.24 },       // nitro de graça
};
export const ARMA = {
  sorteia: 0.9, caixaVolta: 4, galaoVolta: 7,
  foguete: { mais: 46, vida: 4.6, alcance: 230, mira: 9, perto: 20, miraPerto: 3.4 }, // de perto ele quase não corrige: um desvio rápido escapa
  tiros: { mais: 78, vida: 1.5, vezes: 3, entre: 0.17 },
  bomba: { arma: 0.55, vida: 45, raio: 2.6, forca: 0.8 }, oleo: { vida: 30, raio: 2.1 },
  escudo: 9, turbo: 2.6, imune: 3.4,
};
export const BOTS = ['Raio', 'Trovão', 'Foguinho', 'Pipoca', 'Brisa', 'Ligeiro', 'Faísca', 'Canela', 'Tornado', 'Paçoca', 'Cometa', 'Jabuti', 'Pimenta', 'Neblina', 'Turbina', 'Mandioca'];
