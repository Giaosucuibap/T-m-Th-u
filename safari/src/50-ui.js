/* ============================================================================
 *  GIAO DIỆN: lớp phủ toàn màn hình trên trang muasamcong
 *
 *  Một thanh trên cùng + khung hiện trang tiện ích. Tất cả nằm trong shadow DOM
 *  để CSS của trang e-GP và của lớp vỏ không đụng nhau. Các khung e-GP ảo nằm NGAY
 *  DƯỚI khung giao diện (vẫn được trình duyệt vẽ nên script trong đó chạy bình thường,
 *  chỉ là bị che); "Xem trang e-GP thật" trong Tuỳ chọn cho xem tận mắt trang đang được
 *  điều khiển.
 *
 *  Làm cho ngón tay (4.22.0): mọi chỗ bấm của lớp vỏ cao từ 44 px (chuẩn của Apple); cỡ
 *  hiển thị, giao diện tối, giữ máy thức nằm ở nút Tuỳ chọn; thao tác lùi của Safari (vuốt
 *  từ mép trái, nút ‹) được đổi thành "về màn hình trước của Cùi Bắp".
 * ========================================================================== */
const UI_TAB_ID = 1;
/* Giao diện tối: đảo sáng–tối rồi xoay màu nửa vòng (màu giữ đúng tông: xanh vẫn xanh, đỏ vẫn
   đỏ). Áp lên chính thẻ <iframe> nên phần tử ghim (position:fixed) bên trong không bị lệch.
   Ảnh, bản đồ và các khối vốn đã tối được đảo thêm một lần trong trang (xem 10-assets.js). */
const DARK_FILTER = 'invert(1) hue-rotate(180deg)';
const ZOOM_STEPS = [0.9, 1, 1.1, 1.2, 1.3, 1.45];

/* Cảnh hồ đập (icons/ho-dap.svg) chèn thẳng mã SVG: trang e-GP có thể cấm ảnh blob, còn SVG nằm trong shadow DOM thì luôn vẽ được. */
const SCENE = (() => { const svg = FILES['icons/ho-dap.svg'] && FILES['icons/ho-dap.svg'].s; return svg ? `<div class="canh" aria-hidden="true">${svg.replace(/^[^<]*(?:<\?[^>]*>)?/, '').replace('xMaxYMax', 'xMidYMax')}</div>` : ''; })();
const SHELL_CSS = `
:host{all:initial}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
.root{--paper:#fff;--paper-2:#f1f9fe;--ink:#0b1626;--ink-2:#475569;--rule:#d3e6f3;--soft:#e9f3fa;--accent:#00629b;--accent-soft:#dcf0fc;--on-accent:#fff;--dai:linear-gradient(100deg,#0a3b8c,#0b6cb0 58%,#0b8aa3);--nang:linear-gradient(100deg,#ffc53a,#ff9b1f);--tren-nang:#3a2300;--lift:0 1px 2px rgba(15,23,42,.05),0 18px 44px rgba(15,23,42,.16);
  position:fixed;inset:0;display:flex;flex-direction:column;background:var(--paper-2);color:var(--ink);font:15px/1.5 "GSCB Be Vietnam Pro",-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;
  padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) 0 env(safe-area-inset-left,0px)}
.root.dark{--paper:#151b23;--paper-2:#0d1117;--ink:#e6edf3;--ink-2:#a3b3c2;--rule:#2a3441;--soft:#232c38;--accent:#6cc6f7;--accent-soft:#12304a;--on-accent:#04203a;--lift:0 0 0 1px #2a3441,0 18px 44px rgba(0,0,0,.5);color-scheme:dark}
[hidden]{display:none!important}
button{font:inherit;cursor:pointer}
button:focus-visible,input:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.bar{flex:none;min-height:54px;display:flex;align-items:center;gap:4px;padding:5px 10px;background:var(--paper);color:var(--ink);border-bottom:1px solid var(--rule)}
.brand{display:inline-flex;align-items:center;min-width:0;padding-left:2px;font-weight:700;font-size:15.5px;letter-spacing:-.01em;white-space:nowrap}
.bname{overflow:hidden;text-overflow:ellipsis}
.grow{flex:1;min-width:4px}
.bar button{font-weight:600;font-size:14px;color:var(--ink);background:transparent;border:0;border-radius:12px;padding:0 13px;min-height:44px;min-width:44px;display:inline-flex;align-items:center;justify-content:center;gap:8px;white-space:nowrap}
.bar button svg{width:21px;height:21px;flex:none}
.bar button[data-act="back"]{padding:0;color:var(--accent);background:var(--accent-soft)}
.bar button[data-act="hide"]{color:var(--ink-2)}
.bar button.wide{color:var(--ink-2)}
.bar button:active{background:var(--soft)}
@media (hover:hover){.bar button:hover{background:var(--soft)}}
.bar button[disabled]{opacity:.32;background:transparent}
.bar .ver{flex:none;padding:0 6px;color:var(--ink-2);font-size:13px;font-variant-numeric:tabular-nums}
.bar .ver span{display:inline-flex;align-items:center;gap:7px;height:28px;padding:0 10px;border:1px solid var(--rule);border-radius:999px}
.bar .ver:hover,.bar .ver:active{background:transparent}
.bar .ver.new span{border-color:transparent;background:#ffb52e;background-image:var(--nang);background-origin:border-box;color:var(--tren-nang);height:36px;padding:0 15px;box-shadow:0 6px 14px -6px rgba(214,120,0,.75)}
.bar .ver.new span::before{content:"";width:8px;height:8px;border-radius:50%;background:#c2320d}
.bar .chip{font-size:13.5px;color:var(--ink-2);padding:0 10px;min-width:0;overflow:hidden;max-width:46vw}
.chip i{width:9px;height:9px;border-radius:50%;background:#10b981;flex:none;box-shadow:0 0 0 3px rgba(16,185,129,.16)}
.chip span{overflow:hidden;text-overflow:ellipsis}
.chip.busy i{background:#f59e0b;box-shadow:0 0 0 3px rgba(245,158,11,.18)}.chip.warn i{background:#f97316;box-shadow:0 0 0 3px rgba(249,115,22,.18)}.chip.bad i{background:#ef4444;box-shadow:0 0 0 3px rgba(239,68,68,.18)}
.bell{display:none!important}
.bell.has{display:inline-flex!important}
.bell b{background:#f59e0b;color:#1c1917;border-radius:999px;padding:0 7px;font-size:12px;line-height:19px}
.stage{flex:1;position:relative;min-height:0;background:var(--paper)}
.layer{position:absolute;inset:0}
.egp{z-index:1}.ui{z-index:2;background:var(--paper)}
.stage.peek .egp{z-index:3}
.peekbar{display:none;position:absolute;left:0;right:0;bottom:0;z-index:4;padding:14px 16px calc(14px + env(safe-area-inset-bottom,0px));background:#fef3c7;color:#78350f;font-weight:600;font-size:14px;border-top:1px solid #f59e0b;text-align:center;cursor:pointer}
.stage.peek .peekbar{display:block}
.ui iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff}
.toasts{position:absolute;right:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:6;display:flex;flex-direction:column;gap:10px;width:min(420px,calc(100vw - 32px));pointer-events:none}
.toast{pointer-events:auto;background:var(--paper);color:var(--ink);border:1px solid var(--rule);border-radius:16px;padding:14px 6px 14px 18px;box-shadow:var(--lift);font-size:14px;display:flex;gap:6px;align-items:flex-start;animation:gscb-in .22s ease-out}
.toast .txt{flex:1;min-width:0}
.toast b{display:block;margin-bottom:3px;font-size:15px;line-height:1.35}
.toast .msg{color:var(--ink-2);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:5;overflow:hidden}
.toast .row{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}
.toast .row:empty{display:none}
.toast button,.toast a{font:inherit;font-weight:600;font-size:14px;color:var(--ink);background:var(--soft);border:0;border-radius:11px;padding:0 16px;text-decoration:none;min-height:44px;display:inline-flex;align-items:center}
.toast .row>:first-child{background:#0a4a9a;background-image:var(--dai);color:#fff}
.toast .x{flex:none;background:transparent;color:var(--ink-2);font-size:22px;font-weight:400;line-height:1;padding:0;min-width:44px;min-height:44px;justify-content:center;margin:-10px 0}
@keyframes gscb-in{from{opacity:0;transform:translateY(8px)}}
.short{display:none}
.list{overflow:auto;flex:1;padding:4px 22px;-webkit-overflow-scrolling:touch}
.item{padding:14px 0;border-bottom:1px solid var(--rule)}
.item:last-child{border-bottom:0}
.item b{display:block}
.item small{color:var(--ink-2)}
.item .row{padding:10px 0 0;border:0}
.none{padding:28px 16px;color:var(--ink-2);text-align:center}
.modal{position:absolute;inset:0;z-index:8;background:rgba(11,22,38,.46);display:none;align-items:center;justify-content:center;padding:16px 16px calc(16px + env(safe-area-inset-bottom,0px))}
.modal.open{display:flex}
.sheet{background:var(--paper);color:var(--ink);border-radius:20px;width:min(760px,100%);max-height:100%;display:flex;flex-direction:column;overflow:hidden;box-shadow:var(--lift)}
.sheet.narrow{width:min(540px,100%)}
.sheet h2{margin:0;padding:16px 22px;background:#0a3b8c;background-image:var(--dai);color:#fff;font-size:20px;line-height:1.3;letter-spacing:-.01em}
.sheet pre{margin:0;padding:4px 22px 16px;overflow:auto;font:13px/1.55 ui-monospace,Menlo,monospace;white-space:pre-wrap;word-break:break-word;flex:1;-webkit-overflow-scrolling:touch}
.sheet .row{display:flex;gap:10px;padding:14px 22px 18px;border-top:1px solid var(--rule);flex-wrap:wrap}
.sheet button{font-weight:600;font-size:15px;color:var(--ink);background:var(--soft);border:0;border-radius:12px;padding:0 18px;min-height:46px;white-space:nowrap}
.sheet button:active{filter:brightness(.94)}
.sheet button.main{background:#0a4a9a;background-image:var(--dai);color:#fff;box-shadow:0 8px 16px -9px rgba(10,59,140,.8)}
.sheet button[disabled]{opacity:.5}
.opts{overflow:auto;-webkit-overflow-scrolling:touch;padding:0 22px 8px}
.opts section{padding:16px 0;border-bottom:1px solid var(--rule)}
.opts section:first-child{padding-top:4px}
.opts section:last-child{border-bottom:0}
.opts h3{margin:0 0 10px;font-size:15px;font-weight:700}
.opts p{margin:9px 0 0;font-size:14px;color:var(--ink-2)}
.seg{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.seg button{flex:1 1 0;min-width:72px}
.seg output{flex:0 0 76px;text-align:center;font-weight:700;font-size:17px;font-variant-numeric:tabular-nums}
.seg[role="radiogroup"]{gap:4px;padding:4px;border-radius:14px;background:var(--soft)}
.seg[role="radiogroup"] button{background:transparent;color:var(--ink-2);border-radius:11px}
.seg[role="radiogroup"] button[aria-checked="true"]{background:var(--paper);color:var(--accent);box-shadow:0 1px 3px rgba(15,23,42,.16)}
.root.dark .seg[role="radiogroup"] button[aria-checked="true"]{background:#33404f}
.sw{display:flex;align-items:center;gap:12px;min-height:44px;font-weight:600;cursor:pointer}
.sw input{width:22px;height:22px;flex:none;margin:0;accent-color:var(--accent)}
.relhead{position:relative;flex:none;min-height:148px;padding:22px 22px 30px;overflow:hidden;background:#0b4a9c;color:#fff}
.relhead .tag{position:relative;z-index:1;display:inline-block;margin:0 0 10px;padding:4px 12px;border-radius:999px;background:#ffc53a;color:var(--tren-nang);font-size:13px;font-weight:700}
.sheet .relhead h2{position:relative;z-index:1;max-width:62%;padding:0;background:none;font-size:24px}
.relhead .canh{position:absolute;inset:0;-webkit-mask-image:linear-gradient(90deg,transparent 6%,#000 58%);mask-image:linear-gradient(90deg,transparent 6%,#000 58%)}
.rel{overflow:auto;-webkit-overflow-scrolling:touch;padding:18px 22px 10px}
.rel p{margin:0;color:var(--ink-2)}
.rel ul{margin:16px 0 10px;padding:0;list-style:none}
.rel li{position:relative;padding:7px 0 7px 26px}
.rel li::before{content:"";position:absolute;left:4px;top:14px;width:9px;height:9px;border-radius:50%;background:#f59e0b}
.rel li:nth-child(3n+2)::before{background:#16a34a}.rel li:nth-child(3n)::before{background:#7c3aed}
.canh svg{display:block;width:100%;height:100%}
.splash{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:#0f62b8;background-image:linear-gradient(180deg,#0a3b8c,#1470c2 58%,#58bcd8);color:#fff;text-align:center;padding:24px 24px max(24px,30vh)}
.splash>*{position:relative;z-index:1}
.splash .canh{position:absolute;z-index:0;left:0;right:0;bottom:0;height:clamp(210px,36vh,400px);-webkit-mask-image:linear-gradient(transparent,#000 42%);mask-image:linear-gradient(transparent,#000 42%)}
.splash b{font-size:26px;letter-spacing:-.015em;color:#fff}.splash span{color:#fff;max-width:520px}
.slogo{display:flex;align-items:center;justify-content:center;margin-bottom:8px;padding:14px 20px;border-radius:20px;background:#fff;box-shadow:0 18px 36px -18px rgba(3,24,66,.7)}
.slogo img{display:block;width:auto;height:auto;max-width:min(260px,70vw);max-height:120px}
.sbar{width:min(240px,60vw);height:5px;margin-top:10px;border-radius:99px;background:rgba(255,255,255,.32);overflow:hidden}
.sbar i{display:block;width:40%;height:100%;border-radius:99px;background:#ffd34d;animation:gscb-run 1.1s ease-in-out infinite}
.splash.halted .sbar{display:none}
@keyframes gscb-run{0%{transform:translateX(-110%)}100%{transform:translateX(260%)}}
@media (prefers-reduced-motion:reduce){.sbar i{animation:none;width:100%;opacity:.5}.toast{animation:none}}
.splash .row{display:none;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:8px}
.splash.halted .row{display:flex}
.splash .row button{font-weight:600;font-size:15px;min-height:46px;padding:0 18px;border-radius:12px;border:1px solid var(--rule);background:var(--paper);color:var(--ink)}
.splash.gone{display:none}
@media (max-width:700px){
  .bar{gap:2px;padding:5px 6px}
  .bar .chip{max-width:34vw}
  .wide{display:none!important}
  .long{display:none}.short{display:inline}
  .toasts{left:10px;right:10px;width:auto}
  .rel{padding:16px 18px 8px}.opts{padding:0 18px 8px}.sheet h2{padding:14px 18px}.relhead{padding:18px 18px 26px}.sheet .relhead h2{padding:0;font-size:21px}.sheet .row{padding:12px 18px 16px}
}
@media (max-width:480px){
  .brand,.ver:not(.new){display:none!important}
  .bar .ver.new span{padding:0 12px}
  .bar .chip{max-width:none;flex:0 1 auto}
  .ver.new+.chip span{display:none}
}
`;
/* Lớp vỏ dùng chung phông chữ với các trang của phần mềm (4.27.0). Quy tắc @font-face trong shadow DOM không có hiệu lực, nên đăng
   ký từng kiểu chữ vào trang, đọc thẳng từ theme.css để không phải chép dải ký tự hai nơi. Trang cấm phông nhúng (CSP) thì
   dùng phông của máy. */
