# Trincheira Zero — proposta visual 2.5D

## Conteúdo
- atlas_conceito.png: prancha conceitual gerada por IA, não é um atlas de produção.
- panorama.png: recorte de cenário para referência visual.
- demais PNG: recortes de referência da prancha; fundo escuro e elementos próximos, sem transparência garantida.
- recortes.json: coordenadas dos recortes na prancha original.
- projeto-original.zip: projeto recebido, sem alterações.

## Estado da integração
O projeto original é Phaser/TypeScript/Vite, não Godot. A arte atual é gerada por código em src/gfx. Este kit é uma proposta visual e não substitui os sprites do jogo automaticamente. Os recortes não são spritesheets animadas validadas. Não há modelos 3D ou animações prontas neste pacote.

## Instruções para o Claude
1. Preserve a lógica, controles, colisões e estados existentes.
2. Use a prancha como referência de direção de arte; crie ou separe sprites individuais com fundo transparente, pivôs consistentes e margens.
3. Integre no carregamento de src/scenes/Boot.ts e em src/gfx/art.ts, substituindo texturas de forma incremental. Verifique as chaves existentes antes de alterar.
4. Separe cenário em céu, montanhas, vegetação, construções e primeiro plano com parallax.
5. Preserve o espaço lógico 304x224 e ajuste escala de renderização independentemente; o projeto usa densidade 2x atualmente.
6. Produza animações por estado e efeitos visuais separados, com metadados de quadros e pontos de origem. Valide alinhamento em movimento.
7. Teste no navegador e em telas de toque. Não considere a prancha inteira um sprite sheet pronto.
