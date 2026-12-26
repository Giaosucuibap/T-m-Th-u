// ==UserScript==
// @name         Giao Su Cui Bap
// @namespace    https://github.com/Giaosucuibap/T-m-Th-u
// @version      2.0.0
// @description  Mở trang muasamcong là Giáo Sư Cùi Bắp tự mở, hoặc hiện nút Cùi Bắp ở góc trang. Chạy từ bản lưu sẵn trong máy; dữ liệu không gửi đi đâu.
// @match        https://muasamcong.mof.gov.vn/*
// @match        https://muasamcong.mpi.gov.vn/*
// @inject-into  auto
// @run-at       document-start
// @noframes
// @grant        none
// @updateURL    https://raw.githubusercontent.com/Giaosucuibap/T-m-Th-u/claude/procurement-search-extension-au3o5u/safari/dist/cuibap.meta.js
// @downloadURL  https://raw.githubusercontent.com/Giaosucuibap/T-m-Th-u/claude/procurement-search-extension-au3o5u/safari/dist/cuibap.user.js
// ==/UserScript==

/* Giáo Sư Cùi Bắp — bản tự mở (bộ nạp đời 2.0.0). TỆP SINH TỰ ĐỘNG bởi safari/build.mjs — đừng sửa tay.
   Việc tệp này làm được viết ở đầu hàm userscriptFiles() của safari/build.mjs trong kho mã. */
