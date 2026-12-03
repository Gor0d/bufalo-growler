import { BufferAttribute, BufferGeometry } from "three";
import type { ProfilePoint } from "@/features/product/types";

export interface LatheOptions {
  /** Segmentos ao redor do eixo. */
  radialSegments: number;
  /** Altura (mm) que corresponde a v = 1. v = y / uvHeightMm (mapeamento métrico, não por índice). */
  uvHeightMm: number;
}

/**
 * Superfície de revolução com UV métrico:
 * - u = fração da volta; u = 0.5 fica no centro frontal (+Z), costura na traseira (u = 0/1).
 * - v = altura / uvHeightMm, então 1 mm vertical tem o mesmo tamanho em qualquer ponto do corpo.
 * - Normais analíticas a partir da tangente do perfil (sem vinco na costura).
 *
 * Diferente do LatheGeometry do three, cujo v é o índice do ponto (distorce a arte
 * quando os pontos do perfil não são equidistantes).
 */
export function buildLatheGeometry(profile: ProfilePoint[], opts: LatheOptions): BufferGeometry {
  const n = profile.length;
  if (n < 2) throw new Error("Perfil precisa de ao menos 2 pontos");
  const cols = opts.radialSegments + 1;
  const positions = new Float32Array(cols * n * 3);
  const normals = new Float32Array(cols * n * 3);
  const uvs = new Float32Array(cols * n * 2);

  const profileNormals = computeProfileNormals(profile);

  for (let i = 0; i < cols; i++) {
    const u = i / opts.radialSegments;
    const phi = 2 * Math.PI * (u - 0.5);
    const s = Math.sin(phi);
    const c = Math.cos(phi);
    for (let j = 0; j < n; j++) {
      const p = profile[j]!;
      const pn = profileNormals[j]!;
      const k = i * n + j;
      positions[k * 3] = p.r * s;
      positions[k * 3 + 1] = p.y;
      positions[k * 3 + 2] = p.r * c;
      normals[k * 3] = pn.r * s;
      normals[k * 3 + 1] = pn.y;
      normals[k * 3 + 2] = pn.r * c;
      uvs[k * 2] = u;
      uvs[k * 2 + 1] = p.y / opts.uvHeightMm;
    }
  }

  const indexCount = opts.radialSegments * (n - 1) * 6;
  const index = cols * n > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
  let t = 0;
  for (let i = 0; i < opts.radialSegments; i++) {
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j;
      const b = (i + 1) * n + j;
      const cc = (i + 1) * n + j + 1;
      const d = i * n + j + 1;
      // Ordem anti-horária vista de fora (u cresce para +X na frente, y para +Y).
      index[t++] = a;
      index[t++] = b;
      index[t++] = d;
      index[t++] = b;
      index[t++] = cc;
      index[t++] = d;
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(positions, 3));
  geo.setAttribute("normal", new BufferAttribute(normals, 3));
  geo.setAttribute("uv", new BufferAttribute(uvs, 2));
  geo.setIndex(new BufferAttribute(index, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/** Normal 2D para fora de um perfil percorrido de baixo para cima: n = (dy, -dr). */
export function computeProfileNormals(profile: ProfilePoint[]): ProfilePoint[] {
  return profile.map((p, j) => {
    // Pontos no eixo: normal puramente vertical (evita leque torto no polo).
    const prev = profile[Math.max(0, j - 1)]!;
    const next = profile[Math.min(profile.length - 1, j + 1)]!;
    const dr = next.r - prev.r;
    const dy = next.y - prev.y;
    let nr = dy;
    let ny = -dr;
    if (p.r < 1e-6) {
      nr = 0;
      ny = Math.sign(ny) || 1;
    }
    const len = Math.hypot(nr, ny) || 1;
    return { r: nr / len, y: ny / len };
  });
}
