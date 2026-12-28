import {validateCriteria,billionText} from './lib/workspace.js';
import {readBackupBytes,fileSizeText} from './lib/telegram-backup.js';
import {PLATFORM} from './lib/device.js';
import {autoScanOn} from './lib/pace.js';
import {attachMoneyEcho} from './lib/money-echo.js';
import {KIND_LABEL} from './lib/runtime-telegram.js';
import {clockText} from './lib/telegram-cards.js';
import {botUrl,readLink,readChatId} from './lib/telegram-link.js';
/* Giáo Sư Cùi Bắp — options.js : trang Cấu hình. */

const ids = ['minPrice', 'maxPrice', 'minDaysToClose', 'reportMinScore', 'maxPagesHint', 'dailyTime',
  'maxStoredTenders', 'scanTimeoutSeconds', 'alertMinScore', 'telegramMinScore'];
const checks = ['requireConstruction', 'autoScan', 'scanOnStartup', 'openScheduledTabActive', 'keepEgpTabWarm',
  'autoExportMobileReport', 'telegramEnabled', 'telegramFollowNews', 'telegramListen', 'telegramDailySummary', 'telegramMorningBulletin', 'telegramBackupDaily', 'readOnlyMode'];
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

/* Gạt công tắc ở mục Telegram mà quên lưu thì tới giờ không có tin nào: nút lưu hiện ngay dưới công tắc vừa gạt. */
let unsaved = null;
$('telegram').addEventListener('change', (event) => {
  const row = event.target.closest('.option-row'); if (!row) return;
  unsaved?.remove(); unsaved = Object.assign(document.createElement('div'), { className: 'small option-msg', innerHTML: 'Chưa lưu. <button class="btn sm" type="submit">Lưu cấu hình</button>' }); row.append(unsaved);
});
/** Trang dài, nhiều nút lưu, mà dòng báo thì ở đầu trang: nút nào được bấm thì trả lời ngay tại đó. */
function answerSaved(button) {
  const note = unsaved; unsaved = null;
  if (note) { note.textContent = 'Đã lưu.'; setTimeout(() => note.remove(), 2500); }
  if (!button?.isConnected) return;
  button.style.minWidth = `${button.offsetWidth}px`; button.textContent = 'Đã lưu'; setTimeout(() => { button.textContent = 'Lưu cấu hình'; }, 2500);
}

