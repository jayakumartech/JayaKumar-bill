const { test, expect } = require('@playwright/test');

async function resetWorkspace(page) {
  await page.goto('/');
  await expect(page.locator('#companyNameSide')).toHaveText('என் கடை');
  await page.evaluate(async () => {
    localStorage.clear();
    await new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase('jayakumar_bill_local');
      request.onsuccess = resolve;
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Database deletion blocked'));
    });
  });
  await page.reload();
  await expect(page.locator('#companyNameSide')).toHaveText('என் கடை');
}

test.beforeEach(async ({ page }) => {
  await resetWorkspace(page);
});

test('empty install creates a usable IndexedDB workspace', async ({ page }) => {
  await expect(page.locator('#companyNameSide')).toHaveText('என் கடை');
  const record = await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('jayakumar_bill_local', 1);
    request.onsuccess = () => {
      const db = request.result;
      const read = db.transaction('appState', 'readonly').objectStore('appState').get('workspace');
      read.onsuccess = () => { resolve(read.result); db.close(); };
      read.onerror = () => reject(read.error);
    };
    request.onerror = () => reject(request.error);
  }));
  expect(record.schemaVersion).toBe(1);
  expect(record.data.products).toEqual([]);
});

test('legacy localStorage workspace migrates without losing records', async ({ page }) => {
  const legacy = {
    settings: { name: 'Legacy Store', phone: '9876543210', address: 'Kallakurichi' },
    products: [{ id: 'p-1', name: 'Old Steel Cup', sku: 'OLD-1', price: 45, qty: 8, min: 1 }],
    customers: [{ id: 'c-1', name: 'Old Customer', phone: '9000000000', address: 'Town' }],
    invoices: [{ id: 'i-1', number: 'JB-OLD-1', date: '2026-01-01T00:00:00.000Z', customer: 'Old Customer', items: [], subtotal: 0, discount: 0, total: 0, payment: 'Cash' }]
  };
  await page.evaluate(async data => {
    await new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase('jayakumar_bill_local');
      request.onsuccess = resolve;
      request.onerror = () => reject(request.error);
    });
    localStorage.setItem('jayakumar_bill_v1', JSON.stringify(data));
  }, legacy);
  await page.reload();

  await expect(page.locator('#companyNameSide')).toHaveText('Legacy Store');
  await expect(page.locator('#productsTable')).toContainText('Old Steel Cup');
  const migrated = await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('jayakumar_bill_local', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const result = await new Promise((resolve, reject) => {
      const request = db.transaction('appState', 'readonly').objectStore('appState').get('workspace');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    return { record: result, legacy: localStorage.getItem('jayakumar_bill_v1') };
  });
  expect(migrated.record.data.products[0].name).toBe('Old Steel Cup');
  expect(migrated.record.data.customers[0].name).toBe('Old Customer');
  expect(migrated.record.data.invoices[0].number).toBe('JB-OLD-1');
  expect(migrated.legacy).toBeNull();
});

test('workspace remains available after a full page reload', async ({ page }) => {
  await page.locator('[data-page="products"]').click();
  await page.locator('#addProductBtn').click();
  await page.locator('#f_name').fill('Persistent Item');
  await page.locator('#f_price').fill('99');
  await page.locator('#f_qty').fill('4');
  await page.locator('#dialogSave').click();
  await expect(page.locator('#productsTable')).toContainText('Persistent Item');
  await page.reload();
  await expect(page.locator('#productsTable')).toContainText('Persistent Item');
});

test('invalid legacy data is preserved and not silently overwritten', async ({ page }) => {
  const invalid = '{not-valid-json';
  await page.evaluate(async value => {
    await new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase('jayakumar_bill_local');
      request.onsuccess = resolve;
      request.onerror = () => reject(request.error);
    });
    localStorage.setItem('jayakumar_bill_v1', value);
  }, invalid);
  await page.reload();
  await expect(page.locator('#toast')).toContainText('உள்ளூர் தரவைத் திறக்க முடியவில்லை');
  expect(await page.evaluate(() => localStorage.getItem('jayakumar_bill_v1'))).toBe(invalid);
});

test('IndexedDB unavailable does not delete the legacy copy', async ({ page }) => {
  const legacy = JSON.stringify({
    settings: { name: 'Preserved Store', phone: '', address: '' },
    products: [], customers: [], invoices: []
  });
  await page.evaluate(async value => {
    await new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase('jayakumar_bill_local');
      request.onsuccess = resolve;
      request.onerror = () => reject(request.error);
    });
    localStorage.setItem('jayakumar_bill_v1', value);
  }, legacy);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { configurable: true, value: undefined });
  });
  await page.reload();
  await expect(page.locator('#toast')).toContainText('உள்ளூர் தரவைத் திறக்க முடியவில்லை');
  expect(await page.evaluate(() => localStorage.getItem('jayakumar_bill_v1'))).toBe(legacy);
});
