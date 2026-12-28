/* ============================================================================
 *  TRANG KẾT QUẢ LỰA CHỌN NHÀ THẦU GIẢ LẬP, VÀ AGENT GIẢ (4.32.0) — MOCK_CHAOS=ketqua[=ms]
 *
 *  Mở trang chi tiết của một gói ở bước kết quả thì trang tự gọi `expose/contractor-input-result/get`. Câu trả lời chở quyết định phê duyệt trong cặp trường
 *  decisionFileId / decisionFileName và báo cáo đánh giá trong chuỗi JSON lồng evalReportFileInfo: hai tên trường đó lấy từ câu trả lời thật mà tác giả đã ghi ở đầu tệp
 *  GiaoSuCuiBap/lib/attachments.js. Phần còn lại của câu trả lời, và việc trang thật có gọi thêm gì, thì CHƯA có bằng chứng, nên dựng nhiều kiểu cho phần mềm phải qua hết:
 *
 *    du       quyết định + một báo cáo, tên tệp do chủ đầu tư tự đặt ("scan0012.pdf")
 *    hai      quyết định + hai báo cáo; tên có ký tự ẩn, khoảng trắng thừa, rất dài
 *    qd       chỉ có quyết định (chỉ định thầu, chào hàng…): không có báo cáo đánh giá
 *    lan      như "du", và trang còn gọi cả danh sách tệp hồ sơ mời thầu, trong đó có "Chương III - Tiêu chuẩn đánh giá E-HSDT.pdf" (nhìn tên thì giống báo cáo đánh giá)
 *    trong    trang kết quả không đăng tệp nào
 *    im       trang không gọi gì (e-GP chậm, hoặc đòi đăng nhập)
 *
 *  AGENT GIẢ đứng ở cổng 1234 như phần mềm hỗ trợ của e-GP (Agent), chỉ biết một việc: GET /api/download/file/browser/public?fileId=<uuid>. Agent thật trả lời
 *  thế nào (đầu trang, kiểu nội dung, có đòi gì thêm không) CHƯA có bằng chứng; ở đây trả tệp PDF với kiểu application/pdf. Mỗi mã tệp đổi được cách trả lời để thử các kiểu hỏng.
 *
 *  Mã tệp là UUID bịa, suy từ mã gói để lần nào chạy cũng giống nhau. Tên gói, tên đơn vị, con số đều là bịa.
 * ========================================================================== */
import http from 'node:http';

