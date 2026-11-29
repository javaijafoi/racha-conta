const assert = require('assert');
const C = require('../core.js');
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };

t('crc16 vetor padrão', () => assert.strictEqual(C.crc16('123456789'), '29B1'));
t('parseMoney', () => {
  const cases = [['12,50', 1250], ['12.50', 1250], ['1.234,56', 123456], ['R$ 10', 1000], ['1.500', 150000], ['0,5', 50], ['', 0], ['abc', 0], ['7', 700], ['1.234.567,89', 123456789], ['3,456', 345]];
  cases.forEach(([i, o]) => assert.strictEqual(C.parseMoney(i), o, i));
});
t('fmt', () => { assert.strictEqual(C.fmt(123456), 'R$ 1.234,56'); assert.strictEqual(C.fmt(5), 'R$ 0,05'); });
t('roundKeepSum', () => { const r = C.roundKeepSum([33.333, 33.333, 33.334]); assert.strictEqual(r.reduce((a, b) => a + b), 10000 / 100); });
const P = (...ns) => ns.map((n, i) => ({ id: 'p' + i, name: n, paid: '' }));
t('igual: 100 / 3 soma exata', () => {
  const people = P('A', 'B', 'C'); people[0].paid = '100';
  const r = C.compute({ people, mode: 'igual', total: '100', tip: 0, extras: '' });
  assert.strictEqual(r.total, 10000);
  assert.deepStrictEqual(r.rows.map((x) => x.owed).sort((a, b) => a - b), [3333, 3333, 3334]);
  const tr = C.settle(r.rows);
  assert.strictEqual(tr.reduce((a, b) => a + b.amount, 0), 10000 - r.rows[0].owed);
  assert.ok(tr.every((x) => x.to === 'p0'));
});
t('gorjeta 10% soma bate', () => {
  const people = P('A', 'B', 'C', 'D', 'E', 'F', 'G');
  const r = C.compute({ people, mode: 'igual', total: '1234,56', tip: '10', extras: '' });
  assert.strictEqual(r.base, 123456); assert.strictEqual(r.tip, 12346); assert.strictEqual(r.total, 135802);
  assert.strictEqual(r.rows.reduce((a, x) => a + x.owed, 0), r.total);
});
t('por item com consumidores diferentes', () => {
  const people = P('A', 'B', 'C');
  const r = C.compute({ people, mode: 'item', items: [
    { name: 'pizza', value: '60', who: ['p0', 'p1', 'p2'] },
    { name: 'cerveja', value: '30', who: ['p0', 'p1'] },
    { name: 'suco', value: '10', who: ['p2'] }], tip: 10, extras: '' });
  assert.deepStrictEqual(r.rows.map((x) => x.base), [3500, 3500, 3000]);
  assert.strictEqual(r.total, 11000);
  assert.deepStrictEqual(r.rows.map((x) => x.owed), [3850, 3850, 3300]);
});
t('item sem ninguém vira todos e avisa', () => {
  const r = C.compute({ people: P('A', 'B'), mode: 'item', items: [{ name: 'x', value: '10', who: [] }], tip: 0 });
  assert.ok(r.orphan); assert.deepStrictEqual(r.rows.map((x) => x.base), [500, 500]);
});
t('por peso', () => {
  const r = C.compute({ people: P('A', 'B'), mode: 'peso', total: '90', weights: { p0: '2', p1: '1' }, tip: 0 });
  assert.deepStrictEqual(r.rows.map((x) => x.base), [6000, 3000]);
});
t('extras dividem igual', () => {
  const r = C.compute({ people: P('A', 'B', 'C'), mode: 'igual', total: '0', extras: '10' });
  assert.strictEqual(r.extras, 1000);
});
t('settle várias pessoas zera saldos', () => {
  const people = P('A', 'B', 'C', 'D'); people[0].paid = '70'; people[1].paid = '30';
  const r = C.compute({ people, mode: 'igual', total: '100', tip: 0 });
  const tr = C.settle(r.rows);
  const bal = {}; r.rows.forEach((x) => { bal[x.id] = x.balance; });
  tr.forEach((x) => { bal[x.from] += x.amount; bal[x.to] -= x.amount; });
  Object.values(bal).forEach((v) => assert.strictEqual(v, 0));
  assert.ok(tr.length <= 3);
});
t('normalizeKey', () => {
  assert.deepStrictEqual(C.normalizeKey('529.982.247-25'), { ok: true, key: '52998224725', type: 'CPF' });
  assert.strictEqual(C.normalizeKey('(11) 98765-4321').key, '+5511987654321');
  assert.strictEqual(C.normalizeKey('Fulano@Mail.com').key, 'fulano@mail.com');
  assert.strictEqual(C.normalizeKey('123e4567-e12b-12d1-a456-426655440000').type, 'aleatória');
  assert.strictEqual(C.normalizeKey('11222333000181').type, 'CNPJ');
  assert.strictEqual(C.normalizeKey('123').ok, false);
});
t('pixPayload estrutura e CRC', () => {
  const p = C.pixPayload({ key: '123e4567-e12b-12d1-a456-426655440000', name: 'José da Silva', city: 'São Paulo', amount: 1050 });
  assert.ok(p.startsWith('000201010211'));
  assert.ok(p.includes('0014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-426655440000'));
  assert.ok(p.includes('540510.50') && p.includes('5303986') && p.includes('5802BR'));
  assert.ok(p.includes('5913JOSE DA SILVA') && p.includes('6009SAO PAULO'));
  assert.strictEqual(C.crc16(p.slice(0, -4)), p.slice(-4));
  /* parse TLV completo */
  let i = 0; const ids = [];
  while (i < p.length) { const id = p.substr(i, 2), l = +p.substr(i + 2, 2); ids.push(id); i += 4 + l; }
  assert.strictEqual(i, p.length); assert.deepStrictEqual(ids, ['00', '01', '26', '52', '53', '54', '58', '59', '60', '62', '63']);
});
t('pix sem valor omite campo 54', () => {
  const p = C.pixPayload({ key: 'a@b.co', name: 'X', city: 'Y', amount: 0 });
  assert.ok(!/5404/.test(p) && C.crc16(p.slice(0, -4)) === p.slice(-4));
});
console.log(n + ' testes ok');
