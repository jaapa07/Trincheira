# TRINCHEIRA ZERO — Game Design Document

> Run-and-gun 2D de arcade, em pixel art, com rolagem lateral. Usa o gênero clássico
> de fliperama como referência (tiro lateral, reféns, veículos, caminhos que se dividem,
> chefes enormes), mas **todo o conteúdo é original**: nome, personagens, fases, inimigos,
> armas, arte e música. Não reaproveitar sprites, sons, nomes ou layouts de fase
> de nenhum jogo existente.

---

## 1. Visão geral

| Item | Definição |
|---|---|
| Gênero | Run-and-gun 2D com rolagem lateral (arcade) |
| Jogadores | 1 ou 2 no mesmo teclado ou controle (co-op local) |
| Plataforma alvo | Navegador (HTML5), desktop. Mobile é opcional, com controles na tela |
| Resolução lógica | **304 × 224 px**, escalada em múltiplos inteiros (nearest-neighbor) |
| Duração de uma partida | 35 a 50 min, com 5 missões |
| Tom | Ação exagerada, humor visual, explosões grandes, soldados caricatos |
| Modelo de arcade | Créditos ("INSERIR FICHA"), vidas, pontuação e ranking local |

### 1.1 Pilares
1. **Tela sempre cheia**: muitos inimigos pequenos, projéteis, destroços e partículas.
2. **Animação expressiva**: cada inimigo tem reações de susto, fuga, morte cômica e rendição.
3. **Escolha de rota**: cada missão se divide pelo menos uma vez, com caminhos de dificuldade e recompensa diferentes.
4. **Recompensa constante**: reféns, itens de pontos e armas aparecem a cada poucos segundos.
5. **Morte rápida, volta rápida**: o jogador morre com um tiro e renasce na hora, piscando e invulnerável.
6. **O mundo reage**: cenário destrutível, clima que muda as regras e inimigos que lembram do jogador (seção 15).

---

## 2. Referência visual (HUD)

Layout baseado na captura de referência do gênero. Todos os elementos são desenhados do zero.

```
┌──────────────────────────────────────────────────────────────┐
│ 12400   MUN 257  GRN 10      [ 56 ]           INSERIR FICHA  │  ← linha 1
│ ▓▓▓▓▓▓ (barra de arma)                                       │
│ 1P=2                                                         │  ← vidas
│                                                              │
│                    ÁREA DE JOGO                              │
│                                                              │
│                                                              │
│ ★★ (reféns salvos)    NÍVEL-8           CRÉDITOS 00          │  ← rodapé
└──────────────────────────────────────────────────────────────┘
```

| Elemento | Posição | Comportamento |
|---|---|---|
| Pontuação P1 | Topo esquerdo | Conta subindo rápido (tween) |
| MUN / GRN | Ao lado da pontuação | `∞` com a pistola; número com arma especial ou granadas |
| Cronômetro | Centro do topo, fonte grande | Começa em 60 e cai 1 a cada ~4 s. Em 0 chega o **Caçador** (ver 15.9), em vez de o jogador perder uma vida |
| P2 | Topo direito | "INSERIR FICHA" piscando até o P2 entrar |
| Vidas | Abaixo da pontuação | `1P=n` |
| Reféns | Rodapé esquerdo | Um ícone por refém salvo e ainda não contabilizado |
| Dificuldade | Rodapé centro | `NÍVEL-1..8` (configuração de arcade) |
| Créditos | Rodapé direito | `CRÉDITOS nn` |

**Fonte**: bitmap 8×8 própria, só com maiúsculas, números e símbolos.

---

## 3. Personagens jogáveis

São quatro, com diferenças pequenas e puramente cosméticas ou de voz. A jogabilidade é idêntica.

| Nome | Visual | Bordão de vitória |
|---|---|---|
| **Cabo Brasa** | Bandana vermelha, colete verde, cabelo arrepiado | "Tá liberado!" |
| **Sargento Ônix** | Óculos escuros, boné ao contrário, barba | "Próximo!" |
| **Tenente Jade** | Rabo de cavalo, jaqueta curta | "Muito fácil." |
| **Recruta Pipa** | Capacete grande demais, sardas | "Eu consegui?!" |

