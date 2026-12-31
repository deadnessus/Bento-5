// Todos os números que mudam a dificuldade ficam aqui. Distâncias em metros, tempo em segundos, velocidade em m/s (x 3,6 = km/h).
export const PISTA = {
  faixas: [-5.25, -1.75, 1.75, 5.25], // centro de cada faixa
  meia: 7.45,      // até onde o centro do carro pode ir antes de raspar na mureta
  trecho: 144,     // tamanho de cada trecho do cenário (múltiplo do espaço entre os postes)
};

// A ponte: sobe em curva suave por "rampa" metros, fica plana em cima e desce igual. Rápido, o carro decola no fim da subida.
export const PONTE = { alt: 6.5, topo: 23, rampa: 68, canal: 19, cada: 9, primeira: 5 };
export const SALTO = {
  gravidade: 15, ladeira: 20,          // ladeira: quanto a subida segura o carro (e a descida empurra)
  viraNoAr: 1.3, bonus: 0.6, nitro: 0.2,  // tempo mínimo no ar para ganhar nitro
  forte: 7,                            // pouso mais forte que isso tira velocidade
};

export const CARRO = {
  vMax: 60,        // 216 km/h
  vNitro: 80,      // 288 km/h
  acelera: 15, aceleraNitro: 30,
  solta: 7,        // quanto freia sozinho quando ninguém acelera
  freia: 30,
  lado: 13,        // velocidade máxima para os lados
  meioComp: 2.2, meiaLarg: 0.96,
};

export const NITRO = { gasta: 0.34, ganhaTempo: 0.03, ganhaFino: 0.16, ganhaGalao: 0.5, minimo: 0.08 };

export const POLICIA = {
  // Uma linha por nível: quantas viaturas, quanto a mais que o jogador (a fundo) elas correm e a chance de cercar pela frente.
  niveis: [
    { ate: 20, viaturas: 1, sobra: -2.5, frente: 0, bloqueio: false, helicoptero: false },
    { ate: 50, viaturas: 2, sobra: -0.8, frente: 0, bloqueio: false, helicoptero: false },
    { ate: 85, viaturas: 3, sobra: 0.7, frente: 0.15, bloqueio: true, helicoptero: false },
    { ate: 130, viaturas: 4, sobra: 2.0, frente: 0.3, bloqueio: true, helicoptero: true },
    { ate: Infinity, viaturas: 5, sobra: 3.4, frente: 0.4, bloqueio: true, helicoptero: true },
  ],
  arranque: 12,    // corre mais quando está longe
  perto: 9.5,      // distância que enche o cerco
  cercoBase: 0.025, cercoPorViatura: 0.027, cercoBatida: 0.035, cercoAlivio: 0.17,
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
export const BURACO = { raio: [1.05, 1.45], cratera: 1.75, perde: 0.26, cerco: 0.05, viaturaRoda: 0.35 };
export const EXPLOSAO = { tambor: 1, tanque: 2.1, raio: 5.2, porForca: 3, freia: 0.42, cerco: 0.10, sobe: 5.5 };

// Meio comprimento, meia largura e altura de cada tipo de carro do trânsito.
export const TIPOS = {
  seda: { c: 2.25, l: 0.9, h: 1.4 },
  suv: { c: 2.3, l: 0.97, h: 1.65 },
  onibus: { c: 6.0, l: 1.27, h: 3.2 },
  caminhao: { c: 4.4, l: 1.22, h: 3.5 },
  policia: { c: 2.35, l: 0.95, h: 1.4 },
};
