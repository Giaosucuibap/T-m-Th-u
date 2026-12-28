/* ============================================================================
 *  NHẮN CHO BOT ĐỂ TÌM (4.29.0) — phần chạy ở nền
 *
 *  Người dùng đứng ở công trường, nhắn "kè suối Đạ Hàm" vào Telegram; máy đang bật phần mềm nhận câu đó, tìm trên e-GP rồi nhắn lại danh sách gói.
 *
 *  Không có máy chủ nào ở giữa. Máy này hỏi Telegram "có tin mới không" bằng getUpdates kiểu chờ dài: mỗi câu hỏi Telegram giữ tối đa 25 giây, có tin là trả
 *  ngay. Phải dưới 30 giây vì Chrome dừng phần nền khi một lần tải quá 30 giây chưa có trả lời; mỗi vòng có đọc bộ nhớ nên Chrome tính lại giờ nghỉ, và một
 *  báo thức mỗi phút gọi lại nếu phần nền vẫn bị tắt.
 *
 *  Bốn điều bắt buộc:
 *    · Mặc định TẮT. Telegram chỉ giao mỗi tin cho MỘT nơi nhận: hai máy cùng bật là tranh nhau.
 *    · Chỉ trả lời chat riêng và nhóm đã khai trong Cấu hình. Người lạ nhắn cho bot thì bỏ qua, không trả lời gì.
 *    · Câu hỏi được ghi sổ trước khi báo với Telegram là đã nhận: tắt máy giữa chừng thì mở lại vẫn trả lời.
 *    · Người đang ngồi trước máy bấm tìm thì câu hỏi từ Telegram nhường, chờ xong mới chạy.
 *
 *  4.33.0 — XIN TỆP BÁO CÁO ĐÁNH GIÁ: nhắn "/baocao IB…" hoặc bấm 📄 kèm số dưới một gói đã có kết quả. Máy tính đang nghe tải tệp về thư mục HoSo, đọc tệp từ Agent của e-GP
 *  rồi gửi vào đúng chat đó (lib/runtime-reports.js). Chỉ máy tính làm được: e-GP phát tệp qua Agent chạy trên Windows.
 * ========================================================================== */
import { readMessage, scopeOf, helpText, isLinkCode, linkText, BOT_COMMANDS, HELLO_TEXT, EMPTY_TEXT, EMPTY_FIRMS_TEXT, UNKNOWN_TEXT, EMPTY_REPORT_TEXT, REPORT_NEEDS_PC_TEXT } from './bot-ask.js';
import { firmsMessages } from './firms-cards.js';
import { FIRMS_PER_RUN } from './firms.js';
import { esc, provinceShort, placedText, tellsWhat, packCard, joinBlocks, numbered, followCard, countText, clockText, plainText } from './telegram-cards.js';
import { filterPackages, sortPackages, SIDE_LABEL, titlesOf } from './packages.js';
import { followNews, liveFollows, stageNow } from './follow.js';
import { huntLabel } from './hunts.js';
import { phrasesText, heardFrom } from './discover.js';
import { safeChatId } from './channels.js';
import { chatOf } from './runtime-telegram.js';

export const LISTEN_ALARM = 'gscb-telegram-listen', BOT_KEY = 'telegramBot', SESSIONS_KEY = 'telegramBotSessions';
export const POLL_SECONDS = 25, PAGE = 5, SESSIONS_KEPT = 6, PACKS_KEPT = 60;
/** Hỏi về nhà thầu thì tìm trong 5 năm, bằng khoảng E-HSMT hỏi hợp đồng tương tự; một tin kể chừng này nhà thầu, nhớ chừng này gói đã có kết quả. */
const FIRM_DAYS = 1825, FIRMS_EACH = 6, AWARDS_KEPT = 150;
const ASKS_MAX = 6, STALE_MS = 12 * 3_600_000, LATE_MS = 10 * 60_000, CHATS_KEPT = 12, BUSY_WAIT_MS = 5_000;
const vn = (n) => Number(n || 0).toLocaleString('vi-VN');
/** Mã thông báo mời thầu trần của một gói (bỏ đuôi phiên bản "-01" nếu có). */
const noticeOf = (pack) => String(pack?.notifyNo || '').toUpperCase().match(/IB\d{6,}/)?.[0] || '';
/** Gói đã có kết quả và có đường dẫn trang kết quả: xin được tệp báo cáo đánh giá. */
const awarded = (pack) => pack?.stage === 'DONE' && Boolean(pack.url) && Boolean(noticeOf(pack));
/** Đúng những gì việc lấy báo cáo cần ở một gói. Tên là tên người dùng nhớ: tên gói chung chung ("Gói thầu số 04: Thi công xây dựng") thì lấy tên dự án, như trên thẻ gói. */
const reportOf = (pack) => ({ no: noticeOf(pack), url: pack.url || '', name: titlesOf(pack).title || pack.name || '', investor: pack.investor || '', winner: pack.winner || '', winningPrice: pack.winningPrice ?? null, awardDate: pack.awardDate || '' });
/** Đúng các trường thẻ gói, nút Theo dõi và tệp Excel cần. Bản đầy đủ nặng gấp mấy lần. */
function trimPack(pack) {
  const { id, name, project, siblings, investor, owner, location, local, planNo, planVersion, planSource, decisionDate, notifyNo, url, stage, side, sure, priceHow, opened, price, winner, winningPrice, cut, bidders, closeDate, publicDate, awardDate, date, years, aside, unknownPlace, guessPlace, fromStore } = pack, r = pack.relevance || {};
  return { id, name, project, siblings, investor, owner, location, local, planNo, planVersion, planSource, decisionDate, notifyNo, url, stage, side, sure, priceHow, opened, price, winner, winningPrice, cut, bidders, closeDate, publicDate, awardDate, date, years, aside, unknownPlace, guessPlace, fromStore,
    tender: pack.tender ? { version: pack.tender.version, step: pack.tender.step } : null, relevance: { tier: r.tier, share: r.share, phrase: r.phrase, ...(r.missing ? { missing: r.missing.slice(0, 3) } : {}), ...(r.accents ? { accents: r.accents } : {}), ...(r.local ? { local: true } : {}) } };
}

