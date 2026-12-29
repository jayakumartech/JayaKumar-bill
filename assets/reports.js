(function (global) {
  'use strict';

  function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  function round2(n) {
    return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
  }

  function money(n) {
    return '₹' + Number(n || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2, maximumFractionDigits: 2
    });
  }

  function dateKey(isoOrDate) {
    const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
    if (Number.isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function getRangeBounds(preset, customFrom, customTo) {
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    let start = null;
    if (preset === 'today') {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    } else if (preset === '7d') {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
    } else if (preset === 'month') {
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    } else if (preset === 'lastmonth') {
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      return { start, end: new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999) };
    } else if (preset === 'custom') {
      start = customFrom ? new Date(customFrom + 'T00:00:00') : null;
      const cEnd = customTo ? new Date(customTo + 'T23:59:59.999') : end;
      return { start, end: cEnd };
    } else {
      return { start: null, end: null };
    }
    return { start, end };
  }

  function inRange(dateStr, bounds) {
    if (!bounds.start && !bounds.end) return true;
    const t = new Date(dateStr).getTime();
    if (Number.isNaN(t)) return false;
    if (bounds.start && t < bounds.start.getTime()) return false;
    if (bounds.end && t > bounds.end.getTime()) return false;
    return true;
  }

  function computeAnalytics(db, preset, customFrom, customTo) {
    const bounds = getRangeBounds(preset || 'all', customFrom, customTo);
    const activeInvoices = (db.invoices || []).filter(i => i.status === 'active' && inRange(i.date, bounds));
    const purchases = (db.purchases || []).filter(p => inRange(p.date, bounds));
    const expenses = (db.expenses || []).filter(e => inRange(e.date, bounds));

    const sales = round2(activeInvoices.reduce((a, i) => a + Number(i.total || 0), 0));
    const purchaseTotal = round2(purchases.reduce((a, p) => a + Number(p.total || 0), 0));
    const expenseTotal = round2(expenses.reduce((a, e) => a + Number(e.amount || 0), 0));
    const net = round2(sales - purchaseTotal - expenseTotal);
    const marginPct = sales > 0 ? round2((net / sales) * 100) : 0;

    // Payment mode breakdown
    const payMap = {};
    for (const inv of activeInvoices) {
      const mode = inv.payment || 'Cash';
      payMap[mode] = round2((payMap[mode] || 0) + Number(inv.total || 0));
    }
    const paymentModes = Object.entries(payMap).sort((a, b) => b[1] - a[1]);

    // GST slab-wise breakdown (GSTR-1 style)
    const gstMap = {};
    for (const inv of activeInvoices) {
      const rate = Number(inv.gstRate || 0);
      const total = Number(inv.total || 0);
      const tax = Number(inv.taxAmount || 0);
      const taxable = round2(total - tax);
      if (!gstMap[rate]) gstMap[rate] = { rate, taxable: 0, tax: 0, total: 0, count: 0 };
      gstMap[rate].taxable = round2(gstMap[rate].taxable + taxable);
      gstMap[rate].tax = round2(gstMap[rate].tax + tax);
      gstMap[rate].total = round2(gstMap[rate].total + total);
      gstMap[rate].count += 1;
    }
    const gstSlabs = Object.values(gstMap).sort((a, b) => a.rate - b.rate);

    // Top-selling products
    const prodMap = {};
    for (const inv of activeInvoices) {
      for (const item of (inv.items || [])) {
        const key = item.name || 'Item';
        if (!prodMap[key]) prodMap[key] = { name: key, qty: 0, revenue: 0 };
        prodMap[key].qty = round2(prodMap[key].qty + Number(item.qty || 0));
        prodMap[key].revenue = round2(prodMap[key].revenue + Number(item.price || 0) * Number(item.qty || 0));
      }
    }
    const topProducts = Object.values(prodMap).sort((a, b) => b.revenue - a.revenue).slice(0, 6);

    // Daily trend (last 7 days or up to 7 active days in range)
    const dayMap = {};
    for (const inv of activeInvoices) {
      const k = dateKey(inv.date);
      if (k) dayMap[k] = round2((dayMap[k] || 0) + Number(inv.total || 0));
    }
    const trendDays = [];
    const today = new Date();
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
      const k = dateKey(d);
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      trendDays.push({ key: k, label, amount: dayMap[k] || 0 });
    }

    // Customer outstanding (Udhaar aging — all active invoices regardless of range)
    const dueMap = {};
    for (const inv of (db.invoices || []).filter(i => i.status === 'active')) {
      const due = Math.max(0, round2(Number(inv.total || 0) - Number(inv.paidAmount || 0)));
      if (due <= 0) continue;
      const c = inv.customer || 'Walk-in';
      if (!dueMap[c]) dueMap[c] = { customer: c, due: 0, bills: 0 };
      dueMap[c].due = round2(dueMap[c].due + due);
      dueMap[c].bills += 1;
    }
    const udhaarList = Object.values(dueMap).sort((a, b) => b.due - a.due).slice(0, 6);

    // Inventory valuation & low stock
    const stockValue = round2((db.products || []).reduce((a, p) => a + Number(p.qty || 0) * Number(p.price || 0), 0));
    const lowStockItems = (db.products || []).filter(p => Number(p.qty || 0) <= Number(p.min || 0));

    return {
      sales, purchaseTotal, expenseTotal, net, marginPct,
      billCount: activeInvoices.length,
      avgBill: activeInvoices.length ? round2(sales / activeInvoices.length) : 0,
      paymentModes, gstSlabs, topProducts, trendDays, udhaarList,
      stockValue, lowStockItems
    };
  }

  function renderAdvancedReports(container, db, preset, customFrom, customTo) {
    if (!container) return;
    const data = computeAnalytics(db, preset, customFrom, customTo);
    const maxDay = Math.max(1, ...data.trendDays.map(d => d.amount));
    const maxPay = Math.max(1, ...data.paymentModes.map(p => p[1]));

    const trendHtml = data.trendDays.map(d => {
      const pct = Math.max(d.amount > 0 ? 8 : 2, Math.round((d.amount / maxDay) * 100));
      return '<div class="rep-bar-col">' +
        '<div class="rep-bar-val">' + (d.amount > 0 ? '₹' + Math.round(d.amount) : '') + '</div>' +
        '<div class="rep-bar-track"><div class="rep-bar-fill" style="height:' + pct + '%"></div></div>' +
        '<div class="rep-bar-lbl">' + esc(d.label) + '</div></div>';
    }).join('');

    const payHtml = data.paymentModes.length
      ? data.paymentModes.map(([mode, amt]) => {
          const pct = data.sales > 0 ? Math.round((amt / data.sales) * 100) : 0;
          const barW = Math.max(4, Math.round((amt / maxPay) * 100));
          return '<div class="rep-meter-row">' +
            '<div class="rep-meter-top"><span>' + esc(mode) + '</span><b>' + money(amt) + ' <small>(' + pct + '%)</small></b></div>' +
            '<div class="rep-meter-track"><div class="rep-meter-fill" style="width:' + barW + '%"></div></div></div>';
        }).join('')
      : '<p class="empty">தேர்ந்தெடுத்த காலத்தில் விற்பனை இல்லை.</p>';

    const gstHtml = data.gstSlabs.length
      ? '<div class="table-wrap"><table><thead><tr><th>GST Slab</th><th>Bills</th><th>Taxable</th><th>CGST</th><th>SGST</th><th class="right">Total GST</th></tr></thead><tbody>' +
        data.gstSlabs.map(s => {
          const half = round2(s.tax / 2);
          return '<tr><td><b>' + s.rate + '%</b></td><td>' + s.count + '</td><td>' + money(s.taxable) + '</td><td>' + money(half) + '</td><td>' + money(round2(s.tax - half)) + '</td><td class="right"><b>' + money(s.tax) + '</b></td></tr>';
        }).join('') + '</tbody></table></div>'
      : '<p class="empty">GST பில் விவரங்கள் இல்லை.</p>';

    const topProdHtml = data.topProducts.length
      ? data.topProducts.map((p, i) =>
          '<div class="summary-row"><span><b>' + (i + 1) + '. ' + esc(p.name) + '</b><br><small class="inv-meta">விற்பனை அளவு: ' + p.qty + '</small></span><b>' + money(p.revenue) + '</b></div>'
        ).join('')
      : '<p class="empty">விற்பனை தரவு இல்லை.</p>';

    const udhaarHtml = data.udhaarList.length
      ? data.udhaarList.map(u =>
          '<div class="summary-row"><span><b>' + esc(u.customer) + '</b><br><small class="inv-meta">' + u.bills + ' pending பில்கள்</small></span><span class="badge warn">' + money(u.due) + '</span></div>'
        ).join('')
      : '<p class="empty">கடன் பாக்கி இல்லை 🎉</p>';

    const stockHtml = data.lowStockItems.length
      ? data.lowStockItems.slice(0, 6).map(p =>
          '<div class="summary-row"><span><b>' + esc(p.name) + '</b><br><small class="inv-meta">Min: ' + (p.min || 0) + '</small></span><span class="badge cancel">Qty: ' + p.qty + '</span></div>'
        ).join('')
      : '<p class="empty">அனைத்து பொருட்களும் போதுமான அளவில் உள்ளன ✓</p>';

    container.innerHTML =
      '<div class="panel-grid">' +
        '<div class="panel">' +
          '<div class="panel-head"><h3>7-நாள் விற்பனை போக்கு (Sales Trend)</h3><span class="badge">Margin: ' + data.marginPct + '%</span></div>' +
          '<div class="rep-bars">' + trendHtml + '</div>' +
        '</div>' +
        '<div class="panel">' +
          '<div class="panel-head"><h3>Payment Mode பிரிவு</h3><span class="badge">' + data.billCount + ' பில்கள்</span></div>' +
          payHtml +
        '</div>' +
      '</div>' +
      '<div class="panel" style="margin-bottom:16px">' +
        '<div class="panel-head"><h3>GSTR-1 Style Slab-wise GST சுருக்கம்</h3><small class="muted">0% / 5% / 12% / 18% / 28%</small></div>' +
        gstHtml +
      '</div>' +
      '<div class="panel-grid">' +
        '<div class="panel">' +
          '<div class="panel-head"><h3>அதிகம் விற்ற பொருட்கள் (Top Selling)</h3></div>' +
          topProdHtml +
        '</div>' +
        '<div class="panel">' +
          '<div class="panel-head"><h3>வாடிக்கையாளர் கடன் பாக்கி (Udhaar Aging)</h3></div>' +
          udhaarHtml +
        '</div>' +
      '</div>' +
      '<div class="panel" style="margin-bottom:16px">' +
        '<div class="panel-head"><h3>சரக்கு மதிப்பு & குறைந்த இருப்பு (Stock Valuation)</h3><span class="badge">மதிப்பு: ' + money(data.stockValue) + '</span></div>' +
        stockHtml +
      '</div>';

    return data;
  }

  global.JKReports = Object.freeze({
    computeAnalytics,
    renderAdvancedReports
  });
})(window);
