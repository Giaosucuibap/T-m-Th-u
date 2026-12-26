/* ============================================================================
 *  4.27.0 — SỐ TIỀN ĐỌC ĐƯỢC
 *
 *  Trước bản này trang Biên bản mở thầu nhận giá bằng đồng (gõ "3" là lọc gói từ 3 đồng), còn vài ô phải gõ đủ
 *  mười một chữ số mà không có gì báo lại. Nay ô giá ghi "tỷ đồng" như các trang khác, ô nào còn nhận đồng thì
 *  hiện dòng đọc lại ngay bên dưới.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { moneyEcho, attachMoneyEcho } from '../GiaoSuCuiBap/lib/money-echo.js';
import { moneyTile } from '../GiaoSuCuiBap/lib/nl-query.js';
import { billionInput, billionText, validateCriteria } from '../GiaoSuCuiBap/lib/workspace.js';
import { parseMoney } from '../GiaoSuCuiBap/lib/core.js';

const read = (name) => fs.readFileSync(new URL(`../GiaoSuCuiBap/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('dòng đọc lại: gõ đồng thì hiện tỷ hoặc triệu; ô trống, số nhỏ, chữ đã có đơn vị thì im', () => {
  for (const [typed, said] of [['38400000000', '= 38,4 tỷ đồng'], ['38.400.000.000', '= 38,4 tỷ đồng'], ['38,400,000,000', '= 38,4 tỷ đồng'], [' 1000000000 ', '= 1 tỷ đồng'], ['500000000', '= 500 triệu đồng'], ['1142000000000', '= 1.142 tỷ đồng'], [12500000, '= 12,5 triệu đồng']]) assert.equal(moneyEcho(typed), said, String(typed));
  for (const typed of ['', ' ', '0', '999', '3 tỷ', '500 triệu', 'abc', null, undefined, NaN]) assert.equal(moneyEcho(typed), '', String(typed));
});

test('số trong ô số liệu lớn: từ nghìn tỷ trở lên không ghi lẻ, dưới một tỷ đổi sang triệu', () => {
  for (const [value, said] of [[1142387100000, '1.142 tỷ'], [387100000000, '387,1 tỷ'], [38400000000, '38,4 tỷ'], [3250000000, '3,25 tỷ'], [999000000, '999 triệu'], [820000, '820.000 đ'], [0, ''], [-5, ''], ['x', '']]) assert.equal(moneyTile(value), said, String(value));
});

test('gắn vào ô nhập: vẽ lại theo từng phím, không đổi giá trị trong ô, không có ô thì không lỗi', () => {
  const had = globalThis.document; const made = [];
  globalThis.document = { createElement: () => { const el = { textContent: '', hidden: false, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } }; made.push(el); return el; } };
  try {
    const on = {}; const input = { value: '', after(el) { this.next = el; }, addEventListener: (type, fn) => { on[type] = fn; } };
    const paint = attachMoneyEcho(input); assert.equal(input.next.hidden, true); assert.equal(input.next.attrs['aria-live'], 'polite');
    input.value = '3840000000'; on.input(); assert.equal(input.next.textContent, '= 3,84 tỷ đồng'); assert.equal(input.next.hidden, false); assert.equal(input.value, '3840000000');
    input.value = ''; on.change(); assert.equal(input.next.hidden, true); input.value = '7000000'; paint(); assert.equal(input.next.textContent, '= 7 triệu đồng');
    assert.equal(attachMoneyEcho(null)(), undefined); assert.equal(made.length, 1);
  } finally { if (had === undefined) delete globalThis.document; else globalThis.document = had; }
});

test('ô "tỷ đồng": 3 là 3 tỷ, 0,5 là 500 triệu, dán đủ số đồng hay gõ "500 triệu" đều đúng; điền lại ra đúng chữ đã gõ', () => {
  for (const [typed, amount, back] of [['3', 3e9, '3'], ['0,5', 5e8, '0,5'], ['12.75', 12.75e9, '12,75'], ['500 triệu', 5e8, '0,5'], ['3000000000', 3e9, '3'], ['3.000.000.000', 3e9, '3'], ['2 tỷ', 2e9, '2']]) {
    assert.equal(parseMoney(billionInput(typed)), amount, typed); assert.equal(billionText(amount), back, typed);
  }
  for (const nothing of [0, null, undefined, '', NaN, -1]) assert.equal(billionText(nothing), '');
});

test('trang Biên bản mở thầu gửi đi số đồng đúng; giá sai hoặc ngược thì dừng ở ô đó, không quét', async () => {
  const source = read('bidopen.js'); const body = /async function start\(\)\{\n([\s\S]*?)\n\}\n/.exec(source)?.[1]; assert.ok(body, 'không thấy hàm start');
  const run = async (values) => {
    const sent = [], alerts = []; let focused = '';
    const $ = (id) => ({ get value() { return values[id] ?? ({ days: '30', maxPackages: '100' }[id] || ''); }, focus() { focused = id; }, set disabled(_) {} });
    const start = new Function('$', 'send', 'alertBox', 'readInvestorInput', 'running', 'refresh', 'validateCriteria', 'billionInput', `let starting=false; return async()=>{${body}};`)(
      $, async (type, payload) => { sent.push([type, payload]); return { ok: true }; }, (text, bad) => alerts.push([text, Boolean(bad)]), () => true, () => false, async () => {}, validateCriteria, billionInput);
    await start(); return { sent, alerts, focused };
  };
  const good = await run({ minPrice: '3', maxPrice: '20,5' }); assert.equal(good.sent.length, 1); assert.equal(good.sent[0][0], 'BID_OPEN_SCAN'); assert.equal(good.sent[0][1].minPrice, 3e9); assert.equal(good.sent[0][1].maxPrice, 20.5e9);
  const none = await run({}); assert.equal(none.sent[0][1].minPrice, 0); assert.equal(none.sent[0][1].maxPrice, 0);
  const upside = await run({ minPrice: '20', maxPrice: '3' }); assert.equal(upside.sent.length, 0); assert.ok(upside.alerts.some(([, bad]) => bad)); assert.match(upside.focused, /Price$/);
  const junk = await run({ minPrice: 'ba tỷ' }); assert.equal(junk.sent.length, 0); assert.equal(junk.focused, 'minPrice');
  assert.match(read('bidopen.html'), /Giá gói thầu \(tỷ đồng\)/);
});

test('ba trang có ô tiền bằng đồng đều gắn dòng đọc lại', () => {
  for (const [page, ids] of [['options.js', ['minPrice', 'maxPrice']], ['capability-page.js', ['maxComfortPrice', 'avgRevenue', 'liquidAssets']], ['contracts-page.js', ['price']]]) {
    const js = read(page); assert.match(js, /attachMoneyEcho\(/, page); for (const id of ids) assert.ok(js.includes(`'${id}'`), `${page}: ${id}`);
  }
});
