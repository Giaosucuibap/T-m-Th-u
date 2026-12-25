/* ============================================================================
 *  KHỞI ĐỘNG
 * ========================================================================== */
/* APP iOS (4.25.0). Khi chạy trong app (thư mục ios-app), đoạn mã app tiêm vào trang đặt sẵn __GSCB_APP__.ask() để nói
   chuyện với phần gốc của app: 'san-sang' (giao diện đã lên — app gỡ màn chờ của nó), 'giu-thuc' (giữ màn hình sáng
   bằng lệnh của hệ điều hành). Ngoài app thì không có gì để gọi và hàm này trả undefined. */
const inApp = () => { try { return Boolean(TOP.__GSCB_APP__ && typeof TOP.__GSCB_APP__.ask === 'function'); } catch { return false; } };
function hostNotify(type, more) {
  if (!inApp()) return Promise.resolve(undefined);
  try { return Promise.resolve(TOP.__GSCB_APP__.ask(type, more)).catch(() => undefined); } catch { return Promise.resolve(undefined); }
}
function startBackground() {
  return new Promise((resolve, reject) => {
    const frame = TOP.document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true'); frame.tabIndex = -1;
    // 1×1 điểm ảnh, trong suốt, vẫn nằm trong vùng nhìn: Safari hãm hẹn giờ của khung "không được vẽ"
    // (display:none, cỡ 0), mà phần nền sống bằng hẹn giờ.
    frame.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
    hub.ui.shadow.querySelector('.root').appendChild(frame);
    const win = frame.contentWindow, doc = frame.contentDocument;
    doc.open();
    win.history.replaceState(null, '', `${VIRT}_nen.html`);
    const ctx = newContext('background', win, { url: () => `${EXT_ORIGIN}/background.js` });
    win.chrome = makeChrome(ctx);
    win.__GSCB_PLATFORM__ = 'safari';
    // Trang e-GP chạy chung luồng với giao diện: việc phụ của nền chờ người dùng ngơi tay (4.25.6 — lib/pace.js).
    win.__GSCB_PACE__ = { quietFor: () => Date.now() - hub.touchedAt, page: () => hub.ui?.currentPage?.() || '' };
    patchFetch(win);
    guardTransactions(win);                  // kho lịch sử (IndexedDB riêng của phần nền): không để giao dịch dở khi trang bị ẩn
    win.addEventListener('error', (event) => note('error', 'nền', `${event.message || 'Lỗi script'}${event.lineno ? ` (dòng ${event.lineno})` : ''}`));
    win.addEventListener('unhandledrejection', (event) => note('error', 'nền', `Promise bị từ chối: ${event.reason?.message || event.reason}`));
    const timer = setTimeout(() => reject(new Error('Phần nền của tiện ích không khởi động được trong 30 giây.')), 30_000);
    win.__gscbFailed = () => { clearTimeout(timer); reject(new Error('Không nạp được mã nền của tiện ích.')); };
    win.__gscbReady = () => {
      clearTimeout(timer);
      if (!ctx.onMessage.hasListeners()) { reject(new Error('Phần nền chạy xong nhưng không đăng ký nhận tin nhắn (lỗi khi nạp mô-đun).')); return; }
      resolve(ctx);
    };
    doc.write(`<!doctype html><html><head><meta charset="utf-8"><script type="importmap">${importMap()}</script></head><body>`
      + `<script type="module" src="${assetUrl('background.js')}" onerror="window.__gscbFailed()"></script>`
      + '<script type="module">window.__gscbReady();</script></body></html>');
    doc.close();
  });
}

/* Dấu "đang thử dựng khung": nếu lần thử trước làm cả trang muasamcong bị tải lại (trang e-GP
   tự "nhảy ra" khỏi khung), lần này không thử nữa mà vào chế độ hạn chế. Chỉ dùng trên Safari
   đời cũ: Safari có Navigation API đã có chốt chặn trang tự chuyển (guardTopNavigation), mà
   dấu này có thể nhận nhầm khi người dùng tự tải lại trang giữa lúc khởi động. */
