"use client";

import { useEngravingStore } from "@/features/engraving/store";
import { validateEngraving } from "@/features/engraving/validate";
import { KIND_LABEL, accessoriesFor, formatBrl, resolveAccessories, type AccessoryDef } from "@/features/product/accessories";
import type { ProductDefinition } from "@/features/product/types";

export function AccessoriesStep({ product }: { product: ProductDefinition }) {
  const config = useEngravingStore((s) => s.config);
  const selection = config.accessories;
  const setAccessory = useEngravingStore((s) => s.setAccessory);
  const available = accessoriesFor(product.id);
  const chosen = resolveAccessories(selection, product.id);
  const total = chosen.reduce((sum, a) => sum + a.def.priceBrl, 0);
  const covered = validateEngraving(config, product).filter((i) => i.code === "COVERED_BY_ACCESSORY");

  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight">Complete com acessórios</h1>
      <p className="mt-1 text-sm text-ink-muted">Opcional. Os que têm prévia aparecem na garrafa ao lado.</p>

      {available.length === 0 ? (
        <p className="mt-6 text-sm">Nenhum acessório compatível com a {product.name} no protótipo.</p>
      ) : (
        <ul className="mt-5 space-y-3" data-testid="accessory-list">
          {available.map((def) => {
            const sel = selection.find((s) => s.id === def.id);
            return <AccessoryCard key={def.id} def={def} on={Boolean(sel)} colorId={sel?.colorId ?? null} onChange={setAccessory} />;
          })}
        </ul>
      )}

      {covered.length > 0 && (
        <ul className="mt-4 space-y-1 rounded-md border border-line p-3" aria-live="polite" data-testid="accessory-warnings">
          {covered.map((i) => (
            <li key={i.message} className="text-sm text-warn">
              {i.message} Suba a gravação na etapa anterior se quiser que ela apareça inteira.
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 flex items-baseline justify-between border-t border-line pt-4 text-sm" aria-live="polite">
        <span className="text-ink-muted">{chosen.length === 0 ? "Nenhum acessório" : `${chosen.length} acessório${chosen.length > 1 ? "s" : ""}`}</span>
        <span className="font-medium" data-testid="accessories-total">
          {formatBrl(total)}
        </span>
      </div>
      <p className="mt-2 text-2xs text-ink-muted">
        Preços de referência da loja Búfalo Growler, consultados em 04/12/2026. Simulação: nada é adicionado ao carrinho real.
      </p>
    </div>
  );
}

function AccessoryCard({
  def,
  on,
  colorId,
  onChange,
}: {
  def: AccessoryDef;
  on: boolean;
  colorId: string | null;
  onChange: (id: string, on: boolean, colorId?: string | null) => void;
}) {
  const dims = [
    def.dimensions?.heightMm ? `altura ${def.dimensions.heightMm / 10} cm` : null,
    def.dimensions?.diameterMm ? `Ø ${(def.dimensions.diameterMm / 10).toLocaleString("pt-BR")} cm` : null,
  ].filter(Boolean);
  const activeColor = colorId ?? def.colors[0]?.id ?? null;
  return (
    <li className={`rounded-lg border px-4 py-3 transition-colors ${on ? "border-ink bg-ink/[0.02]" : "border-line"}`} data-testid={`accessory-${def.id}`}>
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => onChange(def.id, e.target.checked)}
          className="mt-1 h-4 w-4 shrink-0 accent-ink"
          data-testid={`accessory-toggle-${def.id}`}
        />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="text-sm font-medium">{def.name}</span>
            <span className="shrink-0 text-sm tabular-nums">{formatBrl(def.priceBrl)}</span>
          </span>
          <span className="mt-0.5 block text-2xs text-ink-muted">
            {KIND_LABEL[def.kind]}
            {dims.length ? ` · ${dims.join(" · ")}` : ""} · {def.preview3d ? "prévia em 3D" : "sem prévia 3D"}
          </span>
          <span className="mt-1 block text-sm text-ink-muted">{def.description}</span>
        </span>
      </label>
      {on && def.colors.length > 0 && (
        <fieldset className="mt-3 pl-7">
          <legend className="mb-1.5 text-2xs text-ink-muted">
            Cor: <span className="text-ink">{def.colors.find((c) => c.id === activeColor)?.name}</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {def.colors.map((c) => (
              <label key={c.id} className="relative cursor-pointer" title={c.name}>
                <input
                  type="radio"
                  name={`acc-color-${def.id}`}
                  checked={activeColor === c.id}
                  onChange={() => onChange(def.id, true, c.id)}
                  className="peer sr-only"
                  data-testid={`accessory-color-${def.id}-${c.id}`}
                />
                <span className="sr-only">{c.name}</span>
                <span
                  aria-hidden
                  className="block h-7 w-7 rounded-full ring-1 ring-ink/15 ring-inset outline-offset-2 peer-checked:outline-2 peer-checked:outline-ink peer-focus-visible:outline-2 peer-focus-visible:outline-ink/50"
                  style={{ background: c.hex }}
                />
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </li>
  );
}
