/**
 * Recording Persistence & Crash Safeguards
 * Saves in-flight chunks to IndexedDB to prevent accidental page loss
 * and registers beforeunload confirmation guards.
 */

const DB_NAME = "mimi_recording_guard";
const DB_VERSION = 1;
const STORE_NAME = "active_session";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      return reject(new Error("IndexedDB not supported"));
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveTempChunk(chunkIndex: number, chunk: Blob): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const arrayBuffer = await chunk.arrayBuffer();

    store.put({
      id: `chunk_${chunkIndex}`,
      data: arrayBuffer,
      type: chunk.type,
      timestamp: Date.now(),
    });
  } catch (err) {
    // Non-fatal warning
    console.debug("saveTempChunk ignored or failed:", err);
  }
}

export async function clearTempChunks(): Promise<void> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    store.clear();
  } catch {
    // Ignore cleanup error
  }
}

let beforeUnloadHandler: ((e: BeforeUnloadEvent) => void) | null = null;

export function registerUnloadGuard(): void {
  if (typeof window === "undefined" || beforeUnloadHandler) return;

  beforeUnloadHandler = (e: BeforeUnloadEvent) => {
    e.preventDefault();
    e.returnValue = "正在进行视频录制，离开将丢失当前录制内容，确定离开吗？";
  };

  window.addEventListener("beforeunload", beforeUnloadHandler);
}

export function unregisterUnloadGuard(): void {
  if (typeof window === "undefined" || !beforeUnloadHandler) return;

  window.removeEventListener("beforeunload", beforeUnloadHandler);
  beforeUnloadHandler = null;
}
