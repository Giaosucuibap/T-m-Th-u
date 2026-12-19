/* ============================================================================
 *  4.25.2 — e-GP GỬI NHIỀU TRUY VẤN TRONG MỘT YÊU CẦU TÌM KIẾM
 *
 *  ẢNH CHỤP NGƯỜI DÙNG (iPad, Safari, 4.25.1, 19/12/2026, "Gói đang chờ kết
 *  quả", Tỉnh Lâm Đồng, Xây lắp, 7 ngày):
 *    "e-GP gửi yêu cầu tìm kiếm theo dạng mới mà tiện ích chưa biết, nên chưa
 *     gắn được tiêu chí (dạng yêu cầu: mảng[3]{pageSize,pageNumber,query[1]})."
 *  Tiện ích đã thử đủ các thao tác mà lần nào e-GP cũng chỉ gửi dạng mảng ba
 *  phần tử. page-hook 4.25.1 cố ý bỏ qua mọi mảng nhiều phần tử, nên không bao
 *  giờ tra cứu được.
 *
 *  Ảnh chỉ cho biết TÊN TRƯỜNG của phần tử đầu, không cho biết ba phần tử khác
 *  nhau thế nào, cũng không cho biết dạng câu trả lời. Môi trường phát triển
 *  không vào được e-GP thật. Các bài dưới đây khoá cách xử lý KHÔNG thể đọc
 *  nhầm dữ liệu dù ba phần tử là gì:
 *    - đúng một phần tử hỏi cùng loại bản ghi → chỉ thay phần tử đó, đọc đúng
 *      câu trả lời ở vị trí đó; trả lời không tách được → dừng, nói rõ;
 *    - không xác định được → thay MỌI phần tử, câu trả lời nào cũng là của
 *      tiêu chí lượt tra cứu;
 *    - dạng lạ vẫn báo hình dạng, nay kèm dạng từng phần tử và loại bản ghi.
 * ========================================================================== */
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import { canaryQuery } from '../GiaoSuCuiBap/lib/live-canary.js';

