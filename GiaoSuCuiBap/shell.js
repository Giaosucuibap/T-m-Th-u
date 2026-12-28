import { icon, hydrateIcons } from './lib/icons.js';
hydrateIcons();
import { TOUCH, markDocument } from './lib/device.js';
import { watchTables } from './lib/table-fit.js';
import { enhanceSuggest } from './lib/suggest.js';
import { warmWhenChosen } from './lib/warm-egp.js';
/* Máy cảm ứng và bản Safari: gắn data-touch / data-platform lên <html> để theme.css chỉnh
   nút, thẻ, danh sách cho ngón tay (xem lib/device.js). Máy tính dùng chuột: không gắn gì. */
markDocument();
import { brandBlockHtml, brandLabel, readMirror, loadBrand, watchBrand, ensureThumb } from './lib/company-brand.js';

/* Điều hướng nhóm theo CÔNG VIỆC của người làm thầu, không theo lịch sử tính
   năng. Bốn trang tra cứu e-GP đứng đầu — trước đây ba trong số đó nằm lẫn
   trong mục "Nâng cao" thu gọn. Nhóm có `fold` thu gọn được để thanh trái vừa
   màn hình 1366×768 mà không phải cuộn. */
export const NAV_GROUPS = [
  { id: 'tong-quan', label: 'Tổng quan', items: [
    ['home.html', 'home', 'Hôm nay']] },
  { id: 'tra-cuu', label: 'Tra cứu e-GP', items: [
    ['discover.html', 'bulb', 'Tìm theo từ gợi ý'],
    ['search.html', 'search', 'Tìm gói thầu'],
    ['plans.html', 'plan', 'Kế hoạch lựa chọn NT'],
    ['bidopen.html', 'clock', 'Mở thầu · Chờ kết quả'],
    ['winners.html', 'trophy', 'Nhà thầu trúng thầu']] },
  { id: 'theo-doi', label: 'Theo dõi', items: [
    ['dashboard.html', 'archive', 'Kho gói đã lưu'],
    ['brief.html', 'contract', 'Hồ sơ quyết định'],
    ['hunts.html', 'radar', 'Bộ săn tự động'],
    ['checklist.html', 'checklist', 'Checklist hồ sơ']] },
  { id: 'phan-tich', label: 'Phân tích thị trường', fold: true, items: [
    ['market.html', 'map', 'Phân tích địa bàn'],
    ['analytics.html', 'chart', 'Phân tích thị trường'],
    ['rivals.html', 'compare', 'Đối thủ địa bàn'],
    ['forecast.html', 'calendar', 'Gói lặp lại hằng năm'],
    ['investor.html', 'building', 'Hồ sơ chủ đầu tư'],
    ['profile.html', 'building', 'Hồ sơ nhà thầu 360°'],
    ['contractors.html', 'grid', 'Nhà thầu đã quét']] },
  { id: 'nang-luc', label: 'Năng lực công ty', fold: true, items: [
    ['capability.html', 'check', 'Năng lực công ty'],
    ['contracts.html', 'contract', 'Hợp đồng tương tự'],
    ['outline.html', 'plan', 'Khung BPTC'],
    ['timeline.html', 'clock', 'Nhật ký điều chỉnh']] },
  { id: 'he-thong', label: 'Hệ thống', items: [
    ['options.html', 'settings', 'Cấu hình'],
    ['phone.html', 'phone', 'Link điện thoại'],
    ['diagnostics.html', 'shield', 'Kiểm tra dữ liệu']] }
];
export const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items.map((item) => [...item, g.label]));
/* Chức năng nằm trong một trang khác, không có mục riêng ở thanh trái nhưng gõ tên trong Tìm nhanh (Ctrl K) phải ra (4.30.0). */
const FIND_ITEMS = [...NAV_ITEMS, ['discover.html?xem=nha-thau', 'chart', 'Năng lực nhà thầu theo hạng mục', 'Tra cứu e-GP · Tìm theo từ gợi ý']];
/* DẢI ĐIỀU HƯỚNG HẸP (4.24.0). Cửa sổ rộng 720–1179 px — đúng cỡ iPad cầm dọc — không đủ chỗ cho thanh trái 256 px:
   nhãn xuống hai dòng, phần nội dung chỉ còn chừng 680 px. Ở cỡ đó thanh trái thu thành một dải 88 px gồm các
   trang dùng hằng ngày; nút "Tất cả" mở toàn bộ danh mục dạng ngăn kéo. Nhãn ngắn để vừa một dòng dưới biểu tượng. */
