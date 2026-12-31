// Todos os números que mudam a dificuldade ficam aqui. Distâncias em metros, tempo em segundos, velocidade em m/s (x 3,6 = km/h).
export const PISTA = {
  faixas: [-5.25, -1.75, 1.75, 5.25], // centro de cada faixa
  meia: 7.45,      // até onde o centro do carro pode ir antes de raspar na mureta
  trecho: 144,     // tamanho de cada trecho do cenário (múltiplo do espaço entre os postes)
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

// Meio comprimento e meia largura de cada tipo de carro do trânsito.
export const TIPOS = {
  seda: { c: 2.25, l: 0.9 },
  suv: { c: 2.3, l: 0.97 },
  onibus: { c: 6.0, l: 1.27 },
  caminhao: { c: 4.4, l: 1.22 },
  policia: { c: 2.35, l: 0.95 },
};