/**
 * @param {{local:object, readSettings:()=>Promise<object>, telegram:object, alarms:object, discover:{start:Function,cancel:Function}, follows:object, hunts:{list:Function,run:Function,save:Function,prime:Function},
 *   bulletin:()=>Promise<string>, excel:(input:object)=>object, assess?:(input:object, view:object)=>Promise<object>, firmsExcel?:(input:object)=>object, machine?:string, now?:()=>number}} deps
 *   assess, firmsExcel: đánh giá nhà thầu và tệp Excel của bảng đó (4.30.0, lib/runtime-firms.js)
 *   reports: {fetch, sendNow, known} tải báo cáo đánh giá về máy, gửi tệp vào Telegram, tra gói đã tải (4.33.0, lib/runtime-reports.js) · desktop: máy này là máy tính
 */
export function createBotRuntime({ local, readSettings, telegram, alarms, discover, follows, hunts, bulletin, excel, assess = null, firmsExcel = null, reports = null, desktop = true, machine = '', now = Date.now }) {
  /* ------------------------------------------------------------------ sổ của bot --- */
  const empty = () => ({ offset: 0, ready: false, username: '', asks: [], chats: [], status: { state: 'off', at: '', message: '' }, lastAsk: '' });
  const read = async () => { const raw = (await local.get({ [BOT_KEY]: null }))[BOT_KEY]; return { ...empty(), ...(raw && typeof raw === 'object' ? raw : {}), asks: Array.isArray(raw?.asks) ? raw.asks : [], chats: Array.isArray(raw?.chats) ? raw.chats : [] }; };
  let queue = Promise.resolve();
  const change = (fn, also = {}) => { const run = queue.then(async () => { const next = fn(await read()); await local.set({ ...also, [BOT_KEY]: next }); return next; }); queue = run.catch(() => {}); return run; };
  const sessions = async () => { const raw = (await local.get({ [SESSIONS_KEY]: [] }))[SESSIONS_KEY]; return Array.isArray(raw) ? raw : []; };
  const note = (state, message = '') => change((bot) => (bot.status.state === state && bot.status.message === message && state !== 'listening' ? bot : { ...bot, status: { state, at: new Date(now()).toISOString(), message: String(message).slice(0, 400) } }));

  const usable = (s) => Boolean(s?.telegramEnabled && s.telegramListen && !s.readOnlyMode && String(s.telegramBotToken || '').trim() && safeChatId(s.telegramChatId));
  const allowedChats = (s) => new Set([s.telegramChatId, s.telegramGroupChatId].map((id) => safeChatId(id)).filter(Boolean));
  const say = (s, ask, text, more = {}) => telegram.postTelegram(s, text, { chatId: ask.chat, kind: 'answer', ...(ask.group ? { replyTo: ask.msg } : {}), ...more });

  /* ------------------------------------------------------------------ vòng nghe --- */
  let loop = null, control = null, halted = false, wakeUp = null;
  /** Bắt đầu nghe, hoặc không làm gì nếu đang nghe rồi. Gọi lại bao nhiêu lần cũng được: báo thức mỗi phút, lúc khởi động, lúc vừa bật công tắc. */
  function listen() {
    if (!loop) { halted = false; loop = run().catch((error) => note('error', String(error?.message || error))).finally(() => { loop = null; control = null; }); }
    return loop;
  }
  /** Tắt công tắc, đổi token, hoặc trang Cấu hình cần đọc tin để dò Chat ID: dừng ngay cả khi đang chờ dài. */
  async function halt() { halted = true; control?.abort(); wakeUp?.(); await loop?.catch(() => {}); }
  async function sync() {
    const s = await readSettings();
    if (!usable(s)) { await alarms.clear(LISTEN_ALARM); await halt(); await note('off'); return { ok: true, on: false }; }
    await alarms.create(LISTEN_ALARM, { periodInMinutes: 1 }); void listen();
    return { ok: true, on: true };
  }
  async function run() {
    let fails = 0; const opened = now();
    for (;;) {
      const s = await readSettings();
      if (halted || !usable(s)) { if (!halted) await note('off'); return; }
      const token = String(s.telegramBotToken).trim(); let bot = await read();
      if (!bot.ready || bot.token !== mark(token)) { if (!(await begin(token, opened))) { fails++; if (await pause(fails)) continue; return; } bot = await read(); }
      void pump();
      control = new AbortController(); const asked = now();
      const out = await telegram.ask(token, 'getUpdates', { offset: bot.offset, limit: 30, timeout: POLL_SECONDS, allowed_updates: ['message', 'callback_query', 'my_chat_member', 'channel_post'] }, { timeoutMs: (POLL_SECONDS + 4) * 1000, signal: control.signal });
      if (halted) return;
      if (out.blind) { await note('unreadable', 'Trình duyệt này không cho phần mềm đọc tin gửi tới bot. Bật ở máy tính chạy Chrome thì nhận được.'); await alarms.clear(LISTEN_ALARM); return; }
      if (!out.ok) {
        fails++;
        await note(out.status === 409 ? 'conflict' : out.status === 401 || out.status === 404 ? 'bad-token' : out.reason || 'error', out.message);
        if (out.status === 401 || out.status === 404) { await alarms.clear(LISTEN_ALARM); return; }
        if (await pause(out.status === 409 ? Math.max(fails, 3) : fails, out.wait)) continue; return;
      }
      fails = 0;
      if (Array.isArray(out.result) && out.result.length) { await receive(out.result, s); continue; }
      if (now() - Date.parse(bot.status.at || 0) > 60_000 || bot.status.state !== 'listening') await note('listening');
      // Telegram giữ câu hỏi tới khi có tin hoặc hết giờ. Trả rỗng ngay lập tức là có gì không ổn: nghỉ một nhịp, đừng hỏi dồn.
      if (now() - asked < 1_000 && !(await pause(0))) return;
    }
  }
  const mark = (token) => token.slice(0, 12);
  /** Nghỉ rồi thử lại. Nghỉ lâu hơn 20 giây thì thoát vòng: báo thức mỗi phút sẽ gọi lại, khỏi giữ phần nền thức vô ích. Trả false khi đã thoát. */
  async function pause(fails, wait = 0) { const ms = Math.max(wait * 1000, Math.min(60_000, 2_000 * 2 ** Math.min(fails, 5))); if (ms > 20_000) return false; await new Promise((resolve) => { const nap = setTimeout(resolve, ms); wakeUp = () => { clearTimeout(nap); resolve(); }; }); wakeUp = null; return !halted; }
  /**
   * Lần đầu bật trên máy này (hoặc vừa đổi bot): bỏ qua các tin cũ, những câu nhắn lúc cài đặt không phải câu hỏi. Đặt luôn thực đơn lệnh.
   * Tin nhắn SAU lúc bật thì phải giữ, dù máy còn đang nối: mạng chậm mất vài giây, người dùng bật xong là nhắn thử ngay (giờ của tin tính theo giây chẵn nên nới hai giây).
   */
  async function begin(token, opened) {
    const me = await telegram.ask(token, 'getMe', {}, { timeoutMs: 15_000 });
    if (!me.ok || me.blind) { await note(me.blind ? 'unreadable' : me.reason || 'error', me.message); return false; }
    const last = await telegram.ask(token, 'getUpdates', { offset: -30, limit: 30, timeout: 0 });
    if (!last.ok) { await note(last.status === 409 ? 'conflict' : last.reason || 'error', last.message); return false; }
    const held = Array.isArray(last.result) ? last.result : [], fresh = held.find((update) => Number(update.message?.date) * 1000 >= opened - 2_000), id = fresh ? Number(fresh.update_id) - 1 : Number(held.at(-1)?.update_id);
    await telegram.ask(token, 'setMyCommands', { commands: BOT_COMMANDS });
    await change((bot) => ({ ...bot, ready: true, token: mark(token), username: me.result?.username || '', offset: Number.isFinite(id) ? id + 1 : bot.token === mark(token) ? bot.offset : 0, status: { state: 'listening', at: new Date(now()).toISOString(), message: '' } }));
    return true;
  }

  /* ------------------------------------------------------------------ nhận tin --- */
  async function receive(updates, s) {
    const allowed = allowedChats(s), bot = await read(), asks = [], chats = new Map(bot.chats.map((chat) => [chat.id, chat]));
    let offset = bot.offset;
    for (const update of updates) {
      offset = Math.max(offset, Number(update.update_id) + 1 || 0);
      const chat = chatOf(update); if (!chat) continue;
      chats.delete(chat.id); chats.set(chat.id, chat);
      if (!allowed.has(chat.id)) continue;
      try { const ask = await handle(update, chat, s, bot.username); if (ask) asks.push(ask); } catch (error) { await note('listening', `Có một tin không xử lý được: ${error?.message || error}`); }
    }
    // Ghi vị trí đã đọc cùng lúc với câu hỏi: chỉ khi cả hai đã nằm trong máy thì lần hỏi sau Telegram mới bỏ các tin này.
    await change((now0) => ({ ...now0, offset: Math.max(now0.offset, offset), chats: [...chats.values()].slice(-CHATS_KEPT), asks: [...now0.asks, ...asks].slice(-ASKS_MAX), ...(asks.length ? { lastAsk: new Date(now()).toISOString() } : {}), status: { state: 'listening', at: new Date(now()).toISOString(), message: '' } }));
    void pump();
  }
  /** Việc trả lời được ngay thì làm luôn; việc phải hỏi e-GP thì trả về một câu hỏi để xếp hàng. */
  async function handle(update, chat, s, username) {
    if (update.callback_query) return press(update.callback_query, chat, s);
    const message = update.message, text = message?.text || message?.caption; if (!text) return null;          // tin chuyển tiếp kèm ảnh thì chữ nằm ở phần chú thích
    const group = chat.type !== 'private', read0 = readMessage(text, { username, group }); if (!read0) return null;
    const ask = { chat: chat.id, group, msg: message.message_id, at: Number(message.date) * 1000 || now() };
    switch (read0.cmd) {
      case 'search': {
        if (!read0.words) { await say(s, ask, read0.firms ? EMPTY_FIRMS_TEXT : EMPTY_TEXT); return null; }
        if (now() - ask.at > STALE_MS) { await say(s, ask, `Câu hỏi “${esc(read0.words.slice(0, 80))}” gửi lúc ${clockText(ask.at)}, quá 12 giờ nên bỏ qua. Nhắn lại nếu vẫn cần.`); return null; }
        return { ...ask, id: `${update.update_id}`, words: read0.words, side: read0.side, stage: read0.stage, nation: read0.nation, ...(read0.firms ? { firms: true, target: read0.target } : {}) };
      }
      case 'reports': {
        if (!read0.code) { await say(s, ask, EMPTY_REPORT_TEXT); return null; }
        if (!reports || !desktop) { await say(s, ask, REPORT_NEEDS_PC_TEXT); return null; }
        if (now() - ask.at > STALE_MS) { await say(s, ask, `Lệnh xin báo cáo của ${esc(read0.code)} gửi lúc ${clockText(ask.at)}, quá 12 giờ nên bỏ qua. Nhắn lại nếu vẫn cần.`); return null; }
        return { ...ask, id: `${update.update_id}`, words: read0.code, side: '', stage: '', nation: true, report: { no: read0.code } };
      }
      case 'follows': await listFollows(s, ask); return null;
      case 'hunts': await listHunts(s, ask); return null;
      case 'today': await say(s, ask, await bulletin()); return null;
      case 'stop': { const stopped = await stop(chat.id); await say(s, ask, stopped ? 'Đã dừng lượt đang tìm.' : 'Không có lượt nào đang chạy.'); return null; }
      case 'help': await say(s, ask, isLinkCode(chat.start) ? linkText(chat.id) : helpText({ province: (await lastScope())?.province || '', machine })); return null;
      case 'hello': await say(s, ask, HELLO_TEXT); return null;
      default: await say(s, ask, UNKNOWN_TEXT); return null;
    }
  }
  const lastScope = async () => (await local.get({ discoverScope: null })).discoverScope;

  /* ------------------------------------------------------------------ xếp hàng tìm --- */
  let pumping = null, timer = 0;
  const later = (ms = BUSY_WAIT_MS) => { clearTimeout(timer); timer = setTimeout(() => { void pump(); }, ms); };
  function pump() { if (!pumping) pumping = next().catch((error) => note('listening', `Chưa chạy được câu hỏi: ${error?.message || error}`)).finally(() => { pumping = null; }); return pumping; }
  async function next() {
    const s = await readSettings(); if (!usable(s)) return;
    const [ask] = (await read()).asks; if (!ask) return;
    // `job`: lượt tìm của câu này đang chạy. Quá lâu mà không thấy kết quả thì coi như lượt đó đã mất (tắt máy giữa chừng), hỏi lại từ đầu.
    if (ask.job && now() - ask.began < 9 * 60_000) return;
    // Xin tệp báo cáo đánh giá: đã biết trang kết quả của gói (bấm 📄, gói có trong một câu trả lời gần đây, hoặc đã tải trước đó) thì lấy tệp luôn; chưa thì tìm gói theo mã trước.
    if (ask.report) { const found = ask.report.url ? ask.report : await findReport(ask); if (found) { await sendReport(s, { ...ask, report: found }); return; } }
    const scope = ask.follow || ask.read ? null : scopeOf(ask.words, { nation: ask.nation, last: await lastScope() });
    const aside = { kind: 'bot', id: ask.id, label: ask.words || 'gói đang theo dõi' };
    // Đọc hồ sơ nhà thầu: phần còn thiếu tính lại ngay lúc chạy, vì lượt trước có thể đã đọc được một nửa.
    const codes = ask.read ? await stillToRead(ask) : null;
    if (codes && !codes.length) { const session = (await sessions()).find((one) => one.id === ask.read); await drop(ask.id); if (session) await sendFirms(s, ask, session, { again: true }); later(50); return; }
    const reply = await discover.start(ask.read ? { firms: codes, focusTab: false, aside } : ask.follow ? { follow: true, focusTab: false, aside } : { words: ask.words, province: scope.province, category: scope.category, days: ask.firms ? FIRM_DAYS : scope.days, results: ask.side !== 'chua', focusTab: false, aside });
    if (reply.ok) {
      const late = now() - ask.at > LATE_MS ? ` (câu hỏi lúc ${clockText(ask.at)}, máy vừa mở lại)` : '';
      await change((bot) => ({ ...bot, asks: bot.asks.map((one) => (one.id === ask.id ? { ...one, job: reply.id, began: now(), borrowed: Boolean(scope?.borrowed) } : one)) }));
      if (!ask.told) void tellWaiting(s, ask, ask.follow ? 'Đang hỏi e-GP từng gói đang theo dõi, chờ chút.' : ask.read ? `Đang đọc hồ sơ trúng thầu của ${codes.length} nhà thầu trên e-GP, chờ chút.` : `Đang tìm${ask.firms ? ' các gói đã có kết quả của' : ''} “${esc(ask.words.slice(0, 120))}”${scope.province ? ` ở ${esc(provinceShort(scope.province))}` : ''} trên e-GP, chờ chút${late}.`);
      return;
    }
    if (reply.busy) {
      if (!ask.told) void tellWaiting(s, ask, 'Máy đang bận một lượt khác, xong là tìm ngay.');
      later(); return;
    }
    await say(s, ask, esc(reply.message || 'Chưa bắt đầu tìm được.')); await drop(ask.id); later(50);
  }

  /* ------------------------------------------------------------------ gửi tệp báo cáo đánh giá (4.33.0) --- */
  /** Gói của câu xin báo cáo, nếu máy đã biết trang kết quả của nó: trong các câu trả lời gần đây của chính chat này, hoặc trong sổ các báo cáo đã tải. */
  async function findReport(ask) {
    const no = ask.report.no, pack = (await sessions()).filter((one) => one.chat === ask.chat).reverse().flatMap((one) => one.packs || []).find((one) => noticeOf(one) === no && awarded(one));
    if (pack) return reportOf(pack);
    const saved = await Promise.resolve(reports?.known?.(no)).catch(() => null);
    return saved?.url ? { no, url: saved.url, name: saved.name || '', investor: saved.investor || '', winner: saved.winner || '', winningPrice: saved.winningPrice ?? null, awardDate: saved.awardDate || '' } : null;
  }
  /**
   * Tải các tệp của trang kết quả về máy tính rồi gửi vào chat đã hỏi. Tải về máy hỏng (Chrome hỏi chỗ lưu mà không ai ở máy) vẫn gửi; Agent tắt hoặc trang kết quả chưa có tệp thì thôi.
   * Máy khởi động lại giữa chừng thì làm lại từ đầu, không quá hai lần, kẻo một gói hỏng làm kẹt mọi câu hỏi sau.
   */
  async function sendReport(s, ask) {
    const r = ask.report, token = String(s.telegramBotToken).trim(), reply = ask.group ? { reply_parameters: { message_id: ask.msg, allow_sending_without_reply: true } } : {};
    if ((ask.tries || 0) >= 2) { await say(s, ask, `Chưa gửi được báo cáo của ${esc(r.no)}: máy khởi động lại giữa chừng hai lần. Nhắn lại nếu vẫn cần.`); await drop(ask.id); later(50); return; }
    await change((bot) => ({ ...bot, asks: bot.asks.map((one) => (one.id === ask.id ? { ...one, report: r, tries: (one.tries || 0) + 1, told: true } : one)) }));
    void telegram.ask(token, 'sendChatAction', { chat_id: ask.chat, action: 'upload_document' });
    const waitId = (await telegram.ask(token, 'sendMessage', { chat_id: ask.chat, text: `Đang lấy tệp kết quả của ${esc(r.no)} qua phần mềm hỗ trợ e-GP trên máy tính, tệp nặng thì mất vài phút.`, parse_mode: 'HTML', disable_notification: true, ...reply })).result?.message_id;
    const about = { notifyNo: r.no, detailUrl: r.url, name: r.name, investor: r.investor, winner: r.winner, winningPrice: r.winningPrice };
    let text;
    try {
      const saved = await reports.fetch({ ...about, awardDate: r.awardDate, telegram: false, unattended: true });
      if (!saved?.ok && (saved?.code === 'NO_FILES' || saved?.agentDown || saved?.code === 'NO_AGENT' || saved?.code === 'NO_PACK')) text = `⚠️ ${esc(saved.message)}`;
      else {
        const sent = await reports.sendNow({ ...about, chatId: ask.chat, ...(ask.group ? { replyTo: ask.msg } : {}) });
        const kept = saved?.ok ? `Tệp cũng nằm trên máy tính${saved.folder ? `, thư mục ${saved.folder}` : ''}.` : `Chưa lưu được vào máy tính: ${saved?.message || 'không rõ lý do'}`;
        text = sent?.ok ? `${sent.partial ? '⚠️' : '✅'} ${esc(sent.message)}\n<i>${esc(kept)}</i>` : `⚠️ ${esc(sent?.message || 'Chưa gửi được tệp vào Telegram.')}${saved?.ok ? `\n<i>${esc(kept)}</i>` : ''}`;
      }
    } catch (error) { text = `⚠️ Chưa gửi được báo cáo của ${esc(r.no)}: ${esc(String(error?.message || error).slice(0, 200))}`; }
    if (waitId) void telegram.ask(token, 'deleteMessage', { chat_id: ask.chat, message_id: waitId });
    await say(s, ask, text); await drop(ask.id); later(50);
  }
  /** Câu "đang tìm, chờ chút": nhớ mã tin để có kết quả thì xoá đi, khung chat chỉ còn câu trả lời. */
  async function tellWaiting(s, ask, text) {
    const token = String(s.telegramBotToken).trim();
    await change((bot) => ({ ...bot, asks: bot.asks.map((one) => (one.id === ask.id ? { ...one, told: true } : one)) }));
    void telegram.ask(token, 'sendChatAction', { chat_id: ask.chat, action: 'typing' });
    const sent = await telegram.ask(token, 'sendMessage', { chat_id: ask.chat, text, parse_mode: 'HTML', disable_notification: true, ...(ask.group ? { reply_parameters: { message_id: ask.msg, allow_sending_without_reply: true } } : {}) });
    const id = sent.result?.message_id; if (!id) return;
    const bot = await read();
    if (bot.asks.some((one) => one.id === ask.id)) await change((bot0) => ({ ...bot0, asks: bot0.asks.map((one) => (one.id === ask.id ? { ...one, wait: id } : one)) }));
    else await telegram.ask(token, 'deleteMessage', { chat_id: ask.chat, message_id: id });          // có kết quả trước khi câu này gửi xong
  }
  const drop = (id, also) => change((bot) => ({ ...bot, asks: bot.asks.filter((ask) => ask.id !== id) }), also);
  async function stop(chatId) {
    const [ask] = (await read()).asks; if (!ask?.job || (chatId && ask.chat !== chatId)) return false;
    await discover.cancel(ask.job); return true;
  }

  /* ------------------------------------------------------------------ có kết quả --- */
  /** lib/runtime-discover.js gọi khi lượt tìm của một câu hỏi vừa xong, trước khi trả lại kết quả đang có trên màn hình. */
  async function settleAsk({ job, packs = [], report = null, yielded = false }) {
    const s = await readSettings(), ask = (await read()).asks.find((one) => one.id === job.aside?.id); if (!ask) return;
    if (yielded) { await change((bot) => ({ ...bot, asks: bot.asks.map((one) => (one.id === ask.id ? { ...one, job: '', began: 0 } : one)) })); later(); return; }
    if (ask.wait) void telegram.ask(String(s.telegramBotToken).trim(), 'deleteMessage', { chat_id: ask.chat, message_id: ask.wait });
    if (ask.follow) { await say(s, ask, esc(report?.message || job.message)); await drop(ask.id); later(50); return; }
    if (ask.read) { const session = (await sessions()).find((one) => one.id === ask.read); if (session) await sendFirms(s, ask, session, { again: true, report }); await drop(ask.id); later(50); return; }
    const any = packs.some((pack) => !pack.aside);
    if (job.cancelled && !any) { await drop(ask.id); later(50); return; }
    if (job.status === 'ERROR') { await say(s, ask, `Chưa tìm được: ${esc(job.message)}`); await drop(ask.id); later(50); return; }
    if (ask.report) {
      // Vừa tìm gói theo mã để biết trang kết quả của nó. Có kết quả thì ghi lại rồi để hàng chờ lấy tệp; chưa có thì nói gói đang ở bước nào.
      const no = ask.report.no, pack = packs.find((one) => !one.aside && noticeOf(one) === no) || packs.find((one) => noticeOf(one) === no);
      if (pack && awarded(pack)) { await change((bot) => ({ ...bot, asks: bot.asks.map((one) => (one.id === ask.id ? { ...one, job: '', began: 0, wait: 0, report: reportOf(pack) } : one)) })); later(50); return; }
      await say(s, ask, pack ? joinBlocks([`Gói <b>${esc(no)}</b> chưa có kết quả lựa chọn nhà thầu trên e-GP, nên chưa có báo cáo đánh giá để gửi.`, packCard(trimPack(pack), { now: now() })])
        : `Không thấy gói <b>${esc(no)}</b> trên e-GP${!heardFrom(job) ? ': e-GP không trả lời, thử lại sau' : job.partial ? ': lượt tìm lấy chưa hết, thử lại sau' : '. Xem lại mã thông báo mời thầu'}.`);
      await drop(ask.id); later(50); return;
    }
    if (ask.firms && assess) { await sendFirms(s, ask, await openFirms(job, packs, ask)); await drop(ask.id); later(50); return; }
    const session = await openSession(job, packs, ask);
    await sendPage(s, ask, session, session.side, 0); await drop(ask.id); later(50);
  }
  /** Nhớ kết quả của câu hỏi để các nút bấm dưới tin dùng được mà không phải hỏi e-GP lần nữa. */
  async function openSession(job, packs, ask) {
    // Hỏi "/mo" thì không hỏi e-GP nhóm đã có kết quả: vài gói đã mở lẫn vào mà cho xem như một nhóm thì tưởng là đủ.
    const c = job.criteria, view = c.view || {}, main = packs.filter((pack) => !pack.aside && (c.results !== false || pack.side !== 'da'));
    const side = ask.side || view.side || '', stage = ask.stage || view.stage || '', priced = sortPackages(filterPackages(main, { minPrice: view.minPrice, maxPrice: view.maxPrice, year: view.year }));
    const list = [...['chua', 'da', ''].flatMap((one) => priced.filter((pack) => pack.side === one))], wanted = list.filter((pack) => (!side || pack.side === side) && (!stage || pack.stage === stage));
    const id = now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 4);
    const session = { id, at: now(), chat: ask.chat, words: c.words, province: c.province || '', side: wanted.length ? side : '', stage: wanted.length ? stage : '', missed: !wanted.length && (side || stage) ? (stage === 'DONE' ? 'đã có kết quả' : side === 'chua' ? 'chưa mở thầu' : 'đã mở thầu') : '',
      borrowed: Boolean(ask.borrowed), silent: !heardFrom(job), partial: Boolean(job.partial || job.cancelled), problem: job.problem || '', hints: (job.hints || []).slice(0, 3), total: list.length, criteria: { words: c.words, phrases: c.phrases, wide: c.wide, province: c.province, category: c.category, days: c.days, code: c.code, notice: c.notice, results: c.results, view, relaxed: c.relaxed },
      packs: list.slice(0, PACKS_KEPT).map(trimPack) };
    await local.set({ [SESSIONS_KEY]: [...(await sessions()), session].slice(-SESSIONS_KEPT) });
    return session;
  }
  /* ------------------------------------------------------------------ hỏi về nhà thầu (4.30.0) --- */
  /** Nhớ các gói đã có kết quả của câu hỏi, để đọc hồ sơ xong thì chấm lại, và để làm tệp Excel. */
  async function openFirms(job, packs, ask) {
    const c = job.criteria, done = packs.filter((pack) => !pack.aside && pack.stage === 'DONE'), id = now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 4);
    const session = { id, kind: 'firms', at: now(), chat: ask.chat, words: c.words, province: c.province || '', target: ask.target || 0, borrowed: Boolean(ask.borrowed), silent: !heardFrom(job), partial: Boolean(job.partial || job.cancelled), problem: job.problem || '', total: done.length,
      criteria: { words: c.words, phrases: c.phrases, wide: c.wide, province: c.province, former: c.former, category: c.category, days: c.days }, packs: done.slice(0, AWARDS_KEPT).map((pack) => ({ ...trimPack(pack), winnerCodes: pack.winnerCodes, tender: { form: pack.tender?.form || '' } })) };
    await local.set({ [SESSIONS_KEY]: [...(await sessions()), session].slice(-SESSIONS_KEPT) });
    return session;
  }
  const judge = (session) => assess({ packs: session.packs, criteria: session.criteria }, { target: session.target });
  const stillToRead = async (ask) => { const session = (await sessions()).find((one) => one.id === ask.read); return session ? (await judge(session)).toRead.slice(0, FIRMS_PER_RUN) : []; };
  /** Bảng năng lực, kèm nút đọc đủ hồ sơ và nút tệp Excel. */
  async function sendFirms(s, ask, session, { again = false, report = null } = {}) {
    const all = await judge(session), left = all.toRead.length, notes = [];
    if (!all.firms.some((firm) => !firm.own)) { await say(s, ask, `🔎 <b>${esc(placedText(phrasesText(session.criteria), session.province))}</b>\nChưa thấy nhà thầu nào đã trúng gói cùng hạng mục trong 5 năm.${session.silent ? ' e-GP không trả lời, thử lại sau.' : session.borrowed ? ` Tin nhắn không ghi tỉnh nên tìm ở ${esc(provinceShort(session.province))}; muốn tìm hết thì ghi thêm “cả nước”.` : ''}`); return; }
    if (session.borrowed && !again) notes.push(`<i>Tin nhắn không ghi tỉnh nên xem ở ${esc(provinceShort(session.province))}. Muốn xem hết thì ghi thêm “cả nước”.</i>`);
    if (session.partial && !again) notes.push('⚠️ Lượt tìm lấy chưa hết, có thể còn sót nhà thầu.');
    if (report && !report.ok) notes.push(`⚠️ ${esc(report.message || 'Chưa đọc hết hồ sơ các nhà thầu.')}`);
    if (!session.target && !again) notes.push(`<i>Chưa ghi cỡ gói nên chấm theo gói hay gặp. Ghi kèm, ví dụ “${esc(session.criteria.phrases?.[0] || 'hồ chứa')} 15 tỷ”, thì chấm sát hơn.</i>`);
    const rows = []; if (left) rows.push([{ text: `Đọc đủ hồ sơ ${Math.min(left, FIRMS_PER_RUN)} nhà thầu`, callback_data: `r:${session.id}` }]); if (firmsExcel) rows.push([{ text: 'Tệp Excel', callback_data: `e:${session.id}` }]);
    await say(s, ask, firmsMessages(all, all.firms, { province: session.province, each: FIRMS_EACH, now: now(), foot: notes.join('\n') }), rows.length ? { buttons: rows } : {});
  }

  /** Một trang năm gói, kèm nút: theo dõi từng gói · xem tiếp · chỉ chưa mở / đã mở · tự báo mỗi ngày · tệp Excel. */
  async function sendPage(s, ask, session, side, from) {
    const list = session.packs.filter((pack) => (!side || pack.side === side) && (!session.stage || side !== session.side || pack.stage === session.stage)), page = list.slice(from, from + PAGE), code = session.criteria.notice || session.criteria.code;
    const scope = code ? `mã ${esc(code)}` : esc(placedText(phrasesText(session.criteria), session.province)), lines = [];
    if (!from) {
      lines.push(session.packs.length ? countText(session.packs) + (session.total > session.packs.length ? ` (đang giữ ${vn(session.packs.length)} gói sát nhất trong ${vn(session.total)} gói)` : '') : 'Không thấy gói thầu nào.');
      if (session.missed) lines.push(`Không có gói nào ${session.missed}; dưới đây là các gói khác có từ này.`);
      else if (session.side) lines.push(`Dưới đây là các gói ${session.stage === 'DONE' ? 'đã có kết quả' : SIDE_LABEL[session.side].toLowerCase()}.`);
      if (session.borrowed) lines.push(`<i>Tin nhắn không ghi tỉnh nên tìm ở ${esc(provinceShort(session.province))}. Muốn tìm hết thì ghi thêm “cả nước”.</i>`);
      if (session.packs.length && session.packs.every((pack) => pack.relevance.tier === 1)) lines.push('Không có gói nào đúng cả cụm; dưới đây là các gói gần đúng.');
      if (session.silent) lines.push(`⚠️ e-GP không trả lời${session.problem ? `: ${esc(plainText(session.problem).slice(0, 160))}` : ''}. Dưới đây là các gói máy đã lưu từ trước, có thể đã cũ.`);
      else if (session.partial) lines.push(`⚠️ Lượt này lấy chưa hết${session.problem ? `: ${esc(plainText(session.problem).slice(0, 160))}` : ''}. Có thể còn sót.`);
      if (!session.packs.length && session.hints.length) lines.push(`Có phải tìm: ${session.hints.map((hint) => `“${esc(hint)}”`).join(', ')}?`);
    }
    const title = from ? `<b>${scope}</b>, tiếp theo` : `🔎 <b>${scope}</b>`, parts = numbered(joinBlocks([[title, ...lines].join('\n'), ...page.map((pack, i) => packCard(pack, { now: now(), index: from + i + 1 }))]));
    // Gói đã có kết quả thì xin được tệp báo cáo đánh giá ngay dưới tin (4.33.0), khi máy đang nghe là máy tính.
    const files = reports && desktop ? page.map((pack, i) => [pack, from + i + 1]).filter(([pack]) => awarded(pack)) : [];
    if (page.length && !from) parts[parts.length - 1] += `\n\n<i>Bấm 🔔 kèm số để theo dõi gói đó${files.length ? ', 📄 kèm số để nhận tệp báo cáo đánh giá' : ''}.</i>`;
    const rows = [], count = (one) => session.packs.filter((pack) => pack.side === one).length, left = list.length - from - page.length, tag = side || 'all';
    if (page.length) rows.push(page.map((pack, i) => ({ text: `🔔 ${from + i + 1}`, callback_data: `f:${session.id}:${session.packs.indexOf(pack)}` })));
    if (files.length) rows.push(files.map(([pack, n]) => ({ text: `📄 ${n}`, callback_data: `b:${session.id}:${session.packs.indexOf(pack)}` })));
    if (left > 0) rows.push([{ text: `Xem tiếp ${Math.min(PAGE, left)} gói (còn ${vn(left)})`, callback_data: `v:${session.id}:${tag}:${from + PAGE}` }]);
    if (!from && count('chua') && count('da')) rows.push([['chua', `Chưa mở (${count('chua')})`], ['da', `Đã mở (${count('da')})`]].filter(([one]) => one !== side).map(([one, text]) => ({ text, callback_data: `v:${session.id}:${one}:0` })));
    if (!from && session.packs.length && !code) rows.push([{ text: 'Tự báo mỗi ngày', callback_data: `d:${session.id}` }, { text: 'Tệp Excel', callback_data: `x:${session.id}` }]);
    if (!from && !session.packs.length) for (const [i, hint] of session.hints.entries()) rows.push([{ text: `Tìm “${hint.slice(0, 40)}”`, callback_data: `q:${session.id}:${i}` }]);
    await say(s, ask, parts, rows.length ? { buttons: rows } : {});
  }

  /* ------------------------------------------------------------------ bấm nút --- */
  async function press(query, chat, s) {
    const token = String(s.telegramBotToken).trim(), [kind, id, a = '', b = ''] = String(query.data || '').split(':'), ask = { chat: chat.id, group: chat.type !== 'private', msg: query.message?.message_id, at: now() };
    const answer = (text = '', alert = false) => telegram.ask(token, 'answerCallbackQuery', { callback_query_id: query.id, ...(text ? { text: text.slice(0, 190) } : {}), ...(alert ? { show_alert: true } : {}) });
    if (kind === 'c') { void answer('Đang hỏi e-GP…'); return { ...ask, id: `c${query.id}`.slice(0, 40), follow: true, words: '' }; }
    if (kind === 'h') { const out = await hunts.run(id); await answer(out?.ok ? 'Đã bắt đầu, có gì mới sẽ nhắn.' : out?.message || 'Chưa chạy được.', !out?.ok); return null; }
    const session = (await sessions()).find((one) => one.id === id && one.chat === chat.id);
    if (!session) { await answer('Kết quả này cũ quá, máy không còn giữ. Nhắn lại câu hỏi.', true); return null; }
    if (kind === 'r') { void answer('Đang đọc hồ sơ…'); return { ...ask, id: `r${query.id}`.slice(0, 40), read: session.id, words: session.words }; }
    if (kind === 'e') {
      void answer('Đang làm tệp…');
      const all = await judge(session), sent = await telegram.sendTelegramDocument(s, { ...firmsExcel({ all, list: all.firms, job: { criteria: session.criteria, partial: session.partial, steps: [] } }), caption: `Năng lực ${all.firms.length} nhà thầu, kèm từng gói dẫn chứng` }, { chatId: chat.id, kind: 'answer' });
      if (!sent.ok) await say(s, ask, `Chưa gửi được tệp: ${esc(sent.message)}`);
      return null;
    }
    if (kind === 'v') { void answer(); await sendPage(s, ask, session, a === 'all' ? '' : a, Math.max(0, Number(b) || 0)); return null; }
    if (kind === 'f') {
      const pack = session.packs[Number(a)]; if (!pack) { await answer('Không thấy gói này.', true); return null; }
      const out = await follows.set({ pack, on: true }); await answer(out.ok ? (/đang được/.test(out.message) ? 'Gói này đang được theo dõi rồi.' : 'Đã theo dõi. Mời thầu, đổi hạn hay có kết quả thì nhắn.') : out.message, !out.ok); return null;
    }
    if (kind === 'b') {
      const pack = session.packs[Number(a)]; if (!pack || !awarded(pack)) { await answer('Gói này chưa có trang kết quả để lấy tệp.', true); return null; }
      if (!reports || !desktop) { await answer('Máy đang nhận câu hỏi không phải máy tính nên không lấy được tệp của e-GP.', true); return null; }
      void answer('Đang lấy tệp…');
      return { ...ask, id: `b${query.id}`.slice(0, 40), words: noticeOf(pack), report: reportOf(pack) };
    }
    if (kind === 'q') { const words = session.hints[Number(a)]; void answer(); return words ? { ...ask, id: `q${query.id}`.slice(0, 40), words, side: '', stage: '', nation: false } : null; }
    if (kind === 'd') { const out = await everyDay(session, ask); await answer(out.ok ? 'Đã đặt.' : out.message, !out.ok); if (out.ok) await say(s, ask, out.text); return null; }
    if (kind === 'x') {
      void answer('Đang làm tệp…');
      const file = excel({ packs: session.packs, criteria: session.criteria, view: { side: session.side, stage: session.stage }, partial: session.partial });
      const sent = await telegram.sendTelegramDocument(s, { ...file, caption: `${plainText(phrasesText(session.criteria))}: ${session.packs.length} gói, lấy từ e-GP lúc ${clockText(session.at)}` }, { chatId: chat.id, kind: 'answer' });
      if (!sent.ok) await say(s, ask, `Chưa gửi được tệp: ${esc(sent.message)}`);
      return null;
    }
    await answer(); return null;
  }
  /** Biến một câu hỏi thành bộ săn chạy mỗi sáng. Kết quả vừa xem được ghi luôn vào sổ "đã báo", nên sáng mai chỉ nhắn cái mới. */
  async function everyDay(session, ask) {
    const c = session.criteria, place = provinceShort(c.province) || 'cả nước', name = `${c.words} · ${place}`.slice(0, 70), where = ask.group ? ask.chat : '';
    const twin = ((await hunts.list?.()) || []).find((hunt) => hunt.kind === 'words' && hunt.criteria?.keyword === c.words && (hunt.criteria.province || '') === (c.province || '') && (hunt.criteria.category || '') === (c.category || '') && (hunt.telegramChatId || '') === where);
    if (twin?.enabled && twin.telegram) return { ok: true, text: `Lịch này có rồi: <b>${esc((twin.times || []).join(', '))}</b> mỗi ngày tự tìm ${esc(placedText(`“${c.words}”`, c.province))}. Đổi giờ hoặc xoá ở trang Bộ săn.` };
    const out = await hunts.save({ ...(twin ? { id: twin.id } : {}), name, kind: 'words', enabled: true, telegram: true, telegramChatId: where, times: ['06:30'], criteria: { keyword: c.words, province: c.province || '', category: c.category || '', days: c.days ?? 365, side: session.side === 'chua' ? 'chua' : '', minPrice: c.view?.minPrice || 0, maxPrice: c.view?.maxPrice || 0 } });
    if (!out?.ok) return { ok: false, message: out?.message || 'Chưa lưu được.' };
    // Đang giữ đủ mọi gói của câu hỏi thì mới ghi sổ sẵn được; thiếu thì để lượt chạy đầu gửi một tin tổng quan.
    if (session.total <= session.packs.length) await hunts.prime?.(out.hunts?.[0]?.id, session.packs);
    return { ok: true, text: `✅ Từ mai, <b>06:30</b> mỗi ngày máy tự tìm ${esc(placedText(`“${c.words}”`, c.province))} và chỉ nhắn khi ${tellsWhat(session.side === 'chua' ? 'chua' : '')}.\n<i>Máy phải đang bật và mở phần mềm; lỡ giờ thì chạy bù khi mở lại. Đổi giờ hoặc xoá ở trang Bộ săn.</i>` };
  }

  /* ------------------------------------------------------------------ các lệnh trả lời ngay --- */
  async function listFollows(s, ask) {
    const all = await follows.read(), at = now(), order = { OPEN: 0, SOON: 1, KNOWN: 2, WAIT: 3, DONE: 4, VOID: 5 };
    if (!all.length) { await say(s, ask, 'Chưa theo dõi gói nào. Tìm một gói rồi bấm 🔔 dưới tin nhắn để theo dõi.'); return; }
    const rows = [...all].sort((a, b) => order[stageNow(a, at)] - order[stageNow(b, at)] || Date.parse(a.closeDate || 0) - Date.parse(b.closeDate || 0)), checked = all.map((entry) => entry.checkedAt).filter(Boolean).sort()[0], news = followNews(all).length;
    const blocks = [`🔔 <b>Đang theo dõi ${vn(all.length)} gói</b>${news ? `, ${vn(news)} tin chưa xem` : ''}${checked ? `\n<i>Kiểm tra lần cuối ${clockText(checked)}</i>` : ''}`, ...rows.slice(0, 15).map((entry, i) => followCard(entry, { now: at, index: i + 1 })), rows.length > 15 ? `<i>Còn ${vn(rows.length - 15)} gói, xem trong phần mềm.</i>` : ''];
    await say(s, ask, numbered(joinBlocks(blocks)), liveFollows(all).length ? { buttons: [[{ text: 'Kiểm tra ngay trên e-GP', callback_data: 'c:' }]] } : {});
  }
  async function listHunts(s, ask) {
    const list = await hunts.list();
    if (!list.length) { await say(s, ask, 'Chưa có bộ săn nào. Tìm một câu rồi bấm “Tự báo mỗi ngày” dưới tin nhắn, hoặc tạo ở trang Bộ săn.'); return; }
    const text = list.map((hunt, i) => `<b>${i + 1}. ${esc(hunt.name)}</b>${hunt.enabled ? '' : ' (đang tắt)'}\n${esc(huntLabel(hunt))}\nChạy lúc ${esc((hunt.times || []).join(', '))}${hunt.telegram ? '' : ', không nhắn Telegram'}\n<i>${hunt.lastRunAt ? `Lần gần nhất ${clockText(hunt.lastRunAt)}: ${esc(hunt.lastMessage || hunt.lastStatus)}` : 'Chưa chạy lần nào'}</i>`);
    await say(s, ask, joinBlocks([`📡 <b>${vn(list.length)} bộ săn</b>`, ...text]), { buttons: list.filter((hunt) => hunt.enabled).slice(0, 6).map((hunt) => [{ text: `Chạy ngay: ${hunt.name}`.slice(0, 60), callback_data: `h:${hunt.id}`.slice(0, 64) }]) });
  }

  async function status() { const bot = await read(), s = await readSettings(); return { ok: true, on: usable(s), wanted: Boolean(s.telegramListen), state: usable(s) ? bot.status.state : 'off', at: bot.status.at, message: usable(s) ? bot.status.message : '', username: bot.username, waiting: bot.asks.length, lastAsk: bot.lastAsk, chats: bot.chats }; }
  return { listen, halt, sync, settleAsk, pump, status, receive, stop };
}
