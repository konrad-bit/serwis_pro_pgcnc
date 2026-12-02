import { LocalDB } from "../types";

const DB_NAME = "SystemSerwisowyOfflineDB";
const DB_VERSION = 2;

export interface OfflineAction {
  id: string;
  type: "ADD_TICKET" | "UPDATE_TICKET" | "RATE_TICKET";
  payload: any;
  timestamp: number;
}

export function initOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      console.error("[IndexedDB] Error opening database");
      reject(request.error);
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onupgradeneeded = (event: any) => {
      const db = event.target.result;
      
      // Store for caching entire state
      if (!db.objectStoreNames.contains("state")) {
        db.createObjectStore("state", { keyPath: "key" });
      }

      // Store for offline operations queue
      if (!db.objectStoreNames.contains("queue")) {
        db.createObjectStore("queue", { keyPath: "id" });
      }
    };
  });
}

export async function getOfflineState(): Promise<Partial<LocalDB> | null> {
  try {
    const db = await initOfflineDb();
    return new Promise((resolve) => {
      const tx = db.transaction("state", "readonly");
      const store = tx.objectStore("state");
      const request = store.get("latest_state");

      request.onsuccess = () => {
        if (request.result) {
          resolve(request.result.data);
        } else {
          resolve(null);
        }
      };

      request.onerror = () => {
        console.error("[IndexedDB] Error fetching offline state");
        resolve(null);
      };
    });
  } catch (err) {
    console.error("[IndexedDB] Failed to get offline state:", err);
    return null;
  }
}

export async function saveOfflineState(state: LocalDB): Promise<void> {
  try {
    const db = await initOfflineDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("state", "readwrite");
      const store = tx.objectStore("state");
      const request = store.put({ key: "latest_state", data: state, updatedAt: Date.now() });

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        console.error("[IndexedDB] Error saving offline state");
        reject(request.error);
      };
    });
  } catch (err) {
    console.error("[IndexedDB] Failed to save offline state:", err);
  }
}

export async function queueOfflineAction(type: OfflineAction["type"], payload: any): Promise<OfflineAction> {
  const action: OfflineAction = {
    id: `offline_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    type,
    payload,
    timestamp: Date.now(),
  };

  try {
    const db = await initOfflineDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("queue", "readwrite");
      const store = tx.objectStore("queue");
      const request = store.put(action);

      request.onsuccess = () => {
        console.log(`[IndexedDB] Queued offline action: ${type}`, action);
        resolve(action);
      };

      request.onerror = () => {
        console.error("[IndexedDB] Error queuing action");
        reject(request.error);
      };
    });
  } catch (err) {
    console.error("[IndexedDB] Failed to queue offline action:", err);
    return action;
  }
}

export async function getOfflineQueue(): Promise<OfflineAction[]> {
  try {
    const db = await initOfflineDb();
    return new Promise((resolve) => {
      const tx = db.transaction("queue", "readonly");
      const store = tx.objectStore("queue");
      const request = store.getAll();

      request.onsuccess = () => {
        resolve(request.result || []);
      };

      request.onerror = () => {
        console.error("[IndexedDB] Error getting offline queue");
        resolve([]);
      };
    });
  } catch (err) {
    console.error("[IndexedDB] Failed to get offline queue:", err);
    return [];
  }
}

export async function removeOfflineAction(id: string): Promise<void> {
  try {
    const db = await initOfflineDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("queue", "readwrite");
      const store = tx.objectStore("queue");
      const request = store.delete(id);

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        console.error("[IndexedDB] Error removing action from queue");
        reject(request.error);
      };
    });
  } catch (err) {
    console.error("[IndexedDB] Failed to remove offline action:", err);
  }
}

export async function clearOfflineQueue(): Promise<void> {
  try {
    const db = await initOfflineDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("queue", "readwrite");
      const store = tx.objectStore("queue");
      const request = store.clear();

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        console.error("[IndexedDB] Error clearing offline queue");
        reject(request.error);
      };
    });
  } catch (err) {
    console.error("[IndexedDB] Failed to clear offline queue:", err);
  }
}
