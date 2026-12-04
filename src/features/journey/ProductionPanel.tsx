"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import type { ArtworkMasks } from "@/features/artwork/useArtworkMasks";
import type { EngravingConfig } from "@/features/engraving/schema";
import { endCustomerSession } from "@/features/kiosk/kiosk";
import { formatBrl, resolveAccessories } from "@/features/product/accessories";
import { getVariant } from "@/features/product/catalog";
import type { ProductDefinition } from "@/features/product/types";
import { bandToJpeg, bandToSvg, downloadBlob, renderProductionBand, type ProductionBand } from "@/features/production/productionFiles";
import { useViewerStore } from "@/features/viewer/viewerStore";
import { FrontMarked, ProductionSheet } from "./ProductionSheet";

function simulatedProtocol(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return `SIM-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

export function ProductionPanel({
  product,
  config,
  artworks,
  approvedAt,
  kiosk = false,
  onEdit,
}: {
  product: ProductDefinition;
  config: EngravingConfig;
  artworks: ArtworkMasks;
  approvedAt: string | null;
  /** No totem: sem downloads; depois do pedido, encerra o atendimento. */
  kiosk?: boolean;
  onEdit: () => void;
}) {
  const router = useRouter();
  const approved = config.approvalStatus === "approved";
  const snapshots = useViewerStore((s) => s.snapshots);
  const [band, setBand] = useState<{ band: ProductionBand; png: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"jpeg" | "svg" | null>(null);
  const [protocol, setProtocol] = useState<string | null>(null);
  const variant = getVariant(product, config.variantId);
  const hasEngraving = config.elements.length > 0;
  const baseName = `${product.id}-${variant.id}`;
  const accessories = resolveAccessories(config.accessories, product.id);
  const accessoriesTotal = accessories.reduce((sum, a) => sum + a.def.priceBrl, 0);

  useEffect(() => {
    if (!approved || !hasEngraving) return;
    let alive = true;
    renderProductionBand(product, config, artworks.byElement)
      .then((b) => alive && setBand({ band: b, png: b.canvas.toDataURL("image/png") }))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : "Falha ao gerar os arquivos."));
    return () => {
      alive = false;
    };
  }, [approved, hasEngraving, product, config, artworks.byElement]);

  if (!approved) {
    return (
      <div>
        <h1 className="text-xl font-semibold tracking-tight">A arte mudou</h1>
        <p className="mt-2 text-sm text-ink-muted">Houve alteração depois da aprovação. Revise e aprove de novo para liberar os arquivos.</p>
        <button type="button" onClick={onEdit} className="mt-5 rounded-full bg-ink px-6 py-2.5 text-sm font-medium text-paper">
          Voltar à gravação
        </button>
      </div>
    );
  }

  const download = async (kind: "jpeg" | "svg") => {
    if (!band) return;
    setBusy(kind);
    try {
      if (kind === "jpeg") downloadBlob(`${baseName}-gravacao-300dpi.jpg`, await bandToJpeg(band.band));
      else {
        // Deixa a interface mostrar o estado antes da vetorização (síncrona).
        await new Promise((r) => setTimeout(r, 30));
        const svg = bandToSvg(band.band, {
          title: `Gravação ${product.name} · ${variant.name}`,
          notes: [
            `Faixa desenrolada ${band.band.widthMm.toFixed(1)} x ${band.band.heightMm.toFixed(1)} mm`,
            `Frente da garrafa (centro do logotipo Búfalo) a ${band.band.frontFromLeftMm.toFixed(1)} mm da borda esquerda; bordas esquerda e direita se encontram na volta`,
            `Borda inferior a ${band.band.yMinMm} mm e superior a ${band.band.yMaxMm} mm da base`,
            "Gerado no protótipo Búfalo Experience. Validar no equipamento antes de produzir.",
          ],
        });
        downloadBlob(`${baseName}-gravacao.svg`, new Blob([svg], { type: "image/svg+xml" }));
      }
    } finally {
      setBusy(null);
    }
  };

  const downloadConfig = () => {
    const payload = { ...config, exportedAt: new Date().toISOString(), note: "Configuração de protótipo; não é um pedido." };
    downloadBlob(`${baseName}-configuracao.json`, new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
  };

  const fileBtn =
    "flex w-full items-center justify-between gap-3 rounded-md border border-line px-4 py-3 text-left text-sm transition-colors hover:border-ink/40 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-ink/40";

  return (
    <div data-testid="approval-step">
      <p className="text-2xs font-semibold tracking-[0.14em] text-ok uppercase">Arte aprovada{approvedAt ? ` · ${approvedAt}` : ""}</p>
      <h1 className="mt-1 text-xl font-semibold tracking-tight">Pronto para produzir</h1>
      <p className="mt-1 text-sm text-ink-muted">Arquivos gerados a partir da arte aprovada, em tamanho real.</p>

      {hasEngraving ? (
        <>
          <figure className="mt-5 rounded-md border border-line bg-white p-2">
            {band ? (
              <FrontMarked band={band.band}>
                {/* eslint-disable-next-line @next/next/no-img-element -- dataURL gerado no navegador */}
                <img src={band.png} alt="Arquivo de gravação: a volta da garrafa desenrolada, preto é gravado" className="w-full" data-testid="band-preview" />
              </FrontMarked>
            ) : (
              <div className="aspect-[218/118] animate-pulse bg-paper-deep/60 motion-reduce:animate-none" />
            )}
            <figcaption className="mt-1.5 text-2xs text-ink-muted">
              Volta inteira desenrolada{band ? ` · ${band.band.widthMm.toFixed(1)} × ${band.band.heightMm.toFixed(1)} mm` : ""} · ▲ = frente da garrafa
            </figcaption>
          </figure>
          {error && <p className="mt-2 text-sm text-error">{error}</p>}
          {band && band.band.fallbackFontIds.length > 0 && (
            <p className="mt-2 text-2xs text-warn">
              Os arquivos usam a fonte de aproximação; a produção recompõe o texto com a Britannic Bold licenciada.
            </p>
          )}
        </>
      ) : (
        <p className="mt-5 text-sm">Garrafa lisa: não há arquivo de gravação.</p>
      )}

      {accessories.length > 0 && (
        <div className="mt-5 rounded-md border border-line px-4 py-3 text-sm" data-testid="approval-accessories">
          <p className="text-2xs font-semibold tracking-[0.14em] text-ink-muted uppercase">Acessórios</p>
          <ul className="mt-1.5 space-y-1">
            {accessories.map((a) => (
              <li key={a.def.id} className="flex justify-between gap-3">
                <span>
                  {a.def.name}
                  {a.color ? ` · ${a.color.name}` : ""}
                </span>
                <span className="tabular-nums text-ink-muted">{formatBrl(a.def.priceBrl)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 flex justify-between border-t border-line pt-1.5 font-medium">
            <span>Subtotal de acessórios</span>
            <span className="tabular-nums">{formatBrl(accessoriesTotal)}</span>
          </p>
        </div>
      )}

      <div className={`mt-5 space-y-2 ${kiosk ? "hidden" : ""}`} data-testid="production-files">
        {hasEngraving && (
          <>
            <button type="button" className={fileBtn} disabled={!band || busy !== null} onClick={() => void download("jpeg")} data-testid="download-jpeg">
              <span>
                Arquivo de gravação
                <span className="block text-2xs text-ink-muted">JPEG preto e branco · 300 dpi</span>
              </span>
              <span aria-hidden>{busy === "jpeg" ? "…" : "↓"}</span>
            </button>
            <button type="button" className={fileBtn} disabled={!band || busy !== null} onClick={() => void download("svg")} data-testid="download-svg">
              <span>
                Arquivo vetorial
                <span className="block text-2xs text-ink-muted">SVG em milímetros · validar no software do laser</span>
              </span>
              <span aria-hidden>{busy === "svg" ? "…" : "↓"}</span>
            </button>
          </>
        )}
        <button type="button" className={fileBtn} onClick={() => window.print()} data-testid="print-sheet">
          <span>
            Ficha técnica
            <span className="block text-2xs text-ink-muted">Imprimir ou salvar em PDF</span>
          </span>
          <span aria-hidden>⎙</span>
        </button>
        <button type="button" className={fileBtn} onClick={downloadConfig} data-testid="download-json">
          <span>
            Configuração
            <span className="block text-2xs text-ink-muted">JSON para integração</span>
          </span>
          <span aria-hidden>↓</span>
        </button>
      </div>

      <div className="mt-6 border-t border-line pt-5">
        {protocol ? (
          <div role="status" className="rounded-md bg-ink/[0.04] p-4" data-testid="order-simulated">
            <p className="text-sm font-medium">Pedido simulado {protocol}</p>
            <p className="mt-1 text-2xs text-ink-muted">
              Simulação: nenhum pedido foi criado na loja e nenhum pagamento foi processado. Na versão final, este passo leva ao carrinho da
              Búfalo Growler com a arte aprovada anexada.
            </p>
            {kiosk && (
              <button
                type="button"
                onClick={() => void endCustomerSession().then(() => router.push("/"))}
                data-testid="kiosk-new-session"
                className="mt-4 w-full rounded-full bg-ink px-6 py-3 text-sm font-medium text-paper"
              >
                Novo atendimento
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setProtocol(simulatedProtocol())}
            data-testid="simulate-order"
            className="w-full rounded-full bg-ink px-6 py-3 text-sm font-medium text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            Enviar pedido (simulação)
          </button>
        )}
        {!(kiosk && protocol) && (
          <button type="button" onClick={onEdit} className="mt-3 w-full text-center text-sm text-ink-muted underline-offset-4 hover:text-ink hover:underline">
            Editar a arte
          </button>
        )}
      </div>

      {createPortal(
        <ProductionSheet
          product={product}
          config={config}
          artworks={artworks}
          accessories={accessories}
          snapshots={snapshots?.images ?? []}
          data={{
            bandPng: band?.png ?? null,
            bandWidthMm: band?.band.widthMm ?? 0,
            bandHeightMm: band?.band.heightMm ?? 0,
            frontFromLeftMm: band?.band.frontFromLeftMm ?? 0,
            fallbackFontIds: band?.band.fallbackFontIds ?? [],
            protocol,
            approvedAt,
          }}
        />,
        document.body,
      )}
    </div>
  );
}
