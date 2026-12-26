/* ============================================================================
 *  NỐI BOT TELEGRAM (4.29.0): đọc những gì người dùng dán, soạn dòng mã để nối thêm máy
 *
 *  Một trang web trên Safari gửi được lệnh cho Telegram, nhưng có khi không được đọc câu trả lời (luật CORS). Khi đó phần mềm không tự nhận ra người bấm START, phải có Chat ID.
 *  Có hai cách lấy: máy đã nối nhờ bot gửi cho một dòng "token#Chat ID" để dán sang máy kia; hoặc mở câu trả lời của Telegram ở tab mới rồi chép con số.
 *
 *  Tệp thuần tính toán, không gọi mạng.
 * ========================================================================== */

/** Địa chỉ một lệnh của Bot API, đúng dạng trong tài liệu: dấu hai chấm trong token để nguyên. */
export const botUrl = (token, method) => `https://api.telegram.org/bot${encodeURIComponent(String(token || '').trim()).replace(/%3A/gi, ':')}/${method}`;

/**
 * Những gì có thể nằm trong ô Bot Token: riêng mã token, cả tin của BotFather, hoặc dòng "token#Chat ID" do máy đã nối gửi sang.
 * @returns {{token:string, chatId:string, username:string}} thiếu gì thì để trống
 */
export function readLink(text) {
  const raw = String(text || ''), [, found = '', chatId = ''] = raw.match(/(?:^|[^\w-])(\d{6,12}:[\w-]{20,})(?:#(-?\d{4,20}))?(?![\w-])/) || [];
  // Ô một dòng bỏ hết dấu xuống dòng, nên câu "Keep your token secure" của BotFather dính liền vào mã.
  const token = /Keep your token/i.test(raw) ? found.replace(/Keep$/, '') : found;
  return { token, chatId, username: raw.match(/(?:^|[^\w.])t\.me\/(\w{4,32})/i)?.[1] || '' };
}

/** Chat ID trong những gì người dùng dán: riêng con số, hoặc cả đoạn chữ Telegram hiện ra ("chat":{"id":555666777,…). Không thấy thì trả rỗng. */
export function readChatId(text) {
  const raw = String(text || ''), inChat = [...raw.matchAll(/"chat"\s*:\s*\{\s*"id"\s*:\s*(-?\d{4,20})/g)].at(-1)?.[1];
  return inChat || raw.match(/"id"\s*:\s*(-?\d{4,20})/)?.[1] || raw.replace(/[\s.,;"]+/g, '').match(/^-?\d{4,20}$/)?.[0] || '';
}

/** Tin bot gửi cho chính người dùng để nối thêm máy. Có token nên chỉ được gửi vào chat riêng. */
export const pairText = ({ token, chatId }) => `🔗 <b>Nối thêm máy khác với bot này</b>\n\nỞ máy kia, mở Cấu hình, mục Telegram. Chạm dòng dưới để chép, dán vào ô Bot Token rồi bấm <b>Nối Telegram</b>.\n\n<code>${String(token).replace(/[^\w:-]/g, '')}#${String(chatId).replace(/[^\d-]/g, '')}</code>\n\n<i>Dòng này là chìa khoá của bot, đừng chuyển cho ai. Nối xong thì xoá tin này.</i>`;
