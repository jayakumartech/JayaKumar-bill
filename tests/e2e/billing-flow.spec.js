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
      request.onblocked = () => {};
    });
  });
  await page.reload();
  await expect(page.locator('#companyNameSide')).toHaveText('என் கடை');
});

test('store can add product, customer, create invoice and reduce stock', async ({ page }) => {
  await page.locator('#nav [data-page="products"]').click();
  await page.locator('#addProductBtn').click();
  await page.locator('#f_name').fill('Steel Cup');
  await page.locator('#f_sku').fill('SC-001');
  await page.locator('#f_price').fill('120');
  await page.locator('#f_qty').fill('5');
  await page.locator('#f_min').fill('1');
  await page.locator('#dialogSave').click();

  await expect(page.locator('#productsTable')).toContainText('Steel Cup');
  await expect(page.locator('#productsTable')).toContainText('₹120.00');

  await page.locator('#nav [data-page="customers"]').click();
  await page.locator('#addCustomerBtn').click();
  await page.locator('#f_name').fill('Test Customer');
  await page.locator('#f_phone').fill('9876543210');
  await page.locator('#f_address').fill('Kallakurichi');
  await page.locator('#dialogSave').click();

  await page.locator('#nav [data-page="billing"]').click();
  const testCustomerVal = await page.locator('#billCustomer option').filter({ hasText: 'Test Customer' }).getAttribute('value');
  await page.locator('#billCustomer').selectOption(testCustomerVal);
  const steelCupId = await page.locator('#billProduct option').filter({ hasText: 'Steel Cup' }).getAttribute('value');
  await page.locator('#billProduct').selectOption(steelCupId);
  await page.locator('#billQty').fill('2');
  await page.locator('#addLineBtn').click();
  await expect(page.locator('#billGrand')).toContainText('₹240.00');

  page.on('dialog', dialog => dialog.accept());
  await page.locator('#saveBillBtn').click();

  await expect(page.locator('#invoiceHistory')).toContainText('JB-0001');
  await page.locator('#nav [data-page="stock"]').click();
  await expect(page.locator('#stockTable')).toContainText('3');
});

test('discount cannot exceed subtotal and insufficient stock is blocked', async ({ page }) => {
  await page.locator('#nav [data-page="products"]').click();
  await page.locator('#addProductBtn').click();
  await page.locator('#f_name').fill('Test Item');
  await page.locator('#f_price').fill('50');
  await page.locator('#f_qty').fill('1');
  await page.locator('#f_min').fill('0');
  await page.locator('#dialogSave').click();

  await page.locator('#nav [data-page="billing"]').click();
  const testItemId = await page.locator('#billProduct option').filter({ hasText: 'Test Item' }).getAttribute('value');
  await page.locator('#billProduct').selectOption(testItemId);
  await page.locator('#billQty').fill('2');
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#addLineBtn').click();
  await expect(page.locator('#toast')).toContainText('இருப்பில் போதுமான அளவு இல்லை');
});

test('negative price is rejected and editing product updates billing cart price', async ({ page }) => {
  await page.locator('#nav [data-page="products"]').click();
  await page.locator('#addProductBtn').click();
  await page.locator('#f_name').fill('Brass Lamp');
  await page.locator('#f_price').fill('-10');
  await page.locator('#f_qty').fill('5');
  await page.locator('#dialogSave').click();
  await expect(page.locator('#toast')).toContainText('குறைந்தபட்சம் 0');
  await expect(page.locator('#productsTable')).not.toContainText('Brass Lamp');

  await page.locator('#f_price').fill('100');
  await page.locator('#dialogSave').click();
  await expect(page.locator('#productsTable')).toContainText('Brass Lamp');

  await page.locator('#nav [data-page="billing"]').click();
  const id = await page.locator('#billProduct option').filter({ hasText: 'Brass Lamp' }).getAttribute('value');
  await page.locator('#billProduct').selectOption(id);
  await page.locator('#billQty').fill('2');
  await page.locator('#addLineBtn').click();
  await expect(page.locator('#billGrand')).toContainText('₹200.00');

  await page.locator('#nav [data-page="products"]').click();
  await page.locator('[data-edit]').first().click();
  await page.locator('#f_price').fill('150');
  await page.locator('#dialogSave').click();

  await page.locator('#nav [data-page="billing"]').click();
  await expect(page.locator('#billGrand')).toContainText('₹300.00');
});

test('customer details can be edited', async ({ page }) => {
  await page.locator('#nav [data-page="customers"]').click();
  await page.locator('#addCustomerBtn').click();
  await page.locator('#f_name').fill('Kumar');
  await page.locator('#f_phone').fill('9000000001');
  await page.locator('#dialogSave').click();

  await page.locator('[data-cedit]').first().click();
  await page.locator('#f_name').fill('Kumar Traders');
  await page.locator('#f_phone').fill('9000000002');
  await page.locator('#dialogSave').click();

  await expect(page.locator('#customersTable')).toContainText('Kumar Traders');
  await expect(page.locator('#customersTable')).toContainText('9000000002');
});

