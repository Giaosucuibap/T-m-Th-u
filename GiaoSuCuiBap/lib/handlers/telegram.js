/* ============================================================================
 *  LỆNH MẢNG TELEGRAM (4.29.0): nối bot, gửi kết quả đang xem, đặt lịch tự tìm từ kết quả đang xem, nhận câu hỏi từ Telegram.
 *  Phần gửi ở lib/runtime-telegram.js, phần nghe ở lib/runtime-bot.js, phần soạn chữ ở lib/telegram-cards.js.
 * ========================================================================== */
import { listMessages, sideGroups, countText, clockText, esc, provinceShort, placedText, plainText } from '../telegram-cards.js';
import { phrasesText } from '../discover.js';
import { SIDE_LABEL, PACK_LABEL } from '../packages.js';
import { FOLLOW_HUNT_ID, normalizeTime } from '../hunts.js';
import { pairText } from '../telegram-link.js';

/** Trong tin nhắn hiện tối đa chừng này gói mỗi nhóm; nhiều hơn thì kèm tệp Excel có đủ. */
export const SEND_EACH = 10;
/** Đoạn chữ để chia sẻ, chép dán phải nằm gọn trong một tin nhắn (Telegram nhận 4.096 ký tự). */
export const SHARE_MAX = 3_500;

