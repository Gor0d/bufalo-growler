/**
 * Armazenamento local das artes enviadas (IndexedDB). O arquivo original é guardado byte a byte,
 * sem reprocessamento; a conversão monocromática acontece sobre uma cópia de trabalho.
 * Na POC tudo fica no navegador; a ficha técnica/produção usará o mesmo registro via Supabase.
 */
export interface ArtworkRecord {
  id: string;
  name: string;
  mime: "image/png" | "image/jpeg";
  bytes: number;
  width: number;
  height: number;
  /** Recorte da tinta no original (px), calculado no envio com os ajustes padrão. */
  crop: { x: number; y: number; w: number; h: number };
  original: Blob;
  createdAt: string;
}

const DB_NAME = "bufalo-artworks";
const STORE = "artworks";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export function saveArtwork(record: ArtworkRecord): Promise<IDBValidKey> {
  return tx("readwrite", (s) => s.put(record));
}

export function loadArtwork(id: string): Promise<ArtworkRecord | undefined> {
  return tx("readonly", (s) => s.get(id) as IDBRequest<ArtworkRecord | undefined>);
}

export function newArtworkId(): string {
  return `art-${(globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)).slice(0, 16)}`;
}

/** Apaga todas as artes guardadas neste navegador (fim de atendimento no quiosque). */
export function clearArtworks(): Promise<undefined> {
  return tx("readwrite", (s) => s.clear() as IDBRequest<undefined>);
}
