/* ============================================================================
 *  KỊCH BẢN: thẻ gói thầu THU GỌN trên bản máy tính (4.24.1) — Chromium + tiện ích thật, e-GP GIẢ LẬP
 *
 *  Đo ngày 30/11/2026 ở 1366×768: thẻ ở trang Tìm gói thầu cao 524 px (4.23.0: 550), tức 1,3 thẻ mỗi
 *  màn hình. Từ 4.24.1, khi nút mật độ đang là "Gọn" (mặc định), thẻ trên máy tính thu gọn như trên
 *  iPad: một nhãn + ô +N (hai nhãn khi cửa sổ từ 1600 px), một hàng nút, nút "Chi tiết" mở phần còn lại.
 *  "Thoáng" trả về thẻ đầy đủ.
 *
 *  Kiểm bằng chuột trên giao diện thật:
 *    - thẻ thu gọn đủ thấp để mỗi màn hình thấy ít nhất ba thẻ ở 1366×768; không tràn ngang, không nút
 *      nào tràn khỏi thẻ, ở 1366, 1280 và 1920 px;
 *    - "Chi tiết" mở đúng thẻ đó (đủ nhãn, checklist, giải thích điểm), bấm lần nữa thì thu lại;
 *    - ô "+N" cũng mở thẻ; thẻ đã mở giữ nguyên khi danh sách vẽ lại;
 *    - "Thoáng": mọi thẻ hiện đủ như bản trước, không còn nút "Chi tiết"; "Gọn" lại thì thu lại;
 *    - lựa chọn Gọn/Thoáng được nhớ sau khi tải lại trang.
 *
 *  MOCK_CHAOS=autoload node tools/test/mock-egp.mjs &   (cổng MOCK_PORT, mặc định 9443)
 *  xvfb-run -a node tools/test/the-gon.mjs <thư-mục-tiện-ích> [thư-mục-ảnh]
 * ========================================================================== */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const EXT = process.argv[2];
const SHOTS = process.argv[3] || '';
const PORT = process.env.MOCK_PORT || 9443;
if (!EXT) { console.error('Thiếu thư mục tiện ích.'); process.exit(2); }
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

const UD = fs.mkdtempSync(path.join(os.tmpdir(), 'gscb-the-gon-'));
const ctx = await chromium.launchPersistentContext(UD, { headless: false, viewport: { width: 1366, height: 768 },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run',
    '--proxy-server=direct://', '--proxy-bypass-list=*', '--ignore-certificate-errors',
    `--host-resolver-rules=MAP muasamcong.mof.gov.vn 127.0.0.1:${PORT}, MAP muasamcong.mpi.gov.vn 127.0.0.1:${PORT}`] });
const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker', { timeout: 15000 });
const ID = new URL(sw.url()).host;
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

/* Trang tiện ích có CSP script-src 'self': hỏi lặp bằng page.evaluate (đi qua CDP) thay cho waitForFunction. */
async function until(fn, what, timeout = 20000, arg) {
  const t = Date.now();
  for (;;) {
    const v = await page.evaluate(fn, arg).catch(() => null);
    if (v) return v;
    if (Date.now() - t > timeout) throw new Error(`Quá ${timeout} ms chờ: ${what}`);
    await page.waitForTimeout(200);
  }
}
let passed = 0;
const failures = [];
async function step(name, fn) {
  const t = Date.now();
  try { await fn(); passed++; console.log(`  ĐẠT  ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)`); }
  catch (error) { failures.push(name); console.log(`  HỎNG ${name}\n       ${String(error?.message || error).split('\n').slice(0, 6).join('\n       ')}`); }
}

