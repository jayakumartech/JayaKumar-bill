(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const money = n => '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const round2 = n => Math.round((Number(n) || 0) * 100) / 100;

  function localDateKey(value = new Date()) {
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  const today = () => localDateKey();

  let db, lines = [], lastSavedDb = null, idleTimer = null;

  function blank() { return JKStorage.blankState(); }
  function cloneState(value) { return JSON.parse(JSON.stringify(value)); }

  function normalizeState(value) {
    const s = value.settings || {};
    value.settings = {
      name: String(s.name || 'என் கடை'),
      phone: String(s.phone || ''),
      address: String(s.address || ''),
      gstin: String(s.gstin || ''),
      printFormat: ['a4', 'thermal80', 'thermal58'].includes(s.printFormat) ? s.printFormat : 'a4'
    };
    value.products = (value.products || []).map(p => ({
      ...p,
      nameTa: String(p.nameTa ?? ''),
      sku: String(p.sku ?? ''),
      hsn: String(p.hsn ?? ''),
      gstRate: p.gstRate !== undefined ? Number(p.gstRate) : 0,
      price: Number(p.price),
      qty: Number(p.qty),
      min: p.min === undefined ? 0 : Number(p.min)
    }));
    value.customers = (value.customers || []).map(c => ({
      ...c,
      nameTa: String(c.nameTa ?? ''),
      phone: String(c.phone ?? ''),
      address: String(c.address ?? '')
    }));
    value.suppliers = Array.isArray(value.suppliers) ? value.suppliers.map(sp => ({
      ...sp,
      nameTa: String(sp.nameTa ?? ''),
      phone: String(sp.phone ?? ''),
      address: String(sp.address ?? ''),
      gstin: String(sp.gstin ?? '')
    })) : [];
    value.purchases = Array.isArray(value.purchases) ? value.purchases.map(pr => ({
      ...pr,
      billNo: String(pr.billNo ?? ''),
      payment: String(pr.payment || 'Cash'),
      paidAmount: pr.paidAmount !== undefined ? Number(pr.paidAmount) : Number(pr.total || 0)
    })) : [];
    value.expenses = Array.isArray(value.expenses) ? value.expenses : [];
    value.invoices = (value.invoices || []).map(inv => ({
      ...inv,
      gstRate: Number(inv.gstRate || 0),
      taxAmount: Number(inv.taxAmount || 0),
      status: ['cancelled', 'quotation'].includes(inv.status) ? inv.status : 'active',
      paidAmount: inv.paidAmount !== undefined
        ? Number(inv.paidAmount)
        : (inv.payment === 'Credit / Udhaar' ? 0 : Number(inv.total || 0))
    }));
    const sec = value.security || {};
    value.security = {
      lockEnabled: Boolean(sec.lockEnabled && sec.lockSalt && sec.lockHash),
      lockSalt: String(sec.lockSalt || ''),
      lockHash: String(sec.lockHash || ''),
      lockTimeoutMin: Number(sec.lockTimeoutMin || 5),
      bioEnabled: Boolean(sec.bioEnabled && sec.bioCredentialId),
      bioCredentialId: String(sec.bioCredentialId || '')
    };
    return value;
  }

  function invoiceDue(inv) {
    if (inv.status === 'cancelled' || inv.status === 'quotation') return 0;
    return round2(Math.max(0, Number(inv.total || 0) - Number(inv.paidAmount || 0)));
  }

  function purchaseDue(pr) {
    return round2(Math.max(0, Number(pr.total || 0) - Number(pr.paidAmount ?? pr.total ?? 0)));
  }

  function customerDue(customerId) {
    return round2(db.invoices
      .filter(inv => inv.status !== 'cancelled' && inv.status !== 'quotation' && inv.customerId === customerId)
      .reduce((sum, inv) => sum + invoiceDue(inv), 0));
  }

  function nextInvoiceSeq() {
    let max = Number.isInteger(db.invoiceSeq) && db.invoiceSeq >= 0 ? db.invoiceSeq : db.invoices.length;
    for (const inv of db.invoices) {
      const m = /^JB-(\d+)$/.exec(inv.number || '');
      if (m) max = Math.max(max, Number(m[1]));
    }
    return max + 1;
  }

  function nextQuoteNumber() {
    let max = 0;
    for (const inv of db.invoices) {
      const m = /^QT-(\d+)$/.exec(inv.number || '');
      if (m) max = Math.max(max, Number(m[1]));
    }
    return 'QT-' + String(max + 1).padStart(4, '0');
  }

  function formatInvoiceNumber(seq) { return 'JB-' + String(seq).padStart(4, '0'); }

  async function save() {
    try {
      await JKStorage.save(db);
      lastSavedDb = cloneState(db);
      renderAll();
      return true;
    } catch (error) {
      console.error('Local save failed', error);
      if (lastSavedDb) {
        db = cloneState(lastSavedDb);
        renderAll();
        renderBillSelectors();
      }
      toast('சேமிக்க முடியவில்லை. கடைசியாகச் சேமித்த தரவு மீட்டெடுக்கப்பட்டது. Browser storage அனுமதியைச் சரிபார்க்கவும்.');
      return false;
    }
  }

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function csvCell(v) {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function toast(s) {
    const t = $('toast');
    t.textContent = s;
    t.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  const pages = {
    dashboard: 'Dashboard',
    billing: 'பில் போட',
    products: 'பொருட்கள்',
    customers: 'வாடிக்கையாளர்கள்',
    purchases: 'கொள்முதல்',
    expenses: 'செலவுகள்',
    stock: 'Stock',
    reports: 'அறிக்கைகள்',
    'invoice-editor': 'Invoice Editor',
    settings: 'அமைப்புகள்'
  };

  function setSidebarOpen(open) {
    $('sidebar').classList.toggle('open', open);
    if ($('sidebarBackdrop')) $('sidebarBackdrop').classList.toggle('show', open);
  }

  let invEditorHandle = null;
  function mountInvoiceEditorPage() {
    const root = $('invoiceEditorRoot');
    if (!root || !window.JKInvoiceEditor) return;
    invEditorHandle = JKInvoiceEditor.mountEditor(root, {
      getTemplate: () => db.settings.invoiceTemplate,
      getSettings: () => db.settings,
      getSampleInvoice: () => {
        const last = db.invoices.slice(-1)[0];
        return last || JKInvoiceEditor.buildSampleInvoice(db.settings);
      },
      onSave: async tpl => {
        db.settings.invoiceTemplate = tpl;
        db.settings.printFormat = tpl.paperSize;
        if ($('printFormat')) $('printFormat').value = tpl.paperSize;
        if (await save()) toast('Invoice Template சேமிக்கப்பட்டது');
      },
      onReset: async tpl => {
        db.settings.invoiceTemplate = tpl;
        db.settings.printFormat = tpl.paperSize;
        if ($('printFormat')) $('printFormat').value = tpl.paperSize;
        if (await save()) toast('Invoice Template இயல்புநிலைக்கு மீட்டமைக்கப்பட்டது');
      },
      onTestPrint: (sample, tpl) => printInvoice(sample, tpl)
    });
  }

  function go(p) {
    document.querySelectorAll('.page').forEach(x => x.classList.toggle('active', x.id === 'page-' + p));
    document.querySelectorAll('.nav-item, .bnav-item').forEach(x => {
      if (x.dataset.page) x.classList.toggle('active', x.dataset.page === p);
    });
    $('pageTitle').textContent = pages[p] || p;
    setSidebarOpen(false);
    if (p === 'billing') renderBillSelectors();
    if (p === 'invoice-editor') mountInvoiceEditorPage();
    window.scrollTo(0, 0);
  }

  document.querySelectorAll('[data-page]').forEach(b => b.addEventListener('click', () => go(b.dataset.page)));
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => go(b.dataset.go)));
  $('menuBtn').onclick = () => setSidebarOpen(!$('sidebar').classList.contains('open'));
  if ($('moreMenuBtn')) $('moreMenuBtn').onclick = () => setSidebarOpen(true);
  if ($('sidebarBackdrop')) $('sidebarBackdrop').onclick = () => setSidebarOpen(false);
  $('profileBtn').onclick = () => go('settings');

  function syncCartWithProducts() {
    lines = lines.flatMap(l => {
      const p = db.products.find(x => x.id === l.productId);
      if (!p || p.qty <= 0) return [];
      return [{ productId: p.id, name: JKSearch.displayLabel(p), price: p.price, qty: Math.min(l.qty, p.qty) }];
    });
  }

  function dialog(title, fields, onSave) {
    $('dialogTitle').textContent = title;
    $('dialogFields').innerHTML = fields.map(f => {
      if (f.type === 'select') {
        return '<div class="field"><label>' + esc(f.label) + '</label><select id="f_' + f.id + '">' +
          (f.options || []).map(opt => '<option value="' + esc(opt.value) + '"' + (opt.value === f.value ? ' selected' : '') + '>' + esc(opt.label) + '</option>').join('') +
          '</select></div>';
      }
      return '<div class="field"><label>' + esc(f.label) + '</label><input id="f_' + f.id + '" type="' + (f.type || 'text') + '" value="' + esc(f.value ?? '') + '" ' +
        (f.min !== undefined ? 'min="' + f.min + '"' : '') + ' ' +
        (f.step !== undefined ? 'step="' + f.step + '"' : '') + ' ' +
        (f.maxlength !== undefined ? 'maxlength="' + f.maxlength + '"' : '') + ' ' +
        (f.required ? 'required' : '') + ' placeholder="' + esc(f.placeholder || '') + '"></div>';
    }).join('');
    const d = $('itemDialog');
    d.showModal();
    const enInput = $('f_name');
    const taInput = $('f_nameTa');
    if (enInput && taInput && window.JKSearch) {
      let taManuallyEdited = Boolean(taInput.value.trim());
      taInput.addEventListener('input', () => {
        taManuallyEdited = Boolean(taInput.value.trim());
      });
      const autoConvert = () => {
        if (!taManuallyEdited) {
          taInput.value = JKSearch.suggestTamilName(enInput.value);
        }
      };
      enInput.addEventListener('input', autoConvert);
      enInput.addEventListener('blur', () => {
        if (!taInput.value.trim()) autoConvert();
      });
    }
    const submit = e => {
      e.preventDefault();
      if (enInput && taInput && window.JKSearch && enInput.value.trim() && !taInput.value.trim()) {
        taInput.value = JKSearch.suggestTamilName(enInput.value);
      }
      const v = {};
      for (const f of fields) {
        const el = $('f_' + f.id);
        const raw = el.value.trim();
        if (f.required && !raw) { el.focus(); return toast(f.label + ' தேவை'); }
        if (f.type === 'number') {
          const num = raw === '' ? 0 : Number(raw);
          if (!Number.isFinite(num)) { el.focus(); return toast('சரியான எண் கொடுக்கவும்'); }
          if (f.min !== undefined && num < f.min) { el.focus(); return toast(f.label + ' குறைந்தபட்சம் ' + f.min + ' இருக்க வேண்டும்'); }
          if (f.integer && !Number.isInteger(num)) { el.focus(); return toast(f.label + ' முழு எண்ணாக இருக்க வேண்டும்'); }
          v[f.id] = num;
        } else {
          v[f.id] = raw;
        }
      }
      d.close();
      onSave(v);
    };
    $('dialogSave').onclick = submit;
    $('itemForm').onsubmit = e => {
      if (e.submitter && e.submitter.value === 'cancel') return;
      submit(e);
    };
  }

  function addProduct() {
    dialog('புதிய பொருள்', [
      { id: 'name', label: 'பொருள் பெயர் (English / Primary)', required: true },
      { id: 'nameTa', label: 'தமிழ் பெயர் (விருப்பம் / Auto-suggest)', placeholder: 'உம்: அரிசி' },
      { id: 'sku', label: 'Product code / SKU' },
      { id: 'hsn', label: 'HSN / SAC Code (விருப்பம்)' },
      {
        id: 'gstRate', label: 'GST % (பொருள் வரி)', type: 'select', value: '0',
        options: ['0', '5', '12', '18', '28'].map(r => ({ value: r, label: r + '%' }))
      },
      { id: 'price', label: 'விற்பனை விலை (₹)', type: 'number', min: 0, step: '0.01', required: true },
      { id: 'qty', label: 'தொடக்க இருப்பு', type: 'number', min: 0, step: '1', integer: true },
      { id: 'min', label: 'குறைந்தபட்ச இருப்பு', type: 'number', min: 0, step: '1', integer: true, value: 2 }
    ], async v => {
      const dup = JKSearch.findDuplicate(db.products, v.name, v.nameTa);
      if (dup && !confirm('இதே பெயரில் "' + JKSearch.displayLabel(dup) + '" ஏற்கனவே உள்ளது. மீண்டும் சேர்க்கவா?')) return;
      db.products.push({ id: crypto.randomUUID(), ...v, gstRate: Number(v.gstRate || 0) });
      if (await save()) toast('பொருள் சேமிக்கப்பட்டது');
    });
  }

  function formatCouponCode(seq) {
    return 'CP-' + String(seq).padStart(2, '0');
  }

  function nextCouponSeq() {
    let max = Number(db.settings.couponSeq || 0);
    for (const c of (db.customers || [])) {
      const m = String(c.couponCode || '').match(/(\d+)$/);
      if (m) max = Math.max(max, Number(m[1]));
    }
    return max + 1;
  }

  function ensureCustomerCoupons() {
    let changed = false;
    for (const c of (db.customers || [])) {
      if (!c.couponCode) {
        const seq = nextCouponSeq();
        c.couponCode = formatCouponCode(seq);
        db.settings.couponSeq = seq;
        changed = true;
      }
      if (typeof c.couponBalance !== 'number' || !Number.isFinite(c.couponBalance)) {
        c.couponBalance = 0;
        changed = true;
      }
    }
    return changed;
  }

  function addCustomer() {
    dialog('புதிய வாடிக்கையாளர்', [
      { id: 'name', label: 'பெயர் (English / Primary)', required: true },
      { id: 'nameTa', label: 'தமிழ் பெயர் (விருப்பம்)', placeholder: 'உம்: குமார்' },
      { id: 'phone', label: 'மொபைல் எண்' },
      { id: 'address', label: 'முகவரி' }
    ], async v => {
      const dup = JKSearch.findDuplicate(db.customers, v.name, v.nameTa);
      if (dup && !confirm('இதே பெயரில் "' + JKSearch.displayLabel(dup) + '" ஏற்கனவே உள்ளது. மீண்டும் சேர்க்கவா?')) return;
      const seq = nextCouponSeq();
      db.settings.couponSeq = seq;
      const code = formatCouponCode(seq);
      db.customers.push({ id: crypto.randomUUID(), ...v, couponCode: code, couponBalance: 0 });
      if (await save()) {
        renderBillSelectors();
        toast('வாடிக்கையாளர் சேமிக்கப்பட்டார் (' + code + ')');
      }
    });
  }

  function addSupplier() {
    dialog('புதிய Supplier', [
      { id: 'name', label: 'Supplier பெயர் (English / Primary)', required: true },
      { id: 'nameTa', label: 'தமிழ் பெயர் (விருப்பம்)' },
      { id: 'phone', label: 'மொபைல் எண்' },
      { id: 'gstin', label: 'GSTIN (விருப்பம்)', maxlength: 15 },
      { id: 'address', label: 'முகவரி' }
    ], async v => {
      const dup = JKSearch.findDuplicate(db.suppliers, v.name, v.nameTa);
      if (dup && !confirm('இதே பெயரில் "' + JKSearch.displayLabel(dup) + '" ஏற்கனவே உள்ளது. மீண்டும் சேர்க்கவா?')) return;
      db.suppliers.push({ id: crypto.randomUUID(), ...v, gstin: v.gstin.toUpperCase() });
      if (await save()) toast('Supplier சேமிக்கப்பட்டார்');
    });
  }

  function addPurchase() {
    if (!db.products.length) return toast('முதலில் ஒரு பொருள் சேர்க்கவும்');
    dialog('கொள்முதல் பதிவு (Stock-In)', [
      {
        id: 'supplierId', label: 'Supplier', type: 'select',
        options: [{ value: '', label: 'General Supplier' }, ...db.suppliers.map(s => ({ value: s.id, label: JKSearch.displayLabel(s) }))]
      },
      {
        id: 'productId', label: 'பொருள்', type: 'select',
        options: db.products.map(p => ({ value: p.id, label: JKSearch.displayLabel(p) + ' (இருப்பு ' + p.qty + ')' }))
      },
      { id: 'billNo', label: 'Supplier Bill No (விருப்பம்)' },
      { id: 'qty', label: 'எண்ணிக்கை (Qty)', type: 'number', min: 1, step: '1', integer: true, required: true, value: 1 },
      { id: 'cost', label: 'வாங்கிய விலை / unit (₹)', type: 'number', min: 0, step: '0.01', required: true },
      {
        id: 'payment', label: 'Payment', type: 'select', value: 'Cash',
        options: ['Cash', 'UPI', 'Bank Transfer', 'Credit / Udhaar'].map(x => ({ value: x, label: x }))
      }
    ], async v => {
      const p = db.products.find(x => x.id === v.productId);
      if (!p) return toast('பொருள் கிடைக்கவில்லை');
      const sp = db.suppliers.find(x => x.id === v.supplierId);
      const total = round2(v.qty * v.cost);
      p.qty = Number(p.qty) + v.qty;
      db.purchases.push({
        id: crypto.randomUUID(),
        date: new Date().toISOString(),
        supplierId: v.supplierId,
        supplierName: sp ? JKSearch.displayLabel(sp) : 'General Supplier',
        productId: p.id,
        productName: JKSearch.displayLabel(p),
        billNo: v.billNo || '',
        qty: v.qty,
        cost: v.cost,
        total,
        payment: v.payment,
        paidAmount: v.payment === 'Credit / Udhaar' ? 0 : total
      });
      if (await save()) { renderBillSelectors(); toast('கொள்முதல் பதிவு செய்யப்பட்டது (+Stock)'); }
    });
  }

  function addExpense() {
    dialog('புதிய செலவு', [
      { id: 'title', label: 'செலவு விவரம்', required: true, placeholder: 'உம்: கடை வாடகை' },
      {
        id: 'category', label: 'வகை', type: 'select',
        options: ['Rent', 'Electricity', 'Salary', 'Transport', 'Maintenance', 'Other'].map(c => ({ value: c, label: c }))
      },
      { id: 'amount', label: 'தொகை (₹)', type: 'number', min: 0.01, step: '0.01', required: true }
    ], async v => {
      db.expenses.push({ id: crypto.randomUUID(), date: new Date().toISOString(), ...v });
      if (await save()) toast('செலவு சேமிக்கப்பட்டது');
    });
  }

  $('addProductBtn').onclick = addProduct;
  $('addCustomerBtn').onclick = addCustomer;
  $('addSupplierBtn').onclick = addSupplier;
  $('addPurchaseBtn').onclick = addPurchase;
  $('addExpenseBtn').onclick = addExpense;

  function renderProducts() {
    const q = $('productSearch').value;
    const rows = db.products.filter(p => JKSearch.matchesBilingual(p, q, ['sku', 'hsn']));
    $('productTotal').textContent = rows.length + ' பொருட்கள்';
    $('productsTable').innerHTML = rows.map(p => {
      const codeParts = [p.sku, p.hsn ? 'HSN ' + p.hsn : '', p.gstRate > 0 ? p.gstRate + '%' : ''].filter(Boolean);
      return '<tr><td><strong>' + esc(JKSearch.displayLabel(p)) + '</strong></td><td>' + esc(codeParts.join(' · ') || '—') + '</td><td>' + money(p.price) +
        '</td><td>' + p.qty + '</td><td><button class="table-action" data-edit="' + esc(p.id) +
        '">திருத்து</button> <button class="table-action del" data-delete="' + esc(p.id) + '">நீக்கு</button></td></tr>';
    }).join('') || '<tr><td colspan="5" class="empty">பொருட்கள் இல்லை. முதலில் பொருள் சேர்க்கவும்.</td></tr>';
  }

  function renderCustomers() {
    ensureCustomerCoupons();
    const q = $('customerSearch').value;
    $('customersTable').innerHTML = db.customers.filter(c => JKSearch.matchesBilingual(c, q, ['phone', 'couponCode'])).map(c => {
      const due = customerDue(c.id);
      const bal = round2(Number(c.couponBalance || 0));
      const cpHtml = '<span class="badge">' + esc(c.couponCode || 'CP-00') + '</span>' +
        (bal > 0 ? '<br><small class="inv-meta" style="color:var(--green,#10b981);font-weight:600">Wallet: ' + money(bal) + '</small>' : '');
      return '<tr><td><strong>' + esc(JKSearch.displayLabel(c)) + '</strong>' + (c.address ? '<br><small class="inv-meta">' + esc(c.address) + '</small>' : '') + '</td><td>' + esc(c.phone || '—') + '</td><td>' + cpHtml +
        '</td><td>' + (due > 0 ? '<span class="badge warn">' + money(due) + '</span>' : '₹0.00') +
        '</td><td><button class="table-action" data-cedit="' + esc(c.id) + '">திருத்து</button> <button class="table-action del" data-cdel="' + esc(c.id) + '">நீக்கு</button></td></tr>';
    }).join('') || '<tr><td colspan="5" class="empty">வாடிக்கையாளர்கள் இல்லை.</td></tr>';
  }

  function renderSuppliersAndPurchases() {
    $('suppliersTable').innerHTML = db.suppliers.map(s =>
      '<tr><td><strong>' + esc(JKSearch.displayLabel(s)) + '</strong></td><td>' + esc(s.phone || '—') + '</td><td>' + esc(s.gstin || '—') +
      '</td><td><button class="table-action" data-sedit="' + esc(s.id) + '">திருத்து</button> <button class="table-action del" data-sdel="' + esc(s.id) + '">நீக்கு</button></td></tr>'
    ).join('') || '<tr><td colspan="4" class="empty">Suppliers இல்லை.</td></tr>';

    $('purchasesTable').innerHTML = db.purchases.slice().reverse().map(pr => {
      const due = purchaseDue(pr);
      const dueHtml = due > 0
        ? ' <span class="badge warn">பாக்கி ' + money(due) + '</span> <button class="table-action" data-paypur="' + esc(pr.id) + '">செலுத்து</button>'
        : '';
      return '<tr><td>' + new Date(pr.date).toLocaleDateString('en-IN') + '</td><td>' + esc(pr.supplierName) +
        (pr.billNo ? '<br><small class="inv-meta">Bill: ' + esc(pr.billNo) + '</small>' : '') +
        '</td><td>' + esc(pr.productName) + '</td><td>' + pr.qty + '</td><td>' + money(pr.total) + dueHtml + '</td></tr>';
    }).join('') || '<tr><td colspan="5" class="empty">கொள்முதல் பதிவுகள் இல்லை.</td></tr>';
  }

  function renderExpenses() {
    const total = db.expenses.reduce((a, e) => a + Number(e.amount || 0), 0);
    $('expenseTotal').textContent = money(total);
    $('expenseCount').textContent = db.expenses.length;
    $('expensesTable').innerHTML = db.expenses.slice().reverse().map(ex =>
      '<tr><td>' + new Date(ex.date).toLocaleDateString('en-IN') + '</td><td><strong>' + esc(ex.title) +
      '</strong></td><td>' + esc(ex.category || 'Other') + '</td><td>' + money(ex.amount) +
      '</td><td><button class="table-action del" data-exdel="' + esc(ex.id) + '">நீக்கு</button></td></tr>'
    ).join('') || '<tr><td colspan="5" class="empty">செலவுப் பதிவுகள் இல்லை.</td></tr>';
  }

  document.addEventListener('click', async e => {
    const edit = e.target.dataset.edit;
    if (edit) {
      const p = db.products.find(x => x.id === edit);
      if (!p) return;
      dialog('பொருள் திருத்தம்', [
        { id: 'name', label: 'பெயர் (English / Primary)', value: p.name, required: true },
        { id: 'nameTa', label: 'தமிழ் பெயர் (விருப்பம்)', value: p.nameTa || '' },
        { id: 'sku', label: 'Code', value: p.sku },
        { id: 'hsn', label: 'HSN / SAC Code', value: p.hsn || '' },
        {
          id: 'gstRate', label: 'GST %', type: 'select', value: String(p.gstRate || 0),
          options: ['0', '5', '12', '18', '28'].map(r => ({ value: r, label: r + '%' }))
        },
        { id: 'price', label: 'விற்பனை விலை', type: 'number', value: p.price, min: 0, step: '0.01', required: true },
        { id: 'qty', label: 'இருப்பு', type: 'number', value: p.qty, min: 0, step: '1', integer: true },
        { id: 'min', label: 'குறைந்தபட்ச இருப்பு', type: 'number', value: p.min, min: 0, step: '1', integer: true }
      ], async v => {
        Object.assign(p, { ...v, gstRate: Number(v.gstRate || 0) });
        syncCartWithProducts();
        if (await save()) { renderBillSelectors(); toast('மாற்றம் சேமிக்கப்பட்டது'); }
      });
    }
    const del = e.target.dataset.delete;
    if (del && confirm('இந்த பொருளை நீக்கவா?')) {
      db.products = db.products.filter(x => x.id !== del);
      syncCartWithProducts();
      if (await save()) renderBillSelectors();
    }
    const ce = e.target.dataset.cedit;
    if (ce) {
      const c = db.customers.find(x => x.id === ce);
      if (!c) return;
      dialog('வாடிக்கையாளர் திருத்தம்', [
        { id: 'name', label: 'பெயர் (English / Primary)', value: c.name, required: true },
        { id: 'nameTa', label: 'தமிழ் பெயர் (விருப்பம்)', value: c.nameTa || '' },
        { id: 'phone', label: 'மொபைல் எண்', value: c.phone },
        { id: 'address', label: 'முகவரி', value: c.address }
      ], async v => {
        Object.assign(c, v);
        if (await save()) { renderBillSelectors(); toast('வாடிக்கையாளர் மாற்றம் சேமிக்கப்பட்டது'); }
      });
    }
    const cd = e.target.dataset.cdel;
    if (cd && confirm('வாடிக்கையாளரை நீக்கவா?')) {
      db.customers = db.customers.filter(x => x.id !== cd);
      if (await save()) renderBillSelectors();
    }
    const se = e.target.dataset.sedit;
    if (se) {
      const sp = db.suppliers.find(x => x.id === se);
      if (!sp) return;
      dialog('Supplier திருத்தம்', [
        { id: 'name', label: 'பெயர் (English / Primary)', value: sp.name, required: true },
        { id: 'nameTa', label: 'தமிழ் பெயர் (விருப்பம்)', value: sp.nameTa || '' },
        { id: 'phone', label: 'மொபைல் எண்', value: sp.phone || '' },
        { id: 'gstin', label: 'GSTIN', value: sp.gstin || '', maxlength: 15 },
        { id: 'address', label: 'முகவரி', value: sp.address || '' }
      ], async v => {
        Object.assign(sp, { ...v, gstin: v.gstin.toUpperCase() });
        if (await save()) toast('Supplier மாற்றம் சேமிக்கப்பட்டது');
      });
    }
    const sd = e.target.dataset.sdel;
    if (sd && confirm('இந்த Supplier-ஐ நீக்கவா?')) {
      db.suppliers = db.suppliers.filter(x => x.id !== sd);
      await save();
    }
    const pp = e.target.dataset.paypur;
    if (pp) {
      const pr = db.purchases.find(x => x.id === pp);
      if (!pr) return;
      const due = purchaseDue(pr);
      dialog('Supplier Payment', [
        { id: 'amount', label: 'செலுத்தும் தொகை (பாக்கி: ' + money(due) + ')', type: 'number', min: 0.01, step: '0.01', required: true, value: due }
      ], async v => {
        if (v.amount > due + 0.001) return toast('பாக்கியை விட அதிகமாகப் பதிவு செய்ய முடியாது');
        pr.paidAmount = round2(Math.min(pr.total, Number(pr.paidAmount || 0) + v.amount));
        if (await save()) toast('Supplier payment பதிவு செய்யப்பட்டது');
      });
    }
    const exd = e.target.dataset.exdel;
    if (exd && confirm('இந்த செலவுப் பதிவை நீக்கவா?')) {
      db.expenses = db.expenses.filter(x => x.id !== exd);
      await save();
    }
    const rem = e.target.dataset.remline;
    if (rem !== undefined) {
      lines.splice(Number(rem), 1);
      renderBillLines();
    }
    const print = e.target.dataset.print;
    if (print) {
      printInvoice(db.invoices.find(x => x.id === print));
    }
    const waId = e.target.dataset.wa;
    if (waId) {
      shareInvoiceWhatsApp(db.invoices.find(x => x.id === waId));
    }
    const pay = e.target.dataset.pay;
    if (pay) {
      const inv = db.invoices.find(x => x.id === pay);
      if (!inv || inv.status === 'cancelled') return;
      const due = invoiceDue(inv);
      dialog('கடன் வசூல் — ' + inv.number, [
        { id: 'amount', label: 'பெற்ற தொகை (பாக்கி: ' + money(due) + ')', type: 'number', min: 0.01, step: '0.01', required: true, value: due }
      ], async v => {
        if (v.amount > due + 0.001) return toast('பாக்கியை விட அதிகமாகப் பதிவு செய்ய முடியாது');
        inv.paidAmount = round2(Math.min(inv.total, Number(inv.paidAmount || 0) + v.amount));
        if (await save()) toast('வசூல் பதிவு செய்யப்பட்டது');
      });
    }
    const cancelId = e.target.dataset.cancelinv;
    if (cancelId) {
      const inv = db.invoices.find(x => x.id === cancelId);
      if (!inv || inv.status === 'cancelled') return;
      dialog('பில் ரத்து — ' + inv.number, [
        { id: 'reason', label: 'ரத்து காரணம் (Stock மீண்டும் சேர்க்கப்படும்)', required: true, placeholder: 'உம்: Customer return' }
      ], async v => {
        inv.status = 'cancelled';
        inv.cancelReason = v.reason;
        for (const item of inv.items) {
          const p = db.products.find(x => x.id === item.productId);
          if (p) p.qty = Number(p.qty) + Number(item.qty);
        }
        // Reverse Apollo-style coupon earn/redeem cleanly
        if (inv.customerId) {
          const c = db.customers.find(x => x.id === inv.customerId);
          if (c) {
            const restored = Number(c.couponBalance || 0) + Number(inv.couponRedeemed || 0) - Number(inv.couponEarned || 0);
            c.couponBalance = Math.max(0, round2(restored));
          }
        }
        if (await save()) { renderBillSelectors(); toast('பில் ரத்து செய்யப்பட்டு Stock & Coupon மீட்டெடுக்கப்பட்டது'); }
      });
    }
    const convertId = e.target.dataset.convert;
    if (convertId) {
      const q = db.invoices.find(x => x.id === convertId);
      if (!q || q.status !== 'quotation') return;
      for (const item of q.items) {
        const p = db.products.find(x => x.id === item.productId);
        if (!p || p.qty < item.qty) {
          return toast('"' + item.name + '" இருப்பில் போதுமான அளவு இல்லை');
        }
      }
      if (!confirm('இந்த Quotation-ஐ விற்பனை பில்-ஆக மாற்றவா? Stock குறையும்.')) return;
      const seq = nextInvoiceSeq();
      for (const item of q.items) {
        db.products.find(x => x.id === item.productId).qty -= item.qty;
      }
      q.number = formatInvoiceNumber(seq);
      q.date = new Date().toISOString();
      q.status = 'active';
      q.paidAmount = q.payment === 'Credit / Udhaar' ? 0 : q.total;
      db.invoiceSeq = seq;
      if (await save()) { renderBillSelectors(); toast('Quotation பில்-ஆக மாற்றப்பட்டது'); printInvoice(q); }
    }
  });

  $('productSearch').oninput = renderProducts;
  $('customerSearch').oninput = renderCustomers;

  function renderStock() {
    const total = db.products.reduce((a, p) => a + Number(p.qty), 0);
    const low = db.products.filter(p => p.qty <= p.min);
    $('stockUnits').textContent = total;
    $('stockLow').textContent = low.length;
    $('stockTable').innerHTML = db.products.map(p =>
      '<tr><td>' + esc(p.name) + '</td><td>' + p.qty + '</td><td>' + p.min +
      '</td><td><span class="badge' + (p.qty <= p.min ? ' warn' : '') + '">' + (p.qty <= p.min ? 'குறைவு' : 'சரி') +
      '</span></td><td><button class="table-action" data-edit="' + esc(p.id) + '">திருத்து</button></td></tr>'
    ).join('') || '<tr><td colspan="5" class="empty">பொருட்கள் இல்லை.</td></tr>';
  }

  function syncInlineCustomerFields() {
    if (!$('billCustName')) return;
    const cust = selectedCustomer();
    if (cust) {
      $('billCustName').value = cust.name || '';
      $('billCustPhone').value = cust.phone || '';
      $('billCustAddress').value = cust.address || '';
      if ($('billMemberWrap')) $('billMemberWrap').hidden = Boolean(cust.couponCode);
      if ($('billCustHint')) {
        $('billCustHint').textContent = cust.couponCode
          ? 'Membership Card: ' + cust.couponCode + ' · போன்/முகவரி மாற்றினால் தானாக அப்டேட் ஆகும்.'
          : 'போன்/முகவரி மாற்றினால் கஸ்டமர் விவரம் தானாக அப்டேட் ஆகும்.';
      }
    } else {
      if ($('billMemberWrap')) $('billMemberWrap').hidden = false;
      if ($('billCustHint')) {
        $('billCustHint').textContent = 'பெயர் / போன் எண் கொடுத்தால் கஸ்டமர் விவரம் தானாகவே சேமிக்கப்படும் / அப்டேட் ஆகும்.';
      }
    }
  }

  function clearInlineCustomerFields() {
    if ($('billCustName')) $('billCustName').value = '';
    if ($('billCustPhone')) $('billCustPhone').value = '';
    if ($('billCustAddress')) $('billCustAddress').value = '';
    if ($('billCustMember')) $('billCustMember').checked = false;
    if ($('billCustomerSearch')) $('billCustomerSearch').value = '';
  }

  function resolveBillingCustomer(assignCouponIfRequested) {
    const existing = selectedCustomer();
    const nameRaw = $('billCustName') ? $('billCustName').value.trim() : '';
    const phoneRaw = $('billCustPhone') ? $('billCustPhone').value.trim() : '';
    const addrRaw = $('billCustAddress') ? $('billCustAddress').value.trim() : '';
    const wantMember = Boolean($('billCustMember') && $('billCustMember').checked);

    if (existing) {
      if (nameRaw) existing.name = nameRaw;
      if ($('billCustPhone')) existing.phone = phoneRaw;
      if ($('billCustAddress')) existing.address = addrRaw;
      if (assignCouponIfRequested && wantMember && !existing.couponCode) {
        const seq = nextCouponSeq();
        db.settings.couponSeq = seq;
        existing.couponCode = formatCouponCode(seq);
        if (typeof existing.couponBalance !== 'number') existing.couponBalance = 0;
      }
      return existing;
    }

    if (!nameRaw && !phoneRaw) return null;

    // Match existing customer by exact phone number to prevent duplicates
    const phoneDigits = phoneRaw.replace(/\D/g, '');
    if (phoneDigits.length >= 7) {
      const matched = db.customers.find(c => String(c.phone || '').replace(/\D/g, '') === phoneDigits);
      if (matched) {
        if (nameRaw) matched.name = nameRaw;
        if (addrRaw) matched.address = addrRaw;
        if (assignCouponIfRequested && wantMember && !matched.couponCode) {
          const seq = nextCouponSeq();
          db.settings.couponSeq = seq;
          matched.couponCode = formatCouponCode(seq);
          if (typeof matched.couponBalance !== 'number') matched.couponBalance = 0;
        }
        return matched;
      }
    }

    // Create brand-new customer automatically from Billing inline fields
    const finalName = nameRaw || ('Customer ' + phoneRaw);
    const nameTa = (window.JKSearch && JKSearch.suggestTamilName) ? JKSearch.suggestTamilName(finalName) : '';
    const newCust = {
      id: crypto.randomUUID(),
      name: finalName,
      nameTa,
      phone: phoneRaw,
      address: addrRaw,
      couponCode: '',
      couponBalance: 0
    };
    if (wantMember) {
      const seq = nextCouponSeq();
      db.settings.couponSeq = seq;
      newCust.couponCode = formatCouponCode(seq);
    }
    db.customers.push(newCust);
    return newCust;
  }

  function renderBillSelectors() {
    ensureCustomerCoupons();
    const prevCust = $('billCustomer').value;
    const prevProd = $('billProduct').value;
    const cq = $('billCustomerSearch') ? $('billCustomerSearch').value : '';
    const pq = $('billProductSearch') ? $('billProductSearch').value : '';
    const filteredCustomers = db.customers.filter(c => JKSearch.matchesBilingual(c, cq, ['phone', 'couponCode']));
    const filteredProducts = db.products.filter(p => JKSearch.matchesBilingual(p, pq, ['sku', 'hsn']));
    $('billCustomer').innerHTML = '<option value="">+ புதிய / Walk-in கஸ்டமர்</option>' +
      filteredCustomers.map(c => '<option value="' + esc(c.id) + '">' + esc(JKSearch.displayLabel(c)) + (c.couponCode ? ' [' + esc(c.couponCode) + ']' : '') + '</option>').join('');
    if (filteredCustomers.some(c => c.id === prevCust)) $('billCustomer').value = prevCust;
    else if (cq.trim() && filteredCustomers.length === 1) $('billCustomer').value = filteredCustomers[0].id;
    $('billProduct').innerHTML = '<option value="">பொருளைத் தேர்வு செய்க</option>' +
      filteredProducts.map(p => '<option value="' + esc(p.id) + '">' + esc(JKSearch.displayLabel(p)) + ' — ' + money(p.price) + ' (இருப்பு ' + p.qty + ')</option>').join('');
    if (filteredProducts.some(p => p.id === prevProd)) $('billProduct').value = prevProd;
    else if (pq.trim() && filteredProducts.length === 1) $('billProduct').value = filteredProducts[0].id;
    $('invoiceNumberPreview').textContent = 'பில் எண்: ' + formatInvoiceNumber(nextInvoiceSeq());
    syncInlineCustomerFields();
    renderBillLines();
  }

  if ($('billCustomerSearch')) $('billCustomerSearch').oninput = renderBillSelectors;
  if ($('billCustomer')) $('billCustomer').onchange = () => {
    if ($('couponRedeemChk')) $('couponRedeemChk').checked = false;
    syncInlineCustomerFields();
    renderBillLines();
  };
  if ($('billCustMember')) $('billCustMember').onchange = renderBillLines;
  if ($('couponRedeemChk')) $('couponRedeemChk').onchange = renderBillLines;
  if ($('billProductSearch')) $('billProductSearch').oninput = renderBillSelectors;

  $('addLineBtn').onclick = () => {
    const p = db.products.find(x => x.id === $('billProduct').value);
    const qty = Number($('billQty').value);
    if (!p) return toast('முதலில் பொருளைத் தேர்வு செய்க');
    if (!Number.isInteger(qty) || qty < 1) return toast('சரியான Qty கொடுக்கவும்');
    if (qty > p.qty) return toast('இருப்பில் போதுமான அளவு இல்லை');
    const found = lines.find(x => x.productId === p.id);
    if (found) {
      if (found.qty + qty > p.qty) return toast('இருப்பில் போதுமான அளவு இல்லை');
      found.qty += qty;
    } else {
      lines.push({ productId: p.id, name: JKSearch.displayLabel(p), hsn: p.hsn || '', gstRate: Number(p.gstRate || 0), price: p.price, qty });
      if ($('billGst').value === '0' && p.gstRate > 0) {
        $('billGst').value = String(p.gstRate);
      }
    }
    renderBillLines();
  };

  function subtotal() { return round2(lines.reduce((s, l) => s + l.price * l.qty, 0)); }

  function selectedCustomer() {
    const id = $('billCustomer') ? $('billCustomer').value : '';
    return id ? db.customers.find(c => c.id === id) || null : null;
  }

  function getDiscount() {
    const raw = $('billDiscount').value.trim();
    if (raw === '') return 0;
    const d = Number(raw);
    return Number.isFinite(d) ? Math.max(0, d) : NaN;
  }

  function billTotals() {
    const sub = subtotal();
    const cust = selectedCustomer();
    const availBal = cust ? round2(Number(cust.couponBalance || 0)) : 0;
    const redeemChecked = Boolean($('couponRedeemChk') && $('couponRedeemChk').checked && cust && availBal > 0 && sub > 0);
    // Anti-double-discount rule: redeeming coupon locks extra manual discount to 0
    if ($('billDiscount')) {
      if (redeemChecked) {
        $('billDiscount').value = '0';
        $('billDiscount').disabled = true;
      } else {
        $('billDiscount').disabled = false;
      }
    }
    const couponRedeemed = redeemChecked ? round2(Math.min(availBal, sub)) : 0;
    const discRaw = redeemChecked ? 0 : getDiscount();
    const disc = Number.isFinite(discRaw) ? discRaw : 0;
    const taxable = Math.max(0, round2(sub - disc - couponRedeemed));
    const gstRate = Number($('billGst').value || 0);
    const taxAmount = round2((taxable * gstRate) / 100);
    const total = round2(taxable + taxAmount);
    const couponPct = Math.max(0, Number(db.settings.couponPercent || 0));
    const hasMemberCard = Boolean((cust && cust.couponCode) || ($('billCustMember') && $('billCustMember').checked));
    const couponEarned = hasMemberCard && couponPct > 0 && taxable > 0 ? round2((taxable * couponPct) / 100) : 0;
    return { sub, discRaw, disc, couponRedeemed, couponEarned, couponPct, taxable, gstRate, taxAmount, total, cust, availBal };
  }

  function renderBillLines() {
    $('billLines').innerHTML = lines.map((l, i) =>
      '<tr><td>' + esc(l.name) + '</td><td>' + money(l.price) + '</td><td>' + l.qty + '</td><td>' +
      money(l.price * l.qty) + '</td><td><button class="table-action del" data-remline="' + i + '">×</button></td></tr>'
    ).join('') || '<tr><td colspan="5" class="empty">பொருட்களைச் சேர்க்கவும்.</td></tr>';
    const t = billTotals();
    if ($('couponCardBox')) {
      if (t.cust) {
        $('couponCardBox').hidden = false;
        $('couponCardCode').textContent = '🎫 ' + (t.cust.couponCode || 'CP-01') + ' — ' + t.cust.name;
        $('couponCardBal').textContent = 'Wallet: ' + money(t.availBal);
        if ($('couponRedeemWrap')) {
          $('couponRedeemWrap').hidden = t.availBal <= 0 || t.sub <= 0;
          $('couponRedeemAmt').textContent = money(Math.min(t.availBal, t.sub));
        }
        if ($('couponEarnPreview')) {
          const parts = [];
          if (t.couponRedeemed > 0) parts.push('கூப்பன் கழிக்கப்பட்டதால் கூடுதல் Discount பூட்டப்பட்டது.');
          if (t.couponPct > 0) parts.push('இந்த பில்லிற்கு ' + t.couponPct + '% → +' + money(t.couponEarned) + ' அடுத்தமுறைக்குச் சேரும்.');
          $('couponEarnPreview').textContent = parts.join(' ');
        }
      } else {
        $('couponCardBox').hidden = true;
      }
    }
    $('billSubtotal').textContent = money(t.sub);
    $('billTax').textContent = money(t.taxAmount) + (t.gstRate > 0 ? ' (' + (t.gstRate / 2) + '%+' + (t.gstRate / 2) + '%)' : '');
    $('billGrand').textContent = money(t.total);
  }

  $('billDiscount').oninput = renderBillLines;
  $('billGst').onchange = renderBillLines;
  $('billPayment').onchange = () => {
    $('paidNowWrap').hidden = $('billPayment').value !== 'Credit / Udhaar';
  };

  $('saveBillBtn').onclick = async () => {
    syncCartWithProducts();
    if (!lines.length) { renderBillLines(); return toast('பில்லில் பொருட்கள் சேர்க்கவும்'); }
    const t = billTotals();
    if (!Number.isFinite(t.discRaw) || t.discRaw < 0) return toast('சரியான Discount கொடுக்கவும்');
    if (t.disc + t.couponRedeemed > t.sub) return toast('Discount / Coupon subtotal-ஐ விட அதிகமாக இருக்கக்கூடாது');
    for (const l of lines) {
      const p = db.products.find(x => x.id === l.productId);
      if (!p || p.qty < l.qty) return toast('Stock மாறியுள்ளது. மீண்டும் சரிபார்க்கவும்');
    }
    const payment = $('billPayment').value;
    let paidAmount = t.total;
    if (payment === 'Credit / Udhaar') {
      const rawPaid = $('billPaidNow').value.trim();
      paidAmount = rawPaid === '' ? 0 : Number(rawPaid);
      if (!Number.isFinite(paidAmount) || paidAmount < 0 || paidAmount > t.total) {
        return toast('சரியான பெற்ற தொகை கொடுக்கவும்');
      }
    }
    const prevLines = lines.map(x => ({ ...x }));
    const seq = nextInvoiceSeq();
    const resolvedCust = resolveBillingCustomer(true);
    const inv = {
      id: crypto.randomUUID(),
      number: formatInvoiceNumber(seq),
      date: new Date().toISOString(),
      customerId: resolvedCust ? resolvedCust.id : '',
      customer: resolvedCust ? resolvedCust.name : 'Walk-in customer',
      items: prevLines,
      subtotal: t.sub,
      discount: t.disc,
      couponCode: resolvedCust ? (resolvedCust.couponCode || '') : '',
      couponRedeemed: t.couponRedeemed,
      couponEarned: resolvedCust && resolvedCust.couponCode ? t.couponEarned : 0,
      gstRate: t.gstRate,
      taxAmount: t.taxAmount,
      total: t.total,
      payment,
      paidAmount: round2(paidAmount),
      status: 'active',
      cancelReason: ''
    };
    for (const l of prevLines) db.products.find(x => x.id === l.productId).qty -= l.qty;
    if (resolvedCust) {
      resolvedCust.couponBalance = Math.max(0, round2(Number(resolvedCust.couponBalance || 0) - t.couponRedeemed + inv.couponEarned));
    }
    db.invoices.push(inv);
    db.invoiceSeq = seq;
    if (await save()) {
      lines = [];
      if ($('couponRedeemChk')) $('couponRedeemChk').checked = false;
      $('billDiscount').value = 0;
      $('billDiscount').disabled = false;
      $('billPaidNow').value = 0;
      $('billCustomer').value = '';
      clearInlineCustomerFields();
      renderBillSelectors();
      toast('பில் சேமிக்கப்பட்டது' + (inv.couponEarned > 0 ? ' (' + inv.couponCode + ' +' + money(inv.couponEarned) + ')' : (inv.couponCode ? ' (' + inv.couponCode + ')' : '')));
      printInvoice(inv);
    } else {
      lines = prevLines;
      renderBillLines();
    }
  };

  if ($('saveQuoteBtn')) {
    $('saveQuoteBtn').onclick = async () => {
      syncCartWithProducts();
      if (!lines.length) { renderBillLines(); return toast('Quotation-ல் பொருட்கள் சேர்க்கவும்'); }
      const t = billTotals();
      if (!Number.isFinite(t.discRaw) || t.discRaw < 0) return toast('சரியான Discount கொடுக்கவும்');
      if (t.disc > t.sub) return toast('Discount subtotal-ஐ விட அதிகமாக இருக்கக்கூடாது');
      const resolvedCust = resolveBillingCustomer(true);
      const quote = {
        id: crypto.randomUUID(),
        number: nextQuoteNumber(),
        date: new Date().toISOString(),
        customerId: resolvedCust ? resolvedCust.id : '',
        customer: resolvedCust ? resolvedCust.name : 'Walk-in customer',
        items: lines.map(x => ({ ...x })),
        subtotal: t.sub,
        discount: t.disc,
        gstRate: t.gstRate,
        taxAmount: t.taxAmount,
        total: t.total,
        payment: $('billPayment').value,
        paidAmount: 0,
        status: 'quotation',
        cancelReason: ''
      };
      db.invoices.push(quote);
      if (await save()) {
        lines = [];
        if ($('couponRedeemChk')) $('couponRedeemChk').checked = false;
        $('billDiscount').value = 0;
        $('billDiscount').disabled = false;
        $('billCustomer').value = '';
        clearInlineCustomerFields();
        renderBillSelectors();
        toast('Quotation சேமிக்கப்பட்டது (Stock குறையாது)');
        printInvoice(quote);
      }
    };
  }

  function formatWhatsAppMessage(inv, cust, tplKey) {
    const store = db.settings.name || 'JayaKumar Bill';
    const due = invoiceDue(inv);
    const items = inv.items || [];
    const linesTxt = items.map(x => '• ' + x.name + ' x' + x.qty + ' = ' + money(x.price * x.qty)).join('\n');
    const code = (inv.couponCode || (cust && cust.couponCode) || '');
    const wallet = cust ? Number(cust.couponBalance || 0) : 0;
    const upiId = db.settings.invoiceTemplate && db.settings.invoiceTemplate.upiId ? db.settings.invoiceTemplate.upiId.trim() : '';
    const payAmt = (inv.status !== 'quotation' && due > 0) ? due : Number(inv.total || 0);
    const dateStr = new Date(inv.date).toLocaleDateString('en-IN');

    if (tplKey === 'short') {
      return [
        '*' + store + '* | ' + inv.number + ' (' + dateStr + ')',
        'Customer: ' + inv.customer,
        'Total: *' + money(inv.total) + '*' + (due > 0 ? ' | Due: *' + money(due) + '*' : ' (Paid)'),
        code ? '🎫 ' + code + ' | Wallet: ' + money(wallet) : '',
        'நன்றி! 🙏'
      ].filter(Boolean).join('\n');
    }

    if (tplKey === 'tamil') {
      return [
        'வணக்கம் ' + inv.customer + ' 🙏',
        '*' + store + '* கடையில் பொருட்கள் வாங்கியதற்கு மிக்க நன்றி!',
        'பில் எண்: *' + inv.number + '* (' + dateStr + ')',
        '-------------------',
        linesTxt,
        '-------------------',
        'மொத்த தொகை: *' + money(inv.total) + '*',
        due > 0 ? 'செலுத்த வேண்டிய பாக்கி: *' + money(due) + '*' : 'நிலை: முழுமையாகச் செலுத்தப்பட்டது ✓',
        code ? '🎫 உங்கள் கார்டு: *' + code + '* | அடுத்தமுறை Wallet: *' + money(wallet) + '*' : '',
        upiId && payAmt > 0 ? 'UPI: ' + upiId + ' (' + money(payAmt) + ')' : '',
        '\nமீண்டும் வருக! 😊'
      ].filter(Boolean).join('\n');
    }

    if (tplKey === 'reminder') {
      const remAmt = due > 0 ? due : inv.total;
      return [
        'அன்பார்ந்த ' + inv.customer + ' அவர்களுக்கு வணக்கம் 🙏',
        '*' + store + '* — பில் பாக்கி நினைவூட்டல் (Payment Reminder)',
        'பில் எண்: ' + inv.number + ' (' + dateStr + ')',
        'மொத்த பில்: ' + money(inv.total),
        'செலுத்தியது: ' + money(inv.paidAmount || 0),
        '*பாக்கி தொகை: ' + money(remAmt) + '*',
        upiId ? 'UPI மூலம் செலுத்த: *' + upiId + '* (' + money(remAmt) + ')' : '',
        '\nவிரைவில் செலுத்தும்படி அன்புடன் கேட்டுக்கொள்கிறோம். நன்றி!'
      ].filter(Boolean).join('\n');
    }

    if (tplKey === 'coupon') {
      return [
        '🎉 *' + store + ' — Membership Rewards!*',
        'வணக்கம் ' + inv.customer + ',',
        'பில் ' + inv.number + ' — மொத்தம்: *' + money(inv.total) + '*',
        inv.couponRedeemed > 0 ? '✅ இன்று பயன்படுத்திய கூப்பன்: *-' + money(inv.couponRedeemed) + '*' : '',
        code ? '🎫 *Card No:* ' + code : '',
        inv.couponEarned > 0 ? '💰 *இன்று கூப்பனில் சேர்ந்தது:* +' + money(inv.couponEarned) : '',
        code ? '👉 *அடுத்தமுறை கழிக்கக்கூடிய Wallet இருப்பு:* ' + money(wallet) : '',
        '(குறிப்பு: கூப்பன் கழிக்கும்போது கூடுதல் தள்ளுபடி பொருந்தாது.)',
        '\nநன்றி! மீண்டும் வருக 🙏'
      ].filter(Boolean).join('\n');
    }

    // Default: standard bilingual
    const msgParts = [
      '*' + store + '*',
      (inv.status === 'quotation' ? 'Quotation' : 'Invoice') + ': ' + inv.number,
      'Date: ' + dateStr,
      'Customer: ' + inv.customer,
      '-------------------',
      linesTxt,
      '-------------------',
      'Subtotal: ' + money(inv.subtotal)
    ];
    if (inv.discount > 0) msgParts.push('Discount: -' + money(inv.discount));
    if (inv.couponRedeemed > 0) msgParts.push('Coupon Used (' + code + '): -' + money(inv.couponRedeemed));
    if (inv.gstRate > 0) msgParts.push('GST (' + inv.gstRate + '%): ' + money(inv.taxAmount));
    msgParts.push('*Grand Total: ' + money(inv.total) + '*');
    if (inv.status !== 'quotation') {
      msgParts.push('Payment: ' + inv.payment + (due > 0 ? ' (Balance Due: ' + money(due) + ')' : ' (Paid)'));
    }
    if (upiId && payAmt > 0 && due > 0) msgParts.push('UPI Pay: ' + upiId + ' (' + money(payAmt) + ')');
    if (code) {
      msgParts.push('-------------------');
      msgParts.push('🎫 *Membership Card:* ' + code);
      if (inv.couponEarned > 0) msgParts.push('இன்று கூப்பனில் சேர்ந்தது: *+' + money(inv.couponEarned) + '*');
      msgParts.push('அடுத்த முறை பயன்படுத்த Wallet இருப்பு: *' + money(wallet) + '*');
    }
    msgParts.push('\nநன்றி! மீண்டும் வருக 🙏');
    return msgParts.join('\n');
  }

  function renderWaPreview() {
    const el = $('waTemplatePreview');
    if (!el) return;
    const key = $('waTemplate') ? $('waTemplate').value : (db.settings.waTemplate || 'standard');
    const sampleInv = {
      number: 'JB-0042', date: new Date().toISOString(), customer: 'Surya',
      items: [{ name: 'Steel Cooker 5L', qty: 1, price: 1000 }],
      subtotal: 1000, discount: 0, couponCode: 'CP-01', couponRedeemed: 0, couponEarned: 50,
      gstRate: 0, taxAmount: 0, total: 1000, payment: 'UPI', paidAmount: 1000, status: 'active'
    };
    el.textContent = formatWhatsAppMessage(sampleInv, { couponCode: 'CP-01', couponBalance: 50 }, key);
  }
  if ($('waTemplate')) $('waTemplate').onchange = renderWaPreview;

  function shareInvoiceWhatsApp(inv) {
    if (!inv) return;
    const cust = db.customers.find(c => c.id === inv.customerId || c.name === inv.customer) || null;
    const phoneRaw = cust && cust.phone ? String(cust.phone).replace(/\D/g, '') : '';
    const phoneIntl = phoneRaw.length === 10 ? '91' + phoneRaw : phoneRaw;
    const tplKey = db.settings.waTemplate || 'standard';
    const text = formatWhatsAppMessage(inv, cust, tplKey);
    const url = 'https://wa.me/' + (phoneIntl || '') + '?text=' + encodeURIComponent(text);
    window.open(url, '_blank', 'noopener');
  }

  function printInvoice(inv, overrideTpl) {
    if (!inv) return;
    const w = window.open('', '_blank');
    if (!w) return toast('Print திறக்க browser popup அனுமதி கொடுக்கவும்');
    const tpl = overrideTpl || (window.JKInvoiceEditor ? JKInvoiceEditor.normalizeTemplate(db.settings.invoiceTemplate, db.settings.printFormat) : null);
    const cust = db.customers.find(c => c.id === inv.customerId || c.name === inv.customer || (window.JKSearch && JKSearch.displayLabel(c) === inv.customer)) || null;
    const markup = window.JKInvoiceEditor
      ? JKInvoiceEditor.renderInvoiceMarkup(inv, db.settings, tpl, cust, db.products)
      : '';
    const pageSize = tpl ? (tpl.paperSize === 'thermal58' ? '58mm auto' : (tpl.paperSize === 'thermal80' ? '80mm auto' : (tpl.paperSize === 'a5' ? 'A5' : 'A4'))) : 'A4';
    w.document.write(
      '<!doctype html><html><head><meta charset="utf-8"><title>' + esc(inv.number) + '</title>' +
      '<style>@page{size:' + pageSize + ';margin:8mm}*{box-sizing:border-box}body{margin:0;padding:8px;background:#fff;color:#0f172a}@media print{body{padding:0}}</style>' +
      '</head><body>' + markup + '<script>window.onload=()=>window.print()<\/script></body></html>'
    );
    w.document.close();
  }

  function renderInvoices() {
    const html = (arr, showActions) => arr.slice().reverse().map(i => {
      const due = invoiceDue(i);
      const badge = i.status === 'cancelled'
        ? ' <span class="badge cancel">Cancelled</span>'
        : (i.status === 'quotation'
          ? ' <span class="badge">Quotation</span>'
          : (due > 0 ? ' <span class="badge warn">பாக்கி ' + money(due) + '</span>' : ''));
      const cpMeta = i.couponCode
        ? ' · 🎫 ' + esc(i.couponCode) + (i.couponEarned > 0 ? ' (+' + money(i.couponEarned) + ')' : '')
        : '';
      const actions = '<button class="table-action" data-print="' + esc(i.id) + '">Print</button>' +
        ' <button class="table-action" style="color:#10b981;border-color:rgba(16,185,129,0.4)" data-wa="' + esc(i.id) + '">WhatsApp</button>' +
        (showActions && i.status === 'quotation' ? ' <button class="table-action" data-convert="' + esc(i.id) + '">பில் ஆக்கு</button>' : '') +
        (showActions && i.status === 'active' && due > 0 ? ' <button class="table-action" data-pay="' + esc(i.id) + '">வசூல்</button>' : '') +
        (showActions && i.status === 'active' ? ' <button class="table-action del" data-cancelinv="' + esc(i.id) + '">ரத்து</button>' : '');
      return '<div class="summary-row"><span><b>' + esc(i.number) + '</b> · ' + esc(i.customer) + badge +
        '<br><small class="inv-meta">' + new Date(i.date).toLocaleDateString('en-IN') +
        (i.gstRate > 0 ? ' · GST ' + i.gstRate + '%' : '') + cpMeta + '</small></span>' +
        '<span><b>' + money(i.total) + '</b> ' + actions + '</span></div>';
    }).join('');
    $('recentInvoices').innerHTML = html(db.invoices.slice(-5), false) || '<div class="empty">இன்னும் பில்கள் இல்லை.</div>';
    $('invoiceHistory').innerHTML = html(db.invoices, true) || '<div class="empty">பில்கள் இல்லை.</div>';
  }

  function renderDashboard() {
    const key = today();
    const active = db.invoices.filter(i => i.status === 'active');
    const sales = active.filter(i => localDateKey(i.date) === key).reduce((a, i) => a + Number(i.total || 0), 0);
    const due = active.reduce((a, i) => a + invoiceDue(i), 0);
    $('todaySales').textContent = money(sales);
    $('pendingDue').textContent = money(due);
    $('productCount').textContent = db.products.length;
    $('lowStockCount').textContent = db.products.filter(p => p.qty <= p.min).length;
    $('companyNameSide').textContent = db.settings.name;
  }

  let reportRange = 'all';
  function renderReports() {
    const activeAll = db.invoices.filter(i => i.status === 'active');
    const supplierDue = db.purchases.reduce((a, p) => a + purchaseDue(p), 0);
    let sales = activeAll.reduce((a, i) => a + Number(i.total || 0), 0);
    let purchases = db.purchases.reduce((a, p) => a + Number(p.total || 0), 0);
    let expenses = db.expenses.reduce((a, e) => a + Number(e.amount || 0), 0);
    let billCount = activeAll.length;
    let avgBill = billCount ? sales / billCount : 0;
    let totalTax = round2(activeAll.reduce((a, i) => a + Number(i.taxAmount || 0), 0));
    if (window.JKReports && $('advancedReportsRoot')) {
      const data = JKReports.renderAdvancedReports($('advancedReportsRoot'), db, reportRange);
      sales = data.sales;
      purchases = data.purchaseTotal;
      expenses = data.expenseTotal;
      billCount = data.billCount;
      avgBill = data.avgBill;
      totalTax = round2(data.gstSlabs.reduce((a, s) => a + Number(s.tax || 0), 0));
    }
    const taxable = round2(sales - totalTax);
    const cgst = round2(totalTax / 2);
    const sgst = round2(totalTax - cgst);
    $('reportSales').textContent = money(sales);
    $('reportBills').textContent = billCount + ' active பில்கள்';
    $('reportPurchases').textContent = money(purchases);
    if ($('reportSupplierDue')) $('reportSupplierDue').textContent = 'Supplier பாக்கி: ' + money(supplierDue);
    $('reportExpenses').textContent = money(expenses);
    $('reportNet').textContent = money(sales - purchases - expenses);
    $('reportAverage').textContent = 'சராசரி பில்: ' + money(avgBill);
    if ($('gstTaxable')) $('gstTaxable').textContent = money(taxable);
    if ($('gstCgst')) $('gstCgst').textContent = money(cgst);
    if ($('gstSgst')) $('gstSgst').textContent = money(sgst);
    if ($('gstTotal')) $('gstTotal').textContent = money(totalTax);
  }
  if ($('reportFilterBar')) {
    $('reportFilterBar').querySelectorAll('[data-range]').forEach(btn => {
      btn.onclick = () => {
        reportRange = btn.dataset.range;
        $('reportFilterBar').querySelectorAll('[data-range]').forEach(b => b.classList.toggle('active', b === btn));
        renderReports();
      };
    });
  }

  function renderSettings() {
    $('storeName').value = db.settings.name;
    $('storePhone').value = db.settings.phone;
    $('storeGstin').value = db.settings.gstin || '';
    $('storeAddress').value = db.settings.address;
    if ($('couponPercent')) $('couponPercent').value = Number(db.settings.couponPercent || 0);
    if ($('waTemplate')) $('waTemplate').value = db.settings.waTemplate || 'standard';
    renderWaPreview();
    $('printFormat').value = db.settings.printFormat || 'a4';
    const pinLocked = Boolean(db.security && db.security.lockEnabled);
    const bioLocked = Boolean(db.security && db.security.bioEnabled && db.security.bioCredentialId);
    const anyLock = pinLocked || bioLocked;
    $('lockStatusText').textContent = pinLocked
      ? 'PIN Lock இயக்கத்தில் உள்ளது (' + (db.security.lockTimeoutMin || 5) + ' நிமிடம் inactivity-ல் தானாகப் பூட்டும்).'
      : 'App Lock நிறுத்தப்பட்டுள்ளது.';
    $('disableLockBtn').hidden = !pinLocked;
    if ($('bioStatusText')) {
      $('bioStatusText').textContent = bioLocked
        ? 'Fingerprint / Face ID பயோமெட்ரிக் லாகின் இயக்கத்தில் உள்ளது.'
        : 'பயோமெட்ரிக் லாகின் அமைக்கப்படவில்லை (Chrome Android / Safari / Windows Hello ஆதரிக்கும்).';
    }
    if ($('disableBioBtn')) $('disableBioBtn').hidden = !bioLocked;
    $('lockAppBtn').hidden = !anyLock;
  }

  function renderAll() {
    renderDashboard();
    renderProducts();
    renderCustomers();
    renderSuppliersAndPurchases();
    renderExpenses();
    renderStock();
    renderInvoices();
    renderReports();
    renderSettings();
  }

  $('saveSettingsBtn').onclick = async () => {
    const pctRaw = $('couponPercent') ? Number($('couponPercent').value || 0) : 0;
    const couponPercent = Number.isFinite(pctRaw) ? Math.max(0, Math.min(50, pctRaw)) : 0;
    db.settings = {
      ...db.settings,
      name: $('storeName').value.trim() || 'என் கடை',
      phone: $('storePhone').value.trim(),
      gstin: $('storeGstin').value.trim().toUpperCase(),
      address: $('storeAddress').value.trim(),
      couponPercent,
      waTemplate: $('waTemplate') ? $('waTemplate').value : (db.settings.waTemplate || 'standard'),
      printFormat: $('printFormat').value
    };
    if (await save()) toast('அமைப்புகள் சேமிக்கப்பட்டன');
  };

  function download(name, data, type) {
    const a = document.createElement('a');
    const url = URL.createObjectURL(new Blob([data], { type }));
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }

  $('backupBtn').onclick = () => download('jayakumar-bill-backup-' + today() + '.json', JSON.stringify(db, null, 2), 'application/json');

  $('encBackupBtn').onclick = () => {
    dialog('Encrypted Backup (AES-GCM)', [
      { id: 'password', label: 'Backup Password (குறைந்தது 4 எழுத்துக்கள்)', type: 'password', required: true }
    ], async v => {
      if (v.password.length < 4) return toast('குறைந்தது 4 எழுத்துக்கள் தேவை');
      try {
        const envelope = await JKCrypto.encryptBackup(db, v.password);
        download('jayakumar-bill-encrypted-' + today() + '.json', JSON.stringify(envelope, null, 2), 'application/json');
        toast('Encrypted backup பதிவிறக்கம் செய்யப்பட்டது');
      } catch (err) {
        console.error('Encrypt backup failed', err);
        toast('Encryption செய்ய முடியவில்லை');
      }
    });
  };

  $('exportBtn').onclick = () => {
    const rows = [
      ['Invoice', 'Status', 'Date', 'Customer', 'Subtotal', 'Discount', 'GST%', 'Tax', 'Total', 'Paid', 'Due', 'Payment'],
      ...db.invoices.map(i => [
        i.number, i.status || 'active', i.date, i.customer, i.subtotal, i.discount,
        i.gstRate || 0, i.taxAmount || 0, i.total, i.paidAmount ?? i.total, invoiceDue(i), i.payment
      ])
    ];
    download('sales-' + today() + '.csv', '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\n'), 'text/csv');
  };

  $('restoreInput').onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const parsed = JSON.parse(await f.text());
      if (window.JKCrypto && JKCrypto.isEncryptedEnvelope(parsed)) {
        dialog('Encrypted Backup Restore', [
          { id: 'password', label: 'Backup Password உள்ளிடவும்', type: 'password', required: true }
        ], async v => {
          try {
            const decrypted = normalizeState(JKStorage.validateState(await JKCrypto.decryptBackup(parsed, v.password)));
            if (confirm('தற்போதைய தரவு மாற்றப்பட்டு encrypted backup ஏற்றப்படும். தொடரவா?')) {
              await JKStorage.save(decrypted);
              db = decrypted;
              lastSavedDb = cloneState(db);
              lines = [];
              renderAll();
              renderBillSelectors();
              toast('Encrypted backup restore செய்யப்பட்டது');
            }
          } catch (err) {
            console.error('Encrypted restore failed', err);
            toast('தவறான Password அல்லது சேதமடைந்த கோப்பு');
          }
        });
      } else {
        const d = normalizeState(JKStorage.validateState(parsed));
        if (confirm('தற்போதைய தரவு மாற்றப்பட்டு backup தரவு ஏற்றப்படும். தொடரவா?')) {
          await JKStorage.save(d);
          db = d;
          lastSavedDb = cloneState(d);
          lines = [];
          renderAll();
          renderBillSelectors();
          toast('Backup restore செய்யப்பட்டது');
        }
      }
    } catch (error) {
      console.error('Backup restore failed', error);
      toast('சரியான backup JSON கோப்பு அல்ல');
    }
    e.target.value = '';
  };

  $('clearDataBtn').onclick = async () => {
    if (confirm('உறுதியாக எல்லா தரவையும் அழிக்கவா? முதலில் backup எடுத்துள்ளீர்களா?')) {
      db = blank();
      lines = [];
      if (await save()) { renderBillSelectors(); toast('தரவு அழிக்கப்பட்டது'); }
    }
  };

  // --- Google Drive Encrypted Backup (appDataFolder, in-memory token only) ---
  function updateDriveUi() {
    const connected = Boolean(window.JKGDrive && JKGDrive.isConnected());
    if ($('driveDisconnectBtn')) $('driveDisconnectBtn').hidden = !connected;
    if ($('driveConnectBtn')) $('driveConnectBtn').textContent = connected ? 'Drive இணைக்கப்பட்டது ✓' : 'Google Drive இணை';
    if ($('driveStatusText')) {
      $('driveStatusText').textContent = connected
        ? 'Google Drive இணைக்கப்பட்டுள்ளது (appDataFolder). AES-GCM encrypted backup எடுக்கலாம்.'
        : 'இணையத்தில் இணைக்கவும் — உங்கள் மறைக்கப்பட்ட appDataFolder-ல் மட்டுமே AES-GCM encrypted கோப்பு சேமிக்கப்படும். (இது live sync அல்ல.)';
    }
  }

  if ($('driveConnectBtn')) {
    $('driveConnectBtn').onclick = async () => {
      try {
        await JKGDrive.requestAccessToken();
        updateDriveUi();
        toast('Google Drive இணைக்கப்பட்டது');
      } catch (err) {
        console.error('Drive connect failed', err);
        toast('Drive இணைக்க முடியவில்லை: ' + (err.message || 'Check popup/internet'));
      }
    };
  }

  if ($('driveDisconnectBtn')) {
    $('driveDisconnectBtn').onclick = () => {
      JKGDrive.signOut();
      updateDriveUi();
      toast('Google Drive துண்டிக்கப்பட்டது');
    };
  }

  if ($('driveBackupBtn')) {
    $('driveBackupBtn').onclick = () => {
      dialog('Google Drive Encrypted Backup', [
        { id: 'password', label: 'Backup Password (குறைந்தது 4 எழுத்துக்கள்)', type: 'password', required: true }
      ], async v => {
        if (v.password.length < 4) return toast('குறைந்தது 4 எழுத்துக்கள் தேவை');
        try {
          const envelope = await JKCrypto.encryptBackup(db, v.password);
          const name = 'jayakumar-bill-' + today() + '-' + Date.now() + '.json';
          await JKGDrive.uploadEncryptedBackup(envelope, name);
          updateDriveUi();
          toast('Google Drive-ல் encrypted backup சேமிக்கப்பட்டது');
        } catch (err) {
          console.error('Drive backup failed', err);
          toast('Drive backup தோல்வி: ' + (err.message || 'Error'));
        }
      });
    };
  }

  if ($('driveRestoreBtn')) {
    $('driveRestoreBtn').onclick = async () => {
      try {
        const files = await JKGDrive.listBackups();
        updateDriveUi();
        if (!files.length) return toast('Google Drive-ல் backup கோப்புகள் இல்லை');
        dialog('Google Drive Restore', [
          {
            id: 'fileId', label: 'Backup கோப்பைத் தேர்வு செய்க', type: 'select',
            options: files.map(f => ({
              value: f.id,
              label: (f.name || 'Backup') + (f.createdTime ? ' · ' + new Date(f.createdTime).toLocaleString('en-IN') : '')
            }))
          },
          { id: 'password', label: 'Backup Password உள்ளிடவும்', type: 'password', required: true }
        ], async v => {
          try {
            const envelope = await JKGDrive.downloadBackup(v.fileId);
            const decrypted = normalizeState(JKStorage.validateState(await JKCrypto.decryptBackup(envelope, v.password)));
            if (confirm('தற்போதைய தரவு மாற்றப்பட்டு Drive backup ஏற்றப்படும். தொடரவா?')) {
              await JKStorage.save(decrypted);
              db = decrypted;
              lastSavedDb = cloneState(db);
              lines = [];
              renderAll();
              renderBillSelectors();
              toast('Drive encrypted backup restore செய்யப்பட்டது');
            }
          } catch (err) {
            console.error('Drive restore failed', err);
            toast('தவறான Password அல்லது சேதமடைந்த Drive backup');
          }
        });
      } catch (err) {
        console.error('Drive list failed', err);
        toast('Drive backup பட்டியலைப் பெற முடியவில்லை');
      }
    };
  }

  // --- App Lock (WebAuthn Biometric + PBKDF2-SHA256 PIN) ---
  function hasAnyLock() {
    if (!db || !db.security) return false;
    return Boolean(db.security.lockEnabled || (db.security.bioEnabled && db.security.bioCredentialId));
  }

  function showLockScreen() {
    if (!hasAnyLock()) return;
    const pinOn = Boolean(db.security.lockEnabled);
    const bioOn = Boolean(db.security.bioEnabled && db.security.bioCredentialId);
    $('unlockInput').value = '';
    $('unlockError').textContent = '';
    if ($('bioUnlockBtn')) $('bioUnlockBtn').hidden = !bioOn;
    if ($('lockDivider')) $('lockDivider').hidden = !(bioOn && pinOn);
    $('unlockInput').hidden = !pinOn;
    $('unlockBtn').hidden = !pinOn;
    $('lockScreen').hidden = false;
    if (pinOn && !bioOn) $('unlockInput').focus();
  }

  function resetIdleTimer() {
    clearTimeout(idleTimer);
    if (!hasAnyLock()) return;
    const ms = Math.max(1, Number(db.security.lockTimeoutMin || 5)) * 60 * 1000;
    idleTimer = setTimeout(showLockScreen, ms);
  }

  ['click', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, resetIdleTimer, { passive: true }));
  $('lockAppBtn').onclick = showLockScreen;

  if ($('enableBioBtn')) {
    $('enableBioBtn').onclick = async () => {
      try {
        if (!window.JKBiometric) throw new Error('Biometric module unavailable.');
        const credId = await JKBiometric.register(db.settings.name || 'Store Owner');
        db.security = { ...db.security, bioEnabled: true, bioCredentialId: credId };
        if (await save()) { resetIdleTimer(); toast('பயோமெட்ரிக் லாகின் இயக்கப்பட்டது!'); }
      } catch (err) {
        console.error('Biometric setup failed', err);
        toast('பயோமெட்ரிக் அமைக்க முடியவில்லை: ' + (err.message || 'இந்த சாதனத்தில் ஆதரவு இல்லை'));
      }
    };
  }

  if ($('disableBioBtn')) {
    $('disableBioBtn').onclick = () => {
      if (!confirm('பயோமெட்ரிக் லாகினை நீக்கவா?')) return;
      db.security = { ...db.security, bioEnabled: false, bioCredentialId: '' };
      save().then(ok => { if (ok) toast('பயோமெட்ரிக் லாகின் நீக்கப்பட்டது'); });
    };
  }

  if ($('bioUnlockBtn')) {
    $('bioUnlockBtn').onclick = async () => {
      try {
        const ok = await JKBiometric.authenticate(db.security.bioCredentialId);
        if (ok) {
          $('lockScreen').hidden = true;
          $('unlockError').textContent = '';
          resetIdleTimer();
        } else {
          $('unlockError').textContent = 'பயோமெட்ரிக் சரிபார்ப்பு தோல்வியடைந்தது.';
        }
      } catch (err) {
        console.error('Biometric unlock failed', err);
        $('unlockError').textContent = 'பயோமெட்ரிக் ரத்து செய்யப்பட்டது அல்லது தோல்வி.';
      }
    };
  }

  $('setupLockBtn').onclick = () => {
    dialog('App Lock Passcode அமைக்க', [
      { id: 'passcode', label: 'புதிய PIN / Passcode (குறைந்தது 4 எழுத்துக்கள்)', type: 'password', required: true },
      { id: 'timeout', label: 'Auto-lock நேரம் (நிமிடங்கள்)', type: 'number', min: 1, step: '1', integer: true, value: db.security.lockTimeoutMin || 5 }
    ], async v => {
      if (v.passcode.length < 4) return toast('குறைந்தது 4 எழுத்துக்கள் தேவை');
      const { salt, hash } = await JKCrypto.hashPasscode(v.passcode);
      db.security = { ...db.security, lockEnabled: true, lockSalt: salt, lockHash: hash, lockTimeoutMin: v.timeout };
      if (await save()) { resetIdleTimer(); toast('App Lock இயக்கப்பட்டது'); }
    });
  };

  $('disableLockBtn').onclick = () => {
    if (!confirm('App Lock-ஐ நீக்கவா?')) return;
    db.security = { ...db.security, lockEnabled: false, lockSalt: '', lockHash: '', lockTimeoutMin: 5 };
    save().then(ok => { if (ok) { clearTimeout(idleTimer); toast('App Lock நீக்கப்பட்டது'); } });
  };

  $('unlockBtn').onclick = async () => {
    const ok = await JKCrypto.verifyPasscode($('unlockInput').value, db.security.lockSalt, db.security.lockHash);
    if (ok) {
      $('lockScreen').hidden = true;
      $('unlockError').textContent = '';
      resetIdleTimer();
    } else {
      $('unlockError').textContent = 'தவறான Passcode. மீண்டும் முயற்சிக்கவும்.';
    }
  };
  $('unlockInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('unlockBtn').click(); });

  if ($('openInvoiceEditorBtn')) {
    $('openInvoiceEditorBtn').onclick = () => go('invoice-editor');
  }

  // --- Liquid Glass Dark / Light Theme Toggle ---
  function applyTheme(mode) {
    const m = mode === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', m);
    try { localStorage.setItem('jk_bill_theme', m); } catch (_) {}
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', m === 'dark' ? '#07090f' : '#f1f5f9');
    if ($('themeToggleBtn')) $('themeToggleBtn').textContent = m === 'dark' ? '☀️' : '🌙';
    if (window.AndroidTheme && typeof window.AndroidTheme.setDarkBars === 'function') {
      try { window.AndroidTheme.setDarkBars(m === 'dark'); } catch (_) {}
    }
  }
  const savedTheme = (() => { try { return localStorage.getItem('jk_bill_theme') || 'dark'; } catch (_) { return 'dark'; } })();
  applyTheme(savedTheme);
  if ($('themeToggleBtn')) {
    $('themeToggleBtn').onclick = () => {
      const curr = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      applyTheme(curr === 'dark' ? 'light' : 'dark');
    };
  }

  // --- In-App Update Center & Release Notes ---
  const RELEASE_NOTES_HTML =
    '<div class="release-notes" style="font-size:13px;line-height:1.55">' +
    '<p><strong>v1.1.0 — Liquid Glass Dark UX & Business Reports</strong></p>' +
    '<ul><li><b>Apple iOS Liquid Glass Dark Theme</b> (Inter + Noto Sans Tamil, backdrop blur, Light/Dark toggle ☀️/🌙).</li>' +
    '<li><b>Vyapar/Tally-style Reports:</b> Date-range filter, 7-day Sales Trend chart, Payment Mode breakdown, GSTR-1 slab table (0/5/12/18/28%), Top Selling Products, Udhaar Aging &amp; Stock Valuation.</li></ul>' +
    '<p><strong>v1.0.9 — Auto-Tamil Converter & Drag-and-Drop Invoice Editor</strong></p>' +
    '<ul><li><b>Auto English/Tanglish → Tamil:</b> <code>bero</code>→பீரோ, <code>chair</code>→நாற்காலி, <code>brass vessel</code>→பித்தளை பாத்திரம், <code>cooker</code>→குக்கர்.</li>' +
    '<li><b>Drag-and-Drop Invoice Editor:</b> A4/A5/Thermal, நிறம், Logo, Bank/UPI, Watermark, Reset.</li></ul>' +
    '<p><strong>v1.0.8 — Status Bar / Notification Bar Fix</strong></p>' +
    '<ul><li>Android 15/16 edge-to-edge <b>WindowInsetsCompat</b> fix.</li></ul>' +
    '</div>';

  function updateVersionLabel() {
    if (!$('appVersionText')) return;
    if (window.AndroidUpdater && typeof window.AndroidUpdater.getVersionName === 'function') {
      try {
        const vName = window.AndroidUpdater.getVersionName();
        const vCode = window.AndroidUpdater.getVersionCode();
        $('appVersionText').textContent = 'தற்போதைய பதிப்பு: v' + vName + ' (Build ' + vCode + ') — In-App Update தயார்';
        return;
      } catch (_) {}
    }
    $('appVersionText').textContent = 'தற்போதைய பதிப்பு: Web/PWA v19 (Auto-update enabled)';
  }
  updateVersionLabel();

  if ($('checkUpdateBtn')) {
    $('checkUpdateBtn').onclick = async () => {
      if (window.AndroidUpdater && typeof window.AndroidUpdater.checkForUpdates === 'function') {
        toast('Update சரிபார்க்கப்படுகிறது...');
        window.AndroidUpdater.checkForUpdates();
        return;
      }
      if ('serviceWorker' in navigator) {
        try {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) await reg.update();
          toast('சமீபத்திய Web/PWA பதிப்பு சரிபார்க்கப்பட்டது');
        } catch (_) {
          toast('Update சரிபார்க்க முடியவில்லை');
        }
      } else {
        toast('சமீபத்திய பதிப்பைப் பயன்படுத்துகிறீர்கள்');
      }
    };
  }

  if ($('viewNotesBtn')) {
    $('viewNotesBtn').onclick = () => {
      $('dialogTitle').textContent = 'அப்டேட் குறிப்புகள் (Release Notes)';
      $('dialogFields').innerHTML = RELEASE_NOTES_HTML;
      const d = $('itemDialog');
      $('dialogSave').onclick = e => { e.preventDefault(); d.close(); };
      $('itemForm').onsubmit = e => { e.preventDefault(); d.close(); };
      d.showModal();
    };
  }

  document.body.inert = true;
  JKStorage.load().then(state => {
    db = normalizeState(state);
    lastSavedDb = cloneState(db);
    renderAll();
    renderBillSelectors();
    document.body.inert = false;
    if (hasAnyLock()) showLockScreen();
  }).catch(error => {
    console.error('Local database initialization failed', error);
    toast('உள்ளூர் தரவைத் திறக்க முடியவில்லை. Browser storage அனுமதியைச் சரிபார்க்கவும்.');
    document.body.inert = true;
  });
})();