(function () {
  'use strict';

  /* Phần chạy TRONG trang muasamcong: nút nổi + tự mở. Là một hàm tự đủ (không dùng biến bên ngoài) để khi trình quản lý
     userscript chạy mã ở "thế giới riêng" của tiện ích, cả hàm được chuyển nguyên văn sang trang.
     extra.seed — (app) hàm trả Promise<chuỗi>: tệp cuibap.js kèm theo app. */
  function main(startHref, extra) {
    var w = window, d = document;
    if (w.top !== w) return;                       // không chạy trong khung: Cùi Bắp tự dựng nhiều khung e-GP
    if (w.__GSCB_TU_MO__) return;                  // trang này đã có rồi
    var KEY = { policy: 'gscb.tu-mo', rest: 'gscb.tu-mo.nghi', again: 'gscb.mo-lai', brand: 'gscb_brand_v1' };
    var LOCK = 'gscb-safari-dang-chay';
    var nap = function(O){var w=window,d=document,N='__GSCB_SAFARI__',T=Date.now(),U=['https://raw.githubusercontent.com/Giaosucuibap/T-m-Th-u/claude/procurement-search-extension-au3o5u/safari/dist/cuibap.js','https://raw.githubusercontent.com/Giaosucuibap/T-m-Th-u/main/safari/dist/cuibap.js'];O=O||{};if(w[N]){w[N].show();return}if(!/^muasamcong\.(mof|mpi)\.gov\.vn$/.test(location.hostname)){if(confirm('C\u00f9i B\u1eafp ch\u1ea1y tr\u00ean trang muasamcong. B\u1ea5m OK \u0111\u1ec3 m\u1edf trang \u0111\u00f3; m\u1edf xong th\u00ec ch\u1ea1m l\u1ea1i d\u1ea5u trang n\u00e0y.'))location.href='https://muasamcong.mof.gov.vn/vi/web/guest/contractor-selection?render=search';return}if(w.__GSCB_LOADING__)return;w.__GSCB_LOADING__=1;var b=d.createElement('div');b.style.cssText='position:fixed;left:0;right:0;top:0;z-index:2147483647;background:rgb(15,118,110);color:white;font:600 16px -apple-system,system-ui,sans-serif;padding:14px 16px;text-align:center';b.textContent='\u0110ang m\u1edf Gi\u00e1o S\u01b0 C\u00f9i B\u1eafp\u2026';d.documentElement.appendChild(b);function fin(){w.__GSCB_LOADING__=0;b.remove()}function bad(e){w.__GSCB_LOADING__=0;b.style.background='rgb(185,28,28)';b.textContent='Kh\u00f4ng n\u1ea1p \u0111\u01b0\u1ee3c C\u00f9i B\u1eafp ('+(e&&e.message||e)+'). Ki\u1ec3m tra m\u1ea1ng r\u1ed3i m\u1edf l\u1ea1i.';setTimeout(function(){b.remove()},9000)}function go(t,u,c,h){if(typeof t!='string'||t.indexOf(N)<0)return false;w.__GSCB_SRC__={ref:u,cached:!!c,text:c?null:t,nap:'2.0.0',kieu:O.k||'dau-trang',hong:h||'',ms:Date.now()-T};try{(0,eval)(t)}catch(e){if(!w[N]){var s=d.createElement('script');s.textContent=t;d.documentElement.appendChild(s);s.remove()}}return !!w[N]}function slot(k){return new Promise(function(y){setTimeout(function(){y(0)},4000);try{var q=indexedDB.open('gscb-safari');q.onupgradeneeded=function(){q.transaction.abort()};q.onerror=function(){y(null)};q.onsuccess=function(){var D=q.result;try{var x=D.transaction('goi'),g=x.objectStore('goi').get(k);try{x.commit()}catch(e){}g.onsuccess=function(){y(g.result||null);D.close()};g.onerror=function(){y(null);D.close()}}catch(e){y(null);D.close()}}}catch(e){y(null)}})}function net(i){var A=new AbortController(),X=setTimeout(function(){A.abort()},45000);return fetch(U[i],{cache:'no-cache',signal:A.signal}).then(function(r){if(!r.ok){clearTimeout(X);if(i+1<U.length)return net(i+1);throw new Error('HTTP '+r.status)}return r.text().then(function(t){clearTimeout(X);if(t.indexOf(N)<0)throw new Error('tep hong');return[t,U[i]]})},function(e){clearTimeout(X);throw e})}slot('js').then(function(t){if(go(t,'ban luu san',1))return 1;if(t===0)return 0;return slot('dung').then(function(v){return v&&v!==t&&go(v,'ban dang dung',1,t?'js':'')?1:0})}).then(function(k){if(k)return fin();var p=O.seed?O.seed().then(function(t){return go(t,'ban kem theo app',0)},function(){return false}):Promise.resolve(false);return p.then(function(k){if(k)return fin();return net(0).then(function(x){if(go(x[0],x[1],0))fin();else bad(new Error('trang n\u00e0y kh\u00f4ng cho ch\u1ea1y m\u00e3 c\u1ee7a C\u00f9i B\u1eafp'))})})}).catch(bad)};
    var read = function (store, key) { try { return w[store].getItem(key); } catch (e) { return null; } };
    var drop = function (store, key) { try { w[store].removeItem(key); } catch (e) { /* bị khoá */ } };
    /** 'luon' = tự mở (mặc định); 'nut' = chỉ hiện nút. Đổi ở Tuỳ chọn của Cùi Bắp. */
    var policy = function () { return read('localStorage', KEY.policy) === 'nut' ? 'nut' : 'luon'; };
    var open = function () { var o = { k: 'tu-mo' }; if (extra && typeof extra.seed === 'function') o.seed = extra.seed; nap(o); };
    w.__GSCB_TU_MO__ = { nap: '2.0.0', open: open, policy: policy };
    try { d.documentElement.setAttribute('data-gscb-tu-mo', '2.0.0'); } catch (e) { /* trang chưa có gốc */ }

    /* Nút nổi. Nằm NGAY DƯỚI lớp phủ của Cùi Bắp (z-index nhỏ hơn 1): khi phần mềm hiện thì nút bị che,
       khi bấm Ẩn thì nút lộ ra — không cần hai bên báo cho nhau. */
    function button() {
      if (d.getElementById('gscb-nut')) return;
      var host = d.createElement('div');
      host.id = 'gscb-nut';
      host.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147483646;margin:0;padding:0;border:0;background:none';
      var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
      var style = d.createElement('style');
      style.textContent = ':host{all:initial}'
        + '.w{display:flex;align-items:center;gap:2px;font:600 15px/1 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;-webkit-tap-highlight-color:transparent}'
        + 'button{font:inherit;cursor:pointer;border:0;margin:0}'
        + '.go{display:inline-flex;align-items:center;gap:9px;min-height:48px;padding:6px 16px 6px 8px;border-radius:999px;background:rgb(15,118,110);color:white;box-shadow:0 6px 20px rgba(2,32,29,.35)}'
        + '.go:active{filter:brightness(.9)}'
        + '.go img,.go i{flex:none;width:34px;height:34px;border-radius:50%;background:white;object-fit:contain}'
        + '.go i{display:inline-flex;align-items:center;justify-content:center;font:700 13px/1 -apple-system,system-ui,sans-serif;font-style:normal;color:rgb(15,118,110)}'
        + '.x{width:44px;height:44px;border-radius:50%;background:rgba(15,23,42,.55);color:white;font-size:20px;line-height:1;opacity:.8}'
        + '@media (prefers-reduced-motion:no-preference){.w{animation:gscb-len .25s ease-out}}@keyframes gscb-len{from{transform:translateY(12px);opacity:0}}';
      var wrap = d.createElement('div'); wrap.className = 'w';
      var go = d.createElement('button'); go.type = 'button'; go.className = 'go'; go.setAttribute('aria-label', 'Mở Giáo Sư Cùi Bắp');
      // Logo công ty (bản sao nhỏ mà Cùi Bắp cất trong localStorage) nếu có; không thì hai chữ CB.
      var thumb = '';
      try { var saved = JSON.parse(read('localStorage', KEY.brand) || 'null'); if (saved && typeof saved.thumb === 'string' && saved.thumb.length < 400000 && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+\/]+=*$/.test(saved.thumb)) thumb = saved.thumb; } catch (e) { /* không có logo */ }
      var mark;
      if (thumb) { mark = d.createElement('img'); mark.alt = ''; mark.src = thumb; } else { mark = d.createElement('i'); mark.textContent = 'CB'; }
      var label = d.createElement('span'); label.textContent = 'Cùi Bắp';
      go.appendChild(mark); go.appendChild(label);
      go.addEventListener('click', function () { drop('sessionStorage', KEY.rest); open(); });
      var x = d.createElement('button'); x.type = 'button'; x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', 'Giấu nút Cùi Bắp cho tới lần mở trang sau');
      x.addEventListener('click', function () { host.remove(); });
      wrap.appendChild(go); wrap.appendChild(x);
      root.appendChild(style); root.appendChild(wrap);
      d.documentElement.appendChild(host);
    }

    /** Cùi Bắp có đang chạy ở một tab khác không (tab đang chạy giữ khoá Web Locks này). */
    function heldElsewhere() {
      try {
        if (!w.navigator.locks || typeof w.navigator.locks.query !== 'function') return Promise.resolve(false);
        // Có hạn chờ: trình duyệt mà không trả lời câu hỏi này thì coi như không ai giữ — thà mở còn hơn đứng im.
        return new Promise(function (done) {
          var timer = setTimeout(function () { done(false); }, 1500);
          w.navigator.locks.query().then(function (all) { clearTimeout(timer); done((all.held || []).some(function (l) { return l.name === LOCK; })); }, function () { clearTimeout(timer); done(false); });
        });
      } catch (e) { return Promise.resolve(false); }
    }
    function whenVisible(run) {
      if (d.visibilityState !== 'hidden') { run(); return; }
      var once = function () { if (d.visibilityState === 'hidden') return; d.removeEventListener('visibilitychange', once); run(); };
      d.addEventListener('visibilitychange', once);
    }

    function start() {
      button();
      // 1) Phần mềm vừa tự tải lại trang để đổi bản (dấu có hạn 2 phút, dùng một lần).
      var again = Number(read('sessionStorage', KEY.again)) || 0;
      drop('sessionStorage', KEY.again);
      var must = again > 0 && Date.now() - again < 120000;
      // 2) Địa chỉ có đuôi #cuibap (biểu tượng trên Màn hình chính): mở, rồi gỡ đuôi để tải lại trang không mở lần nữa.
      var hash = '';
      try { hash = new URL(startHref).hash; } catch (e) { hash = w.location.hash; }
      if (/^#cuibap$/i.test(hash)) {
        must = true;
        try { if (/^#cuibap$/i.test(w.location.hash)) w.history.replaceState(w.history.state, '', w.location.pathname + w.location.search); } catch (e) { /* trang cấm ghi lịch sử */ }
      }
      if (!must && (policy() !== 'luon' || read('sessionStorage', KEY.rest))) return;
      whenVisible(function () {
        if (w.__GSCB_SAFARI__) return;
        if (must) { drop('sessionStorage', KEY.rest); open(); return; }
        heldElsewhere().then(function (held) { if (!held && !w.__GSCB_SAFARI__) open(); });
      });
    }
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
  }

  /* Trình quản lý userscript có thể chạy mã ở "thế giới riêng" của tiện ích (khi trang chặn chèn mã). Cùi Bắp phải chạy
     TRONG trang (nó tiêm mã vào các khung e-GP), nên khi đó chuyển cả hàm main sang trang bằng một thẻ script. */
  var isolated = false;
  try { isolated = typeof browser === 'object' && !!browser && !!browser.runtime && typeof browser.runtime.id === 'string'; } catch (e) { /* không phải */ }
  if (!isolated) { try { isolated = typeof chrome === 'object' && !!chrome && !!chrome.runtime && typeof chrome.runtime.id === 'string'; } catch (e) { /* không phải */ } }
  if (!isolated) { main(location.href); return; }
  var hop = function () {
    var s = document.createElement('script');
    s.textContent = '(' + main.toString() + ')(' + JSON.stringify(location.href) + ')';
    (document.head || document.documentElement).appendChild(s);
    s.remove();
    if (document.documentElement.getAttribute('data-gscb-tu-mo')) return;
    // Trang chặn cả thẻ script nội tuyến: bản tự mở không làm được gì ở đây — nói rõ, một lần mỗi tab.
    try {
      if (sessionStorage.getItem('gscb.tu-mo.chan')) return;
      sessionStorage.setItem('gscb.tu-mo.chan', '1');
      var tip = document.createElement('div');
      tip.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483646;background:rgb(120,53,15);color:white;font:600 15px/1.4 -apple-system,system-ui,sans-serif;padding:12px 16px;border-radius:12px';
      tip.textContent = 'Trang này chặn bản tự mở của Cùi Bắp. Hãy chạm dấu trang Cùi Bắp như trước.';
      document.documentElement.appendChild(tip);
      setTimeout(function () { tip.remove(); }, 9000);
    } catch (e) { /* không báo được */ }
  };
  if (document.documentElement) hop(); else document.addEventListener('DOMContentLoaded', hop);
})();
