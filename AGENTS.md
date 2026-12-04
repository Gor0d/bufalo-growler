# AGENTS.md — Búfalo Experience (POC Gorod Studio)

Regras para qualquer agente (humano ou IA) que trabalhe neste repositório.

## Fontes de verdade

1. `docs/PRODUCT-GARCA-500.md` e `docs/PRODUCT-TERMICAS.md` — medidas, fontes, áreas de gravação, cores, acessórios. Dados oficiais e estimados estão marcados separadamente.
2. `docs/ARCHITECTURE.md` — módulos, contrato da configuração, mapeamento UV, como trocar o modelo por GLB.
3. `docs/DECISIONS.md` — decisões e motivos. Registre ali toda decisão nova.
4. `docs/ROADMAP.md` — estado real de cada sprint. Atualize ao final de cada etapa.
5. `docs/DESIGN-SYSTEM.md` — **ainda não existe**. Até existir, os tokens provisórios estão em `src/app/globals.css` (bloco `@theme`). Não invente um design system paralelo.

## Restrições

- Não alterar o site real da Búfalo Growler, não criar pedidos reais, não integrar com a loja sem autorização.
- Não declarar o modelo 3D como réplica exata. Ele é procedural e estimado.
- Não declarar uma funcionalidade concluída se ela estiver simulada. O roadmap diz o que é real e o que é demo.
- Não embarcar fontes licenciadas (Britannic Bold) sem licença de webfont.
- Não apresentar NTAG213 como tecnologia anticlonagem.
- Não executar SVG enviado por usuário.

## Comandos

```bash
npm run dev          # desenvolvimento
npm run check        # typecheck + lint + unit + build
npm run test         # Vitest
npm run test:e2e     # Playwright (sobe `next start` na porta 3100; exige build)
```

E2E roda WebGL por software (SwiftShader), que o app detecta como qualidade "leve". Para forçar a prévia 2D: `?render=2d`; a qualidade: `?qualidade=alta|leve|auto`.

## Convenções

- TypeScript strict com `noUncheckedIndexedAccess`.
- Medidas sempre em milímetros no domínio; a cena 3D usa `SCENE_SCALE = 0.01`.
- Mutação de objetos three fica em funções utilitárias fora dos componentes (regras do React Compiler).
- Código do motor 3D (three/R3F/drei) só pode ser importado por módulos carregados via `next/dynamic`; módulos compartilhados com a UI não importam `three` (ver `engraving/finishes.ts`).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
