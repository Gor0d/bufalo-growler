/** Detecta WebGL utilizável (WebGL2 preferido). Executar apenas no cliente. */
export function detectWebGL(): "webgl2" | "webgl" | null {
  try {
    const canvas = document.createElement("canvas");
    if (canvas.getContext("webgl2")) return "webgl2";
    if (canvas.getContext("webgl") || canvas.getContext("experimental-webgl")) return "webgl";
  } catch {
    // Alguns navegadores lançam exceção quando a GPU está bloqueada.
  }
  return null;
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