export const RAIL_ITEMS = [
  ['home.html', 'home', 'Hôm nay'],
  ['discover.html', 'bulb', 'Gợi ý'],
  ['search.html', 'search', 'Tìm gói'],
  ['plans.html', 'plan', 'Kế hoạch'],
  ['bidopen.html', 'clock', 'Mở thầu'],
  ['winners.html', 'trophy', 'Trúng thầu'],
  ['dashboard.html', 'archive', 'Kho gói'],
  ['hunts.html', 'radar', 'Bộ săn']
];
/* Trang không nằm trong thanh trái nhưng vẫn dùng khung chung. */
/* MÀU CỦA TỪNG TRANG (4.27.0, người dùng yêu cầu 25/12/2026: "cho thêm màu sắc thật đẹp"). Mỗi trang một gam lấy từ cảnh hồ đập Lâm Đồng:
   xanh hồ, xanh biển, tím phượng tím, đỏ bazan, xanh đồi chè, xanh ngọc, hồng tường vi, vàng dã quỳ, chàm, xám đá. Thuộc tính data-mau ghi sẵn trên <html>
   của từng trang để trang mở ra là đúng màu ngay; bảng này tô biểu tượng trong thanh điều hướng. Giá trị từng gam nằm trong theme.css. */
export const PAGE_COLORS = {
  'home.html': 'ho', 'discover.html': 'vang', 'search.html': 'bien', 'plans.html': 'tim', 'bidopen.html': 'cam', 'winners.html': 'la',
  'dashboard.html': 'ngoc', 'brief.html': 'cham', 'hunts.html': 'hong', 'checklist.html': 'la',
  'market.html': 'ngoc', 'analytics.html': 'bien', 'rivals.html': 'cam', 'forecast.html': 'vang', 'investor.html': 'tim', 'profile.html': 'cham', 'contractors.html': 'la',
  'capability.html': 'ngoc', 'contracts.html': 'cham', 'outline.html': 'ho', 'timeline.html': 'hong',
  'options.html': 'cham', 'phone.html': 'ho', 'diagnostics.html': 'bien', 'onboarding.html': 'ho', 'privacy.html': 'ho'
};
/* Một câu dẫn nằm trên băng màu đầu trang. Trang đã có đoạn giới thiệu riêng (.ws-intro) thì dùng đoạn đó. */
const PAGE_LEADS = {
  'discover.html': 'Nhớ vài chữ là ra gói thầu: sắp mời, đang mời, đã mở, đã có kết quả, kèm dự án, kế hoạch và năng lực các nhà thầu.',
  'search.html': 'Thông báo mời thầu trên e-GP, xếp theo mức hợp với công ty và hạn đóng thầu.',
  'plans.html': 'Gói sắp được mời thầu: xem trước để kịp chuẩn bị hồ sơ và vật tư.',
  'bidopen.html': 'Ai đã nộp hồ sơ, chào giá bao nhiêu, giảm bao nhiêu phần trăm.',
  'winners.html': 'Nhà thầu nào đã trúng gói gì, giá bao nhiêu, ở chủ đầu tư nào.',
  'dashboard.html': 'Mọi gói đã tìm được trên máy này, kèm việc cần làm tiếp.',
  'market.html': 'Ai hay trúng ở đâu, mức tập trung và mặt bằng giá của từng địa bàn.',
  'analytics.html': 'Số liệu tổng hợp từ những gói đã tải về máy.',
  'investor.html': 'Chủ đầu tư này thường giao gói cho ai, theo hình thức nào, giảm giá bao nhiêu.',
  'profile.html': 'Soi một nhà thầu: đã trúng gì, mạnh ở đâu, giảm giá cỡ nào.',
  'contractors.html': 'Các nhà thầu đã gặp trong dữ liệu đã tải về máy.',
  'options.html': 'Tiêu chí chấm điểm, lịch quét, Telegram, logo công ty và sao lưu.',
  'phone.html': 'Mở phần mềm trên điện thoại qua một đường dẫn riêng.',
  'diagnostics.html': 'Kiểm tra phần mềm có đang đọc đúng dữ liệu của e-GP không.',
  'onboarding.html': 'Ba bước để bắt đầu tìm gói.',
  'privacy.html': 'Phần mềm lưu gì, gửi gì và gửi cho ai.'
};
const EXTRA_TITLES = { 'onboarding.html': ['check', 'Bắt đầu sử dụng'], 'privacy.html': ['shield', 'Chính sách bảo mật'] };