const SOURCE = fs.readFileSync(new URL('../GiaoSuCuiBap/page-hook.js', import.meta.url), 'utf8');
const CONTENT = fs.readFileSync(new URL('../GiaoSuCuiBap/content.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const SEARCH_URL = 'https://muasamcong.mof.gov.vn/o/egp-portal-contractor-selection-v2/services/smart/search';
const PLAN = { id: 'plan-1', query: canaryQuery({ id: 'IB2600534292', type: 'IB' }), pageSize: 50, queryIndex: 0 };
const typeFilter = (t) => ({ fieldName: 'type', searchType: 'in', fieldValues: [t] });
const env = (filters = [], pageNumber = 0, pageSize = 10) =>
  ({ pageSize, pageNumber, query: [{ index: 'es-contractor-selection', keyWord: 'Lâm Đồng', filters }] });
const page = (n, total = 3) => ({ page: { content: [{ notifyNo: `IB260000000${n}` }], totalPages: 1, totalElements: total } });
const nghi = () => new Promise((r) => setTimeout(r, 10));

function trinhDuyet(fetchReply = () => page(0)) {
  const posted = [];
  const listeners = [];
  const fetched = [];
  const win = {
    addEventListener: (type, fn) => { if (type === 'message') listeners.push(fn); },
    postMessage(data) { posted.push(data); for (const fn of listeners) fn({ source: win, data }); },
    fetch: async (input, init) => {
      fetched.push({ input, init });
      return new Response(JSON.stringify(fetchReply(init)), { status: 200, headers: { 'content-type': 'application/json' } });
    }
  };
  const sent = [];
  class FakeXHR {
    constructor() { this._l = {}; this.status = 0; this.responseType = ''; this._text = ''; this.responseURL = ''; this.headers = {}; }
    open() {}
    setRequestHeader(name, value) { this.headers[name] = value; }
    addEventListener(type, fn) { (this._l[type] ||= []).push(fn); }
    removeEventListener(type, fn) { this._l[type] = (this._l[type] || []).filter((f) => f !== fn); }
    getResponseHeader() { return ''; }
    get responseText() { return this._text; }
    get response() { return this._text; }
    fire(type) { for (const fn of [...(this._l[type] || [])]) fn.call(this); }
    tra(status, body) { this.status = status; this._text = JSON.stringify(body); this.responseURL = SEARCH_URL; this.fire('load'); this.fire('loadend'); }
  }
  FakeXHR.prototype.send = function (body) { sent.push({ body, headers: { ...this.headers } }); };
  const ctx = vm.createContext({
    window: win, location: { href: 'https://muasamcong.mof.gov.vn/vi/web/guest/contractor-selection?render=index',
      origin: 'https://muasamcong.mof.gov.vn', pathname: '/vi/web/guest/contractor-selection' },
    XMLHttpRequest: FakeXHR, Request, Response, Blob, TextDecoder, Headers, URL, URLSearchParams, setTimeout, clearTimeout, console
  });
  vm.runInContext(SOURCE, ctx);
  win.postMessage({ source: 'BID_RADAR_ONE_CONTENT', type: 'KQLCNT_PLAN', payload: PLAN });
  assert.equal(posted.find((m) => m.type === 'KQLCNT_PLAN_ACK')?.payload?.accepted, true);
  const goiXHR = (body) => { const x = new ctx.XMLHttpRequest(); x.open('POST', SEARCH_URL); x.send(body); return x; };
  const cua = (type) => posted.filter((m) => m.type === type).map((m) => JSON.parse(JSON.stringify(m.payload ?? null)));
  return { ctx, cua, goiXHR, sent, fetched };
}

test('đúng dạng trong ảnh chụp: mảng[3] không phân biệt được loại → thay tiêu chí MỌI phần tử, gửi một lần, đọc đúng trang', () => {
  const b = trinhDuyet();
  const x = b.goiXHR(JSON.stringify([env(), env(), env()]));
  const gui = JSON.parse(b.sent.at(-1).body);
  assert.equal(gui.length, 3, 'giữ đủ ba phần tử như e-GP gửi');
  for (const e of gui) {
    assert.deepEqual(e.query, [PLAN.query]);
    assert.equal(e.pageSize, '50');
    assert.equal(e.pageNumber, 0, 'giữ phân trang của giao diện e-GP');
  }
  assert.equal(b.cua('KQLCNT_REQUEST_REJECTED').length, 0);
  assert.deepEqual(b.cua('KQLCNT_REQUEST_SENT'), [{ planId: 'plan-1', queryIndex: 0, pageNumber: 0 }]);
  x.tra(200, [page(1), page(2), page(3)]);
  const p = b.cua('KQLCNT_PAGE');
  assert.equal(p.length, 1, 'một yêu cầu HTTP = một trang của lượt tra cứu');
  assert.equal(p[0].ok, true);
  assert.equal(p[0].data.page.content[0].notifyNo, 'IB2600000001');
  assert.equal(p[0].sourcePageIndex, 0);
});

test('không phân biệt được loại → đọc phần tử mà thanh phân trang e-GP đang điều khiển (số trang lớn nhất)', () => {
  const b = trinhDuyet();
  const x = b.goiXHR(JSON.stringify([env([], 0), env([], 2), env([], 0)]));
  assert.equal(b.cua('KQLCNT_REQUEST_SENT').at(-1).pageNumber, 2);
  x.tra(200, [page(1), page(2), page(3)]);
  const p = b.cua('KQLCNT_PAGE').at(-1);
  assert.equal(p.sourcePageIndex, 2);
  assert.equal(p.data.page.content[0].notifyNo, 'IB2600000002');
});

test('đúng MỘT phần tử cùng loại bản ghi → chỉ thay phần tử đó; phần tử khác giữ nguyên văn; đọc đúng vị trí', () => {
  const b = trinhDuyet();
  const khac1 = env([typeFilter('es-plan-project-p')]);
  const khac2 = env([typeFilter('es-tender-other')]);
  const x = b.goiXHR(JSON.stringify([khac1, env([typeFilter('es-notify-contractor')], 3), khac2]));
  const gui = JSON.parse(b.sent.at(-1).body);
  assert.deepEqual(gui[0], khac1);
  assert.deepEqual(gui[2], khac2);
  assert.deepEqual(gui[1].query, [PLAN.query]);
  assert.equal(gui[1].pageSize, '50');
  assert.equal(b.cua('KQLCNT_REQUEST_SENT').at(-1).pageNumber, 3);
  x.tra(200, [page(1), page(2), page(3)]);
  const p = b.cua('KQLCNT_PAGE').at(-1);
  assert.equal(p.data.page.content[0].notifyNo, 'IB2600000002');
  assert.equal(p.sourcePageIndex, 3);
});

test('chỉ thay một phần tử mà e-GP trả về MỘT kết quả → không đọc (có thể của phần tử khác), nói rõ lý do', () => {
  const b = trinhDuyet();
  const x = b.goiXHR(JSON.stringify([env([typeFilter('es-plan-project-p')]), env([typeFilter('es-notify-contractor')])]));
  x.tra(200, page(9));
  const p = b.cua('KQLCNT_PAGE').at(-1);
  assert.equal(p.data, null);
  assert.equal(p.schemaIssue, true);
  assert.match(p.failureReason, /gửi 2 truy vấn trong một yêu cầu/);
  assert.match(p.failureReason, /dạng trả lời: đối tượng/);
});

test('thay MỌI phần tử mà e-GP trả về MỘT kết quả → đọc được, vì câu trả lời nào cũng của tiêu chí lượt tra cứu', () => {
  const b = trinhDuyet();
  const x = b.goiXHR(JSON.stringify([env(), env(), env()]));
  x.tra(200, { success: true, data: page(7) });
  assert.equal(b.cua('KQLCNT_PAGE').at(-1).data.page.content[0].notifyNo, 'IB2600000007');
});

test('câu trả lời bọc trong {data:[…]} hoặc {responses:[…]} đủ số phần tử → lấy đúng vị trí', () => {
  for (const key of ['data', 'responses', 'results']) {
    const b = trinhDuyet();
    const x = b.goiXHR(JSON.stringify([env([typeFilter('es-plan-project-p')]), env([typeFilter('es-notify-contractor')]), env()]));
    x.tra(200, { [key]: [page(1), { data: page(2) }, page(3)] });
    assert.equal(b.cua('KQLCNT_PAGE').at(-1).data.page.content[0].notifyNo, 'IB2600000002', key);
  }
});

test('câu trả lời mảng sai số phần tử → không đoán vị trí', () => {
  const b = trinhDuyet();
  const x = b.goiXHR(JSON.stringify([env([typeFilter('es-plan-project-p')]), env([typeFilter('es-notify-contractor')]), env()]));
  x.tra(200, [page(1), page(2)]);
  const p = b.cua('KQLCNT_PAGE').at(-1);
  assert.equal(p.data, null);
  assert.match(p.failureReason, /mảng\[2\]/);
});

test('hai phần tử cùng loại với lượt tra cứu → không chọn bừa: thay cả hai (và mọi phần tử)', () => {
  const b = trinhDuyet();
  b.goiXHR(JSON.stringify([env([typeFilter('es-notify-contractor')]), env([typeFilter('es-notify-contractor')]), env([typeFilter('es-plan-project-p')])]));
  for (const e of JSON.parse(b.sent.at(-1).body)) assert.deepEqual(e.query, [PLAN.query]);
});

test('đường fetch (không chỉ XHR) cũng nhận mảng nhiều truy vấn và đọc đúng vị trí', async () => {
  const b = trinhDuyet(() => [page(1), page(2), page(3)]);
  await b.ctx.window.fetch(SEARCH_URL, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify([env([typeFilter('es-plan-project-p')]), env([typeFilter('es-tender-other')]), env([typeFilter('es-notify-contractor')])]) });
  const gui = JSON.parse(b.fetched.at(-1).init.body);
  assert.deepEqual(gui[2].query, [PLAN.query]);
  assert.notDeepEqual(gui[0].query, [PLAN.query]);
  await nghi();
  assert.equal(b.cua('KQLCNT_PAGE').at(-1).data.page.content[0].notifyNo, 'IB2600000003');
});

test('chuỗi JSON lồng hai lần của mảng nhiều truy vấn → gắn được, mã hoá lại đúng hai lần', () => {
  const b = trinhDuyet();
  b.goiXHR(JSON.stringify(JSON.stringify([env(), env(), env()])));
  const gui = JSON.parse(JSON.parse(b.sent.at(-1).body));
  assert.equal(gui.length, 3);
  for (const e of gui) assert.deepEqual(e.query, [PLAN.query]);
});

test('mảng có phần tử không phải truy vấn → vẫn KHÔNG đụng; báo dạng từng phần tử + loại (chỉ tên loại cho phép)', () => {
  const b = trinhDuyet();
  const body = JSON.stringify([env([typeFilter('es-notify-contractor')]), env([typeFilter('loai-la-bi-mat')]), { dem: true }]);
  b.goiXHR(body);
  assert.equal(b.sent.at(-1).body, body);
  const r = b.cua('KQLCNT_REQUEST_REJECTED').at(-1);
  assert.equal(r.reason, 'shape');
  assert.equal(r.shape, 'mảng[3] {pageSize,pageNumber,query[1]} | {dem}; loại: es-notify-contractor,?,-');
  assert.doesNotMatch(r.shape, /bi-mat|Lâm/);
});

test('mảng một phần tử: câu trả lời bọc mảng một phần tử cũng mở được; dạng cũ không đổi', () => {
  const b = trinhDuyet();
  const x = b.goiXHR(JSON.stringify([env()]));
  assert.equal(JSON.parse(b.sent.at(-1).body).length, 1);
  x.tra(200, [page(4)]);
  assert.equal(b.cua('KQLCNT_PAGE').at(-1).data.page.content[0].notifyNo, 'IB2600000004');
});

test('content.js hiện đúng lý do mà hook đưa lên khi câu trả lời không tách được', () => {
  assert.match(CONTENT, /failureReason=\(page\.schemaIssue&&typeof page\.failureReason==='string'&&page\.failureReason\.slice\(0,500\)\)\|\|'Phản hồi e-GP không có bảng kết quả hợp lệ\.'/);
});

test('yêu cầu ĐẾM gộp (mọi phần tử pageSize ≤ 1) → không đụng, coi là yêu cầu phụ — không sinh trang đầu giả', () => {
  const b = trinhDuyet();
  for (const size of [1, '1', 0, '0']) {
    const body = JSON.stringify([env([typeFilter('es-notify-contractor')], 0, size), env([typeFilter('es-plan-project-p')], 0, size)]);
    b.goiXHR(body);
    assert.equal(b.sent.at(-1).body, body, String(size));
    assert.equal(b.cua('KQLCNT_REQUEST_REJECTED').at(-1).reason, 'side');
  }
  assert.equal(b.cua('KQLCNT_REQUEST_SENT').length, 0);
  // Chỉ cần MỘT phần tử xin danh sách thật là không còn là yêu cầu đếm.
  b.goiXHR(JSON.stringify([env([], 0, 1), env([], 0, 20)]));
  assert.equal(b.cua('KQLCNT_REQUEST_SENT').length, 1);
});
