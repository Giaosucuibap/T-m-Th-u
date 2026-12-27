/* ============================================================================
 *  HIỂU TIN NHẮN GỬI CHO BOT (4.29.0)
 *
 *  Nhắn cho bot như nhắn cho người: "kè suối Đạ Hàm", "hồ chứa Lâm Đồng dưới 20 tỷ", dán một tin có mã IB…, hoặc bấm lệnh trong thực đơn. Trong chat riêng, chữ
 *  gì cũng coi là điều cần tìm. Trong nhóm thì chỉ nhận lệnh bắt đầu bằng "/", vì người trong nhóm còn nói chuyện với nhau (và Telegram mặc định cũng chỉ chuyển
 *  các lệnh đó cho bot).
 *
 *  Tệp thuần tính toán.
 * ========================================================================== */
import { readWords, readAsk, codeAnywhere } from './discover.js';
import { isNamed } from './recall.js';
import { cleanText } from './core.js';
import { esc, provinceShort } from './telegram-cards.js';

/** Thực đơn lệnh hiện khi gõ "/" trong khung chat (Telegram: tên lệnh chỉ gồm chữ thường không dấu). */
export const BOT_COMMANDS = Object.freeze([
  { command: 'tim', description: 'Tìm gói thầu theo vài chữ nhớ được' },
  { command: 'mo', description: 'Chỉ tìm gói chưa mở thầu' },
  { command: 'ketqua', description: 'Chỉ tìm gói đã có kết quả: ai trúng, giá bao nhiêu' },
  { command: 'nhathau', description: 'Nhà thầu nào đủ sức làm một hạng mục, mạnh tới đâu' },
  { command: 'baocao', description: 'Gửi tệp báo cáo đánh giá của một gói đã có kết quả vào đây' },
  { command: 'theodoi', description: 'Các gói đang theo dõi' },
  { command: 'homnay', description: 'Bản tin: gói mới, gói sắp đóng thầu' },
  { command: 'bosan', description: 'Các bộ săn và lần chạy gần nhất' },
  { command: 'dung', description: 'Dừng lượt đang tìm' },
  { command: 'giup', description: 'Cách dùng' }
]);
const COMMAND = { tim: 'search', search: 'search', mo: 'open', dangmoi: 'open', ketqua: 'done', kq: 'done', nhathau: 'firms', nangluc: 'firms', nt: 'firms', baocao: 'reports', bcdg: 'reports', bc: 'reports', theodoi: 'follows', td: 'follows', homnay: 'today', bantin: 'today', bosan: 'hunts', san: 'hunts', dung: 'stop', stop: 'stop', giup: 'help', help: 'help', start: 'help', trogiup: 'help' };
/** Gõ chữ thường thay cho lệnh cũng hiểu, chỉ khi cả tin nhắn đúng bằng chừng đó chữ. */
const SPOKEN = { 'theo dõi': 'follows', 'đang theo dõi': 'follows', 'gói đang theo dõi': 'follows', 'hôm nay': 'today', 'bản tin': 'today', 'bộ săn': 'hunts', 'dừng': 'stop', 'dừng lại': 'stop', 'giúp': 'help', 'trợ giúp': 'help', 'hướng dẫn': 'help', 'help': 'help' };
/** Lời chào, lời cảm ơn: chỉ khi CẢ tin nhắn là lời như vậy, vì "dạ hàm" gõ thiếu dấu vẫn là tên con suối. */
const CHATTER = /^(?:(?:ok(?:e|ie|ay)?|vâng|dạ|ừ|rồi|cảm ơn|cám ơn|thanks?|thank you|xin chào|chào|hi|hello|alo|test|thử)(?:\s+(?:em|anh|chị|bạn|bot|ạ|nhé|nha|nhiều|rồi|xem|ơi|buổi sáng))*[\s.,!?]*)+$/iu;
const NATION = /(?:^|[\s,;])(?:trên\s+|ở\s+)?(?:cả nước|toàn quốc|mọi tỉnh|tất cả các tỉnh)(?=$|[\s,;.])/giu;