const BOOT_FLAG = 'gscb.dang-thu-khung';
function previousAttemptKilledPage() {
  if (NAV_API) return false;
  try { const at = Number(TOP.sessionStorage.getItem(BOOT_FLAG)); return at > 0 && Date.now() - at < 180_000; } catch { return false; }
}
const setBootFlag = (on) => { try { if (on && !NAV_API) TOP.sessionStorage.setItem(BOOT_FLAG, String(Date.now())); else TOP.sessionStorage.removeItem(BOOT_FLAG); } catch { /* sessionStorage bị khoá */ } };
/* KHUNG DỰNG XONG CHƯA CHẮC ĐÃ YÊN (4.24.1). Lệnh chuyển trang cấp cao nhất mà trang trong khung phát ra chỉ có hiệu
   lực khi trang mới VỀ TỚI — có khi cả giây sau, tức là SAU lúc phép dò báo "khung dùng được". Từ 4.22.0 dấu bị gỡ
   ngay lúc dò được; nếu trang bị tải lại sau đó thì lần chạm kế tiếp không còn dấu, lại thử khung, lại bị tải lại —
   một vòng lặp không thoát ra được. CI bắt được ngày 30/11/2026 (một trong hai lượt chạy của cùng một commit);
   tái hiện tại chỗ khi máy bận: 2/5 lần. Vì vậy trên Safari đời cũ, dò được rồi vẫn GIỮ dấu thêm một quãng; trang còn
   sống qua quãng đó thì mới gỡ — kể cả khi phép dò thất bại (khung không dùng được nhưng lệnh chuyển trang nó đã phát
   vẫn có thể còn treo). Cái giá: tự tải lại trang trong quãng này rồi chạm lại thì lần đó vào chế độ hạn chế (có lời
   báo, lần chạm sau trở lại bình thường) — nhẹ hơn nhiều so với vòng lặp. */
const BOOT_FLAG_GRACE_MS = 20_000;
function settleBootFlag() {
  if (NAV_API) { setBootFlag(false); return; }
  const wait = Number.isFinite(OPTS.flagGraceMs) && OPTS.flagGraceMs >= 0 ? OPTS.flagGraceMs : BOOT_FLAG_GRACE_MS;
  try { TOP.setTimeout(() => setBootFlag(false), wait); } catch { setBootFlag(false); }
}

/**
 * Khi Cùi Bắp đang hiện, không cho trang muasamcong bên dưới TỰ chuyển trang (script của
 * e-GP tự tải lại, hoặc trang trong khung tìm cách "nhảy ra" cấp cao nhất): chuyển trang là
 * cả phần mềm biến mất giữa chừng. Người dùng tự bấm thì không chặn; đang "Ẩn" cũng không chặn.
 */
function guardTopNavigation() {
  if (!NAV_API) return;
  try {
    TOP.navigation.addEventListener('navigate', (event) => {
      if (!hub.ui.visible() || event.userInitiated || !event.cancelable) return;
      if (event.hashChange || event.destination?.sameDocument || event.downloadRequest != null) return;
      // Chính phần mềm vừa ra lệnh tải lại trang (đổi bản, nút "Tải lại trang"): không tự chặn mình. Lỗi có từ 4.22.0,
      // lộ ra khi bài thử lần đầu KHÔNG tắt bước tải lại (30/11/2026): lệnh location.reload() của phần mềm không được
      // tính là "người dùng tự bấm", nên chốt này chặn luôn — lời báo "Trang sẽ tự tải lại" hiện mãi mà trang đứng yên.
      if (Date.now() < hub.guard.letUntil) return;
      event.preventDefault();
      hub.guard.blocked++;
      note('info', 'trang chính', `Đã chặn trang muasamcong tự chuyển sang ${clampText(String(event.destination?.url || '').split('?')[1] || event.destination?.url, 120)} để Cùi Bắp không bị đóng.`);
    });
  } catch (error) { note('info', 'trang chính', `Không gắn được chốt chuyển trang: ${error.message}`); }
}

