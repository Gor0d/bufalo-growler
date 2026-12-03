"use client";

import { useEffect, useMemo } from "react";
import { Section, Segmented, TextButton, Toggle } from "@/components/ui";
import { useArtworkMasks } from "@/features/artwork/useArtworkMasks";
import { ENGRAVING_FINISHES } from "@/features/engraving/finishes";
import { useEngravingStore } from "@/features/engraving/store";
import { useHydrateEngraving } from "@/features/engraving/useHydrateEngraving";
import { artBox, validateEngraving } from "@/features/engraving/validate";
import { GARCA_500, getVariant } from "@/features/product/garca-500";
import { ProductViewer } from "@/features/viewer/ProductViewer";
import type { SurfaceInteraction } from "@/features/viewer/useSurfaceDrag";
import { VIEW_PRESETS, useViewerStore } from "@/features/viewer/viewerStore";
import { ElementEditor } from "@/features/editor/ElementEditor";
import { ElementList } from "@/features/editor/ElementList";

const product = GARCA_500;

function isTypingTarget(t: EventTarget | null): boolean {
  return t instanceof HTMLElement && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable) && (t as HTMLInputElement).type !== "range";
}

export function GarcaLab() {
  const hydrated = useHydrateEngraving();
  const config = useEngravingStore((s) => s.config);
  const selectedId = useEngravingStore((s) => s.selectedId);
  const select = useEngravingStore((s) => s.select);
  const updateElement = useEngravingStore((s) => s.updateElement);
  const artworks = useArtworkMasks(config.elements);
  const variant = getVariant(product, config.variantId);

  const interaction = useMemo<SurfaceInteraction>(
    () => ({
      items: config.elements.map((e) => ({ id: e.id, box: artBox(e) })),
      selectedId,
      onSelect: select,
      onMove: (id, position) => updateElement(id, { position }),
      onDragStart: useEngravingStore.getState().beginGesture,
      onDragEnd: useEngravingStore.getState().endGesture,
    }),
    [config.elements, selectedId, select, updateElement],
  );

  // Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y — exceto enquanto se digita (o campo tem o próprio desfazer).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || isTypingTarget(e.target)) return;
      const k = e.key.toLowerCase();
      const { undo, redo } = useEngravingStore.getState();
      if (k === "z" && !e.shiftKey) undo();
      else if ((k === "z" && e.shiftKey) || k === "y") redo();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="grid min-h-dvh grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px]">
      <div className="flex h-[68dvh] min-h-[460px] flex-col bg-paper-deep/50 lg:sticky lg:top-0 lg:h-dvh">
        <header className="flex items-baseline justify-between gap-4 px-5 pt-4 lg:px-7 lg:pt-6">
          <p className="text-sm font-semibold tracking-tight">Búfalo Experience</p>
          <p className="text-2xs text-ink-muted">Prova técnica · gravação 360°</p>
        </header>
        <ProductViewer
          product={product}
          config={config}
          artworks={artworks}
          selectedId={selectedId}
          interaction={interaction}
          className="min-h-0 w-full flex-1"
        />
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
        <Controls artworks={artworks} />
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

function Controls({ artworks }: { artworks: ReturnType<typeof useArtworkMasks> }) {
  const config = useEngravingStore((s) => s.config);
  const selectedId = useEngravingStore((s) => s.selectedId);
  const canUndo = useEngravingStore((s) => s.past.length > 0);
  const canRedo = useEngravingStore((s) => s.future.length > 0);
  const setVariant = useEngravingStore((s) => s.setVariant);
  const setMaterial = useEngravingStore((s) => s.setMaterial);
  const undo = useEngravingStore((s) => s.undo);
  const redo = useEngravingStore((s) => s.redo);
  const reset = useEngravingStore((s) => s.reset);
  const showGuides = useViewerStore((v) => v.showGuides);
  const showHandle = useViewerStore((v) => v.showHandle);
  const setShowGuides = useViewerStore((v) => v.setShowGuides);
  const setShowHandle = useViewerStore((v) => v.setShowHandle);
  const issues = validateEngraving(config, product, { hasArtwork: artworks.hasArtwork });
  const variant = getVariant(product, config.variantId);
  const selected = config.elements.find((e) => e.id === selectedId);

  return (
    <div>
      <Section title="Cor" aside={<span className="text-sm">{variant.name}</span>}>
        <fieldset>
          <legend className="sr-only">Cor da garrafa</legend>
          <div className="flex flex-wrap gap-2.5">
            {product.variants.map((v) => (
              <label key={v.id} className="relative cursor-pointer" title={v.name}>
                <input
                  type="radio"
                  name="variant"
                  value={v.id}
                  checked={config.variantId === v.id}
                  onChange={() => setVariant(v.id)}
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

      <Section
        title="Gravações"
        aside={
          <span className="flex gap-4">
            <button
              type="button"
              onClick={undo}
              disabled={!canUndo}
              aria-keyshortcuts="Control+Z"
              data-testid="undo"
              className="text-sm text-ink-muted hover:text-ink disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-ink/40"
            >
              Desfazer
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={!canRedo}
              aria-keyshortcuts="Control+Shift+Z"
              data-testid="redo"
              className="text-sm text-ink-muted hover:text-ink disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-ink/40"
            >
              Refazer
            </button>
          </span>
        }
      >
        <ElementList artworks={artworks} issues={issues} />
      </Section>

      {selected && (
        <Section title={selected.engravingType === "text" ? "Editar nome ou frase" : "Editar logo ou imagem"}>
          <ElementEditor key={selected.id} el={selected} artworks={artworks} />
        </Section>
      )}

      {config.elements.length > 0 && (
        <Section title="Acabamento da gravação">
          <Segmented
            label="Acabamento da gravação"
            value={config.engravingMaterial}
            options={(["steel", "darkened"] as const).map((m) => ({ value: m, label: ENGRAVING_FINISHES[m].label }))}
            onChange={setMaterial}
          />
          <p className="mt-2 text-2xs text-ink-muted">
            Vale para todas as gravações da garrafa. Padrão para {variant.name}:{" "}
            {ENGRAVING_FINISHES[variant.defaultEngravingFinish].label.toLowerCase()}. Em cores rosadas e avermelhadas o laser tende a
            escurecer o metal.
          </p>
        </Section>
      )}

      <Section title="Validação">
        <div aria-live="polite" data-testid="engraving-status" data-valid={issues.every((i) => i.severity !== "error")}>
          {issues.length === 0 ? (
            <p className="text-sm text-ok">Tudo dentro da área gravável e fora da área protegida do logotipo Búfalo.</p>
          ) : (
            <ul className="space-y-1">
              {issues.map((i) => (
                <li
                  key={`${i.code}-${i.elementId ?? ""}-${i.message}`}
                  className={`text-sm ${i.severity === "error" ? "text-error" : "text-warn"}`}
                  data-issue={i.code}
                >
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
          <TextButton onClick={reset} testId="reset-all">
            Restaurar configuração inicial
          </TextButton>
        </div>
      </Section>
    </div>
  );
}
