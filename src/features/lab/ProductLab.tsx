"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { Section, Segmented, TextButton, Toggle } from "@/components/ui";
import { useArtworkMasks } from "@/features/artwork/useArtworkMasks";
import { ENGRAVING_FINISHES } from "@/features/engraving/finishes";
import { useEngravingStore } from "@/features/engraving/store";
import { useProductSession } from "@/features/engraving/useHydrateEngraving";
import { artBox, validateEngraving } from "@/features/engraving/validate";
import { accessoriesFor } from "@/features/product/accessories";
import { PRODUCT_LIST, getProduct, getVariant } from "@/features/product/catalog";
import type { ProductDefinition } from "@/features/product/types";
import { ProductViewer } from "@/features/viewer/ProductViewer";
import type { SurfaceInteraction } from "@/features/viewer/useSurfaceDrag";
import { VIEW_PRESETS, useViewerStore } from "@/features/viewer/viewerStore";
import { ElementEditor } from "@/features/editor/ElementEditor";
import { ElementList } from "@/features/editor/ElementList";

function isTypingTarget(t: EventTarget | null): boolean {
  return t instanceof HTMLElement && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable) && (t as HTMLInputElement).type !== "range";
}

export function ProductLab({ productId }: { productId: string }) {
  const product = getProduct(productId);
  const ready = useProductSession(productId);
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
        {ready ? (
          <ProductViewer
            product={product}
            config={config}
            artworks={artworks}
            selectedId={selectedId}
            interaction={interaction}
            className="min-h-0 w-full flex-1"
          />
        ) : (
          <div className="min-h-0 flex-1" aria-hidden />
        )}
        <ViewBar />
      </div>
      <aside className="relative border-line bg-paper px-5 py-6 lg:h-dvh lg:overflow-y-auto lg:border-l lg:px-7 lg:py-8" aria-busy={!ready}>
        <div className="mb-6">
          <h1 className="text-xl font-semibold tracking-tight">{product.name}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {variant.name} · {product.capacityMl} ml · aço inox 304
          </p>
          <p className="mt-3 text-2xs text-ink-muted">
            Modelo 3D procedural a partir das medidas publicadas ({product.officialDimensions.heightMm} × {product.officialDimensions.diameterMm} mm)
            e de fotos do catálogo. Proporções estimadas, não é réplica exata.
          </p>
          <nav aria-label="Modelos" className="mt-4 flex flex-wrap gap-1.5">
            {PRODUCT_LIST.map((p) => (
              <Link
                key={p.id}
                href={`/lab/${p.id}`}
                replace
                aria-current={p.id === product.id ? "page" : undefined}
                className="rounded-full border border-line px-3 py-1 text-xs hover:border-ink/40 aria-[current=page]:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-paper"
              >
                {p.name}
              </Link>
            ))}
          </nav>
        </div>
        {ready && <Controls product={product} artworks={artworks} />}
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

function Controls({ product, artworks }: { product: ProductDefinition; artworks: ReturnType<typeof useArtworkMasks> }) {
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
  const setShowGuides = useViewerStore((v) => v.setShowGuides);
  const quality = useViewerStore((v) => v.quality);
  const downgraded = useViewerStore((v) => v.downgraded);
  const setAccessory = useEngravingStore((s) => s.setAccessory);
  const previewable = accessoriesFor(product.id).filter((a) => a.preview3d);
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
        <Section title={selected.engravingType === "text" ? "Editar nome ou frase" : selected.engravingType === "icon" ? "Editar ícone" : "Editar logo ou imagem"}>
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
        {previewable.map((a) => (
          <Toggle
            key={a.id}
            label={`${a.name} (acessório)`}
            checked={config.accessories.some((s) => s.id === a.id)}
            onChange={(on) => setAccessory(a.id, on)}
            testId={`toggle-${a.kind}`}
          />
        ))}
        <p className="mt-4 text-sm" data-testid="quality-info">
          Qualidade do 3D: <b>{quality?.tier ?? "—"}</b>
          {quality?.reasons.length ? ` (${quality.reasons.join(", ")})` : ""}
          {downgraded ? " · resolução reduzida durante o uso" : ""}
        </p>
        <p className="mt-1 text-2xs text-ink-muted">
          Forçar para este aparelho (fica lembrado na aba):{" "}
          <a className="underline" href="?qualidade=leve">
            leve
          </a>{" "}
          ·{" "}
          <a className="underline" href="?qualidade=alta">
            alta
          </a>{" "}
          ·{" "}
          <a className="underline" href="?qualidade=auto">
            automática
          </a>
        </p>
        <div className="mt-4">
          <TextButton onClick={reset} testId="reset-all">
            Restaurar configuração inicial
          </TextButton>
        </div>
      </Section>
    </div>
  );
}
