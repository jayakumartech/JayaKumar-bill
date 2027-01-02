(function (global) {
  'use strict';

  const SECTION_META = {
    header: { label: 'கடை தலைப்பு (Header & Logo)', icon: '🏪' },
    meta: { label: 'பில் & வாடிக்கையாளர் (Invoice & Customer)', icon: '👤' },
    items: { label: 'பொருட்கள் அட்டவணை (Items Table)', icon: '📋' },
    totals: { label: 'மொத்த தொகை & GST (Totals)', icon: '💰' },
    bank: { label: 'வங்கி & UPI விவரம் (Bank & UPI)', icon: '🏦' },
    notes: { label: 'விதிமுறைகள் / குறிப்பு (Terms & Notes)', icon: '📝' },
    signature: { label: 'கையொப்பம் (Signature)', icon: '✍️' },
    footer: { label: 'நன்றிச் செய்தி (Footer)', icon: '🙏' }
  };

  const DEFAULT_ORDER = ['header', 'meta', 'items', 'totals', 'bank', 'notes', 'signature', 'footer'];

  const DEFAULT_TEMPLATE = {
    order: DEFAULT_ORDER.slice(),
    sections: {
      header: true,
      meta: true,
      items: true,
      totals: true,
      bank: false,
      notes: true,
      signature: true,
      footer: true
    },
    show: {
      logo: true,
      address: true,
      phone: true,
      gstin: true,
      customerPhone: true,
      customerAddress: false,
      payment: true,
      sno: true,
      hsn: true,
      bilingualItem: true,
      discount: true,
      gstBreakdown: true,
      amountWords: true,
      outerBorder: false
    },
    paperSize: 'a4',
    accentColor: '#2563eb',
    fontFamily: 'system-ui, "Noto Sans Tamil", Arial, sans-serif',
    fontSize: 13,
    headerAlign: 'left',
    tableStyle: 'striped',
    logoSize: 'md',
    invoiceTitle: 'TAX INVOICE',
    quoteTitle: 'QUOTATION / ESTIMATE',
    watermark: '',
    bankName: '',
    bankAccount: '',
    bankIfsc: '',
    bankBranch: '',
    upiId: '',
    terms: 'விற்ற பொருட்களைத் திருப்பிப் பெற இயலாது. / Goods once sold will not be taken back.',
    signLabel: 'Authorized Signatory',
    customerSignLabel: 'Customer Signature',
    showCustomerSign: false,
    footerText: 'நன்றி! மீண்டும் வருக. / Thank you! Visit again.'
  };

  const COLOR_PRESETS = ['#2563eb', '#0f172a', '#059669', '#dc2626', '#7c3aed', '#d97706', '#0891b2'];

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

  function cloneDefault() {
    return {
      ...DEFAULT_TEMPLATE,
      order: DEFAULT_TEMPLATE.order.slice(),
      sections: { ...DEFAULT_TEMPLATE.sections },
      show: { ...DEFAULT_TEMPLATE.show }
    };
  }

  function normalizeTemplate(raw, fallbackFormat) {
    const base = cloneDefault();
    if (fallbackFormat && ['a4', 'a5', 'thermal80', 'thermal58'].includes(fallbackFormat)) {
      base.paperSize = fallbackFormat;
    }
    if (!raw || typeof raw !== 'object') return base;
    if (Array.isArray(raw.order)) {
      const seen = new Set();
      const clean = raw.order.filter(k => SECTION_META[k] && !seen.has(k) && seen.add(k));
      for (const k of DEFAULT_ORDER) if (!seen.has(k)) clean.push(k);
      base.order = clean;
    }
    if (raw.sections && typeof raw.sections === 'object') {
      for (const k of DEFAULT_ORDER) {
        if (typeof raw.sections[k] === 'boolean') base.sections[k] = raw.sections[k];
      }
    }
    if (raw.show && typeof raw.show === 'object') {
      for (const k of Object.keys(base.show)) {
        if (typeof raw.show[k] === 'boolean') base.show[k] = raw.show[k];
      }
    }
    if (['a4', 'a5', 'thermal80', 'thermal58'].includes(raw.paperSize)) base.paperSize = raw.paperSize;
    if (typeof raw.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.accentColor)) base.accentColor = raw.accentColor;
    if (typeof raw.fontFamily === 'string' && raw.fontFamily.trim()) base.fontFamily = raw.fontFamily.trim();
    if (typeof raw.fontSize === 'number' && Number.isFinite(raw.fontSize)) {
      base.fontSize = Math.max(9, Math.min(16, Math.round(raw.fontSize)));
    }
    if (['left', 'center', 'right'].includes(raw.headerAlign)) base.headerAlign = raw.headerAlign;
    if (['grid', 'striped', 'minimal'].includes(raw.tableStyle)) base.tableStyle = raw.tableStyle;
    if (['sm', 'md', 'lg'].includes(raw.logoSize)) base.logoSize = raw.logoSize;
    for (const key of ['invoiceTitle', 'quoteTitle', 'watermark', 'bankName', 'bankAccount', 'bankIfsc', 'bankBranch', 'upiId', 'terms', 'signLabel', 'customerSignLabel', 'footerText']) {
      if (typeof raw[key] === 'string') base[key] = raw[key];
    }
    if (typeof raw.showCustomerSign === 'boolean') base.showCustomerSign = raw.showCustomerSign;
    return base;
  }

  function amountInWords(num) {
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
      'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const two = n => n < 20 ? ones[n] : tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
    const three = n => (n >= 100 ? ones[Math.floor(n / 100)] + ' Hundred ' : '') + (n % 100 ? two(n % 100) : '');
    const n = Math.max(0, Math.round(Number(num || 0)));
    if (n === 0) return 'Rupees Zero Only';
    let rem = n;
    const parts = [];
    const crore = Math.floor(rem / 10000000); rem %= 10000000;
    const lakh = Math.floor(rem / 100000); rem %= 100000;
    const thou = Math.floor(rem / 1000); rem %= 1000;
    if (crore) parts.push(two(crore) + ' Crore');
    if (lakh) parts.push(two(lakh) + ' Lakh');
    if (thou) parts.push(two(thou) + ' Thousand');
    if (rem) parts.push(three(rem).trim());
    return 'Rupees ' + parts.join(' ').trim() + ' Only';
  }

  function logoSvg(sizePx) {
    return '<svg width="' + sizePx + '" height="' + sizePx + '" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" style="border-radius:10px;flex-shrink:0">' +
      '<rect width="120" height="120" rx="26" fill="#0f172a"/>' +
      '<rect x="28" y="20" width="54" height="72" rx="8" fill="#ffffff"/>' +
      '<rect x="38" y="34" width="34" height="6" rx="3" fill="#2563eb"/>' +
      '<rect x="38" y="48" width="26" height="5" rx="2.5" fill="#94a3b8"/>' +
      '<rect x="38" y="60" width="30" height="5" rx="2.5" fill="#cbd5e1"/>' +
      '<circle cx="80" cy="80" r="22" fill="#f59e0b"/>' +
      '<text x="80" y="88" text-anchor="middle" font-size="24" font-weight="800" fill="#0f172a" font-family="Arial,sans-serif">₹</text>' +
      '</svg>';
  }

  function renderInvoiceMarkup(inv, settings, rawTpl, customerObj, productsList) {
    const tpl = normalizeTemplate(rawTpl, settings && settings.printFormat);
    const s = settings || {};
    const isThermal = tpl.paperSize === 'thermal80' || tpl.paperSize === 'thermal58';
    const widthCss = tpl.paperSize === 'thermal58' ? '56mm' : (tpl.paperSize === 'thermal80' ? '78mm' : (tpl.paperSize === 'a5' ? '148mm' : '100%'));
    const maxWidth = tpl.paperSize === 'a4' ? '760px' : widthCss;
    const baseFont = isThermal ? Math.min(tpl.fontSize, 11) : tpl.fontSize;
    const logoPx = tpl.logoSize === 'sm' ? 34 : (tpl.logoSize === 'lg' ? 58 : 44);
    const accent = tpl.accentColor;
    const docTitle = inv.status === 'quotation' ? (tpl.quoteTitle || 'QUOTATION') : (tpl.invoiceTitle || 'TAX INVOICE');
    const due = Math.max(0, round2(Number(inv.total || 0) - Number(inv.paidAmount || 0)));
    const gstHalf = round2(Number(inv.taxAmount || 0) / 2);

    const borderCss = tpl.show.outerBorder ? 'border:1.5px solid ' + accent + ';' : '';
    const tableThStyle = 'background:' + (tpl.tableStyle === 'minimal' ? 'transparent' : accent) + ';color:' + (tpl.tableStyle === 'minimal' ? '#0f172a' : '#ffffff') + ';padding:' + (isThermal ? '4px 3px' : '8px 10px') + ';border-bottom:2px solid ' + accent + ';text-align:left;font-size:' + (baseFont - 1) + 'px;';

    const blocks = {
      header: () => {
        const align = tpl.headerAlign;
        const justify = align === 'center' ? 'center' : (align === 'right' ? 'flex-end' : 'space-between');
        const dir = align === 'center' ? 'flex-direction:column;text-align:center;' : '';
        return '<div style="display:flex;justify-content:' + justify + ';align-items:' + (align === 'center' ? 'center' : 'flex-start') + ';gap:12px;flex-wrap:wrap;' + dir + 'border-bottom:2px solid ' + accent + ';padding-bottom:10px;margin-bottom:10px">' +
          '<div style="display:flex;align-items:center;gap:10px;' + (align === 'center' ? 'flex-direction:column;' : '') + '">' +
          (tpl.show.logo ? logoSvg(isThermal ? 32 : logoPx) : '') +
          '<div>' +
          '<div style="font-size:' + (isThermal ? baseFont + 3 : baseFont + 7) + 'px;font-weight:800;color:' + accent + ';line-height:1.15">' + esc(s.name || 'என் கடை') + '</div>' +
          (tpl.show.address && s.address ? '<div style="font-size:' + (baseFont - 1) + 'px;color:#334155;margin-top:2px">' + esc(s.address) + '</div>' : '') +
          (tpl.show.phone && s.phone ? '<div style="font-size:' + (baseFont - 1) + 'px;color:#334155">Ph: ' + esc(s.phone) + '</div>' : '') +
          (tpl.show.gstin && s.gstin ? '<div style="font-size:' + (baseFont - 1) + 'px;color:#0f172a;font-weight:600">GSTIN: ' + esc(s.gstin) + '</div>' : '') +
          '</div></div>' +
          '<div style="text-align:' + (align === 'center' ? 'center' : 'right') + '">' +
          '<div style="display:inline-block;background:' + accent + ';color:#fff;padding:3px 10px;border-radius:6px;font-size:' + (baseFont - 1) + 'px;font-weight:700;letter-spacing:0.6px">' + esc(docTitle) + '</div>' +
          '</div></div>';
      },

      meta: () => {
        const custPhone = customerObj && customerObj.phone ? customerObj.phone : '';
        const custAddr = customerObj && customerObj.address ? customerObj.address : '';
        return '<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:10px;font-size:' + (baseFont - 1) + 'px">' +
          '<div><b style="color:#475569">Bill To:</b><div style="font-weight:700;font-size:' + baseFont + 'px">' + esc(inv.customer || 'Walk-in') + '</div>' +
          (tpl.show.customerPhone && custPhone ? '<div>Ph: ' + esc(custPhone) + '</div>' : '') +
          (tpl.show.customerAddress && custAddr ? '<div>' + esc(custAddr) + '</div>' : '') +
          '</div>' +
          '<div style="text-align:' + (isThermal ? 'left' : 'right') + '">' +
          '<div><b>No:</b> ' + esc(inv.number) + '</div>' +
          '<div><b>Date:</b> ' + new Date(inv.date).toLocaleString('en-IN') + '</div>' +
          (tpl.show.payment && inv.status !== 'quotation' ? '<div><b>Payment:</b> ' + esc(inv.payment) + '</div>' : '') +
          '</div></div>';
      },

      items: () => {
        const rows = (inv.items || []).map((x, idx) => {
          const prod = (productsList || []).find(p => p.id === x.productId || p.name === x.name);
          const taName = prod && prod.nameTa ? prod.nameTa : '';
          const itemLabel = esc(x.name) + (tpl.show.bilingualItem && taName && taName !== x.name ? '<div style="font-size:' + (baseFont - 2) + 'px;color:#475569">' + esc(taName) + '</div>' : '') +
            (tpl.show.hsn && x.hsn ? '<div style="font-size:' + (baseFont - 3) + 'px;color:#64748b">HSN: ' + esc(x.hsn) + '</div>' : '');
          const zebra = tpl.tableStyle === 'striped' && idx % 2 === 1 ? 'background:#f8fafc;' : '';
          const cellBorder = tpl.tableStyle === 'grid' ? 'border:1px solid #cbd5e1;' : 'border-bottom:1px solid #e2e8f0;';
          const tdPad = 'padding:' + (isThermal ? '4px 3px' : '7px 10px') + ';' + cellBorder + zebra;
          return '<tr>' +
            (tpl.show.sno && !isThermal ? '<td style="' + tdPad + '">' + (idx + 1) + '</td>' : '') +
            '<td style="' + tdPad + '">' + itemLabel + '</td>' +
            '<td style="' + tdPad + 'text-align:right;white-space:nowrap">' + money(x.price) + '</td>' +
            '<td style="' + tdPad + 'text-align:center">' + x.qty + '</td>' +
            '<td style="' + tdPad + 'text-align:right;font-weight:600;white-space:nowrap">' + money(x.price * x.qty) + '</td>' +
            '</tr>';
        }).join('');
        return '<table style="width:100%;border-collapse:collapse;margin-bottom:10px;font-size:' + baseFont + 'px">' +
          '<thead><tr>' +
          (tpl.show.sno && !isThermal ? '<th style="' + tableThStyle + 'width:32px">#</th>' : '') +
          '<th style="' + tableThStyle + '">Item / பொருள்</th>' +
          '<th style="' + tableThStyle + 'text-align:right">Rate</th>' +
          '<th style="' + tableThStyle + 'text-align:center">Qty</th>' +
          '<th style="' + tableThStyle + 'text-align:right">Amount</th>' +
          '</tr></thead><tbody>' + rows + '</tbody></table>';
      },

      totals: () => {
        const line = (label, val, bold) => '<div style="display:flex;justify-content:space-between;padding:3px 0;' + (bold ? 'font-weight:800;' : '') + '"><span>' + label + '</span><span>' + val + '</span></div>';
        return '<div style="display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:10px;margin-bottom:10px">' +
          (tpl.show.amountWords && !isThermal ? '<div style="flex:1;min-width:180px;font-size:' + (baseFont - 2) + 'px;color:#334155;font-style:italic"><b>In Words:</b> ' + esc(amountInWords(inv.total)) + '</div>' : '<div></div>') +
          '<div style="width:' + (isThermal ? '100%' : '260px') + ';margin-left:auto;font-size:' + baseFont + 'px">' +
          line('Subtotal', money(inv.subtotal), false) +
          (tpl.show.discount && inv.discount > 0 ? line('Discount', '-' + money(inv.discount), false) : '') +
          (inv.couponRedeemed > 0 ? line('Coupon (' + esc(inv.couponCode || '') + ')', '-' + money(inv.couponRedeemed), false) : '') +
          (tpl.show.gstBreakdown && inv.gstRate > 0
            ? line('CGST (' + (inv.gstRate / 2) + '%)', money(gstHalf), false) +
              line('SGST (' + (inv.gstRate / 2) + '%)', money(round2(inv.taxAmount - gstHalf)), false)
            : '') +
          '<div style="display:flex;justify-content:space-between;margin-top:6px;padding:7px 10px;background:' + accent + ';color:#fff;border-radius:7px;font-weight:800;font-size:' + (baseFont + 2) + 'px"><span>Grand Total</span><span>' + money(inv.total) + '</span></div>' +
          (inv.status !== 'quotation' && (inv.payment === 'Credit / Udhaar' || due > 0)
            ? '<div style="margin-top:4px">' + line('Paid', money(inv.paidAmount), false) + line('Balance Due', money(due), true) + '</div>'
            : '') +
          (inv.couponCode
            ? '<div style="margin-top:6px;padding:5px 8px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:6px;font-size:' + (baseFont - 2) + 'px;color:#065f46"><b>🎫 ' + esc(inv.couponCode) + '</b>' +
              (inv.couponEarned > 0 ? ' · Added: +' + money(inv.couponEarned) : '') +
              (customerObj ? ' · Wallet: ' + money(customerObj.couponBalance || 0) : '') + '</div>'
            : '') +
          '</div></div>';
      },

      bank: () => {
        if (!tpl.bankName && !tpl.bankAccount && !tpl.bankIfsc && !tpl.upiId) return '';
        const payAmt = (inv.status !== 'quotation' && due > 0) ? due : Number(inv.total || 0);
        const upiUri = (tpl.upiId && global.JKQR)
          ? global.JKQR.buildUpiUri(tpl.upiId, s.name || 'Shop', payAmt, inv.number)
          : '';
        const qrHtml = upiUri
          ? '<div style="text-align:center;flex-shrink:0">' +
            global.JKQR.qrSvg(upiUri, isThermal ? 96 : 108) +
            '<div style="font-size:' + (baseFont - 3) + 'px;font-weight:700;color:' + accent + ';margin-top:3px">Scan to Pay ' + money(payAmt) + '</div>' +
            '</div>'
          : '';
        return '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;padding:10px 12px;border:1px dashed #94a3b8;border-radius:8px;margin-bottom:10px;font-size:' + (baseFont - 1) + 'px;background:#f8fafc;color:#0f172a">' +
          '<div style="flex:1;min-width:150px">' +
          '<div style="font-weight:700;color:' + accent + ';margin-bottom:3px">Bank / UPI Payment Details</div>' +
          (tpl.bankName ? '<div><b>Bank:</b> ' + esc(tpl.bankName) + (tpl.bankBranch ? ' (' + esc(tpl.bankBranch) + ')' : '') + '</div>' : '') +
          (tpl.bankAccount ? '<div><b>A/C No:</b> ' + esc(tpl.bankAccount) + '</div>' : '') +
          (tpl.bankIfsc ? '<div><b>IFSC:</b> ' + esc(tpl.bankIfsc) + '</div>' : '') +
          (tpl.upiId ? '<div><b>UPI ID:</b> <span style="font-weight:700">' + esc(tpl.upiId) + '</span></div>' : '') +
          (upiUri ? '<div style="font-size:' + (baseFont - 3) + 'px;color:#475569;margin-top:2px">GPay / PhonePe / Paytm — ' + money(payAmt) + ' தானாக நிரம்பும்</div>' : '') +
          '</div>' + qrHtml + '</div>';
      },

      notes: () => {
        if (!tpl.terms.trim()) return '';
        return '<div style="font-size:' + (baseFont - 2) + 'px;color:#475569;border-top:1px solid #e2e8f0;padding-top:6px;margin-bottom:10px;white-space:pre-line"><b>Terms & Notes:</b>\n' + esc(tpl.terms) + '</div>';
      },

      signature: () => {
        return '<div style="display:flex;justify-content:' + (tpl.showCustomerSign ? 'space-between' : 'flex-end') + ';gap:16px;margin-top:26px;margin-bottom:10px;font-size:' + (baseFont - 1) + 'px">' +
          (tpl.showCustomerSign ? '<div style="text-align:center;min-width:120px"><div style="border-top:1px solid #475569;padding-top:4px">' + esc(tpl.customerSignLabel || 'Customer Signature') + '</div></div>' : '') +
          '<div style="text-align:center;min-width:130px"><div style="border-top:1px solid #475569;padding-top:4px;font-weight:700">' + esc(tpl.signLabel || 'Authorized Signatory') + '</div></div>' +
          '</div>';
      },

      footer: () => {
        if (!tpl.footerText.trim()) return '';
        return '<div style="text-align:center;font-size:' + (baseFont - 1) + 'px;font-weight:600;color:' + accent + ';border-top:1px solid #e2e8f0;padding-top:8px">' + esc(tpl.footerText) + '</div>';
      }
    };

    const cancelledBanner = inv.status === 'cancelled'
      ? '<div style="color:#b91c1c;background:#fef2f2;border:1.5px solid #dc2626;padding:6px;text-align:center;font-weight:800;border-radius:6px;margin-bottom:10px">CANCELLED' + (inv.cancelReason ? ' — ' + esc(inv.cancelReason) : '') + '</div>'
      : '';

    const wm = tpl.watermark.trim()
      ? '<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;font-size:44px;font-weight:900;color:rgba(15,23,42,0.06);transform:rotate(-28deg);letter-spacing:4px;z-index:0">' + esc(tpl.watermark.toUpperCase()) + '</div>'
      : '';

    const bodyHtml = tpl.order
      .filter(k => tpl.sections[k] && typeof blocks[k] === 'function')
      .map(k => blocks[k]())
      .join('');

    return '<div style="position:relative;overflow:hidden;font-family:' + tpl.fontFamily + ';font-size:' + baseFont + 'px;color:#0f172a;background:#fff;max-width:' + maxWidth + ';width:100%;margin:0 auto;padding:' + (isThermal ? '10px 8px' : '22px') + ';border-radius:' + (isThermal ? '4px' : '10px') + ';' + borderCss + '">' +
      wm + '<div style="position:relative;z-index:1">' + cancelledBanner + bodyHtml + '</div></div>';
  }

  function buildSampleInvoice(settings) {
    return {
      id: 'sample',
      number: 'JB-0042',
      date: new Date().toISOString(),
      customer: 'Kumar / குமார்',
      payment: 'UPI',
      status: 'active',
      gstRate: 18,
      subtotal: 2450,
      discount: 50,
      taxAmount: 432,
      total: 2832,
      paidAmount: 2832,
      items: [
        { name: 'Brass Lamp', hsn: '8306', price: 650, qty: 2 },
        { name: 'Steel Cooker 5L', hsn: '7323', price: 1150, qty: 1 }
      ]
    };
  }

  function mountEditor(container, opts) {
    if (!container) return;
    let tpl = normalizeTemplate(opts.getTemplate(), opts.getSettings().printFormat);
    let dragKey = null;

    function syncPreview() {
      const prevEl = container.querySelector('#invEdPreview');
      if (!prevEl) return;
      const sample = opts.getSampleInvoice ? opts.getSampleInvoice() : buildSampleInvoice(opts.getSettings());
      const sampleCust = { phone: '98765 43210', address: '12, Main Road, Chennai' };
      const sampleProds = [
        { name: 'Brass Lamp', nameTa: 'பித்தளை விளக்கு' },
        { name: 'Steel Cooker 5L', nameTa: 'எஃகு குக்கர் 5L' }
      ];
      prevEl.innerHTML = renderInvoiceMarkup(sample, opts.getSettings(), tpl, sampleCust, sampleProds);
    }

    function renderOrderList() {
      const listEl = container.querySelector('#invEdOrder');
      if (!listEl) return;
      listEl.innerHTML = tpl.order.map((key, idx) => {
        const meta = SECTION_META[key];
        return '<div class="ed-drag-item" draggable="true" data-sec="' + key + '">' +
          '<span class="ed-handle" title="Drag">⋮⋮</span>' +
          '<label class="ed-sec-toggle"><input type="checkbox" data-sec-chk="' + key + '"' + (tpl.sections[key] ? ' checked' : '') + '> ' + meta.icon + ' ' + esc(meta.label) + '</label>' +
          '<span class="ed-move-btns">' +
          '<button type="button" class="ed-mv" data-mv="-1" data-sec="' + key + '"' + (idx === 0 ? ' disabled' : '') + ' aria-label="Move up">↑</button>' +
          '<button type="button" class="ed-mv" data-mv="1" data-sec="' + key + '"' + (idx === tpl.order.length - 1 ? ' disabled' : '') + ' aria-label="Move down">↓</button>' +
          '</span></div>';
      }).join('');

      listEl.querySelectorAll('.ed-drag-item').forEach(el => {
        el.addEventListener('dragstart', e => {
          dragKey = el.dataset.sec;
          el.classList.add('dragging');
          if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
        });
        el.addEventListener('dragend', () => {
          el.classList.remove('dragging');
          dragKey = null;
        });
        el.addEventListener('dragover', e => {
          e.preventDefault();
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        });
        el.addEventListener('drop', e => {
          e.preventDefault();
          const targetKey = el.dataset.sec;
          if (!dragKey || dragKey === targetKey) return;
          const from = tpl.order.indexOf(dragKey);
          const to = tpl.order.indexOf(targetKey);
          if (from < 0 || to < 0) return;
          tpl.order.splice(from, 1);
          tpl.order.splice(to, 0, dragKey);
          renderOrderList();
          syncPreview();
        });
      });

      listEl.querySelectorAll('[data-sec-chk]').forEach(chk => {
        chk.onchange = () => {
          tpl.sections[chk.dataset.secChk] = chk.checked;
          syncPreview();
        };
      });

      listEl.querySelectorAll('.ed-mv').forEach(btn => {
        btn.onclick = () => {
          const k = btn.dataset.sec;
          const delta = Number(btn.dataset.mv);
          const idx = tpl.order.indexOf(k);
          const next = idx + delta;
          if (next < 0 || next >= tpl.order.length) return;
          tpl.order.splice(idx, 1);
          tpl.order.splice(next, 0, k);
          renderOrderList();
          syncPreview();
        };
      });
    }

    function renderForm() {
      const swatchHtml = COLOR_PRESETS.map(c =>
        '<button type="button" class="ed-swatch' + (tpl.accentColor.toLowerCase() === c ? ' active' : '') + '" data-color="' + c + '" style="background:' + c + '" aria-label="' + c + '"></button>'
      ).join('');

      const chk = (key, label) =>
        '<label class="ed-chk"><input type="checkbox" data-show="' + key + '"' + (tpl.show[key] ? ' checked' : '') + '> ' + esc(label) + '</label>';

      container.innerHTML =
        '<div class="ed-mobile-tabs" id="invEdTabs">' +
          '<button type="button" class="ed-tab active" data-edtab="edit">✏️ எடிட் (Edit)</button>' +
          '<button type="button" class="ed-tab" data-edtab="preview">👁️ Live Preview</button>' +
        '</div>' +
        '<div class="inv-ed-grid" data-view="edit">' +
          '<div class="inv-ed-controls">' +
            '<div class="ed-card">' +
              '<h4>1. பிரிவுகளை இழுத்து வரிசைப்படுத்து (Drag & Drop)</h4>' +
              '<p class="hint" style="margin:0 0 8px">Drag ⋮⋮ அல்லது ↑ ↓ தட்டி இன்வாய்ஸ் பிரிவுகளின் இடத்தை மாற்றலாம்.</p>' +
              '<div id="invEdOrder" class="ed-drag-list"></div>' +
            '</div>' +

            '<div class="ed-card">' +
              '<h4>2. வடிவமைப்பு & நிறம் (Layout & Style)</h4>' +
              '<div class="ed-two">' +
                '<div><label>Paper Size</label><select data-prop="paperSize">' +
                  '<option value="a4"' + (tpl.paperSize === 'a4' ? ' selected' : '') + '>A4 Invoice</option>' +
                  '<option value="a5"' + (tpl.paperSize === 'a5' ? ' selected' : '') + '>A5 Half Sheet</option>' +
                  '<option value="thermal80"' + (tpl.paperSize === 'thermal80' ? ' selected' : '') + '>Thermal 80mm</option>' +
                  '<option value="thermal58"' + (tpl.paperSize === 'thermal58' ? ' selected' : '') + '>Thermal 58mm</option>' +
                '</select></div>' +
                '<div><label>Table Style</label><select data-prop="tableStyle">' +
                  '<option value="striped"' + (tpl.tableStyle === 'striped' ? ' selected' : '') + '>Striped</option>' +
                  '<option value="grid"' + (tpl.tableStyle === 'grid' ? ' selected' : '') + '>Grid Border</option>' +
                  '<option value="minimal"' + (tpl.tableStyle === 'minimal' ? ' selected' : '') + '>Minimal</option>' +
                '</select></div>' +
              '</div>' +
              '<div class="ed-two">' +
                '<div><label>Header Align</label><select data-prop="headerAlign">' +
                  '<option value="left"' + (tpl.headerAlign === 'left' ? ' selected' : '') + '>Left</option>' +
                  '<option value="center"' + (tpl.headerAlign === 'center' ? ' selected' : '') + '>Center</option>' +
                  '<option value="right"' + (tpl.headerAlign === 'right' ? ' selected' : '') + '>Right</option>' +
                '</select></div>' +
                '<div><label>Logo Size</label><select data-prop="logoSize">' +
                  '<option value="sm"' + (tpl.logoSize === 'sm' ? ' selected' : '') + '>Small</option>' +
                  '<option value="md"' + (tpl.logoSize === 'md' ? ' selected' : '') + '>Medium</option>' +
                  '<option value="lg"' + (tpl.logoSize === 'lg' ? ' selected' : '') + '>Large</option>' +
                '</select></div>' +
              '</div>' +
              '<div class="ed-two">' +
                '<div><label>Font Size: <span id="edFontVal">' + tpl.fontSize + 'px</span></label>' +
                '<input type="range" min="9" max="16" value="' + tpl.fontSize + '" data-numprop="fontSize"></div>' +
                '<div><label>Accent Color</label><div class="ed-swatches">' + swatchHtml +
                '<input type="color" value="' + esc(tpl.accentColor) + '" data-prop="accentColor" aria-label="Custom color"></div></div>' +
              '</div>' +
            '</div>' +

            '<div class="ed-card">' +
              '<h4>3. காட்ட / மறைக்க (Show / Hide Fields)</h4>' +
              '<div class="ed-chk-grid">' +
                chk('logo', 'Logo') + chk('address', 'Store Address') +
                chk('phone', 'Store Phone') + chk('gstin', 'GSTIN') +
                chk('customerPhone', 'Customer Phone') + chk('customerAddress', 'Customer Address') +
                chk('payment', 'Payment Mode') + chk('sno', 'S.No (#)') +
                chk('hsn', 'HSN/SAC Code') + chk('bilingualItem', 'Tamil + English Name') +
                chk('discount', 'Discount Row') + chk('gstBreakdown', 'CGST / SGST Split') +
                chk('amountWords', 'Amount in Words') + chk('outerBorder', 'Outer Border') +
              '</div>' +
              '<label class="ed-chk" style="margin-top:8px"><input type="checkbox" id="edCustSignChk"' + (tpl.showCustomerSign ? ' checked' : '') + '> Customer Signature-ம் காட்டு</label>' +
            '</div>' +

            '<div class="ed-card">' +
              '<h4>4. தனிப்பயன் வாசகங்கள் & வங்கி விவரம்</h4>' +
              '<div class="ed-two">' +
                '<div><label>Invoice Title</label><input data-prop="invoiceTitle" value="' + esc(tpl.invoiceTitle) + '"></div>' +
                '<div><label>Quotation Title</label><input data-prop="quoteTitle" value="' + esc(tpl.quoteTitle) + '"></div>' +
              '</div>' +
              '<label>Watermark (உம்: ORIGINAL / PAID)</label><input data-prop="watermark" value="' + esc(tpl.watermark) + '" placeholder="விருப்பம்">' +
              '<div class="ed-two">' +
                '<div><label>Bank Name</label><input data-prop="bankName" value="' + esc(tpl.bankName) + '" placeholder="SBI / Indian Bank"></div>' +
                '<div><label>Branch</label><input data-prop="bankBranch" value="' + esc(tpl.bankBranch) + '"></div>' +
              '</div>' +
              '<div class="ed-two">' +
                '<div><label>Account No</label><input data-prop="bankAccount" value="' + esc(tpl.bankAccount) + '"></div>' +
                '<div><label>IFSC Code</label><input data-prop="bankIfsc" value="' + esc(tpl.bankIfsc) + '"></div>' +
              '</div>' +
              '<label>UPI ID</label><input data-prop="upiId" value="' + esc(tpl.upiId) + '" placeholder="shop@upi">' +
              '<label>Terms & Conditions</label><textarea rows="2" data-prop="terms">' + esc(tpl.terms) + '</textarea>' +
              '<div class="ed-two">' +
                '<div><label>Signatory Label</label><input data-prop="signLabel" value="' + esc(tpl.signLabel) + '"></div>' +
                '<div><label>Customer Sign Label</label><input data-prop="customerSignLabel" value="' + esc(tpl.customerSignLabel) + '"></div>' +
              '</div>' +
              '<label>Footer Thank You Text</label><input data-prop="footerText" value="' + esc(tpl.footerText) + '">' +
            '</div>' +

            '<div class="btn-row">' +
              '<button type="button" class="primary" id="invEdSave">Template சேமி</button>' +
              '<button type="button" class="secondary" id="invEdTestPrint">Test Print</button>' +
              '<button type="button" class="danger" id="invEdReset">இயல்புநிலைக்கு மீட்டமை (Reset)</button>' +
            '</div>' +
          '</div>' +

          '<div class="inv-ed-preview-wrap">' +
            '<div class="inv-ed-preview-head"><strong>Live Preview</strong><span class="badge">' + esc(tpl.paperSize.toUpperCase()) + '</span></div>' +
            '<div id="invEdPreview" class="inv-ed-preview"></div>' +
          '</div>' +
        '</div>';

      renderOrderList();
      syncPreview();

      const gridEl = container.querySelector('.inv-ed-grid');
      container.querySelectorAll('[data-edtab]').forEach(tab => {
        tab.onclick = () => {
          const mode = tab.dataset.edtab;
          if (gridEl) gridEl.setAttribute('data-view', mode);
          container.querySelectorAll('[data-edtab]').forEach(t => t.classList.toggle('active', t === tab));
          if (mode === 'preview') syncPreview();
        };
      });

      container.querySelectorAll('[data-prop]').forEach(el => {
        const handler = () => {
          tpl[el.dataset.prop] = el.value;
          if (el.dataset.prop === 'upiId' && el.value.trim() && !tpl.sections.bank) {
            tpl.sections.bank = true;
            const bChk = container.querySelector('[data-sec-chk="bank"]');
            if (bChk) bChk.checked = true;
          }
          const badge = container.querySelector('.inv-ed-preview-head .badge');
          if (badge && el.dataset.prop === 'paperSize') badge.textContent = el.value.toUpperCase();
          syncPreview();
        };
        el.addEventListener('input', handler);
        el.addEventListener('change', handler);
      });

      container.querySelectorAll('[data-numprop]').forEach(el => {
        el.addEventListener('input', () => {
          tpl[el.dataset.numprop] = Number(el.value);
          const lbl = container.querySelector('#edFontVal');
          if (lbl) lbl.textContent = el.value + 'px';
          syncPreview();
        });
      });

      container.querySelectorAll('[data-show]').forEach(el => {
        el.onchange = () => {
          tpl.show[el.dataset.show] = el.checked;
          syncPreview();
        };
      });

      const custSign = container.querySelector('#edCustSignChk');
      if (custSign) custSign.onchange = () => { tpl.showCustomerSign = custSign.checked; syncPreview(); };

      container.querySelectorAll('.ed-swatch').forEach(btn => {
        btn.onclick = () => {
          tpl.accentColor = btn.dataset.color;
          const picker = container.querySelector('input[data-prop="accentColor"]');
          if (picker) picker.value = tpl.accentColor;
          container.querySelectorAll('.ed-swatch').forEach(s => s.classList.toggle('active', s === btn));
          syncPreview();
        };
      });

      container.querySelector('#invEdSave').onclick = () => opts.onSave && opts.onSave({ ...tpl, order: tpl.order.slice(), sections: { ...tpl.sections }, show: { ...tpl.show } });
      container.querySelector('#invEdTestPrint').onclick = () => opts.onTestPrint && opts.onTestPrint(buildSampleInvoice(opts.getSettings()), tpl);
      container.querySelector('#invEdReset').onclick = () => {
        if (!confirm('Invoice வடிவமைப்பை இயல்புநிலைக்கு (Default) மீட்டமைக்கவா?')) return;
        tpl = cloneDefault();
        renderForm();
        if (opts.onReset) opts.onReset(tpl);
      };
    }

    renderForm();
    return { refresh: syncPreview };
  }

  global.JKInvoiceEditor = Object.freeze({
    DEFAULT_TEMPLATE,
    normalizeTemplate,
    renderInvoiceMarkup,
    mountEditor,
    buildSampleInvoice
  });
})(window);