const file = location.pathname.split('/').pop();
if (file) document.documentElement.dataset.page = file.replace(/\.html$/, '');
// Màn hình sẽ hỏi e-GP: MỞ RA THÌ KHÔNG MỞ TRANG e-GP NÀO. Người dùng tự tay chọn một tiêu chí rồi mới mở sẵn trang tra cứu
// e-GP ở tab nền (4.25.6 — xem lib/warm-egp.js; bản Safari không bao giờ mở sẵn). Tắt được ở Cấu hình. Hỏng thì bỏ
// qua — lượt tra cứu vẫn tự mở tab như cũ.
export const PREWARM_PAGES = ['discover.html', 'search.html', 'bidopen.html', 'plans.html', 'winners.html', 'market.html', 'investor.html'];
if (PREWARM_PAGES.includes(file)) warmWhenChosen(document.querySelector('main'), () => { Promise.resolve().then(() => chrome.runtime.sendMessage({ type: 'EGP_PREWARM' })).catch(() => {}); });

/* Cửa sổ bật lên 420px có bố cục riêng: không dựng thanh trái, không chèn gì. */
const IS_POPUP = file === 'popup.html';

const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch {} }
};

/* Đầu trang tối của các trang đời cũ → thanh tiêu đề sáng trong khung chung.
   Liên kết trên đầu trang đã có ở thanh trái nên bỏ; phần tử có id (vd.
   #version mà dashboard.js ghi vào) được giữ lại, chỉ ẩn đi. */
const STRIP_EMOJI = /^[\s☀-➿⬀-⯿⌚-⏿️‍]+|^[\s\uD83C-􏰀-\uDFFF️‍]+/u;
function adoptLegacyHeader() {
  const header = document.querySelector('body > header');
  if (!header || document.body.classList.contains('workspace')) return;
  document.body.classList.add('workspace', 'ws-legacy');
  const aside = document.createElement('aside');
  aside.id = 'workspace-nav'; aside.className = 'ws-sidebar';
  document.body.prepend(aside);
  header.querySelectorAll(':scope > a[href]').forEach((a) => a.remove());
  const b = header.querySelector(':scope > b');
  const item = NAV_ITEMS.find((n) => n[0] === file);
  const extra = EXTRA_TITLES[file];
  const glyph = item?.[1] || extra?.[0] || 'grid';
  const keep = b ? [...b.querySelectorAll('[id]')] : [];
  let text = b ? b.textContent.replace(/\s+/g, ' ').trim() : '';
  if (!b || b.querySelector('.brand-icon') || !text) text = item?.[2] || extra?.[1] || text;
  text = text.replace(STRIP_EMOJI, '').replace(/^[^\p{L}\p{N}]+/u, '').trim();
  const title = document.createElement('div');
  title.className = 'ws-pagetitle';
  title.innerHTML = `${icon(glyph, 24)}<span><span class="ws-crumb">${item ? item[3] : 'Giáo Sư Cùi Bắp'}</span></span>`;
  title.querySelector('span > span').after(document.createTextNode(text));
  if (keep.length) { const hidden = document.createElement('span'); hidden.hidden = true; hidden.append(...keep); title.append(hidden); }
  if (b) b.replaceWith(title); else header.prepend(title);
}

/* Trang đời mới có thanh .ws-topbar (đường dẫn + liên kết nguồn) nằm TRONG <main>, kèm một khối giới thiệu lớn.
   Từ 4.24.0 mọi trang dùng chung một thanh tiêu đề dính ở trên: thanh .ws-topbar được đưa ra ngoài <main> thành
   <header>, mang tên trang lấy từ danh mục; những gì không phải đường dẫn (liên kết nguồn, nút quay lại) đi theo. */