/* Số đo của danh sách đang hiện. Mọi con số là điểm CSS trong khung nhìn hiện tại. */
const measure = () => page.evaluate(() => {
  const cards = [...document.querySelectorAll('#list .ws-result')];
  const shown = (el) => Boolean(el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
  const rows = cards.slice(0, 10).map((card) => {
    const r = card.getBoundingClientRect();
    const links = card.querySelector('.result-links');
    const buttons = links ? [...links.children].filter(shown) : [];
    const lr = links.getBoundingClientRect();
    const tops = new Set(buttons.map((b) => Math.round(b.getBoundingClientRect().top)));
    return {
      cao: Math.round(r.height), open: card.classList.contains('open'),
      nhan: [...card.querySelectorAll('.reason-chip')].filter(shown).length, tongNhan: card.querySelectorAll('.reason-chip:not(.reason-more)').length,
      them: shown(card.querySelector('.reason-more')) ? card.querySelector('.reason-more').textContent : '',
      nhanCat: [...card.querySelectorAll('.reason-chip.top:not(.reason-more)')].filter(shown).some((chip) => chip.scrollWidth > chip.clientWidth + 1),
      chiTiet: shown(card.querySelector('[data-more]')) ? card.querySelector('[data-more]').textContent : '',
      muc: [...card.querySelectorAll(':scope > details.explain')].filter(shown).length,
      ghiNhan: shown(card.querySelector(':scope > .fresh-stamp')), checklist: shown(card.querySelector(':scope > p a')),
      nut: buttons.map((b) => b.textContent.trim()), hangNut: tops.size,
      nutTran: buttons.some((b) => b.getBoundingClientRect().right > r.right + 1 || b.getBoundingClientRect().left < r.left - 1),
      nhanDe: (() => { const c = card.querySelector('.reason-chips').getBoundingClientRect(); return c.right > lr.left + 1 && Math.abs(c.top - lr.top) < 30 && tops.size === 1 && c.width > 0 && c.left < lr.left ? Math.round(c.right - lr.left) : 0; })(),
      han: shown(card.querySelector('.ws-due')), gia: shown(card.querySelector('.ws-price')), diem: shown(card.querySelector('.ws-score'))
    };
  });
  const hs = rows.map((r) => r.cao).sort((a, b) => a - b);
  const gap = cards.length > 1 ? Math.round(cards[1].getBoundingClientRect().top - cards[0].getBoundingClientRect().bottom) : 0;
  const head = document.querySelector('body > header');
  const sticky = head && getComputedStyle(head).position === 'sticky' ? head.getBoundingClientRect().height : 0;
  const mid = hs[Math.floor(hs.length / 2)];
  return { soThe: cards.length, caoGiua: mid, caoLon: hs[hs.length - 1], theMoiManHinh: Math.round((innerHeight - sticky) / (mid + gap) * 10) / 10,
    tranNgang: document.documentElement.scrollWidth - document.documentElement.clientWidth, matDo: document.documentElement.dataset.density, the: rows };
});
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }); };
const toList = () => page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; const first = document.querySelector('#list .ws-result'); window.scrollTo(0, Math.max(0, first.getBoundingClientRect().top + scrollY - 150)); });