$('form').onsubmit = async (e) => {
  e.preventDefault(); const pressed = e.submitter;
  const p = {};
  ids.forEach((id) => { p[id] = id === 'dailyTime' ? $(id).value : Number($(id).value); });
  checks.forEach((id) => { p[id] = $(id).checked; });
  if (PLATFORM === 'safari') p.autoScanChosen = true;
  lines.forEach((id) => { p[id] = $(id).value.split(/\r?\n/).map((x) => x.trim()).filter(Boolean); });
  texts.forEach((id) => { p[id] = $(id).value.trim(); });
  p.telegramBotToken = readLink(p.telegramBotToken).token || p.telegramBotToken;
  selects.forEach((id) => { if ($(id)) p[id] = $(id).value; });
  const prices=validateCriteria({keyword:'settings',minPrice:$('minPrice').value,maxPrice:$('maxPrice').value});
  if(!prices.ok){$('saved').textContent=prices.message;$('saved').className='notice error';$(prices.field).focus();return;}
  p.minPrice=prices.criteria.minPrice;p.maxPrice=prices.criteria.maxPrice;
  const response=await msg('UPDATE_SETTINGS', p);
  if(!response?.ok){$('saved').textContent=response?.message||'Chưa lưu được cấu hình.';$('saved').className='notice error';$('saved').scrollIntoView({block:'center'});return;}
  answerSaved(pressed);
  $('saved').textContent='Đã lưu cấu hình và chấm lại dữ liệu hiện có.';$('saved').className='notice ok';
  $('saved').classList.remove('hidden');
  setTimeout(() => $('saved').classList.add('hidden'), 2500);
  for (const wait of [1500, 6000]) setTimeout(loadTelegramState, wait);          // vừa bật "nhận câu hỏi" thì vài giây sau mới nối xong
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
  box.className = `small option-msg ${last.result === 'error' || last.result === 'too-big' ? 'danger-text' : 'muted'}`;
}
$('backup-now').onclick = async () => {
  const btn = $('backup-now'), box = $('backup-msg');
  btn.disabled = true; box.textContent = 'Đang đóng tệp và gửi vào Telegram…'; box.className = 'small option-msg muted';
  try {
    const r = await msg('TELEGRAM_BACKUP_NOW');
    box.textContent = r?.message || (r?.ok ? 'Đã gửi.' : 'Chưa gửi được.');
    box.className = `small option-msg ${r?.ok ? 'ok-text' : 'danger-text'}`;
    loadLog();
  } catch (e) { box.textContent = String(e.message || e); box.className = 'small option-msg danger-text'; }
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
 *  Telegram (nối theo ba bước từ 4.29.0)
 * ------------------------------------------------------------------ */
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** Mục này dài hơn một màn hình điện thoại: câu trả lời hiện ngay dưới chỗ vừa bấm, khuất thì cuộn tới. */
const tgNear = (id) => ($(id).closest('.form-actions') || $(id)).after($('tgMsg'));
const tgShow = () => $('tgMsg').scrollIntoView({ block: 'nearest', behavior: 'instant' });
function tgSay(html, kind = 'info') {
  const box = $('tgMsg');
  box.innerHTML = html;
  box.className = html ? `notice ${kind}` : '';
  if (html) tgShow();
}
/** Đang nối tới đâu, còn tin nào chưa gửi được, máy này có đang nhận câu hỏi không. */
let linked = false;
async function loadTelegramState() {
  const r = await msg('TELEGRAM_STATUS').catch(() => null); if (!r?.ok) return;
  linked = Boolean(r.configured);
  const chip = $('tg-state'), waiting = r.outbox?.waiting || 0;
  chip.textContent = !r.configured ? 'Chưa nối' : r.enabled ? `Đang bật${r.bot?.username ? ` · @${r.bot.username}` : ''}` : 'Đã nối, đang tắt tự nhắn';
  chip.dataset.tone = !r.configured ? 'off' : r.enabled ? 'on' : 'warn';
  $('tg-steps').hidden = r.configured && !$('tg-steps').dataset.open; $('tg-again').hidden = !$('tg-steps').hidden; $('tg-why').hidden = r.configured; $('tg-more').hidden = !r.configured;
  const box = $('tg-outbox'); box.classList.toggle('hidden', !waiting);
  if (waiting) box.innerHTML = `<p>Còn ${waiting} tin chưa gửi được, tin cũ nhất từ ${esc(clockText(r.outbox.oldest))}. ${esc(r.outbox.error || '')}</p><p><button type="button" class="btn light sm" id="tg-flush">Gửi lại ngay</button> <button type="button" class="btn light sm" id="tg-drop">Bỏ các tin này</button></p>`;
  const say = { listening: `Đang nhận câu hỏi${r.bot?.at ? `, lần hỏi Telegram gần nhất ${clockText(r.bot.at)}` : ''}.`, conflict: r.bot?.message, blocked: r.bot?.message, offline: r.bot?.message, unreadable: r.bot?.message, 'bad-token': r.bot?.message, error: r.bot?.message };
  $('listen-state').textContent = !r.bot?.wanted ? '' : !r.bot.on ? 'Chưa chạy: cần nối Telegram và bật “Tự nhắn vào Telegram”.' : say[r.bot.state] || 'Đang nối với Telegram…';
  $('listen-state').className = `small option-msg ${r.bot?.on && r.bot.state === 'listening' ? 'ok-text' : 'muted'}`;
}
$('tg-outbox').addEventListener('click', async (event) => {
  const flush = event.target.closest('#tg-flush'), drop = event.target.closest('#tg-drop'); if (!flush && !drop) return;
  if (drop && !confirm('Bỏ các tin chưa gửi được?')) return;
  event.target.disabled = true; const r = await msg(flush ? 'TELEGRAM_FLUSH' : 'CLEAR_TELEGRAM_OUTBOX');
  if (flush && r) tgNear('tg-outbox'); if (flush && r) tgSay(r.sent ? `Đã gửi ${r.sent} tin.` : esc(r.message || 'Chưa gửi được.'), r.sent ? 'ok' : 'warn');
  await loadTelegramState(); loadLog();
});

/** Lỗi khi hỏi Telegram: mạng bị chặn thì cần giải thích, còn lại chỉ cần câu báo. */
const tgProblem = (r) => tgSay(esc(r?.message || 'Không hỏi được Telegram.'), r?.reason === 'blocked' || r?.reason === 'offline' ? 'warn' : 'error');

/* NỐI: hỏi bot là ai → chờ người dùng bấm START → gửi một tin thử → bật, không phải nhớ bấm Lưu. Trình duyệt không cho đọc câu trả lời thì đi đường askChatId. */
let waitingFor = 0;
function stopWaiting() { waitingFor = 0; $('tg-connect').textContent = 'Nối Telegram'; }
async function finishConnect(token, chat) {
  const cfg = { telegramBotToken: token, telegramChatId: String(chat.id) };
  const sent = await msg('TELEGRAM_TEST', cfg);
  if (!sent?.ok) { tgProblem(sent); return false; }
  const saved = await msg('UPDATE_SETTINGS', { ...cfg, telegramEnabled: true });
  if (!saved?.ok) { tgSay(esc(saved?.message || 'Chưa lưu được.'), 'error'); return false; }
  $('telegramChatId').value = cfg.telegramChatId; $('telegramEnabled').checked = true; delete $('tg-steps').dataset.open;
  await loadTelegramState();                                                                                   // ba bước thu lại trước, rồi mới báo: báo trước thì câu báo trôi khỏi màn hình
  tgSay(`<p>${sent.blind ? 'Đã chuyển một tin chào sang Telegram, mở ra xem. Có tin là nối xong; không thấy thì bấm <b>Nối lại hoặc đổi bot</b> rồi dán lại.' : `Xong. Đã gửi một tin vào ${chat.name ? `chat “${esc(chat.name)}”` : 'Telegram'}, mở ra xem.`} Từ giờ có gói mới là nhắn, và mỗi lần tìm xong có nút Gửi Telegram.</p><p><a class="btn light sm" href="discover.html">Về trang tìm theo từ gợi ý</a></p>`, 'ok');
  loadLog(); void loadBackupStatus(); return true;
}
/**
 * Mở bot bằng nút của trang này thì tin START mang theo mã: đúng mã là nối luôn. Tự tìm bot rồi bấm START thì không có mã, nên đưa tên ra cho người dùng bấm: bot mới lập vẫn có
 * thể bị người lạ bấm vào trước, nối nhầm là gửi gói thầu cho họ. Trong lúc đó vẫn chờ tiếp, vì người cần chờ có khi chưa bấm.
 */
function offerChats(token, chats, intro) {
  tgSay(`<p>${intro}</p><p>Bot đã nhận được tin. Đúng là bạn thì bấm vào tên để nhận tin ở đó:</p><p>${chats.map((chat, i) => `<button type="button" class="btn light sm" data-chat="${i}">${chat.type === 'private' ? 'Chat riêng với' : 'Nhóm'} ${esc(chat.name)}</button>`).join(' ')}</p>`);
  $('tgMsg').onclick = (event) => { const at = event.target.closest('[data-chat]')?.dataset.chat; if (at !== undefined) { $('tgMsg').onclick = null; stopWaiting(); void finishConnect(token, chats[Number(at)]); } };
}
/* Dán được cả tin của BotFather (chỉ giữ đúng mã), hoặc dòng "token#Chat ID" do máy đã nối gửi sang (chia về hai ô). */
let link = null;
function takeLink(text) { const read = readLink(text); if (!read.token) return false; link = read; $('telegramBotToken').value = read.token; if (read.chatId) $('telegramChatId').value = read.chatId; return true; }
$('telegramBotToken').addEventListener('paste', (event) => { if (takeLink(event.clipboardData?.getData('text') || '')) event.preventDefault(); });
/* Dán xong bấm Enter là muốn nối, không phải lưu cả trang cấu hình. */
$('telegramBotToken').addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); if (!waitingFor) $('tg-connect').click(); } });
/** Gửi được mà không đọc được câu trả lời (Safari): không tự nhận ra người bấm START, nên chỉ hai cách lấy Chat ID. */
function askChatId(token, username) {
  $('tg-wait').textContent = 'Safari không cho tự nhận ra bạn. Làm tiếp theo chỉ dẫn ngay dưới đây.';
  tgSay(`<p><b>Máy này gửi được tin cho Telegram, nhưng Safari không cho đọc câu trả lời</b>, nên cần thêm một số gọi là Chat ID. Có hai cách:</p>
    <p><b>Đã nối ở máy tính.</b> Ở máy tính, cũng mục này, bấm <b>Nối thêm máy khác</b>. Bot gửi cho bạn một dòng mã: chép dòng đó, dán vào ô Bot Token ở bước 2 rồi bấm Nối.</p>
    <p><b>Chỉ có máy này.</b> Mở bot vừa tạo, bấm START. Rồi bấm Xem Chat ID: trang mới hiện một đoạn chữ, chép dãy số ngay sau <code>"chat":{"id":</code> và dán vào ô dưới.</p>
    <p>${username ? `<a class="btn light sm" href="tg://resolve?domain=${encodeURIComponent(username)}&start=cuibap">Mở bot của tôi</a> ` : ''}<a class="btn light sm" target="_blank" rel="noopener noreferrer" href="${esc(botUrl(token, 'getUpdates?offset=-1'))}">Xem Chat ID</a></p>
    <div class="tg-token"><input id="tg-id" inputmode="numeric" autocomplete="off" aria-label="Chat ID" placeholder="Ví dụ: 555666777"><button id="tg-id-ok" type="button" class="btn">Nối bằng số này</button></div>`, 'info');
  const box = $('tg-id'), use = () => { const id = readChatId(box.value); if (id) void finishConnect(token, { id, name: '' }); else box.focus(); };
  box.addEventListener('paste', (event) => { const id = readChatId(event.clipboardData?.getData('text') || ''); if (id) { event.preventDefault(); box.value = id; } });
  box.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); use(); } }); $('tg-id-ok').onclick = use;
}
$('tg-more').onclick = async () => {
  tgNear('tg-tools'); $('tg-more').disabled = true; tgSay('Đang nhờ bot gửi dòng mã…'); const r = await msg('TELEGRAM_PAIR').catch(() => null); $('tg-more').disabled = false;
  if (r?.ok) tgSay('Bot vừa gửi cho bạn một tin có dòng mã. Ở iPad hoặc máy kia: mở tin đó trong Telegram, chạm dòng mã để chép, vào Cấu hình, mục Telegram, dán vào ô Bot Token rồi bấm <b>Nối Telegram</b>.', 'ok'); else tgProblem(r);
};
$('tg-connect').onclick = async () => {
  tgNear('tg-steps');
  if (waitingFor) { stopWaiting(); tgSay('Đã thôi chờ. Bấm Nối Telegram khi sẵn sàng.'); return; }
  const typed = $('telegramBotToken').value.trim();
  if (!typed) { tgSay('Dán <b>Bot Token</b> vào ô ở bước 2 trước đã.', 'warn'); $('telegramBotToken').focus(); return; }
  if (link?.token !== typed) { link = null; takeLink(typed); }                                       // dán bằng gợi ý của bàn phím thì không có sự kiện paste
  const token = link?.token || typed; $('tg-connect').disabled = true;
  if (link?.chatId) { tgSay('Đang gửi một tin chào…'); await finishConnect(token, { id: link.chatId, name: '' }); $('tg-connect').disabled = false; return; }     // dòng mã từ máy đã nối: đủ cả hai số
  tgSay('Đang hỏi Telegram…');
  const who = await msg('TELEGRAM_CHECK', { token }).catch((error) => ({ ok: false, message: String(error.message || error) }));
  $('tg-connect').disabled = false;
  if (who?.blind) { askChatId(token, link?.username); return; }
  if (!who?.ok) { tgProblem(who); return; }
  // Trên iPad, sang ứng dụng Telegram một lúc là Safari có thể nạp lại trang: ghi token ngay để khỏi dán lại. Đang nối bot khác thì chưa ghi, kẻo đứt đường đang dùng.
  if (!linked) void msg('UPDATE_SETTINGS', { telegramBotToken: token }).catch(() => {});
  const code = `cb${[...crypto.getRandomValues(new Uint8Array(6))].map((one) => one.toString(16).padStart(2, '0')).join('')}`;
  $('tg-open').href = `tg://resolve?domain=${encodeURIComponent(who.username)}&start=${code}`; $('tg-open-row').hidden = false;
  const mine = waitingFor = Date.now(); $('tg-connect').textContent = 'Thôi chờ';
  const intro = `Đã nhận ra bot <b>${esc(who.botName)}</b>. Bấm <b>Mở bot của tôi</b> rồi bấm <b>START</b> trong Telegram. Dùng Telegram ở máy khác thì tìm đúng tên bot, bấm START hoặc nhắn một chữ. Phần mềm đang chờ…`; tgSay(intro); let offered = '';
  // Sang Telegram hơn ba phút mới quay lại thì trang vừa thức dậy đã quá giờ: vẫn phải nhìn một lần cuối, vì START có khi đã bấm rồi.
  for (let late = false; waitingFor === mine && !late;) {
    late = Date.now() - mine > 180_000;
    const found = await msg('TELEGRAM_DETECT_CHAT', { token }).catch(() => null);
    if (waitingFor !== mine) return;
    const me = found?.chats?.find((chat) => chat.start === code), seen = (found?.chats || []).map((chat) => chat.id).join();
    if (me) { stopWaiting(); $('tgMsg').onclick = null; await finishConnect(token, me); return; }
    if (found?.ok) { if (seen !== offered) { offered = seen; offerChats(token, found.chats, intro); } } else if (found && !found.empty) { stopWaiting(); tgProblem(found); return; }
    if (!late) await pause(2500);
  }
  if (waitingFor === mine) { stopWaiting(); tgSay(`Chờ ba phút chưa thấy ai bấm START ở ${esc(who.botName)}. Mở đúng bot đó, bấm START, rồi bấm Nối Telegram lần nữa.`, 'warn'); }
};
window.addEventListener('pagehide', stopWaiting);
$('tg-again').onclick = () => { $('tg-steps').dataset.open = '1'; $('tg-steps').hidden = false; $('tg-again').hidden = true; $('telegramBotToken').focus(); };

