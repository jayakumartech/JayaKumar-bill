/* Minimal offline ISO/IEC 18004 QR Code generator (Byte mode, ECC-L, Versions 1-8) -> SVG
 * Zero external dependencies or network calls; ideal for dynamic NPCI UPI payment QR codes.
 */
(function (global) {
  'use strict';

  // GF(256) log/exp tables with primitive polynomial 0x11D
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x = (x << 1) ^ (x & 0x80 ? 0x11d : 0);
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

  const gfMul = (a, b) => (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];

  function rsGenerator(deg) {
    let g = [1];
    for (let i = 0; i < deg; i++) {
      const next = new Array(g.length + 1).fill(0);
      const r = EXP[i];
      for (let j = 0; j < g.length; j++) {
        next[j] ^= g[j];
        next[j + 1] ^= gfMul(g[j], r);
      }
      g = next;
    }
    return g;
  }

  function rsEncode(data, ecCount) {
    const gen = rsGenerator(ecCount);
    const res = new Uint8Array(ecCount);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ res[0];
      res.copyWithin(0, 1);
      res[ecCount - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < ecCount; j++) {
          res[j] ^= gfMul(gen[j + 1], factor);
        }
      }
    }
    return res;
  }

  // Version table for ECC Level L: [dataBytes, ecPerBlock, blocks, alignCoords]
  const VERSIONS = [
    null,
    [19, 7, 1, []],
    [34, 10, 1, [6, 18]],
    [55, 15, 1, [6, 22]],
    [80, 20, 1, [6, 26]],
    [108, 26, 1, [6, 30]],
    [136, 18, 2, [6, 34]],
    [156, 20, 2, [6, 22, 38]],
    [194, 24, 2, [6, 24, 42]]
  ];

  function encodeDataBytes(text) {
    const bytes = new TextEncoder().encode(String(text || ''));
    let ver = 1;
    while (ver < VERSIONS.length) {
      const cap = VERSIONS[ver][0] - (ver <= 9 ? 2 : 3);
      if (bytes.length <= cap) break;
      ver++;
    }
    if (ver >= VERSIONS.length) return null;
    const [dataCap, ecPerBlock, blocks] = VERSIONS[ver];

    // Build bit stream: mode 0100 (byte), length (8 bits for v1-v9), payload, terminator, pad bytes
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4);
    pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);
    const maxBits = dataCap * 8;
    const term = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      data.push(byte);
    }
    const pads = [0xec, 0x11];
    let p = 0;
    while (data.length < dataCap) data.push(pads[p++ & 1]);

    // Split into blocks and interleave data + EC codewords
    const blockLen = Math.floor(dataCap / blocks);
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let b = 0; b < blocks; b++) {
      const len = blockLen + (b >= blocks - (dataCap % blocks) ? 1 : 0);
      const slice = data.slice(offset, offset + len);
      offset += len;
      dataBlocks.push(slice);
      ecBlocks.push(rsEncode(slice, ecPerBlock));
    }
    const out = [];
    const maxDataLen = Math.max(...dataBlocks.map(b => b.length));
    for (let i = 0; i < maxDataLen; i++) {
      for (const blk of dataBlocks) if (i < blk.length) out.push(blk[i]);
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (const blk of ecBlocks) out.push(blk[i]);
    }
    return { ver, codewords: out };
  }

  function bchFormat(fmt) {
    let d = fmt << 10;
    const g = 0x537;
    for (let i = 14; i >= 10; i--) {
      if ((d >> i) & 1) d ^= g << (i - 10);
    }
    return ((fmt << 10) | d) ^ 0x5412;
  }

  function bchVersion(ver) {
    let d = ver << 12;
    const g = 0x1f25;
    for (let i = 17; i >= 12; i--) {
      if ((d >> i) & 1) d ^= g << (i - 12);
    }
    return (ver << 12) | d;
  }

  function buildMatrix(text) {
    const enc = encodeDataBytes(text);
    if (!enc) return null;
    const { ver, codewords } = enc;
    const size = 17 + ver * 4;
    const grid = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const fixed = Array.from({ length: size }, () => new Uint8Array(size));

    const set = (r, c, v, isFixed) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      grid[r][c] = v ? 1 : 0;
      if (isFixed) fixed[r][c] = 1;
    };

    const finder = (tr, tc) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const inBox = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const border = inBox && (r === 0 || r === 6 || c === 0 || c === 6);
          const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          set(tr + r, tc + c, border || center, true);
        }
      }
    };

    finder(0, 0);
    finder(0, size - 7);
    finder(size - 7, 0);

    // Alignment patterns
    const coords = VERSIONS[ver][3];
    for (const ar of coords) {
      for (const ac of coords) {
        if (fixed[ar][ac]) continue;
        for (let r = -2; r <= 2; r++) {
          for (let c = -2; c <= 2; c++) {
            const on = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
            set(ar + r, ac + c, on, true);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      set(6, i, i % 2 === 0, true);
      set(i, 6, i % 2 === 0, true);
    }

    // Dark module & reserve format info areas
    set(size - 8, 8, 1, true);
    for (let i = 0; i < 9; i++) {
      if (!fixed[8][i]) set(8, i, 0, true);
      if (!fixed[i][8]) set(i, 8, 0, true);
    }
    for (let i = 0; i < 8; i++) {
      set(8, size - 1 - i, 0, true);
      set(size - 1 - i, 8, 0, true);
    }

    // Reserve version info for v >= 7
    if (ver >= 7) {
      const vBits = bchVersion(ver);
      for (let i = 0; i < 18; i++) {
        const bit = (vBits >> i) & 1;
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        set(b, a, bit, true);
        set(a, b, bit, true);
      }
    }

    // Place data bits in zig-zag columns
    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    const nextBit = () => {
      if (bitIdx >= totalBits) return 0;
      const b = (codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
      bitIdx++;
      return b;
    };

    let up = true;
    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < size; step++) {
        const r = up ? size - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!fixed[r][c]) grid[r][c] = nextBit();
        }
      }
      up = !up;
    }

    // Apply mask 0: (r + c) % 2 === 0 (clean & universally scannable)
    const maskId = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!fixed[r][c] && ((r + c) % 2 === 0)) {
          grid[r][c] ^= 1;
        }
      }
    }

    // Write format info for ECC-L (01) + mask 0 (000) -> 01000
    const fBits = bchFormat((0b01 << 3) | maskId);
    const getF = i => (fBits >> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, getF(14 - i), true);
    set(8, 7, getF(8), true);
    set(8, 8, getF(7), true);
    set(7, 8, getF(6), true);
    for (let i = 0; i <= 5; i++) set(5 - i, 8, getF(5 - i), true);
    for (let i = 0; i < 8; i++) set(8, size - 1 - i, getF(i), true);
    for (let i = 0; i < 7; i++) set(size - 7 + i, 8, getF(14 - i), true);

    return grid;
  }

  function qrSvg(text, pixelSize) {
    const grid = buildMatrix(text);
    if (!grid) return '';
    const size = grid.length;
    const quiet = 2;
    const dim = size + quiet * 2;
    const px = pixelSize || 112;
    let rects = '';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] === 1) {
          rects += '<rect x="' + (c + quiet) + '" y="' + (r + quiet) + '" width="1" height="1"/>';
        }
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + dim + ' ' + dim + '" width="' + px + '" height="' + px + '" shape-rendering="crispEdges" style="background:#fff;border-radius:6px;display:block;flex-shrink:0">' +
      '<rect width="' + dim + '" height="' + dim + '" fill="#fff"/>' +
      '<g fill="#0f172a">' + rects + '</g></svg>';
  }

  function buildUpiUri(upiId, storeName, amount, note) {
    const pa = String(upiId || '').trim();
    if (!pa) return '';
    const pn = encodeURIComponent(String(storeName || 'Shop').slice(0, 40));
    const am = Number(amount || 0).toFixed(2);
    const tn = encodeURIComponent(String(note || 'Bill').slice(0, 30));
    return 'upi://pay?pa=' + encodeURIComponent(pa) + '&pn=' + pn + (Number(amount) > 0 ? '&am=' + am : '') + '&cu=INR&tn=' + tn;
  }

  global.JKQR = Object.freeze({ qrSvg, buildUpiUri, buildMatrix });
})(window);