function adoptTopbar() {
  const main = document.querySelector('main');
  const bar = main && main.querySelector(':scope > .ws-topbar');
  if (!bar || document.querySelector('body > header')) return;
  const item = NAV_ITEMS.find((n) => n[0] === file);
  const extra = EXTRA_TITLES[file];
  const header = document.createElement('header');
  header.className = 'ws-head';
  const title = document.createElement('h1');
  title.className = 'ws-pagetitle';
  title.innerHTML = `${icon(item?.[1] || extra?.[0] || 'grid', 24)}<span><span class="ws-crumb"></span></span>`;
  title.querySelector('.ws-crumb').textContent = item ? item[3] : 'Giáo Sư Cùi Bắp';
  const fallback = bar.querySelector('.breadcrumb b')?.textContent.trim() || document.title.split('·')[0].trim();
  title.querySelector('span > span').after(document.createTextNode(item?.[2] || extra?.[1] || fallback));
  header.append(title);
  for (const child of [...bar.children]) if (!child.classList.contains('breadcrumb')) header.append(child);
  bar.remove();
  main.before(header);
}

/* BĂNG MÀU ĐẦU TRANG (4.27.0): nằm ngay dưới thanh tiêu đề, cùng dải màu, mép dưới lượn sóng; thẻ đầu tiên của trang nổi một phần lên trên băng.
   Mang câu dẫn của trang; trang chủ thì mang lời chào và cảnh hồ đập (phần tử có data-band). */
function addBand() {
  const main = document.querySelector('main'), head = document.querySelector('body > header');
  if (!main || !head || document.querySelector('.ws-band')) return;
  const band = document.createElement('div'); band.className = 'ws-band keep-colors';
  const own = main.querySelector('[data-band]'), intro = main.querySelector(':scope > .ws-intro p');
  if (own) { band.classList.add('scene'); band.append(own); }
  else {
    // Đoạn giới thiệu sẵn có được đưa cả thẻ <p> lên băng (có trang ghi chữ vào đó sau, theo id).
    const lead = intro || document.createElement('p'); lead.classList.add('ws-lead'); lead.classList.remove('muted');
    if (!intro) lead.textContent = PAGE_LEADS[file] || '';
    if (intro || lead.textContent) band.append(lead);
  }
  main.querySelector(':scope > .ws-intro')?.remove();
  main.before(band);
}

/* THƯƠNG HIỆU CÔNG TY (4.24.0): logo và tên công ty người dùng nạp ở Cấu hình hiện ở đầu thanh điều hướng.
   Vẽ ngay từ bản sao trong localStorage, rồi đối chiếu với chrome.storage (lib/company-brand.js). */
const escAttr = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let brand = null;
try { brand = readMirror(); } catch { brand = null; }
const railBrandHtml = () => (brand?.thumb
  ? `<span class="ws-brand-logo keep-colors"><img src="${escAttr(brand.thumb)}" alt="" decoding="async"></span>`
  : '<img class="ws-brand-mark" src="icons/brand-mark.svg" width="36" height="36" alt="">');
function paintBrand() {
  const link = document.querySelector('.ws-sidebar .ws-brand');
  if (link) { link.classList.toggle('has-logo', Boolean(brand?.thumb)); link.setAttribute('aria-label', brandLabel(brand)); link.innerHTML = brandBlockHtml(brand); }
  const mini = document.querySelector('.ws-rail .rail-brand');
  if (mini) { mini.setAttribute('aria-label', brandLabel(brand)); mini.innerHTML = railBrandHtml(); }
}

