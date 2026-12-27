/* ============================================================================
 *  TELEGRAM GIẢ (4.29.0) — dùng chung cho bài kiểm chạy nguyên phần nền (tests/) và cho máy chủ giả của bài kiểm trình duyệt (mock-egp.mjs)
 *
 *  Làm đúng những điều phần mềm dựa vào: đếm 4.096 ký tự trên chữ HIỆN RA, từ chối thẻ HTML lạ hoặc chưa đóng, nút bấm tối đa 64 byte, getUpdates chờ dài và chỉ
 *  bỏ tin khi được hỏi với offset lớn hơn, hai nơi cùng hỏi thì nơi hỏi trước nhận 409, người chưa bấm START thì "chat not found".
 *  Không bao giờ gọi ra ngoài.
 * ========================================================================== */
const TAGS = new Set(['b', 'strong', 'i', 'em', 'u', 's', 'a', 'code', 'pre', 'blockquote', 'tg-spoiler']);
/** Chữ hiện ra của một đoạn HTML; ném lỗi đúng câu Telegram trả khi thẻ sai. */
export function renderHtml(html) {
  const open = []; let text = '';
  for (const part of String(html).split(/(<[^>]*>)/)) {
    if (!part) continue;
    if (!part.startsWith('<')) { if (/[<>]/.test(part)) throw Error("Bad Request: can't parse entities: Unexpected character"); text += part.replace(/&(amp|lt|gt|quot|#39);/g, (_, name) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }[name])); if (/&(?!(?:amp|lt|gt|quot|#\d+);)/.test(part)) text += ''; continue; }
    const [, close, name, attrs] = part.match(/^<(\/?)([a-z-]+)([^>]*)>$/i) || [];
    if (!name || !TAGS.has(name)) throw Error(`Bad Request: can't parse entities: Unsupported start tag "${name || part}"`);
    if (close) { if (open.pop() !== name) throw Error("Bad Request: can't parse entities: Unexpected end tag"); } else { if (name === 'a' && !/^\s+href="[^"<>]*"$/.test(attrs)) throw Error("Bad Request: can't parse entities: bad link"); open.push(name); }
  }
  if (open.length) throw Error("Bad Request: can't parse entities: Can't find end tag");
  return text;
}
const fail = (status, description, parameters) => ({ status, body: { ok: false, error_code: status, description, ...(parameters ? { parameters } : {}) } });
const good = (result) => ({ status: 200, body: { ok: true, result } });

/**
 * @param {{token?:string, username?:string, chats?:(string|number)[], pollMs?:number, log?:(line:string)=>void}} options
 *   chats: các cuộc trò chuyện đã bấm START · anyone: ai cũng nhận được, khỏi bấm START · pollMs: thay cho số giây chờ dài thật
 */
export function createTelegram({ token = '123456:TESTTOKEN', username = 'ThauGiaBot', chats = ['555666777'], anyone = false, pollMs = 1_200, log = () => {} } = {}) {
  const started = new Set(chats.map(String)), knows = (chat) => anyone || started.has(String(chat)), sent = [], files = [], answers = [], deleted = [], calls = [], messages = new Map(); let updates = [], updateId = 1000, messageId = 10, mode = '', waiter = null, commands = [], closed = false, failNext = [];
  const people = { 555666777: { id: 555666777, first_name: 'Người dùng thử', type: 'private' } };
  const chatInfo = (id) => people[id] || (String(id).startsWith('-') ? { id: Number(id), title: `Nhóm ${id}`, type: 'supergroup' } : { id: Number(id), first_name: `Người ${id}`, type: 'private' });
  const push = (update) => { updates.push({ update_id: ++updateId, ...update }); waiter?.wake(); return updateId; };
  const api = {
    getMe: () => good({ id: 1, is_bot: true, first_name: 'Bot đấu thầu thử', username }),
    setMyCommands: (p) => { commands = p.commands; return good(true); },
    sendChatAction: () => good(true),
    deleteMessage: (p) => { deleted.push(Number(p.message_id)); const had = messages.delete(Number(p.message_id)); return had ? good(true) : fail(400, "Bad Request: message to delete not found"); },
    answerCallbackQuery: (p) => { if (String(p.text || '').length > 200) return fail(400, 'Bad Request: MESSAGE_TOO_LONG'); answers.push({ id: p.callback_query_id, text: p.text || '', alert: Boolean(p.show_alert) }); return good(true); },
    sendMessage: (p) => {
      if (!knows(p.chat_id)) return fail(400, 'Bad Request: chat not found');
      let text; try { text = p.parse_mode === 'HTML' ? renderHtml(p.text) : String(p.text ?? ''); } catch (error) { return fail(400, error.message); }
      if (!text.trim()) return fail(400, 'Bad Request: message text is empty');
      if (text.length > 4096 || Buffer.byteLength(String(p.text)) > 32_768) return fail(400, 'Bad Request: message is too long');
      for (const button of (p.reply_markup?.inline_keyboard || []).flat()) if (!button.text || Buffer.byteLength(button.callback_data || '') > 64 || !button.callback_data) return fail(400, 'Bad Request: BUTTON_DATA_INVALID');
      const id = ++messageId, message = { id, chat: String(p.chat_id), text, html: String(p.text), buttons: p.reply_markup?.inline_keyboard || [], replyTo: p.reply_parameters?.message_id || null, silent: Boolean(p.disable_notification), at: Date.now() };
      sent.push(message); messages.set(id, message); log(`TELEGRAM ${JSON.stringify(p.text)}`); return good({ message_id: id, chat: chatInfo(p.chat_id) });
    },
    sendDocument: (p) => { if (!knows(p.chat_id)) return fail(400, 'Bad Request: chat not found'); let replyTo = null; try { replyTo = JSON.parse(p.reply_parameters || 'null')?.message_id || null; } catch { /* để null */ }
      const file = { chat: String(p.chat_id), name: p.document?.name || '', bytes: p.document?.bytes || null, size: p.document?.size || p.document?.bytes?.length || 0, caption: p.caption || '', mime: p.document?.type || '', replyTo }; if (!file.name || !file.size) return fail(400, 'Bad Request: document missing');
      // Bot API nhận tệp "tới 50 MB". Mức thật tính theo byte nào thì chưa đo; ở đây lấy mức rộng nhất (50 × 1.024 × 1.024) để phần mềm phải tự dừng trước đó.
      if (file.size > 50 * 1024 * 1024) return fail(413, 'Request Entity Too Large');
      if (String(file.caption).length > 1024) return fail(400, 'Bad Request: message caption is too long'); files.push(file); log(`TELEGRAM TỆP ${JSON.stringify({ chat: file.chat, caption: file.caption, name: file.name, bytes: file.size, gz: file.bytes?.[0] === 0x1f && file.bytes?.[1] === 0x8b })}`); return good({ message_id: ++messageId }); },
    getUpdates: async (p) => {
      if (waiter) { waiter.kick(); waiter = null; }
      const offset = Number(p.offset) || 0; if (offset > 0) updates = updates.filter((update) => update.update_id >= offset); else if (offset < 0) updates = updates.slice(offset);
      const take = () => updates.slice(0, Number(p.limit) || 100);
      if (!take().length && Number(p.timeout) > 0) { const how = await new Promise((resolve) => { const timer = setTimeout(() => resolve('hết giờ'), closed ? 2 ** 30 : pollMs); timer.unref?.(); waiter = { wake: () => { clearTimeout(timer); resolve('có tin'); }, kick: () => { clearTimeout(timer); resolve('bị giành'); } }; }); if (how === 'bị giành') return fail(409, 'Conflict: terminated by other getUpdates request; make sure that only one bot instance is running'); waiter = null; }
      return good(take());
    }
  };
  /** Một lệnh gọi tới Bot API. `given` là token nằm trong đường dẫn. */
  async function handle(given, method, params = {}) {
    calls.push({ method, params });
    if (given !== token) return fail(401, 'Unauthorized');
    if (failNext.length && failNext[0].method === method) { const { status, description, parameters } = failNext.shift(); return fail(status, description, parameters); }
    return api[method] ? api[method](params) : fail(404, 'Not Found');
  }
  /** Thay cho fetch của trình duyệt. mode: '' bình thường · 'blocked' nhà mạng chặn · 'blind' tới nơi nhưng không cho đọc trả lời (CORS) · 'portal' tường lửa trả một trang web thay cho Telegram (mã 200; 'portal403' là mã 403). */
  async function fetch(url, init = {}) {
    const { pathname } = new URL(url), [, given, method] = decodeURIComponent(pathname).match(/^\/bot([^/]+)\/(\w+)$/) || [];
    if (mode === 'blocked') throw new TypeError('Failed to fetch');
    if (/^portal/.test(mode)) { const status = Number(mode.slice(6)) || 200; calls.push({ method, params: {} }); return { ok: status < 300, status, json: async () => { throw new SyntaxError('Unexpected token < in JSON'); } }; }
    if (init.mode === 'no-cors') return { ok: false, status: 0, type: 'opaque', json: async () => { throw Error('opaque'); } };
    if (init.signal?.aborted) throw Object.assign(new Error('Aborted'), { name: 'AbortError' });
    const params = typeof init.body === 'string' ? JSON.parse(init.body) : init.body?.entries ? Object.fromEntries(await Promise.all([...init.body.entries()].map(async ([key, value]) => [key, typeof value === 'object' ? { name: value.name, bytes: Buffer.from(await value.arrayBuffer()), size: value.size, type: value.type || '' } : value]))) : {};
    const reply = await Promise.race([handle(given, method, params), new Promise((_, reject) => init.signal?.addEventListener?.('abort', () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' })), { once: true }))]);
    if (mode === 'blind') throw new TypeError('Load failed');
    return { ok: reply.status < 300, status: reply.status, json: async () => reply.body };
  }
  return { token, username, sent, files, answers, deleted, calls, fetch, handle, start: (chat) => started.add(String(chat)), get commands() { return commands; }, get pending() { return updates.length; },
    setMode: (value) => { mode = value; }, failNext: (method, status, description, parameters) => failNext.push({ method, status, description, parameters }),
    /** Người dùng nhắn cho bot. `at`: mili giây, để giả câu hỏi gửi từ lúc máy còn tắt. */
    say: (text, { chat = 555666777, at = Date.now(), extra = {} } = {}) => { started.add(String(chat)); const id = ++messageId; push({ message: { message_id: id, date: Math.floor(at / 1000), chat: chatInfo(chat), from: { id: 555666777 }, text, ...extra } }); return id; },
    /** Bấm một nút dưới tin nhắn, chọn theo chữ trên nút. */
    press: (message, label) => { const button = message.buttons.flat().find((one) => one.text.includes(label)); if (!button) throw Error(`Không có nút “${label}”: ${message.buttons.flat().map((one) => one.text).join(' | ')}`); push({ callback_query: { id: `cq${updateId + 1}`, from: { id: 555666777 }, data: button.callback_data, message: { message_id: message.id, chat: chatInfo(message.chat) } } }); return button.callback_data; },
    push, visible: (chat = 555666777) => sent.filter((message) => message.chat === String(chat) && messages.has(message.id)), close: () => { closed = true; } };
}
