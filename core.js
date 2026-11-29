/* Racha Conta: núcleo de cálculo (sem DOM). Valores sempre em centavos inteiros. */
(function (root) {
  'use strict';

  /* "12,50" "12.50" "1.234,56" "R$ 10" -> centavos (ou 0). Vírgula é sempre decimal;
     ponto com exatamente 3 dígitos depois ("1.500") é milhar. */
  function parseMoney(s) {
    if (typeof s === 'number') return Math.round(s * 100);
    s = String(s == null ? '' : s).replace(/[^\d.,]/g, '');
    if (!s) return 0;
    let intp = s, frac = '';
    const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
    if (lc >= 0) { intp = s.slice(0, lc); frac = s.slice(lc + 1); }
    else if (ld >= 0) {
      const after = s.length - ld - 1, dots = s.split('.').length - 1;
      if (!(after === 3 && dots >= 1) && dots === 1) { intp = s.slice(0, ld); frac = s.slice(ld + 1); }
    }
    intp = intp.replace(/[.,]/g, '');
    frac = (frac.replace(/[.,]/g, '') + '00').slice(0, 2);
    return (parseInt(intp || '0', 10) * 100) + parseInt(frac, 10);
  }

  function fmt(c) {
    const neg = c < 0; c = Math.abs(Math.round(c));
    const r = Math.floor(c / 100), f = String(c % 100).padStart(2, '0');
    return (neg ? '-' : '') + 'R$ ' + String(r).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + f;
  }

  /* arredonda mantendo a soma: maior resto fica com os centavos que sobram */
  function roundKeepSum(exacts) {
    const target = Math.round(exacts.reduce((a, b) => a + b, 0));
    const fl = exacts.map(Math.floor);
    let rest = target - fl.reduce((a, b) => a + b, 0);
    const ord = exacts.map((v, i) => [v - fl[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    for (let k = 0; rest > 0 && k < ord.length; k++, rest--) fl[ord[k][1]]++;
    return fl;
  }

  /*
   estado: {people:[{id,name,paid}], mode:'igual'|'item'|'peso', total, items:[{name,value,who:[ids]}],
            weights:{id:valor}, tip:% (número), extras}
   (total, items[].value, extras e paid chegam como texto; weights/tip como texto ou número)
   retorna {rows:[{id,name,base,tip,extra,owed,paid,balance}], base, tip, extras, total, orphan}
  */
  function compute(st) {
    const P = st.people, n = P.length;
    const out = { rows: [], base: 0, tip: 0, extras: 0, total: 0, orphan: false };
    if (!n) return out;
    let base = new Array(n).fill(0);
    if (st.mode === 'item') {
      (st.items || []).forEach((it) => {
        const v = parseMoney(it.value); if (!v) return;
        let idx = P.map((p, i) => (it.who || []).includes(p.id) ? i : -1).filter((i) => i >= 0);
        if (!idx.length) { idx = P.map((_, i) => i); out.orphan = true; }
        idx.forEach((i) => { base[i] += v / idx.length; });
      });
    } else if (st.mode === 'peso') {
      const v = parseMoney(st.total);
      const w = P.map((p) => Math.max(0, parseFloat(String((st.weights || {})[p.id] == null ? 1 : st.weights[p.id]).replace(',', '.')) || 0));
      const sw = w.reduce((a, b) => a + b, 0);
      base = w.map((x) => (sw ? v * x / sw : 0));
    } else {
      const v = parseMoney(st.total);
      base = P.map(() => v / n);
    }
    const baseR = roundKeepSum(base);
    const tipPct = Math.max(0, parseFloat(String(st.tip == null ? 0 : st.tip).replace(',', '.')) || 0);
    const tipExact = baseR.map((b) => b * tipPct / 100);
    const tipR = roundKeepSum(tipExact);
    const ext = parseMoney(st.extras);
    const extR = roundKeepSum(P.map(() => ext / n));
    P.forEach((p, i) => {
      const owed = baseR[i] + tipR[i] + extR[i];
      const paid = parseMoney(p.paid);
      out.rows.push({ id: p.id, name: p.name, base: baseR[i], tip: tipR[i], extra: extR[i], owed, paid, balance: paid - owed });
    });
    out.base = baseR.reduce((a, b) => a + b, 0);
    out.tip = tipR.reduce((a, b) => a + b, 0);
    out.extras = extR.reduce((a, b) => a + b, 0);
    out.total = out.base + out.tip + out.extras;
    return out;
  }

  /* acerto de contas: quem deve paga a quem tem a receber, poucas transferências */
  function settle(rows) {
    const cred = rows.filter((r) => r.balance > 0).map((r) => ({ id: r.id, v: r.balance })).sort((a, b) => b.v - a.v);
    const debt = rows.filter((r) => r.balance < 0).map((r) => ({ id: r.id, v: -r.balance })).sort((a, b) => b.v - a.v);
    const tr = [];
    let i = 0, j = 0;
    while (i < debt.length && j < cred.length) {
      const x = Math.min(debt[i].v, cred[j].v);
      if (x > 0) tr.push({ from: debt[i].id, to: cred[j].id, amount: x });
      debt[i].v -= x; cred[j].v -= x;
      if (debt[i].v === 0) i++;
      if (cred[j].v === 0) j++;
    }
    return tr;
  }

  /* ---------- Pix (BR Code estático, EMV QRCPS-MPM) ---------- */
  function crc16(str) {
    let crc = 0xFFFF;
    for (let i = 0; i < str.length; i++) {
      crc ^= str.charCodeAt(i) << 8;
      for (let b = 0; b < 8; b++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }

  const tlv = (id, v) => id + String(v.length).padStart(2, '0') + v;

  function ascii(s, max) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
      .replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  }

  /* chave Pix: CPF/CNPJ (só dígitos), celular (+55...), e-mail (minúsculo), aleatória (uuid) */
  function normalizeKey(raw) {
    let k = String(raw || '').trim();
    if (!k) return { ok: false, key: '', type: '' };
    if (k.includes('@')) return { ok: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(k), key: k.toLowerCase(), type: 'e-mail' };
    if (/^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i.test(k)) {
      const h = k.replace(/-/g, '').toLowerCase();
      return { ok: true, key: [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-'), type: 'aleatória' };
    }
    if (/^\+/.test(k)) { const d = k.replace(/\D/g, ''); return { ok: d.length >= 12 && d.length <= 13, key: '+' + d, type: 'celular' }; }
    const d = k.replace(/\D/g, '');
    if (d.length === 14) return { ok: true, key: d, type: 'CNPJ' };
    if (d.length === 11) {
      /* 11 dígitos: CPF ou celular com DDD. Se o DDD+9 bate com celular e CPF é inválido, trata como celular */
      if (cpfOk(d)) return { ok: true, key: d, type: 'CPF' };
      if (/^[1-9]{2}9\d{8}$/.test(d)) return { ok: true, key: '+55' + d, type: 'celular' };
      return { ok: false, key: d, type: 'CPF' };
    }
    if (d.length === 10 || d.length === 12 || d.length === 13) {
      if (d.length >= 12 && d.startsWith('55')) return { ok: true, key: '+' + d, type: 'celular' };
      if (d.length === 10) return { ok: true, key: '+55' + d, type: 'celular' };
    }
    return { ok: false, key: d, type: '' };
  }

  function cpfOk(d) {
    if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
    for (let t = 9; t < 11; t++) {
      let s = 0;
      for (let i = 0; i < t; i++) s += +d[i] * (t + 1 - i);
      if (((s * 10) % 11) % 10 !== +d[t]) return false;
    }
    return true;
  }

  function pixPayload(o) {
    const nk = normalizeKey(o.key);
    if (!nk.ok) throw new Error('Chave Pix inválida');
    let mai = tlv('00', 'br.gov.bcb.pix') + tlv('01', nk.key);
    const desc = ascii(o.desc, 40);
    if (desc && mai.length + 4 + desc.length <= 99) mai += tlv('02', desc);
    const name = ascii(o.name, 25) || 'RECEBEDOR';
    const city = ascii(o.city, 15) || 'SAO PAULO';
    const txid = String(o.txid || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
    let p = tlv('00', '01') + tlv('01', '11') + tlv('26', mai) + tlv('52', '0000') + tlv('53', '986');
    if (o.amount > 0) p += tlv('54', (o.amount / 100).toFixed(2));
    p += tlv('58', 'BR') + tlv('59', name) + tlv('60', city) + tlv('62', tlv('05', txid));
    p += '6304';
    return p + crc16(p);
  }

  /* resumo em texto para colar no grupo */
  function summaryText(st, res, transfers, title) {
    const L = [];
    L.push('🧾 ' + (title || 'Racha Conta'));
    L.push('Total: ' + fmt(res.total) + (res.tip ? ' (gorjeta ' + fmt(res.tip) + ')' : ''));
    L.push('');
    res.rows.forEach((r) => L.push('• ' + r.name + ': ' + fmt(r.owed)));
    if (transfers.length) {
      L.push('');
      L.push('Quem paga a quem:');
      const nm = {}; res.rows.forEach((r) => { nm[r.id] = r.name; });
      transfers.forEach((t) => L.push('→ ' + nm[t.from] + ' paga ' + fmt(t.amount) + ' a ' + nm[t.to]));
    }
    L.push('');
    L.push('rachaconta.javaijafoi.dev');
    return L.join('\n');
  }

  const api = { parseMoney, fmt, roundKeepSum, compute, settle, crc16, pixPayload, normalizeKey, ascii, cpfOk, summaryText };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RC = api;
})(typeof self !== 'undefined' ? self : this);
