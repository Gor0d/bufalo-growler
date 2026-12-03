"use client";

import { useEffect, useRef } from "react";
import type { EngravingMaterial } from "@/features/engraving/schema";
import type { EngravingSurface } from "@/features/engraving/useEngravingSurface";
import type { ProductDefinition, ProductVariant, ProfilePoint } from "@/features/product/types";
import { ENGRAVING_FINISHES } from "@/features/engraving/finishes";

export interface Fallback2DProps {
  product: ProductDefinition;
  variant: ProductVariant;
  surface: EngravingSurface | null;
  surfaceVersion: number;
  engravingMaterial: EngravingMaterial;
  /** Arco (mm) que fica de frente para o observador; permite ver as costas. */
  centerXMm: number;
  reason: string;
}

function silhouette(ctx: CanvasRenderingContext2D, profile: ProfilePoint[], toX: (r: number) => number, toY: (y: number) => number, axisX: number) {
  ctx.beginPath();
  profile.forEach((p, i) => (i === 0 ? ctx.moveTo(axisX + toX(p.r), toY(p.y)) : ctx.lineTo(axisX + toX(p.r), toY(p.y))));
  for (let i = profile.length - 1; i >= 0; i--) ctx.lineTo(axisX - toX(profile[i]!.r), toY(profile[i]!.y));
  ctx.closePath();
}

/** Sombreamento de cilindro (luz pela esquerda), aplicado sobre a forma já preenchida. */
function shade(ctx: CanvasRenderingContext2D, axisX: number, halfW: number, top: number, bottom: number) {
  const g = ctx.createLinearGradient(axisX - halfW, 0, axisX + halfW, 0);
  g.addColorStop(0, "rgba(0,0,0,0.28)");
  g.addColorStop(0.28, "rgba(255,255,255,0.16)");
  g.addColorStop(0.42, "rgba(255,255,255,0.05)");
  g.addColorStop(0.8, "rgba(0,0,0,0.12)");
  g.addColorStop(1, "rgba(0,0,0,0.34)");
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = g;
  ctx.fillRect(axisX - halfW, top, halfW * 2, bottom - top);
  ctx.restore();
}

/**
 * Projeta a face frontal da máscara desenvolvida sobre a silhueta: cada coluna da tela
 * corresponde ao arco s = R·asin(x/R), então a arte comprime nas bordas como no objeto real.
 */
function projectMask(src: HTMLCanvasElement, surface: EngravingSurface, color: string, scale: number, radiusMm: number, centerXMm: number): HTMLCanvasElement {
  const m = surface.mapping;
  const out = document.createElement("canvas");
  out.width = Math.ceil(radiusMm * 2 * scale);
  out.height = Math.ceil(m.textureHeightMm * scale);
  const ctx = out.getContext("2d");
  if (!ctx) return out;
  for (let px = 0; px < out.width; px++) {
    const xMm = (px + 0.5) / scale - radiusMm;
    const ratio = Math.max(-1, Math.min(1, xMm / radiusMm));
    const sMm = radiusMm * Math.asin(ratio);
    const srcX = (((m.circumferenceMm / 2 + centerXMm + sMm) * m.pxPerMm) % m.widthPx + m.widthPx) % m.widthPx;
    const srcW = Math.max(1, (m.pxPerMm / scale) / Math.max(0.15, Math.sqrt(1 - ratio * ratio)));
    ctx.drawImage(src, srcX, 0, srcW, src.height, px, 0, 1, out.height);
  }
  // Máscara em luminância → alfa tingido.
  const img = ctx.getImageData(0, 0, out.width, out.height);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)) as [number, number, number];
  for (let i = 0; i < img.data.length; i += 4) {
    const a = img.data[i]!;
    img.data[i] = r;
    img.data[i + 1] = g;
    img.data[i + 2] = b;
    img.data[i + 3] = a;
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

export function Fallback2D({ product, variant, surface, surfaceVersion, engravingMaterial, centerXMm, reason }: Fallback2DProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const H = product.officialDimensions.heightMm;
      const scale = Math.min((canvas.height * 0.86) / H, (canvas.width * 0.8) / product.officialDimensions.diameterMm);
      const axisX = canvas.width / 2;
      const baseY = canvas.height * 0.93;
      const toX = (r: number) => r * scale;
      const toY = (y: number) => baseY - y * scale;

      // Sombra de contato.
      ctx.save();
      ctx.fillStyle = "rgba(40,30,25,0.16)";
      ctx.beginPath();
      ctx.ellipse(axisX, baseY, 40 * scale, 4 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const R = product.engraving.referenceRadiusMm;
      // Corpo + gravação + logo num buffer próprio para o sombreamento não vazar.
      const layer = document.createElement("canvas");
      layer.width = canvas.width;
      layer.height = canvas.height;
      const lctx = layer.getContext("2d");
      if (!lctx) return;
      silhouette(lctx, product.profiles.body, toX, toY, axisX);
      lctx.fillStyle = variant.bodyColor;
      lctx.fill();
      if (surface) {
        lctx.save();
        lctx.globalCompositeOperation = "source-atop";
        const logo = projectMask(surface.logo, surface, variant.logoColor, scale, R, centerXMm);
        const mask = projectMask(surface.mask, surface, ENGRAVING_FINISHES[engravingMaterial].color, scale, R, centerXMm);
        const top = toY(surface.mapping.textureHeightMm);
        lctx.drawImage(logo, axisX - R * scale, top);
        lctx.drawImage(mask, axisX - R * scale, top);
        lctx.restore();
      }
      shade(lctx, axisX, 35 * scale, toY(H), baseY);
      ctx.drawImage(layer, 0, 0);

      for (const [profile, color] of [
        [product.profiles.seal, "#141414"],
        [product.profiles.lid, variant.lidColor],
      ] as const) {
        lctx.clearRect(0, 0, layer.width, layer.height);
        silhouette(lctx, profile, toX, toY, axisX);
        lctx.fillStyle = color;
        lctx.fill();
        shade(lctx, axisX, 23 * scale, toY(H), baseY);
        ctx.drawImage(layer, 0, 0);
      }
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [product, variant, surface, surfaceVersion, engravingMaterial, centerXMm]);

  return (
    <div className="relative h-full w-full" data-testid="viewer-fallback">
      <canvas ref={ref} className="h-full w-full" role="img" aria-label={`Prévia 2D da ${product.name} na cor ${variant.name}`} />
      <p className="absolute inset-x-0 bottom-1 text-center text-2xs text-ink-muted">{reason}</p>
    </div>
  );
}