/** Hỏi về nhà thầu bằng lời thường: "nhà thầu nào làm khoan phụt ở Lâm Đồng", "năng lực các nhà thầu hồ chứa". Phần còn lại là hạng mục cần xem. */
const ABOUT_FIRMS = /^(?:xem\s+|cho\s+xem\s+|đánh giá\s+)?(?:năng lực\s+(?:của\s+)?)?(?:các\s+|những\s+)?(?:nhà thầu|đơn vị thi công)(?=\s|$)(?:\s+(?:nào|hay|đang|đã|từng|có thể|đủ sức|đủ năng lực|mạnh|giỏi|chuyên|làm|thi công|trúng|về|tương tự|hạng mục|gói|công trình)(?=\s|$))*(?:\s+|$)/iu;
/** "gói 15 tỷ", "khoảng 7,5 tỷ" trong câu hỏi về nhà thầu là cỡ gói đang nhắm, không phải bộ lọc giá. */
const SIZE = /(?:^|[\s,;])(?:(?:cho\s+)?gói(?:\s+thầu)?\s+)?(?:khoảng|cỡ|tầm|giá|dưới|trên|từ)?\s*(\d{1,5}(?:[.,]\d{1,3})?)\s*(?:tỷ|tỉ|ty)(?:\s*đồng)?(?=$|[\s,;.])/iu;
export function readFirmsAsk(text) {
  const plain = cleanText(String(text ?? '').normalize('NFC')), size = plain.match(SIZE), target = size ? Math.round(Number(size[1].replace(',', '.')) * 1e9) : 0;
  return { target: target > 0 ? target : 0, words: size ? cleanText(plain.replace(size[0], ' ')) : plain };
}

/**
 * Xin tệp báo cáo đánh giá bằng lời thường (4.33.0): "báo cáo đánh giá IB2600123456", "gửi báo cáo IB…", "tải bcđg gói IB…". Phải có mã thông báo mời thầu: thiếu mã thì cả câu
 * vẫn là điều cần tìm, vì "báo cáo đánh giá tác động môi trường hồ chứa" là tên một gói tư vấn.
 */
const ABOUT_REPORT = /^(?:(?:gửi|tải|lấy|xem|cho xem|xin)\s+)?(?:(?:giúp|cho)\s+(?:anh|em|tôi|mình)\s+)?(?:(?:tệp|file)\s+)?(?:báo cáo(?:\s+đánh giá)?|bcđg|bcdg)(?=\s|$)/iu;

/**
 * Đọc một tin nhắn. Trả null khi tin không dành cho bot (nói chuyện trong nhóm, lệnh gọi bot khác).
 * @returns {{cmd:'search'|'reports'|'follows'|'today'|'hunts'|'stop'|'help'|'hello'|'unknown', words?:string, side?:string, stage?:string, nation?:boolean, firms?:boolean, target?:number, code?:string}|null}
 *   firms: hỏi về nhà thầu chứ không phải về gói · target: cỡ gói đang nhắm, đồng · code: mã thông báo mời thầu của gói cần lấy báo cáo đánh giá (lệnh reports), rỗng khi quên ghi
 */
export function readMessage(text, { username = '', group = false } = {}) {
  const typed = cleanText(text).slice(0, 700), slash = typed.match(/^\/([a-zA-Z_0-9]{1,32})(?:@([A-Za-z0-9_]+))?(?:\s+([\s\S]*))?$/);
  if (!typed) return null;
  if (slash) {
    if (slash[2] && username && slash[2].toLowerCase() !== username.toLowerCase()) return null;
    const cmd = COMMAND[slash[1].toLowerCase()], rest = cleanText(slash[3]);
    if (!cmd) return group && !slash[2] ? null : { cmd: 'unknown' };
    if (cmd === 'firms') return firmsAsk(rest);
    if (cmd === 'reports') return { cmd, code: codeAnywhere(rest).notice };
    if (!['search', 'open', 'done'].includes(cmd)) return { cmd };
    return { cmd: 'search', side: cmd === 'open' ? 'chua' : cmd === 'done' ? 'da' : '', stage: cmd === 'done' ? 'DONE' : '', ...wordsAndPlace(rest) };
  }
  if (group) return null;
  const spoken = SPOKEN[typed.normalize('NFC').toLowerCase().replace(/[.!?]+$/, '').trim()];
  if (spoken) return { cmd: spoken };
  if (CHATTER.test(typed.normalize('NFC'))) return { cmd: 'hello' };
  const about = typed.normalize('NFC').match(ABOUT_FIRMS); if (about) return firmsAsk(typed.normalize('NFC').slice(about[0].length));
  const wanted = ABOUT_REPORT.test(typed.normalize('NFC')) ? codeAnywhere(typed).notice : ''; if (wanted) return { cmd: 'reports', code: wanted };
  return { cmd: 'search', side: '', stage: '', ...wordsAndPlace(typed) };
}
function firmsAsk(text) { const { target, words } = readFirmsAsk(text.replace(/[?!]+\s*$/, '')); return { cmd: 'search', firms: true, target, side: 'da', stage: 'DONE', ...wordsAndPlace(words) }; }
function wordsAndPlace(text) {
  const plain = text.normalize('NFC'), words = cleanText(plain.replace(NATION, ' ')).replace(/^[\s,;]+|[\s,;]+$/g, '');
  return { words, nation: words !== cleanText(plain) };
}
/**
 * Tìm ở đâu, khi tin nhắn không ghi tỉnh? Cụm có tên riêng ("suối Đạ Hàm") thì tìm cả nước, vì chỉ có vài gói; cụm chung ("hồ chứa") thì dùng tỉnh người dùng
 * chọn lần gần nhất, và câu trả lời phải nói rõ là đang tìm ở tỉnh đó. `last`: {province, category, days}.
 * @returns {{province:string, category:string, days:number, borrowed:boolean}} `borrowed`: tỉnh lấy từ lần tìm trước
 */