### 3.1 Ações
| Ação | Entrada padrão (P1) | Notas |
|---|---|---|
| Mover | ← → | Velocidade 1,5 px/frame |
| Mirar para cima | ↑ | Tiro vertical; em diagonal durante a transição |
| Abaixar | ↓ | Hitbox menor e tiro rente ao chão |
| Mirar para baixo no ar | ↓ no ar | Tiro vertical para baixo |
| Pular | Z | Pulo de altura fixa e leve controle no ar |
| Atirar | X | Corpo a corpo (faca) automático quando há inimigo encostado |
| Granada | C | Arco parabólico, quica 1 vez, raio de 24 px |
| Começar / ficha | Enter / 5 | |

P2 usa WASD + J/K/L. Gamepad pelo mapeamento padrão da Gamepad API.

---

## 4. Armas

Cada arma especial cai como uma caixa com uma letra. O jogador volta à pistola quando a munição acaba. **Ícones e letras são próprios do projeto.**

| Caixa | Arma | Munição | Comportamento |
|---|---|---|---|
| — | Pistola | ∞ | 1 projétil, cadência média |
| **M** | Metralhadora | 200 | Rajada rápida; segurar o botão faz varredura vertical de ±10° |
| **E** | Espalhador | 30 | 5 projéteis em leque |
| **F** | Lança-chamas | 30 | Jato curto que atravessa inimigos |
| **R** | Foguete | 30 | Teleguiado fraco: curva até o inimigo mais próximo |
| **S** | Estilhaço | 30 | Tiro que, ao acertar, solta 3 fragmentos para cima |
| **L** | Laser | 200 | Feixe contínuo que atravessa tudo |
| **2×** | Arma dupla | — | Pegar a mesma arma de novo soma munição; pegar outra arma troca |

Granadas: começam em 10. A caixa **G+** dá mais 10. Com veículo, o botão de granada vira o canhão do veículo.

---

## 5. Veículos

O jogador entra encostando e apertando ↓ + pular. Para sair, ↓ + pular de novo. Cada veículo tem barra de HP (3 a 6 acertos). Ao sair, o jogador fica invulnerável por 1 s. **Ejeção**: com HP baixo, o veículo pisca. Se o jogador pular fora antes de explodir, ele sobrevive. A carcaça explode e causa dano em área.

| Veículo | Missão | Movimento | Arma principal | Arma secundária |
|---|---|---|---|---|
| **Tatu** (minitanque) | 1, 4 | Chão, pulo baixo | Metralhadora 360° | Canhão |
| **Bote-Lagarto** (anfíbio) | 2 | Água e chão | Metralhadora frontal | Torpedo |
| **Mula** (andador bípede) | 3 | Chão, pulo alto | Lança-chamas | Chute giratório |
| **Gaivota** (avião pequeno) | 5 | Voo livre | Vulcan frontal | Míssil para baixo |
| **Bóia-Brava** (minissubmarino) | 2B | Submerso, 8 direções | Torpedo | Mina |

---

## 6. Reféns e itens

### 6.1 Reféns (prisioneiros amarrados)
- Ficam amarrados em postes, dentro de caixas ou presos a inimigos.
- Ao ser libertado (por tiro ou toque), o refém agradece, **solta um item** e sai correndo.
- Cada refém contabilizado no fim da missão vale **+10.000** pontos.
- Se o jogador morre, perde os ícones de reféns que ainda não foram contabilizados.

### 6.2 Itens de pontos (comida e objetos)
| Item | Pontos |
|---|---|
| Moeda | 100 |
| Fruta (maçã, banana, melancia) | 500 |
| Peixe ou frango | 1.000 |
| Medalha | 5.000 |
| Coroa | 10.000 |
| Saco de mantimentos | Engorda o personagem (ver 6.3) |

