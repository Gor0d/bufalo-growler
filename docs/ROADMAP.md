# Roadmap

Legenda: ✅ feito e testado · 🟡 parcial · ⬜ não iniciado · 🎭 simulado por definição

## Sprint 01 — prova técnica: modelo 3D, materiais, UV e gravação em tempo real · ✅ aguardando aprovação

Rota: `/lab/garca-500`

| Item | Estado | Evidência |
|---|---|---|
| Modelo procedural da Garça (corpo, boca, vedação, tampa) com medidas oficiais 254 × 70 mm | ✅ | `garca-500.test.ts` |
| Malhas separadas (body, mouth, seal, lid, handle) | ✅ | `BottleModel.tsx` |
| UV métrico (mm) e normais analíticas | ✅ | `lathe.test.ts` |
| PBR: pintura fosca com grão, inox exposto, PP, silicone | ✅ | screenshots |
| Iluminação de estúdio local e sombra de contato | ✅ | screenshots |
| Gravação como alteração do material (aço exposto / escurecido, rebaixo por bump) | ✅ | screenshots, `materials.test.ts` |
| Texto em tempo real, acompanhando a curvatura | ✅ | E2E "texto atualiza…" |
| Posição padrão oficial (acima do logo, vertical, de baixo para cima) | ✅ | `engraving.test.ts` |
| Área útil e zona protegida do logo (validação + recorte no renderer) | ✅ | unit + E2E |
| Troca de cor sem reload | ✅ | E2E com amostragem de pixels |
| Rotação 360° por mouse, toque e teclado; zoom limitado; vistas predefinidas | ✅ | E2E |
| Enquadramento responsivo (desktop e mobile) | ✅ | screenshots 1440 px e Pixel 7 |
| Carregamento sob demanda do 3D; renderização sob demanda | ✅ | inicial 216 KB gzip |
| Fallback 2D sem WebGL (mesmo perfil e mesma máscara, projeção cilíndrica) | ✅ | E2E `?render=2d` |
| Configuração reproduzível após reload | ✅ | E2E |
| prefers-reduced-motion (vistas sem animação) | ✅ | código; sem E2E dedicado |
| Alça de silicone | ✅ | anel no gargalo + laço, a partir das fotos da loja (Ø 33 mm); virou acessório opcional |
| Logotipo original (script + búfalo) | 🟡 | vetorizado da imagem do cliente; falta o vetor oficial em alta resolução |
| Britannic Bold | 🟡 | fonte licenciada não embarcada; prévia aproximada |

Limitações conhecidas:
- Medidas do ombro, gargalo e tampa são estimadas (ver `PRODUCT-GARCA-500.md`).
- Testes visuais rodam com WebGL por software; falta conferir em GPU real (iOS Safari, Android Chrome).
- LCP ainda não medido com condições de teste definidas.
- `docs/DESIGN-SYSTEM.md` não existe; a UI usa tokens provisórios.

## Sprint 02 — editor de arte · ✅ (com pendências de validação)
Gravação em 360°, várias gravações (nome + logo), upload PNG/JPEG com validação (tipo pelos bytes, tamanho,
conteúdo, resolução), monocromia com contraste/limiar/inverter, redimensionar com proporção, rotação, arrastar na
garrafa, desfazer/refazer, original preservado.
Arquivos de produção (`src/features/production/`): faixa desenrolada em P&B a 300 dpi (JPEG com dpi no cabeçalho),
SVG vetorial em mm (contornos traçados da máscara, sem dependências), emenda deslocada automaticamente para um
trecho vazio, prévias 3D em 4 vistas, ficha técnica imprimível (A4), configuração JSON.
Pendente com a produção: importar SVG/JPEG no software do laser e conferir escala; px/mm mínimo; fonte Britannic Bold.

## Sprint 03 — jornada comercial `/personalizar/garca-500` · ✅ (checkout 🎭)
Cor → Gravação → Revisão (4 vistas + resumo + aceite) → Aprovação (arquivos + ficha + pedido simulado).
Editar depois de aprovar volta para rascunho e bloqueia a etapa de aprovação. Checkout é simulação: gera um
protocolo `SIM-…` local, sem pedido nem pagamento. Pronto para publicação na Vercel (ver README).

## Sprint 03b — mais modelos, acessórios e aparelhos fracos · ✅ (preços de referência 🎭)

| Item | Estado | Evidência |
|---|---|---|
| Térmicas Buba 355, Murrah 540, Harpuri 750, Jafarabadi 1L (procedurais, medidas oficiais) | ✅ | `catalog.test.ts`, screenshots |
| Rotas `/personalizar/[modelo]` e `/lab/[modelo]`, troca de modelo levando o nome | ✅ | E2E "térmica…", `store.test.ts` |
| Logotipo em selo gravado no inox das térmicas; nome à esquerda do logo (padrão da loja) | ✅ | screenshots, `catalog.test.ts` |
| Acessórios: alça de silicone (Garça), bases de silicone, tampas extras; um por tipo | ✅ | E2E, `store.test.ts` |
| Alça e bases na prévia 3D; tampas extras só na lista | 🟡 | tampas extras sem modelo 3D |
| Aviso quando a base de silicone cobre a gravação | ✅ | `catalog.test.ts`, E2E |
| Preços dos acessórios | 🎭 | referência da loja em 04/12/2026; nada vai para o carrinho real |
| Qualidade "leve" automática (GPU antiga, software, pouca memória/núcleos, economia de dados) | ✅ | `quality.test.ts` |
| Rebaixar a resolução quando o giro fica lento (> 45 ms/quadro) | ✅ | código; sem E2E dedicado |
| Modo quiosque: sem downloads, aviso de inatividade e limpeza da sessão do cliente | ✅ | E2E "quiosque…" |

| Texto em até 3 linhas (Enter), 40 caracteres | ✅ | `text-icons.test.ts`, E2E |
| 20 fontes OFL em 4 estilos, prévia com o texto do cliente | ✅ | E2E, screenshots |
| Galeria de 80 ícones em 8 categorias, gravados em uma cor | ✅ | `text-icons.test.ts`, E2E |
| Adesivos coloridos | ⬜ | dependem de impressão UV na Búfalo (D-019) |

Limitações: a qualidade "leve" foi testada em SwiftShader e numa GeForce G210; falta conferir no totem real da
loja e em celulares Android de entrada. Medidas das partes das térmicas são estimadas (`PRODUCT-TERMICAS.md`).

## Sprint 04 — experiência NFC `/connect/[publicId]` · ⬜
IDs públicos aleatórios, passaporte digital, conservação, garantia 🎭, mensagem de presente, contato em caso de
perda, eventos anônimos. Sem dados privados na URL. NTAG213 não é anticlonagem.

## Sprint 05 — persistência e qualidade · ⬜
Supabase com modo demo sem credenciais, LCP medido, auditoria WCAG 2.2 AA, testes em dispositivos reais.
