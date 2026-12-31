# Reta Final

Jogo 3D de fuga da polícia, numa avenida reta à beira-mar. A fuga começa no pôr do sol, a noite cai e a chuva vem e vai. Se a polícia encostar em você, acabou: aparece o seu tempo e dá para ver o replay.

## Como jogar

| | Celular | Computador |
|---|---|---|
| Acelerar | botão **Acelerar** | seta para cima ou W |
| Virar | setas na tela (quanto mais longe do meio, mais vira) | setas ou A e D |
| Frear | botão **Freio** | seta para baixo ou S |
| Nitro | botão **Nitro** | espaço |
| Trocar de marcha (câmbio manual) | **Marcha −** e **Marcha +** | Q e E |
| Pausar | botão no alto | P ou Esc |

- **A polícia**: começa em 133 km/h e ganha 12 km/h a cada quilômetro. De tempos em tempos uma viatura dá o bote (a placa amarela diz de que lado): desvie. Se ela encostar, acabou. São 5 níveis, pela distância: mais viaturas, bloqueios na rua e helicóptero.
- **O motor**: começa em 100%. Bater num carro acima de 165 km/h tira 10%. Quanto menos motor, menos o carro anda; em 0% ele para e a polícia chega. Com o motor fraco o carro já não chega a 165, então o limite desce junto (90% da velocidade que ainda sobra).
- **Explosões**: tambores vermelhos estouram quando alguém encosta (e acendem os vizinhos), e o caminhão-tanque estoura sozinho mais à frente. Se o fogo pegar você, acabou; de longe, só sacode. Também tira viaturas da corrida.
- **Box** (P no mapa): fica à direita. Entre a menos de 80 km/h e pare: pneus novos, tanque cheio, motor em 100% e a polícia perde você de vista por uns segundos.
- **Direção de prova**: na bandeira amarela não vale ultrapassar (−3 s); furar os cones custa 5 s; entrar rápido demais no box, 5 s. A penalidade sai do seu tempo no fim.
- **Pontes**: a avenida inteira sobe por cima de um canal. Rápido, o carro salta no fim da subida; um salto de 0,6 s ou mais dá nitro, e no ar dá para passar por cima do que está no chão.
- **Buracos**: têm cavalete com luz, cones e um círculo amarelo pintado em volta. Cair neles tira velocidade; a viatura que cai pode sair da corrida.
- O **nitro** enche sozinho aos poucos, com os galões azuis, ao "tirar fino" de outro carro, ao driblar um bote e nos saltos.
- O melhor tempo e as preferências ficam só no aparelho. Não tem conta, ranking, chat nem envio de dados.

## O carro

No menu **Carro** dá para escolher o câmbio (automático ou manual), a tração (traseira, dianteira ou 4 rodas), o céu, o tempo e ligar ou desligar o ABS e o controle de tração. A física (`src/dinamica.js`) simula:

- peso que vai para trás na arrancada, para a frente na freada e para fora na curva, com a aderência de cada pneu;
- derrapagem: a traseira escapa se você frear e virar, ou acelerar demais;
- 6 marchas, curva de torque, corte de giro, turbo com atraso e estouro no escapamento;
- resistência do ar e downforce com o quadrado da velocidade, e o vácuo (25% menos resistência até 15 m atrás de outro carro);
- asfalto, zebra, grama e brita com aderências diferentes; chuva com 30% menos aderência;
- desgaste e temperatura dos pneus, e freio que cansa quando esquenta demais;
- asfalto que ganha borracha onde os carros passam, e barreiras (guard-rail e pneus) que cedem e amassam.

A rua é uma reta, então o que é de circuito foi adaptado: a chicane é feita de cones, o "traçado ideal" das viaturas é o caminho entre os carros (elas olham à frente, freiam antes e passam pelo vão), e o painel mostra o tempo de cada quilômetro no lugar do tempo da volta.

## Gráficos

Tudo pode ser ligado e desligado no menu **Gráficos**, com o jogo aparecendo atrás:

- **Instanciamento**: milhares de peças do cenário (prédios, palmeiras, postes, muretas) e os carros são desenhados em poucas chamadas.
- **Texturas PBR**: asfalto, calçada, parede, palmeira e areia com cor e aspereza; lataria com verniz.
- **Mapa de normais**: o relevo que pega a luz. Vem das texturas na rua e nos prédios; nos carros (frestas, grades, placa, pneus), na mureta, nos postes e nas folhas, o código desenha a altura e calcula o mapa.
- **Mapa de sombras**: os postes mais próximos, o farol do jogador, o da viatura mais perto e o do helicóptero fazem sombra de verdade, também na névoa dos faróis. Leve, Média e Alta mudam o tamanho e quantos postes fazem sombra.
- **Reflexo planar**: a rua molhada reflete o cenário de verdade.
- **Brilho emissivo**: neon, faróis, lanternas e sirenes brilham (bloom).
- **Luz volumétrica**: cones de luz dos postes, dos faróis e do helicóptero na névoa.
- **Luz do pôr do sol**: o sol baixo faz sombra comprida dos carros, postes e palmeiras, e vai embora aos poucos.
- **Desfoque de movimento** nas bordas da tela e **gotas na tela** quando chove.
- **Correção de cor**: três filtros (Cinema, Neon e Filme antigo).

A qualidade **Automática** baixa ou sobe a nitidez conforme o aparelho. As sirenes piscam devagar de propósito, sem efeito de estrobo, e quem pede menos movimento no aparelho joga sem tremor de câmera.

Os desafios usam os mesmos efeitos: a ponte tem reflexo, sombra e luz dos postes na altura certa; o fundo do buraco é desenhado no shader da rua (relevo de verdade, com água que reflete e sombra própria); a explosão é uma bola de fogo em volume que ilumina a rua e os carros. O clarão sobe e desce uma vez só, sem piscar: nas medidas, a corrente de tambores ficou em até 2 clarões por segundo e a explosão que pega o carro, em até 3 (o limite de segurança é 3 por segundo).

## Onde fica cada coisa

| Arquivo | O que é |
|---|---|
| `src/config.js` | os números da dificuldade (velocidade, polícia, trânsito) |
| `src/jogo.js` | as regras, sem desenho (é o que os testes conferem) |
| `src/dinamica.js` | a física do carro |
| `src/ia.js` | como a polícia e o trânsito dirigem |
| `src/clima.js` | o pôr do sol, a noite e a chuva |
| `src/pista.js` | a rua: pontes, box, acostamento e barreiras (a mesma conta serve às regras e ao desenho) |
| `src/painel.js` | a telemetria e o mapa |
| `src/replay.js` | a gravação dos últimos 30 s e as câmeras de TV |
| `src/marcas.js` | as marcas de pneu |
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