/**
 * MỘT TAB MỘT LÚC. Trên Chrome tiện ích chỉ có một phần nền; ở đây mỗi tab Safari chạm dấu
 * trang là một phần nền riêng nhưng dùng CHUNG một kho IndexedDB — hai tab cùng chạy sẽ ghi
 * đè dữ liệu của nhau. Tab mở sau giành quyền (Web Locks, steal); tab trước tự dừng hẳn và
 * báo rõ. Safari quá cũ không có Web Locks thì không có chốt này.
 */
function claimSingleInstance() {
  const locks = TOP.navigator.locks;
  if (!locks || typeof locks.request !== 'function') return;
  try {
    locks.request('gscb-safari-dang-chay', { steal: true }, () => new Promise(() => {})).catch(() => retire());
  } catch { /* Safari không nhận tuỳ chọn steal */ }
}
/** Dừng hẳn bản đang chạy ở trang này. `why`: 'tab-khac' (tab mở sau giành quyền), 'ra-dong' (trang này vừa được trình
 *  duyệt lấy lại từ bộ đệm Quay lại, trong lúc đó Cùi Bắp đã chạy ở một trang khác) hoặc 'doi-ban' (sắp chạy bản khác ngay
 *  trong trang này, xem swapInPlace ở 80-phat-hanh.js — giao diện sẽ bị gỡ nên không cần lời nhắn). */
function retire(why = 'tab-khac') {
  if (hub.retired) return;
  hub.retired = true;                       // từ đây mọi lượt nạp trang / dựng trang còn dở tự huỷ khi chạy tiếp
  hub.store?.freeze();
  hub.alarms?.stop();
  hub.tabs?.shutdown();
  for (const ctx of [...hub.contexts]) dropContext(ctx);
  for (const frame of [...hub.ui.shadow.querySelectorAll('iframe')]) { try { frame.remove(); } catch { /* đã gỡ */ } }
  if (why === 'doi-ban') return;
  if (why === 'ra-dong') hub.ui.halt('Trang này vừa được lấy lại từ bộ nhớ của trình duyệt', 'Sau khi anh rời trang này, Cùi Bắp đã chạy ở một trang khác. Để dữ liệu mới không bị ghi đè bằng dữ liệu cũ, phần mềm ở trang này đã dừng. Bấm "Tải lại trang" rồi mở lại Cùi Bắp để dùng tiếp ở đây.');
  else hub.ui.halt('Cùi Bắp đang chạy ở một tab Safari khác', 'Mỗi lúc chỉ một tab được chạy để dữ liệu không ghi đè nhau. Về tab kia để dùng tiếp; muốn dùng ở tab này thì tải lại trang rồi chạm dấu trang Cùi Bắp.');
}

/* MỖI LẦN KHỞI ĐỘNG MỘT DẤU PHIÊN (4.25.0). Trang bị chuyển đi được trình duyệt "đông lạnh" trong bộ đệm Quay lại; bấm Quay lại
   thì nó sống dậy nguyên trạng — cả bản Cùi Bắp đang chạy trong đó, với dữ liệu trong bộ nhớ của lúc bị đông lạnh. Nếu trong
   lúc ấy Cùi Bắp đã chạy (và ghi) ở một trang khác, bản sống dậy mà ghi tiếp là dữ liệu mới bị đè bằng dữ liệu cũ. Khoá Web
   Locks không báo được chuyện này: trang bị đông lạnh thì khoá của nó được nhả lặng lẽ (đo 01/12/2026: bản sống dậy không
   nhận lỗi nào). Nên mỗi bản khi khởi động ghi một dấu phiên vào localStorage (dùng chung cho mọi trang muasamcong); bản
   sống dậy thấy dấu đã đổi thì tự dừng. */
