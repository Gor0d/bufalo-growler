import Link from "next/link";

const routes = [
  { href: "/personalizar/garca-500", title: "Personalizar Garça 500 ml", note: "Jornada do cliente: cor, gravação 360°, revisão, aprovação e arquivos de produção" },
  { href: "/lab/garca-500", title: "Laboratório técnico", note: "Mesmo motor, com guias de área útil, zona protegida e inspeção" },
  { href: null, title: "Passaporte digital NFC", note: "Próxima etapa" },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-6 py-16">
      <p className="text-sm font-semibold tracking-tight">Búfalo Experience</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight text-balance">Sua garrafa, gravada do seu jeito — antes de existir.</h1>
      <p className="mt-4 text-ink-muted">
        Protótipo Gorod Studio para a Búfalo Growler: personalização em 3D com prévia fiel da gravação a laser e arquivos prontos para a
        produção.
      </p>
      <Link
        href="/personalizar/garca-500"
        className="mt-8 inline-flex w-max items-center rounded-full bg-ink px-7 py-3 text-sm font-medium text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        data-testid="cta-personalize"
      >
        Personalizar a Garça 500 ml
      </Link>
      <ul className="mt-14 divide-y divide-line border-y border-line">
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
        Ambiente de demonstração. Nenhum pedido real é criado, nenhum pagamento é processado e nenhum serviço da loja é acessado. Modelo 3D
        com proporções estimadas, não é réplica exata.
      </p>
    </main>
  );
}
