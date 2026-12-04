"use client";

import { useState } from "react";
import { ENGRAVING_ICONS, ICON_CATEGORIES, ICON_VIEWBOX, getIcon, type IconCategoryId } from "@/features/engraving/icons";

/** Desenho do ícone (caminho próprio do projeto). */
export function IconGlyph({ id, className }: { id: string | null; className?: string }) {
  const icon = getIcon(id);
  return (
    <svg viewBox={`0 0 ${ICON_VIEWBOX} ${ICON_VIEWBOX}`} className={className} aria-hidden fill="currentColor">
      {icon && <path d={icon.path} />}
    </svg>
  );
}

/** Galeria por categoria. Os ícones são gravados em uma cor só, como qualquer gravação a laser. */
export function IconGallery({ selectedId, onPick, disabled = false }: { selectedId?: string | null; onPick: (id: string) => void; disabled?: boolean }) {
  const [category, setCategory] = useState<IconCategoryId>(getIcon(selectedId)?.category ?? ICON_CATEGORIES[0].id);
  const icons = ENGRAVING_ICONS.filter((i) => i.category === category);
  return (
    <div data-testid="icon-gallery">
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-2" role="tablist" aria-label="Categorias de ícones">
        {ICON_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={c.id === category}
            onClick={() => setCategory(c.id)}
            data-testid={`icon-category-${c.id}`}
            className={`shrink-0 rounded-full border px-3 py-1 text-2xs transition-colors focus-visible:outline-2 focus-visible:outline-ink/40 ${
              c.id === category ? "border-ink bg-ink text-paper" : "border-line hover:border-ink/40"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <ul className="grid grid-cols-6 gap-1.5" role="tabpanel">
        {icons.map((i) => (
          <li key={i.id}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(i.id)}
              aria-label={i.label}
              aria-pressed={selectedId ? i.id === selectedId : undefined}
              title={i.label}
              data-testid={`icon-${i.id}`}
              className={`flex aspect-square w-full items-center justify-center rounded-md border transition-colors disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-ink/40 ${
                i.id === selectedId ? "border-ink bg-ink/[0.06]" : "border-line hover:border-ink/40"
              }`}
            >
              <IconGlyph id={i.id} className="h-3/5 w-3/5" />
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-2xs text-ink-muted">Ícones Phosphor (licença MIT). Gravados em uma cor só, como o resto da arte.</p>
    </div>
  );
}