function renderSidebar(shell) {
  const link = ([href, glyph, label]) => `<a href="${href}" data-mau="${PAGE_COLORS[href] || 'ho'}" ${file === href ? 'aria-current="page"' : ''}><span class="nav-ico keep-colors">${icon(glyph, 17)}</span><span>${label}</span></a>`;
  const groups = NAV_GROUPS.map((g) => {
    const links = g.items.map(link).join('');
    if (g.id === 'tong-quan') return links;                     // một mục duy nhất, không cần tiêu đề nhóm
    if (!g.fold) return `<div class="nav-caption">${g.label}</div>${links}`;
    const here = g.items.some((n) => n[0] === file);
    const open = here || store.get(`gscb_nav_${g.id}`) === 'open';
    return `<details class="nav-group" data-group="${g.id}" ${open ? 'open' : ''}><summary>${g.label}</summary>${links}</details>`;
  }).join('');
  shell.innerHTML = `<a class="ws-brand${brand?.thumb ? ' has-logo' : ''}" href="home.html" aria-label="${escAttr(brandLabel(brand))}">${brandBlockHtml(brand)}</a>`
    + `<button type="button" class="ws-quick" aria-keyshortcuts="Control+K" title="Tìm trang, mã TBMT/KHLCNT, gói trong kho">${icon('search', 17)}<span>Tìm nhanh…</span><kbd>Ctrl K</kbd></button>`
    + `<div class="ws-nav"><nav aria-label="Chức năng">${groups}</nav></div>`
    + `<div class="ws-side-bottom">${icon('shield', 18)}<div>Dữ liệu trên máy bạn<small>Không lưu mật khẩu e-GP</small></div></div>`
    + `<div class="ws-version">PHIÊN BẢN ${chrome.runtime.getManifest().version}<span>VN / UTC+7</span></div>`;
  // Chỉ nhớ khi NGƯỜI DÙNG bấm mở/đóng. Nhóm tự mở vì chứa trang đang xem thì
  // không ghi — trước đây ghi luôn, nên vào một trang phân tích là nhóm đó mở
  // trên mọi trang khác và đẩy mục Cấu hình khuất khỏi màn hình.
  shell.querySelectorAll('details.nav-group > summary').forEach((sum) => sum.addEventListener('click', () => {
    const d = sum.parentElement;
    queueMicrotask(() => store.set(`gscb_nav_${d.dataset.group}`, d.open ? 'open' : 'closed'));
  }));
  shell.querySelector('.ws-quick').addEventListener('click', () => openQuickFind());
  shell.addEventListener('keydown', (event) => { if (event.key === 'Escape' && document.body.classList.contains('nav-open')) closeMenu(); });
}

/* Dải hẹp (xem RAIL_ITEMS). Trang đang xem không nằm trong dải thì nút "Tất cả" được đánh dấu. */
function renderRail(shell) {
  const rail = document.createElement('div');
  rail.className = 'ws-rail'; rail.id = 'workspace-rail';
  const inRail = RAIL_ITEMS.some((n) => n[0] === file);
  rail.innerHTML = `<a class="rail-brand" href="home.html" aria-label="${escAttr(brandLabel(brand))}">${railBrandHtml()}</a>`
    + `<nav aria-label="Lối tắt">${RAIL_ITEMS.map(([href, glyph, label]) => `<a href="${href}" data-mau="${PAGE_COLORS[href] || 'ho'}" ${file === href ? 'aria-current="page"' : ''}><span class="nav-ico keep-colors">${icon(glyph, 20)}</span><span>${label}</span></a>`).join('')}</nav>`
    + `<button type="button" class="rail-more${inRail ? '' : ' here'}" aria-label="Mở toàn bộ danh mục chức năng" aria-controls="workspace-nav" aria-expanded="false"><span class="nav-ico keep-colors" data-mau="${inRail ? 'da' : PAGE_COLORS[file] || 'da'}">${icon('grid', 20)}</span><span>Tất cả</span></button>`;
  shell.before(rail);
  rail.querySelector('.rail-more').addEventListener('click', (event) => { event.stopPropagation(); setMenu(!document.body.classList.contains('nav-open')); });
}

