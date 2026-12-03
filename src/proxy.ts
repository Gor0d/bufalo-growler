import { NextResponse, type NextRequest } from "next/server";

/**
 * Acesso restrito à demonstração (opcional): ativo só quando DEMO_PASSWORD está definida no ambiente
 * (ex.: variáveis da Vercel). Usuário em DEMO_USER (padrão "bufalo"). Sem a variável, o site fica aberto.
 */
function safeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

export function proxy(request: NextRequest) {
  const password = process.env.DEMO_PASSWORD;
  if (!password) return NextResponse.next();
  const user = process.env.DEMO_USER || "bufalo";
  const header = request.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    try {
      const decoded = atob(header.slice(6));
      const sep = decoded.indexOf(":");
      if (sep >= 0 && safeEqual(decoded.slice(0, sep), user) && safeEqual(decoded.slice(sep + 1), password)) return NextResponse.next();
    } catch {
      // cabeçalho malformado: cai no 401
    }
  }
  return new NextResponse("Acesso restrito à demonstração Búfalo Experience.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Bufalo Experience", charset="UTF-8"', "Content-Type": "text/plain; charset=utf-8" },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