try {
  await page.goto(`chrome-extension://${ID}/search.html`);
  await page.waitForSelector('#go');
  await page.waitForTimeout(1200);
  await page.fill('#province', 'Lâm Đồng'); await page.keyboard.press('Escape');
  await page.selectOption('#category', { label: 'Xây lắp' }).catch(() => {});
  await page.click('#go');
  await until(() => document.getElementById('progress').classList.contains('hidden') && !document.getElementById('go').disabled && document.querySelectorAll('#list .ws-result').length > 0, 'kết quả tìm', 120000);
  await page.waitForTimeout(700);
  for (const p of ctx.pages()) if (/muasamcong/.test(p.url())) await p.close().catch(() => {});
  await page.bringToFront();
  await toList();
  let m;

  await step('Mặc định "Gọn" ở 1366×768: thẻ thu gọn, mỗi màn hình thấy từ ba thẻ; hạn, giá, điểm vẫn hiện', async () => {
    m = await measure();
    console.log(`        1366×768 · Gọn: thẻ cao ${m.caoGiua} px (lớn nhất ${m.caoLon}) · ${m.theMoiManHinh} thẻ mỗi màn hình · ${m.soThe} thẻ`);
    assert.equal(m.matDo, 'compact');
    assert.equal(m.soThe, 30, 'máy tính: 30 gói một trang');
    assert.ok(m.caoLon <= 270, `thẻ thu gọn cao nhất ${m.caoLon} px`);
    assert.ok(m.theMoiManHinh >= 3, `${m.theMoiManHinh} thẻ mỗi màn hình`);
    assert.equal(m.tranNgang, 0);
    for (const c of m.the) {
      assert.equal(c.open, false);
      assert.ok(c.nhan === 2 && c.tongNhan > 2, `hiện ${c.nhan} ô (một nhãn + ô +N) trên ${c.tongNhan} nhãn`);
      assert.equal(c.nhanCat, false, 'nhãn đang hiện không bị cắt chữ ở 1366 px');
      assert.match(c.them, /^\+\d+$/, 'ô +N');
      assert.equal(c.chiTiet, 'Chi tiết');
      assert.deepEqual([c.muc, c.ghiNhan, c.checklist], [0, false, false], 'checklist, giải thích điểm, dòng ghi nhận nằm trong "Chi tiết"');
      assert.deepEqual([c.han, c.gia, c.diem], [true, true, true], 'hạn đóng thầu, giá, điểm phù hợp');
      assert.equal(c.hangNut, 1, `nút nằm một hàng: ${c.nut.join(' | ')}`);
      assert.equal(c.nutTran, false, 'không nút nào tràn khỏi thẻ');
      assert.equal(c.nhanDe, 0, 'nhãn không đè lên hàng nút');
      assert.ok(c.nut.includes('Theo dõi') || c.nut.includes('Đã lưu'));
      assert.ok(c.nut.some((n) => n.startsWith('Xem e-GP')) && c.nut.includes('Chi tiết'));
      assert.ok(!c.nut.includes('Khung BPTC'), 'nút Khung BPTC nằm trong "Chi tiết"');
    }
    await shot('1366-gon');
  });

  await step('Bấm "Chi tiết": đúng thẻ đó mở đủ nhãn, checklist, giải thích điểm; bấm "Thu gọn" thì thu lại', async () => {
    await page.click('#list .ws-result:nth-of-type(1) [data-more]');
    m = await measure();
    const [a, b] = m.the;
    assert.deepEqual([a.open, b.open], [true, false], 'chỉ thẻ được bấm mở ra');
    assert.equal(a.nhan, a.tongNhan, 'thẻ mở hiện đủ nhãn');
    assert.deepEqual([a.them, a.chiTiet, a.muc, a.ghiNhan, a.checklist], ['', 'Thu gọn', 2, true, true]);
    assert.ok(a.nut.includes('Khung BPTC'));
    assert.ok(a.cao > b.cao + 120, `thẻ mở ${a.cao} px, thẻ gọn ${b.cao} px`);
    assert.equal(await page.getAttribute('#list .ws-result:nth-of-type(1) [data-more]', 'aria-expanded'), 'true');
    await shot('1366-mo-mot-the');
    await page.click('#list .ws-result:nth-of-type(1) [data-more]');
    m = await measure();
    assert.deepEqual([m.the[0].open, m.the[0].chiTiet], [false, 'Chi tiết']);
  });

  await step('Bấm ô "+N" cũng mở thẻ; thẻ đã mở giữ nguyên khi danh sách vẽ lại (bấm Theo dõi ở thẻ khác)', async () => {
    await page.click('#list .ws-result:nth-of-type(2) .reason-more');
    m = await measure();
    assert.deepEqual([m.the[0].open, m.the[1].open], [false, true]);
    await page.click('#list .ws-result:nth-of-type(3) [data-watch]');
    await until(() => document.querySelector('#list .ws-result:nth-of-type(3) [data-watch]')?.getAttribute('aria-pressed') === 'true', 'gói thứ ba được theo dõi');
    m = await measure();
    assert.deepEqual([m.the[0].open, m.the[1].open, m.the[2].open], [false, true, false], 'vẽ lại không làm đóng thẻ đang mở');
    await page.click('#list .ws-result:nth-of-type(3) [data-watch]');
    await until(() => document.querySelector('#list .ws-result:nth-of-type(3) [data-watch]')?.getAttribute('aria-pressed') === 'false', 'bỏ theo dõi gói thứ ba');
    await page.click('#list .ws-result:nth-of-type(2) [data-more]');
  });

  await step('Cửa sổ 1280 và 1920 px: vẫn một hàng nút, không tràn, không đè', async () => {
    for (const [w, h] of [[1280, 720], [1920, 1080]]) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(500);
      m = await measure();
      console.log(`        ${w}×${h} · Gọn: thẻ cao ${m.caoGiua} px · ${m.theMoiManHinh} thẻ mỗi màn hình`);
      assert.equal(m.tranNgang, 0, `${w}px tràn ngang`);
      for (const c of m.the) { assert.equal(c.hangNut, 1, `${w}px: ${c.nut.join(' | ')}`); assert.equal(c.nutTran, false); assert.equal(c.nhanDe, 0); }
      assert.ok(m.caoLon <= 270, `${w}px: thẻ cao nhất ${m.caoLon}`);
      if (w === 1920) await shot('1920-gon');
    }
    await page.setViewportSize({ width: 1366, height: 768 }); await page.waitForTimeout(400);
  });

  await step('Nút "Gọn" → "Thoáng": mọi thẻ hiện đủ như bản trước, không còn nút "Chi tiết"; bấm lại thì thu gọn', async () => {
    await page.click('.density-toggle');
    await until(() => document.documentElement.dataset.density === 'comfortable', 'mật độ Thoáng');
    await toList();
    m = await measure();
    console.log(`        1366×768 · Thoáng: thẻ cao ${m.caoGiua} px · ${m.theMoiManHinh} thẻ mỗi màn hình`);
    for (const c of m.the) {
      assert.equal(c.nhan, c.tongNhan, 'Thoáng: hiện đủ nhãn');
      assert.deepEqual([c.them, c.chiTiet, c.muc, c.ghiNhan, c.checklist], ['', '', 2, true, true]);
      assert.ok(c.nut.includes('Khung BPTC'));
      assert.equal(c.nutTran, false);
    }
    assert.ok(m.caoGiua > 380, `Thoáng: thẻ cao ${m.caoGiua} px`);
    assert.equal(m.tranNgang, 0);
    await shot('1366-thoang');
    await page.click('.density-toggle');
    await until(() => document.documentElement.dataset.density === 'compact', 'mật độ Gọn');
    m = await measure();
    assert.ok(m.caoLon <= 270);
  });

  await step('Lựa chọn Gọn / Thoáng được nhớ sau khi tải lại trang', async () => {
    await page.click('.density-toggle');
    await until(() => document.documentElement.dataset.density === 'comfortable', 'mật độ Thoáng');
    await page.reload();
    await until(() => document.querySelectorAll('#list .ws-result').length > 0, 'danh sách sau khi tải lại', 30000);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.density), 'comfortable');
    m = await measure();
    assert.equal(m.the[0].chiTiet, '', 'Thoáng: không có nút Chi tiết');
    await page.click('.density-toggle');
    await until(() => document.documentElement.dataset.density === 'compact', 'mật độ Gọn');
    await page.reload();
    await until(() => document.querySelectorAll('#list .ws-result').length > 0, 'danh sách sau khi tải lại', 30000);
    m = await measure();
    assert.deepEqual([m.matDo, m.the[0].chiTiet], ['compact', 'Chi tiết']);
  });

  await step('Không lỗi script trên trang', async () => { assert.deepEqual(errors, []); });
} finally {
  await ctx.close().catch(() => {});
  fs.rmSync(UD, { recursive: true, force: true });
}

console.log(failures.length ? `\nKHÔNG ĐẠT ${failures.length}/${passed + failures.length}:\n- ${failures.join('\n- ')}` : `\nĐẠT ${passed}/${passed}: thẻ gói thu gọn trên máy tính.`);
process.exit(failures.length ? 1 : 0);