/* Cửa sổ dưới 1180 px: thanh trái thành ngăn kéo — mở bằng nút "Tất cả" của dải hẹp, hoặc nút ☰ khi cửa sổ dưới 720 px. */
function setMenu(open) {
  document.body.classList.toggle('nav-open', open);
  for (const button of document.querySelectorAll('.ws-menu-btn, .rail-more')) button.setAttribute('aria-expanded', String(open));
  if (open) (document.querySelector('.ws-sidebar nav a[aria-current]') || document.querySelector('.ws-sidebar nav a'))?.focus({ preventScroll: true });
}
function closeMenu() { setMenu(false); }
function addMenuButton(host) {
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'ws-menu-btn'; btn.setAttribute('aria-label', 'Mở danh mục chức năng'); btn.setAttribute('aria-controls', 'workspace-nav'); btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = icon('menu', 20);
  btn.addEventListener('click', (event) => { event.stopPropagation(); setMenu(!document.body.classList.contains('nav-open')); });
  host.prepend(btn);
  document.addEventListener('click', (event) => {
    if (document.body.classList.contains('nav-open') && !event.target.closest('.ws-sidebar')) closeMenu();
  });
}

/* Tìm nhanh (Ctrl K): nạp mô-đun khi cần lần đầu. */
let quickFind = null;
async function openQuickFind() {
  try {
    quickFind ||= await import('./lib/quick-find.js');
    quickFind.openQuickFind({ navItems: FIND_ITEMS, current: file });
  } catch (error) { console.warn('Tìm nhanh chưa mở được', error); }
}

/* Cửa sổ bật lên: logo và tên công ty thay cho dấu mặc định ở đầu cửa sổ (bố cục 420 px giữ nguyên). */
if (IS_POPUP) {
  const paintPopupBrand = (b) => {
    const header = document.querySelector('body > header');
    const img = header?.querySelector('img.logo'), h1 = header?.querySelector('h1'), sub = header?.querySelector('.sub');
    if (!img || !h1 || !sub) return;
    // Giữ lại đường dẫn gốc của dấu mặc định (đã có trong popup.html) thay vì viết lại đường dẫn ở đây.
    if (!img.dataset.mark) img.dataset.mark = img.getAttribute('src') || '';
    img.src = b?.thumb || img.dataset.mark;
    img.classList.toggle('brand-logo', Boolean(b?.thumb));
    h1.textContent = b?.short || 'Giáo Sư Cùi Bắp';
    sub.textContent = b?.short ? 'Giáo Sư Cùi Bắp' : 'Radar đấu thầu & thị trường';
  };
  paintPopupBrand(brand);
  loadBrand().then((fresh) => { brand = fresh; paintPopupBrand(fresh); if (fresh?.logo && fresh.thumb === fresh.logo) void ensureThumb(); });
  watchBrand((fresh) => { brand = fresh; paintPopupBrand(fresh); });
}

