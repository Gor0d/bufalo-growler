"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Section, Segmented } from "@/components/ui";
import { useArtworkMasks, type ArtworkMasks } from "@/features/artwork/useArtworkMasks";
import { ElementEditor } from "@/features/editor/ElementEditor";
import { ElementList } from "@/features/editor/ElementList";
import { ENGRAVING_FINISHES } from "@/features/engraving/finishes";
import { getFont } from "@/features/engraving/fonts";
import { useEngravingStore } from "@/features/engraving/store";
import { useProductSession } from "@/features/engraving/useHydrateEngraving";
import { artBox, hasBlockingIssues, validateEngraving, type EngravingIssue } from "@/features/engraving/validate";
import { KioskIdle, useKiosk } from "@/features/kiosk/kiosk";
import { formatBrl, resolveAccessories } from "@/features/product/accessories";
import { PRODUCT_LIST, getProduct, getVariant } from "@/features/product/catalog";
import type { ProductDefinition } from "@/features/product/types";
import { ProductViewer } from "@/features/viewer/ProductViewer";
import type { SurfaceInteraction } from "@/features/viewer/useSurfaceDrag";
import { useViewerStore } from "@/features/viewer/viewerStore";
import { AccessoriesStep } from "./AccessoriesStep";
import { summarizeConfig, summarizeElement } from "./describe";
import { ProductionPanel } from "./ProductionPanel";

const STEPS = [
  { id: "cor", label: "Modelo e cor", short: "Modelo" },
  { id: "gravacao", label: "Gravação", short: "Gravação" },
  { id: "acessorios", label: "Acessórios", short: "Acessórios" },
  { id: "revisao", label: "Revisão", short: "Revisão" },
  { id: "aprovacao", label: "Aprovação", short: "Aprovação" },
] as const;
type StepId = (typeof STEPS)[number]["id"];

function isTypingTarget(t: EventTarget | null): boolean {
  return t instanceof HTMLElement && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable) && (t as HTMLInputElement).type !== "range";
}