const SESSION_KEY = 'gscb.phien';
/** Trang đầu tiên của LẦN ĐẦU trên một máy (xem boot()). */
const FIRST_RUN_PAGE = 'onboarding.html';
function stampSession() {
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  try { TOP.localStorage.setItem(SESSION_KEY, id); } catch { return; /* localStorage bị khoá: không có lớp bảo vệ này */ }
  TOP.addEventListener('pageshow', (event) => {
    if (!event.persisted || hub.retired) return;
    let now = id;
    try { now = TOP.localStorage.getItem(SESSION_KEY) || id; } catch { /* không đọc được: coi như chưa đổi */ }
    if (now !== id) { note('info', 'khởi động', 'Trang được lấy lại từ bộ đệm Quay lại sau khi Cùi Bắp đã chạy ở trang khác: bản này dừng.'); retire('ra-dong'); }
  });
}

/* MÁY ĐÃ TỪNG DỰNG ĐƯỢC KHUNG THÌ THÔI THỬ LÚC MỞ (4.25.6). Phép thử dưới đây tải nguyên trang tra cứu e-GP — một ứng dụng
   nặng — vào khung ẩn ngay sau khi giao diện lên, chung luồng với giao diện: đúng lúc người dùng bắt đầu bấm thì màn hình
   khựng, dù họ chưa hỏi gì e-GP ("tự chạy ngầm khi chưa chọn tỉnh", 23/12/2026). Câu trả lời chỉ đổi khi Safari hoặc e-GP
   đổi, nên lần nào dựng được thì ghi lại; các lần mở sau (cùng máy, cùng bản Safari, cùng địa chỉ, trong 30 ngày) bỏ phép
   thử, trang e-GP chỉ tải khi người dùng bấm tra cứu. Tải hỏng ở bất kỳ lúc nào thì xoá dấu, lần mở sau lại thử như cũ.
   Safari đời cũ (không có Navigation API) luôn thử: ở đó trang trong khung có thể làm cả trang muasamcong tải lại. */
const FRAME_OK = 'khung-egp', FRAME_OK_DAYS = 30;
function frameKnownGood() {
  if (!NAV_API || OPTS.probeAlways || OPTS.forceTop) return false;
  try {
    const saved = JSON.parse(hub.store.getMeta(FRAME_OK) || 'null');
    return Boolean(saved && saved.ua === TOP.navigator.userAgent && saved.host === TOP.location.hostname && Date.now() - saved.at < FRAME_OK_DAYS * 86_400_000 && saved.at <= Date.now());
  } catch { return false; }
}
function rememberFrame(ok) {
  if (!hub.store || (!ok && !hub.store.getMeta(FRAME_OK))) return;
  void hub.store.setMeta(FRAME_OK, ok ? JSON.stringify({ ua: TOP.navigator.userAgent, host: TOP.location.hostname, at: Date.now() }) : '');
}
/** Phiên bỏ phép thử lúc mở: trang e-GP ĐẦU TIÊN người dùng cần tới tải xong thì soi lại (chỉ đọc, không đụng lượt tra). Có trang nào hiện ô tìm
 *  kiếm hay bảng kết quả là còn dùng được. Hết hạn mà không trang nào hiện (e-GP đổi giao diện, đang bảo trì…) thì quên dấu. */
async function frameStillWorks(background, ms = OPTS.recheckMs || 20_000) {
  for (const until = Date.now() + ms; ; await sleep(500)) {
    for (const content of [...hub.contexts].filter((ctx) => ctx.kind === 'content')) {
      const probe = await routeMessage(background, { type: 'KQLCNT_PROBE' }, [content]).catch(() => null);
      if (probe?.ok && !probe.pageError && (probe.searchView || probe.resultsView)) return true;
    }
    if (hub.retired || Date.now() >= until) return Boolean(hub.retired);      // tab này đã nhường quyền chạy: không kết luận gì
  }
}
function recheckFirstFrame(background) {
  hub.frameCheck = () => {
    hub.frameCheck = null;
    void frameStillWorks(background).then((ok) => {
      if (ok) return;
      rememberFrame(false);
      note('info', 'khởi động', 'Trang tra cứu e-GP trong khung ẩn không hiện ô tìm kiếm: lần mở sau thử lại từ đầu.');
    });
  };
}

