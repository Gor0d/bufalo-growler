"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { importArtworkFile } from "@/features/artwork/importArtwork";
import type { UploadProblem } from "@/features/artwork/process";
import type { ArtworkMasks } from "@/features/artwork/useArtworkMasks";
import { getFont } from "@/features/engraving/fonts";
import { getIcon } from "@/features/engraving/icons";
import { textLines, type EngravingElement } from "@/features/engraving/schema";
import { useEngravingStore } from "@/features/engraving/store";
import type { EngravingIssue } from "@/features/engraving/validate";
import { useProduct } from "@/features/engraving/useProduct";
import { useViewerStore } from "@/features/viewer/viewerStore";
import { IconGallery, IconGlyph } from "./IconGallery";
import { arcToDegrees, sideLabel } from "./surfaceLabels";

/** Miniatura da máscara monocromática (o que será gravado). */
export function ArtworkThumb({ mask, className }: { mask: HTMLCanvasElement | undefined; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#1c1a17";
    ctx.fillRect(0, 0, c.width, c.height);
    if (!mask) return;
    const s = Math.min((c.width - 8) / mask.width, (c.height - 8) / mask.height);
    ctx.drawImage(mask, (c.width - mask.width * s) / 2, (c.height - mask.height * s) / 2, mask.width * s, mask.height * s);
  }, [mask]);
  return <canvas ref={ref} width={96} height={96} className={className} aria-hidden />;
}

export function ElementList({ artworks, issues }: { artworks: ArtworkMasks; issues: EngravingIssue[] }) {
  const elements = useEngravingStore((s) => s.config.elements);
  const selectedId = useEngravingStore((s) => s.selectedId);
  const select = useEngravingStore((s) => s.select);
  const addText = useEngravingStore((s) => s.addText);
  const addImage = useEngravingStore((s) => s.addImage);
  const addIcon = useEngravingStore((s) => s.addIcon);
  const [showIcons, setShowIcons] = useState(false);
  const removeElement = useEngravingStore((s) => s.removeElement);
  const focusOn = useViewerStore((s) => s.focusOn);
  const [uploading, setUploading] = useState(false);
  const [problems, setProblems] = useState<UploadProblem[]>([]);
  const product = useProduct();
  const circumference = 2 * Math.PI * product.engraving.referenceRadiusMm;
  const full = elements.length >= product.engraving.limits.maxElements;

  const focusElement = (id: string | null) => {
    const el = useEngravingStore.getState().config.elements.find((e) => e.id === id);
    if (el) focusOn(el.position.xMm, el.position.yMm);
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    setProblems([]);
    try {
      const result = await importArtworkFile(file);
      setProblems(result.problems);
      if (result.record) focusElement(addImage({ id: result.record.id, aspect: result.aspect, invert: result.suggestInvert }));
    } catch {
      setProblems([{ severity: "error", message: "Não foi possível salvar a imagem neste navegador." }]);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      {elements.length === 0 ? (
        <p className="text-sm text-ink-muted">Sem gravação. Adicione um nome, uma logo ou os dois.</p>
      ) : (
        <ul className="divide-y divide-line rounded-md border border-line" data-testid="element-list">
          {elements.map((el) => (
            <ElementRow
              key={el.id}
              el={el}
              selected={el.id === selectedId}
              mask={artworks.byElement.get(el.id)}
              hasError={issues.some((i) => i.elementId === el.id && i.severity === "error")}
              circumference={circumference}
              onSelect={() => {
                select(el.id);
                focusElement(el.id);
              }}
              onRemove={() => removeElement(el.id)}
            />
          ))}
        </ul>
      )}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={full}
          onClick={() => focusElement(addText())}
          data-testid="add-text"
          className="rounded-md border border-line px-2 py-2.5 text-sm transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-ink/40"
        >
          + Texto
        </button>
        <button
          type="button"
          disabled={full}
          onClick={() => setShowIcons((v) => !v)}
          aria-expanded={showIcons}
          data-testid="add-icon"
          className={`rounded-md border px-2 py-2.5 text-sm transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-ink/40 ${
            showIcons ? "border-ink" : "border-line"
          }`}
        >
          + Ícone
        </button>
        <label
          className={`relative rounded-md border border-line px-3 py-2.5 text-center text-sm transition-colors has-focus-visible:outline-2 has-focus-visible:outline-ink/40 ${
            full || uploading ? "cursor-not-allowed opacity-40" : "cursor-pointer hover:border-ink"
          }`}
        >
          {uploading ? "Processando…" : "+ Imagem"}
          <input
            type="file"
            accept="image/png,image/jpeg"
            className="sr-only"
            disabled={full || uploading}
            onChange={onFile}
            data-testid="add-image"
          />
        </label>
      </div>
      {showIcons && !full && (
        <div className="mt-3 rounded-md border border-line p-3">
          <IconGallery
            onPick={(id) => {
              setShowIcons(false);
              focusElement(addIcon(id));
            }}
          />
        </div>
      )}
      <p className="mt-2 text-2xs text-ink-muted">
        Imagem: PNG ou JPEG até 10 MB, mínimo 200 px. A imagem é convertida para preto e branco; o arquivo original fica guardado sem
        alteração. Até {product.engraving.limits.maxElements} gravações por garrafa.
      </p>
      <div aria-live="polite" data-testid="upload-problems">
        {problems.map((p) => (
          <p key={p.message} className={`mt-2 text-sm ${p.severity === "error" ? "text-error" : "text-warn"}`}>
            {p.message}
          </p>
        ))}
      </div>
    </div>
  );
}

function ElementRow({
  el,
  selected,
  mask,
  hasError,
  circumference,
  onSelect,
  onRemove,
}: {
  el: EngravingElement;
  selected: boolean;
  mask: HTMLCanvasElement | undefined;
  hasError: boolean;
  circumference: number;
  onSelect: () => void;
  onRemove: () => void;
}) {
  const font = getFont(el.fontId);
  const deg = arcToDegrees(el.position.xMm, circumference);
  const title =
    el.engravingType === "text"
      ? textLines(el.text).join(" / ") || "Texto vazio"
      : el.engravingType === "icon"
        ? `Ícone · ${getIcon(el.iconId)?.label ?? "?"}`
        : "Logo / imagem";
  return (
    <li className={`flex items-center gap-3 px-3 py-2 ${selected ? "bg-ink/[0.04]" : ""}`} data-testid={`element-${el.engravingType}`}>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-ink/40"
      >
        {el.engravingType === "text" ? (
          <span
            aria-hidden
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-ink text-paper"
            style={{ fontFamily: font ? `"${font.family}"${font.fallbackFamily ? `, "${font.fallbackFamily}"` : ""}` : undefined }}
          >
            Aa
          </span>
        ) : el.engravingType === "icon" ? (
          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-ink text-paper">
            <IconGlyph id={el.iconId} className="h-5 w-5" />
          </span>
        ) : (
          <ArtworkThumb mask={mask} className="h-9 w-9 shrink-0 rounded" />
        )}
        <span className="min-w-0">
          <span className={`block truncate text-sm ${selected ? "font-medium" : ""}`}>{title}</span>
          <span className={`block text-2xs ${hasError ? "text-error" : "text-ink-muted"}`}>
            {hasError ? "precisa de ajuste · " : ""}
            {sideLabel(deg)} · {deg}° · {Math.round(el.position.yMm)} mm
          </span>
        </span>
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remover ${title}`}
        className="shrink-0 rounded px-2 py-1 text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-ink/40"
      >
        ×
      </button>
    </li>
  );
}
