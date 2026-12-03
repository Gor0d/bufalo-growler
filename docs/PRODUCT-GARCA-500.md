# Garça 500 ml — dados de produto

Fonte pública consultada em 2026-12-03: `loja.bufalogrowler.com.br/garrafa-garca-500ml` (página e infográfico do produto). Apenas leitura.

## Dados oficiais (publicados)

| Item | Valor |
|---|---|
| Capacidade | 500 ml |
| Altura total | 25,4 cm |
| Diâmetro | 7 cm |
| Material | Aço inox 304, pintura eletrostática |
| Construção | Parede dupla a vácuo, banho interno de cobre |
| Tampa | Enroscável, PP, vedação de silicone removível |
| Logotipo | Na traseira; em alto relevo nas cores Tiffany, Creme, Chocolate e Nuvem |
| Fonte padrão da gravação | Britannic Bold |
| Posição padrão do nome | Acima do logotipo, centralizado, na vertical, lido de baixo para cima |
| Arte enviada pelo cliente | JPEG ou vetor PLT, preto sobre branco |
| Observação da loja | Em garrafas rosa, laranja ou vermelhas a gravação pode ficar mais escura ou queimada |

Não publicados: medidas do ombro, gargalo e tampa; tamanho da área gravável; lista de fontes além da Britannic Bold; códigos de cor.

## Dados estimados (usados no modelo procedural)

Método: silhueta medida em pixels nas fotos de catálogo (fundo branco), escalada pelo diâmetro oficial de 70 mm.
A altura resultante (256 mm) confere com a oficial (254 mm) dentro de 1%, o que valida a escala.

| Parte | Estimativa | Incerteza |
|---|---|---|
| Corpo | Raio de 34,4 mm na base a 35,0 mm aos 130 mm (leve conicidade vista nas fotos; pode ser efeito de perspectiva) | ±0,5 mm |
| Ombro | De 130 mm a 209 mm, perfil "garrafa de leite" (13 pontos medidos, curva Catmull-Rom) | ±1,5 mm |
| Gargalo | Ø 38,2 mm, de 209 a 215 mm | ±1 mm |
| Vedação | Anel escuro Ø ~39,5 mm, de 215,6 a 218,5 mm | ±0,5 mm |
| Tampa | Ø 46 mm, de 218,5 a 254 mm, topo com raio de 10 mm | ±1 mm |
| Pé | Aresta com raio de 5 mm, fundo levemente côncavo | não verificado |

Perfil completo em `src/features/product/garca-500.ts`.

## Áreas de gravação (PROPOSTA — validar com a produção)

Coordenadas no plano desenvolvido da superfície: x = arco a partir do centro do logotipo (mm), y = altura a partir da base (mm).

| Área | x | y | Motivo |
|---|---|---|---|
| Área útil | volta inteira: −109,3 a +109,3 (≈ 218,7 mm = 2π × 34,8) | 8 a 126 | Parte cilíndrica (o ombro começa a ~130 mm). x é periódico: uma arte pode cruzar a costura de trás (x = ±109,3). Faixa útil ≈ 218,7 × 118 mm |
| Zona protegida do logotipo | −26 a +26 | 23 a 49 | Caixa do logo (46 × 20 mm) + 3 mm de margem |

Até 4 gravações por garrafa (nome(s) + logo do cliente), validadas contra a área útil, a zona protegida e sobreposição
entre si (aviso). O logo enviado entra por padrão nas costas (180°), com até 45 mm de largura.

> Pendente com a produção: o rotativo grava a volta inteira numa passada? Se não, qual arco máximo por posicionamento?

Posição padrão do nome: caixa de 66 × 14 mm, rotação −90°, centro em (0, 87) — de 54 a 120 mm de altura, 5 mm acima da zona protegida.

## Variantes (cores amostradas das fotos)

As cores são medianas de pixels das fotos de catálogo. Não são referência Pantone/RAL.

| id | Corpo | Tampa / logo | Acabamento padrão da gravação | Logo em relevo |
|---|---|---|---|---|
| magenta | #5e2039 | #9ec3ef | escurecido | não |
| ceu | #aec8e6 | #6a1f46 | aço exposto | não |
| nuvem | #ebbfd2 | #2b1813 | escurecido | sim |
| creme | #ebdfb6 | #2a1813 | aço exposto | sim |
| tiffany | #00a09e | #dab5cf | aço exposto | sim |
| chocolate | #533733 | #f2cfe8 | aço exposto | sim |

## Perguntas em aberto para a Búfalo Growler

1. Existe CAD ou GLB autorizado da Garça? Se sim, substitui o modelo procedural (ver `docs/ARCHITECTURE.md`).
2. Qual é a área gravável real (largura de arco e altura) e o equipamento usado (fibra, CO₂, rotativo)?
3. Quais fontes são aprovadas além da Britannic Bold? Existe licença de webfont?
4. Vetor oficial do logotipo (hoje usamos uma vetorização da imagem enviada) e a posição exata dele em mm.
5. Códigos de cor oficiais das pinturas.
6. O acabamento escurecido vale para quais cores exatamente?
7. Formato da alça de silicone (acessório ASGAR) para modelar corretamente.
