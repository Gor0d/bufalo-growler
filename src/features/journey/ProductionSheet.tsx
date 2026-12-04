"use client";

import type { ReactNode } from "react";
import type { ArtworkMasks } from "@/features/artwork/useArtworkMasks";
import { formatBrl, type SelectedAccessory } from "@/features/product/accessories";
import { getFont } from "@/features/engraving/fonts";
import type { EngravingConfig } from "@/features/engraving/schema";
import type { ProductDefinition } from "@/features/product/types";
import type { ViewSnapshot } from "@/features/viewer/viewerStore";
import { summarizeConfig, summarizeElement } from "./describe";

export interface SheetData {
  bandPng: string | null;
  bandWidthMm: number;
  bandHeightMm: number;
  frontFromLeftMm: number;
  fallbackFontIds: string[];
  protocol: string | null;
  approvedAt: string | null;
}

/** Imagem da faixa com a marca da frente da garrafa (fora do arquivo de gravação). */
export function FrontMarked({ band, children }: { band: { widthMm: number; frontFromLeftMm: number }; children: ReactNode }) {
  const left = `${(band.frontFromLeftMm / band.widthMm) * 100}%`;
  return (
    <div className="relative pb-3">
      {children}
      <span aria-hidden className="absolute bottom-0 -translate-x-1/2 text-[9px] leading-none text-error" style={{ left }}>
        ▲
      </span>
    </div>
  );
}

/**
 * Ficha técnica para a produção. Na tela fica oculta; aparece só na impressão (ou "Salvar como PDF").
 */
export function ProductionSheet({
  product,
  config,
  artworks,
  accessories,
  snapshots,
  data,
}: {
  product: ProductDefinition;
  config: EngravingConfig;
  artworks: ArtworkMasks;
  accessories: SelectedAccessory[];
  snapshots: ViewSnapshot[];
  data: SheetData;
}) {
  const { variant, finish, n1 } = summarizeConfig(config, product);
  const rows = config.elements.map((el, i) =>
    summarizeElement(el, i, product, el.artworkId ? artworks.records.get(el.artworkId)?.name : undefined),
  );
  const area = product.engraving.area;
  return (
    <article className="hidden bg-white px-[12mm] py-[9mm] text-[10pt] text-black print:block" data-testid="production-sheet">
      <header className="flex items-baseline justify-between border-b border-black pb-2">
        <div>
          <p className="text-[8pt] tracking-[0.14em] uppercase">Búfalo Experience · protótipo Gorod Studio</p>
          <h1 className="text-[16pt] font-semibold">Ficha técnica de gravação</h1>
        </div>
        <div className="text-right text-[8pt]">
          <p>{data.protocol ? `Protocolo de simulação ${data.protocol}` : "Sem protocolo"}</p>
          <p>{data.approvedAt ? `Arte aprovada em ${data.approvedAt}` : `Status: ${config.approvalStatus}`}</p>
        </div>
      </header>

      <section className="mt-3 grid grid-cols-4 gap-x-6 gap-y-1 text-[9pt]">
        <p>
          <b>Produto</b>
          <br />
          {product.name} · {product.capacityMl} ml
        </p>
        <p>
          <b>Cor</b>
          <br />
          {variant.name} ({variant.bodyColor})
        </p>
        <p>
          <b>Acabamento da gravação</b>
          <br />
          {finish}
        </p>
        <p>
          <b>Gravações</b>
          <br />
          {rows.length === 0 ? "nenhuma (garrafa lisa)" : rows.length}
        </p>
      </section>
      {accessories.length > 0 && (
        <p className="mt-2 text-[9pt]">
          <b>Acessórios:</b>{" "}
          {accessories.map((a) => `${a.def.name}${a.color ? ` (${a.color.name})` : ""} ${formatBrl(a.def.priceBrl)}`).join(" · ")}
        </p>
      )}

      {snapshots.length > 0 && (
        <section className="mt-4 grid grid-cols-4 gap-3">
          {snapshots.map((s) => (
            <figure key={s.id} className="text-center">
              {/* eslint-disable-next-line @next/next/no-img-element -- dataURL gerado no navegador */}
              <img src={s.dataUrl} alt={`Prévia ${s.label}`} className="mx-auto h-[46mm] w-auto" />
              <figcaption className="text-[8pt]">{s.label}</figcaption>
            </figure>
          ))}
        </section>
      )}

      {rows.length > 0 && (
        <section className="mt-4">
          <h2 className="mb-1 text-[10pt] font-semibold">Gravações</h2>
          <table className="w-full border-collapse text-[8.5pt]">
            <thead>
              <tr className="border-b border-black text-left">
                <th className="py-1 pr-2">#</th>
                <th className="pr-2">Tipo</th>
                <th className="pr-2">Conteúdo</th>
                <th className="pr-2">Fonte</th>
                <th className="pr-2">Tamanho</th>
                <th className="pr-2">Orientação</th>
                <th className="pr-2">Posição na volta</th>
                <th>Altura do centro</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.index} className="border-b border-black/20 align-top">
                  <td className="py-1 pr-2">{r.index}</td>
                  <td className="pr-2">{r.kind}</td>
                  <td className="pr-2 break-all">{r.content}</td>
                  <td className="pr-2">{r.font ?? "—"}</td>
                  <td className="pr-2">{r.sizeMm}</td>
                  <td className="pr-2">{r.rotation}</td>
                  <td className="pr-2">
                    {r.side}, {r.degrees}° ({n1(r.arcMm)} mm de arco a partir da frente)
                  </td>
                  <td>{n1(r.heightMm)} mm da base</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {data.bandPng && (
        <section className="mt-4 break-inside-avoid">
          <h2 className="mb-1 text-[10pt] font-semibold">
            Faixa gravável desenrolada · {n1(data.bandWidthMm)} × {n1(data.bandHeightMm)} mm (preto = gravar)
          </h2>
          <FrontMarked band={{ widthMm: data.bandWidthMm, frontFromLeftMm: data.frontFromLeftMm }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- dataURL gerado no navegador */}
            <img src={data.bandPng} alt="Arquivo de gravação desenrolado" className="w-full border border-black" />
          </FrontMarked>
          <p className="mt-1 text-[8pt]">
            ▲ Frente da garrafa (centro do logotipo Búfalo) a {n1(data.frontFromLeftMm)} mm da borda esquerda. As bordas esquerda e
            direita se encontram na volta. Borda inferior a {area.yMin} mm e superior a {area.yMax} mm da base.
          </p>
        </section>
      )}

      <section className="mt-3 text-[8pt]">
        <h2 className="font-semibold">Observações</h2>
        <ul className="list-disc pl-4">
          {data.fallbackFontIds.map((id) => (
            <li key={id}>
              Fonte {getFont(id)?.label ?? id} não estava instalada no dispositivo do cliente: os arquivos usam uma fonte de aproximação.
              Recompor o texto com a fonte licenciada antes de gravar.
            </li>
          ))}
          <li>Arquivos gerados a 300 dpi a partir de medidas estimadas da {product.name}. Validar escala e posição no equipamento antes da produção.</li>
          <li>Documento de protótipo: nenhum pedido real foi criado e nenhum pagamento foi processado.</li>
        </ul>
      </section>
    </article>
  );
}