### 6.3 Estado "Rechonchudo"
Comer 3 itens de comida grande em sequência engorda o personagem. Ele fica mais lento e com hitbox maior, mas os tiros e granadas ficam 2× mais fortes. Volta ao normal ao pegar o item **Salada** ou ao morrer.

### 6.4 Estado "Congelado" (só na missão 3)
O ataque de sopro gelado do inimigo **Boneco de Neve** congela o jogador. Ele desliza em bloco de gelo e só atira para frente. O efeito dura 6 s ou até ele bater numa parede.

---

## 7. Inimigos

### 7.1 Exército inimigo ("Legião Ferrugem")
| Inimigo | HP | Comportamento |
|---|---|---|
| Soldado Raso | 1 | Atira, corre, se assusta com granadas, às vezes se rende |
| Soldado Escudo | 3 (escudo) | Avança protegido; vulnerável por trás ou por cima |
| Lançador | 1 | Atira bazuca em arco |
| Paraquedista | 1 | Desce do céu; acertar o paraquedas faz cair rápido |
| Motoqueiro | 2 | Atravessa a tela em alta velocidade e larga granadas |
| Tanque Leve | 12 | Canhão + metralhadora; solta soldados |
| Helicóptero | 15 | Rasante, bombas, sai e volta |
| Torre de Morteiro | 8 | Fixa, dispara em arco |

### 7.2 Fauna mutante (exclusivos por missão)
| Inimigo | Missão | Comportamento |
|---|---|---|
| **Siri-Couraça** | 1 | Caranguejo grande que anda de lado e cospe bolhas ácidas. Toca gera vários deles |
| **Marimbondo-Pá** | 1 | Voa em zigue-zague e agarra o jogador (soltar apertando botões rápido) |
| **Peixe-Serra** | 2 | Salta da água em arco |
| **Água-viva elétrica** | 2B | Flutua; contato dá dano |
| **Boneco de Neve** | 3 | Sopra gelo (congela o jogador) |
| **Toupeira-Broca** | 3 | Sai do chão por baixo do jogador (há aviso de poeira) |
| **Múmia de Areia** | 4 | Lenta; o sopro transforma o jogador em **múmia** (pulo baixo, só tiro lento) até pegar o item Antídoto |
| **Drone Coletor** | 5 | Voa em formação e mergulha |

### 7.3 Estados de IA (máquina de estados comum)
`IDLE → ALERT → ATTACK ⇄ RELOAD → (FLEE | SURRENDER) → DEAD`

- **ALERT**: ponto de exclamação sobre a cabeça e 300 ms de atraso antes de atacar (justiça com o jogador).
- **FLEE**: quando um aliado próximo morre por explosão, com 25% de chance.
- **SURRENDER**: o inimigo larga a arma, levanta as mãos e não causa dano. Matar o inimigo rendido dá a mesma pontuação.

---

## 8. Missões (design original)

Cada missão tem: introdução, 2 ou 3 seções, **um ponto de divisão de rota**, subchefe opcional, chefe e tela de resultado.

### Missão 1 — "Mangue de Sal"
- **Cenário**: litoral pantanoso, cabanas de pescador sobre palafitas, barcos naufragados.
- **Início**: praia → toca de Siri-Couraça (dá para destruir com granadas ou tiro contínuo).
- **Divisão**:
  - **Rota A (palafitas)**: sobe por passarelas de madeira, com marimbondos e mais reféns. Fácil.
  - **Rota B (dentro do casco naufragado)**: corredor estreito, com subchefe **Siri-Rei** (caranguejo gigante de garras blindadas). Mais pontos.
- **Veículo**: Tatu, no fim da rota A.
- **Chefe**: **Draga Carniceira**, uma barcaça-escavadeira com dois braços-pá e um caldeirão de lodo.
  - Fase 1: pás batem no chão (pular a onda de choque).
  - Fase 2: o caldeirão despeja lodo, que vira plataformas temporárias.
  - Fase 3: a cabine se solta e persegue o jogador sobre trilhos.