if (!IS_POPUP) {
  adoptLegacyHeader();
  adoptTopbar();
  addBand();
  /* 4.23.0 — hai việc dùng chung cho MỌI màn hình (sửa hai lỗi thấy trên iPad thật):
     bảng nào cũng được đo và chia cột lại cho đọc được (lib/table-fit.js); ô tỉnh/thành, xã/phường nào
     cũng dùng danh sách gợi ý riêng của phần mềm thay cho danh sách có sẵn của trình duyệt (lib/suggest.js). */
  try { watchTables(); } catch (error) { console.warn('Chưa dàn được cột cho bảng', error); }
  try { enhanceSuggest(); } catch (error) { console.warn('Chưa gắn được ô gợi ý', error); }
  /* CHỖ THẬT CỦA PHẦN NỘI DUNG (4.23.0). Các trang chia biểu mẫu 4 cột theo bề rộng CỬA SỔ (mốc 900 px),
     không tính thanh trái. iPad 12,9" đặt dọc rơi đúng vào kẽ hở: cửa sổ 931 px nên vẫn bố cục máy tính,
     nhưng phần nội dung chỉ còn khoảng 650 px — ô nhập bị cắt chữ, nút xuống ba dòng. Ghi bề rộng thật
     của <main> lên <html data-room="xs|s|m|l"> để theme.css chia lại lưới theo chỗ đang có. */
  const roomOf = document.querySelector('main');
  if (roomOf && typeof ResizeObserver === 'function') {
    let pending = 0, last = -1;
    const mark = () => { pending = 0; const room = last < 560 ? 'xs' : last < 780 ? 's' : last < 1000 ? 'm' : 'l'; if (document.documentElement.dataset.room !== room) document.documentElement.dataset.room = room; };
    new ResizeObserver((entries) => { last = entries[0].contentRect.width; if (!pending) pending = requestAnimationFrame(mark); }).observe(roomOf);
  }
  const shell = document.getElementById('workspace-nav');
  if (shell) {
    renderSidebar(shell);
    renderRail(shell);
    loadBrand().then((fresh) => {
      // Chỉ vẽ lại khi cái ĐANG HIỆN đổi (ảnh nhỏ, tên). Bản sao trong localStorage không mang ảnh gốc, nên so cả
      // đối tượng thì lần mở trang nào cũng vẽ lại và logo nháy một nhịp.
      const changed = (fresh?.thumb || '') !== (brand?.thumb || '') || (fresh?.name || '') !== (brand?.name || '');
      brand = fresh;                                                       // bản đầy đủ, kèm ảnh gốc cho đầu bản in
      if (changed) paintBrand();
      if (fresh?.logo && fresh.thumb === fresh.logo) void ensureThumb();   // logo nạp từ bản cũ: tạo ảnh nhỏ một lần
    });
    watchBrand((fresh) => { brand = fresh; paintBrand(); });
  }
  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k') { event.preventDefault(); openQuickFind(); }
  });
  const main = document.querySelector('main');
  if (main) {
    if (!main.id) main.id = 'main-content';
    const skip = document.createElement('a'); skip.className = 'skip-link'; skip.href = `#${main.id}`; skip.textContent = 'Đến nội dung chính';
    document.body.prepend(skip);
    skip.addEventListener('click', () => { if (!main.hasAttribute('tabindex')) main.tabIndex = -1; main.focus({ preventScroll: true }); });
  }
  const top = document.querySelector('.ws-topbar') || document.querySelector('body > header');
  if (top && shell) addMenuButton(top);
  /* IN / LƯU PDF (4.22.0): trang có <main data-print="Tên báo cáo"> thì có nút in. lib/print.js lo phần còn lại
     (hộp thoại in của Chrome; trong bản Safari là bản chụp mở ở tab mới). */
  if (top && main && main.hasAttribute('data-print')) {
    const print = document.createElement('button');
    print.type = 'button'; print.className = 'btn light sm print-btn no-print'; print.innerHTML = `${icon('download', 16)}<span>In / Lưu PDF</span>`;
    // Nạp sẵn mô-đun: Safari chỉ cho mở tab mới NGAY trong cú chạm, nên lúc bấm không được chờ tải gì nữa.
    let printModule = null;
    import('./lib/print.js').then((m) => { printModule = m; }).catch((error) => console.warn('Chưa nạp được phần in', error));
    print.addEventListener('click', () => {
      if (!printModule) return;
      printModule.printPage({ title: main.getAttribute('data-print'), brand })
        .then((how) => { if (how === 'blocked') alert('Safari đã chặn tab mới. Hãy cho phép cửa sổ bật lên cho trang muasamcong rồi bấm lại.'); })
        .catch((error) => console.warn('Chưa in được', error));
    });
    top.append(print);
  }
}

/* MÁY CẢM ỨNG: chú thích rê chuột (thuộc tính title) không bao giờ hiện trên màn cảm ứng — mà
   nhiều chú thích mang thông tin thật (cách tính điểm, từng tín hiệu minh bạch). Chạm vào
   phần tử có chú thích thì hiện nội dung ở một ô dưới đáy màn hình; chạm chỗ khác hay cuộn
   thì ẩn. Nút, liên kết, ô nhập giữ nguyên việc của chúng. */
if (TOUCH && !IS_POPUP) {
  let tip = null, owner = null, timer = 0;
  const hideTip = () => { clearTimeout(timer); if (tip) tip.remove(); tip = null; owner = null; };
  document.addEventListener('click', (event) => {
    const el = event.target.closest?.('[title]');
    const previous = owner;
    hideTip();
    if (!el || el === previous || el.closest('a[href],button,input,select,textarea,summary,label')) return;
    const text = (el.getAttribute('title') || '').trim();
    if (!text) return;
    tip = document.createElement('div');
    tip.className = 'touch-tip'; tip.setAttribute('role', 'tooltip'); tip.textContent = text;
    document.body.append(tip);
    owner = el;
    timer = setTimeout(hideTip, 12000);
  });
  window.addEventListener('scroll', hideTip, true);
}