/** Thử dựng trang tra cứu e-GP trong khung ẩn. Được → chế độ đầy đủ; không → chế độ hạn chế. */
async function chooseMode(background) {
  if (OPTS.forceTop) return { ok: false, reason: 'ép chế độ hạn chế (kiểm thử)' };
  if (previousAttemptKilledPage()) {
    setBootFlag(false);
    return { ok: false, reason: 'lần mở trước, trang e-GP dựng trong khung đã làm cả trang muasamcong tải lại' };
  }
  setBootFlag(true);
  let tab;
  try { tab = await hub.tabs.create({ url: SEARCH_PAGE, active: false }); }
  catch (error) { setBootFlag(false); return { ok: false, reason: String(error?.message || error) }; }
  const deadline = Date.now() + (OPTS.probeMs || 30_000);
  let last = 'trang e-GP chưa sẵn sàng';
  while (Date.now() < deadline) {
    const rec = hub.tabs.list().find((entry) => entry.id === tab.id);
    if (rec?.error) { last = rec.error; break; }                       // không tải / không dựng được: chờ thêm cũng vô ích
    const content = [...hub.contexts].find((ctx) => ctx.kind === 'content' && ctx.tabId === tab.id);
    if (content) {
      try {
        const probe = await routeMessage(background, { type: 'KQLCNT_PROBE' }, [content]);
        if (probe?.pageError) { last = `trang e-GP báo lỗi ${probe.pageError}`; break; }
        if (probe?.ok && (probe.searchView || probe.resultsView)) { settleBootFlag(); return { ok: true, tabId: tab.id }; }
        last = 'trang e-GP đã tải nhưng chưa hiện ô tìm kiếm';
      } catch (error) { last = String(error?.message || error); }
    }
    await sleep(300);
  }
  await hub.tabs.remove(tab.id);
  settleBootFlag();                          // khung không dùng được, nhưng lệnh chuyển trang nó đã phát có thể còn treo
  return { ok: false, reason: last };
}

