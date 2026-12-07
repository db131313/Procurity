/** IndexedDB store for per-sign logo blobs (cannot live in localStorage). */

const DB_NAME = "procurity.commercial.quote.logos";
const DB_VERSION = 1;
const STORE = "logos";
export const LOGO_IDB_CAP_BYTES = 10 * 1024 * 1024;

export type StoredLogo = {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  blob: Blob;
  savedAt: number;
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("idb open failed"));
  });
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("idb request failed"));
  });
}

export function makeLogoFileId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `logo_${crypto.randomUUID()}`;
  }
  return `logo_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function putLogo(
  id: string,
  file: File | Blob,
  meta: { fileName: string; mimeType: string },
): Promise<StoredLogo> {
  if (file.size > LOGO_IDB_CAP_BYTES) {
    throw new Error("Logo must be 10 MB or smaller");
  }
  const db = await openDb();
  try {
    const record: StoredLogo = {
      id,
      fileName: meta.fileName,
      mimeType: meta.mimeType,
      size: file.size,
      blob: file,
      savedAt: Date.now(),
    };
    const tx = db.transaction(STORE, "readwrite");
    await reqToPromise(tx.objectStore(STORE).put(record));
    return record;
  } finally {
    db.close();
  }
}

export async function getLogo(id: string): Promise<StoredLogo | null> {
  const db = await openDb();
  try {
    const tx = db.transaction(STORE, "readonly");
    const row = await reqToPromise(tx.objectStore(STORE).get(id));
    return (row as StoredLogo | undefined) ?? null;
  } finally {
    db.close();
  }
}

export async function deleteLogo(id: string): Promise<void> {
  const db = await openDb();
  try {
    const tx = db.transaction(STORE, "readwrite");
    await reqToPromise(tx.objectStore(STORE).delete(id));
  } finally {
    db.close();
  }
}

export async function clearAllLogos(): Promise<void> {
  const db = await openDb();
  try {
    const tx = db.transaction(STORE, "readwrite");
    await reqToPromise(tx.objectStore(STORE).clear());
  } finally {
    db.close();
  }
}

export async function logoToFile(stored: StoredLogo): Promise<File> {
  return new File([stored.blob], stored.fileName, {
    type: stored.mimeType || stored.blob.type || "application/octet-stream",
  });
}
