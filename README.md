# Búfalo Experience — protótipo Gorod Studio

Personalização 3D de garrafas da Búfalo Growler (Garça 500 ml e térmicas Buba, Murrah, Harpuri e Jafarabadi):
gravação a laser em 360° (nome + logo do cliente), acessórios, revisão, aprovação e arquivos prontos para a produção. **Ambiente de demonstração**: nenhum pedido real é criado,
nenhum pagamento é processado e nenhum serviço da loja é acessado.

| Rota | O que é |
|---|---|
| `/` | Entrada da demonstração |
| `/personalizar/[modelo]` | Jornada do cliente: Modelo e cor → Gravação → Acessórios → Revisão → Aprovação (arquivos + pedido simulado) |
| `/lab/[modelo]` | Laboratório técnico: o mesmo motor, com guias de área útil, zona protegida, acessórios e qualidade do 3D |

Modelos: `garca-500`, `buba-355`, `murrah-540`, `harpuri-750`, `jafarabadi-1l`.

### Opções no endereço

| Parâmetro | Efeito | Lembrado |
|---|---|---|
| `?qualidade=leve` / `alta` / `auto` | Força o 3D leve (totens, celulares antigos) ou completo; `auto` volta a detectar | na aba |
| `?modo=quiosque` / `normal` | Totem na loja: sem downloads e, após 90 s parado, aviso de 20 s e a sessão do cliente é apagada | na aba |
| `?render=2d` | Prévia 2D, sem WebGL | não |

**Configurar um totem:** abrir uma vez `https://<site>/?modo=quiosque&qualidade=leve` no navegador do totem
(em tela cheia ou modo quiosque do sistema). A escolha vale até fechar a aba.

## Rodar localmente

```bash
npm install
npm run dev          # http://localhost:3000
npm run check        # tipos + lint + testes unitários + build
npm run test:e2e     # Playwright (desktop e Pixel 7)
```

Node 20.9 ou mais novo.

## Publicar na Vercel

Não há variável obrigatória: sem backend, tudo roda no navegador (configuração no `localStorage`, imagens do
cliente no IndexedDB).

**Opção A — pelo GitHub (recomendado, cada push gera um link novo):**
1. Suba este repositório para um repositório **privado** no GitHub.
2. Em vercel.com → *Add New… → Project* → importe o repositório. Framework: Next.js (detectado). Não mude
   comandos de build.
3. Em *Settings → Environment Variables*, defina `DEMO_PASSWORD` (e, se quiser, `DEMO_USER`; padrão `bufalo`)
   para Production e Preview. Faça *Redeploy*.

**Opção B — pela linha de comando:**
```bash
npx vercel login
npx vercel                 # primeiro deploy (preview), cria o projeto
npx vercel env add DEMO_PASSWORD production
npx vercel --prod
```

### Acesso restrito

Com `DEMO_PASSWORD` definida, o site inteiro pede usuário e senha (HTTP Basic, `src/proxy.ts`). Sem a variável,
fica aberto. Em qualquer caso: `robots.txt` bloqueia tudo, há `X-Robots-Tag: noindex` e o site não pode ser
embutido em outro (`frame-ancestors 'none'`).

### Antes de enviar o link

- [ ] Abrir o link em um celular real (iOS e Android) e passar pela jornada inteira.
- [ ] Conferir que a senha é pedida em janela anônima.
- [ ] Combinar com a Búfalo: o protótipo usa a marca e as fotos de referência deles só para esta demonstração.

## Documentação

- `docs/PRODUCT-GARCA-500.md` — medidas oficiais × estimadas, áreas de gravação, perguntas em aberto
- `docs/PRODUCT-TERMICAS.md` — o mesmo para Buba, Murrah, Harpuri e Jafarabadi, e os acessórios
- `docs/ARCHITECTURE.md` — módulos, contrato `EngravingConfig`, mapeamento UV, arquivos de produção
- `docs/DECISIONS.md` — decisões e porquês
- `docs/ROADMAP.md` — o que está feito, parcial e pendente
