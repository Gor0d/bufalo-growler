# Arquitetura

## Módulos

```
src/features/
  product/      Catálogo (`catalog.ts`): Garça (`garca-500.ts`), térmicas (`termica.ts`, um gerador para os 4 modelos),
                acessórios (`accessories.ts`). Perfis de revolução (mm), variantes, áreas de gravação. Sem UI.
  engraving/    Motor de gravação, independente do viewer:
                schema (Zod), validação geométrica, mapeamento mm↔px, layout de texto,
                renderer de máscaras em canvas, store persistida (Zustand), carregamento de fontes.
  viewer/       Viewer 3D reutilizável (R3F) + prévia 2D. Consome a superfície de gravação; não conhece o editor.
  lab/          Página técnica (/lab/[modelo]).
  editor/       Lista e editor de gravações (texto, ícone, imagem), seletor de fontes, galeria de ícones.
  journey/      Jornada do cliente (/personalizar/[modelo]), etapa de acessórios, aprovação e arquivos.
  kiosk/        Modo quiosque: aviso de inatividade e limpeza da sessão do cliente.
```

Fluxo: `EngravingConfig` (store) → `useEngravingSurface` desenha 3 canvases (gravação, logo, guias) →
o viewer 3D os usa como texturas, e a prévia 2D os projeta sobre a silhueta. A ficha técnica e a exportação
(sprints seguintes) devem reutilizar o mesmo renderer, em resolução maior.

## Contrato: `EngravingConfig` (schemaVersion 2)

Definido em `src/features/engraving/schema.ts`. Nível da garrafa: `schemaVersion`, `productId`, `variantId`, `color`,
`engravingMaterial`, `approvalStatus`, `elements[]` (máx. 8 no schema; o produto limita a 4). Cada elemento:
`id`, `engravingType` (`text` | `image` | `icon`), `text` (até 3 linhas separadas por quebra de linha), `fontId`, `artworkId`, `iconId`, `artwork {threshold, contrast, invert}`,
`widthMm`, `heightMm`, `position {xMm, yMm}`, `rotation`. Configurações v1 (um elemento) são migradas automaticamente.

- x é periódico na volta (`wrapX`): posições são normalizadas e colisões testam as cópias deslocadas de ±1 volta.
- Imagens do cliente: só PNG/JPEG (detecção por bytes; SVG recusado), até 10 MB, 200–8000 px por lado, 40 MP.
  O original fica intacto no IndexedDB (`bufalo-artworks`); a máscara é derivada (cinza → contraste → limiar,
  recorte da tinta) e nunca substitui o arquivo. A config guarda só o `artworkId`.
- Desfazer/refazer: até 60 passos; edições do mesmo controle em até 700 ms viram um passo, e um arraste na
  garrafa vira um único passo (gesto).

- Coordenadas no plano desenvolvido: x = arco a partir do centro do logotipo, y = altura a partir da base.
- `widthMm × heightMm` é a caixa da arte antes da rotação; o texto é ajustado dentro dela preservando proporções.
- `rotation` em graus, horário positivo; −90 = lido de baixo para cima.
- Qualquer edição volta `approvalStatus` para `draft`.
- Dados do `localStorage` passam pelo schema antes de serem aceitos; inválidos são descartados.

## Mapeamento UV

`viewer/geometry/lathe.ts` gera a superfície de revolução com UV métrico (o `LatheGeometry` do three usa o
índice do ponto como v, o que distorce a arte quando os pontos não são equidistantes):

- u = fração da volta; u = 0,5 no centro frontal (+Z), costura na traseira.
- v = y / 140 mm. Acima de 140 mm a textura fica presa na borda, que é sempre vazia.
- A textura de gravação tem 2048 px na volta (≈ 9,4 px/mm). Distorção de escala pela conicidade do corpo < 2%.

## Gravação como material

`viewer/materials.ts` estende o `MeshPhysicalMaterial` (`onBeforeCompile`):

- A máscara é o `bumpMap` do corpo e também comanda a troca de cor, rugosidade e metalicidade:
  a arte "é" o aço exposto (ou escurecido), não um decal por cima.
- A altura do bump combina rebaixo da gravação, relevo do logotipo e grão da pintura eletrostática.
- Há um teste que falha se o chunk `bumpmap_pars_fragment` do three mudar num upgrade.

## Limites físicos

`engraving/validate.ts`: a caixa rotacionada precisa estar inteira na área útil e não pode tocar zonas
protegidas (SAT). Além disso, o renderer recorta o desenho à área útil menos as zonas protegidas,
então nada é desenhado fora da área autorizada mesmo com estado inválido.

## Trocar por GLB profissional

1. Exportar com malhas nomeadas `body`, `mouth`, `seal`, `lid` (e `handle`, opcional), em mm, base em y = 0.
2. O UV do `body` deve seguir a convenção acima (u = 0,5 no centro do logotipo; v = y/140 mm).
   Alternativa: manter o UV do artista e gerar um segundo canal métrico.
3. Mudar `geometry` em `garca-500.ts` para `{ kind: "glb", url, meshNames }` e criar um `GlbModel` que aplique
   `createEngravableBodyMaterial` à malha do corpo. Meta: GLB < 3 MB (Draco/Meshopt, texturas ≤ 2K).

## Performance

Dois perfis (`viewer/quality.ts`), escolhidos uma vez por aba antes de montar o canvas:

| | alta | leve |
|---|---|---|
| devicePixelRatio | até 2 | até 1,5 |
| Textura de gravação | 2048 px | 1024 px |
| Material da pintura | Physical (aveludado) | Standard |
| Segmentos das peças | 100% | 60% |
| Sombra / ambiente | 512 / 256 | 256 / 64 |

Vai para "leve" se houver qualquer sinal: renderização por software ou sem aceleração, GPU antiga conhecida,
≤ 3 GB de memória, ≤ 2 núcleos, textura máxima < 8192 ou economia de dados. Em "alta", se o giro ficar lento
(mediana > 45 ms por quadro), a resolução cai para 1× uma vez. Os arquivos de produção não dependem do perfil.

- Sem `preserveDrawingBuffer`: as vistas da revisão são lidas no mesmo quadro em que são desenhadas.
- Por edição, só a textura de gravação volta para a GPU; guias só quando visíveis; o logo é desenhado uma vez.
- Motor 3D (three, R3F, drei) só em chunk carregado sob demanda (`next/dynamic`); carregamento inicial da página: ~216 KB de JS gzip.
- `frameloop="demand"`: só renderiza quando algo muda.
- Ambiente de estúdio gerado localmente (Lightformers), sem HDR externo. Sombra de contato renderizada uma vez.
- Redesenho das máscaras coalescido por frame.

## Jornada e arquivos de produção

- `features/journey/` — `PersonalizeJourney` (etapas), `ProductionPanel` (arquivos, pedido simulado) e
  `ProductionSheet` (ficha técnica, só aparece na impressão). Reaproveita `features/editor/` (lista e editor de
  gravações), o mesmo store e o mesmo viewer do laboratório.
- `features/production/` — `renderProductionBand` (300 dpi, preto = gravar), `bandToJpeg`, `bandToSvg`,
  `trace.ts` (vetorização sem dependências, testada).
- `viewer/Snapshotter.tsx` — captura frente, direita, costas e esquerda posicionando a câmera diretamente e
  restaurando-a em seguida.
- `src/proxy.ts` — senha opcional da demonstração (Next 16 renomeou `middleware` para `proxy`).

