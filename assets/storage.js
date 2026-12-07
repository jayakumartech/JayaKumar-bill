(function (global) {
  'use strict';

  const DB_NAME = 'jayakumar_bill_local';
  const DB_VERSION = 1;
  const STORE_NAME = 'appState';
  const RECORD_ID = 'workspace';
  const LEGACY_KEY = 'jayakumar_bill_v1';

  function blankState() {
    return {
      settings: { name: 'என் கடை', phone: '', address: '' },
      products: [],
      customers: [],
      invoices: []
    };
  }

  function validateState(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('Stored workspace is not a valid object.');
    }
    if (!value.settings || typeof value.settings !== 'object' || Array.isArray(value.settings) ||
        !Array.isArray(value.products) ||
        !Array.isArray(value.customers) ||
        !Array.isArray(value.invoices)) {
      throw new Error('Stored workspace is missing required data sections.');
    }
    for (const section of ['products', 'customers', 'invoices']) {
      if (value[section].some(item => !item || typeof item !== 'object' || Array.isArray(item))) {
        throw new Error('Stored workspace contains an invalid ' + section + ' record.');
      }
    }
    return value;
  }

  function openDatabase() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error('IndexedDB is not available in this browser.'));
        return;
      }
      let request;
      try {
        request = global.indexedDB.open(DB_NAME, DB_VERSION);
      } catch (error) {
        reject(error);
        return;
      }
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      request.onerror = () => reject(request.error || new Error('Could not open local database.'));
      request.onblocked = () => reject(new Error('Local database upgrade is blocked by another open tab.'));
    });
  }

  function readRecord(db) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).get(RECORD_ID);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error('Could not read local data.'));
      tx.onabort = () => reject(tx.error || new Error('Local read transaction aborted.'));
    });
  }

  async function migrateLegacyIfNeeded(db) {
    // A committed IndexedDB workspace is authoritative; never let a stale legacy key replace it.
    const currentRecord = await readRecord(db);
    if (currentRecord) return;

    let legacyText = null;
    try {
      legacyText = global.localStorage.getItem(LEGACY_KEY);
    } catch (error) {
      throw new Error('Cannot read the existing browser data. Allow site storage and retry.');
    }

    let legacyData = null;
    if (legacyText !== null) {
      try {
        legacyData = validateState(JSON.parse(legacyText));
      } catch (error) {
        throw new Error('Existing browser data could not be validated. It has been preserved; do not clear browser data.');
      }
    }

    await new Promise((resolve, reject) => {
      let tx;
      try {
        tx = db.transaction(STORE_NAME, 'readwrite');
      } catch (error) {
        reject(error);
        return;
      }
      const store = tx.objectStore(STORE_NAME);
      const request = store.get(RECORD_ID);
      request.onsuccess = () => {
        if (!request.result) {
          store.put({
            id: RECORD_ID,
            schemaVersion: 1,
            updatedAt: new Date().toISOString(),
            data: legacyData || blankState()
          });
        }
      };
      request.onerror = () => {
        try { tx.abort(); } catch (_) {}
      };
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error('Local data migration failed.'));
      tx.onabort = () => reject(tx.error || new Error('Local data migration was cancelled.'));
    });

    // Remove the legacy copy only after the IndexedDB transaction committed.
    if (legacyText !== null) {
      try {
        global.localStorage.removeItem(LEGACY_KEY);
      } catch (_) {
        // Keeping a duplicate legacy copy is safer than treating cleanup failure as data loss.
      }
    }
  }

  async function load() {
    const db = await openDatabase();
    try {
      await migrateLegacyIfNeeded(db);
      const record = await readRecord(db);
      if (!record) return blankState();
      if (record.schemaVersion !== 1) {
        throw new Error('This workspace uses an unsupported local data version.');
      }
      return validateState(record.data);
    } finally {
      db.close();
    }
  }

  async function save(data) {
    const safeData = validateState(data);
    const db = await openDatabase();
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put({
          id: RECORD_ID,
          schemaVersion: 1,
          updatedAt: new Date().toISOString(),
          data: safeData
        });
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error || new Error('Could not save local data.'));
        tx.onabort = () => reject(tx.error || new Error('Local save was cancelled.'));
      });
    } finally {
      db.close();
    }
  }

  async function clear() {
    await save(blankState());
  }

  global.JKStorage = Object.freeze({
    load,
    save,
    clear,
    blankState,
    validateState,
    databaseName: DB_NAME,
    legacyKey: LEGACY_KEY
  });
})(window);
