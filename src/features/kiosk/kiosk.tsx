"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { clearArtworks } from "@/features/artwork/storage";
import { createDefaultConfig } from "@/features/engraving/defaults";
import { STORAGE_KEY, useEngravingStore } from "@/features/engraving/store";
import { DEFAULT_PRODUCT_ID, getProduct } from "@/features/product/catalog";

/**
 * Modo quiosque (totem na loja): ?modo=quiosque liga, ?modo=normal desliga; fica lembrado na sessão da aba.
 * No quiosque a jornada não oferece downloads e, depois de um tempo parado, apaga o que o cliente fez
 * (nome, imagens, aprovação) e volta para o início — o próximo cliente não vê dados do anterior.
 */
const KEY = "bufalo.modo";
export const KIOSK_IDLE_MS = 90_000;
export const KIOSK_COUNTDOWN_S = 20;

function readKiosk(): boolean {
  try {
    const m = new URLSearchParams(window.location.search).get("modo");
    if (m === "quiosque") sessionStorage.setItem(KEY, "quiosque");
    else if (m === "normal") sessionStorage.removeItem(KEY);
    return sessionStorage.getItem(KEY) === "quiosque";
  } catch {
    return false;
  }
}
const noop = () => () => {};

export function useKiosk(): boolean {
  return useSyncExternalStore(noop, readKiosk, () => false);
}

/** Apaga tudo o que o cliente fez neste aparelho. */
export async function endCustomerSession(): Promise<void> {
  useEngravingStore.setState({
    config: createDefaultConfig(getProduct(DEFAULT_PRODUCT_ID)),
    selectedId: "el-name",
    past: [],
    future: [],
    lastEdit: null,
    gesture: false,
  });
  try {
    localStorage.removeItem(STORAGE_KEY);
    await clearArtworks();
  } catch {
    // Armazenamento indisponível: nada a apagar.
  }
}

/** Aviso de inatividade com contagem regressiva; ao fim, encerra o atendimento e volta para o início. */
export function KioskIdle({ idleMs = KIOSK_IDLE_MS, countdownS = KIOSK_COUNTDOWN_S }: { idleMs?: number; countdownS?: number }) {
  const kiosk = useKiosk();
  const router = useRouter();
  const [remaining, setRemaining] = useState<number | null>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!kiosk) return;
    let idleTimer = 0;
    let tick = 0;
    const finish = () => {
      window.clearInterval(tick);
      void endCustomerSession().then(() => router.push("/"));
    };
    const arm = () => {
      window.clearTimeout(idleTimer);
      window.clearInterval(tick);
      setRemaining(null);
      idleTimer = window.setTimeout(() => {
        let left = countdownS;
        setRemaining(left);
        tick = window.setInterval(() => {
          left -= 1;
          if (left <= 0) finish();
          else setRemaining(left);
        }, 1000);
      }, idleMs);
    };
    const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, arm, { passive: true }));
    arm();
    return () => {
      window.clearTimeout(idleTimer);
      window.clearInterval(tick);
      events.forEach((e) => window.removeEventListener(e, arm));
    };
  }, [kiosk, idleMs, countdownS, router]);

  useEffect(() => {
    if (remaining !== null) button.current?.focus();
  }, [remaining]);

  if (!kiosk || remaining === null) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-6 print:hidden" data-testid="kiosk-idle">
      <div role="alertdialog" aria-modal="true" aria-labelledby="kiosk-idle-title" aria-describedby="kiosk-idle-desc" className="w-full max-w-sm rounded-xl bg-paper p-6 text-center shadow-xl">
        <h2 id="kiosk-idle-title" className="text-xl font-semibold tracking-tight">
          Ainda está aí?
        </h2>
        <p id="kiosk-idle-desc" className="mt-2 text-sm text-ink-muted" aria-live="polite">
          Por privacidade, sua garrafa será apagada em {remaining} s.
        </p>
        <button ref={button} type="button" className="mt-5 w-full rounded-full bg-ink px-6 py-3 text-sm font-medium text-paper">
          Continuar personalizando
        </button>
      </div>
    </div>
  );
}
