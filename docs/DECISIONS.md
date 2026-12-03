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

## D-005 · Logotipo é placeholder tipográfico
"Búfalo Growler" em Great Vibes, na cor da tampa, dentro da caixa do logo. Trocar pelo vetor oficial quando recebido.

## D-006 · Versões
Next 16.5, React 19.3, three 0.187, R3F 9.8, drei 10.7, Zustand 5.1, Zod 4.6, Tailwind 4.3, Vitest 5.1, Playwright 1.65.
TypeScript 5.9.3 (não 7.x): `eslint-config-next` 16.5 suporta até < 6.1. ESLint 9.39 (último da linha 9),
porque os plugins do Next ainda não declaram suporte ao ESLint 10.

## D-007 · Persistência local na POC
A configuração fica no `localStorage`, validada pelo schema ao reidratar. Supabase entra no sprint de aprovação
e ficha técnica, com modo demo sem credenciais.

## D-008 · Áreas de gravação propostas
Área útil de ±50 mm de arco × 8–126 mm de altura e zona protegida do logo com 3 mm de margem. São estimativas
técnicas até a Búfalo informar o limite real do equipamento.

## D-009 · Sem HDR externo
O estúdio é gerado com Lightformers para não depender de CDN e manter o carregamento previsível.
