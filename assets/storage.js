(function (global) {
  'use strict';

  const DB_NAME = 'jayakumar_bill_local';
  const DB_VERSION = 1;
  const STORE_NAME = 'appState';
  const RECORD_ID = 'workspace';
  const LEGACY_KEY = 'jayakumar_bill_v1';

  function blankState() {
    return {
      settings: { name: 'என் கடை', phone: '', address: '', gstin: '', printFormat: 'a4' },
      products: [],
      customers: [],
      suppliers: [],
      purchases: [],
      expenses: [],
      invoices: [],
      invoiceSeq: 0,
      security: { lockEnabled: false, lockSalt: '', lockHash: '', lockTimeoutMin: 5 }
    };
  }

  function isPlainObject(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  }

  function isNonNegativeNumber(value) {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0;
  }

  function validateState(value) {
    if (!isPlainObject(value)) {
      throw new Error('Stored workspace is not a valid object.');
    }
    if (!isPlainObject(value.settings) ||
        !Array.isArray(value.products) ||
        !Array.isArray(value.customers) ||
        !Array.isArray(value.invoices)) {
      throw new Error('Stored workspace is missing required data sections.');
    }
    if (value.settings.name !== undefined && typeof value.settings.name !== 'string') {
      throw new Error('Stored workspace has invalid settings name.');
    }
    if (value.settings.phone !== undefined && typeof value.settings.phone !== 'string') {
      throw new Error('Stored workspace has invalid settings phone.');
    }
    if (value.settings.address !== undefined && typeof value.settings.address !== 'string') {
      throw new Error('Stored workspace has invalid settings address.');
    }
    if (value.settings.gstin !== undefined && typeof value.settings.gstin !== 'string') {
      throw new Error('Stored workspace has invalid settings gstin.');
    }
    if (value.settings.printFormat !== undefined &&
        !['a4', 'a5', 'thermal80', 'thermal58'].includes(value.settings.printFormat)) {
      throw new Error('Stored workspace has invalid print format.');
    }
    if (value.settings.couponPercent !== undefined && !isNonNegativeNumber(value.settings.couponPercent)) {
      throw new Error('Stored workspace has invalid coupon percent.');
    }
    if (value.settings.couponSeq !== undefined && (!Number.isInteger(value.settings.couponSeq) || value.settings.couponSeq < 0)) {
      throw new Error('Stored workspace has invalid coupon sequence.');
    }
    if (value.settings.waTemplate !== undefined && typeof value.settings.waTemplate !== 'string') {
      throw new Error('Stored workspace has invalid WhatsApp template.');
    }
    if (value.settings.invoiceTemplate !== undefined && !isPlainObject(value.settings.invoiceTemplate)) {
      throw new Error('Stored workspace has invalid invoice template.');
    }
    if (value.invoiceSeq !== undefined &&
        (!Number.isInteger(value.invoiceSeq) || value.invoiceSeq < 0)) {
      throw new Error('Stored workspace has an invalid invoice sequence.');
    }
    if (value.security !== undefined) {
      if (!isPlainObject(value.security) ||
          (value.security.lockEnabled !== undefined && typeof value.security.lockEnabled !== 'boolean') ||
          (value.security.lockSalt !== undefined && typeof value.security.lockSalt !== 'string') ||
          (value.security.lockHash !== undefined && typeof value.security.lockHash !== 'string') ||
          (value.security.lockTimeoutMin !== undefined && !isNonNegativeNumber(value.security.lockTimeoutMin)) ||
          (value.security.bioEnabled !== undefined && typeof value.security.bioEnabled !== 'boolean') ||
          (value.security.bioCredentialId !== undefined && typeof value.security.bioCredentialId !== 'string')) {
        throw new Error('Stored workspace has invalid security metadata.');
      }
    }
    for (const product of value.products) {
      if (!isPlainObject(product) ||
          typeof product.id !== 'string' || !product.id.trim() ||
          typeof product.name !== 'string' || !product.name.trim() ||
          (product.nameTa !== undefined && typeof product.nameTa !== 'string') ||
          !isNonNegativeNumber(product.price) ||
          !isNonNegativeNumber(product.qty) ||
          (product.min !== undefined && !isNonNegativeNumber(product.min)) ||
          (product.sku !== undefined && typeof product.sku !== 'string') ||
          (product.hsn !== undefined && typeof product.hsn !== 'string') ||
          (product.gstRate !== undefined && !isNonNegativeNumber(product.gstRate))) {
        throw new Error('Stored workspace contains an invalid products record.');
      }
    }
    for (const customer of value.customers) {
      if (!isPlainObject(customer) ||
          typeof customer.id !== 'string' || !customer.id.trim() ||
          typeof customer.name !== 'string' || !customer.name.trim() ||
          (customer.nameTa !== undefined && typeof customer.nameTa !== 'string') ||
          (customer.phone !== undefined && typeof customer.phone !== 'string') ||
          (customer.address !== undefined && typeof customer.address !== 'string') ||
          (customer.couponCode !== undefined && typeof customer.couponCode !== 'string') ||
          (customer.couponBalance !== undefined && !isNonNegativeNumber(customer.couponBalance))) {
        throw new Error('Stored workspace contains an invalid customers record.');
      }
    }
    if (value.suppliers !== undefined) {
      if (!Array.isArray(value.suppliers)) {
        throw new Error('Stored workspace contains an invalid suppliers section.');
      }
      for (const supplier of value.suppliers) {
        if (!isPlainObject(supplier) ||
            typeof supplier.id !== 'string' || !supplier.id.trim() ||
            typeof supplier.name !== 'string' || !supplier.name.trim() ||
            (supplier.nameTa !== undefined && typeof supplier.nameTa !== 'string') ||
            (supplier.phone !== undefined && typeof supplier.phone !== 'string') ||
            (supplier.address !== undefined && typeof supplier.address !== 'string') ||
            (supplier.gstin !== undefined && typeof supplier.gstin !== 'string')) {
          throw new Error('Stored workspace contains an invalid suppliers record.');
        }
      }
    }
    if (value.purchases !== undefined) {
      if (!Array.isArray(value.purchases)) {
        throw new Error('Stored workspace contains an invalid purchases section.');
      }
      for (const purchase of value.purchases) {
        if (!isPlainObject(purchase) ||
            typeof purchase.id !== 'string' || !purchase.id.trim() ||
            typeof purchase.date !== 'string' || Number.isNaN(Date.parse(purchase.date)) ||
            typeof purchase.productName !== 'string' ||
            !isNonNegativeNumber(purchase.qty) ||
            !isNonNegativeNumber(purchase.cost) ||
            !isNonNegativeNumber(purchase.total) ||
            (purchase.billNo !== undefined && typeof purchase.billNo !== 'string') ||
            (purchase.payment !== undefined && typeof purchase.payment !== 'string') ||
            (purchase.paidAmount !== undefined && !isNonNegativeNumber(purchase.paidAmount))) {
          throw new Error('Stored workspace contains an invalid purchases record.');
        }
      }
    }
    if (value.expenses !== undefined) {
      if (!Array.isArray(value.expenses)) {
        throw new Error('Stored workspace contains an invalid expenses section.');
      }
      for (const expense of value.expenses) {
        if (!isPlainObject(expense) ||
            typeof expense.id !== 'string' || !expense.id.trim() ||
            typeof expense.date !== 'string' || Number.isNaN(Date.parse(expense.date)) ||
            typeof expense.title !== 'string' || !expense.title.trim() ||
            !isNonNegativeNumber(expense.amount)) {
          throw new Error('Stored workspace contains an invalid expenses record.');
        }
      }
    }
    for (const invoice of value.invoices) {
      if (!isPlainObject(invoice) ||
          typeof invoice.id !== 'string' || !invoice.id.trim() ||
          typeof invoice.number !== 'string' || !invoice.number.trim() ||
          typeof invoice.date !== 'string' || !invoice.date.trim() ||
          Number.isNaN(Date.parse(invoice.date)) ||
          typeof invoice.customer !== 'string' ||
          !Array.isArray(invoice.items) ||
          !isNonNegativeNumber(invoice.subtotal) ||
          !isNonNegativeNumber(invoice.discount) ||
          !isNonNegativeNumber(invoice.total) ||
          typeof invoice.payment !== 'string' ||
          (invoice.gstRate !== undefined && !isNonNegativeNumber(invoice.gstRate)) ||
          (invoice.taxAmount !== undefined && !isNonNegativeNumber(invoice.taxAmount)) ||
          (invoice.paidAmount !== undefined && !isNonNegativeNumber(invoice.paidAmount)) ||
          (invoice.status !== undefined && !['active', 'cancelled', 'quotation'].includes(invoice.status)) ||
          (invoice.cancelReason !== undefined && typeof invoice.cancelReason !== 'string') ||
          (invoice.couponCode !== undefined && typeof invoice.couponCode !== 'string') ||
          (invoice.couponRedeemed !== undefined && !isNonNegativeNumber(invoice.couponRedeemed)) ||
          (invoice.couponEarned !== undefined && !isNonNegativeNumber(invoice.couponEarned))) {
        throw new Error('Stored workspace contains an invalid invoices record.');
      }
      for (const item of invoice.items) {
        if (!isPlainObject(item) ||
            typeof item.name !== 'string' ||
            !isNonNegativeNumber(item.price) ||
            !isNonNegativeNumber(item.qty)) {
          throw new Error('Stored workspace contains an invalid invoice line item.');
        }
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
