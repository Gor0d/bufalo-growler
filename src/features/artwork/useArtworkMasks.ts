"use client";

import { useEffect, useMemo, useState } from "react";
import type { ArtworkSettings, EngravingElement } from "@/features/engraving/schema";
import { ARTWORK_LIMITS, monochrome, toGrayscale } from "./process";
import { loadArtwork, type ArtworkRecord } from "./storage";

interface WorkingCopy {
  record: ArtworkRecord;
  gray: Uint8ClampedArray;
  width: number;
  height: number;
}

type Entry = { status: "loading" } | { status: "missing" } | { status: "ready"; copy: WorkingCopy };

const working = new Map<string, Entry>();
const pending = new Map<string, Promise<void>>();
const masks = new Map<string, HTMLCanvasElement>();

/** Cópia de trabalho recortada na tinta e reduzida; o blob original permanece intacto no IndexedDB. */
async function loadWorkingCopy(id: string): Promise<void> {
  try {
    const record = await loadArtwork(id);
    if (!record) {
      working.set(id, { status: "missing" });
      return;
    }
    const { x, y, w, h } = record.crop;
    const bitmap = await createImageBitmap(record.original, x, y, w, h);
    const scale = Math.min(1, ARTWORK_LIMITS.previewMaxSidePx / Math.max(w, h));
    const cw = Math.max(1, Math.round(w * scale));
    const ch = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(bitmap, 0, 0, cw, ch);
    bitmap.close();
    const { gray } = toGrayscale(ctx.getImageData(0, 0, cw, ch).data, cw * ch);
    working.set(id, { status: "ready", copy: { record, gray, width: cw, height: ch } });
  } catch {
    working.set(id, { status: "missing" });
  }
}

/** Máscara (branco com alfa = gravação) para um conjunto de ajustes; memoizada. */
function maskFor(copy: WorkingCopy, s: ArtworkSettings): HTMLCanvasElement {
  const key = `${copy.record.id}|${s.threshold}|${s.contrast}|${s.invert ? 1 : 0}`;
  const hit = masks.get(key);
  if (hit) return hit;
  const ink = monochrome(copy.gray, s);
  const canvas = document.createElement("canvas");
  canvas.width = copy.width;
  canvas.height = copy.height;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(copy.width, copy.height);
  for (let i = 0; i < ink.length; i++) {
    img.data[i * 4] = 255;
    img.data[i * 4 + 1] = 255;
    img.data[i * 4 + 2] = 255;
    img.data[i * 4 + 3] = ink[i]!;
  }
  ctx.putImageData(img, 0, 0);
  if (masks.size > 24) masks.delete(masks.keys().next().value!);
  masks.set(key, canvas);
  return canvas;
}

export interface ArtworkMasks {
  /** Máscara pronta por id de elemento. */
  byElement: Map<string, HTMLCanvasElement>;
  records: Map<string, ArtworkRecord>;
  /** false somente quando a arte comprovadamente não existe (carregando conta como disponível). */
  hasArtwork: (artworkId: string) => boolean;
  /** Muda quando alguma arte termina de carregar. */
  version: number;
}

export function useArtworkMasks(elements: EngravingElement[]): ArtworkMasks {
  const [version, setVersion] = useState(0);
  const ids = useMemo(
    () => [...new Set(elements.filter((e) => e.engravingType === "image" && e.artworkId).map((e) => e.artworkId!))].sort().join(","),
    [elements],
  );

  useEffect(() => {
    if (!ids) return;
    let alive = true;
    for (const id of ids.split(",")) {
      if (working.has(id) && working.get(id)!.status !== "loading") continue;
      if (!pending.has(id)) {
        working.set(id, { status: "loading" });
        pending.set(id, loadWorkingCopy(id).finally(() => pending.delete(id)));
      }
      void pending.get(id)?.then(() => alive && setVersion((v) => v + 1));
    }
    return () => {
      alive = false;
    };
  }, [ids]);

  return useMemo(() => {
    const byElement = new Map<string, HTMLCanvasElement>();
    const records = new Map<string, ArtworkRecord>();
    for (const el of elements) {
      if (el.engravingType !== "image" || !el.artworkId) continue;
      const entry = working.get(el.artworkId);
      if (entry?.status === "ready") {
        byElement.set(el.id, maskFor(entry.copy, el.artwork));
        records.set(el.artworkId, entry.copy.record);
      }
    }
    return {
      byElement,
      records,
      hasArtwork: (id: string) => working.get(id)?.status !== "missing",
      version,
    };
    // version entra para recalcular quando uma arte termina de carregar.
  }, [elements, version]);
}
