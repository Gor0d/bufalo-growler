import Link from "next/link";
import { PRODUCT_LIST } from "@/features/product/catalog";

const routes = [
  { href: "/lab/garca-500", title: "Laboratório técnico", note: "Mesmo motor, com guias de área útil, zona protegida, acessórios e qualidade do 3D" },
  { href: null, title: "Passaporte digital NFC", note: "Próxima etapa" },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center px-6 py-16">
      <p className="text-sm font-semibold tracking-tight">Búfalo Experience</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight text-balance">Sua garrafa, gravada do seu jeito — antes de existir.</h1>
      <p className="mt-4 text-ink-muted">
        Protótipo Gorod Studio para a Búfalo Growler: escolha o modelo, grave nome e logo em 3D, complete com acessórios e receba os arquivos
        prontos para a produção.
      </p>
      <Link
        href="/personalizar/garca-500"
        className="mt-8 inline-flex w-max items-center rounded-full bg-ink px-7 py-3 text-sm font-medium text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        data-testid="cta-personalize"
      >
        Começar a personalizar
      </Link>

      <h2 className="mt-12 text-2xs font-semibold tracking-[0.14em] text-ink-muted uppercase">Modelos</h2>
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3" data-testid="home-models">
        {PRODUCT_LIST.map((p) => (
          <li key={p.id}>
            <Link
              href={`/personalizar/${p.id}`}
              className="block h-full rounded-lg border border-line px-4 py-3 transition-colors hover:border-ink/40 focus-visible:outline-2 focus-visible:outline-ink/40"
            >
              <span className="block font-medium">{p.name}</span>
              <span className="mt-0.5 block text-sm text-ink-muted">{p.tagline}</span>
            </Link>
          </li>
        ))}
      </ul>

      <ul className="mt-10 divide-y divide-line border-y border-line">
        {routes.map((r) => (
          <li key={r.title} className="py-4">
            {r.href ? (
              <Link href={r.href} className="font-medium underline decoration-line underline-offset-4 hover:decoration-ink">
                {r.title}
              </Link>
            ) : (
              <span className="text-ink-muted">{r.title}</span>
            )}
            <p className="mt-0.5 text-sm text-ink-muted">{r.note}</p>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-2xs text-ink-muted">
        Ambiente de demonstração. Nenhum pedido real é criado, nenhum pagamento é processado e nenhum serviço da loja é acessado. Modelos 3D
        com proporções estimadas a partir de medidas e fotos públicas, não são réplicas exatas.
      </p>
    </main>
  );
}
