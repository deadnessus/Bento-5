# Reta Final

Jogo 3D de fuga da polícia, numa avenida reta à beira-mar, à noite e com chuva. Você acelera, desvia do trânsito e das viaturas, e o relógio conta quanto tempo você aguenta. Quando a polícia te cerca, aparece o seu tempo.

## Como jogar

| | Celular | Computador |
|---|---|---|
| Acelerar | botão **Acelerar** | seta para cima ou W |
| Virar | setas na tela (quanto mais longe do meio, mais vira) | setas ou A e D |
| Frear | botão **Freio** | seta para baixo ou S |
| Nitro | botão **Nitro** | espaço |
| Pausar | botão no alto | P ou Esc |

- A barra **Cerco da polícia** enche quando uma viatura encosta em você. Encheu, acabou.
- O **nitro** enche sozinho aos poucos, com os galões azuis e quando você "tira fino" de outro carro.
- São 5 níveis de perseguição: mais viaturas, bloqueios na rua (a placa amarela diz por onde passar) e helicóptero.
- **Pontes**: a rua sobe por cima de um canal. Rápido, o carro salta no fim da subida; um salto de 0,6 s ou mais dá nitro, e no ar dá para passar por cima do que está no chão.
- **Buracos**: têm cavalete com luz, cones e um círculo amarelo pintado em volta. Cair neles tira velocidade; a viatura que cai pode sair da corrida.
- **Explosões**: tambores vermelhos estouram quando alguém encosta (e acendem os vizinhos). O caminhão-tanque estoura sozinho mais à frente e abre uma cratera: a placa diz para que lado fugir. A explosão também tira viaturas da corrida.
- O melhor tempo e as preferências ficam só no aparelho. Não tem conta, ranking, chat nem envio de dados.

## Gráficos

Tudo pode ser ligado e desligado no menu **Gráficos**, com o jogo aparecendo atrás:

- **Instanciamento**: milhares de peças do cenário (prédios, palmeiras, postes, muretas) e os carros são desenhados em poucas chamadas.
- **Texturas PBR**: asfalto, calçada, parede, palmeira e areia com cor e aspereza; lataria com verniz.
- **Mapa de normais**: o relevo que pega a luz. Vem das texturas na rua e nos prédios; nos carros (frestas, grades, placa, pneus), na mureta, nos postes e nas folhas, o código desenha a altura e calcula o mapa.
- **Mapa de sombras**: os postes mais próximos, o farol do jogador, o da viatura mais perto e o do helicóptero fazem sombra de verdade, também na névoa dos faróis. Leve, Média e Alta mudam o tamanho e quantos postes fazem sombra.
- **Reflexo planar**: a rua molhada reflete o cenário de verdade.
- **Brilho emissivo**: neon, faróis, lanternas e sirenes brilham (bloom).
- **Luz volumétrica**: cones de luz dos postes, dos faróis e do helicóptero na névoa.
- **Correção de cor**: três filtros (Cinema, Neon e Filme antigo).

A qualidade **Automática** baixa ou sobe a nitidez conforme o aparelho. As sirenes piscam devagar de propósito, sem efeito de estrobo, e quem pede menos movimento no aparelho joga sem tremor de câmera.

Os desafios usam os mesmos efeitos: a ponte tem reflexo, sombra e luz dos postes na altura certa; o fundo do buraco é desenhado no shader da rua (relevo de verdade, com água que reflete e sombra própria); a explosão é uma bola de fogo em volume que ilumina a rua e os carros. O clarão sobe e desce uma vez só, sem piscar: nas medidas, a corrente de tambores ficou em até 2 clarões por segundo (o limite de segurança é 3).

## Onde fica cada coisa

| Arquivo | O que é |
|---|---|
| `src/config.js` | os números da dificuldade (velocidade, polícia, trânsito) |
| `src/jogo.js` | as regras, sem desenho (é o que os testes conferem) |
| `src/pista.js` | a altura da rua: onde ficam as pontes (a mesma conta serve às regras e ao desenho) |
| `src/main.js` | junta tudo: telas, câmera, luzes e o ciclo do jogo |
| `src/render.js` | os passos do desenho e os efeitos |
| `src/materiais.js` | a luz da rua e as texturas |
| `src/sombras.js`, `src/luzes.js` | o mapa de sombras e as contas dos postes |
| `src/mundo.js`, `src/carros.js`, `src/particulas.js` | cenário, carros, água, fumaça e faíscas |
| `src/explosao.js` | bola de fogo, incêndio, clarão, estilhaços e asfalto queimado |
| `src/som.js`, `src/controles.js` | som feito pelo código, teclado e toque |

## Comandos

- `npm run dev`: abre em http://localhost:8080
- `npm test`: testes das regras (com um robô que joga)
- `npm run fotos`: tira fotos do jogo na pasta `fotos/` (precisa do Playwright); `npm run fotos -- 390x844` para celular
- `npm run verificar`: o verificador do queres.games

Para publicar no site, copie `index.html`, `style.css`, `src/`, `vendor/`, `fonts/` e `texturas/`. Não copie `tests/`, `ferramentas/`, `package.json` nem os `.md`.

## Créditos

- [three.js](https://threejs.org) 0.187.0, licença MIT (`vendor/three/`)
- Texturas do [Poly Haven](https://polyhaven.com), CC0: asphalt_pit_lane, concrete_pavement, painted_plaster_wall, palm_tree_bark e coast_sand_04
- Fonte Overpass, licença OFL (`fonts/`)
- Carros, prédios, letreiros e sons: feitos pelo código deste jogo