/** Nhóm (số âm) thì điền vào ô nhóm khi đã có chat riêng, khỏi chép tay dãy số; còn lại điền vào ô chat riêng rồi gửi thử. */
function fillChat({ id, name }) {
  const own = $('telegramChatId').value.trim(), group = String(id).startsWith('-') && own && own !== String(id); $(group ? 'telegramGroupChatId' : 'telegramChatId').value = id;
  return tgSay(group ? `<p>Đã điền Chat ID của nhóm <b>${esc(name)}</b>.</p><p><button class="btn sm" type="submit">Lưu cấu hình</button></p>` : `Đã điền Chat ID <b>${esc(id)}</b> (${esc(name)}). Bấm <b>Gửi thử</b>, nhận được tin thì bấm <b>Lưu cấu hình</b>.`, 'ok');
}
/** Dò Chat ID cho người muốn điền tay, hoặc vừa thêm bot vào nhóm: đọc các cuộc trò chuyện gần đây của bot. */
$('telegramDetect').onclick = async () => {
  tgNear('telegramDetect'); const token = $('telegramBotToken').value.trim();
  if (!token) return tgSay('Dán <b>Bot Token</b> trước đã.', 'error');
  tgSay('Đang hỏi Telegram…');
  const r = await msg('TELEGRAM_DETECT_CHAT', { token });
  if (r?.blind) return askChatId(token, link?.username);
  if (!r?.ok) return tgProblem(r);
  if (r.chats.length === 1) return fillChat(r.chats[0]);
  tgSay(`<p>Bot ${esc(r.botName)} thấy ${r.chats.length} cuộc trò chuyện, chọn nơi muốn nhận tin:</p><p>${r.chats.map((c) => `<button type="button" class="btn light sm pick" data-id="${esc(c.id)}">${esc(c.name)} · ${esc(c.id)}</button>`).join(' ')}</p>`);
  $('tgMsg').querySelectorAll('.pick').forEach((b) => b.addEventListener('click', () => fillChat(r.chats.find((c) => String(c.id) === b.dataset.id))));
  return undefined;
};