const RESULT = '/o/egp-portal-contractor-selection-v2/services/expose/contractor-input-result/get', HSMT_FILES = '/o/egp-portal-contractor-selection-v2/services/lcnt_tbmt_hsmt';
export const KINDS = ['du', 'hai', 'qd', 'lan', 'trong', 'im'];
/** Mã tệp thứ `n` của gói `no` (1: quyết định; 2, 3: báo cáo đánh giá; 8, 9: tệp hồ sơ mời thầu). */
export const fileIdOf = (no, n) => `${String(n).padStart(8, '0')}-0000-4000-8000-${String(no).replace(/\D/g, '').padStart(12, '0').slice(-12)}`;
/** Tên các tệp của một gói theo kiểu trang. Tên dài cố ý vượt mức Windows ghi được. */
export function filesOf(no, kind) {
  const decision = { n: 1, fileName: `${no}_QuyetDinhPheDuyetKQLCNT_27_12_2026.pdf` }, report = { n: 2, fileName: 'scan0012.pdf' };
  const long = { n: 3, fileName: `  BÁO CÁO ĐÁNH GIÁ E-HSDT của tổ chuyên gia ${'(bản đã ký, đóng dấu, quét màu) '.repeat(6)}lần 2 .PDF` }, hidden = { n: 2, fileName: 'BCĐG\u200b gói 05\u00ad .pdf' };
  return { du: { decision, reports: [report] }, hai: { decision, reports: [hidden, long] }, qd: { decision, reports: [] }, lan: { decision, reports: [report] }, trong: { decision: null, reports: [] }, im: { decision: null, reports: [] } }[kind] || { decision, reports: [report] };
}
const esc = (value) => String(value ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** `find(no)`: bản ghi của gói ({no, name, investor}) hoặc null. `kindOf(no)`: kiểu trang của gói. */
export function createKetQua({ find, kindOf = () => '', delay = 0 }) {
  const kind = (no) => (KINDS.includes(kindOf(no)) ? kindOf(no) : 'du');
  function page(one) {
    const how = kind(one.no), ask = JSON.stringify({ notifyNo: one.no });
    const call = how === 'im' ? '' : `const x=new XMLHttpRequest();x.open('POST','${RESULT}');x.setRequestHeader('content-type','application/json');x.onload=()=>{const d=JSON.parse(x.responseText);const list=[d.decisionFileName?[d.decisionFileId,d.decisionFileName]:null,...JSON.parse(d.evalReportFileInfo||'[]').map((f)=>[f.fileId,f.fileName])].filter(Boolean);`
      + `document.getElementById('tep').innerHTML=list.map(([id,name])=>'<p><a href="http://localhost:1234/api/download/file/browser/public?fileId='+id+'">'+name.replace(/[<&]/g,'')+'</a></p>').join('')||'<p>Chưa đăng tệp.</p>';};x.send(${JSON.stringify(ask)});`
      + (how === 'lan' ? `fetch('${HSMT_FILES}',{method:'POST',headers:{'content-type':'application/json'},body:${JSON.stringify(ask)}}).then((r)=>r.json()).catch(()=>{});` : '');
    return `<!doctype html><meta charset=utf-8><title>Lựa chọn nhà thầu - EGP</title><body><div id=app><h1>Kết quả lựa chọn nhà thầu</h1><p>Mã TBMT: ${esc(one.no)}</p><p>Tên gói thầu: ${esc(one.name)}</p><p>Chủ đầu tư: ${esc(one.investor)}</p><h2>Quyết định phê duyệt, báo cáo đánh giá tổng hợp E-HSDT</h2><div id=tep></div></div><script>setTimeout(()=>{${call}},${delay + 80});</script></body>`;
  }
  /** Câu trả lời của trang kết quả. Mở đầu bằng mã BẢN GHI (cũng là một UUID): đúng cái bẫy ghi ở lib/attachments.js. */
  function result(one) {
    const { decision, reports } = filesOf(one.no, kind(one.no));
    return { id: fileIdOf(one.no, 99), notifyNo: one.no, bidName: one.name, investorName: one.investor, decisionNo: '45/QĐ-BQLDA', decisionDate: '2026-12-01T00:00:00',
      ...(decision ? { decisionFileId: fileIdOf(one.no, decision.n), decisionFileName: decision.fileName } : {}), evalReportFileInfo: reports.length ? JSON.stringify(reports.map((file) => ({ fileId: fileIdOf(one.no, file.n), fileName: file.fileName }))) : null, goodFileId: null, goodFileName: null };
  }
  const hsmt = (one) => ({ data: { bidaInvChapterConfList: [{ fileId: fileIdOf(one.no, 8), fileName: 'Chương III - Tiêu chuẩn đánh giá E-HSDT.pdf' }, { fileId: fileIdOf(one.no, 9), fileName: 'QĐ phê duyệt E-HSMT.pdf' }] } });
  /** Trả true nếu đây là yêu cầu của trang kết quả. */
  function handle(url, req, res) {
    if (/contractor-selection$/.test(url.pathname) && url.searchParams.get('step') === 'kqlcnt' && url.searchParams.get('notifyNo')) {
      const one = find(url.searchParams.get('notifyNo')); if (!one) return false;
      console.log(`[mock] KẾT QUẢ ${one.no} (${kind(one.no)})`); res.writeHead(200, { 'content-type': 'text/html;charset=UTF-8' }); res.end(page(one)); return true;
    }
    if (url.pathname === RESULT || url.pathname === HSMT_FILES) {
      let body = ''; req.on('data', (chunk) => (body += chunk)); req.on('end', () => {
        let no = ''; try { no = JSON.parse(body).notifyNo; } catch { /* thân rỗng */ } const one = find(no);
        console.log(`[mock] ${url.pathname === RESULT ? 'TỆP KẾT QUẢ' : 'TỆP HỒ SƠ MỜI THẦU'} ${no}`);
        res.writeHead(one ? 200 : 404, { 'content-type': 'application/json;charset=UTF-8' }); res.end(JSON.stringify(one ? (url.pathname === RESULT ? result(one) : hsmt(one)) : { message: 'không có' }));
      }); return true;
    }
    return false;
  }
  return { handle, kind };
}

/* ------------------------------------------------------------------ Agent giả --- */
/** Một tệp PDF nhỏ, đọc được, ghi rõ nó là tệp nào. */
export function fakePdf(label) {
  const text = `BT /F1 12 Tf 40 780 Td (${String(label).replace(/[^\x20-\x7e]/g, '?').replace(/[()\\]/g, ' ')}) Tj ET`;
  const parts = ['%PDF-1.4\n', '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n', '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n', '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n',
    `4 0 obj<</Length ${text.length}>>stream\n${text}\nendstream endobj\n`, '5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\n', `% ${'tệp thử của Giáo Sư Cùi Bắp, không phải tài liệu thật. '.repeat(8)}\n`, 'trailer<</Root 1 0 R>>\n%%EOF\n'];
  return Buffer.from(parts.join(''), 'utf8');
}
/**
 * Agent giả ở cổng 1234. `modes`: mã tệp → 'html' (trang báo lỗi, HTTP 200), '403', '500', 'cut' (đứt giữa chừng), 'slow' (chậm 1,5 giây), 'empty' (0 byte),
 * 'big' (tệp 60 MB, có báo trước cỡ tệp), 'bigblind' (tệp 60 MB, không báo cỡ): quá mức Telegram nhận (4.33.0).
 * `log`: các lần được gọi, kèm đầu trang Origin và Referer để biết Chrome gửi gì.
 */
export function createAgent({ port = 1234, label = (fileId) => fileId } = {}) {
  const modes = new Map(), log = []; let server = null;
  const handler = (req, res) => {
    const url = new URL(req.url, `http://localhost:${port}`), fileId = url.searchParams.get('fileId') || '';
    log.push({ path: url.pathname, fileId, origin: req.headers.origin || '', referer: req.headers.referer || '', method: req.method });
    if (req.method !== 'GET' || url.pathname !== '/api/download/file/browser/public' || [...url.searchParams.keys()].join() !== 'fileId') { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Agent gia chi biet mot dia chi'); return; }
    const mode = modes.get(fileId) || modes.get('*') || '', body = fakePdf(label(fileId));
    if (mode === 'html') { res.writeHead(200, { 'content-type': 'text/html;charset=UTF-8' }); res.end(`<html><body><h1>Lỗi</h1><p>Không tìm thấy tệp ${esc(fileId)} ${'. '.repeat(200)}</p></body></html>`); return; }
    // Agent chỉ sang địa chỉ khác (chưa ai thấy Agent thật làm vậy; có để chắc rằng phần mềm không đi theo và nói đúng chuyện đó).
    if (mode === '302') { res.writeHead(302, { location: `http://localhost:${port}/noi-khac?fileId=${encodeURIComponent(fileId)}` }); res.end(); return; }
    if (mode === '403' || mode === '500') { res.writeHead(Number(mode), { 'content-type': 'text/plain' }); res.end('tu choi'); return; }
    if (mode === 'empty') { res.writeHead(200, { 'content-type': 'application/pdf', 'content-length': '0' }); res.end(); return; }
    if (mode === 'big' || mode === 'bigblind') {
      // 60 khúc 1 MB, mở đầu bằng tệp PDF thật. Bên nhận cắt ngang thì thôi viết.
      const chunk = Buffer.alloc(1_000_000, 0x20), total = 60; let sent = 0; res.writeHead(200, { 'content-type': 'application/pdf', ...(mode === 'big' ? { 'content-length': String(body.length + total * chunk.length) } : {}) }); res.write(body);
      const more = () => { while (sent < total && !res.destroyed) { sent += 1; if (!res.write(chunk)) { res.once('drain', more); return; } } if (!res.destroyed) res.end(); };
      more(); return;
    }
    if (mode === 'cut') { res.writeHead(200, { 'content-type': 'application/pdf', 'content-length': String(body.length + 5000) }); res.write(body); setTimeout(() => res.destroy(), 60); return; }
    const send = () => { res.writeHead(200, { 'content-type': 'application/pdf', 'content-length': String(body.length), 'content-disposition': 'attachment; filename="tep-tu-agent.pdf"' }); res.end(body); };
    if (mode === 'slow') setTimeout(send, 1500); else send();
  };
  return { modes, log,
    /** Không ghi địa chỉ: nghe cả 127.0.0.1 lẫn ::1, vì Chrome thử cả hai cho "localhost". */
    start: () => new Promise((resolve, reject) => { server = http.createServer(handler); server.once('error', reject); server.listen(port, () => resolve()); }),
    stop: () => new Promise((resolve) => { if (!server) { resolve(); return; } server.closeAllConnections?.(); server.close(() => resolve()); server = null; }),
    running: () => Boolean(server) };
}
