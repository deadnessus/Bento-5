# Reta Final

Jogo 3D de carro com dois modos:

- **Fugir**: fuga da polícia numa avenida reta à beira-mar, que entra no centro da cidade e sai de novo. Se a polícia encostar em você, acabou: aparece o seu tempo e dá para ver o replay.
- **Corrida**: três voltas por várias ruas contra até 15 bots ou amigos, com caixas secretas e tiros, sem polícia.

Os dois começam sempre no pôr do sol, com a pista seca. Para a noite cair e a chuva vir e ir, escolha **Muda** em Céu e em Tempo, no menu **Carro**.

## Como jogar

| | Celular | Computador |
|---|---|---|
| Acelerar | botão **Acelerar** | seta para cima ou W |
| Virar | setas na tela (quanto mais longe do meio, mais vira) | setas ou A e D |
| Frear | botão **Freio** | seta para baixo ou S |
| Nitro | botão **Nitro** | espaço |
| Usar o item da caixa (corrida) | botão do item | F |
| Trocar a câmera (atrás, capô, para-choque) | botão da câmera | C |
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
- O melhor tempo e as preferências ficam só no aparelho. Não tem ranking nem chat. A conta do site só é pedida para jogar online.

### A corrida

- **A pista** (`src/pista.js`) é um circuito de 3,4 km sorteado a cada corrida: retas, curvas, pontes e trechos em que a rua se divide em duas. São 3 voltas, e a chegada é na linha de largada.
- **Mais pilotos, ruas mais largas**: de 4 pilotos (4 faixas) a 16 pilotos (8 faixas).
- **Caixas secretas** (o ponto de interrogação): foguete, tiros, bomba, óleo, escudo e turbo. Quem está atrás tira mais foguete e turbo; quem está na frente, mais defesa.
- **Os bots** dirigem um carro igual ao seu: mesma física, mesmo nitro, mesmos itens, buracos, explosões e batidas. Uns dirigem melhor que os outros.
- Ninguém é eliminado: carro que capota ou fica sem motor volta à rua com o guincho.

### Jogar online

**Jogar online** cria uma sala e mostra um **código de 5 números**. Os amigos tocam em **Entrar em sala** e escrevem o código. Só o dono da sala vê o botão **Começar**, e ninguém entra depois da largada. São até 16 pessoas, e o dono escolhe se os bots completam as vagas.

- Cada aparelho dirige o próprio carro e manda só números (onde está e o que atirou). Os bots são dirigidos por um aparelho só; se ele sair, outro assume (`src/partida.js`).
- No queres.games, a sala usa a conta do site e o servidor de `servidor/reta-final.js` (o passo a passo está no `servidor/LEIA-ME.md`). **Sem esse servidor no ar, o botão avisa que o online ainda não está ligado.**
- Na página de teste do Claude, a sala é a da própria página (`src/rede.js` cuida dos dois jeitos).

## O carro

No menu **Carro** dá para escolher o câmbio (automático ou manual), a tração (traseira, dianteira ou 4 rodas), o céu, o tempo e ligar ou desligar o ABS e o controle de tração. A física (`src/dinamica.js`) simula:

- peso que vai para trás na arrancada, para a frente na freada e para fora na curva, com a aderência de cada pneu;
- derrapagem: a traseira escapa se você frear e virar, ou acelerar demais;
- 6 marchas, curva de torque, corte de giro, turbo com atraso e estouro no escapamento;
- resistência do ar e downforce com o quadrado da velocidade, e o vácuo (25% menos resistência até 15 m atrás de outro carro);
- asfalto, zebra, grama e brita com aderências diferentes; chuva com 30% menos aderência;
- desgaste e temperatura dos pneus, e freio que cansa quando esquenta demais;
- asfalto que ganha borracha onde os carros passam, e barreiras (guard-rail e pneus) que cedem e amassam.

### Os modelos dos carros

