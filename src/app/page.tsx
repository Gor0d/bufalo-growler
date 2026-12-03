import Link from "next/link";

const routes = [
  { href: "/lab/garca-500", title: "Garça 500 ml — viewer e gravação", status: "Sprint 01 · em validação" },
  { href: null, title: "Personalizar Garça 500 ml", status: "Sprint 03 · não iniciado" },
  { href: null, title: "Passaporte digital NFC", status: "Sprint 04 · não iniciado" },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-6 py-16">
      <p className="text-sm font-semibold tracking-tight">Búfalo Experience</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-balance">Prova de conceito Gorod Studio para Búfalo Growler</h1>
      <p className="mt-3 text-ink-muted">Ambiente de demonstração. Nenhum pedido real é criado e nenhum serviço da loja é acessado.</p>
      <ul className="mt-10 divide-y divide-line border-y border-line">
        {routes.map((r) => (
          <li key={r.title} className="flex items-baseline justify-between gap-6 py-4">
            {r.href ? (
              <Link href={r.href} className="font-medium underline decoration-line underline-offset-4 hover:decoration-ink">
                {r.title}
              </Link>
            ) : (
              <span className="text-ink-muted">{r.title}</span>
            )}
            <span className="shrink-0 text-xs text-ink-muted">{r.status}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