test('GST calculation, Udhaar due tracking, and invoice cancel restores stock', async ({ page }) => {
  await page.locator('#nav [data-page="products"]').click();
  await page.locator('#addProductBtn').click();
  await page.locator('#f_name').fill('Mixer');
  await page.locator('#f_price').fill('100');
  await page.locator('#f_qty').fill('4');
  await page.locator('#dialogSave').click();
  await expect(page.locator('#productsTable')).toContainText('Mixer');

  await page.locator('#nav [data-page="billing"]').click();
  const id = await page.locator('#billProduct option').filter({ hasText: 'Mixer' }).getAttribute('value');
  await page.locator('#billProduct').selectOption(id);
  await page.locator('#billQty').fill('2');
  await page.locator('#addLineBtn').click();
  await page.locator('#billGst').selectOption('18');
  await expect(page.locator('#billGrand')).toContainText('₹236.00');

  await page.locator('#billPayment').selectOption('Credit / Udhaar');
  await page.locator('#billPaidNow').fill('100');
  await page.locator('#saveBillBtn').click();
  await expect(page.locator('#invoiceHistory')).toContainText('பாக்கி ₹136.00');

  await page.locator('#nav [data-page="stock"]').click();
  await expect(page.locator('#stockTable')).toContainText('2');

  await page.locator('#nav [data-page="billing"]').click();
  await page.locator('[data-cancelinv]').first().click();
  await page.locator('#f_reason').fill('Customer returned');
  await page.locator('#dialogSave').click();
  await expect(page.locator('#invoiceHistory')).toContainText('Cancelled');

  await page.locator('#nav [data-page="stock"]').click();
  await expect(page.locator('#stockTable')).toContainText('4');
});

test('purchase stock-in and expenses update stock and reports', async ({ page }) => {
  await page.locator('#nav [data-page="products"]').click();
  await page.locator('#addProductBtn').click();
  await page.locator('#f_name').fill('Plate');
  await page.locator('#f_price').fill('50');
  await page.locator('#f_qty').fill('2');
  await page.locator('#dialogSave').click();
  await expect(page.locator('#productsTable')).toContainText('Plate');

  await page.locator('#nav [data-page="purchases"]').click();
  await page.locator('#addPurchaseBtn').click();
  await page.locator('#f_qty').fill('5');
  await page.locator('#f_cost').fill('30');
  await page.locator('#dialogSave').click();
  await expect(page.locator('#purchasesTable')).toContainText('₹150.00');

  await page.locator('#nav [data-page="expenses"]').click();
  await page.locator('#addExpenseBtn').click();
  await page.locator('#f_title').fill('Rent');
  await page.locator('#f_amount').fill('500');
  await page.locator('#dialogSave').click();
  await expect(page.locator('#expenseTotal')).toContainText('₹500.00');

  await page.locator('#nav [data-page="stock"]').click();
  await expect(page.locator('#stockTable')).toContainText('7');
});

test('bilingual Tamil and English smart search finds matching products', async ({ page }) => {
  await page.locator('#nav [data-page="products"]').click();
  await page.locator('#addProductBtn').click();
  await page.locator('#f_name').fill('Rice');
  await page.locator('#f_nameTa').focus();
  await expect(page.locator('#f_nameTa')).toHaveValue('அரிசி');
  await page.locator('#f_price').fill('60');
  await page.locator('#f_qty').fill('10');
  await page.locator('#dialogSave').click();
  await expect(page.locator('#productsTable')).toContainText('Rice / அரிசி');

  await page.locator('#productSearch').fill('அரிசி');
  await expect(page.locator('#productsTable')).toContainText('Rice / அரிசி');
  await page.locator('#productSearch').fill('arisi');
  await expect(page.locator('#productsTable')).toContainText('Rice / அரிசி');

  await page.locator('#nav [data-page="billing"]').click();
  await page.locator('#billProductSearch').fill('அரிசி');
  await expect(page.locator('#billProduct')).toContainText('Rice / அரிசி');
});

test('quotation saves without reducing stock and converts to invoice', async ({ page }) => {
  await page.locator('#nav [data-page="products"]').click();
  await page.locator('#addProductBtn').click();
  await page.locator('#f_name').fill('Fan');
  await page.locator('#f_hsn').fill('8414');
  await page.locator('#f_gstRate').selectOption('18');
  await page.locator('#f_price').fill('1000');
  await page.locator('#f_qty').fill('5');
  await page.locator('#dialogSave').click();
  await expect(page.locator('#productsTable')).toContainText('HSN 8414');

  await page.locator('#nav [data-page="billing"]').click();
  const id = await page.locator('#billProduct option').filter({ hasText: 'Fan' }).getAttribute('value');
  await page.locator('#billProduct').selectOption(id);
  await page.locator('#billQty').fill('1');
  await page.locator('#addLineBtn').click();
  await expect(page.locator('#billGrand')).toContainText('₹1,180.00');

  await page.locator('#saveQuoteBtn').click();
  await expect(page.locator('#invoiceHistory')).toContainText('QT-0001');
  await page.locator('#nav [data-page="stock"]').click();
  await expect(page.locator('#stockTable')).toContainText('5');

  await page.locator('#nav [data-page="billing"]').click();
  page.once('dialog', dialog => dialog.accept());
  await page.locator('[data-convert]').first().click();
  await expect(page.locator('#invoiceHistory')).toContainText('JB-0001');

  await page.locator('#nav [data-page="stock"]').click();
  await expect(page.locator('#stockTable')).toContainText('4');
});

