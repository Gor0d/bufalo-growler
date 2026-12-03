"use client";

import { Section, Segmented, RangeField, TextButton, Toggle } from "@/components/ui";
import { ENGRAVING_FONTS } from "@/features/engraving/fonts";
import { useEngravingStore } from "@/features/engraving/store";
import { useFontStatus } from "@/features/engraving/useFontStatus";
import { useHydrateEngraving } from "@/features/engraving/useHydrateEngraving";
import { validateEngraving } from "@/features/engraving/validate";
import { GARCA_500, getVariant } from "@/features/product/garca-500";
import { ENGRAVING_FINISHES } from "@/features/engraving/finishes";
import { ProductViewer } from "@/features/viewer/ProductViewer";
import { VIEW_PRESETS, useViewerStore } from "@/features/viewer/viewerStore";

const product = GARCA_500;

export function GarcaLab() {
  const hydrated = useHydrateEngraving();
  const config = useEngravingStore((s) => s.config);
  const variant = getVariant(product, config.variantId);

  return (
    <div className="grid min-h-dvh grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="flex h-[68dvh] min-h-[460px] flex-col bg-paper-deep/50 lg:sticky lg:top-0 lg:h-dvh">
        <header className="flex items-baseline justify-between gap-4 px-5 pt-4 lg:px-7 lg:pt-6">
          <p className="text-sm font-semibold tracking-tight">Búfalo Experience</p>
          <p className="text-2xs text-ink-muted">Sprint 01 · prova técnica</p>
        </header>
        <ProductViewer product={product} config={config} className="min-h-0 w-full flex-1" />
        <ViewBar />
      </div>
      <aside className="relative border-line bg-paper px-5 py-6 lg:h-dvh lg:overflow-y-auto lg:border-l lg:px-7 lg:py-8" aria-busy={!hydrated}>
        <div className="mb-6">
          <h1 className="text-xl font-semibold tracking-tight">{product.name}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {variant.name} · {product.capacityMl} ml · aço inox 304
          </p>
          <p className="mt-3 text-2xs text-ink-muted">
            Modelo 3D procedural a partir das medidas publicadas (254 × 70 mm) e de fotos do catálogo. Proporções estimadas, não é
            réplica exata.
          </p>
        </div>
        <Controls />
      </aside>
    </div>
  );
}