export function telegramHandlers({ readSettings, readHunts, telegram, bot, hunts, exporter, saveSettings, now = Date.now }) {
  const configured = (s) => Boolean(String(s.telegramBotToken || '').trim() && String(s.telegramChatId || '').trim());
  const NEEDS = 'Chưa nối Telegram. Mở Cấu hình, mục Telegram, làm ba bước là xong.';

  /** Đúng danh sách đang hiện trên màn hình: cùng bộ lọc, cùng thứ tự. */
  async function shown(view) {
    const { job, data } = await exporter.shownDiscover(); if (!job || data?.id !== job.id) return { ok: false, message: 'Chưa có kết quả tìm để gửi.' };
    const packs = await exporter.withNeeds(exporter.shownPacks({ job, data }, view)); return packs.length ? { ok: true, job, data, packs } : { ok: false, message: 'Không có gói nào trong danh sách đang hiện.' };
  }
  function compose({ job, packs }, view, { each = SEND_EACH, foot = '' } = {}) {
    const c = job.criteria || {}, code = c.notice || c.code, filters = [view.stage ? PACK_LABEL[view.stage] : view.side ? SIDE_LABEL[view.side] : '', view.owner, view.local, view.year ? `năm ${view.year}` : '', view.winner ? `${view.winner} trúng` : '', view.text ? `có “${view.text}”` : ''].filter(Boolean);
    return listMessages({ title: `🔎 <b>${esc(code ? `Mã ${code}` : placedText(phrasesText(c), c.province))}</b>`, now: now(), groups: sideGroups(packs, each),
      lines: [countText(packs), filters.length ? `Đang lọc: ${esc(filters.join(', '))}` : '', `<i>Lấy từ e-GP lúc ${clockText(job.finishedAt || job.startedAt)}</i>`],
      foot: [job.partial ? '⚠️ Lượt tìm này lấy chưa hết, có thể còn sót.' : '', foot].filter(Boolean) });
  }
  /**
   * Cùng danh sách đó thành chữ thường, để người dùng tự gửi qua bảng chia sẻ của iPad hoặc chép dán. Không cần bot, không gọi tới api.telegram.org: mạng chặn Telegram thì phần mềm
   * hết cách, còn ứng dụng Telegram trên máy có khi vẫn chạy bằng proxy riêng của nó.
   */
  async function shareText(view = {}) {
    const list = await shown(view); if (!list.ok) return list;
    for (let each = SEND_EACH; ; each--) { const text = plainText(compose(list, view, { each }).join('\n\n')); if (text.length <= SHARE_MAX || each === 1) return { ok: true, count: list.packs.length, text }; }
  }
  async function sendShown(view = {}) {
    const s = await readSettings(); if (!configured(s)) return { ok: false, needsSetup: true, message: NEEDS };
    const list = await shown(view); if (!list.ok) return list; const { job, packs } = list, c = job.criteria || {};
    const more = packs.length > SEND_EACH * 2 || ['chua', 'da', ''].some((side) => packs.filter((pack) => pack.side === side).length > SEND_EACH);
    const parts = compose(list, view, { foot: more ? 'Đủ danh sách nằm trong tệp Excel gửi kèm.' : '' });
    // Người dùng tự bấm nên gửi kể cả khi công tắc gửi tự động đang tắt. Mạng hỏng thì giữ lại gửi sau, trừ khi công tắc đang tắt.
    const sent = await telegram.sendTelegram({ ...s, telegramEnabled: true }, parts, { kind: 'results', queue: Boolean(s.telegramEnabled) });
    if (!sent.ok) return { ok: false, message: sent.message, queued: Boolean(sent.queued), reason: sent.reason || '' };
    if (more) {
      const file = exporter.packagesFile({ packs, criteria: c, view, coverage: exporter.coverageText(job), job }), doc = await telegram.sendTelegramDocument(s, { ...file, caption: `${packs.length} gói thầu, kèm mặt bằng giá trúng` }, { kind: 'results' });
      if (!doc.ok) return { ok: true, count: packs.length, blind: Boolean(sent.blind), message: `Đã gửi ${packs.length} gói, nhưng tệp Excel chưa gửi được: ${doc.message}` };
    }
    return { ok: true, count: packs.length, blind: Boolean(sent.blind),
      message: `${sent.blind ? 'Đã chuyển' : 'Đã gửi'} ${packs.length} gói ${sent.blind ? 'sang' : 'vào'} Telegram${more ? ', kèm tệp Excel' : ''}.${sent.blind ? ' Safari không cho đọc câu trả lời của Telegram, nên mở Telegram xem cho chắc.' : ''}` };
  }

  /** "Tự tìm mỗi ngày" ngay trên kết quả đang xem: tạo bộ săn, ghi sẵn sổ để lần chạy đầu chỉ báo cái mới. */
  async function daily({ times = '06:30', onlyOpen = false, firms, name = '', minPrice, maxPrice } = {}) {
    const { job, data } = await exporter.shownDiscover(), c = job?.criteria; if (!c?.phrases?.length || data?.id !== job.id) return { ok: false, message: 'Tìm một lượt theo từ gợi ý rồi mới đặt lịch được.' };
    const place = provinceShort(c.province) || 'cả nước', s = await readSettings(), words = c.phrases.join(', '), side = onlyOpen ? 'chua' : '';
    const twin = (await readHunts()).find((hunt) => hunt.kind === 'words' && hunt.criteria.keyword === words && hunt.criteria.province === (c.province || '') && hunt.criteria.category === (c.category || ''));
    const reply = await hunts.save({ id: twin?.id || '', name: name || twin?.name || `${words} · ${place}`.slice(0, 70), kind: 'words', enabled: true, telegram: true, telegramChatId: twin?.telegramChatId || '', times, firms: typeof firms === 'boolean' ? firms : twin?.firms,
      criteria: { keyword: words, province: c.province || '', category: c.category || '', days: c.days || 0, side, minPrice: minPrice ?? c.view?.minPrice ?? 0, maxPrice: maxPrice ?? c.view?.maxPrice ?? 0 } });
    if (!reply?.ok) return reply;
    if (!twin && !job.partial && c.results !== false) await hunts.prime(reply.hunts[0].id, exporter.shownPacks({ job, data }, {}));
    const [hunt] = reply.hunts;
    return { ok: true, hunt, updated: Boolean(twin), telegram: Boolean(configured(s) && s.telegramEnabled), message: `${twin ? 'Đã cập nhật' : 'Đã đặt'}: mỗi ngày lúc ${hunt.times.join(', ')} tự tìm ${placedText(`“${words}”`, c.province)}.` };
  }

  /** Bật, tắt việc tự kiểm tra các gói đang theo dõi theo giờ. */
  async function followDaily({ on = true, times = '07:00' } = {}) {
    if (!on) { const reply = await hunts.remove(FOLLOW_HUNT_ID); return { ok: Boolean(reply?.ok), message: 'Đã thôi tự kiểm tra các gói đang theo dõi.' }; }
    const s = await readSettings(), reply = await hunts.save({ id: FOLLOW_HUNT_ID, name: 'Các gói đang theo dõi', kind: 'follow', enabled: true, telegram: true, times });
    if (reply?.ok && s.telegramFollowNews === false) await saveSettings({ telegramFollowNews: true });
    return reply?.ok ? { ok: true, hunt: reply.hunts[0], telegram: Boolean(configured(s) && s.telegramEnabled), message: `Đã đặt: tự kiểm tra lúc ${reply.hunts[0].times.join(', ')} mỗi ngày.` } : reply;
  }

  /** Nối Telegram: hỏi bot là ai, và máy này có tới được Telegram không. Chưa có bot thì chỉ thử đường truyền. */
  async function check({ token = '' } = {}) {
    const s = await readSettings(), given = String(token || '').trim(), use = /^•*$/.test(given) ? s.telegramBotToken : given;
    return use ? telegram.telegramWho(use) : telegram.telegramPath();
  }
  /** Nối thêm máy: bot gửi cho chính người dùng một dòng có đủ token và Chat ID để dán sang máy kia. Chỉ gửi vào chat riêng, không ghi sổ chờ, không bao giờ vào nhóm. */
  async function pair() {
    const s = await readSettings(), chatId = String(s.telegramChatId || '').trim(); if (!configured(s)) return { ok: false, needsSetup: true, message: NEEDS };
    if (!/^\d+$/.test(chatId)) return { ok: false, message: 'Nơi nhận tin đang là một nhóm. Gửi dòng mã vào đó thì cả nhóm đều thấy, nên phần mềm không gửi. Nối lại với chat riêng của bạn trước.' };
    const sent = await telegram.sendTelegram(s, pairText({ token: String(s.telegramBotToken).trim(), chatId }), { force: true, kind: 'pair' });
    return sent.ok ? { ok: true } : { ok: false, message: sent.message, reason: sent.reason || '' };
  }
  /** Dò Chat ID. Vòng nghe của bot (nếu đang bật) phải dừng trong lúc dò, không thì hai bên tranh nhau đọc tin; tin nó đã đọc thì lấy từ sổ của nó. */
  async function detect({ token = '' } = {}) {
    const s = await readSettings(), given = String(token || '').trim(), use = /^•*$/.test(given) ? s.telegramBotToken : given, own = use === s.telegramBotToken;
    await bot.halt();
    try {
      const found = await telegram.telegramDetectChatId(use); if (!own || (!found.ok && !found.empty)) return found;
      const known = (await bot.status()).chats, chats = [...new Map([...(found.chats || []), ...known].map((chat) => [chat.id, chat])).values()];
      return chats.length ? { ok: true, botName: found.botName, username: found.username, chats } : found;
    } finally { void bot.sync(); }
  }
  /** Mọi điều các trang cần biết về Telegram trong một lần hỏi. */
  async function status() {
    const s = await readSettings(), [box, listening, list] = await Promise.all([telegram.outboxStatus(), bot.status(), readHunts()]);
    const follow = list.find((hunt) => hunt.kind === 'follow');
    return { ok: true, configured: configured(s), enabled: Boolean(s.telegramEnabled), readOnly: Boolean(s.readOnlyMode), outbox: box, bot: { ...listening, chats: undefined }, hunts: list.filter((hunt) => hunt.enabled && hunt.telegram).length, followDaily: follow?.enabled ? { times: follow.times, lastRunAt: follow.lastRunAt, lastMessage: follow.lastMessage } : null };
  }
  return {
    TELEGRAM_CHECK: check, TELEGRAM_PAIR: pair, TELEGRAM_DETECT_CHAT: detect, TELEGRAM_STATUS: status, TELEGRAM_FLUSH: () => telegram.flush({ all: true }), CLEAR_TELEGRAM_OUTBOX: async () => { await telegram.clearOutbox(); return { ok: true }; },
    DISCOVER_TO_TELEGRAM: sendShown, DISCOVER_SHARE_TEXT: shareText, SAVE_DISCOVER_DAILY: daily, SAVE_FOLLOW_DAILY: (payload = {}) => followDaily({ ...payload, times: String(payload.times || '').split(/[,;\s]+/).map(normalizeTime).filter(Boolean).join(',') || '07:00' })
  };
}
