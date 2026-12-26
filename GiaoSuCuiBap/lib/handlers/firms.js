/* ============================================================================
 *  LỆNH MẢNG NĂNG LỰC NHÀ THẦU (4.30.0): dữ liệu cho màn hình, đọc hồ sơ, gửi Telegram, chép đi chỗ khác, xuất Excel.
 *  Tính ở lib/firms.js, sổ ở lib/runtime-firms.js, soạn chữ ở lib/firms-cards.js.
 * ========================================================================== */
import { sortFirms, filterFirms } from '../firms.js';
import { firmsMessages } from '../firms-cards.js';
import { plainText } from '../telegram-cards.js';
import { compileKeyword } from '../keyword-any.js';
import { normalizeTaxCodeForEgp } from '../kqlcnt.js';
import { SHARE_MAX } from './telegram.js';

/** Trong tin nhắn hiện tối đa chừng này nhà thầu; nhiều hơn thì kèm tệp Excel có đủ. */
export const FIRMS_EACH = 10;

export function firmHandlers({ firms, shown, readSettings, saveSettings, telegram, exporter }) {
  const configured = (s) => Boolean(String(s.telegramBotToken || '').trim() && String(s.telegramChatId || '').trim());
  /** Đúng danh sách đang hiện: cùng cỡ gói, cùng bộ lọc, cùng cách xếp. */
  async function listed(view = {}) {
    const { job, packs } = await shown(); if (!job) return { ok: false, message: 'Chưa có kết quả tìm để đánh giá.' };
    const text = String(view.text || '').trim(), all = { ...(await firms.assess({ packs, criteria: job.criteria }, view)), title: String(view.title || '').replace(/\s+/g, ' ').trim().slice(0, 240) };
    const list = sortFirms(filterFirms(all.firms, { fit: view.fit || '', trade: view.trade || '', like: Boolean(view.like), codes: Array.isArray(view.codes) ? view.codes.map(String) : [], matches: text ? compileKeyword(text, { live: true }) : null }), view.sort || 'score');
    return list.length ? { ok: true, job, all, list } : { ok: false, message: 'Không có nhà thầu nào trong danh sách đang hiện.' };
  }
  const compose = ({ job, all, list }, view, more = {}) => firmsMessages(all, list, { province: job.criteria?.province || '', sort: view.sort || 'score', each: FIRMS_EACH, ...more });
  async function shareText(view = {}) {
    const now = await listed(view); if (!now.ok) return now;
    for (let each = FIRMS_EACH; ; each--) { const text = plainText(compose(now, view, { each }).join('\n\n')); if (text.length <= SHARE_MAX || each === 1) return { ok: true, count: now.list.length, text }; }
  }
  async function sendShown(view = {}) {
    const s = await readSettings(); if (!configured(s)) return { ok: false, needsSetup: true, message: 'Chưa nối Telegram. Mở Cấu hình, mục Telegram, làm ba bước là xong.' };
    const now = await listed(view); if (!now.ok) return now;
    // Người dùng tự bấm nên gửi kể cả khi công tắc gửi tự động đang tắt.
    const sent = await telegram.sendTelegram({ ...s, telegramEnabled: true }, compose(now, view, { foot: 'Danh sách gói dẫn chứng nằm trong tệp Excel gửi kèm.' }), { kind: 'results', queue: Boolean(s.telegramEnabled) });
    if (!sent.ok) return { ok: false, message: sent.message, queued: Boolean(sent.queued), reason: sent.reason || '' };
    const doc = await telegram.sendTelegramDocument(s, { ...exporter.firmsFile({ all: now.all, list: now.list, job: now.job }), caption: `Năng lực ${now.list.length} nhà thầu, kèm từng gói dẫn chứng` }, { kind: 'results' });
    return { ok: true, count: now.list.length, blind: Boolean(sent.blind), message: `${sent.blind ? 'Đã chuyển' : 'Đã gửi'} bảng năng lực ${now.list.length} nhà thầu ${sent.blind ? 'sang' : 'vào'} Telegram${doc.ok ? ', kèm tệp Excel' : `, nhưng tệp Excel chưa gửi được: ${doc.message}`}.${sent.blind ? ' Safari không cho đọc câu trả lời của Telegram, nên mở Telegram xem cho chắc.' : ''}` };
  }
  async function excel(view = {}) { const now = await listed(view); if (!now.ok) return now; await exporter.exportFirmsXlsx({ all: now.all, list: now.list, job: now.job }); return { ok: true }; }
  /** Khai mã số thuế công ty mình ngay trong bảng năng lực. Chỉ đổi đúng ô đó, các mục khác của hồ sơ năng lực giữ nguyên. */
  async function saveOwnTax({ taxCode = '' } = {}) {
    const code = normalizeTaxCodeForEgp(taxCode); if (!code) return { ok: false, field: 'taxCode', message: 'Mã số thuế phải có 10 chữ số.' };
    const { capability = {} } = await readSettings(); await saveSettings({ capability: { ...capability, taxCode: code } });
    return { ok: true, taxCode: code };
  }
  return { GET_FIRMS: (payload) => firms.view(payload), SAVE_OWN_TAX: saveOwnTax, READ_FIRMS: (payload) => firms.start(payload), FIRMS_TO_TELEGRAM: sendShown, FIRMS_SHARE_TEXT: shareText, EXPORT_FIRMS_XLSX: excel };
}
