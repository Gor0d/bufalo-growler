"use client";

import { RangeField, Segmented, TextButton, Toggle } from "@/components/ui";
import { ARTWORK_LIMITS } from "@/features/artwork/process";
import type { ArtworkMasks } from "@/features/artwork/useArtworkMasks";
import { ENGRAVING_FONTS } from "@/features/engraving/fonts";
import type { EngravingElement } from "@/features/engraving/schema";
import { useEngravingStore } from "@/features/engraving/store";
import { useFontStatus } from "@/features/engraving/useFontStatus";
import { useProduct } from "@/features/engraving/useProduct";
import { useViewerStore } from "@/features/viewer/viewerStore";
import { ArtworkThumb } from "./ElementList";
import { arcToDegrees, degreesToArc, sideLabel } from "./surfaceLabels";

export function ElementEditor({ el, artworks }: { el: EngravingElement; artworks: ArtworkMasks }) {
  const update = useEngravingStore((s) => s.updateElement);
  const resizeImage = useEngravingStore((s) => s.resizeImage);
  const resetPlacement = useEngravingStore((s) => s.resetPlacement);
  const focusOn = useViewerStore((s) => s.focusOn);
  const product = useProduct();
  const circumference = 2 * Math.PI * product.engraving.referenceRadiusMm;
  const area = product.engraving.area;
  const limits = product.engraving.limits;
  const deg = arcToDegrees(el.position.xMm, circumference);
  const orientation = el.rotation === -90 ? "vertical" : el.rotation === 0 ? "horizontal" : "custom";

  return (
    <div className="space-y-5" data-testid="element-editor">
      {el.engravingType === "text" ? <TextFields el={el} /> : <ImageFields el={el} artworks={artworks} />}

      <div className="space-y-4">
        <Segmented
          label="Orientação"
          value={orientation}
          options={[
            { value: "vertical", label: "Vertical", hint: "Lido de baixo para cima (padrão do nome)" },
            { value: "horizontal", label: "Horizontal" },
            ...(orientation === "custom" ? [{ value: "custom" as const, label: `${el.rotation}°` }] : []),
          ]}
          onChange={(v) => v !== "custom" && update(el.id, { rotation: v === "vertical" ? -90 : 0 })}
        />
        <RangeField label="Rotação fina" value={el.rotation} min={-180} max={180} step={1} unit="°" onChange={(v) => update(el.id, { rotation: v })} testId="rotation" />
        {el.engravingType === "text" ? (
          <>
            <RangeField label="Altura das letras" value={el.heightMm} min={limits.minBoxMm} max={26} onChange={(v) => update(el.id, { heightMm: v })} testId="height-mm" />
            <RangeField label="Comprimento máximo" value={el.widthMm} min={15} max={150} onChange={(v) => update(el.id, { widthMm: v })} testId="width-mm" />
          </>
        ) : (
          <RangeField label="Largura" value={el.widthMm} min={10} max={120} onChange={(v) => resizeImage(el.id, v)} testId="image-width" />
        )}
        <RangeField
          label={`Posição na volta · ${sideLabel(deg)}`}
          value={deg}
          min={-180}
          max={180}
          step={1}
          unit="°"
          onChange={(v) => {
            const xMm = degreesToArc(v, circumference);
            update(el.id, { position: { xMm } });
            focusOn(xMm, el.position.yMm);
          }}
          testId="pos-x"
        />
        <RangeField label="Altura na garrafa" value={el.position.yMm} min={area.yMin} max={area.yMax} onChange={(v) => update(el.id, { position: { yMm: v } })} testId="pos-y" />
        <p className="text-2xs text-ink-muted">Também dá para arrastar a gravação direto na garrafa.</p>
        <TextButton onClick={() => resetPlacement(el.id)} testId="reset-placement">
          Voltar à posição padrão
        </TextButton>
      </div>
    </div>
  );
}