$('telegramTest').onclick = async () => {
  tgNear('telegramTest'); const cfg = { telegramBotToken: $('telegramBotToken').value.trim(), telegramChatId: $('telegramChatId').value.trim() };
  if (!cfg.telegramBotToken || !cfg.telegramChatId) return tgSay('Cần có cả <b>Bot Token</b> và <b>Chat ID</b> trước khi gửi thử.', 'error');
  tgSay('Đang gửi…');
  const r = await msg('TELEGRAM_TEST', cfg);
  if (r?.ok) tgSay(r.blind ? esc(r.message) : 'Đã gửi. Mở Telegram xem thử. Thấy tin rồi thì bật <b>Tự nhắn vào Telegram</b> và bấm <b>Lưu cấu hình</b>.', 'ok'); else tgProblem(r);
  loadLog();
  return undefined;
};
$('tg-check').onclick = async () => {
  tgNear('tg-tools'); $('tg-check').disabled = true; tgSay('Đang thử đường tới Telegram…'); const from = performance.now(), r = await msg('TELEGRAM_CHECK', { token: $('telegramBotToken').value.trim() }).catch(() => null); $('tg-check').disabled = false;
  if (r?.ok) tgSay(`Thông. Telegram trả lời sau ${(Math.max(0.1, (performance.now() - from) / 1000)).toFixed(1).replace('.', ',')} giây${r.botName ? `, bot là <b>${esc(r.botName)}</b>` : ''}.${linked ? '' : ' Làm ba bước bên dưới để nối.'}`, 'ok');
  else if (r?.blind) tgSay(`Thông, máy này gửi được tin cho Telegram. Safari không cho đọc câu trả lời${linked ? ', nên phần mềm không biết tin đã tới hay chưa.' : ', nên lúc nối có thêm một bước lấy Chat ID. Bấm Nối, phần mềm chỉ từng bước.'}`, 'ok');
  else if (r?.answered) tgSay(`Máy này tới được Telegram. ${esc(r.message)}`, 'warn'); else tgProblem(r);
};

