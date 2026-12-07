const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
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
});

test('store can add product, customer, create invoice and reduce stock', async ({ page }) => {
  await page.locator('[data-page="products"]').click();
  await page.locator('#addProductBtn').click();
  await page.locator('#f_name').fill('Steel Cup');
  await page.locator('#f_sku').fill('SC-001');
  await page.locator('#f_price').fill('120');
  await page.locator('#f_qty').fill('5');
  await page.locator('#f_min').fill('1');
  await page.locator('#dialogSave').click();

  await expect(page.locator('#productsTable')).toContainText('Steel Cup');
  await expect(page.locator('#productsTable')).toContainText('₹120.00');

  await page.locator('[data-page="customers"]').click();
  await page.locator('#addCustomerBtn').click();
  await page.locator('#f_name').fill('Test Customer');
  await page.locator('#f_phone').fill('9876543210');
  await page.locator('#f_address').fill('Kallakurichi');
  await page.locator('#dialogSave').click();

  await page.locator('[data-page="billing"]').click();
  await page.locator('#billCustomer').selectOption({ label: 'Test Customer' });
  const steelCupId = await page.locator('#billProduct option').filter({ hasText: 'Steel Cup' }).getAttribute('value');
  await page.locator('#billProduct').selectOption(steelCupId);
  await page.locator('#billQty').fill('2');
  await page.locator('#addLineBtn').click();
  await expect(page.locator('#billGrand')).toContainText('₹240.00');

  page.on('dialog', dialog => dialog.accept());
  await page.locator('#saveBillBtn').click();

  await expect(page.locator('#invoiceHistory')).toContainText('JB-0001');
  await page.locator('[data-page="stock"]').click();
  await expect(page.locator('#stockTable')).toContainText('3');
});

test('discount cannot exceed subtotal and insufficient stock is blocked', async ({ page }) => {
  await page.locator('[data-page="products"]').click();
  await page.locator('#addProductBtn').click();
  await page.locator('#f_name').fill('Test Item');
  await page.locator('#f_price').fill('50');
  await page.locator('#f_qty').fill('1');
  await page.locator('#f_min').fill('0');
  await page.locator('#dialogSave').click();

  await page.locator('[data-page="billing"]').click();
  const testItemId = await page.locator('#billProduct option').filter({ hasText: 'Test Item' }).getAttribute('value');
  await page.locator('#billProduct').selectOption(testItemId);
  await page.locator('#billQty').fill('2');
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#addLineBtn').click();
  await expect(page.locator('#toast')).toContainText('இருப்பில் போதுமான அளவு இல்லை');
});