### Missão 2 — "Porto Silencioso"
- **Cenário**: cais à noite, guindastes, contêineres, chuva.
- **Divisão**:
  - **Rota A (superfície)**: Bote-Lagarto entre navios, com tiroteio contra lanchas.
  - **Rota B (submersa)**: Bóia-Brava num labirinto de cascos, com águas-vivas e minas.
- **Chefe**: **Matriarca Kraken-Mecânica**, um polvo de sucata preso a um navio-tanque. Os tentáculos são pontos fracos independentes, e o olho central só fica exposto depois de destruir 4 tentáculos.

### Missão 3 — "Cume Cinzento"
- **Cenário**: montanha nevada, teleférico, base de radar.
- **Mecânica especial**: plataformas de gelo escorregadias; avalanches como evento cronometrado.
- **Divisão**:
  - **Rota A (teleférico)**: combate em cabines suspensas que balançam.
  - **Rota B (cavernas de gelo)**: Toupeira-Broca, cristais que refletem projéteis.
- **Veículo**: Mula.
- **Chefe**: **Mamute Blindado**, um tanque quadrúpede com presas-perfuratrizes e uma torre de radar nas costas que convoca ataques aéreos.

### Missão 4 — "Ruínas do Sol Seco"
- **Cenário**: deserto com templo soterrado e tempestade de areia.
- **Mecânica especial**: zonas de areia movediça (ficar parado faz afundar).
- **Divisão**:
  - **Rota A (exterior)**: trem de carga em movimento (fase sobre vagões).
  - **Rota B (interior do templo)**: armadilhas, múmias, câmara do tesouro (muitos pontos).
- **Chefe**: **Escaravelho Colosso**, um besouro mecânico do tamanho de um prédio que rola uma esfera de rocha e lança larvas-drone.

