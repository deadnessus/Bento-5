// Os postes e a câmera de sombra de cada um. Só contas, sem desenho: o shader (materiais.js), o mapa de sombras
// (sombras.js) e os testes usam os mesmos números.
export const POSTE = { x: 7.3, y: 8.75, passo: 36 }; // um lado em 0, 36...; o outro em 18, 54...
export const ENTRE_POSTES = POSTE.passo / 2;

/** A câmera de sombra olha reto para baixo. tan = metade da abertura; perto e longe em metros. */
export const LUZ_POSTE = { tan: 2, perto: 0.6, longe: 12 }; // longe: sobra para a descida da ponte

/** Onde começa a conta dos postes à vista. z: câmera; sentido: 1 olhando para -z, -1 para +z. */
export const referencia = (z, sentido) => sentido * (z / ENTRE_POSTES) + 1;
/** O número do i-ésimo poste à vista. */
export const posteNaVista = (ref, sentido, i) => sentido * (Math.floor(ref) - i);
/** A casa do poste no mapa: sempre a mesma enquanto ele estiver à vista, para aproveitar o que já foi desenhado. */
export const casaDoPoste = (m, postes) => ((m % postes) + postes) % postes;
