import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
// Fontes de gravação (OFL), servidas localmente; carregadas só quando usadas.
import "@fontsource/archivo-black/400.css";
import "@fontsource/bebas-neue/400.css";
import "@fontsource/great-vibes/400.css";
import "@fontsource/montserrat/700.css";
// Fontes de gravação extras: só o subconjunto latino (cobre o português); o arquivo baixa quando a fonte aparece.
import "@fontsource/oswald/latin-600.css";
import "@fontsource/anton/latin-400.css";
import "@fontsource/righteous/latin-400.css";
import "@fontsource/fredoka/latin-600.css";
import "@fontsource/pacifico/latin-400.css";
import "@fontsource/dancing-script/latin-700.css";
import "@fontsource/satisfy/latin-400.css";
import "@fontsource/sacramento/latin-400.css";
import "@fontsource/lobster/latin-400.css";
import "@fontsource/caveat/latin-700.css";
import "@fontsource/permanent-marker/latin-400.css";
import "@fontsource/amatic-sc/latin-700.css";
import "@fontsource/playfair-display/latin-700.css";
import "@fontsource/cinzel/latin-700.css";
import "@fontsource/abril-fatface/latin-400.css";
import "@fontsource/courier-prime/latin-700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Búfalo Experience — POC", template: "%s · Búfalo Experience" },
  description: "Prova de conceito Gorod Studio: personalização 3D e passaporte digital para garrafas Búfalo Growler.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#f2f0eb",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
