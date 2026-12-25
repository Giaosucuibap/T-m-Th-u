import {validateCriteria,billionText} from './lib/workspace.js';
import {readBackupBytes,fileSizeText} from './lib/telegram-backup.js';
import {PLATFORM} from './lib/device.js';
import {autoScanOn} from './lib/pace.js';
import {attachMoneyEcho} from './lib/money-echo.js';
/* Giáo Sư Cùi Bắp — options.js : trang Cấu hình. */

const ids = ['minPrice', 'maxPrice', 'minDaysToClose', 'reportMinScore', 'maxPagesHint', 'dailyTime',
  'maxStoredTenders', 'scanTimeoutSeconds', 'alertMinScore', 'telegramMinScore'];
const checks = ['requireConstruction', 'autoScan', 'scanOnStartup', 'openScheduledTabActive', 'keepEgpTabWarm',
  'autoExportMobileReport', 'telegramEnabled', 'telegramDailySummary', 'telegramMorningBulletin', 'telegramBackupDaily', 'readOnlyMode'];
const lines = ['provinces', 'positiveKeywords', 'requiredKeywords', 'negativeKeywords'];
const texts = ['morningBulletinTime', 'requirementText', 'telegramBotToken', 'telegramChatId', 'telegramGroupChatId', 'notifyEmail', 'notifyWebhook', 'webhookSecret', 'operatorName'];
const selects = ['approvalSteps'];

const $ = (id) => document.getElementById(id);
const msg = (type, payload = {}) => chrome.runtime.sendMessage({ type, payload });

async function loadCanaryConfig(){
  try{const result=await msg('CANARY_STATUS');if(!result?.ok)throw new Error(result?.message||'Chưa đọc được lịch kiểm tra.');
    const config=result.config||{};$('canary-enabled').checked=config.enabled===true;$('canary-frequency').value=config.frequency==='daily'?'daily':'weekly';$('canary-weekday').value=String(config.weekday??1);$('canary-hour').value=String(config.hour??2);
    $('canary-message').textContent=result.liveCanary?.reason||'Lịch dùng giờ Việt Nam, độc lập múi giờ của máy.';
  }catch(e){$('canary-message').textContent=String(e.message||e);}
}
$('save-canary').addEventListener('click',async()=>{
  const hour=Number($('canary-hour').value),weekday=Number($('canary-weekday').value);
  // Lõi chỉ chạy kiểm tra trong giờ thấp điểm 0–4 giờ (lib/live-canary.js); trước đây ô
  // này nhận tới 23 rồi lõi âm thầm đổi thành 2 giờ — người dùng không biết.
  if(!Number.isInteger(hour)||hour<0||hour>4||!Number.isInteger(weekday)||weekday<0||weekday>6){$('canary-message').textContent='Chọn ngày hợp lệ và giờ nguyên từ 0 đến 4 (giờ thấp điểm, để không dồn truy vấn lên e-GP giờ hành chính).';return;}
  $('save-canary').disabled=true;
  try{const result=await msg('CANARY_CONFIG',{enabled:$('canary-enabled').checked,frequency:$('canary-frequency').value,weekday,hour});$('canary-message').textContent=result?.ok?'Đã lưu lịch kiểm tra theo giờ Việt Nam.':result?.message||'Chưa lưu được lịch.';}
  catch(e){$('canary-message').textContent=String(e.message||e);}finally{$('save-canary').disabled=false;}
});
loadCanaryConfig();