### Missão Final — "Arca Celeste"
- **Parte 1**: Gaivota (shoot 'em up horizontal) até uma nave-mãe inimiga.
- **Parte 2**: a pé, dentro da nave, com gravidade alternada em alguns trechos.
- **Parte 3 — chefe em 3 formas**: **General Ferrugem**
  1. Trono-tanque com canhões laterais.
  2. Exoesqueleto voador que persegue o jogador por um corredor com rolagem automática.
  3. Núcleo exposto com padrões de bullet-hell leves. Os reféns resgatados ao longo do jogo voltam como aliados controlados pela IA e dão cobertura.
- **Fuga**: sequência cronometrada para sair da nave antes da explosão.

### 8.1 Após zerar
- Créditos com montagem dos personagens.
- Libera o **modo Desafio**: missões avulsas com placar próprio.
- Libera o **minigame "Ilha Banquete"**: arena de 60 s com comida caindo do céu e inimigos. O objetivo é comer o máximo possível sem ser atingido. A pontuação vai para um ranking separado.

---

## 9. Sistema de pontuação

| Evento | Pontos |
|---|---|
| Soldado | 100 |
| Soldado com faca | 200 |
| Veículo inimigo | 1.000 a 5.000 |
| Subchefe | 20.000 |
| Chefe | 50.000 a 100.000 |
| Refém (contabilizado no fim) | 10.000 cada |
| Bônus de tempo | cronômetro restante × 100 |
| Sem morrer na missão | 30.000 |

Ranking local com os 10 melhores (iniciais de 3 letras), salvo em `localStorage`.

---

## 10. Arte e áudio

### 10.1 Pixel art
- Paleta por missão com até 32 cores, mais uma paleta global para personagens e HUD.
- Personagem: quadro de 32×40 px. Animação separada em **pernas** e **tronco** (permite mirar e correr ao mesmo tempo).
- Animações mínimas do personagem: parado (piscar), correr (8 quadros), pular, abaixar, atirar (por direção), faca, granada, morte (2 variações), vitória.
- Inimigo comum: parado, andar, atirar, susto, fuga, rendição, 3 mortes (tiro, explosão, fogo).
- Explosões: 3 tamanhos, de 8 a 12 quadros cada, com destroços em partículas.
- Parallax com 3 a 5 camadas por cenário.

### 10.2 Fontes de assets (apenas licenças livres)
- **Kenney.nl**: placeholders, UI e partículas (CC0).
- **OpenGameArt.org**: verificar a licença de cada asset (CC0, CC-BY ou GPL) e registrar a atribuição em `CREDITS.md`.
- **Arte final**: produção própria (Aseprite).
- **Proibido**: rips de sprites, músicas ou efeitos sonoros de jogos comerciais.

### 10.3 Áudio
- Trilha: rock e funk com metais, uma faixa por missão + chefe + resultado.
- SFX: tiros por arma, explosões em camadas, gritos cômicos de inimigos, voz do locutor ("MISSÃO 1 — INICIAR!", "ARMA NOVA!", "MISSÃO CONCLUÍDA!").
- Formato: `.ogg` + `.m4a` de fallback, mixados via Web Audio API.

---

## 11. Arquitetura técnica

### 11.1 Stack sugerida
| Camada | Escolha |
|---|---|
| Engine | **Phaser 3** (Arcade Physics) + TypeScript + Vite |
| Mapas | **Tiled** (`.tmj`), com camadas `ground`, `platforms`, `oneway`, `water`, `hazards`, `spawns`, `triggers` |
| Sprites | Aseprite → spritesheet + JSON (atlas) |
| Testes | Vitest para lógica pura (pontuação, IA, spawn) |
| Deploy | GitHub Pages |

Alternativa: **Godot 4** (GDScript), com a mesma estrutura de dados.

### 11.2 Estrutura de pastas
```
trincheira-zero/
├─ public/assets/{sprites,tilesets,maps,audio,fonts}/
├─ src/
│  ├─ main.ts
│  ├─ config.ts              # resolução, física, teclas
│  ├─ scenes/
│  │  ├─ Boot.ts  Preload.ts  Title.ts  CharSelect.ts
│  │  ├─ Mission.ts          # cena genérica que carrega missionX.json
│  │  ├─ HUD.ts              # cena paralela sobreposta
│  │  ├─ Results.ts  GameOver.ts  Ranking.ts  BonusIsland.ts
│  ├─ entities/
│  │  ├─ Player.ts  Weapon.ts  Projectile.ts  Grenade.ts
│  │  ├─ Enemy.ts  enemies/*.ts
│  │  ├─ Vehicle.ts  vehicles/*.ts
│  │  ├─ Hostage.ts  Pickup.ts
│  │  └─ bosses/*.ts
│  ├─ systems/
│  │  ├─ Camera.ts           # rolagem só para frente + travas de arena
│  │  ├─ SpawnDirector.ts    # lê triggers do Tiled
│  │  ├─ Score.ts  Timer.ts  Credits.ts  Input.ts  Audio.ts  Particles.ts
│  └─ data/
│     ├─ weapons.json  enemies.json  vehicles.json  pickups.json
│     └─ missions/mission1.json …
└─ GDD.md
```

### 11.3 Regras de câmera
- A câmera **só avança** (não volta), como no fliperama.
- `trigger: lock` trava a câmera até um grupo de inimigos ser derrotado; uma seta "AVANCE →" aparece depois.
- Seções verticais (subidas e descidas) usam `trigger: scrollAxis=y`.

### 11.4 Formato de dados (exemplos)
```jsonc
// data/weapons.json
{
  "MG": { "crate": "M", "ammo": 200, "fireRate": 60, "dmg": 1, "spread": 10, "projectile": "bulletSmall" },
  "SP": { "crate": "E", "ammo": 30,  "fireRate": 300, "dmg": 1, "pellets": 5, "arc": 30 }
}
```
```jsonc
// data/missions/mission1.json
{
  "id": 1,
  "name": "Mangue de Sal",
  "map": "maps/m1.tmj",
  "music": "audio/m1.ogg",
  "timer": 60,
  "branches": [
    { "at": "split_1", "routes": { "A": "m1_stilts", "B": "m1_wreck" } }
  ],
  "boss": "DredgeButcher"
}
```
```jsonc
// objeto de spawn no Tiled (propriedades customizadas)
{ "type": "spawn", "enemy": "Grunt", "count": 4, "interval": 400, "side": "right", "trigger": "camX>1200" }
{ "type": "hostage", "drop": "crate_M", "bound": "pole" }
```

### 11.5 Física e colisão
- Gravidade: 0,25 px/frame². Pulo: −4,2 px/frame. Velocidade máxima de queda: 5.
- Plataformas `oneway` (atravessar por baixo, descer com ↓ + pular).
- Hitbox do jogador menor que o sprite (12×28 em pé, 12×16 abaixado).
- Projéteis do jogador usam pool de 128 objetos; inimigos usam pool de 256.

### 11.6 Desempenho
- 60 FPS fixos (passo lógico de 1/60 s).
- Máximo de ~80 entidades ativas; inimigos fora da tela + 64 px ficam inativos.
- Partículas com `ParticleEmitter` próprio e orçamento de 400.

---

## 12. Fluxo de telas

```
Boot → Preload → Título ("INSERIR FICHA")
   → Seleção de personagem (15 s)
   → Missão N (intro: "MISSÃO N — INICIAR!")
       ↳ morte: sem vidas → Continue? (10…0) → GameOver
   → Resultado (reféns, bônus)
   → … → Final → Créditos → Ranking
```

Configurações de arcade (menu oculto, tecla F2): dificuldade 1 a 8, vidas por crédito (1 a 5), modo Free Play.

---

## 13. Roadmap de desenvolvimento

| Marco | Entregas | Critério de pronto |
|---|---|---|
| **M0 — Protótipo** | Player com placeholders, pistola, pulo, granada, câmera, 1 tipo de soldado | Dá para jogar 1 minuto sem bugs |
| **M1 — Vertical slice** | Missão 1 completa (rotas A e B), HUD, reféns, 3 armas, Tatu, chefe | Jogável do começo ao fim com pontuação |
| **M2 — Conteúdo** | Missões 2 a 4, todos os veículos e armas, transformações | Todas as rotas jogáveis |
| **M3 — Final** | Missão final, créditos, Ilha Banquete, ranking | Jogo zerável |
| **M4 — Polimento** | Arte final, áudio, co-op, gamepad, balanceamento, mobile opcional | 60 FPS estáveis; sem softlocks |

---

## 14. Checklist de originalidade (obrigatório antes de publicar)
- [ ] Nenhum nome, personagem, chefe ou fase igual a jogos existentes.
- [ ] Todos os sprites, músicas e SFX são autorais ou têm licença livre registrada em `CREDITS.md`.
- [ ] Logotipo e título próprios.
- [ ] Layouts de fase desenhados do zero (não copiados de detonados ou mapas).

---

## 15. Diferenciais (v2): o que torna Trincheira Zero único

Esta seção acrescenta mecânicas que fogem do padrão do gênero. Elas têm prioridade sobre as regras anteriores quando houver conflito.

### 15.1 Armas híbridas
Pegar **duas caixas diferentes em até 5 s** funde as armas numa versão híbrida, com 50% da munição somada.

| Combinação | Arma híbrida | Efeito |
|---|---|---|
| M + F | **Brasa Contínua** | Metralhadora com balas incendiárias que deixam chamas no chão por 2 s |
| R + S | **Foguete Cacho** | Foguete que se abre em 6 minifoguetes ao chegar perto do alvo |
| E + L | **Leque Prisma** | 5 feixes finos que ricocheteiam 1 vez nas paredes |
| F + E | **Sopro de Dragão** | Cone largo de fogo de curto alcance |
| M + L | **Agulha** | Rajada perfurante que atravessa até 3 inimigos |
| R + F | **Napalm** | Foguete que cobre uma área de fogo ao explodir |

No HUD aparece um anel de 5 s em volta do ícone da arma: se a segunda caixa vier antes de o anel fechar, as armas se fundem.

### 15.2 Reféns com profissão
Cada refém tem um ofício visível no uniforme. O item que ele solta depende do ofício, e alguns **seguem o jogador** por um tempo.

| Ofício | Ícone | Efeito |
|---|---|---|
| Médico | Cruz | Dá **Colete** (aguenta 1 acerto sem perder vida) |
| Mecânico | Chave inglesa | Conserta o veículo atual em +3 HP ou chama um Tatu |
| Cozinheiro | Chapéu | Solta um banquete (5 itens de pontos) |
| Engenheiro | Capacete | Abre um **atalho secreto** marcado com uma seta amarela |
| Fotógrafo | Câmera | Revela itens e reféns escondidos na tela por 10 s |
| Cão farejador | Coleira | Acompanha o jogador por 30 s, morde inimigos e acha caixas enterradas |
| Repórter | Microfone | Narra as próximas 3 mortes; cada uma vale pontos dobrados |

**Escolta opcional**: em cada missão, um refém VIP (general, cientista) precisa ser levado vivo até o helicóptero de extração. Ele anda sozinho, se esconde quando há tiro e pode ser atingido. Se chegar vivo, vale **+50.000** e libera uma arma híbrida no início da missão seguinte.

### 15.3 Pânico em cadeia
Matar inimigos em sequência rápida enche o **medidor de Pânico** (embaixo da pontuação).
- Cada morte em até 1,5 s da anterior soma 1 ponto de combo.
- Combo 10: inimigos comuns na tela têm 50% de chance de **se render na hora**.
- Combo 20: **Debandada**. Todos os soldados comuns fogem, largando armas e itens.
- Render-se dá pontos: um inimigo rendido pode ser **revistado** (toque) e solta um item.

### 15.4 Cenário destrutível com consequências
- Torres de vigia, caixas-d'água, guindastes e pontes têm HP. Derrubados, **esmagam inimigos** que estiverem embaixo.
- Coberturas (sacos de areia, muros) se desgastam em 3 estágios visíveis. O inimigo atrás delas fica exposto.
- Destruir uma ponte ou um dique **muda a rota**: por exemplo, inundar a parte de baixo da Missão 2 força a rota submersa e abre uma terceira rota.
- Barris: vermelho explode, azul congela, verde solta gás que faz os inimigos tossirem (atordoados por 2 s).

### 15.5 Clima dinâmico que muda as regras
O clima muda dentro da missão, com aviso de 3 s.

| Clima | Efeito na jogabilidade |
|---|---|
| Chuva forte | Lança-chamas com alcance −50%; o chão fica escorregadio; os relâmpagos iluminam inimigos escondidos |
| Vento | Granadas e projéteis em arco desviam na direção do vento (indicada por uma biruta no HUD) |
| Noite | Só a área da lanterna do jogador e os clarões dos tiros ficam visíveis; os olhos dos inimigos brilham |
| Tempestade de areia | Visão reduzida; os inimigos atiram às cegas; a areia movediça avança |
| Nevasca | Inimigos e jogador mais lentos; os projéteis deixam rastro visível |

### 15.6 Rival recorrente: Major Cravo
Um comandante inimigo com nome e personalidade aparece em **todas as missões**.
- Em cada missão ele foge de um jeito cômico diferente (jetpack com defeito, carrinho de mão, disfarce de refém).
- Se o jogador o acertar antes de ele fugir, ele **perde um item do uniforme**, e isso muda a luta final: sem o capacete, ele fica vulnerável na cabeça; sem o rádio, não chama reforços.
- Na missão final ele **troca de lado** se o jogador tiver salvo todos os VIPs, e luta como aliado contra o General Ferrugem.

### 15.7 Chefes que reagem e deixam peças
- Se o jogador chega **de veículo**, o chefe usa um padrão antiveículo diferente (ímã, armadilha de óleo).
- Peças destruídas do chefe **viram armas temporárias**. A pá da Draga Carniceira, por exemplo, vira um martelo pesado por 15 s.
- Cada chefe tem um **ponto fraco secreto** (dano 3×) indicado por um detalhe visual sutil, como uma solda malfeita ou um parafuso solto.

### 15.8 Co-op com ações em dupla
- **Arremesso**: um jogador pode erguer o outro e lançá-lo para cima, alcançando áreas secretas.
- **Socorro**: em co-op, um jogador atingido fica **caído por 5 s** em vez de morrer. O parceiro encosta para levantá-lo. Se não for socorrido, perde a vida normalmente.
- **Veículo de dois lugares**: Tatu e Gaivota aceitam piloto e atirador. O atirador mira 360° de forma independente.
- **Toca aqui**: os dois apertam a granada ao mesmo tempo, um encostado no outro, e lançam uma granada dupla com raio 2×. Custa 1 granada de cada.

### 15.9 Cronômetro menos punitivo: o Caçador
Quando o cronômetro chega a 0, o jogador não perde uma vida. Em vez disso, entra o **Caçador**, um soldado de elite com mochila-foguete que persegue o jogador até a próxima trava de câmera. Derrotá-lo dá **+20.000** e recarrega o cronômetro. Assim quem é lento sente pressão, mas não sofre punição seca.

### 15.10 Montarias de fauna
Além dos veículos, há animais que podem ser montados (encostar e apertar ↓ + pular):

| Montaria | Missão | Habilidade |
|---|---|---|
| **Capivara-Blindada** | 1 | Nada e cruza o mangue; investida que derruba inimigos |
| **Bode-Canhoneiro** | 4 | Pulo duplo nas ruínas; cabeçada que quebra paredes |
| **Pinguim-Trenó** | 3 | Desliza no gelo em alta velocidade e atira para frente |

### 15.11 Coletáveis e progressão leve
- **3 Medalhas de Desafio por missão**, por exemplo: "zerar sem faca", "salvar todos os reféns" e "não usar veículo".
- As medalhas liberam **skins** (uniforme de gala, pijama, traje de mergulho), **galeria de arte conceitual** e **comentários dos devs**.
- **Cartão-postal**: ao fim de cada missão o jogo gera uma "foto" automática do momento de maior combo, com moldura e data. Fica guardada num álbum e pode ser baixada como PNG.

### 15.12 Diretor de intensidade
Um sistema invisível ajusta o ritmo pela performance recente:
- Jogador morrendo muito: menos inimigos simultâneos e mais caixas de arma (sem mudar o HP dos chefes).
- Jogador dominando: mais inimigos, ondas extras e caixas mais raras, mas pontuação ×1,5.
- Desativado no modo Desafio e nas dificuldades 7 e 8, para manter o placar justo.

### 15.13 Acessibilidade
- Mira assistida (trava suave no inimigo mais próximo).
- Opção de segurar para atirar continuamente.
- Paletas para daltonismo (projéteis inimigos sempre num contorno de cor única configurável).
- Redução de flashes e de tremor de tela.
- Remapeamento completo de teclas e controle.
- Modo História: vidas infinitas, sem placar.

### 15.14 Tema opcional: "Brasil de Fantasia"
Uma alternativa de identidade que diferencia o jogo dos concorrentes:

| Missão | Releitura |
|---|---|
| 1 | Mangue com palafitas e caranguejeiros, inspirado no litoral nordestino |
| 2 | Porto chuvoso com estivadores e guindastes enferrujados |
| 3 | Serra nublada com araucárias e geada, inspirada no sul |
| 4 | Sertão com cânions, cactos e um trem de carga |
| Final | Nave cravada no meio da floresta amazônica |

- **Trilha**: rock com elementos de maracatu, baião, guitarrada e frevo, um ritmo por missão.
- **Humor**: inimigos gritando falas curtas em português, placas e grafites com piadas nos cenários.
- **Comida bônus regional**: tapioca, pão de queijo, açaí, coxinha (com os mesmos valores da tabela 6.2).

### 15.15 Impacto no roadmap
| Marco | Diferenciais incluídos |
|---|---|
| M1 | Pânico em cadeia, reféns com profissão, cenário destrutível básico, Caçador |
| M2 | Armas híbridas, clima dinâmico, Major Cravo, montarias, chefes que deixam peças |
| M3 | Escolta de VIP, co-op com ações em dupla, finais diferentes (Cravo aliado) |
| M4 | Diretor de intensidade, acessibilidade, cartões-postais, skins e tema Brasil |
