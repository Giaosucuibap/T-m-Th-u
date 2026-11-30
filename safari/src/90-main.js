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
    patchFetch(win);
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
function retire() {
  if (hub.retired) return;
  hub.retired = true;                       // từ đây mọi lượt nạp trang / dựng trang còn dở tự huỷ khi chạy tiếp
  hub.store?.freeze();
  hub.alarms?.stop();
  hub.tabs?.shutdown();
  for (const ctx of [...hub.contexts]) dropContext(ctx);
  for (const frame of [...hub.ui.shadow.querySelectorAll('iframe')]) { try { frame.remove(); } catch { /* đã gỡ */ } }
  hub.ui.halt('Cùi Bắp đang chạy ở một tab Safari khác', 'Mỗi lúc chỉ một tab được chạy để dữ liệu không ghi đè nhau. Về tab kia để dùng tiếp; muốn dùng ở tab này thì tải lại trang rồi chạm dấu trang Cùi Bắp.');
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
  guardTopNavigation();
  claimSingleInstance();
  hub.ui.trapBack();
  TOP.__GSCB_SAFARI__ = {
    version: PACK.version, build: PACK.build,
    show: () => hub.ui.show(), hide: () => hub.ui.hide(),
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
    if (!installed) broadcast('installed', { reason: 'install' });
    else if (installed !== PACK.version) broadcast('installed', { reason: 'update', previousVersion: installed });
    await hub.store.setMeta('installedVersion', PACK.version);
    broadcast('startup');
    hub.alarms.start();

    // Lần đầu: nền tự mở trang "Bắt đầu sử dụng". Các lần sau: vào trang chủ "Hôm nay" (4.24.0) — thấy ngay gói sắp
    // đóng thầu từ dữ liệu trên máy, có ô tìm nhanh; ai quen vào thẳng biểu mẫu tìm thì chọn lại ở Tuỳ chọn.
    await sleep(60);
    if (!hub.ui.hasPage()) hub.ui.navigate(hub.ui.startPage());
    hub.timing.ui = Date.now() - started;
    // Giao diện đã lên: ghi nhận bản này mở được trên máy này (xem 80-phat-hanh.js).
    void hub.store.setMeta(REL.ok, { build: PACK.build, at: Date.now() });
    void hostNotify('san-sang', { version: PACK.version, build: PACK.build });
    // Lần đầu trên máy này: các trang của tiện ích viết cho Chrome, nói rõ một lần cho khỏi hiểu lầm.
    if (!installed) hub.ui.toast({ id: 'chao', title: inApp() ? 'Chào anh đến với app Cùi Bắp' : 'Cùi Bắp đang chạy ngay trên Safari', seconds: 20,
      message: inApp() ? 'Dữ liệu lưu trong app trên máy này, không gửi đi đâu. Cỡ chữ và giao diện tối nằm ở nút Tuỳ chọn.'
        : `Dữ liệu lưu trong Safari của máy này, không gửi đi đâu. ${autoOpener() ? 'Mở trang muasamcong là Cùi Bắp tự mở.' : 'Mỗi lần mở lại trang muasamcong, chạm dấu trang Cùi Bắp một lần.'} Cỡ chữ và giao diện tối nằm ở nút Tuỳ chọn.` });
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

    const mode = await chooseMode(background);
    if (hub.retired) return;
    hub.timing.egp = Date.now() - started;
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
  chooseRelease().then((handedOver) => { if (!handedOver) return boot(); return undefined; }, () => boot());
}