function esc(x) {
  return String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Số đồng đã lưu → chữ điền vào ô giá: 3000000000 → "3 tỷ"; số lẻ dưới một triệu giữ nguyên từng đồng. */
const moneyInputText = (value) => { const n = Number(value) || 0; return !n ? '' : n % 1e6 ? n.toLocaleString('vi-VN') : `${billionText(n)} tỷ`; };
const moneyLines = ['minPrice', 'maxPrice'].map((id) => attachMoneyEcho($(id)));
async function load() {
  const priv = await msg('GET_PRIVATE_SETTINGS');
  const s = (priv?.ok && priv.settings) ? priv.settings : (await msg('GET_STATE')).settings;
  ids.forEach((id) => { $(id).value = s[id] ?? ''; });
  // Hai ô giá nhận cả "3 tỷ": hiện lại theo tỷ khi số tròn triệu, không thì để nguyên số đồng cho khỏi sai lệch.
  for (const id of ['minPrice', 'maxPrice']) $(id).value = moneyInputText(s[id]);
  for (const paint of moneyLines) paint();
  checks.forEach((id) => { $(id).checked = Boolean(s[id]); });
  // Bản Safari: hai ô quét tự động hiện đúng thứ đang chạy — tắt cho tới khi người dùng tự tích rồi bấm Lưu (lib/pace.js).
  for (const id of ['autoScan', 'scanOnStartup']) $(id).checked = autoScanOn(s, id, PLATFORM === 'safari');
  lines.forEach((id) => { $(id).value = (s[id] || []).join('\n'); });
  texts.forEach((id) => { $(id).value = s[id] || ''; });
  selects.forEach((id) => { if ($(id)) $(id).value = String(s[id] || '3'); });
  loadLog();
}

$('form').onsubmit = async (e) => {
  e.preventDefault();
  const p = {};
  ids.forEach((id) => { p[id] = id === 'dailyTime' ? $(id).value : Number($(id).value); });
  checks.forEach((id) => { p[id] = $(id).checked; });
  if (PLATFORM === 'safari') p.autoScanChosen = true;
  lines.forEach((id) => { p[id] = $(id).value.split(/\r?\n/).map((x) => x.trim()).filter(Boolean); });
  texts.forEach((id) => { p[id] = $(id).value.trim(); });
  selects.forEach((id) => { if ($(id)) p[id] = $(id).value; });
  const prices=validateCriteria({keyword:'settings',minPrice:$('minPrice').value,maxPrice:$('maxPrice').value});
  if(!prices.ok){$('saved').textContent=prices.message;$('saved').className='notice error';$(prices.field).focus();return;}
  p.minPrice=prices.criteria.minPrice;p.maxPrice=prices.criteria.maxPrice;
  const response=await msg('UPDATE_SETTINGS', p);
  if(!response?.ok){$('saved').textContent=response?.message||'Chưa lưu được cấu hình.';$('saved').className='notice error';return;}
  $('saved').textContent='Đã lưu cấu hình và chấm lại dữ liệu hiện có.';$('saved').className='notice ok';
  $('saved').classList.remove('hidden');
  setTimeout(() => $('saved').classList.add('hidden'), 2500);
};

$('import').onclick = async () => {
  const f = $('backupFile').files[0];
  if (!f) return alert('Chọn tệp sao lưu (.json hoặc .json.gz).');
  if (f.size > 30_000_000) return alert('File backup vượt quá 30 MB nên không thể nhập an toàn.');
  try {
    // 4.22.0: nhận cả tệp nén .json.gz mà phần mềm gửi vào Telegram khi kho lớn.
    const data = await readBackupBytes(new Uint8Array(await f.arrayBuffer()));
    if (JSON.stringify(data).length > 30_000_000) return alert('Tệp sau khi giải nén vượt quá 30 MB nên không thể nhập an toàn.');
    const r = await msg('IMPORT_BACKUP', { data });
    alert(r.ok ? (r.message || 'Đã nhập backup.') : r.message);
    load();
  } catch (e) { alert('File không hợp lệ: ' + e.message); }
};

/* Sao lưu tự động lên Telegram (4.22.0) */
const vnTime = (iso) => { const t = Date.parse(iso || ''); if (!Number.isFinite(t)) return ''; const d = new Date(t + 7 * 3600_000); const two = (n) => String(n).padStart(2, '0'); return `${two(d.getUTCDate())}/${two(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`; };
async function loadBackupStatus() {
  const box = $('backup-msg'); if (!box) return;
  const r = await msg('TELEGRAM_BACKUP_STATUS').catch(() => null);
  if (!r?.ok) { box.textContent = ''; return; }
  const last = r.last || {};
  const parts = [];
  if (last.okAt) parts.push(`Bản gần nhất: ${vnTime(last.okAt)} (giờ VN)${last.file ? ` · ${last.file}` : ''}${last.bytes ? ` · ${fileSizeText(last.bytes)}` : ''}.`);
  else parts.push('Chưa gửi bản sao lưu nào.');
  if (last.result && last.result !== 'ok' && last.message) parts.push(`Lần thử gần nhất (${vnTime(last.attemptAt)}): ${last.message}`);
  if (!r.configured) parts.push('Cần Bot Token và Chat ID ở trên.');
  box.textContent = parts.join(' ');
  box.className = `small ${last.result === 'error' || last.result === 'too-big' ? 'danger-text' : 'muted'}`;
}
$('backup-now').onclick = async () => {
  const btn = $('backup-now'), box = $('backup-msg');
  btn.disabled = true; box.textContent = 'Đang đóng tệp và gửi vào Telegram…'; box.className = 'small muted';
  try {
    const r = await msg('TELEGRAM_BACKUP_NOW');
    box.textContent = r?.message || (r?.ok ? 'Đã gửi.' : 'Chưa gửi được.');
    box.className = `small ${r?.ok ? 'ok-text' : 'danger-text'}`;
    loadLog();
  } catch (e) { box.textContent = String(e.message || e); box.className = 'small danger-text'; }
  finally { btn.disabled = false; }
};
loadBackupStatus();

$('clear').onclick = async () => {
  if (confirm('Xóa danh sách gói thầu và lịch sử quét? Cấu hình và thông tin Telegram vẫn được giữ lại.')) {
    await msg('CLEAR_DATA');
    alert('Đã xóa danh sách và lịch sử quét.');
  }
};

$('factoryReset').onclick = async () => {
  if (!confirm('Xóa TOÀN BỘ dữ liệu, cấu hình, Bot Token, logo và đưa tiện ích về mặc định? Thao tác này không thể hoàn tác.')) return;
  if (!confirm('Xác nhận lần cuối: bạn đã xuất backup an toàn nếu cần giữ dữ liệu?')) return;
  const r = await msg('FACTORY_RESET');
  alert(r && r.ok ? 'Đã khôi phục mặc định.' : ((r && r.message) || 'Không thể khôi phục mặc định.'));
  location.reload();
};

/* ------------------------------------------------------------------ *
 *  Telegram
 * ------------------------------------------------------------------ */

function tgSay(html, kind) {
  const box = $('tgMsg');
  box.innerHTML = html;
  box.style.color = kind === 'error' ? '#b91c1c' : kind === 'ok' ? '#166534' : 'inherit';
}

/**
 * Dò Chat ID: gọi getUpdates của bot rồi lấy các cuộc trò chuyện gần đây.
 * Nếu chỉ có một, điền luôn; nhiều hơn thì cho người dùng chọn.
 */
$('telegramDetect').onclick = async () => {
  const token = $('telegramBotToken').value.trim();
  if (!token) return tgSay('Nhập <b>Bot Token</b> trước đã.', 'error');
  tgSay('Đang hỏi Telegram…');
  const r = await msg('TELEGRAM_DETECT_CHAT', { token });

  if (!r || !r.ok) return tgSay(`${esc((r && r.message) || 'Không dò được.')}`, 'error');

  if (r.chats.length === 1) {
    $('telegramChatId').value = r.chats[0].id;
    tgSay(`Đã điền Chat ID <b>${esc(r.chats[0].id)}</b> (${esc(r.chats[0].name)}).
      Bấm <b>Gửi thử</b> để kiểm tra, rồi nhớ <b>Lưu cấu hình</b>.`, 'ok');
    return;
  }
  tgSay(`Bot ${esc(r.botName)} thấy ${r.chats.length} cuộc trò chuyện — bấm vào cái bạn muốn nhận tin:<br>`
    + r.chats.map((c) => `<button type="button" class="btn light pick" data-id="${esc(c.id)}"
        style="width:auto;margin:6px 6px 0 0">${esc(c.name)} · ${esc(c.id)}</button>`).join(''));
  $('tgMsg').querySelectorAll('.pick').forEach((b) => {
    b.addEventListener('click', () => {
      $('telegramChatId').value = b.dataset.id;
      tgSay(`Đã chọn Chat ID <b>${esc(b.dataset.id)}</b>. Bấm <b>Gửi thử</b> rồi <b>Lưu cấu hình</b>.`, 'ok');
    });
  });
};

$('telegramTest').onclick = async () => {
  const cfg = {
    telegramBotToken: $('telegramBotToken').value.trim(),
    telegramChatId: $('telegramChatId').value.trim()
  };
  if (!cfg.telegramBotToken || !cfg.telegramChatId) {
    return tgSay('Cần có cả <b>Bot Token</b> và <b>Chat ID</b> trước khi gửi thử.', 'error');
  }
  tgSay('Đang gửi…');
  const r = await msg('TELEGRAM_TEST', cfg);
  tgSay(r.ok
    ? 'Đã gửi. Mở Telegram xem thử. Nếu thấy tin nhắn, nhớ tick <b>Bật gửi tự động</b> rồi <b>Lưu cấu hình</b>.'
    : `${esc(r.message || 'Không gửi được.')}`, r.ok ? 'ok' : 'error');
  loadLog();
};

async function loadLog() {
  const r = await msg('TELEGRAM_LOG');
  const log = (r && r.log) || [];
  if (!log.length) { $('tgLog').textContent = 'Chưa gửi lần nào.'; return; }
  const kind = { test: 'Gửi thử', matches: 'Gói mới', summary: 'Báo định kỳ', send: 'Gửi' };
  $('tgLog').innerHTML = log.slice(0, 8).map((e) => {
    const t = new Date(e.at);
    return `<div>${e.ok ? 'Đã gửi' : 'Chưa gửi'} · ${esc(t.toLocaleString('vi-VN'))} · ${esc(kind[e.kind] || e.kind || '')}
      — ${esc(e.message || '')}</div>`;
  }).join('');
}
$('tgRefresh').onclick = loadLog;

load();

/* ==========================================================================
 *  LOGO VÀ TÊN CÔNG TY (4.24.0)
 *  Người dùng chọn tệp → thu nhỏ, xoá nền trắng → lưu vào chrome.storage (khoá brandLogo).
 *  Lưu trong storage chứ không phải một tệp trong thư mục, để logo SỐNG QUA MỌI LẦN CẬP NHẬT.
 *  Trước 4.24.0 logo chỉ làm hình chìm phía sau trang (đã tắt từ 4.18.0 vì làm giảm tương phản chữ);
 *  nay logo và tên công ty hiện ở khung phần mềm và đầu bản in — xem lib/company-brand.js.
 *
 *  TỪ 4.25.0 gói cài có thể mang THƯƠNG HIỆU ĐẶT SẴN (lib/brand-default.js). Ba trạng thái của một máy:
 *    - chưa lưu gì         → dùng thương hiệu đặt sẵn (nếu gói có), không phải nạp tay;
 *    - đã lưu logo / tên   → dùng của máy này; "Bỏ logo của tôi" đưa máy về thương hiệu đặt sẵn;
 *    - { off: true }       → không hiện logo công ty nào; "Hiện lại logo đặt sẵn" bỏ dấu tắt.
 * ======================================================================== */

const LOGO_KEY = 'brandLogo';
let logoPending = null;   // ảnh vừa xử lý, chờ bấm "Lưu logo và tên"
let logoCurrent = null;   // mục đang lưu (logo của máy này, hoặc { off: true })
let logoBuiltin = null;   // thương hiệu đặt sẵn trong gói cài; gói không đặt thì null
const logoOff = () => Boolean(logoCurrent && logoCurrent.off === true);
const logoOwn = () => Boolean(logoCurrent && !logoOff() && (logoCurrent.dataUrl || logoCurrent.name));

function logoSay(html, cls = '') {
  const el = $('logoMsg');
  el.className = `small ${cls}`;
  el.innerHTML = html;
}

/* Xem thử đúng như sẽ hiện ở đầu thanh điều hướng, cạnh đó là ảnh trên nền ca-rô để thấy vùng trong suốt. */
function logoShow(dataUrl, caption, fixedName = '') {
  const box = $('logoPreview');
  box.dataset.name = fixedName;                      // tên gọi của logo đặt sẵn: hiện khi ô "Tên công ty" còn trống
  if (!dataUrl) { box.classList.add('hidden'); box.innerHTML = ''; return; }
  box.classList.remove('hidden');
  box.innerHTML = `<div class="brand-sample"><span class="ws-brand-logo keep-colors"><img alt=""></span><span class="ws-brand-text"><b></b><small>Giáo Sư Cùi Bắp</small></span></div>`
    + `<div class="brand-checker"><img alt="Logo đã xử lý"></div><div class="muted small brand-caption">${caption}</div>`;
  for (const img of box.querySelectorAll('img')) img.src = dataUrl;
  logoName();
}
async function logoName() {
  const target = $('logoPreview').querySelector('.ws-brand-text b');
  if (!target) return;
  const { shortName } = await import('./lib/company-brand.js');
  target.textContent = shortName($('brandName').value) || $('logoPreview').dataset.name || 'Tên công ty';
}
$('brandName').addEventListener('input', logoName);

$('logoFile').onchange = async (ev) => {
  const file = ev.target.files && ev.target.files[0];
  if (!file) return;
  logoSay('Đang xử lý ảnh…');
  try {
    const { prepareLogo } = await import('./lib/brandlogo.js');
    const out = await prepareLogo(file, { removeWhite: $('logoStripWhite').checked });
    logoPending = out;

    const bits = [];
    if (out.scaled) bits.push(`đã thu nhỏ về ${out.width}×${out.height}`);
    else bits.push(`${out.width}×${out.height}`);
    bits.push(`${Math.round(out.bytes / 1024)} KB`);
    if ($('logoStripWhite').checked) {
      const pct = Math.round(out.clearedRatio * 100);
      bits.push(pct >= 5
        ? `đã xoá ${pct}% nền trắng`
        : '<b>gần như không có nền trắng để xoá</b> — nếu logo vẫn hiện ô vuông, ảnh có thể có nền xám/màu');
    }
    logoShow(out.dataUrl, bits.join(' · ') + '<br>Ô ca-rô là <b>vùng trong suốt</b>.');
    logoSay('Xem thử ở trên. Ưng thì bấm <b>Lưu logo và tên</b>.', 'ok');
  } catch (e) {
    logoPending = null;
    logoPaint();
    logoSay(`${esc(e.message || e)}`, 'error');
  }
};

$('logoSave').onclick = async () => {
  const { cleanName, makeThumb } = await import('./lib/company-brand.js');
  const name = cleanName($('brandName').value);
  const own = logoOwn() ? logoCurrent : null;                 // mục { off: true } không phải logo của máy: không kế thừa gì từ nó
  const source = logoPending?.dataUrl || own?.dataUrl || '';
  if (!source && !name) return logoSay('Chọn tệp logo hoặc nhập tên công ty trước đã.', 'error');
  const entry = { ...(own || {}), name, savedAt: Date.now() };
  if (logoPending) { entry.dataUrl = logoPending.dataUrl; entry.thumb = await makeThumb(logoPending.dataUrl); }
  else if (source && !entry.thumb) entry.thumb = await makeThumb(source);
  if (!entry.thumb) delete entry.thumb;
  try {
    await chrome.storage.local.set({ [LOGO_KEY]: entry });
    logoCurrent = entry; logoPending = null; $('logoFile').value = '';
    logoPaint();
    logoSay(`Đã lưu. ${entry.dataUrl ? 'Logo' : 'Tên công ty'} hiện ở đầu thanh điều hướng, trang chủ và đầu bản in ngay bây giờ, và <b>không mất khi cập nhật phần mềm</b>.`, 'ok');
  } catch (e) {
    logoSay(`Không lưu được: ${esc(e.message || e)}`, 'error');
  }
};

/* "Gỡ logo và tên" / "Bỏ logo của tôi…" / "Hiện lại logo đặt sẵn": đều là bỏ mục lưu của máy này. */
$('logoRemove').onclick = async () => {
  const wasOff = logoOff();
  await chrome.storage.local.remove(LOGO_KEY);
  logoPending = null; logoCurrent = null;
  $('logoFile').value = ''; $('brandName').value = '';
  logoPaint();
  if (logoBuiltin) logoSay(wasOff ? `Đã hiện lại logo đặt sẵn: <b>${esc(logoBuiltin.name || 'logo trong bản cài')}</b>.` : `Đã bỏ logo của máy này. Phần mềm dùng lại logo đặt sẵn: <b>${esc(logoBuiltin.name || 'logo trong bản cài')}</b>.`, 'ok');
  else logoSay('Đã gỡ logo và tên công ty. Khung phần mềm trở về dấu Giáo Sư Cùi Bắp.', '');
};

/* "Không hiện logo công ty": máy này không vẽ logo nào — kể cả logo đặt sẵn trong bản cài. */
$('logoOff').onclick = async () => {
  try {
    await chrome.storage.local.set({ [LOGO_KEY]: { off: true, savedAt: Date.now() } });
    logoPending = null; logoCurrent = { off: true };
    $('logoFile').value = ''; $('brandName').value = '';
    logoPaint();
    logoSay('Đã tắt logo công ty trên máy này. Khung phần mềm dùng dấu Giáo Sư Cùi Bắp.', 'ok');
  } catch (e) { logoSay(`Không lưu được: ${esc(e.message || e)}`, 'error'); }
};

/* Vẽ lại phần xem thử, dòng ghi chú và nhãn nút theo trạng thái hiện tại (xem ba trạng thái ở đầu mục). */
function logoPaint() {
  const own = logoOwn(), off = logoOff(), preset = logoBuiltin;
  const note = $('logoBuiltin');
  note.classList.toggle('hidden', !preset);
  if (preset) note.innerHTML = off ? `Bản cài này có sẵn logo của <b>${esc(preset.name || 'một công ty')}</b>, nhưng máy này đang <b>tắt</b> logo công ty.`
    : own ? `Bản cài này có sẵn logo của <b>${esc(preset.name || 'một công ty')}</b>; máy này đang dùng logo riêng nạp ở dưới.`
      : `Bản cài này <b>có sẵn logo</b> của <b>${esc(preset.name || 'một công ty')}</b> — máy này đang dùng logo đó, anh không phải nạp gì. Muốn dùng logo khác: chọn tệp rồi bấm Lưu.`;
  $('logoRemove').textContent = off ? 'Hiện lại logo đặt sẵn' : preset ? 'Bỏ logo của tôi, dùng logo đặt sẵn' : 'Gỡ logo và tên';
  $('logoRemove').classList.toggle('hidden', !(own || off));
  $('logoOff').classList.toggle('hidden', !preset || off);
  $('brandName').placeholder = preset && !own ? preset.name || 'Tên công ty' : 'Ví dụ: Công ty TNHH Xây lắp An Bình';
  if (own && logoCurrent.dataUrl) { logoShow(logoCurrent.dataUrl, 'Logo đang dùng (của máy này).'); return; }
  if (!own && !off && preset && preset.logo) { logoShow(preset.logo, 'Logo đặt sẵn trong bản cài — đang dùng.', preset.short); return; }
  logoShow(null);
}

(async () => {
  const { builtinBrand } = await import('./lib/company-brand.js');
  logoBuiltin = builtinBrand();
  const s = await chrome.storage.local.get({ [LOGO_KEY]: null });
  const cur = s[LOGO_KEY];
  logoCurrent = cur && typeof cur === 'object' ? cur : null;
  if (logoOwn() && logoCurrent.name) $('brandName').value = String(logoCurrent.name).slice(0, 80);
  logoPaint();
  if (logoOff()) { logoSay('Đang tắt logo công ty trên máy này.'); return; }
  if (logoOwn() && logoCurrent.dataUrl) { logoSay('Đang dùng logo này. Chọn tệp khác để thay, hoặc sửa tên rồi bấm <b>Lưu logo và tên</b>.'); return; }
  if (logoOwn()) { logoSay('Đang dùng tên công ty này, chưa có logo. Chọn tệp để thêm logo.'); return; }
  logoSay(logoBuiltin ? 'Đang dùng logo đặt sẵn trong bản cài.' : 'Chưa có logo. Chọn tệp để bắt đầu.');
})();

$('bulletin-test')?.addEventListener('click',async()=>{
  $('bulletin-test').disabled=true;$('bulletin-msg').textContent='Đang soạn và gửi bản tin thử…';
  try{const r=await msg('MORNING_BULLETIN_SEND');
    $('bulletin-msg').textContent=r?.ok?`Đã gửi bản tin thử: ${r.counts.fresh} gói mới, ${r.counts.soon} gói sắp đóng thầu.`:(r?.message||'Chưa gửi được. Kiểm tra Bot Token và Chat ID ở trên.');}
  catch(e){$('bulletin-msg').textContent=String(e.message||e);}finally{$('bulletin-test').disabled=false;}
});