function ViewBar() {
  const view = useViewerStore((s) => s.view);
  const setView = useViewerStore((s) => s.setView);
  return (
    <nav aria-label="Vistas" className="overflow-x-auto px-4 pt-1 pb-3 lg:pb-5">
      <ul className="mx-auto flex w-max gap-1 rounded-full bg-paper p-1">
        {VIEW_PRESETS.map((p, i) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => setView(p.id)}
              aria-pressed={view === p.id}
              aria-keyshortcuts={String(i + 1)}
              data-testid={`view-${p.id}`}
              className="rounded-full px-3 py-1.5 text-xs whitespace-nowrap transition-colors hover:bg-ink/5 aria-pressed:bg-ink aria-pressed:text-paper focus-visible:outline-2 focus-visible:outline-ink/40"
            >
              {p.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Controls() {
  const config = useEngravingStore((s) => s.config);
  const s = useEngravingStore();
  const showGuides = useViewerStore((v) => v.showGuides);
  const showHandle = useViewerStore((v) => v.showHandle);
  const setShowGuides = useViewerStore((v) => v.setShowGuides);
  const setShowHandle = useViewerStore((v) => v.setShowHandle);
  const fontStatus = useFontStatus(config.fontId);
  const issues = validateEngraving(config, product);
  const variant = getVariant(product, config.variantId);
  const area = product.engraving.area;
  const limits = product.engraving.limits;
  const orientation = config.rotation === -90 ? "vertical" : config.rotation === 0 ? "horizontal" : "custom";

  return (
    <div>
      <Section title="Cor" aside={<span className="text-sm">{variant.name}</span>}>
        <fieldset>
          <legend className="sr-only">Cor da garrafa</legend>
          <div className="flex flex-wrap gap-2.5">
            {product.variants.map((v) => (
              <label key={v.id} className="group relative cursor-pointer" title={v.name}>
                <input
                  type="radio"
                  name="variant"
                  value={v.id}
                  checked={config.variantId === v.id}
                  onChange={() => s.setVariant(v.id)}
                  className="peer sr-only"
                  data-testid={`variant-${v.id}`}
                />
                <span className="sr-only">{v.name}</span>
                <span
                  aria-hidden
                  className="block h-9 w-9 rounded-full ring-1 ring-ink/15 ring-inset outline-offset-2 peer-checked:outline-2 peer-checked:outline-ink peer-focus-visible:outline-2 peer-focus-visible:outline-ink/50"
                  style={{ background: v.bodyColor }}
                >
                  <span className="absolute top-0.5 right-0.5 h-3 w-3 rounded-full ring-1 ring-paper" style={{ background: v.lidColor }} />
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </Section>

      <Section title="Personalização">
        <Segmented
          label="Tipo de personalização"
          value={config.engravingType === "image" ? "text" : config.engravingType}
          options={[
            { value: "text", label: "Texto gravado" },
            { value: "none", label: "Sem gravação" },
          ]}
          onChange={s.setEngravingType}
        />
        {config.engravingType === "text" && (
          <div className="mt-4">
            <div className="flex items-baseline justify-between">
              <label htmlFor="engraving-text" className="text-sm">
                Texto
              </label>
              <span className="text-2xs tabular-nums text-ink-muted" aria-live="polite">
                {Array.from(config.text).length}/{limits.maxTextLength}
              </span>
            </div>
            <input
              id="engraving-text"
              type="text"
              value={config.text}
              maxLength={limits.maxTextLength}
              onChange={(e) => s.setText(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder="Nome ou frase curta"
              data-testid="engraving-text"
              className="mt-1.5 w-full rounded-md border border-line bg-white/60 px-3 py-2.5 text-base outline-none placeholder:text-ink-muted/70 focus:border-ink"
            />
          </div>
        )}
      </Section>

      {config.engravingType === "text" && (
        <>
          <Section title="Fonte">
            <fieldset>
              <legend className="sr-only">Fonte da gravação</legend>
              <ul className="divide-y divide-line rounded-md border border-line">
                {ENGRAVING_FONTS.map((f) => (
                  <li key={f.id}>
                    <label className="relative flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5 has-checked:bg-ink/[0.04] has-focus-visible:ring-2 has-focus-visible:ring-ink/40">
                      <input
                        type="radio"
                        name="font"
                        value={f.id}
                        checked={config.fontId === f.id}
                        onChange={() => s.setFont(f.id)}
                        className="peer sr-only"
                        data-testid={`font-${f.id}`}
                      />
                      <span
                        className="truncate text-lg leading-tight"
                        style={{ fontFamily: `"${f.family}"${f.fallbackFamily ? `, "${f.fallbackFamily}"` : ""}`, fontWeight: f.weight }}
                      >
                        {config.text.trim() || f.label}
                      </span>
                      <span className="shrink-0 text-2xs text-ink-muted peer-checked:text-ink">
                        {f.label}
                        {f.id === product.defaultFontId ? " · padrão" : ""}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
            {fontStatus?.usingFallback && (
              <p className="mt-2 text-2xs text-warn" data-testid="font-fallback-note">
                Britannic Bold não está instalada neste dispositivo: a prévia usa Archivo Black como aproximação. A produção usa a
                fonte licenciada.
              </p>
            )}
          </Section>

          <Section title="Acabamento da gravação">
            <Segmented
              label="Acabamento da gravação"
              value={config.engravingMaterial}
              options={(["steel", "darkened"] as const).map((m) => ({ value: m, label: ENGRAVING_FINISHES[m].label }))}
              onChange={s.setMaterial}
            />
            <p className="mt-2 text-2xs text-ink-muted">
              Padrão para {variant.name}: {ENGRAVING_FINISHES[variant.defaultEngravingFinish].label.toLowerCase()}. Em cores rosadas e
              avermelhadas o laser tende a escurecer o metal.
            </p>
          </Section>

          <Section title="Posição e tamanho" aside={<TextButton onClick={s.resetPlacement} testId="reset-placement">Posição padrão</TextButton>}>
            <div className="space-y-4">
              <Segmented
                label="Orientação"
                value={orientation === "custom" ? ("custom" as const) : orientation}
                options={[
                  { value: "vertical", label: "Vertical", hint: "Lido de baixo para cima (padrão)" },
                  { value: "horizontal", label: "Horizontal" },
                  ...(orientation === "custom" ? [{ value: "custom" as const, label: `${config.rotation}°` }] : []),
                ]}
                onChange={(v) => v !== "custom" && s.setRotation(v === "vertical" ? -90 : 0)}
              />
              <RangeField label="Rotação fina" value={config.rotation} min={-180} max={180} step={1} unit="°" onChange={s.setRotation} testId="rotation" />
              <RangeField label="Altura das letras" value={config.heightMm} min={limits.minBoxMm} max={26} onChange={(v) => s.setSize({ heightMm: v })} testId="height-mm" />
              <RangeField label="Comprimento máximo" value={config.widthMm} min={15} max={110} onChange={(v) => s.setSize({ widthMm: v })} testId="width-mm" />
              <RangeField label="Altura na garrafa" value={config.position.yMm} min={area.yMin} max={area.yMax} onChange={(v) => s.setPosition({ yMm: v })} testId="pos-y" />
              <RangeField label="Deslocamento lateral" value={config.position.xMm} min={area.xMin} max={area.xMax} onChange={(v) => s.setPosition({ xMm: v })} testId="pos-x" />
            </div>
          </Section>
        </>
      )}

      <Section title="Validação">
        <div aria-live="polite" data-testid="engraving-status" data-valid={issues.every((i) => i.severity !== "error")}>
          {issues.length === 0 ? (
            <p className="text-sm text-ok">Dentro da área gravável e fora das áreas protegidas.</p>
          ) : (
            <ul className="space-y-1">
              {issues.map((i) => (
                <li key={i.code} className={`text-sm ${i.severity === "error" ? "text-error" : "text-warn"}`} data-issue={i.code}>
                  {i.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Section>

      <Section title="Inspeção técnica">
        <Toggle label="Mostrar área útil e zona protegida" checked={showGuides} onChange={setShowGuides} testId="toggle-guides" />
        <Toggle label="Alça de silicone (acessório, forma ilustrativa)" checked={showHandle} onChange={setShowHandle} testId="toggle-handle" />
        <div className="mt-4">
          <TextButton onClick={s.reset} testId="reset-all">
            Restaurar configuração inicial
          </TextButton>
        </div>
      </Section>
    </div>
  );
}
