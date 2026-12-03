import { DEFAULT_ARTWORK_SETTINGS } from "@/features/engraving/schema";
import {
  ARTWORK_LIMITS,
  borderIsDark,
  checkDimensions,
  checkFileBasics,
  coverageProblems,
  inkBounds,
  inkCoverage,
  monochrome,
  sniffImageType,
  toGrayscale,
  type UploadProblem,
} from "./process";
import { newArtworkId, saveArtwork, type ArtworkRecord } from "./storage";

export interface ImportResult {
  record: ArtworkRecord | null;
  /** Proporção altura/largura do recorte. */
  aspect: number;
  suggestInvert: boolean;
  problems: UploadProblem[];
}

/** Decodifica numa cópia de trabalho reduzida (o original não é tocado). */
export async function decodeWorkingCopy(blob: Blob, maxSide: number = ARTWORK_LIMITS.previewMaxSidePx) {
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas 2D indisponível");
  ctx.drawImage(bitmap, 0, 0, w, h);
  const original = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return { rgba: ctx.getImageData(0, 0, w, h).data, width: w, height: h, scale, original };
}

/**
 * Valida e importa um PNG/JPEG: tipo real pelos bytes, tamanho, decodificação, dimensões e conteúdo.
 * Só grava no armazenamento se não houver erro.
 */
export async function importArtworkFile(file: File): Promise<ImportResult> {
  const fail = (problems: UploadProblem[]): ImportResult => ({ record: null, aspect: 1, suggestInvert: false, problems });
  const head = new Uint8Array(await file.slice(0, 512).arrayBuffer());
  const type = sniffImageType(head);
  const basics = checkFileBasics(type, file.size);
  if (basics.some((p) => p.severity === "error")) return fail(basics);

  let decoded: Awaited<ReturnType<typeof decodeWorkingCopy>>;
  try {
    decoded = await decodeWorkingCopy(file);
  } catch {
    return fail([{ severity: "error", message: "Não foi possível ler a imagem. O arquivo pode estar corrompido." }]);
  }
  const dims = checkDimensions(decoded.original.width, decoded.original.height);
  if (dims.some((p) => p.severity === "error")) return fail(dims);

  const { gray, suggestInvert: alphaInvert } = toGrayscale(decoded.rgba, decoded.width * decoded.height);
  const suggestInvert = alphaInvert || borderIsDark(gray, decoded.width, decoded.height);
  const ink = monochrome(gray, { ...DEFAULT_ARTWORK_SETTINGS, invert: suggestInvert });
  const coverage = coverageProblems(inkCoverage(ink));
  if (coverage.some((p) => p.severity === "error")) return fail(coverage);
  const bounds = inkBounds(ink, decoded.width, decoded.height) ?? { x: 0, y: 0, w: decoded.width, h: decoded.height };
  // Recorte em coordenadas do original, com 1 px de folga.
  const s = 1 / decoded.scale;
  const crop = {
    x: Math.max(0, Math.floor((bounds.x - 1) * s)),
    y: Math.max(0, Math.floor((bounds.y - 1) * s)),
    w: Math.min(decoded.original.width, Math.ceil((bounds.w + 2) * s)),
    h: Math.min(decoded.original.height, Math.ceil((bounds.h + 2) * s)),
  };
  crop.w = Math.min(crop.w, decoded.original.width - crop.x);
  crop.h = Math.min(crop.h, decoded.original.height - crop.y);

  const record: ArtworkRecord = {
    id: newArtworkId(),
    name: file.name.slice(0, 120),
    mime: type === "png" ? "image/png" : "image/jpeg",
    bytes: file.size,
    width: decoded.original.width,
    height: decoded.original.height,
    crop,
    original: file,
    createdAt: new Date().toISOString(),
  };
  await saveArtwork(record);
  return { record, aspect: crop.h / crop.w, suggestInvert, problems: [...basics, ...dims, ...coverage] };
}
