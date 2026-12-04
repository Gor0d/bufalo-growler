# Decisões

## D-001 · Modelo procedural, não réplica (2026-12-03)
Não há CAD/GLB autorizado. O perfil foi medido nas fotos públicas e escalado pelo diâmetro oficial. A altura
resultante confere com a oficial dentro de 1%. A interface informa que o modelo é estimado.

## D-002 · Gerador de revolução próprio em vez de `LatheGeometry`
O `LatheGeometry` usa o índice do ponto como v, o que deforma a arte. O gerador próprio usa v = altura em mm
e normais analíticas (sem vinco na costura).

## D-003 · Gravação como alteração do material
A máscara comanda cor, rugosidade, metalicidade e bump do mesmo material do corpo. Não há malha nem decal sobreposto.

## D-004 · Britannic Bold não é embarcada
Fonte padrão da Búfalo, licenciada pela Monotype. A prévia usa a fonte local se estiver instalada; senão usa
Archivo Black (OFL) e a interface avisa. Para produção: obter licença de webfont ou usar só na estação de produção.
As demais fontes (Montserrat, Bebas Neue, Great Vibes) são OFL, servidas localmente via Fontsource. A lista é provisória.

## D-005 · Logotipo vetorizado da referência do cliente (atualizado em 2026-12-03)
O placeholder tipográfico foi substituído pelo logotipo real (script "Búfalo Growler" + búfalo), vetorizado
a partir da imagem enviada pelo cliente (189 × 131 px): máscara da tinta, ampliação 8× com suavização e traçado
de contornos (OpenCV), resultando em `src/features/product/assets/bufalo-logo.ts`. É uma reconstrução: os
contornos têm leves ondulações herdadas da baixa resolução. Trocar pelo vetor oficial (SVG/PDF) quando recebido;
basta substituir `width`, `height` e `path`.

## D-006 · Versões
Next 16.5, React 19.3, three 0.187, R3F 9.8, drei 10.7, Zustand 5.1, Zod 4.6, Tailwind 4.3, Vitest 5.1, Playwright 1.65.
TypeScript 5.9.3 (não 7.x): `eslint-config-next` 16.5 suporta até < 6.1. ESLint 9.39 (último da linha 9),
porque os plugins do Next ainda não declaram suporte ao ESLint 10.

## D-007 · Persistência local na POC
A configuração fica no `localStorage`, validada pelo schema ao reidratar. Supabase entra no sprint de aprovação
e ficha técnica, com modo demo sem credenciais.

## D-008 · Áreas de gravação propostas (atualizado em 2026-12-03)
Área útil na volta inteira (≈ 218,7 mm de arco) × 8–126 mm de altura e zona protegida do logo com 3 mm de margem.
Antes era ±50 mm só na frente; o cliente pediu nome e logo em qualquer lugar. São estimativas técnicas até a Búfalo
informar o limite real do rotativo.

## D-009 · Sem HDR externo
O estúdio é gerado com Lightformers para não depender de CDN e manter o carregamento previsível.

## D-010 · Várias gravações por garrafa (schema v2)
A config passou de um elemento para `elements[]`, para permitir nome + logo do cliente juntos (até 4). Sobreposição
entre gravações é aviso, não bloqueio (pode ser intencional); área útil e zona protegida continuam bloqueando.

## D-011 · Imagem do cliente: original preservado, só PNG/JPEG
O arquivo enviado é guardado sem alteração no IndexedDB do navegador (POC sem backend); a gravação usa uma máscara
derivada. SVG é recusado no envio (nunca executamos SVG de terceiros); vetorização fica para a exportação.

## D-012 · Arquivos de produção gerados no navegador (2026-12-03)
Sem backend na POC: a faixa de gravação é redesenhada em 300 dpi a partir da mesma configuração do 3D, o JPEG
recebe a densidade no cabeçalho JFIF e o SVG é vetorizado por um traçador próprio (bordas de pixel + Douglas-Peucker
0,6 px ≈ 0,05 mm). O SVG é escrito do zero; nenhum SVG de usuário é lido. Formato PLT não é prometido.

## D-013 · Emenda do arquivo onde não há arte
A volta precisa ser aberta em algum ponto. Padrão: emenda atrás e frente no centro. Se uma arte cruza a parte de trás,
a emenda vai para o meio do maior trecho vazio e a ficha marca a posição da frente (▲), em vez de entregar uma
arte cortada ao meio.

## D-014 · Demonstração publicada com acesso opcional por senha
O protótipo usa a marca do cliente antes do contrato. Na Vercel, `DEMO_PASSWORD` liga HTTP Basic em todo o site
(`src/proxy.ts`); além disso noindex, robots bloqueando tudo e CSP restrita à própria origem.

## D-015 · Dois perfis de qualidade decididos antes do canvas (2026-12-04)
Totens de loja e celulares antigos travam com a cena completa. O perfil é decidido por sinais baratos do aparelho
(nome da GPU, memória, núcleos, limite de textura, economia de dados) antes de criar o canvas, porque trocar
material e texturas depois custa mais do que acertar de início. Só a resolução cai durante o uso, uma vez. O endereço
pode forçar o perfil (`?qualidade=`), para configurar um totem sem depender da detecção.

## D-016 · Um gerador para a linha térmica
Buba, Murrah, Harpuri e Jafarabadi têm a mesma construção (anéis de inox, corpo pintado, tampa com alça), então
são um gerador paramétrico com medidas oficiais de altura e diâmetro e partes estimadas das fotos. Altura e raio são
escalados separadamente porque a perspectiva das fotos não fecha as duas medidas.

## D-017 · Acessórios na configuração, um por tipo
`accessories` entrou no `EngravingConfig` com padrão vazio (configurações antigas continuam válidas). Um por tipo,
como na vida real (uma tampa, uma base). Mudar acessório depois de aprovar volta para rascunho. Preços são referência
copiada da loja e mostrados como tal; nada é enviado ao carrinho. A base que cobre a gravação gera aviso, não erro.

## D-018 · Modo quiosque apaga a sessão em vez de só voltar ao início
No totem, o próximo cliente não pode ver o nome nem a imagem do anterior. Após inatividade, o app apaga store,
`localStorage` e IndexedDB e volta ao início. Downloads ficam escondidos porque o arquivo iria para o totem.

## D-019 · Ícones gravados em vez de adesivos coloridos (2026-12-04)
Referência do cliente: personalizador da Owala no Empório da Garrafa (fontes, ícones, adesivos). A Búfalo grava a
laser, que só remove a pintura: tudo sai em uma cor. Por isso a galeria tem ícones monocromáticos preenchidos
(Phosphor, MIT, 80 escolhidos em 8 categorias), gerados para `engraving/icons.ts` por `scripts/gen-icons.py`; o
navegador só recebe caminhos vetoriais nossos, nunca arquivos SVG. Adesivos coloridos dependem de a Búfalo ter
impressão UV, ainda a confirmar.

## D-020 · Mais fontes, só abertas, e texto em até 3 linhas
20 fontes em 4 estilos (Modernas, Cursivas, Manuscritas, Clássicas). Todas OFL via Fontsource, exceto a Britannic
(licenciada, não embarcada; ver D-004). Só o subconjunto latino é importado e o arquivo da fonte baixa quando ela
aparece na tela, o que importa nos celulares fracos. Cada fonte tem uma altura mínima estimada para traços finos.
Texto: até 40 caracteres e 3 linhas, todas do mesmo tamanho. Uma linha nova aumenta a caixa na mesma proporção e,
se ela invadir o logo, a afasta para o lado em que já estava.