export function PersonalizeJourney({ productId }: { productId: string }) {
  const product = getProduct(productId);
  const ready = useProductSession(productId);
  const kiosk = useKiosk();
  const config = useEngravingStore((s) => s.config);
  const selectedId = useEngravingStore((s) => s.selectedId);
  const select = useEngravingStore((s) => s.select);
  const updateElement = useEngravingStore((s) => s.updateElement);
  const artworks = useArtworkMasks(config.elements);
  const variant = getVariant(product, config.variantId);
  const [step, setStep] = useState<StepId>("cor");
  const [approvedAt, setApprovedAt] = useState<string | null>(null);
  const asideRef = useRef<HTMLElement>(null);

  const issues = ready ? validateEngraving(config, product, { hasArtwork: artworks.hasArtwork }) : [];
  const blocking = hasBlockingIssues(issues);
  const approved = config.approvalStatus === "approved";
  const canEnter: Record<StepId, boolean> = {
    cor: true,
    gravacao: true,
    acessorios: !blocking,
    revisao: !blocking,
    aprovacao: approved && !blocking,
  };
  const stepIndex = STEPS.findIndex((s) => s.id === step);
  const next = STEPS[stepIndex + 1]?.id;

  // A jornada do cliente não mostra guias técnicas.
  useEffect(() => {
    useViewerStore.getState().setShowGuides(false);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (step !== "gravacao" || !(e.ctrlKey || e.metaKey) || isTypingTarget(e.target)) return;
      const k = e.key.toLowerCase();
      const { undo, redo } = useEngravingStore.getState();
      if (k === "z" && !e.shiftKey) undo();
      else if ((k === "z" && e.shiftKey) || k === "y") redo();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);

  const interaction = useMemo<SurfaceInteraction | undefined>(
    () =>
      step === "gravacao"
        ? {
            items: config.elements.map((e) => ({ id: e.id, box: artBox(e) })),
            selectedId,
            onSelect: select,
            onMove: (id, position) => updateElement(id, { position }),
            onDragStart: useEngravingStore.getState().beginGesture,
            onDragEnd: useEngravingStore.getState().endGesture,
          }
        : undefined,
    [step, config.elements, selectedId, select, updateElement],
  );

  const go = (target: StepId) => {
    if (!canEnter[target]) return;
    setStep(target);
    if (target === "revisao") useViewerStore.getState().requestSnapshots();
    const aside = asideRef.current;
    if (aside) {
      aside.scrollTop = 0;
      if (window.matchMedia("(max-width: 1023px)").matches) aside.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const approve = () => {
    useEngravingStore.getState().approve();
    setApprovedAt(new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }));
    setStep("aprovacao");
    asideRef.current?.scrollTo({ top: 0 });
  };

  const nextLabel: Partial<Record<StepId, string>> = { cor: "Personalizar", gravacao: "Acessórios", acessorios: "Revisar" };

  return (
    <>
      <KioskIdle />
      <div className={`grid min-h-dvh grid-cols-1 print:hidden lg:grid-cols-[minmax(0,1fr)_440px] ${kiosk ? "select-none" : ""}`} data-kiosk={kiosk || undefined}>
        <div className="flex h-[58dvh] min-h-[420px] flex-col bg-paper-deep/50 lg:sticky lg:top-0 lg:h-dvh">
          <header className="flex items-baseline justify-between gap-4 px-5 pt-4 lg:px-7 lg:pt-6">
            <Link href="/" className="text-sm font-semibold tracking-tight">
              Búfalo Experience
            </Link>
            <p className="text-2xs text-ink-muted">
              {kiosk ? "Totem" : "Protótipo"} · {product.name} · {variant.name}
            </p>
          </header>
          {ready ? (
            <ProductViewer
              product={product}
              config={config}
              artworks={artworks}
              selectedId={step === "gravacao" ? selectedId : null}
              interaction={interaction}
              className="min-h-0 w-full flex-1"
            />
          ) : (
            <div className="min-h-0 flex-1" aria-hidden />
          )}
          <p className="px-5 pb-3 text-center text-2xs text-ink-muted lg:pb-5">
            {step === "gravacao" ? "Arraste a garrafa para girar · arraste a gravação para movê-la" : "Arraste para girar · pinça ou roda para aproximar"}
          </p>
        </div>

        <aside ref={asideRef} className="flex flex-col border-line bg-paper lg:h-dvh lg:border-l" aria-busy={!ready}>
          <nav aria-label="Etapas" className="border-b border-line px-5 pt-5 pb-4 lg:px-7">
            <ol className="grid grid-cols-5 gap-1.5">
              {STEPS.map((s, i) => {
                const current = s.id === step;
                const done = i < stepIndex;
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => go(s.id)}
                      disabled={!canEnter[s.id]}
                      aria-current={current ? "step" : undefined}
                      aria-label={`${i + 1}. ${s.label}`}
                      data-testid={`step-${s.id}`}
                      className="group w-full text-left disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-ink/40"
                    >
                      <span className={`block h-1 rounded-full ${current || done ? "bg-ink" : "bg-line"}`} />
                      <span className={`mt-1.5 block truncate text-xs ${current ? "font-semibold" : "text-ink-muted group-disabled:opacity-50"}`}>
                        {s.short}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <div className="flex-1 px-5 py-6 lg:overflow-y-auto lg:px-7">
            {ready && step === "cor" && <ModelColorStep product={product} />}
            {ready && step === "gravacao" && <EngravingStep product={product} artworks={artworks} issues={issues} />}
            {ready && step === "acessorios" && <AccessoriesStep product={product} />}
            {ready && step === "revisao" && <ReviewStep product={product} artworks={artworks} issues={issues} onApprove={approve} />}
            {ready && step === "aprovacao" && (
              <ProductionPanel product={product} config={config} artworks={artworks} approvedAt={approvedAt} kiosk={kiosk} onEdit={() => go("gravacao")} />
            )}
          </div>

          {step !== "aprovacao" && (
            <footer className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-line bg-paper px-5 py-3 lg:px-7">
              {stepIndex > 0 ? (
                <button type="button" onClick={() => go(STEPS[stepIndex - 1]!.id)} className="text-sm text-ink-muted underline-offset-4 hover:text-ink hover:underline">
                  Voltar
                </button>
              ) : (
                <span />
              )}
              {step !== "revisao" && next && (
                <button
                  type="button"
                  onClick={() => go(next)}
                  disabled={!canEnter[next]}
                  data-testid="next-step"
                  className="rounded-full bg-ink px-6 py-2.5 text-sm font-medium text-paper transition-opacity disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  {nextLabel[step]}
                </button>
              )}
            </footer>
          )}
        </aside>
      </div>
    </>
  );
}

function ModelColorStep({ product }: { product: ProductDefinition }) {
  const config = useEngravingStore((s) => s.config);
  const setVariant = useEngravingStore((s) => s.setVariant);
  const d = product.officialDimensions;
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{product.name}</h1>
      <p className="mt-1 text-sm text-ink-muted">{product.tagline} · aço inox 304</p>

      <fieldset className="mt-6">
        <legend className="mb-3 text-2xs font-semibold tracking-[0.14em] text-ink-muted uppercase">Modelo</legend>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-testid="model-list">
          {PRODUCT_LIST.map((p) => {
            const current = p.id === product.id;
            return (
              <li key={p.id}>
                <Link
                  href={`/personalizar/${p.id}`}
                  replace
                  scroll={false}
                  aria-current={current ? "page" : undefined}
                  data-testid={`model-${p.id}`}
                  className={`block rounded-lg border px-3 py-2.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ink/40 ${
                    current ? "border-ink bg-ink/[0.03] font-medium" : "border-line hover:border-ink/40"
                  }`}
                >
                  {p.name.replace(/ (\d)/, " $1")}
                  <span className="mt-0.5 block text-2xs font-normal text-ink-muted">
                    {(p.officialDimensions.heightMm / 10).toLocaleString("pt-BR")} cm
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="mb-3 text-2xs font-semibold tracking-[0.14em] text-ink-muted uppercase">Cor</legend>
        <div className="grid grid-cols-2 gap-2">
          {product.variants.map((v) => (
            <label
              key={v.id}
              className="relative flex cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-2.5 transition-colors hover:border-ink/40 has-checked:border-ink has-checked:bg-ink/[0.03] has-focus-visible:ring-2 has-focus-visible:ring-ink/40"
            >
              <input
                type="radio"
                name="journey-variant"
                value={v.id}
                checked={config.variantId === v.id}
                onChange={() => setVariant(v.id)}
                className="sr-only"
                data-testid={`variant-${v.id}`}
              />
              <span aria-hidden className="relative block h-8 w-8 shrink-0 rounded-full ring-1 ring-ink/15 ring-inset" style={{ background: v.bodyColor }}>
                {v.lidColor !== v.bodyColor && <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full ring-1 ring-paper" style={{ background: v.lidColor }} />}
              </span>
              <span className="text-sm">{v.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="mt-6 text-2xs text-ink-muted">
        Modelo 3D feito a partir das medidas publicadas ({d.heightMm / 10} × {d.diameterMm / 10} cm) e de fotos do catálogo. Proporções e cores
        aproximadas.
      </p>
    </div>
  );
}

function EngravingStep({ product, artworks, issues }: { product: ProductDefinition; artworks: ArtworkMasks; issues: EngravingIssue[] }) {
  const config = useEngravingStore((s) => s.config);
  const selectedId = useEngravingStore((s) => s.selectedId);
  const canUndo = useEngravingStore((s) => s.past.length > 0);
  const canRedo = useEngravingStore((s) => s.future.length > 0);
  const undo = useEngravingStore((s) => s.undo);
  const redo = useEngravingStore((s) => s.redo);
  const setMaterial = useEngravingStore((s) => s.setMaterial);
  const variant = getVariant(product, config.variantId);
  const selected = config.elements.find((e) => e.id === selectedId);
  const linkBtn = "text-sm text-ink-muted hover:text-ink disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-ink/40";
  return (
    <div>
      <Section
        title="Gravações"
        aside={
          <span className="flex gap-4">
            <button type="button" onClick={undo} disabled={!canUndo} aria-keyshortcuts="Control+Z" data-testid="undo" className={linkBtn}>
              Desfazer
            </button>
            <button type="button" onClick={redo} disabled={!canRedo} aria-keyshortcuts="Control+Shift+Z" data-testid="redo" className={linkBtn}>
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
            Indicado para {variant.name}: {ENGRAVING_FINISHES[variant.defaultEngravingFinish].label.toLowerCase()}.
          </p>
        </Section>
      )}
      <Issues issues={issues} />
    </div>
  );
}

function Issues({ issues }: { issues: EngravingIssue[] }) {
  return (
    <div aria-live="polite" data-testid="engraving-status" data-valid={issues.every((i) => i.severity !== "error")}>
      {issues.length > 0 && (
        <ul className="space-y-1 rounded-md border border-line p-3">
          {issues.map((i) => (
            <li key={`${i.code}-${i.elementId ?? ""}-${i.message}`} className={`text-sm ${i.severity === "error" ? "text-error" : "text-warn"}`} data-issue={i.code}>
              {i.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ReviewStep({
  product,
  artworks,
  issues,
  onApprove,
}: {
  product: ProductDefinition;
  artworks: ArtworkMasks;
  issues: EngravingIssue[];
  onApprove: () => void;
}) {
  const config = useEngravingStore((s) => s.config);
  const snapshots = useViewerStore((s) => s.snapshots);
  const request = useViewerStore((s) => s.snapshotRequest);
  const [agreed, setAgreed] = useState(false);
  const [snapshotTimedOut, setSnapshotTimedOut] = useState(false);
  const { variant, finish, n1 } = summarizeConfig(config, product);
  const rows = config.elements.map((el, i) => summarizeElement(el, i, product, el.artworkId ? artworks.records.get(el.artworkId)?.name : undefined));
  const accessories = resolveAccessories(config.accessories, product.id);
  const fresh = snapshots && snapshots.request === request ? snapshots.images : null;
  const licensedTexts = config.elements.some((e) => e.engravingType === "text" && getFont(e.fontId)?.licensed);

  useEffect(() => {
    const t = setTimeout(() => setSnapshotTimedOut(true), 4000);
    return () => clearTimeout(t);
  }, [request]);

  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight">Revise sua garrafa</h1>
      <p className="mt-1 text-sm text-ink-muted">Confira grafia, tamanho e posição de cada gravação.</p>

      <div className="mt-5 grid grid-cols-4 gap-1.5" data-testid="review-views">
        {fresh
          ? fresh.map((s) => (
              <figure key={s.id} className="rounded-md bg-paper-deep/60">
                {/* eslint-disable-next-line @next/next/no-img-element -- dataURL gerado no navegador */}
                <img src={s.dataUrl} alt={`Garrafa vista de ${s.label.toLowerCase()}`} className="aspect-[1/2.2] w-full object-contain" />
                <figcaption className="pb-1.5 text-center text-2xs text-ink-muted">{s.label}</figcaption>
              </figure>
            ))
          : !snapshotTimedOut &&
            Array.from({ length: 4 }, (_, i) => <div key={i} className="aspect-[1/2.4] animate-pulse rounded-md bg-paper-deep/80 motion-reduce:animate-none" />)}
      </div>

      <dl className="mt-6 divide-y divide-line border-y border-line text-sm">
        <div className="flex justify-between gap-4 py-2.5">
          <dt className="text-ink-muted">Modelo</dt>
          <dd>{product.name}</dd>
        </div>
        <div className="flex justify-between gap-4 py-2.5">
          <dt className="text-ink-muted">Cor</dt>
          <dd>{variant.name}</dd>
        </div>
        <div className="flex justify-between gap-4 py-2.5">
          <dt className="text-ink-muted">Acabamento</dt>
          <dd>{rows.length ? finish : "—"}</dd>
        </div>
        {rows.length === 0 && (
          <div className="py-2.5">
            <dd>Sem gravação: garrafa lisa.</dd>
          </div>
        )}
        {rows.map((r) => (
          <div key={r.index} className="py-2.5" data-testid="review-element">
            <dt className="flex justify-between gap-4">
              <span className="truncate font-medium">{r.content}</span>
              <span className="shrink-0 text-ink-muted">{r.kind}</span>
            </dt>
            <dd className="mt-0.5 text-2xs text-ink-muted">
              {r.font ? `${r.font} · ` : ""}
              {r.sizeMm} · {r.rotation} · {r.side} ({r.degrees}°) · centro a {n1(r.heightMm)} mm da base
            </dd>
          </div>
        ))}
        {accessories.map((a) => (
          <div key={a.def.id} className="flex justify-between gap-4 py-2.5" data-testid="review-accessory">
            <dt>
              {a.def.name}
              {a.color ? ` · ${a.color.name}` : ""}
            </dt>
            <dd className="text-ink-muted">{formatBrl(a.def.priceBrl)}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4">
        <Issues issues={issues} />
      </div>

      <label className="relative mt-5 flex cursor-pointer gap-3 text-sm">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-ink" data-testid="approve-check" />
        <span>
          Conferi textos, grafia e posições. Entendo que a prévia é ilustrativa: cor, brilho e profundidade reais podem variar
          {licensedTexts ? ", e o texto será gravado com a fonte licenciada Britannic Bold" : ""}.
        </span>
      </label>
      <button
        type="button"
        onClick={onApprove}
        disabled={!agreed || hasBlockingIssues(issues)}
        data-testid="approve"
        className="mt-5 w-full rounded-full bg-ink px-6 py-3 text-sm font-medium text-paper transition-opacity disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        Aprovar arte
      </button>
    </div>
  );
}
