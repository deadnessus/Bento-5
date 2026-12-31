# Servidor do online do Reta Final

O **Jogar online** da Corrida precisa de um servidor pequeno, que só repassa números de um aparelho para o outro. Ele roda no site, dentro do Worker do Fúria (o mesmo que já cuida do Infiltrados, do Origines e de outros jogos).

Enquanto ele não estiver no ar, o jogo funciona normalmente contra os bots, e o botão **Jogar online** avisa que o online ainda não está ligado.

## O que ele faz
- Sala por **código de 5 números**, até **16 pilotos**. Só entra quem está na conta do site, e o nome mostrado é o **apelido** da conta.
- **Só o dono começa.** Ninguém entra depois que a corrida começou. Se o dono sair, o mais antigo da sala assume.
- **Sem chat:** só listas de números passam. Qualquer texto é jogado fora.
- Quem cai tem alguns segundos para voltar. Enquanto isso, um bot dirige o carro dele.
- Não guarda nada de ninguém: só o número de cada conta na sala, que some 10 minutos depois que o último sai.

## Como pôr no ar (no repositório `deadnessus/queres-games`)
1. Copie `servidor/reta-final.js` para `worker-furia/src/reta-final.js`.
2. No `worker-furia/src/index.js`, junto das linhas parecidas dos outros jogos:
   - `import { fetchReta, SalaReta } from './reta-final.js';`
   - acrescente `SalaReta` ao `export` das salas;
   - `if (url.pathname.startsWith('/online/reta-final/')) return fetchReta(req, env);`
3. No arquivo de configuração do `worker-furia` (wrangler):
   - ligação `SALAS_RF` para a classe `SalaReta`;
   - a **próxima migração livre** (em 31/12/2026, a `v9`) com `new_sqlite_classes: ["SalaReta"]`;
   - a rota `queres.games/online/reta-final/*`.
4. Depois do merge, abra `https://queres.games/online/reta-final/saude`. Se responder `{"ok":true,"banco":true}`, o botão já funciona.
5. Atualize o `CLAUDE.md` do site (a tabela dos servidores e a dos jogos).

## Quanto ele gasta
Cada aparelho manda 9 mensagens por segundo durante a corrida. O Cloudflare conta 20 mensagens como 1 pedido, então uma corrida de 4 minutos com 4 pessoas gasta uns 430 pedidos, e com 16 pessoas, uns 1.700. A cota grátis é de 100 mil por dia, dividida por todos os jogos online do site.

## A página de teste do Claude
Lá o servidor não existe. O jogo usa a sala da própria página (`claude.use('room')`), com o mesmo código de 5 números e as mesmas telas. Só entra quem tem acesso à página, e os nomes são "Piloto 1", "Piloto 2" e assim por diante.

## Testes
`npm test` confere o servidor (`tests/servidor.test.js`) e a corrida em três aparelhos de mentira, com atraso e perda de mensagens (`tests/partida.test.js`).