// Display preferences change spacing only. They never alter filters, result
// scope, pagination, or the rows handed to the export gate.
const densityKey = 'gscb_display_density';
let density = store.get(densityKey) === 'comfortable' ? 'comfortable' : 'compact';
const densityButton = document.createElement('button'); densityButton.type = 'button'; densityButton.className = 'density-toggle';
function applyDensity(value) {
  density = value === 'comfortable' ? 'comfortable' : 'compact'; document.documentElement.dataset.density = density;
  const compact = density === 'compact'; densityButton.setAttribute('aria-pressed', String(compact));
  densityButton.setAttribute('aria-label', `Hiển thị gọn: ${compact ? 'đang bật' : 'đang tắt'}. Chuyển sang bố cục ${compact ? 'thoáng' : 'gọn'}.`);
  densityButton.title = `Chuyển sang bố cục ${compact ? 'thoáng' : 'gọn'}; giữ nguyên bộ lọc và dữ liệu`;
  densityButton.innerHTML = `${icon(compact ? 'compact' : 'comfortable', 16)}<span>${compact ? 'Gọn' : 'Thoáng'}</span>`;
}
applyDensity(density);
densityButton.addEventListener('click', () => { applyDensity(density === 'compact' ? 'comfortable' : 'compact'); store.set(densityKey, density); });
window.addEventListener('storage', (event) => { if (event.key === densityKey) applyDensity(event.newValue); });
const densityHost = document.querySelector('.ws-topbar') || document.querySelector('body > header');
if (!IS_POPUP && document.querySelector('main') && densityHost) densityHost.append(densityButton);
document.querySelectorAll('[data-version]').forEach((el) => { el.textContent = chrome.runtime.getManifest().version; });

/* SỨC KHOẺ e-GP (4.19.0) — báo ngay trên các trang tra cứu/theo dõi khi tiện ích đã
   tự dừng vì e-GP đổi cấu trúc, hoặc khi bộ săn đang lỗi. Trước đây người dùng chỉ
   biết khi bấm tìm và gặp lỗi; bộ săn lỗi thì không ai biết. Chỉ đọc trạng thái. */
const HEALTH_PAGES = new Set(['discover.html', 'search.html', 'plans.html', 'bidopen.html', 'winners.html', 'dashboard.html', 'hunts.html', 'checklist.html']);
export function healthBannerHtml(h, escape = (v) => String(v ?? '')) {
  if (!h?.ok) return '';
  if (h.red) return `<b>e-GP vừa đổi cấu trúc dữ liệu.</b> Tiện ích đã tự dừng tra cứu tự động để không lưu dữ liệu sai${h.canaryReason ? ` (${escape(h.canaryReason)})` : ''}. <a href="diagnostics.html">Mở Chẩn đoán</a> để xem chi tiết; tra cứu chạy lại khi kiểm tra cấu trúc xanh trở lại.`;
  if (h.failingHunts?.length) return `<b>Bộ săn đang lỗi:</b> ${h.failingHunts.map((x) => escape(x.name)).join(', ')}. Các lượt tự động có thể đang bỏ sót gói mới. <a href="hunts.html">Xem Bộ săn</a> · <a href="diagnostics.html">Kiểm chứng trên e-GP</a>`;
  return '';
}
if (!IS_POPUP && HEALTH_PAGES.has(file)) {
  chrome.runtime.sendMessage({ type: 'EGP_HEALTH' }).then((h) => {
    const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const html = healthBannerHtml(h, esc);
    const main = document.querySelector('main');
    if (!html || !main || document.getElementById('egp-health')) return;
    const el = document.createElement('div');
    el.id = 'egp-health'; el.className = `notice ${h.red ? 'error' : 'warn'} health-banner`; el.setAttribute('role', 'alert'); el.innerHTML = html;
    const anchor = main.querySelector('.ws-topbar');
    if (anchor) anchor.after(el); else main.prepend(el);
  }).catch(() => {});
}
