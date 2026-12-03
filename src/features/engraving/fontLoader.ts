import { cssFontStack, type EngravingFont } from "./fonts";

export interface LoadedFont {
  fontId: string;
  css: (sizePx: number) => string;
  /** true quando a fonte licenciada não está no dispositivo e a prévia usa a aproximação. */
  usingFallback: boolean;
}

const cache = new Map<string, Promise<LoadedFont>>();

/** Uma família está instalada localmente se mudar a métrica em relação a dois genéricos diferentes. */
function isLocalFamilyAvailable(family: string): boolean {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return false;
  const sample = "BritannicWgq 0123";
  return ["monospace", "serif"].some((generic) => {
    ctx.font = `72px ${generic}`;
    const base = ctx.measureText(sample).width;
    ctx.font = `72px "${family}", ${generic}`;
    return Math.abs(ctx.measureText(sample).width - base) > 0.5;
  });
}

async function loadFace(family: string, weight: number, timeoutMs = 4000): Promise<boolean> {
  const probe = `${weight} 64px "${family}"`;
  try {
    const result = await Promise.race([
      document.fonts.load(probe),
      new Promise<FontFace[]>((resolve) => setTimeout(() => resolve([]), timeoutMs)),
    ]);
    return result.length > 0 || document.fonts.check(probe);
  } catch {
    return false;
  }
}

export function loadEngravingFont(font: EngravingFont): Promise<LoadedFont> {
  const cached = cache.get(font.id);
  if (cached) return cached;
  const promise = (async () => {
    let usingFallback = false;
    if (font.licensed) {
      usingFallback = !isLocalFamilyAvailable(font.family);
    }
    const family = usingFallback && font.fallbackFamily ? font.fallbackFamily : font.family;
    await loadFace(family, font.weight);
    const stack = cssFontStack(font, usingFallback);
    return { fontId: font.id, usingFallback, css: (size: number) => `${font.weight} ${size.toFixed(2)}px ${stack}` };
  })();
  cache.set(font.id, promise);
  return promise;
}