O seu carro fica em `modelos/carro.glb` (um cupê vermelho de duas portas, desenhado a partir da foto de referência que o dono mandou); a viatura, o sedã e o SUV, em `policia.glb`, `seda.glb` e `suv.glb`. Todos são lidos com o `GLTFLoader` (`src/modelo.js`) e foram feitos para este jogo pelo `ferramentas/fazer-carro.mjs` (`node ferramentas/fazer-carro.mjs` refaz os quatro; `... esporte`, só o seu). Para ver um carro de perto, abra `ferramentas/estudio.html?carro=esporte` (ou `policia`, `seda`, `suv`, `onibus`, `caminhao`) no servidor local. Para usar outro carro, troque o arquivo por um `.glb` com o mesmo nome: o jogo procura as 4 rodas, os vidros, as lanternas e a lataria pelo nome das peças e dos materiais (a lista está no começo do `src/modelo.js`), aplica a pintura com verniz e faz as rodas girarem e esterçarem. Se o arquivo não abrir, o jogo usa um carro simples.

A página de teste do Claude não serve arquivos `.glb`. Lá o jogo lê `modelos/carro.txt`, que é o mesmo arquivo em texto (`base64 -w0 modelos/carro.glb > modelos/carro.txt`), e o mesmo vale para os outros três. Os `.txt` não vão para o repositório nem para o site.

Na fuga a rua é uma reta, então o que é de circuito foi adaptado: a chicane é feita de cones, o "traçado ideal" das viaturas é o caminho entre os carros (elas olham à frente, freiam antes e passam pelo vão), e o painel mostra o tempo de cada quilômetro no lugar do tempo da volta.

## Gráficos

Tudo pode ser ligado e desligado no menu **Gráficos**, com o jogo aparecendo atrás:

- **Instanciamento**: milhares de peças do cenário (prédios, sacadas, palmeiras, capim, guard-rail, postes) e os carros são desenhados em poucas chamadas.
- **Texturas PBR**: asfalto, parede, pedra portuguesa, areia, grama e folhas com cor e aspereza; lataria com verniz.
- **Mapa de normais**: o relevo que pega a luz. Vem das texturas na rua, nas paredes, no calçadão, na areia e nas folhas; nos carros (frestas, grades, placa, pneus), o código desenha a altura e calcula o mapa.
- **Mapa de sombras**: os postes mais próximos, o farol do jogador, o da viatura mais perto e o do helicóptero fazem sombra de verdade, também na névoa dos faróis. Leve, Média e Alta mudam o tamanho e quantos postes fazem sombra.
- **Reflexo planar**: a rua molhada reflete o cenário de verdade.
- **Brilho emissivo**: letreiros, faróis, lanternas e sirenes brilham (bloom).
- **Luz volumétrica**: cones de luz dos postes, dos faróis e do helicóptero na névoa.
- **Fim de tarde (Golden Hour)**: céu em gradiente com nuvens, névoa exponencial (`FogExp2`) da cor do horizonte, sol baixo com sombra comprida e macia, luz do céu (`HemisphereLight`) nas partes de sombra e tom de cinema (`ACESFilmicToneMapping`, exposição 1.1). O motor de luz é do próprio jogo (`src/materiais.js` e `src/sombras.js`): a conta da sombra macia é a mesma ideia do `PCFSoftShadowMap`, mas serve também aos postes e faróis.
- **Cidade e praia** (`src/cidade.js`, `src/plantas.js`): cada janela é um vão fundo, com esquadria, cortina, vidro que reflete e uma sala atrás; as lojas têm letreiro, toldo e interior; o calçadão é de pedra portuguesa, a areia molha perto da água e o mar quebra em ondas. Os letreiros são pintados e só acendem à noite. De perto a árvore é 3D; de longe entra uma foto dela mesma, para o jogo não pesar.
- **Pista** (`src/cenario.js`): zebras em relevo, guard-rail duplo, alambrado, arquibancada de concreto com torcida, pórticos, semáforo de 5 luzes e placas de 300, 200 e 100 m antes das curvas. As marcas dos anúncios são inventadas.
- **Imagem firme**: a câmera só treme em batida, explosão, buraco e fora do asfalto. Não há efeito de ar quente (o dono pediu para tirar em 31/12/2026).
- **Troca de qualidade sem tela preta**: no automático, o jogo baixa a nitidez sozinho se o aparelho for lento. Os efeitos das qualidades mais leves são preparados na abertura (`Render.aquecer`), e a tela só muda de tamanho no mesmo quadro em que é desenhada.
- **Lataria e vidros**: tinta metálica com verniz que reflete a pista passando (prédios, areia, zebra, guard-rail e palmeiras), vidro fumê que reflete o céu, e lentes claras nos faróis e nas lanternas.
- **Carro**: discos de freio em brasa, lanternas de LED mais fortes na freada, suspensão que mergulha e sombra de contato.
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
| `src/corrida.js` | as regras da corrida: caixas, tiros, bots, voltas e chegada |
| `src/partida.js`, `src/rede.js`, `src/sala.js` | o online: a corrida em vários aparelhos, a ligação e as telas da sala |
| `servidor/` | o servidor da sala, que vai para o site |
| `src/clima.js` | o pôr do sol, a noite e a chuva |
| `src/pista.js` | a rua: pontes, box, acostamento e barreiras (a mesma conta serve às regras e ao desenho) |
| `src/painel.js` | a telemetria e o mapa |
| `src/replay.js` | a gravação dos últimos 30 s e as câmeras de TV |
| `src/marcas.js` | as marcas de pneu |
| `src/main.js` | junta tudo: telas, câmera, luzes e o ciclo do jogo |
| `src/render.js` | os passos do desenho e os efeitos |
| `src/materiais.js` | a luz da rua e as texturas |
| `src/sombras.js`, `src/luzes.js` | o mapa de sombras e as contas dos postes |
| `src/mundo.js`, `src/cenario.js` | o céu, a avenida e onde fica cada coisa em volta dela |
| `src/relevo.js` | a altura da praia e do canal, a mesma conta para o desenho e para pôr as coisas na areia |
| `src/cidade.js` | os prédios e as lojas, o calçadão, a areia, o mar, os quiosques, o guard-rail e a arquibancada |
| `src/plantas.js` | árvores, palmeiras, canteiros e capim |
| `ferramentas/fazer-folhas.py`, `ferramentas/fazer-arvores.mjs` | refazem as texturas da grama, das folhas e das palmeiras e a foto das árvores de longe |
| `ferramentas/fazer-cidade.py` | refaz as texturas da areia, da pedra portuguesa e dos interiores das lojas |
| `src/modelo.js`, `src/carros.js` | o carro do `modelos/carro.glb`, as viaturas e o trânsito |
| `src/arsenal.js`, `src/icones.js` | caixas, foguetes, bombas, óleo, escudo e os desenhos dos itens |
| `src/particulas.js` | água, fumaça, poeira e faíscas |
| `src/explosao.js` | bola de fogo, incêndio, clarão, estilhaços e asfalto queimado |
| `src/som.js`, `src/controles.js` | som feito pelo código, teclado e toque |

## Comandos

- `npm run dev`: abre em http://localhost:8080
- `npm test`: testes das regras (com um robô que joga)
- `npm run fotos`: tira fotos do jogo na pasta `fotos/` (precisa do Playwright); `npm run fotos -- 390x844` para celular
- `npm run verificar`: o verificador do queres.games

Para publicar no site, copie `index.html`, `style.css`, `src/`, `vendor/`, `fonts/`, `texturas/` e `modelos/`. O servidor do online vai à parte (`servidor/LEIA-ME.md`). Não copie `tests/`, `servidor/`, `ferramentas/`, `package.json` nem os `.md`.

## Créditos

- [three.js](https://threejs.org) 0.187.0, licença MIT (`vendor/three/`)
- Texturas do [Poly Haven](https://polyhaven.com), CC0: asphalt_pit_lane, painted_plaster_wall, sand_02, palm_tree_bark, grass_ground, island_tree_01 e grass_medium_02; interiores das lojas e das salas: comfy_cafe, decor_shop, gear_store, witsand_woolshop, warm_bar, warm_restaurant, colorful_studio, cinema_lobby, lythwood_room, relax_inn_seaview_suite, reading_room e kiara_interior
- Fontes Overpass (placas e letreiros da rua) e Roboto (menu e painel), licença OFL (`fonts/`)
- Carros, prédios, árvores, arquibancadas, letreiros e sons: feitos pelo código deste jogo