function TextFields({ el }: { el: EngravingElement }) {
  const update = useEngravingStore((s) => s.updateElement);
  const fontStatus = useFontStatus(el.fontId);
  const product = useProduct();
  const limits = product.engraving.limits;
  return (
    <>
      <div>
        <div className="flex items-baseline justify-between">
          <label htmlFor={`text-${el.id}`} className="text-sm">
            Texto
          </label>
          <span className="text-2xs tabular-nums text-ink-muted" aria-live="polite">
            {Array.from(el.text).length}/{limits.maxTextLength}
          </span>
        </div>
        <input
          id={`text-${el.id}`}
          type="text"
          value={el.text}
          maxLength={limits.maxTextLength}
          onChange={(e) => update(el.id, { text: e.target.value })}
          autoComplete="off"
          spellCheck={false}
          placeholder="Nome ou frase curta"
          data-testid="engraving-text"
          className="mt-1.5 w-full rounded-md border border-line bg-white/60 px-3 py-2.5 text-base outline-none placeholder:text-ink-muted/70 focus:border-ink"
        />
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm">Fonte</legend>
        <ul className="divide-y divide-line rounded-md border border-line">
          {ENGRAVING_FONTS.map((f) => (
            <li key={f.id}>
              <label className="relative flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5 has-checked:bg-ink/[0.04] has-focus-visible:ring-2 has-focus-visible:ring-ink/40">
                <input
                  type="radio"
                  name={`font-${el.id}`}
                  value={f.id}
                  checked={el.fontId === f.id}
                  onChange={() => update(el.id, { fontId: f.id })}
                  className="peer sr-only"
                  data-testid={`font-${f.id}`}
                />
                <span
                  className="truncate text-lg leading-tight"
                  style={{ fontFamily: `"${f.family}"${f.fallbackFamily ? `, "${f.fallbackFamily}"` : ""}`, fontWeight: f.weight }}
                >
                  {el.text.trim() || f.label}
                </span>
                <span className="shrink-0 text-2xs text-ink-muted peer-checked:text-ink">
                  {f.label}
                  {f.id === product.defaultFontId ? " · padrão" : ""}
                </span>
              </label>
            </li>
          ))}
        </ul>
        {fontStatus?.usingFallback && (
          <p className="mt-2 text-2xs text-warn" data-testid="font-fallback-note">
            Britannic Bold não está instalada neste dispositivo: a prévia usa Archivo Black como aproximação. A produção usa a fonte
            licenciada.
          </p>
        )}
      </fieldset>
    </>
  );
}

function ImageFields({ el, artworks }: { el: EngravingElement; artworks: ArtworkMasks }) {
  const update = useEngravingStore((s) => s.updateElement);
  const record = el.artworkId ? artworks.records.get(el.artworkId) : undefined;
  const pxPerMm = record ? record.crop.w / el.widthMm : null;
  return (
    <div className="space-y-4">
      <div className="flex gap-4">
        <ArtworkThumb mask={artworks.byElement.get(el.id)} className="h-24 w-24 shrink-0 rounded-md" />
        <div className="min-w-0 text-sm">
          <p className="truncate font-medium">{record?.name ?? "Carregando imagem…"}</p>
          {record && (
            <>
              <p className="text-2xs text-ink-muted">
                Original {record.width} × {record.height} px · {(record.bytes / 1024).toFixed(0)} KB · preservado
              </p>
              <p className="text-2xs text-ink-muted">Gravação {el.widthMm.toFixed(0)} × {el.heightMm.toFixed(0)} mm</p>
              {pxPerMm !== null && pxPerMm < ARTWORK_LIMITS.minPxPerMm && (
                <p className="mt-1 text-2xs text-warn" data-testid="low-resolution">
                  Resolução baixa para este tamanho ({pxPerMm.toFixed(1)} px/mm). Envie uma imagem maior ou reduza a largura.
                </p>
              )}
            </>
          )}
        </div>
      </div>
      <RangeField
        label="Contraste"
        value={el.artwork.contrast}
        min={-100}
        max={100}
        step={1}
        unit=""
        onChange={(v) => update(el.id, { artwork: { ...el.artwork, contrast: v } })}
        testId="artwork-contrast"
      />
      <RangeField
        label="Limiar preto e branco"
        value={el.artwork.threshold}
        min={1}
        max={254}
        step={1}
        unit=""
        onChange={(v) => update(el.id, { artwork: { ...el.artwork, threshold: v } })}
        testId="artwork-threshold"
      />
      <Toggle
        label="Inverter (arte clara sobre fundo escuro)"
        checked={el.artwork.invert}
        onChange={(v) => update(el.id, { artwork: { ...el.artwork, invert: v } })}
        testId="artwork-invert"
      />
    </div>
  );
}