function loadShellFont() {
  try {
    const css = FILES['theme.css'] && FILES['theme.css'].s, fonts = TOP.document.fonts;
    if (!css || !fonts || typeof TOP.FontFace !== 'function' || [...fonts].some((face) => /GSCB Be Vietnam Pro/.test(face.family))) return;
    for (const rule of css.match(/@font-face\{[^}]+\}/g) || []) {
      const of = (name) => (new RegExp(`${name}:([^;}]+)`).exec(rule) || [])[1], file = (/url\(['"]?([^'")]+)/.exec(rule) || [])[1];
      if (file && FILES[file]) fonts.add(new TOP.FontFace('GSCB Be Vietnam Pro', `url("${assetUrl(file)}")`, { weight: of('font-weight') || '400', unicodeRange: of('unicode-range') || 'U+0-10FFFF', display: 'swap' }));
    }
  } catch { /* phông của máy */ }
}

/* Những mục của tiện ích cần thứ mà Safari trên iPad/iPhone không có. Nhắc một lần mỗi phiên. */
const SAFARI_NOTES = {
  'phone.html': ['Mục này dành cho máy tính', 'Link điện thoại là cách cho iPhone mượn máy tính Windows. Anh đang chạy Cùi Bắp ngay trên Safari nên không cần bật mục này.'],
  'hunts.html': ['Lịch tự động trên Safari', 'Safari chỉ chạy lịch khi tab muasamcong này đang mở và Cùi Bắp đang bật. Khoá máy hay đóng tab thì lượt lỡ sẽ chạy bù khi anh mở lại. Bật "Giữ máy thức" trong Tuỳ chọn để màn hình không tự tắt.'],
  'options.html': ['Chạy tự động trên Safari', 'Lịch tự tìm, bản tin sáng và việc nhận câu hỏi từ Telegram chỉ chạy khi Cùi Bắp đang mở và màn hình đang sáng. Muốn chạy cả ngày thì bật ở máy tính.']
};

/* LOGO CÔNG TY (4.24.0). Các trang của tiện ích giữ một bản sao nhỏ của logo và tên công ty trong localStorage
   (lib/company-brand.js, khoá gscb_brand_v1). Lớp vỏ đọc bản sao đó để màn chờ và thanh trên cùng mang logo ngay
   từ giây đầu, trước cả khi kho dữ liệu mở xong. Chỉ nhận ảnh điểm dạng data URL. */
const BRAND_MIRROR = 'gscb_brand_v1';
/* TỪ 4.25.0 gói cài có thể mang THƯƠNG HIỆU ĐẶT SẴN (PACK.brand, lấy từ lib/brand-default.js lúc dựng). Thứ tự giống
   lib/company-brand.js: bản sao ghi { off: true } → người dùng đã tắt logo; có bản sao → dùng bản sao (logo máy này tự
   nạp, hoặc chính thương hiệu đặt sẵn mà một trang đã ghi lại); CHƯA có bản sao (lần mở đầu trên máy) → thương hiệu đặt sẵn. */
function readBrandMirror() {
  const tidy = (value) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const shape = (saved) => {
    if (!saved || typeof saved !== 'object') return null;
    const thumb = typeof saved.thumb === 'string' && saved.thumb.length <= 400000 && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(saved.thumb) ? saved.thumb : '';
    const name = tidy(saved.name), short = tidy(saved.short) || name;
    return thumb || name ? { thumb, name, short } : null;
  };
  try {
    const raw = TOP.localStorage.getItem(BRAND_MIRROR);
    if (!raw) return shape(PACK.brand);
    const saved = JSON.parse(raw);
    if (saved && saved.off === true) return null;
    return shape(saved);
  } catch { return shape(PACK.brand); }
}

const ICON_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const ICON_OPTS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.4"/><circle cx="8" cy="17" r="2.4"/></svg>';
const ICON_BELL = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 22a2.4 2.4 0 0 0 2.4-2.4H9.6A2.4 2.4 0 0 0 12 22zm7.2-6V11a7.2 7.2 0 0 0-5.4-7V3.2a1.8 1.8 0 0 0-3.6 0V4a7.2 7.2 0 0 0-5.4 7v5L2.4 18.4v1.2h19.2v-1.2z"/></svg>';

function createUi() {
  const doc = TOP.document;
  const host = doc.createElement('div');
  host.id = 'gscb-safari';
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:block';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<style>${SHELL_CSS}</style>
<div class="root" part="root">
  <div class="bar">
    <button data-act="back" aria-label="Quay lại màn hình trước" disabled>${ICON_BACK}</button>
    <span class="brand"><span class="bname" data-el="brand-name">Giáo Sư Cùi Bắp</span></span>
    <button class="ver" data-act="ver" data-el="ver"><span data-el="ver-text">${PACK.version}</span></button>
    <button class="chip busy" data-act="diag" data-el="chip" aria-label="Tình trạng — chạm để xem chẩn đoán"><i></i><span data-el="chip-text" role="status">Đang khởi động…</span></button>
    <span class="grow"></span>
    <button class="bell" data-act="bell" data-el="bell" aria-label="Thông báo của Cùi Bắp">${ICON_BELL}<b data-el="bell-count">0</b></button>
    <button data-act="menu" aria-label="Tuỳ chọn: cỡ hiển thị, giao diện tối, công cụ">${ICON_OPTS}<span class="long">Tuỳ chọn</span></button>
    <button class="wide" data-act="diag">Chẩn đoán</button>
    <button data-act="hide" aria-label="Ẩn Cùi Bắp, về trang muasamcong">Ẩn</button>
  </div>
  <div class="stage" data-el="stage">
    <div class="layer egp" data-el="egp"></div>
    <div class="layer ui" data-el="ui"></div>
    <div class="splash" data-el="splash">${SCENE}<div class="slogo" data-el="splash-logo" hidden></div><b>Giáo Sư Cùi Bắp</b><span data-el="splash-text">Đang chuẩn bị không gian tìm thầu trên Safari…</span><div class="sbar" aria-hidden="true"><i></i></div><div class="row"><button data-act="diag">Chẩn đoán</button><button data-act="reload">Tải lại trang</button></div></div>
    <div class="peekbar" data-act="peek-off">Đây là trang muasamcong thật mà phần mềm đang điều khiển. Chỉ để xem — đừng bấm khi đang tra cứu. Chạm vào dòng này để quay về Cùi Bắp.</div>
    <div class="toasts" data-el="toasts" aria-live="polite"></div>
    <div class="modal" data-el="modal" role="dialog" aria-modal="true" aria-label="Chẩn đoán"><div class="sheet"><h2>Chẩn đoán — Cùi Bắp trên Safari</h2><pre data-el="diag-text"></pre><div class="row"><button class="main" data-act="diag-copy">Chép chẩn đoán</button><button data-act="diag-refresh">Làm mới</button><button data-act="peek">Xem trang e-GP</button><button data-act="diag-close">Đóng</button></div></div></div>
    <div class="modal" data-el="inbox" role="dialog" aria-modal="true" aria-label="Thông báo"><div class="sheet"><h2>Thông báo</h2><div class="list" data-el="inbox-list"></div><div class="row"><button data-act="inbox-clear">Xoá hết</button><button class="main" data-act="inbox-close">Đóng</button></div></div></div>
    <div class="modal" data-el="relsheet" role="dialog" aria-modal="true" aria-labelledby="gscb-rel-title"><div class="sheet narrow"><div class="relhead">${SCENE}<span class="tag" data-el="rel-from"></span><h2 id="gscb-rel-title" data-el="rel-title"></h2></div><div class="rel"><p>Bản mới chỉ thay khi anh đồng ý. Dữ liệu giữ nguyên, và quay về bản cũ lúc nào cũng được.</p><ul data-el="rel-notes"></ul><label class="sw"><input type="checkbox" data-el="rel-always"><span>${ALWAYS_TEXT}</span></label></div><div class="row"><button class="main" data-act="rel-use">Cập nhật ngay</button><button data-act="rel-later">Để sau</button></div></div></div>
    <div class="modal" data-el="menu" role="dialog" aria-modal="true" aria-label="Tuỳ chọn"><div class="sheet narrow"><h2>Tuỳ chọn</h2><div class="opts">
      <section><h3>Cỡ hiển thị</h3><div class="seg"><button data-act="zoom-out" aria-label="Thu nhỏ chữ và nút">A−</button><output data-el="zoom-val" aria-live="polite">100%</output><button data-act="zoom-in" aria-label="Phóng to chữ và nút">A+</button></div><p>Phóng cả chữ lẫn nút, áp dụng ngay cho mọi màn hình.</p></section>
      <section><h3>Giao diện</h3><div class="seg" role="radiogroup" aria-label="Giao diện sáng hay tối"><button role="radio" data-theme="auto">Theo máy</button><button role="radio" data-theme="light">Sáng</button><button role="radio" data-theme="dark">Tối</button></div></section>
      <section><h3>Trang mở đầu</h3><div class="seg" role="radiogroup" aria-label="Trang hiện ra khi mở Cùi Bắp"><button role="radio" data-start="home">Hôm nay</button><button role="radio" data-start="search">Tìm gói thầu</button></div><p>“Hôm nay” cho thấy ngay gói sắp đóng thầu và có ô tìm nhanh.</p></section>
      <section><h3>Giữ máy thức</h3><label class="sw"><input type="checkbox" data-el="wake"><span>Không tắt màn hình khi Cùi Bắp đang mở</span></label><p data-el="wake-note">Để bộ săn và lượt quét không dừng giữa chừng. Tốn pin hơn.</p></section>
      <section data-el="auto-sec" hidden><h3>Khi mở trang muasamcong</h3><div class="seg" role="radiogroup" aria-label="Khi mở trang muasamcong"><button role="radio" data-auto="luon">Tự mở Cùi Bắp</button><button role="radio" data-auto="nut">Chỉ hiện nút Cùi Bắp</button></div><p data-el="auto-note"></p></section>
      <section><h3>Mở nhanh hơn</h3><p data-el="fast-now" style="margin-top:0"></p><div class="seg" style="margin-top:10px"><button data-act="mark2-copy" data-el="mark2-copy" hidden>Chép mã dấu trang đời 2</button></div><p data-el="mark2-how" hidden>Chép xong: mở cột Dấu trang của Safari › nhấn giữ dấu trang Cùi Bắp › Sửa › xoá hết ô địa chỉ rồi Dán › Xong. Làm một lần; dữ liệu và bản đang dùng giữ nguyên.</p><p data-el="mark-tip">Một chạm: vào Cài đặt của iPad › Ứng dụng › Safari, bật “Hiển thị thanh Mục ưa thích” (máy để tiếng Anh: “Show Favorites Bar”; tên mục có thể khác đôi chút tuỳ bản iPadOS). Dấu trang Cùi Bắp sẽ nằm sẵn ngay dưới thanh địa chỉ: mở trang muasamcong rồi chạm một lần là vào, không phải mở cột Dấu trang.</p></section>
      <section><h3>Công cụ</h3><div class="seg"><button data-act="peek">Xem trang e-GP thật</button><button data-act="diag">Chẩn đoán</button></div></section>
      <section><h3>Phiên bản</h3><p data-el="rel-text" style="margin-top:0">Bản ${PACK.version} · bản dựng ${PACK.build}</p><div class="seg" style="margin-top:10px"><button data-act="rel-previous" data-el="rel-previous" hidden>Quay về bản trước</button><button data-act="rel-newest" data-el="rel-newest" hidden>Dùng bản mới</button></div><label class="sw" style="margin-top:6px"><input type="checkbox" data-el="rel-ask" checked><span>Hỏi trước khi cập nhật</span></label><p data-el="upd-text">Chưa kiểm bản mới lần nào.</p><div class="seg" style="margin-top:10px"><button data-act="upd-check" data-el="upd-check">Kiểm tra bản mới</button></div></section>
    </div><div class="row"><button class="main" data-act="menu-close">Xong</button></div></div></div>
  </div>
</div>`;
  const el = (name) => shadow.querySelector(`[data-el="${name}"]`);
  const root = shadow.querySelector('.root');
  loadShellFont();
  /** Logo và tên công ty trên thanh trên cùng và màn chờ (bản sao trong localStorage). */
  function paintBrand() {
    const brand = readBrandMirror();
    // Logo chỉ đặt ở màn chờ: trong lúc dùng, logo đã nằm ở đầu thanh điều hướng của trang ngay bên dưới thanh này.
    const box = el('splash-logo');
    box.textContent = '';
    box.hidden = !(brand && brand.thumb);
    if (brand && brand.thumb) { const img = doc.createElement('img'); img.alt = ''; img.src = brand.thumb; box.appendChild(img); }
    el('brand-name').textContent = brand && brand.short ? brand.short : 'Giáo Sư Cùi Bắp';
    const title = shadow.querySelector('.splash b');
    if (title && !el('splash').classList.contains('halted')) title.textContent = brand && brand.name ? brand.name : 'Giáo Sư Cùi Bắp';
  }
  paintBrand();
  try { TOP.addEventListener('storage', (event) => { if (event.key === BRAND_MIRROR) paintBrand(); }); } catch { /* không nghe được: logo cập nhật ở lần mở sau */ }
  const stage = el('stage'), uiLayer = el('ui'), egpLayer = el('egp');

  /* ------------------------------------------------------ tuỳ chọn hiển thị và vận hành */
  const prefs = { zoom: TOUCH && TOP.innerWidth >= 700 ? 1.1 : 1, theme: 'auto', wake: false, start: 'home' };
  let release = { state: {}, hand: null };          // tình trạng phát hành (80-phat-hanh.js), làm mới mỗi khi mở Tuỳ chọn / Chẩn đoán
  let update = null, updateBusy = false;            // lần hỏi kho gần nhất (cập nhật ngầm, 4.25.0)
  let waiting = null;                               // bản mới đã về máy mà chưa dùng (4.27.0): { version, build, notes, from }
  /* CÁCH MỞ (4.25.0): bộ nạp ghi lại nó là gì — dấu trang đời 1 không ghi gì (tải tệp mỗi lần chạm); bộ nạp đời 2 ghi
     `nap` và `kieu` ('dau-trang' | 'tu-mo' | 'app'). */
  const opener = () => { const src = TOP.__GSCB_SRC__ || {}; return !src.nap ? 'doi-1' : src.kieu === 'app' ? 'app' : src.kieu === 'tu-mo' ? 'tu-mo' : 'doi-2'; };
  const OPENER_TEXT = {
    'doi-1': 'Anh đang dùng dấu trang đời 1: mỗi lần chạm, dấu trang tải lại cả phần mềm từ GitHub (khoảng 1 MB) rồi mới mở — mạng chậm thì chờ lâu. Dấu trang đời 2 mở ngay từ bản lưu sẵn trong máy, và phần mềm tự hỏi bản mới sau khi đã mở xong.',
    'doi-2': 'Anh đang dùng dấu trang đời 2: mở ngay từ bản lưu sẵn trong máy, không chờ GitHub. Bản mới được tải ở nền và chỉ thay khi anh đồng ý.',
    'tu-mo': 'Bản tự mở đang chạy: mở trang muasamcong là Cùi Bắp có mặt, không cần chạm dấu trang. Mở từ bản lưu sẵn trong máy.',
    app: 'Anh đang dùng app Cùi Bắp. Phần mềm mở từ bản lưu sẵn trong máy; bản mới được tải ở nền và chỉ thay khi anh đồng ý.'
  };
  const AUTO_KEY = 'gscb.tu-mo', REST_KEY = 'gscb.tu-mo.nghi';
  const autoMode = () => { try { return TOP.localStorage.getItem(AUTO_KEY) === 'nut' ? 'nut' : 'luon'; } catch { return 'luon'; } };
  const hasAutoScript = () => { try { return Boolean(TOP.__GSCB_TU_MO__); } catch { return false; } };
  const when = (at) => { try { return new Date(at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }); } catch { return '?'; } };
  /** Một câu về lần hỏi kho gần nhất. */
  function updateText() {
    if (updateBusy) return 'Đang hỏi kho có bản mới không…';
    if (!update || !update.at) return 'Chưa kiểm bản mới lần nào. Phần mềm tự kiểm khi mở, khi anh chạm dấu trang, và nửa giờ một lần.';
    // Bản trên kho không chạy được trên Safari này: đã kiểm xong, chỉ là không dùng được bản đó.
    if (update.bad) return `Kiểm lúc ${when(update.at)}: ${clampText(update.error || 'bản trên kho không chạy được trên máy này', 200)}`;
    if (!update.ok) return `Lần kiểm ${when(update.at)} chưa xong: ${clampText(update.error || 'không rõ lý do', 160)}`;
    const s = release.state || {};
    if (update.build && s.dung && update.build !== s.dung.build) {
      const same = update.version === s.dung.version;                // cùng số bản, khác bản dựng: ghi thêm mã bản dựng cho khỏi lẫn
      return `Kiểm lúc ${when(update.at)}: kho có bản ${update.version}${same ? ` (bản dựng ${update.build})` : ''}, đã tải về máy; máy đang dùng bản ${s.dung.version}${same ? ` (bản dựng ${s.dung.build})` : ''}.`;
    }
    return `Kiểm lúc ${when(update.at)}: máy đang dùng bản mới nhất${update.version ? ` (${update.version})` : ''}.`;
  }
  let darkQuery = null;
  try { darkQuery = TOP.matchMedia('(prefers-color-scheme: dark)'); } catch { /* Safari quá cũ */ }
  const isDark = () => (prefs.theme === 'auto' ? Boolean(darkQuery && darkQuery.matches) : prefs.theme === 'dark');
  /** Đưa cỡ hiển thị và giao diện sáng/tối vào một khung trang tiện ích. */
  function paint(f) {
    const dark = isDark();
    f.style.filter = dark ? DARK_FILTER : '';
    try {
      const page = f.contentDocument && f.contentDocument.documentElement;
      if (!page) return;
      page.style.zoom = prefs.zoom === 1 ? '' : String(prefs.zoom);
      page.toggleAttribute('data-gscb-dark', dark);
      page.setAttribute('data-platform', 'safari');
      if (TOUCH) page.setAttribute('data-touch', '1');
    } catch { /* khung đang chuyển trang */ }
  }
  function repaint() {
    root.classList.toggle('dark', isDark());
    for (const f of uiLayer.querySelectorAll('iframe')) paint(f);
    renderMenu();
  }
  function savePrefs() { try { void hub.store?.setMeta('tuy-chon', { ...prefs }); } catch { /* kho chưa sẵn sàng */ } }
  /** Nạp tuỳ chọn đã lưu (gọi sau khi mở được kho). */
  function applyPrefs(saved) {
    if (saved && typeof saved === 'object') {
      if (ZOOM_STEPS.includes(saved.zoom)) prefs.zoom = saved.zoom;
      if (['auto', 'light', 'dark'].includes(saved.theme)) prefs.theme = saved.theme;
      prefs.wake = Boolean(saved.wake);
      if (['home', 'search'].includes(saved.start)) prefs.start = saved.start;
    }
    if (ZOOM_STEPS.includes(OPTS.zoom)) prefs.zoom = OPTS.zoom;
    if (['auto', 'light', 'dark'].includes(OPTS.theme)) prefs.theme = OPTS.theme;
    if (['home', 'search'].includes(OPTS.start)) prefs.start = OPTS.start;
    // Tình trạng phát hành mà đoạn chọn bản vừa ghi (đọc từ kho vừa mở): để Chẩn đoán có ngay.
    release = { state: hub.store?.getMeta(REL.state) || {}, hand: TOP.__GSCB_HANDOVER__ || null };
    update = hub.store?.getMeta(UPD.meta) || update;             // lần hỏi kho gần nhất của các phiên trước
    repaint();
    void applyWake();
  }
  if (darkQuery) { const onScheme = () => { if (prefs.theme === 'auto') repaint(); }; try { darkQuery.addEventListener('change', onScheme); } catch { try { darkQuery.addListener(onScheme); } catch { /* không nghe được: đổi tay trong Tuỳ chọn */ } } }

  /* Giữ máy thức: màn hình không tự tắt khi Cùi Bắp đang hiện, để lịch săn không dừng. Safari tự
     nhả khoá mỗi khi tab bị che; quay lại thì xin lại. */
  let wakeSentinel = null, wakeError = '', wakeByApp = false;
  const wakeSupported = () => { try { return inApp() || Boolean(TOP.navigator.wakeLock && TOP.navigator.wakeLock.request); } catch { return false; } };
  const wakeHeld = () => wakeByApp || Boolean(wakeSentinel && !wakeSentinel.released);
  async function applyWake() {
    // Trong app: nhờ hệ điều hành giữ màn hình sáng (chắc chắn hơn khoá của trang web, không bị nhả khi đổi tab).
    if (inApp()) { const want = Boolean(prefs.wake && !hub.retired); wakeByApp = (await hostNotify('giu-thuc', { on: want })) === true && want; renderMenu(); return; }
    if (!prefs.wake || hub.retired) { const old = wakeSentinel; wakeSentinel = null; try { await old?.release(); } catch { /* đã nhả */ } renderMenu(); return; }
    if (wakeHeld() || !wakeSupported() || TOP.document.visibilityState !== 'visible') { renderMenu(); return; }
    try { wakeSentinel = await TOP.navigator.wakeLock.request('screen'); wakeError = ''; }
    catch (error) { wakeSentinel = null; wakeError = String(error?.message || error); }
    renderMenu();
  }
  doc.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'visible') void applyWake(); });

  function renderMenu() {
    el('zoom-val').textContent = `${Math.round(prefs.zoom * 100)}%`;
    shadow.querySelector('[data-act="zoom-out"]').disabled = prefs.zoom <= ZOOM_STEPS[0];
    shadow.querySelector('[data-act="zoom-in"]').disabled = prefs.zoom >= ZOOM_STEPS[ZOOM_STEPS.length - 1];
    for (const bt of shadow.querySelectorAll('[data-theme]')) bt.setAttribute('aria-checked', String(bt.dataset.theme === prefs.theme));
    for (const bt of shadow.querySelectorAll('[data-start]')) bt.setAttribute('aria-checked', String(bt.dataset.start === prefs.start));
    const wake = el('wake');
    wake.checked = prefs.wake; wake.disabled = !wakeSupported();
    el('wake-note').textContent = !wakeSupported() ? 'Safari trên máy này chưa hỗ trợ giữ màn hình sáng (cần iPadOS / iOS 16.4 trở lên).'
      : prefs.wake ? (wakeHeld() ? 'Đang giữ màn hình sáng. Tốn pin hơn; tắt khi không săn.' : `Chưa giữ được${wakeError ? ` (${clampText(wakeError, 80)})` : ''} — Safari chỉ cho giữ khi tab này đang hiện.`)
        : 'Để bộ săn và lượt quét không dừng giữa chừng. Tốn pin hơn.';
    const s = release.state || {}, hand = release.hand;
    const using = hand ? `Đang dùng bản ${s.dung?.version || '?'} (bản dựng ${hand.to}); bản ${hand.fromVersion} đã tải về và đang chờ.` : `Đang dùng bản ${PACK.version} · bản dựng ${PACK.build}.`;
    el('rel-text').textContent = `${using}${s.truoc ? ` Bản trước cất trong máy: ${s.truoc.version}.` : ''}`;
    el('rel-previous').hidden = !s.truoc || Boolean(hand);
    if (s.truoc) el('rel-previous').textContent = `Quay về bản ${s.truoc.version}`;
    el('rel-newest').hidden = !hand;
    if (hand) el('rel-newest').textContent = `Dùng bản ${hand.fromVersion}`;
    el('rel-ask').checked = s.tuDong !== true;
    el('upd-text').textContent = updateText();
    el('upd-check').disabled = updateBusy;
    const how = opener();
    el('fast-now').textContent = OPENER_TEXT[how];
    const offer = how === 'doi-1' && typeof PACK.mark2 === 'string' && PACK.mark2.startsWith('javascript:');
    el('mark2-copy').hidden = !offer; el('mark2-how').hidden = !offer;
    el('mark-tip').hidden = how === 'app';                    // mẹo về dấu trang không có nghĩa trong app
    el('auto-sec').hidden = !hasAutoScript();
    for (const bt of shadow.querySelectorAll('[data-auto]')) bt.setAttribute('aria-checked', String(bt.dataset.auto === autoMode()));
    el('auto-note').textContent = how === 'app'
      ? (autoMode() === 'luon'
        ? 'Mở app là Cùi Bắp có mặt. Bấm Ẩn để dùng trang muasamcong như thường (đăng nhập, tải hồ sơ): phần mềm không tự mở lại cho tới khi anh chạm nút Cùi Bắp ở góc dưới bên trái.'
        : 'App mở trang muasamcong như thường, có thêm nút Cùi Bắp ở góc dưới bên trái — chạm nút mới mở phần mềm.')
      : autoMode() === 'luon'
        ? 'Mở trang muasamcong là Cùi Bắp tự mở. Bấm Ẩn thì trong tab đó phần mềm không tự mở lại; nút Cùi Bắp ở góc dưới bên trái để mở khi cần. Mở gói thầu ra tab mới thì tab đang chạy không bị giành quyền.'
        : 'Trang muasamcong mở ra như thường, có thêm nút Cùi Bắp ở góc dưới bên trái — chạm nút mới mở phần mềm.';
  }
  function openMenu() {
    renderMenu();
    el('menu').classList.add('open');
    readRelease().then((value) => { release = value; renderMenu(); }, () => {});
    readUpdate().then((value) => { update = value; renderMenu(); }, () => {});
  }
  /** Nút phiên bản trên thanh trên cùng: số bản đang dùng; còn bản mới thì sáng lên và đổi chữ thành "Cập nhật …". */
  function paintVersion() {
    const bt = el('ver');
    bt.classList.toggle('new', Boolean(waiting));
    el('ver-text').textContent = waiting ? `Cập nhật ${waiting.version}` : updateBusy ? 'Đang kiểm…' : PACK.version;
    bt.setAttribute('aria-label', waiting ? `Có bản mới ${waiting.version}, chạm để xem và cập nhật` : `Đang dùng bản ${PACK.version}, chạm để kiểm tra bản mới`);
  }
  paintVersion();
  /** Hộp hỏi "Có bản mới" ở giữa màn hình. */
  function openRelease() {
    if (!waiting) { checkNow(); return; }
    for (const m of shadow.querySelectorAll('.modal.open')) m.classList.remove('open');
    shadow.querySelector('.toast[data-id="ban-moi"]')?.remove();
    el('rel-from').textContent = `Máy đang dùng ${waiting.from}`;
    el('rel-title').textContent = `Có bản mới ${waiting.version}`;
    const list = el('rel-notes');
    list.textContent = '';
    for (const line of waiting.notes.length ? waiting.notes : ['Bản mới đã tải về máy.']) { const li = doc.createElement('li'); li.textContent = clampText(line, 200); list.appendChild(li); }
    el('rel-always').checked = false;
    el('relsheet').classList.add('open');
  }
  function takeRelease() {
    const next = waiting, always = el('rel-always').checked;
    el('relsheet').classList.remove('open');
    if (!next) return;
    Promise.resolve(always ? setReleaseAsk(false) : null).then(() => switchRelease('newest')).then(() => reloadForRelease(api, `Đang chuyển sang bản ${next.version}`)).catch(fail('Chưa đổi được sang bản mới'));
  }
  /** Nút "Kiểm tra bản mới": hỏi kho ngay, báo kết quả bằng một dòng dễ hiểu. */
  function checkNow() {
    if (updateBusy) return;
    const settle = () => { updateBusy = false; renderMenu(); paintVersion(); };
    updateBusy = true; renderMenu(); paintVersion();
    checkForUpdate({ force: true }).then(async (result) => {
      update = result && result.at ? result : update;
      try { release = await readRelease(); } catch { /* giữ sổ đã đọc trước đó */ }
      settle();
      if (await offerUpdate(api, 'nut')) return;                       // còn bản mới: hộp hỏi đã mở
      const inUse = release.state && release.state.dung, newest = !result || !inUse || !result.build || result.build === inUse.build;
      if (result && result.ok) toast({ id: 'kiem-ban', title: newest ? 'Máy đang dùng bản mới nhất' : 'Đã kiểm kho', message: updateText() });
      else toast({ id: 'kiem-ban', title: 'Chưa kiểm được bản mới', message: clampText((result && result.error) || 'Không rõ lý do.', 240) });
    }).catch((error) => { settle(); toast({ id: 'kiem-ban', title: 'Chưa kiểm được bản mới', message: String(error?.message || error) }); });
  }
  function setPeek(on) {
    stage.classList.toggle('peek', on);
    for (const m of shadow.querySelectorAll('.modal.open')) m.classList.remove('open');
  }

  /* ---------------------------------------------------------------- trang tiện ích */
  const trail = [];                       // các màn hình đã đi qua (để ◀ và thao tác lùi quay về)
  let shown = null;                       // mục trong `trail` mà khung đang hiện được dựng từ đó
  /**
   * Trang tự sửa địa chỉ của nó (4.30.0): bỏ "?q=" khi đã tìm xong, ghi cách xem đang mở. Nút quay lại, tải lại và lần mở sau khi cập nhật phải theo địa chỉ mới, như trình duyệt
   * vẫn làm. Trước đó quay lại trang tìm là chạy lại lượt tìm cũ, xem dở bảng nhà thầu thì về danh sách gói.
   */
  function settleSpot() {
    if (!shown || shown !== current) return;          // đang chuyển sang trang khác: khung trên màn hình còn là trang cũ
    try { const { search, hash } = frame.contentWindow.location; if (search !== current.search || hash !== current.hash) trail[trail.length - 1] = shown = current = { ...current, search, hash }; } catch { /* khung vừa bị thay */ }
  }
  let current = null, frame = null, ctx = null, loads = 0;

  function locationFacade(win) {
    const real = win.location;
    const go = (value) => navigateFrom(String(value));
    return {
      get href() { return real.href; }, set href(value) { go(value); },
      get search() { return real.search; }, set search(value) { const q = String(value); go(`${current.page}${q.startsWith('?') || !q ? q : `?${q}`}`); },
      get hash() { return real.hash; }, set hash(value) { real.hash = value; },
      get pathname() { return real.pathname; }, get origin() { return real.origin; }, get host() { return real.host; },
      get hostname() { return real.hostname; }, get protocol() { return real.protocol; }, get port() { return real.port; },
      assign: go, replace: go, reload() { settleSpot(); void render(current); }, toString() { return real.href; }
    };
  }
  /** Điều hướng do trang tiện ích yêu cầu: trang tiện ích khác → đổi trang; còn lại → tab Safari mới. */
  function navigateFrom(value) {
    const parsed = parseExtensionUrl(value, current?.page);
    if (parsed && FILES[parsed.page]) { navigate(extensionUrl(parsed.page, parsed.search, parsed.hash)); return; }
    let abs = value; try { abs = new URL(value, frame.contentWindow.location.href).href; } catch { /* giữ nguyên */ }
    hub.tabs.openExternal(abs);
  }

  /**
   * In / Lưu PDF. Phần mềm nằm trong một khung của trang muasamcong nên Safari không in riêng khung
   * được: mở BẢN CHỤP của báo cáo (HTML đứng riêng do trang dựng) ở tab mới, người dùng in hoặc lưu
   * PDF bằng nút Chia sẻ của Safari. Phải gọi ngay trong cú chạm, nếu không Safari chặn tab mới.
   * Trả true nếu đã mở được (hoặc đã nhờ Safari mở qua một liên kết).
   */
  function openReport(html) {
    let tab = null;
    try { tab = TOP.open('', '_blank'); } catch { tab = null; }
    if (tab && tab.document) {
      try {
        tab.document.open(); tab.document.write(String(html)); tab.document.close();
        const button = tab.document.getElementById('gscb-print');
        if (button) button.addEventListener('click', () => { try { tab.focus(); tab.print(); } catch { /* còn nút Chia sẻ → In của Safari */ } });
        note('info', 'in', 'Đã mở bản in ở tab mới.');
        return true;
      } catch { try { tab.close(); } catch { /* bỏ qua */ } }
    }
    try {
      const url = TOP.URL.createObjectURL(new TOP.Blob([String(html)], { type: 'text/html;charset=utf-8' }));
      const link = TOP.document.createElement('a');
      link.href = url; link.target = '_blank'; link.rel = 'noopener';
      TOP.document.body.append(link); link.click(); link.remove();
      TOP.setTimeout(() => { try { TOP.URL.revokeObjectURL(url); } catch { /* bỏ qua */ } }, 10 * 60_000);
      note('info', 'in', 'Đã nhờ Safari mở bản in qua liên kết (tab mới bị chặn khi mở trực tiếp).');
      return true;
    } catch (error) { note('error', 'in', `Không mở được bản in: ${error?.message || error}`); return false; }
  }

  let renderSeq = 0;
  const noted = new Set();
  /** Dựng một trang tiện ích vào khung mới; khung cũ giữ nguyên trên màn hình tới khi khung mới sẵn sàng. */
  async function render(entry) {
    if (hub.retired) return false;
    const html = pageHtml(entry.page);
    if (html === null) { toast({ title: 'Không có trang này', message: entry.page }); return false; }
    const seq = ++renderSeq;
    const next = await openableFrame(uiLayer, (f) => { f.title = 'Giáo Sư Cùi Bắp'; f.style.visibility = 'hidden'; });
    if (seq !== renderSeq || hub.retired) { next.remove(); return false; }
    if (ctx) dropContext(ctx);
    const old = frame;
    frame = next;
    loads++;
    const win = frame.contentWindow, d = frame.contentDocument;
    d.open();
    win.history.replaceState(null, '', `${VIRT}${entry.page}${entry.search}${entry.hash}`);
    shown = entry;
    ctx = newContext('page', win, { page: entry.page, url: () => { try { return extensionUrl(entry.page, win.location.search, win.location.hash); } catch { return extensionUrl(entry.page); } } });
    win.chrome = makeChrome(ctx);
    patchFetch(win);
    guardTransactions(win);
    win.__gscbLocation = locationFacade(win);
    win.__GSCB_TOUCH__ = TOUCH;             // các trang của tiện ích đọc hai cờ này (shell.js) để chỉnh cho ngón tay
    win.__GSCB_PLATFORM__ = 'safari';
    win.open = (url) => { if (url) navigateFrom(String(url)); return null; };
    win.__GSCB_PRINT__ = openReport;        // nút "In / Lưu PDF" của các trang (lib/print.js)
    win.close = () => back();
    win.addEventListener('error', (event) => note('error', entry.page, `${event.message || 'Lỗi script'}${event.lineno ? ` (dòng ${event.lineno})` : ''}`));
    win.addEventListener('unhandledrejection', (event) => note('error', entry.page, `Promise bị từ chối: ${event.reason?.message || event.reason}`));
    win.addEventListener('pointerdown', onGesture, true);
    for (const type of ['pointerdown', 'touchmove', 'wheel', 'scroll', 'keydown', 'input']) win.addEventListener(type, touched, { capture: true, passive: true });
    win.addEventListener('click', (event) => {
      if (event.defaultPrevented || (event.button !== undefined && event.button !== 0)) return;
      const anchor = event.target?.closest?.('a[href]');
      const raw = anchor?.getAttribute('href');
      if (!raw || raw.startsWith('#') || /^javascript:/i.test(raw) || anchor.hasAttribute('download')) return;
      let abs; try { abs = new URL(raw, win.location.href).href; } catch { return; }
      // "tg:" (4.29.0): nút mở bot trong ứng dụng Telegram — để hệ điều hành mở ứng dụng, trang ở lại nguyên chỗ.
      if (/^(?:blob|data|mailto|tel|tg):/i.test(abs)) return;
      // Liên kết ra ngoài có target="_blank" (gói thầu trên e-GP, văn bản…): để Safari tự mở tab mới —
      // cú chạm thật của người dùng không bao giờ bị chặn cửa sổ bật lên.
      if (!parseExtensionUrl(abs, current?.page) && /^https?:/i.test(abs) && /^_blank$/i.test(anchor.getAttribute('target') || '')) return;
      event.preventDefault();
      navigateFrom(abs);
    });
    // Biểu mẫu mà mã trang quên chặn (hoặc lỗi trước khi kịp chặn): không để khung tự gửi sang máy chủ e-GP.
    win.addEventListener('submit', (event) => {
      const form = event.target;
      const method = String(form?.getAttribute?.('method') || 'get').toLowerCase();
      if (event.defaultPrevented || !form || method === 'dialog') return;
      event.preventDefault();
      note('info', entry.page, 'Biểu mẫu tự gửi (trang không tự xử lý) — đã giữ trong Cùi Bắp.');
      if (method !== 'get') return;
      // Như trình duyệt làm với biểu mẫu GET: mở lại trang kèm các ô đã nhập trên thanh địa chỉ.
      let query = '';
      try { query = new win.URLSearchParams(new win.FormData(form)).toString(); } catch { /* biểu mẫu có tệp */ }
      navigateFrom(`${(form.getAttribute('action') || entry.page).split('?')[0]}${query ? `?${query}` : ''}`);
    });
    if (navigationLive(win)) {
      try {
        win.navigation.addEventListener('navigate', (event) => {
          if (event.hashChange || event.destination?.sameDocument || event.downloadRequest != null || !event.cancelable) return;
          const dest = String(event.destination?.url || '');
          if (!dest || /^(?:blob|data|javascript|about|mailto|tel|tg):/i.test(dest)) return;
          event.preventDefault();
          if (event.formData) return;
          setTimeout(() => navigateFrom(dest), 0);
        });
      } catch { /* không có cũng không sao: đã có location mô phỏng và bộ bắt cú bấm */ }
    }
    watchAssets(d, entry.page);
    watchWording(d);                        // chữ viết cho Chrome → nói đúng về Safari (10-assets.js)
    d.write(html);
    d.close();
    paint(frame);                           // cỡ hiển thị + sáng/tối, TRƯỚC khi khung hiện ra
    frame.style.visibility = '';
    if (old) old.remove();
    el('splash').classList.add('gone');
    shadow.querySelector('[data-act="back"]').disabled = trail.length < 2;
    const hint = SAFARI_NOTES[entry.page];
    if (hint && !noted.has(entry.page)) { noted.add(entry.page); note('info', entry.page, `Lời nhắc trên Safari: ${hint[0]}`); toast({ id: 'luu-y', title: hint[0], message: hint[1] }); }
    return true;
  }

  /** Người dùng vừa chạm, gõ, cuộn hay đổi trang (4.25.6). Trang e-GP chạy chung luồng với giao diện, nên việc phụ của phần nền
   *  (đọc giá từng gói, lượt chạy theo giờ hẹn) hỏi mốc này trước khi mở thêm một trang e-GP — xem lib/pace.js. */
  function touched() { hub.touchedAt = Date.now(); }

  function navigate(target) {
    const parsed = parseExtensionUrl(target, current?.page);
    if (!parsed) return false;
    touched();
    if (parsed.page === 'mobile/iphone.html') { toast({ title: 'Anh đang dùng chính bản Safari', message: 'Cùi Bắp đang chạy ngay trên Safari — không cần bản hướng dẫn iPhone cũ nữa.' }); return false; }
    if (!FILES[parsed.page] || extOf(parsed.page) !== '.html') { toast({ title: 'Trang này không có trên Safari', message: parsed.page }); return false; }
    settleSpot();
    // Cùng trang, chỉ khác dấu #: cuộn tại chỗ như trình duyệt thường làm.
    if (current && frame && current.page === parsed.page && current.search === parsed.search && parsed.hash && parsed.hash !== current.hash) {
      try { frame.contentWindow.location.hash = parsed.hash; trail[trail.length - 1] = shown = current = { ...current, hash: parsed.hash }; return true; } catch { /* dựng lại */ }
    }
    trail.push(parsed);
    if (trail.length > 40) trail.shift();
    current = parsed;
    void render(parsed);
    return true;
  }
  function back() {
    if (trail.length < 2) return false;
    trail.pop();
    current = trail[trail.length - 1];
    void render(current);
    return true;
  }

  /* ------------------------------------------------------- thao tác lùi của Safari */
  /* Vuốt từ mép trái (hay nút ‹) = lùi một mục trong lịch sử của tab. Lớp vỏ luôn giữ một mục
     "bẫy" của chính trang này ở trên cùng: lùi thì trình duyệt chỉ bỏ mục bẫy (trang không đi
     đâu), bắn `popstate`, và ta đổi nó thành "về màn hình trước của Cùi Bắp". Có trình duyệt
     bỏ qua những mục do script tự thêm khi người dùng chưa chạm gì, nên mỗi lần người dùng chạm
     vào phần mềm ta thêm lại mục bẫy trong chính cú chạm đó. */
  let trapArmed = false, trapped = 0, trapOn = false;
  function pushTrap(byGesture) {
    if (OPTS.noBackTrap) return;
    try { TOP.history.pushState({ gscb: 1 }, ''); trapArmed = Boolean(byGesture); } catch { /* trang cấm ghi lịch sử */ }
  }
  function onGesture() { if (trapOn && !trapArmed && !hub.retired && visible()) pushTrap(true); }
  function backGesture() {
    const open = shadow.querySelector('.modal.open');
    if (open) { open.classList.remove('open'); return; }
    if (stage.classList.contains('peek')) { setPeek(false); return; }
    if (back()) return;
    toast({ id: 'dau', title: 'Đang ở màn hình đầu của Cùi Bắp', message: 'Muốn về trang muasamcong thì bấm Ẩn.' });
  }
  function trapBack() {
    if (trapOn || OPTS.noBackTrap) return;
    trapOn = true;
    pushTrap(false);
    TOP.addEventListener('popstate', () => {
      if (hub.retired || !visible()) return;
      trapped++;
      pushTrap(false);
      backGesture();
    });
    shadow.addEventListener('pointerdown', onGesture, true);
    shadow.addEventListener('pointerdown', touched, true);
  }

  /* -------------------------------------------------------------------- thông báo */
  function toast({ id, title, message, buttons = [], link, download, sticky, seconds = 9, onClick, onButton, onClose }) {
    const box = doc.createElement('div');
    box.className = 'toast';
    if (sticky) box.dataset.sticky = '1';
    if (id) { box.dataset.id = id; shadow.querySelector(`.toast[data-id="${CSS.escape(id)}"]`)?.remove(); }
    const txt = doc.createElement('div'); txt.className = 'txt';
    const b = doc.createElement('b'); b.textContent = clampText(title, 120); txt.appendChild(b);
    if (message) { const p = doc.createElement('div'); p.className = 'msg'; p.textContent = clampText(message, 400); txt.appendChild(p); }
    const row = doc.createElement('div'); row.className = 'row';
    const close = (byUser) => { box.remove(); if (onClose) onClose(byUser); };
    buttons.forEach((label, index) => { const bt = doc.createElement('button'); bt.textContent = clampText(label, 40); bt.addEventListener('click', (e) => { e.stopPropagation(); if (onButton) onButton(index); close(true); }); row.appendChild(bt); });
    if (link) {
      const a = doc.createElement('a'); a.href = link; a.rel = 'noopener';
      if (download) { a.download = download; a.textContent = 'Tải về'; } else { a.target = '_blank'; a.textContent = 'Mở'; }
      a.addEventListener('click', (e) => { e.stopPropagation(); setTimeout(() => close(true), 0); });
      row.appendChild(a);
    }
    txt.appendChild(row);
    box.appendChild(txt);
    const x = doc.createElement('button'); x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', 'Đóng thông báo'); x.addEventListener('click', (e) => { e.stopPropagation(); close(true); }); box.appendChild(x);
    if (onClick) box.addEventListener('click', () => { onClick(); close(true); });
    const holder = el('toasts');
    holder.appendChild(box);
    // Màn hình nhỏ chỉ để 2 thông báo cùng lúc (không che nội dung); bỏ cái cũ không ghim trước.
    const limit = TOP.innerWidth <= 700 ? 2 : 3;
    while (holder.children.length > limit) (holder.querySelector('.toast:not([data-sticky])') || holder.firstChild).remove();
    if (!sticky) setTimeout(() => { if (box.isConnected) close(false); }, Math.max(3, Number(seconds) || 9) * 1000);
  }

  /* ------------------------------------------------------- thông báo của tiện ích */
  /* Trên Chrome đây là thông báo của hệ điều hành. Ở đây: một cái chuông trên thanh, bấm vào
     là danh sách; thông báo mới nhất hiện thoáng qua ở góc dưới. */
  let inboxItems = new Map(), inboxHandlers = null;
  function renderInbox() {
    const count = inboxItems.size;
    el('bell').classList.toggle('has', count > 0);
    el('bell-count').textContent = String(count);
    const list = el('inbox-list');
    list.textContent = '';
    if (!count) { const none = doc.createElement('div'); none.className = 'none'; none.textContent = 'Chưa có thông báo nào.'; list.appendChild(none); return; }
    for (const [id, item] of [...inboxItems].reverse()) {
      const box = doc.createElement('div'); box.className = 'item';
      const b = doc.createElement('b'); b.textContent = clampText(item.title, 160); box.appendChild(b);
      if (item.message) { const p = doc.createElement('div'); p.textContent = clampText(item.message, 600); box.appendChild(p); }
      const when = doc.createElement('small'); when.textContent = new Date(item.at).toLocaleString('vi-VN'); box.appendChild(when);
      const row = doc.createElement('div'); row.className = 'row';
      const add = (label, main, run) => { const bt = doc.createElement('button'); if (main) bt.className = 'main'; bt.textContent = clampText(label, 40); bt.addEventListener('click', run); row.appendChild(bt); };
      add('Mở', true, () => { el('inbox').classList.remove('open'); inboxHandlers.click(id); });
      item.buttons.forEach((label, index) => add(label, false, () => { el('inbox').classList.remove('open'); inboxHandlers.button(id, index); }));
      add('Bỏ', false, () => inboxHandlers.close(id));
      box.appendChild(row);
      list.appendChild(box);
    }
  }
  function setInbox(items, handlers, fresh) {
    inboxItems = items; inboxHandlers = handlers;
    renderInbox();
    if (fresh && items.has(fresh)) {
      const item = items.get(fresh), more = items.size - 1;
      toast({ id: 'thong-bao', title: item.title, message: `${item.message}${more > 0 ? ` (+${more} thông báo khác — chạm chuông để xem)` : ''}`, onClick: () => handlers.click(fresh) });
    }
  }

  /* ------------------------------------------------------------------- chẩn đoán */
  function diagnosticsText() {
    const t = hub.tabs?.state || {};
    const source = TOP.__GSCB_SRC__ || {};
    const s = release.state || {}, hand = TOP.__GSCB_HANDOVER__;
    const lines = [
      `Giáo Sư Cùi Bắp ${PACK.version} · bản dựng ${PACK.build} · ${TOP.__GSCB_APP__ ? 'App iOS' : 'Safari'}`,
      `Lúc: ${new Date().toLocaleString('vi-VN')}`,
      `Trang: ${TOP.location.origin}${TOP.location.pathname}`,
      `Trình duyệt: ${TOP.navigator.userAgent}`,
      `Màn hình: ${TOP.innerWidth}×${TOP.innerHeight} · ${TOUCH ? `cảm ứng (${TOP.navigator.maxTouchPoints || 0} điểm chạm)` : 'chuột'} · cỡ hiển thị ${Math.round(prefs.zoom * 100)}% · giao diện ${isDark() ? 'tối' : 'sáng'}${prefs.theme === 'auto' ? ' (theo máy)' : ''}`,
      `Chế độ: ${t.mode === 'top' ? 'HẠN CHẾ (dùng trang cấp cao nhất)' : 'đầy đủ (khung ẩn)'}`,
      `Nạp từ: ${source.ref || '(không rõ)'}${source.cached ? (source.nap ? ' — bản lưu sẵn trong máy' : ' — BẢN LƯU SẴN TRÊN MÁY (không tải được bản mới)') : ''}${source.hong ? ' — BẢN MỚI NHẤT TRONG MÁY KHÔNG KHỞI ĐỘNG ĐƯỢC' : ''}`,
      `Cách mở: ${{ 'doi-1': 'dấu trang đời 1 (tải tệp mỗi lần chạm)', 'doi-2': `dấu trang đời 2 (bộ nạp ${source.nap})`, 'tu-mo': `bản tự mở (bộ nạp ${source.nap})`, app: `app (bộ nạp ${source.nap})` }[opener()]}${typeof source.ms === 'number' ? ` · bộ nạp mất ${source.ms} ms` : ''}${hasAutoScript() ? ` · khi mở trang: ${autoMode() === 'luon' ? 'tự mở' : 'chỉ hiện nút'}` : ''}`,
      `Kiểm bản mới: ${updateText()}`,
      `Phát hành: ${hand ? `được bản ${hand.fromVersion} trao quyền (${hand.why === 'ghim' ? 'người dùng quay về bản này' : hand.why === 'cuu' ? 'bản mới mở chưa xong' : 'để sau'})` : 'chính bản này'} · bản trước ${s.truoc ? `${s.truoc.version} (${s.truoc.build})` : '(chưa có)'} · ${s.tuDong === true ? 'tự cập nhật' : 'hỏi trước khi cập nhật'}`,
      `Navigation API: ${t.navigationApi ? `có · trong khung e-GP: ${t.navigationLive === null ? 'chưa dùng' : t.navigationLive ? 'hoạt động' : 'KHÔNG hoạt động'}` : 'không (Safari đời cũ)'}`,
      `e-GP trả về: ${t.lastHeaders ? `HTTP ${t.lastHeaders.status} · X-Frame-Options: ${t.lastHeaders.xfo || '(không)'} · CSP: ${t.lastHeaders.csp || '(không)'}` : '(chưa tải trang nào)'}`,
      `Chuyển trang trong khung e-GP: bắt được ${t.intercepted || 0} · phải đoán ${t.guessedNavigations || 0} · bị chặn nhúng ${t.blockedNavigations || 0} · e-GP cấm eval: ${t.evalBlocked ? 'CÓ (đã chạy bằng script nội tuyến)' : 'không'}`,
      `Trang chính tự chuyển trang bị chặn: ${hub.guard?.blocked || 0} · tệp e-GP đã lưu: ${t.downloads || 0} · thao tác lùi của Safari đã đổi thành quay lại trong Cùi Bắp: ${trapped} (lịch sử tab: ${(() => { try { return TOP.history.length; } catch { return '?'; } })()} mục)`,
      `Khởi động: lõi ${hub.timing.background ?? '?'} ms · giao diện ${hub.timing.ui ?? '?'} ms · nối e-GP ${hub.timing.egpLater && !hub.timing.egp ? 'chờ tới khi anh tra cứu' : `${hub.timing.egp ?? '?'} ms`}`,
      `Kho dữ liệu: ${hub.store.isPersistent() ? 'lưu trên máy (IndexedDB)' : 'CHỈ TRONG BỘ NHỚ'} · ${hub.store.keyCount()} khoá · ${(hub.store.totalBytes() / 1024).toFixed(0)} KB · Safari hứa giữ lâu dài: ${hub.timing.persisted === true ? 'có' : hub.timing.persisted === false ? 'không' : 'không rõ'}`,
      `Giữ máy thức: ${prefs.wake ? (wakeHeld() ? 'đang giữ' : `bật nhưng chưa giữ được${wakeError ? ` (${clampText(wakeError, 60)})` : ''}`) : 'tắt'}${wakeSupported() ? '' : ' · Safari này không hỗ trợ'}`,
      `Trang tiện ích đang mở: ${current ? current.page + current.search : '(chưa)'} · đã mở ${loads} lượt`,
      'Tab e-GP ảo:'
    ];
    for (const tab of hub.tabs?.list() || []) lines.push(`  #${tab.id} ${tab.kind}${tab.hosted ? '/chủ động' : ''} ${tab.status}${tab.content ? ' +content' : ''} ${clampText(tab.url, 110)}${tab.error ? ` — ${tab.error}` : ''}`);
    lines.push(`Báo thức: ${hub.alarms?.all().length || 0}`);
    const errors = errorsOf();
    lines.push(`Lỗi ghi nhận: ${errors.length}`);
    for (const entry of journal.slice(-40)) lines.push(`  ${new Date(entry.t).toLocaleTimeString('vi-VN')} [${entry.level}] ${entry.where}: ${entry.text}`);
    return lines.join('\n');
  }
  function openDiagnostics() {
    for (const m of shadow.querySelectorAll('.modal.open')) m.classList.remove('open');
    el('diag-text').textContent = diagnosticsText();
    el('modal').classList.add('open');
    readRelease().then((value) => { release = value; if (el('modal').classList.contains('open')) el('diag-text').textContent = diagnosticsText(); }, () => {});
    readUpdate().then((value) => { update = value; if (el('modal').classList.contains('open')) el('diag-text').textContent = diagnosticsText(); }, () => {});
  }

  function setStatus(kind, text) {
    const chip = el('chip');
    chip.className = `chip${kind ? ` ${kind}` : ''}`;
    el('chip-text').textContent = text;
  }
  let halted = false;
  function refreshStatus() {
    if (halted) return;
    const tabs = hub.tabs?.list() || [];
    const errors = errorsOf().length;
    if (hub.tabs?.state.mode === 'top') setStatus('warn', 'Chế độ hạn chế — bấm Chẩn đoán');
    else if (tabs.some((tab) => tab.status === 'loading')) setStatus('busy', 'Đang mở trang e-GP…');
    else if (errors) setStatus('warn', `Sẵn sàng · ${errors} ghi chú lỗi`);
    else setStatus('', tabs.some((tab) => tab.content) ? 'Đã nối e-GP' : 'Sẵn sàng');
  }

  const fail = (what) => (error) => toast({ title: what, message: String(error?.message || error) });
  shadow.addEventListener('click', (event) => {
    const theme = event.target?.closest?.('[data-theme]')?.dataset.theme;
    if (theme) { prefs.theme = theme; savePrefs(); repaint(); return; }
    const start = event.target?.closest?.('[data-start]')?.dataset.start;
    if (start) { prefs.start = start === 'search' ? 'search' : 'home'; savePrefs(); renderMenu(); return; }
    const auto = event.target?.closest?.('[data-auto]')?.dataset.auto;
    if (auto) { try { if (auto === 'nut') TOP.localStorage.setItem(AUTO_KEY, 'nut'); else TOP.localStorage.removeItem(AUTO_KEY); } catch { toast({ title: 'Chưa lưu được lựa chọn', message: 'Safari đang chặn lưu trữ của trang này.' }); } renderMenu(); return; }
    const act = event.target?.closest?.('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'back') back();
    else if (act === 'menu') openMenu();
    else if (act === 'menu-close') el('menu').classList.remove('open');
    else if (act === 'zoom-in' || act === 'zoom-out') {
      const at = Math.max(0, ZOOM_STEPS.indexOf(prefs.zoom)), next = ZOOM_STEPS[Math.min(ZOOM_STEPS.length - 1, Math.max(0, at + (act === 'zoom-in' ? 1 : -1)))];
      if (next !== prefs.zoom) { prefs.zoom = next; savePrefs(); repaint(); }
    } else if (act === 'peek') setPeek(true);
    else if (act === 'peek-off') setPeek(false);
    else if (act === 'diag' || act === 'diag-refresh') openDiagnostics();
    else if (act === 'diag-close') el('modal').classList.remove('open');
    else if (act === 'reload') reloadTop();
    else if (act === 'bell') { renderInbox(); el('inbox').classList.add('open'); }
    else if (act === 'inbox-close') el('inbox').classList.remove('open');
    else if (act === 'inbox-clear') { for (const id of [...inboxItems.keys()]) inboxHandlers.close(id); }
    else if (act === 'rel-previous') { el('menu').classList.remove('open'); switchRelease('previous').then((state) => reloadForRelease(api, `Đã chọn quay về bản ${state.dung.version}`), fail('Chưa quay về được bản trước')); }
    else if (act === 'rel-newest') { el('menu').classList.remove('open'); switchRelease('newest').then((state) => reloadForRelease(api, `Đã chọn bản ${state.dung.version}`), fail('Chưa đổi được sang bản mới')); }
    else if (act === 'upd-check') checkNow();
    else if (act === 'ver') openRelease();
    else if (act === 'rel-use') takeRelease();
    else if (act === 'rel-later') { const next = waiting; el('relsheet').classList.remove('open'); if (next) void deferRelease(next.build).then(() => offerUpdate(api, 'im')); }
    else if (act === 'mark2-copy') {
      Promise.resolve().then(() => TOP.navigator.clipboard.writeText(PACK.mark2)).then(() => toast({ id: 'chep-dau-trang', title: 'Đã chép mã dấu trang đời 2', seconds: 20, message: 'Mở cột Dấu trang › nhấn giữ dấu trang Cùi Bắp › Sửa › xoá hết ô địa chỉ rồi Dán › Xong.' }),
        () => toast({ id: 'chep-dau-trang', title: 'Chưa chép được', message: 'Safari không cho chép lúc này. Mã dấu trang đời 2 cũng có trong trang hướng dẫn cài đặt.' }));
    } else if (act === 'diag-copy') {
      const text = diagnosticsText();
      Promise.resolve().then(() => TOP.navigator.clipboard.writeText(text)).then(() => toast({ title: 'Đã chép chẩn đoán', message: 'Dán vào tin nhắn gửi người bảo trì.' }),
        () => toast({ title: 'Chưa chép được', message: 'Hãy chụp màn hình bảng chẩn đoán.' }));
    } else if (act === 'hide') hide();
  });
  shadow.addEventListener('change', (event) => {
    const name = event.target?.dataset?.el;
    if (name === 'wake') { prefs.wake = event.target.checked; savePrefs(); void applyWake(); }
    else if (name === 'rel-ask') { const ask = event.target.checked; setReleaseAsk(ask).then(() => readRelease()).then((value) => { release = value; renderMenu(); }, fail('Chưa lưu được lựa chọn')); }
  });

  /* Khi Cùi Bắp hiện: trang nền không cuộn, và khung nhìn của Safari đặt theo bề rộng máy
     (trang e-GP có thể khai báo khác; iPhone còn tự phóng to khi chạm vào ô nhập chữ nhỏ —
     maximum-scale=1 chặn việc đó, hai ngón tay vẫn phóng to được). Khi ẩn: trả lại như cũ. */
  const VIEWPORT = 'width=device-width, initial-scale=1, maximum-scale=1';
  let savedOverflow = null, savedViewport = null;
  const visible = () => host.isConnected && host.style.display !== 'none';
  function show() {
    const wasHidden = !visible();
    if (!host.isConnected) doc.documentElement.appendChild(host);
    host.style.display = 'block';
    if (savedOverflow === null) { savedOverflow = doc.documentElement.style.overflow; doc.documentElement.style.overflow = 'hidden'; }
    if (savedViewport === null) {
      let meta = doc.querySelector('meta[name="viewport"]');
      savedViewport = { had: Boolean(meta), content: meta ? meta.getAttribute('content') || '' : '' };
      if (!meta) { meta = doc.createElement('meta'); meta.setAttribute('name', 'viewport'); (doc.head || doc.documentElement).appendChild(meta); }
      meta.setAttribute('content', VIEWPORT);
    }
    if (wasHidden && trapOn) pushTrap(false);                 // lúc ẩn, mục bẫy có thể đã bị lùi mất
    try { TOP.sessionStorage.removeItem(REST_KEY); } catch { /* sessionStorage bị khoá */ }
    void applyWake();
  }
  function restorePage() {
    if (savedOverflow !== null) { doc.documentElement.style.overflow = savedOverflow; savedOverflow = null; }
    if (savedViewport !== null) {
      const meta = doc.querySelector('meta[name="viewport"]');
      if (meta) { if (savedViewport.had) meta.setAttribute('content', savedViewport.content); else meta.remove(); }
      savedViewport = null;
    }
  }
  function hide() {
    host.style.display = 'none';
    // Người dùng muốn dùng trang muasamcong: bản tự mở không mở lại Cùi Bắp trong tab này cho tới khi họ chạm nút.
    try { TOP.sessionStorage.setItem(REST_KEY, '1'); } catch { /* sessionStorage bị khoá */ }
    restorePage();
    toastOutside();
  }
  /** Gỡ hẳn giao diện khỏi trang muasamcong (đổi bản tại chỗ — swapInPlace ở 80-phat-hanh.js). */
  function dispose() { clearInterval(statusTimer); restorePage(); host.remove(); }
  /** Phần mềm tự tải lại trang muasamcong (đổi bản, nút "Tải lại trang"). Chốt chuyển trang của chính phần mềm (90-main.js)
   *  chặn mọi lệnh chuyển trang không do người dùng bấm khi Cùi Bắp đang hiện — nên mở hạn cho mình, và ẩn giao diện trước. */
  function reloadTop() {
    hub.guard.letUntil = Date.now() + 8000;
    try { host.style.display = 'none'; } catch { /* đã gỡ */ }
    try { TOP.location.reload(); } catch { /* trang đang đóng */ }
  }
  /** Sau khi ẩn: một dòng nhắc nhỏ trên trang e-GP để người dùng biết cách mở lại. */
  function toastOutside() {
    const tip = doc.createElement('div');
    // Có nút nổi của bản tự mở (góc dưới bên trái) thì dòng nhắc nằm phía trên nút và chỉ vào nút.
    const launcher = Boolean(doc.getElementById('gscb-nut'));
    tip.style.cssText = `position:fixed;left:12px;bottom:${launcher ? 72 : 12}px;z-index:2147483646;background:#0b3b36;color:#fff;font:600 15px -apple-system,system-ui,sans-serif;padding:12px 16px;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.3)`;
    tip.textContent = launcher ? 'Cùi Bắp đang ẩn — chạm nút Cùi Bắp bên dưới để mở lại.' : TOP.__GSCB_APP__ ? 'Cùi Bắp đang ẩn.' : 'Cùi Bắp đang ẩn — chạm lại dấu trang để mở.';
    doc.documentElement.appendChild(tip);
    setTimeout(() => tip.remove(), 5000);
  }

  const statusTimer = setInterval(refreshStatus, 1000);
  onJournalError = refreshStatus;
  root.classList.toggle('dark', isDark());

  const api = {
    tabId: UI_TAB_ID, host, shadow, egpLayer,
    show, hide, navigate, back, toast, setInbox, refreshStatus, diagnosticsText, applyPrefs, trapBack, visible, paintBrand, checkNow, reloadTop, openRelease, dispose,
    /** Kết quả một lần hỏi kho (cập nhật ngầm) — để Tuỳ chọn và Chẩn đoán hiện ngay. */
    setUpdate(value) { if (value && value.at) { update = value; if (el('menu').classList.contains('open')) renderMenu(); } },
    /** Bản mới đang chờ trong máy (hoặc null) — xem waitingRelease ở 80-phat-hanh.js. */
    setWaiting(next) { waiting = next || null; paintVersion(); if (!waiting) el('relsheet').classList.remove('open'); },
    /** Trang hiện ra khi mở phần mềm (Tuỳ chọn › Trang mở đầu). */
    startPage: () => (prefs.start === 'search' ? 'search.html' : 'home.html'),
    splash(text) { el('splash-text').textContent = text; },
    /** Dừng hẳn: phủ một thông báo lên toàn bộ vùng làm việc (thanh trên cùng vẫn bấm được). */
    halt(title, text) { const box = el('splash'); box.querySelector('b').textContent = title; el('splash-text').textContent = text; box.classList.remove('gone'); box.classList.add('halted'); box.style.zIndex = '7'; setStatus('bad', title); halted = true; },
    prefs: () => ({ ...prefs, dark: isDark(), wakeHeld: wakeHeld() }),
    backTrap: () => ({ on: trapOn, armed: trapArmed, count: trapped }),
    currentPage: () => (current ? current.page : ''),
    currentSpot: () => { settleSpot(); return current ? current.page + current.search : ''; },
    currentUrl: () => { settleSpot(); return current ? extensionUrl(current.page, current.search, current.hash) : extensionUrl('search.html'); },
    currentFrame: () => frame,
    hasPage: () => trail.length > 0
  };
  return api;
}

function createNotifications() {
  const items = new Map();
  let seq = 0;
  const publish = (fresh) => hub.ui.setInbox(items, handlers, fresh);
  const drop = (id, byUser) => { if (!items.delete(id)) return false; publish(); broadcast('notificationClosed', id, Boolean(byUser)); return true; };
  const handlers = {
    click: (id) => broadcast('notificationClicked', id),
    button: (id, index) => broadcast('notificationButton', id, index),
    close: (id) => drop(id, true)
  };
  return {
    show(id, options) {
      id = id ? String(id) : `gscb-n${++seq}`;
      items.delete(id);                                     // tạo lại cùng mã: đưa lên đầu danh sách
      items.set(id, { title: options.title || 'Giáo Sư Cùi Bắp', message: options.message || '', buttons: (options.buttons || []).map((button) => button.title || 'Mở'), at: Date.now() });
      while (items.size > 30) drop(items.keys().next().value, false);
      publish(id);
      return id;
    },
    clear(id) { return drop(String(id), false); },
    all: () => Object.fromEntries([...items.keys()].map((id) => [id, true]))
  };
}
