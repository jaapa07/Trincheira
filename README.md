# Trincheira Zero — protótipo jogável

Run-and-gun 2D de fliperama construído a partir do [`GDD.md`](GDD.md). Esta versão cobre a
**Missão 1, "Mangue de Sal"**, do começo ao chefe, já com vários diferenciais da seção 15.
Toda a arte (pixel art), a fonte bitmap e os sons são gerados por código. Não há nenhum
asset de terceiros.

## Jogar sem instalar

Baixe o arquivo `JOGAR.html` e abra no navegador. É o jogo inteiro em um arquivo só, e funciona sem internet.

## Como rodar o código

```bash
git clone https://github.com/jaapa07/Trincheira
cd Trincheira
npm install
npm run dev        # abre em http://localhost:5173
npm run build      # gera dist/ (site estático, pronto para GitHub Pages)
```

## Controles

| Ação | Teclado | Alternativa | Gamepad |
|---|---|---|---|
| Mover / mirar | Setas | WASD | D-pad / analógico |
| Pular | Z | K / Espaço | A |
| Atirar (segure para rajada) | X | J | X / B |
| Granada / canhão do Tatu | C | L | Y / RB |
| Descer da passarela | ↓ + Z | | |
| Entrar/sair do Tatu (ejetar) | ↓ + Z perto dele | | |
| Ficha / começar / pausa | 5 / Enter / P | Esc = pausa | Select / Start |
| Ligar/desligar a música | M | | |
| Trocar de arma | Q / V (próxima), 1–4 (direto) | | LB |

**Celular (toque):** os controles aparecem sozinhos em aparelhos com tela de toque.
Analógico flutuante na metade esquerda (encoste o dedo em qualquer ponto e arraste), botões
TIRO, PULO e GRAN à direita (dá para deslizar o dedo de um para o outro), mais FICHA, START,
pausa (II) e tela cheia. Funciona em paisagem (recomendado) e em retrato; no celular a tela do
jogo usa zoom fracionário para ocupar o máximo de espaço. Código em `src/util/touch.ts`.

## Armas

Depois do personagem vem o **Arsenal**: escolha 2 de 6 armas (a pistola é fixa). Dá para carregar até 4 e trocar a
qualquer momento. Caixas do cenário entram no espaço livre ou, se estiver cheio, no lugar da arma em uso. Pegar duas
caixas diferentes em até 5 s ainda funde as armas. Ao renascer, a escolha do arsenal volta com metade da munição.

## Arte e som

- Tudo é gerado por código; não há arquivos de imagem ou áudio.
- A lógica usa 304×224 unidades, mas as texturas e o canvas têm o dobro da densidade (608×448).
  `src/gfx/hd.ts` tem o pincel (volume, luz, contorno) e cuida dessa conversão.
- `src/gfx/human.ts` monta os personagens por esqueleto, `objects.ts` desenha objetos, Tatu, chefe e
  explosões, e `scenery.ts` pinta céu, serras, água, manguezal e solo.
- `src/gfx/depth.ts` dá o efeito 3D: chão e água em perspectiva, linha a linha, e objetos com lateral feita de fatias.
- `src/gfx/guns.ts` desenha as 13 armas e o martelo; na missão a arma é um sprite à parte, com recuo.
- `src/audio/music.ts` toca a trilha original (título, missão e chefe) por sequenciador.

## O que já está implementado

**Base do GDD**
- Resolução lógica 304×224 (arte em 608×448), HUD completo (pontos, MUN/GRN, cronômetro,
  "INSERIR FICHA", vidas, reféns, nível, créditos).
- 4 personagens selecionáveis (Cabo Brasa, Sargento Ônix, Tenente Jade, Recruta Pipa).
- Faca automática, granada com arco, abaixar desvia de tiros, mira para cima e para baixo.
- Armas M, E, F, R, S e L, com munição e volta à pistola.
- Soldados com máquina de estados (IDLE → ALERT com "!" → ATTACK ⇄ RELOAD → FLEE /
  SURRENDER), granadeiros, paraquedistas, Siri-Couraça e tocas de siri.
- Câmera que só avança, travas de arena com "AVANCE >", rotas A (passarela) e B (mangue).
- Tatu (minitanque) com torre de 360°, canhão, barra de vida e ejeção.
- Chefe **Draga Carniceira** em 3 fases (braços com onda de choque → caldeirão de lodo → cabine
  que persegue).
- Pontuação, tela de resultado, continue com contagem, fim de jogo e ranking local com iniciais.

**Diferenciais (seção 15)**
- 15.1 Armas híbridas: duas caixas diferentes em até 5 s se fundem (anel de 5 s no HUD).
  As 6 combinações estão implementadas.
- 15.2 Reféns com profissão: médico (colete), mecânico (chama ou conserta o Tatu), cozinheiro
  (banquete), engenheiro (abre atalho secreto), fotógrafo (revela itens escondidos), cão
  farejador (aliado por 30 s) e repórter (pontos ×2).
- 15.3 Pânico em cadeia: combo 10 faz inimigos se renderem, combo 20 dispara a debandada.
  Inimigo rendido pode ser revistado.
- 15.4 Cenário destrutível: torres que caem e esmagam; barris vermelho (explode), azul (congela)
  e verde (gás que atordoa).
- 15.5 Clima dinâmico com aviso: chuva (lança-chamas mais curto, chão escorregadio, relâmpagos)
  e vento (desvia granadas e projéteis em arco, biruta no HUD).
- 15.6 Major Cravo: provoca e foge num carrinho de mão. Acertá-lo 3 vezes arranca o capacete,
  e isso fica salvo para as próximas missões.
- 15.7 Chefe que deixa peças: braço destruído vira **Martelo** por 15 s; a cabine tem um rebite
  brilhante que leva dano 3×.
- 15.9 Caçador: quando o cronômetro chega a 0 entra um soldado de jetpack em vez de o jogador
  perder vida. Derrotá-lo dá +20.000 e recarrega o tempo.
- 15.11 Cartão-postal: foto automática do maior combo, mostrada no resultado (tecla P baixa o PNG).

## Ainda não implementado (próximos marcos)

- Missões 2 a 5, outros veículos (Bote-Lagarto, Mula, Gaivota, Bóia-Brava) e montarias.
- Co-op local e ações em dupla (15.8), escolta de VIP, subchefe Siri-Rei.
- Diretor de intensidade (15.12), opções de acessibilidade (15.13), tema "Brasil de Fantasia"
  completo, trilha musical (hoje só efeitos), controles na tela para celular.
- Mapas em Tiled: a fase ainda é montada em código (`src/data/level1.ts`).
- Fiz duas simplificações em relação ao texto do GDD: o lodo do caldeirão vira poça tóxica (e não
  plataforma), e o "chefe reage ao veículo" ficou para depois.

## Estrutura

```
src/
  main.ts            configuração do Phaser (zoom inteiro, física arcade, gamepad)
  config.ts          resolução, gravidade, pulo, velocidade
  gfx/art.ts         toda a pixel art gerada em canvas
  gfx/font.ts        fonte bitmap 5x7 com contorno
  audio/sfx.ts       efeitos sonoros sintetizados (Web Audio)
  data/weapons.ts    armas e híbridas
  data/level1.ts     layout e eventos da Missão 1
  entities/          jogador, inimigos, reféns, itens, Tatu, cão, chefe, projéteis
  scenes/            Boot, Title, CharSelect, Mission, HUD, Results, NameEntry, GameOver
```