async function loadLog() {
  const r = await msg('TELEGRAM_LOG');
  const log = (r && r.log) || [];
  if (!log.length) { $('tgLog').textContent = 'Chưa gửi lần nào.'; return; }
  const kind = KIND_LABEL, nameOf = (value) => (/-nhom$/.test(value || '') ? `${kind[value.slice(0, -5)] || value.slice(0, -5)}, bản cho nhóm` : kind[value] || value || '');
  $('tgLog').innerHTML = log.slice(0, 8).map((e) => {
    const t = new Date(e.at);
    return `<div>${e.ok ? 'Đã gửi' : 'Chưa gửi'} · ${esc(t.toLocaleString('vi-VN'))} · ${esc(nameOf(e.kind))}
      — ${esc(e.message || '')}</div>`;
  }).join('');
}
$('tgRefresh').onclick = () => { loadLog(); void loadTelegramState(); };

load();
void loadTelegramState();
/*
 * Trang khác dẫn tới đúng mục Telegram. Trong lúc trang nạp, các ô ở trên còn nở ra; Safari không tự bù nên cuộn một lần là trôi mất nửa màn hình. Vì vậy cứ chiều cao đổi thì đưa
 * mục này về lại đầu màn hình, trong năm giây đầu. Người dùng chạm vào trang là thôi ngay.
 */
if (location.hash === '#telegram') {
  const watch = new ResizeObserver(() => $('telegram').scrollIntoView({ block: 'start', behavior: 'instant' })), touches = ['pointerdown', 'touchstart', 'wheel', 'keydown'];
  const stop = () => { watch.disconnect(); for (const kind of touches) window.removeEventListener(kind, stop, true); };
  for (const kind of touches) window.addEventListener(kind, stop, { capture: true, passive: true });
  watch.observe(document.querySelector('main')); setTimeout(stop, 5000);
}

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