async function boot() {
  if (!EGP_ORIGINS.includes(HERE)) {
    TOP.alert('Giáo Sư Cùi Bắp chỉ chạy trên trang muasamcong.mof.gov.vn. Hãy mở trang đó rồi chạm lại dấu trang.');
    return;
  }
  sweepOldSessionKeys();
  const started = Date.now();
  hub.ui = createUi();
  hub.ui.show();
  /* Kho dữ liệu dùng chung cho mọi trang muasamcong. Một trang mở trước đó bằng bản cũ hơn 4.25.0, bị trình duyệt "đông
     lạnh" giữa lúc đang ghi hay đọc, có thể giữ kho mãi (xem đầu tệp 20-storage.js): lượt đọc hay ghi đầu tiên ở đây không
     bao giờ xong. Không để màn chờ đứng im: quá hạn mà giao diện chưa lên thì nói rõ đang chờ gì và làm gì. Chỉ là lời nhắn —
     nếu kho trả lời muộn thì phần mềm vẫn mở tiếp như thường. */
  const stuckTimer = setTimeout(() => {
    if (hub.retired || hub.timing.ui) return;
    note('info', 'khởi động', 'Kho dữ liệu chưa trả lời — có thể một trang muasamcong mở trước đó đang giữ kho.');
    hub.ui.splash('Kho dữ liệu trong máy chưa trả lời — có thể một trang muasamcong mở trước đó đang giữ nó. Nếu màn này còn đứng quá nửa phút: ĐÓNG tab này, mở trang muasamcong ở một tab mới rồi mở lại Cùi Bắp. Dữ liệu của anh không mất.');
  }, Number.isFinite(OPTS.stuckMs) && OPTS.stuckMs > 0 ? OPTS.stuckMs : 15_000);
  guardTopNavigation();
  claimSingleInstance();
  stampSession();
  hub.ui.trapBack();
  TOP.__GSCB_SAFARI__ = {
    version: PACK.version, build: PACK.build,
    // Dấu trang (và nút Cùi Bắp của bản tự mở) gọi show() khi phần mềm đang chạy: hiện lại, và hỏi luôn có bản mới không.
    show: () => { hub.ui.show(); tappedAgain(); }, hide: () => hub.ui.hide(),
    diagnostics: () => hub.ui.diagnosticsText(),
    _hub: hub, _journal: journal, _timing: hub.timing,
    _update: (force) => checkForUpdate({ force: Boolean(force) })          // cho bài kiểm thử: hỏi kho ngay
  };
  try {
    hub.store = createStore();
    await hub.store.init();
    if (hub.retired) return;
    hub.ui.applyPrefs(hub.store.getMeta('tuy-chon'));
    hub.alarms = createAlarms(hub.store);
    hub.alarms.load();
    hub.notifications = createNotifications();
    hub.tabs = createTabs(hub.ui.egpLayer);

    hub.ui.splash('Đang khởi động phần lõi của tiện ích…');
    const background = await startBackground();
    if (hub.retired) return;
    hub.timing.background = Date.now() - started;

    const installed = hub.store.getMeta('installedVersion');
    /* LẦN ĐẦU TRÊN MÁY NÀY: trang đầu tiên là "Bắt đầu sử dụng", và từ 4.25.1 LỚP VỎ tự mở nó.
       Từ bản Safari đầu tiên tới 4.25.0, lớp vỏ chờ đúng 60 ms cho nền (background.js, onInstalled) tự mở trang đó; hết
       60 ms mà chưa có trang nào thì vào trang chủ. Nhưng nền chỉ mở sau khi đã ghi xong cấu hình ban đầu xuống kho, và
       chạy chung một luồng với việc dựng trang chủ. Trên máy chậm, 60 ms không đủ: trang chủ hiện ra trước, rồi 1–2 giây
       sau trang "Bắt đầu sử dụng" chen vào thay — có khi đúng lúc người dùng đã chạm sang trang khác (đo trong nhân Safari
       khi máy bận: 8/8 lượt, trang chủ ở giây thứ 2, bị thay ở giây 3,3–3,7; CI ngày 01/12/2026 hỏng năm bước vì thế).
       Nay trang đầu được định ngay tại đây; lệnh mở của nền tới sau chỉ được ghi nhận (create() trong 40-egp.js). */
    const firstRun = !installed;
    if (firstRun) hub.firstRun = { page: FIRST_RUN_PAGE, until: Date.now() + 60_000 };
    if (firstRun) broadcast('installed', { reason: 'install' });
    else if (installed !== PACK.version) broadcast('installed', { reason: 'update', previousVersion: installed });
    await hub.store.setMeta('installedVersion', PACK.version);
    broadcast('startup');
    hub.alarms.start();

    // Lần đầu: trang "Bắt đầu sử dụng" (xem trên). Các lần sau: vào trang chủ "Hôm nay" (4.24.0) — thấy ngay gói sắp
    // đóng thầu từ dữ liệu trên máy, có ô tìm nhanh; ai quen vào thẳng biểu mẫu tìm thì chọn lại ở Tuỳ chọn.
    await sleep(60);
    // Vừa đổi bản ngay tại chỗ: mở lại đúng màn hình người dùng đang xem.
    const swapped = TOP.__GSCB_VUA_DOI__ || null;
    TOP.__GSCB_VUA_DOI__ = null;
    const backTo = swapped && FILES[String(swapped.page || '').split(/[?#]/)[0]] ? swapped.page : '';
    if (!hub.ui.hasPage()) hub.ui.navigate(firstRun ? FIRST_RUN_PAGE : backTo || hub.ui.startPage());
    hub.timing.ui = Date.now() - started;
    clearTimeout(stuckTimer);
    // Giao diện đã lên: ghi nhận bản này mở được trên máy này (xem 80-phat-hanh.js).
    void hub.store.setMeta(REL.ok, { build: PACK.build, at: Date.now() });
    void hostNotify('san-sang', { version: PACK.version, build: PACK.build });
    // Lần đầu trên máy này: các trang của tiện ích viết cho Chrome, nói rõ một lần cho khỏi hiểu lầm.
    if (!installed) hub.ui.toast({ id: 'chao', title: inApp() ? 'Chào anh đến với app Cùi Bắp' : 'Cùi Bắp đang chạy ngay trên Safari', seconds: 20,
      message: inApp() ? 'Dữ liệu lưu trong app trên máy này, không gửi đi đâu. Cỡ chữ và giao diện tối nằm ở nút Tuỳ chọn.'
        : `Dữ liệu lưu trong Safari của máy này, không gửi đi đâu. ${autoOpener() ? 'Mở trang muasamcong là Cùi Bắp tự mở.' : 'Mỗi lần mở lại trang muasamcong, chạm dấu trang Cùi Bắp một lần.'} Cỡ chữ và giao diện tối nằm ở nút Tuỳ chọn.` });
    if (swapped && swapped.build !== PACK.build) hub.ui.toast({ id: 'vua-doi', title: `Đang dùng bản ${PACK.version}`, seconds: 14, message: `Vừa đổi từ bản ${swapped.from}. Dữ liệu giữ nguyên. Muốn quay về: Tuỳ chọn › Phiên bản.` });
    if (!hub.store.isPersistent()) hub.ui.toast({ title: 'Dữ liệu chưa lưu được xuống máy', message: 'Safari đang chặn lưu trữ (duyệt riêng tư?). Kết quả vẫn xem được nhưng sẽ mất khi đóng tab.', sticky: true });
    // Dấu trang đời 1 phải tải được tệp mới chạy; nó dùng bản lưu sẵn nghĩa là mạng có chuyện → báo. Bộ nạp đời 2
    // (dấu trang đời 2, bản tự mở, app) LUÔN mở từ bản lưu sẵn — đó là việc bình thường, không báo.
    if (TOP.__GSCB_SRC__?.cached && !TOP.__GSCB_SRC__.nap) hub.ui.toast({ title: 'Đang dùng bản lưu sẵn trên máy', message: 'Không tải được bản mới nhất (mạng yếu hoặc GitHub không vào được). Phần mềm vẫn chạy bằng bản lần trước.' });
    if (TOP.__GSCB_SRC__?.hong) hub.ui.toast({ title: 'Bản mới tải về bị hỏng', sticky: true, message: 'Bản mới nhất cất trong máy không khởi động được, nên phần mềm đang chạy bằng bản trước đó. Phần mềm sẽ tự tải lại bản mới; anh không phải làm gì.' });
    // Hỏi kho có bản mới không — ở nền, sau khi đã mở xong (xem "CẬP NHẬT NGẦM" trong 80-phat-hanh.js). Bản được trao
    // quyền thì không tự hỏi: bản trao quyền (bản mới nhất trong máy) đã lo việc đó.
    if (!TOP.__GSCB_HANDOVER__) startUpdateWatch(() => hub.ui, () => Boolean(hub.retired));
    if (TOP.location.hostname !== EGP_HOSTS[0]) hub.ui.toast({ title: 'Anh đang ở địa chỉ cũ của e-GP', sticky: true, link: `https://${EGP_HOSTS[0]}/vi/web/guest/contractor-selection?render=search`,
      message: `Phần mềm chạy đúng nhất ở ${EGP_HOSTS[0]}. Chạm "Mở" để sang địa chỉ mới, rồi chạm lại dấu trang Cùi Bắp.` });

    if (frameKnownGood()) {                  // máy này đã chạy được: không tải trang e-GP khi chưa ai hỏi gì
      hub.timing.egpLater = true;
      recheckFirstFrame(background);
      note('info', 'khởi động', 'Máy này đã dựng được trang e-GP ở lần trước: để dành tới khi tra cứu mới tải.');
      hub.ui.refreshStatus();
      return;
    }
    const mode = await chooseMode(background);
    if (hub.retired) return;
    hub.timing.egp = Date.now() - started;
    rememberFrame(mode.ok);
    if (!mode.ok) {
      note('error', 'khởi động', `Không dựng được trang e-GP trong khung ẩn: ${mode.reason}`);
      if (hasContentScript(TOP.location.href)) {
        hub.tabs.adoptTop();
        hub.ui.toast({ title: 'Đang chạy ở chế độ hạn chế', sticky: true,
          message: 'Safari này không dựng được trang e-GP trong khung ẩn. Vẫn tìm được gói, nhưng trước mỗi phiên hãy bấm "Tìm kiếm" một lần trên trang e-GP rồi chạm lại dấu trang; không đọc được biên bản mở thầu. Bấm Chẩn đoán và gửi ảnh cho người bảo trì.' });
      } else {
        hub.ui.toast({ title: 'Chưa nối được e-GP', sticky: true,
          message: 'Hãy mở trang Tra cứu › Lựa chọn nhà thầu của muasamcong, bấm "Tìm kiếm" một lần, rồi chạm lại dấu trang Cùi Bắp.' });
      }
    }
    hub.ui.refreshStatus();
  } catch (error) {
    if (hub.retired) return;
    note('error', 'khởi động', error);
    hub.ui.halt('Không khởi động được', `${error?.message || error}. Bấm "Chẩn đoán" rồi gửi ảnh cho người bảo trì.`);
    hub.ui.refreshStatus();
  }
}

/* Chạm dấu trang lần nữa khi đang chạy (hoặc đang hỏi chọn bản): chỉ hiện lại. Còn không: giữ chỗ
   NGAY (dấu trang kiểm biến này ngay sau khi chạy tệp), chọn bản được dùng, rồi mới khởi động. */
if (TOP.__GSCB_SAFARI__) TOP.__GSCB_SAFARI__.show();
else {
  TOP.__GSCB_SAFARI__ = { pending: true, version: PACK.version, build: PACK.build, show() {} };
  /* Việc chọn bản đọc và ghi kho TRƯỚC khi có giao diện. Kho bị một trang muasamcong khác giữ (xem đầu tệp 20-storage.js)
     thì bước này không bao giờ xong và người dùng không thấy gì cả. Quá hạn mà chưa có khung phần mềm lẫn hộp hỏi chọn bản:
     hiện một dải báo rõ. Chỉ là lời nhắn — kho trả lời muộn thì phần mềm vẫn mở tiếp và dải này tự gỡ. */
  const entryTimer = setTimeout(() => {
    if (TOP.document.getElementById('gscb-safari') || TOP.document.getElementById('gscb-chon-ban')) return;
    const tip = TOP.document.createElement('div');
    tip.id = 'gscb-kho-ket';
    tip.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:2147483647;background:rgb(120,53,15);color:#fff;font:600 15px/1.45 -apple-system,system-ui,sans-serif;padding:14px 16px;text-align:center';
    tip.textContent = 'Cùi Bắp chưa mở được: kho dữ liệu trong máy chưa trả lời — có thể một trang muasamcong mở trước đó đang giữ nó. ĐÓNG tab này, mở trang muasamcong ở một tab mới rồi mở lại Cùi Bắp. Dữ liệu của anh không mất.';
    TOP.document.documentElement.appendChild(tip);
    const watch = setInterval(() => { if (TOP.document.getElementById('gscb-safari') || TOP.document.getElementById('gscb-chon-ban')) { clearInterval(watch); tip.remove(); } }, 500);
  }, Number.isFinite(OPTS.stuckMs) && OPTS.stuckMs > 0 ? OPTS.stuckMs : 15_000);
  const started = () => clearTimeout(entryTimer);
  chooseRelease().then((handedOver) => { started(); if (!handedOver) return boot(); return undefined; }, () => { started(); return boot(); });
}