export function scopeOf(words, { nation = false, last = null } = {}) {
  const category = last?.category ?? 'XL', days = Number.isFinite(Number(last?.days)) && last?.days !== undefined ? Number(last.days) : 365, none = { province: '', category, days, borrowed: false };
  const { plan, notice } = codeAnywhere(words);
  if (nation || plan || notice) return none;
  const read = readWords(readAsk(words).text, { places: true });
  if (read.province || read.locals?.length || !read.phrases.length || read.phrases.every(isNamed) || !last?.province) return none;
  return { ...none, province: String(last.province), borrowed: true };
}

export const HELLO_TEXT = 'Nhắn vài chữ nhớ được của công trình là tìm ngay, ví dụ: <b>hồ chứa Lâm Đồng</b>. Gõ /giup để xem cách dùng.';
export const EMPTY_TEXT = 'Ghi thêm công trình cần tìm, ví dụ: <b>/tim hồ chứa Lâm Đồng</b>';
export const EMPTY_FIRMS_TEXT = 'Ghi thêm hạng mục cần xem, có cỡ gói thì càng tốt, ví dụ: <b>/nhathau hồ chứa, đập Lâm Đồng 15 tỷ</b>';
export const UNKNOWN_TEXT = 'Chưa có lệnh này. Gõ /giup để xem các lệnh.';
export const EMPTY_REPORT_TEXT = 'Ghi kèm mã thông báo mời thầu của gói đã có kết quả, ví dụ: <b>/baocao IB2600123456</b>. Chưa nhớ mã thì tìm bằng /ketqua rồi bấm 📄 kèm số của gói.';
/** Máy đang nghe không phải máy tính: e-GP chỉ phát tệp qua Agent chạy trên Windows. */
export const REPORT_NEEDS_PC_TEXT = 'Máy đang nhận câu hỏi không phải máy tính nên không lấy được tệp của e-GP (e-GP chỉ phát tệp qua phần mềm Agent chạy trên Windows). Bật “Nhận câu hỏi từ Telegram” trong Cùi Bắp trên máy tính và tắt ở máy này, rồi nhắn lại.';
/**
 * Tin START mang mã nối của trang Cấu hình (`cb` và 12 chữ số). Hai máy dùng chung một bot thì máy đang nghe có khi đọc mất tin này, máy đang nối chờ mãi không thấy. Máy nghe không
 * biết máy kia đã thấy chưa, nên câu trả lời phải đúng cho cả hai trường hợp, và đưa sẵn Chat ID để điền tay.
 */
export const isLinkCode = (start) => /^cb[0-9a-f]{12}$/.test(start || '');
export const linkText = (chatId) => `Có máy vừa nối với bot này. Máy đó đã báo “Xong” là được.\nCòn báo đang chờ thì ở máy đó bấm lại <b>Mở bot của tôi</b> rồi <b>START</b>. Vẫn chưa được thì mở <b>Điền tay, gửi thử</b>, ghi Chat ID <code>${esc(chatId)}</code>, bấm <b>Gửi thử</b>.\n\nGõ /giup để xem cách hỏi bot.`;
export function helpText({ province = '', machine = '' } = {}) {
  return ['<b>Nhắn vài chữ nhớ được, phần mềm tìm trên e-GP rồi trả lời</b>', '',
    '• <b>kè suối Đạ Hàm</b>: nhớ tên con suối, tên hồ là đủ', '• <b>hồ chứa Lâm Đồng dưới 20 tỷ</b>: ghi kèm được tỉnh, giá, năm', '• <b>IB2600123456</b> hoặc <b>PL2600012345</b>: dán mã, dán cả tin nhắn cũng được', '',
    '/mo chỉ gói chưa mở thầu', '/ketqua chỉ gói đã có kết quả', '/nhathau hồ chứa, đập 15 tỷ: nhà thầu nào đủ sức, mạnh tới đâu', '/baocao IB2600123456: gửi tệp báo cáo đánh giá của gói đã có kết quả (máy tính phải đang nhận câu hỏi)', '/theodoi các gói đang theo dõi', '/homnay gói mới và gói sắp đóng thầu', '/bosan các bộ săn chạy mỗi ngày', '/dung dừng lượt đang tìm', '',
    `<i>${province ? `Không ghi tỉnh thì tìm ở ${esc(provinceShort(province))}, tỉnh chọn lần gần nhất. Muốn tìm hết thì ghi thêm “cả nước”. ` : ''}${machine ? `${esc(machine)} của bạn đang nhận câu hỏi. ` : ''}Máy tắt hoặc phần mềm đóng thì câu hỏi được trả lời khi mở lại.</i>`].join('\n');
}
