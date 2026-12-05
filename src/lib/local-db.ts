/**
 * JayaKumar Bill — device-local database.
 *
 * Business records stay in this browser's IndexedDB. This module does not
 * connect to Supabase or any cloud database. Google Drive backup is a
 * separate, explicit backup/restore layer.
 */

export const LOCAL_DB_NAME = "jayakumar-bill";
export const LOCAL_DB_VERSION = 1;

export const STORE_NAMES = [
  "shops",
  "products",
  "customers",
  "suppliers",
  "invoices",
  "invoiceItems",
  "expenses",
  "settings",
  "auditLogs",
] as const;

export type StoreName = (typeof STORE_NAMES)[number];

export interface LocalRecord {
  id: string;
  shopId: string;
  createdAt: string;
  updatedAt: string;
  [field: string]: unknown;
}

interface LocalSetting {
  id: string;
  value: unknown;
  updatedAt: string;
}

let databasePromise: Promise<IDBDatabase> | undefined;

function assertBrowserDatabase(): IDBFactory {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    throw new Error("Local database is available only in a supported browser.");
  }
  return window.indexedDB;
}

function openDatabase(): Promise<IDBDatabase> {
  if (databasePromise) return databasePromise;

  const factory = assertBrowserDatabase();
  databasePromise = new Promise((resolve, reject) => {
    const request = factory.open(LOCAL_DB_NAME, LOCAL_DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      for (const storeName of STORE_NAMES) {
        if (!db.objectStoreNames.contains(storeName)) {
          const store = db.createObjectStore(storeName, { keyPath: "id" });
          store.createIndex("by-shop", "shopId", { unique: false });
          store.createIndex("by-updated", "updatedAt", { unique: false });
        }
      }

      if (!db.objectStoreNames.contains("appMeta")) {
        db.createObjectStore("appMeta", { keyPath: "id" });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        databasePromise = undefined;
      };
      resolve(db);
    };

    request.onerror = () => {
      databasePromise = undefined;
      reject(request.error ?? new Error("Could not open the local database."));
    };

    request.onblocked = () => {
      databasePromise = undefined;
      reject(new Error("Database upgrade is blocked. Close other JayaKumar Bill tabs and try again."));
    };
  });

  return databasePromise;
}

function runRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Local database request failed."));
  });
}

export async function getLocalDatabase(): Promise<IDBDatabase> {
  return openDatabase();
}

export async function getRecord<T extends LocalRecord>(
  storeName: StoreName,
  id: string,
): Promise<T | undefined> {
  const db = await openDatabase();
  const transaction = db.transaction(storeName, "readonly");
  return (await runRequest(transaction.objectStore(storeName).get(id))) as T | undefined;
}

export async function getRecordsForShop<T extends LocalRecord>(
  storeName: StoreName,
  shopId: string,
): Promise<T[]> {
  if (!shopId.trim()) throw new Error("A shop ID is required.");
  const db = await openDatabase();
  const transaction = db.transaction(storeName, "readonly");
  const index = transaction.objectStore(storeName).index("by-shop");
  return (await runRequest(index.getAll(IDBKeyRange.only(shopId)))) as T[];
}

export async function saveRecord<T extends LocalRecord>(
  storeName: StoreName,
  record: T,
): Promise<T> {
  if (!record.id.trim() || !record.shopId.trim()) {
    throw new Error("Every business record must have an ID and shop ID.");
  }
  const db = await openDatabase();
  const transaction = db.transaction(storeName, "readwrite");
  await runRequest(transaction.objectStore(storeName).put(record));
  return record;
}

export async function saveRecords<T extends LocalRecord>(
  storeName: StoreName,
  records: T[],
): Promise<void> {
  if (records.some((record) => !record.id.trim() || !record.shopId.trim())) {
    throw new Error("Every business record must have an ID and shop ID.");
  }
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(storeName, "readwrite");
    const store = transaction.objectStore(storeName);
    for (const record of records) store.put(record);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Could not save records."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Saving records was cancelled."));
  });
}

export async function deleteRecord(storeName: StoreName, id: string): Promise<void> {
  const db = await openDatabase();
  const transaction = db.transaction(storeName, "readwrite");
  await runRequest(transaction.objectStore(storeName).delete(id));
}

export async function getLocalSetting<T>(id: string): Promise<T | undefined> {
  const db = await openDatabase();
  const transaction = db.transaction("appMeta", "readonly");
  const setting = (await runRequest(transaction.objectStore("appMeta").get(id))) as
    | LocalSetting
    | undefined;
  return setting?.value as T | undefined;
}

export async function saveLocalSetting<T>(id: string, value: T): Promise<void> {
  const db = await openDatabase();
  const transaction = db.transaction("appMeta", "readwrite");
  await runRequest(
    transaction.objectStore("appMeta").put({
      id,
      value,
      updatedAt: new Date().toISOString(),
    } satisfies LocalSetting),
  );
}

export function createLocalRecord<T extends Record<string, unknown>>(
  shopId: string,
  fields: T,
): T & LocalRecord {
  if (!shopId.trim()) throw new Error("A shop ID is required.");
  const now = new Date().toISOString();
  return {
    ...fields,
    id: typeof fields.id === "string" && fields.id ? fields.id : crypto.randomUUID(),
    shopId,
    createdAt: typeof fields.createdAt === "string" ? fields.createdAt : now,
    updatedAt: now,
  } as T & LocalRecord;
}

/**
 * Deletes one shop's records only. This is intentionally explicit and should
 * be called only after a separate confirmation flow in the UI.
 */
export async function deleteShopRecords(shopId: string): Promise<void> {
  if (!shopId.trim()) throw new Error("A shop ID is required.");
  const db = await openDatabase();

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction([...STORE_NAMES], "readwrite");
    for (const storeName of STORE_NAMES) {
      const store = transaction.objectStore(storeName);
      const request = store.index("by-shop").openKeyCursor(IDBKeyRange.only(shopId));
      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor) {
          store.delete(cursor.primaryKey);
          cursor.continue();
        }
      };
    }
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Could not delete shop records."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Shop data deletion was cancelled."));
  });
}