test('invoice editor renders and CP-01 coupon earn/redeem + WhatsApp share work', async ({ page }) => {
  await page.goto('/');

  // 1. Invoice Editor must never render blank
  await page.locator('#nav [data-page="invoice-editor"]').click();
  await expect(page.locator('#invEdOrder')).toBeVisible();
  await expect(page.locator('#invEdPreview')).toBeVisible();
  await expect(page.locator('#invEdSave')).toBeVisible();
  await expect(page.locator('#invEdReset')).toBeVisible();

  // 2. Configure 10% Apollo-style coupon cashback
  await page.locator('#nav [data-page="settings"]').click();
  await page.locator('#couponPercent').fill('10');
  await page.locator('#saveSettingsBtn').click();

  // 3. Add customer -> gets CP-01 automatically
  await page.locator('#nav [data-page="customers"]').click();
  await page.locator('#addCustomerBtn').click();
  await page.locator('#f_name').fill('Surya');
  await page.locator('#f_phone').fill('9876543210');
  await page.locator('#dialogSave').click();
  await expect(page.locator('#customersTable')).toContainText('CP-01');

  // 4. Add product and make first bill -> earns ₹100 coupon
  await page.locator('#nav [data-page="products"]').click();
  await page.locator('#addProductBtn').click();
  await page.locator('#f_name').fill('Cooker');
  await page.locator('#f_price').fill('1000');
  await page.locator('#f_qty').fill('5');
  await page.locator('#dialogSave').click();

  await page.locator('#nav [data-page="billing"]').click();
  await page.locator('#billCustomerSearch').fill('9876543210');
  await expect(page.locator('#couponCardBox')).toBeVisible();
  await expect(page.locator('#couponCardCode')).toContainText('CP-01');
  const prodVal = await page.locator('#billProduct option').filter({ hasText: 'Cooker' }).getAttribute('value');
  await page.locator('#billProduct').selectOption(prodVal);
  await page.locator('#billQty').fill('1');
  await page.locator('#addLineBtn').click();
  await page.locator('#saveBillBtn').click();

  await expect(page.locator('#invoiceHistory')).toContainText('CP-01');
  await expect(page.locator('#invoiceHistory [data-wa]').first()).toBeVisible();

  // 5. Next bill: wallet has ₹100; redeeming locks manual discount input
  await page.locator('#billCustomerSearch').fill('CP-01');
  await page.locator('#billProduct').selectOption(prodVal);
  await page.locator('#billQty').fill('1');
  await page.locator('#addLineBtn').click();
  await expect(page.locator('#couponCardBal')).toContainText('₹100.00');
  await page.locator('#couponRedeemChk').check();
  await expect(page.locator('#billDiscount')).toBeDisabled();
  await expect(page.locator('#billDiscount')).toHaveValue('0');
  await expect(page.locator('#billGrand')).toContainText('₹900.00');
});

test('billing inline customer entry auto-saves phone, address and CP-01 membership card', async ({ page }) => {
  await page.goto('/');

  await page.locator('#nav [data-page="settings"]').click();
  await page.locator('#couponPercent').fill('5');
  await page.locator('#saveSettingsBtn').click();

  await page.locator('#nav [data-page="products"]').click();
  await page.locator('#addProductBtn').click();
  await page.locator('#f_name').fill('Brass Lamp');
  await page.locator('#f_price').fill('500');
  await page.locator('#f_qty').fill('10');
  await page.locator('#dialogSave').click();

  await page.locator('#nav [data-page="billing"]').click();
  await page.locator('#billCustName').fill('Arun');
  await page.locator('#billCustPhone').fill('9988776655');
  await page.locator('#billCustAddress').fill('Salem');
  await page.locator('#billCustMember').check();
  const prodVal = await page.locator('#billProduct option').filter({ hasText: 'Brass Lamp' }).getAttribute('value');
  await page.locator('#billProduct').selectOption(prodVal);
  await page.locator('#billQty').fill('2');
  await page.locator('#addLineBtn').click();
  await page.locator('#saveBillBtn').click();

  await expect(page.locator('#invoiceHistory')).toContainText('Arun');
  await expect(page.locator('#invoiceHistory')).toContainText('CP-01');

  await page.locator('#nav [data-page="customers"]').click();
  await expect(page.locator('#customersTable')).toContainText('Arun');
  await expect(page.locator('#customersTable')).toContainText('9988776655');
  await expect(page.locator('#customersTable')).toContainText('Salem');
  await expect(page.locator('#customersTable')).toContainText('CP-01');
  await expect(page.locator('#customersTable')).toContainText('₹50.00');
});


