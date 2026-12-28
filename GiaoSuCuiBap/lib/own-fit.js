/* ============================================================================
 *  GÓI NÀO VỪA SỨC CÔNG TY MÌNH (4.34.0)
 *
 *  Người dùng (27/12/2026): "bạn sẽ tự tìm hằng ngày dựa vào các kê khai năng lực của mình để bạn gửi về cho mình lựa chọn các gói thầu phù hợp".
 *
 *  Hợp đồng tương tự công ty đã khai (và các gói đã trúng trên e-GP, nếu đã đọc) cho ba thứ:
 *    capacityOf()   công ty mạnh ở nhóm công trình nào, hợp đồng lớn nhất còn trong thời hạn tính là bao nhiêu → dự một mình được gói cỡ nào;
 *    fitOf()        một gói thầu CHƯA đọc Chương III: cùng nhóm công trình không, cùng loại việc không, hợp đồng lớn nhất của mình bằng bao nhiêu phần trăm giá gói;
 *    suggestHunts() nên tự tìm bằng những từ nào, ở tỉnh nào.
 *
 *  ĐÂY LÀ ƯỚC LƯỢNG, KHÔNG PHẢI KẾT LUẬN. Căn cứ để ước lượng: ghi chú (13) của Mẫu số 3A (E-HSMT xây lắp qua mạng) kèm Thông tư 79/2025/TT-BTC, theo lời Báo Đấu
 *  thầu trích lại ở mục "Trao đổi nghiệp vụ" ngày 27/5/2026 và 25/8/2026: giá trị V của công trình tương tự "thông thường khoảng 50% giá trị công việc xây lắp của
 *  công trình thuộc gói thầu đang xét", và "có thể yêu cầu giá trị V trong khoảng 40% - 50%" với việc đặc thù hoặc nơi năng lực nhà thầu trên địa bàn còn hạn chế.
 *  Bản gốc thông tư CHƯA được đọc khi viết tệp này. Vì vậy:
 *    · hai ngưỡng 50% và 40% để một chỗ (FIT_FULL, FIT_NEAR), đổi là đổi hết;
 *    · so với GIÁ GÓI THẦU, là số lớn hơn "giá trị công việc xây lắp" nên ước lượng nghiêng về thận trọng;
 *    · câu trả lời luôn kèm tên hợp đồng đem ra so, để người đọc tự thấy máy so với cái gì;
 *    · gói nào đã đọc Chương III thì không dùng ước lượng này nữa mà dùng kết luận của lib/needs-fit.js.
 *  Không biết thì nói không biết: gói chưa rõ giá, tên gói không nói rõ loại công trình, công ty chưa khai gì, đều có trạng thái riêng và không bị bỏ đi.
 *
 *  SO ĐÚNG LOẠI VIỆC TRƯỚC. Hồ sơ đòi công trình tương tự theo "loại kết cấu": gói kè mà đem hợp đồng hồ chứa ra thì có nơi tính, có nơi không. Nên gói kè được so
 *  với hợp đồng kè trước; chỉ có hợp đồng khác loại việc (cùng nhóm thủy lợi) đủ cỡ thì mới chỉ là "sát ngưỡng", và câu trả lời nói rõ là khác loại việc.
 *
 *  VIỆC CHÍNH VÀ HẠNG MỤC. Hợp đồng "Sửa chữa, nâng cấp hồ chứa nước Suối Đá" ghi hạng mục chính "đập đất, tràn xả lũ, khoan phụt chống thấm" là hợp đồng HỒ CHỨA.
 *  Khoan phụt chỉ là một phần giá trị của nó, mà bảng kê không ghi phần đó bao nhiêu tiền. Gặp gói khoan phụt 12 tỷ, đem cả 18,65 tỷ ra so rồi nói "vừa sức" là nói quá:
 *  hồ sơ ghi "công trình thủy lợi cấp III" thì tính cả hợp đồng, còn ghi "hợp đồng khoan phụt chống thấm" thì chỉ tính phần khoan phụt. Vì vậy:
 *    · "vừa sức" chỉ khi loại việc của gói là VIỆC CHÍNH của hợp đồng, tức là tên hợp đồng nói loại việc đó;
 *    · loại việc chỉ thấy ở ô Hạng mục chính thì dừng ở "sát ngưỡng", câu trả lời nói rõ việc chính của hợp đồng đó là gì;
 *    · tên hợp đồng không nói loại việc nào ("Gói thầu số 05: Thi công xây dựng") thì ô Hạng mục chính chính là lời tả hợp đồng, mọi loại việc ghi ở đó đều là việc chính;
 *    · hồ chứa và đập coi là một loại việc: đập là thân của hồ;
 *    · tên có "khoan phụt", "chống thấm" là việc chuyên biệt, hồ hay đập trong tên chỉ là nơi làm ("Khoan phụt chống thấm thân đập hồ X" là gói khoan phụt);
 *    · hồ, đập đứng SAU một loại việc khác cũng chỉ là nơi làm: "Kè bảo vệ bờ hồ Xuân Hương" là kè, "Cống lấy nước hồ Cây Dầu" là cống, "Kênh chính hồ Tuyền Lâm" là kênh;
 *    · gói đã trúng trên e-GP thì loại việc lấy như với gói thầu: theo tên gói trước, tên dự án sau.
 *
 *  Tệp thuần tính toán.
 * ========================================================================== */
import { ownWorks, classesOf, openWork, CLASSES } from './needs-fit.js';
import { moneyShort } from './nl-query.js';
import { monthYear } from './firms.js';
import { TRADE_GROUPS, phraseHits } from './trade-words.js';
import { MAX_PHRASES } from './discover.js';
import { fitMode } from './hunts.js';

/** Hợp đồng lớn nhất cùng loại đạt từ chừng này giá gói thì coi là vừa sức; từ FIT_NEAR tới FIT_FULL là sát ngưỡng. */
export const FIT_FULL = 0.5, FIT_NEAR = 0.4;
/** Số năm hợp đồng còn được tính, đếm lùi từ năm đóng thầu. Mẫu hồ sơ để chủ đầu tư tự ghi mốc; 5 năm là mức rộng hay gặp. */
export const FIT_YEARS = 5;
export const FIT_STATE = Object.freeze({
  vua: { label: 'Vừa sức', mark: '🎯', tone: 'good' }, sat: { label: 'Sát ngưỡng', mark: '⚖️', tone: 'warn' }, lon: { label: 'Lớn hơn sức một mình', mark: '🤝', tone: 'warn' },
  khac: { label: 'Khác loại công trình', mark: '↔️', tone: 'bad' }, cu: { label: 'Hợp đồng đã cũ', mark: '⏳', tone: 'warn' }, 'lien-danh': { label: 'Chỉ có hợp đồng liên danh', mark: '🤝', tone: 'warn' },
  'chua-gia': { label: 'Chưa rõ giá gói', mark: 'ℹ️', tone: 'info' }, 'chua-ro': { label: 'Chưa rõ loại công trình', mark: 'ℹ️', tone: 'info' }, 'chua-khai': { label: 'Chưa khai hợp đồng', mark: 'ℹ️', tone: 'info' }
});
/** Bộ săn "chỉ báo gói vừa sức" giữ những trạng thái này. Chưa đủ dữ liệu để kết luận thì giữ: bỏ đi là kết luận từ chỗ không biết
    (hợp đồng liên danh chưa khai phần mình làm cũng là chưa biết, không phải không đủ). */
const KEPT = new Set(['vua', 'sat', 'chua-gia', 'chua-ro', 'chua-khai', 'lien-danh']);
export const fitKept = (fit) => !fit || KEPT.has(fit.state);
/** Vì sao bộ săn "chỉ báo gói vừa sức" không báo một gói, để câu cuối tin nói rõ chứ không gộp chung. */
const SKIP_WHY = [['lon', 'lớn hơn sức một mình'], ['khac', 'khác loại công trình'], ['cu', 'mình chỉ còn hợp đồng đã quá hạn tính']];
/**
 * "2 gói chưa mở lớn hơn sức một mình" · "5 gói chưa mở (3 lớn hơn sức một mình, 2 khác loại công trình)". Không bỏ gói nào thì chuỗi rỗng.
 * @param {{skipped?:number, why?:Record<string, number>}} fit như `judge()` của lib/runtime-hunt.js trả về
 */
export function skipText(fit) {
  const total = Number(fit?.skipped) || 0; if (!total) return '';
  const parts = SKIP_WHY.filter(([state]) => fit.why?.[state] > 0).map(([state, label]) => ({ count: fit.why[state], label }));
  return `${total} gói chưa mở${parts.length === 1 && parts[0].count === total ? ` ${parts[0].label}` : parts.length ? ` (${parts.map((one) => `${one.count} ${one.label}`).join(', ')})` : ''}`;
}

const at = (value) => Date.parse(value || '') || 0;
/** Loại công trình người dùng đã chọn cho hợp đồng mà tự nó nói một loại việc. Chỉ dùng khi cả tên lẫn hạng mục chính đều không nói loại việc nào. */
const TYPE_HINT = { 'ke-bo': 'kè' };
/** Các công trình của mình (lib/needs-fit.js), kèm phần chữ để nhận loại việc: hạng mục chính (`more`) và loại đã chọn (`hint`) của hợp đồng tự khai, tên gói (`more`) của gói đã trúng. */
function worksOf(own = {}) {
  const extra = new Map([...(own.contracts || []).map((one) => [`khai:${one.id}`, { more: one.works || '', hint: TYPE_HINT[one.workType] || '' }]), ...(own.rows || []).map((row) => [`egp:${row.no}`, { more: row.project && row.name && row.project !== row.name ? row.name : '', hint: '' }])]);
  return ownWorks(own).map((work) => ({ ...work, ...(extra.get(`${work.from}:${work.no}`) || { more: '', hint: '' }) }));
}
const VN_YEAR = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric' });
const yearOf = (ms) => Number(VN_YEAR.format(ms));
const labelOf = (ids) => ids.map((id) => CLASSES.find((one) => one.id === id)?.label).filter(Boolean).join(', ');
const best = (list) => list.reduce((top, one) => (one.value > 0 && (!top || one.value > top.value) ? one : top), null);
const clip = (text, max) => { const one = String(text ?? '').replace(/\s+/g, ' ').trim(); return one.length > max ? `${one.slice(0, max - 1).trimEnd()}…` : one; };
/** "“Hồ chứa nước Suối Đá”, 18,65 tỷ (6/2024)" · hợp đồng người khai ghi là đang làm: "…, 12 tỷ (đang thi công)" */
const tell = (work, max = 70) => `“${clip(work.name, max)}”, ${moneyShort(work.value)}${work.open ? ' (đang thi công)' : at(work.when) ? ` (${work.from === 'khai' && !work.day ? work.when.slice(0, 4) : monthYear(work.when)})` : ''}`;
const capital = (text) => `${text[0].toLocaleUpperCase('vi-VN')}${text.slice(1)}`;
/** Mốc ngày: hợp đồng hoàn thành từ 1/1 của năm (năm đóng thầu − FIT_YEARS) trở đi mới đem ra tính. */
export const sinceOf = (now = Date.now(), years = FIT_YEARS) => `${yearOf(now) - years}-01-01`;

/* ------------------------------------------------------------------ loại việc --- */
/* Mỗi nhóm việc một cụm để hỏi e-GP. Cụm của nhóm nước lấy theo cách gọi ở lib/trade-words.js; "hồ chứa" tìm cả "hồ", "kênh mương" tìm cả "kênh", "mương". */
const WATER_PHRASE = { 'ho-dap': 'hồ chứa', dap: 'đập', 'chong-tham': 'khoan phụt', ke: 'kè', kenh: 'kênh mương', cong: 'cống', 'tram-bom': 'trạm bơm', 'thuy-loi': 'thủy lợi', 'cap-nuoc': 'cấp nước' };
const OTHER_GROUPS = [
  { id: 'de', words: ['đê điều', 'đê bao', 'tuyến đê', 'đê'], phrase: 'đê' }, { id: 'nao-vet', words: ['nạo vét', 'khơi thông'], phrase: 'nạo vét' },
  { id: 'duong', words: ['đường giao thông', 'đường bê tông', 'đường nhựa', 'mặt đường', 'nền đường', 'tuyến đường', 'đường'], phrase: 'đường giao thông' }, { id: 'cau', words: ['cầu dân sinh', 'cầu bê tông', 'cầu'], phrase: 'cầu' },
  { id: 'ha-tang', words: ['hạ tầng kỹ thuật', 'san nền', 'khu dân cư', 'khu tái định cư'], phrase: 'hạ tầng kỹ thuật' }, { id: 'thoat-nuoc', words: ['thoát nước'], phrase: 'thoát nước' },
  { id: 'truong', words: ['trường học', 'trường mầm non', 'trường mẫu giáo', 'trường tiểu học', 'trường thcs', 'trường thpt', 'phòng học', 'nhà học'], phrase: 'trường học' }, { id: 'tru-so', words: ['trụ sở', 'nhà làm việc'], phrase: 'trụ sở' },
  { id: 'chieu-sang', words: ['chiếu sáng'], phrase: 'chiếu sáng' }
];
const WORD_GROUPS = [...TRADE_GROUPS.filter((group) => WATER_PHRASE[group.id]).map((group) => ({ id: group.id, words: group.words, phrase: WATER_PHRASE[group.id] })), ...OTHER_GROUPS];
/** Cụm gọi chung cả một nhóm: tìm bằng chữ này ra rất rộng, nên xếp sau các cụm gọi đúng loại việc. */
const GENERIC = new Set(['thủy lợi', 'hạ tầng kỹ thuật']);
const groupLabel = (id) => WORD_GROUPS.find((group) => group.id === id)?.phrase || '';
/* "ĐƯỜNG" KHÔNG PHẢI ĐƯỜNG GIAO THÔNG. Đường tràn xả lũ là tràn của hồ đập; đường hầm là hầm; còn "cống qua đường", "kè bảo vệ đường", "mương dọc đường" thì
   đường chỉ là chỗ công trình nằm cạnh. Không gỡ các cụm này ra thì gói tràn xả lũ sẽ được đem so với hợp đồng làm đường. "Đường tràn qua suối" (ngầm tràn) vẫn là đường. */
const NOT_ROAD = /đường\s+(?:tràn\s+(?:xả|tháo)\s+lũ|hầm)|(?:qua|dọc|ven|bên|vệ|mép|lề)\s+đường/giu, SPILLWAY = /đường\s+tràn/giu, CAUSEWAY = /(?:ngầm|cầu)\s+tràn/giu, DAM = /(?:^|[^\p{L}])(?:hồ|đập)(?=[^\p{L}]|$)/iu;
function roadless(text) {
  const one = String(text).normalize('NFC').replace(NOT_ROAD, (hit) => (/tràn/iu.test(hit) ? ' tràn xả lũ ' : /hầm/iu.test(hit) ? ' hầm ' : ' . '));
  // "Đường tràn", "ngầm tràn", "cầu tràn" qua suối là công trình giao thông; chỉ khi tên có hồ hoặc đập thì "đường tràn" mới là tràn của hồ đập.
  return (DAM.test(one) ? one.replace(SPILLWAY, ' tràn ') : one.replace(SPILLWAY, ' đường ')).replace(CAUSEWAY, ' cầu ');
}
/** Các loại việc có mặt trong một đoạn chữ (tên gói, tên dự án, hạng mục chính). */
export const groupsOf = (...texts) => { const text = roadless(texts.filter(Boolean).join(' . ')); return text.trim() ? WORD_GROUPS.filter((group) => !GENERIC.has(group.phrase) && phraseHits(text, group.words).length).map((group) => group.id) : []; };
/** Hồ chứa và đập coi là một loại việc (đập là thân của hồ). Khoan phụt, chống thấm là việc chuyên biệt: có nó trong tên thì hồ, đập trong tên chỉ là nơi làm. */
const TWIN = ['ho-dap', 'dap'], SPECIAL = ['chong-tham'];
const narrow = (ids) => (ids.some((id) => SPECIAL.includes(id)) ? ids.filter((id) => !TWIN.includes(id)) : ids);
/* NƠI LÀM KHÔNG PHẢI LOẠI VIỆC. "Cống lấy nước hồ Cây Dầu", "Kè bảo vệ bờ hồ Xuân Hương", "Kênh chính hồ Tuyền Lâm", "Đường quản lý hồ chứa nước X": hồ, đập đứng ngay
   SAU một loại việc khác, trong cùng một vế của tên, chỉ nói công trình nằm ở đâu. Còn "Hồ chứa nước X: kênh chính", "Sửa chữa đập, cống lấy nước hồ X",
   "Nâng cấp kênh tưới và sửa chữa đập dâng X" thì hồ, đập mở đầu tên hoặc mở đầu một vế (sau dấu phẩy, chữ "và"): đó là việc của gói. Chỉ khi MỌI chỗ nhắc hồ, đập
   trong tên đều là nơi làm thì mới bỏ. Tên gõ không dấu thì không dò được: giữ nguyên mọi loại việc, không đoán. */
const CLAUSE = /[,;:+&()/]|(?:^|[^\p{L}])(?:và|cùng|kết hợp|kèm)(?=[^\p{L}])/giu;
const finder = (ids, flags) => new RegExp(`(?:^|[^\\p{L}])(?:${ids.flatMap((id) => WORD_GROUPS.find((group) => group.id === id).words).sort((a, b) => b.length - a.length).map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?=[^\\p{L}]|$)`, flags);
/** Các loại việc của MỘT cái tên (tên gói, tên dự án, tên hợp đồng), đã bỏ hồ, đập chỉ là nơi làm. */
function placeless(name) {
  const ids = groupsOf(name), twins = ids.filter((id) => TWIN.includes(id)), rest = ids.filter((id) => !TWIN.includes(id)); if (!twins.length || !rest.length) return ids;
  const text = roadless(name).toLocaleLowerCase('vi-VN'), hits = [...text.matchAll(finder(twins, 'giu'))], other = finder(rest, 'iu'); if (!hits.length) return ids;
  // Vế đứng ngay trước chỗ nhắc hồ, đập (tính từ dấu ngắt gần nhất) có nói một loại việc khác thì chỗ nhắc đó là nơi làm.
  const placed = (hit) => { const before = text.slice(0, hit.index + 1), cut = [...before.matchAll(CLAUSE)].reduce((end, mark) => Math.max(end, mark.index + mark[0].length), 0); return other.test(before.slice(cut)); };
  return hits.every(placed) ? rest : ids;
}
/** Trong `ids` có loại việc đang hỏi không. */
const hits = (ids, asked) => ids.some((id) => asked.includes(id)) || (ids.some((id) => TWIN.includes(id)) && asked.some((id) => TWIN.includes(id)));
/**
 * Việc chính của một công trình của mình, và mọi loại việc có mặt trong nó.
 * Hợp đồng tự khai: việc chính theo TÊN hợp đồng; tên không nói loại việc nào thì theo ô Hạng mục chính, rồi mới tới Loại công trình đã chọn (Kè bờ).
 * Các loại việc khác ghi ở ô Hạng mục chính là phần việc bên trong.
 * Gói đã trúng trên e-GP: như một gói thầu (packGroups), không tính thêm loại việc chỉ có ở tên dự án, vì gói kênh của dự án hồ chứa không phải hợp đồng hồ chứa.
 */
function sortWork(work) {
  if (work.from === 'egp') { const main = packGroups({ name: work.more || work.name, project: work.more ? work.name : '' }); return { main, groups: main }; }
  const named = narrow(placeless(work.name)), inside = groupsOf(work.more), main = named.length ? named : inside.length ? inside : groupsOf(work.hint);
  return { main, groups: [...new Set([...main, ...inside])] };
}
const withGroups = (works) => works.map((work) => (work.groups ? work : { ...work, ...sortWork(work) }));
/** Tên các loại việc chính của một công trình: "hồ chứa", "kè, đường giao thông". */
const mainLabel = (work) => (work.main || []).map(groupLabel).filter(Boolean).join(', ');
/** Các công trình của mình đã xếp sẵn loại việc. Trang chấm cả trăm gói thì tính một lần rồi đưa vào `fitOf(pack, own, { works })`. */
export const fitWorks = (own) => withGroups(worksOf(own));
/** Mức hợp đáng hiện trên thẻ gói: có điều để nói. "Chưa khai", "chưa rõ loại", "chưa rõ giá" thì không lặp lại trên từng thẻ. */
const TOLD = new Set(['vua', 'sat', 'lon', 'khac', 'cu', 'lien-danh']);
export const fitTold = (fit) => Boolean(fit && TOLD.has(fit.state));
/**
 * Loại việc CỦA GÓI. Tên gói nói rõ hơn tên dự án ("Xây lắp hệ thống kênh" của dự án hồ chứa là gói kênh), nên có thì theo tên gói; tên gói chỉ ghi
 * "Thi công xây dựng" thì theo tên dự án. Tên gói nhắc hai loại việc ("kè và đường dẫn") mà dự án chỉ nói một ("Kè chống sạt lở…") thì việc chính là loại có ở cả hai.
 * Tên có "khoan phụt", "chống thấm" là gói chuyên việc đó: hồ, đập trong tên chỉ là nơi làm. Hồ, đập đứng sau một loại việc khác ("cống lấy nước hồ Cây Dầu") cũng chỉ là nơi làm.
 */
export function packGroups(pack = {}) {
  const mine = narrow(placeless(pack.name)), whole = narrow(placeless(pack.project)); if (!mine.length) return whole;
  const both = mine.length > 1 ? mine.filter((id) => whole.includes(id)) : []; return both.length ? both : mine;
}

/**
 * Sức của công ty theo từng nhóm công trình.
 * @param {{rows?:object[], contracts?:object[]}} own như `own()` của lib/runtime-needs.js: gói đã trúng trên e-GP và hợp đồng tự khai
 * @returns {{since:string, total:number, usable:number, classes:{id:string, label:string, count:number, fresh:number, best:object|null, alone:number, near:number, old:object|null, joint:number}[], groups:object[], unknown:number}}
 *   `classes`: theo nhóm công trình (thủy lợi, giao thông…) · `groups`: theo loại việc (hồ chứa, kè, kênh mương…), cùng các trường
 *   `alone`: giá gói lớn nhất mà hợp đồng lớn nhất còn đạt FIT_FULL · `near`: tới mức FIT_NEAR · `old`: hợp đồng lớn nhất đã quá hạn tính · `joint`: số hợp đồng liên danh chưa khai phần mình làm
 *   `part` (chỉ ở `groups`): loại việc này mới có ở dạng một phần trong hợp đồng khác việc chính; khi đó `best` rỗng và không có con số
 *   `soon` (chỉ ở `groups`): hợp đồng đúng loại việc lớn nhất mà CHƯA XONG (đang thi công, hoặc ngày hoàn thành còn ở phía trước); cũng không có con số.
 *   Hợp đồng chưa xong không bao giờ làm ra con số: hồ sơ mời thầu thường chỉ tính hợp đồng đã hoàn thành hoặc đã xong phần lớn.
 */
export function capacityOf(own = {}, { now = Date.now(), years = FIT_YEARS } = {}) {
  const works = withGroups(worksOf(own)), since = sinceOf(now, years), inTime = (work) => !at(work.when) || at(work.when) >= at(since), ready = (work) => !openWork(work, now);
  // Theo từng loại việc: gói kè thì hồ sơ thường đòi hợp đồng kè, nên con số đáng tin nhất là hợp đồng lớn nhất của đúng loại việc đó.
  const groups = WORD_GROUPS.filter((group) => !GENERIC.has(group.phrase)).map((group) => {
    const all = works.filter((work) => work.groups.includes(group.id)), solo = all.filter((work) => !work.joint), isMain = (work) => hits(work.main || work.groups || [], [group.id]);
    // Con số chỉ lấy từ hợp đồng mà loại việc này là việc chính. Loại việc mới có ở dạng một phần trong hợp đồng khác (`part`) thì nêu tên hợp đồng, không ra số.
    const top = best(solo.filter((work) => isMain(work) && inTime(work) && ready(work))), soon = top ? null : best(solo.filter((work) => isMain(work) && inTime(work) && !ready(work))), part = top || soon ? null : best(solo.filter((work) => !isMain(work) && inTime(work)));
    return { id: group.id, label: group.phrase, count: all.length, best: top, part, soon, alone: top ? Math.round(top.value / FIT_FULL) : 0, near: top ? Math.round(top.value / FIT_NEAR) : 0, old: top || part || soon ? null : best(solo.filter((work) => !inTime(work))), joint: all.length - solo.length };
  }).filter((group) => group.count).sort((a, b) => (b.best?.value || 0) - (a.best?.value || 0) || (b.soon?.value || 0) - (a.soon?.value || 0) || (b.part?.value || 0) - (a.part?.value || 0) || b.count - a.count);
  const classes = CLASSES.map((kind) => {
    const all = works.filter((work) => work.classes.includes(kind.id)), solo = all.filter((work) => !work.joint), fresh = solo.filter((work) => inTime(work) && ready(work)), top = best(fresh);
    return { id: kind.id, label: kind.label, count: all.length, fresh: fresh.length, best: top, alone: top ? Math.round(top.value / FIT_FULL) : 0, near: top ? Math.round(top.value / FIT_NEAR) : 0, old: best(solo.filter((work) => !inTime(work))), joint: all.length - solo.length };
  }).filter((kind) => kind.count).sort((a, b) => (b.best?.value || 0) - (a.best?.value || 0) || b.count - a.count);
  return { since, total: works.length, usable: works.filter((work) => !work.joint && inTime(work) && ready(work) && work.classes.length).length, classes, groups, unknown: works.filter((work) => !work.classes.length).length };
}

/**
 * Một gói thầu chưa đọc Chương III có vừa sức không.
 * @param {{name:string, project?:string, price?:number|null, closeDate?:string|null}} pack
 * @param {{rows?:object[], contracts?:object[]}} own
 * @returns {{state:string, label:string, mark:string, tone:string, text:string, ratio:number, share:number, work:object|null, kind:string}}
 *   `ratio`: hợp đồng lớn nhất cùng loại chia giá gói · `share`: đi liên danh thì nhận được tới chừng này phần trăm gói (0 khi không tính)
 *   `part`: hợp đồng đem ra so chỉ có loại việc của gói ở dạng một phần bên trong (việc chính của nó là loại khác) · `other`: hợp đồng đem ra so khác loại việc
 *   `soon`: hợp đồng đem ra so CHƯA XONG tính tới ngày đóng thầu của gói (người khai ghi đang thi công, hoặc ngày hoàn thành còn ở phía trước). Hợp đồng như vậy
 *   không bao giờ cho ra "vừa sức": hồ sơ mời thầu thường chỉ tính hợp đồng đã hoàn thành hoặc đã xong phần lớn.
 */
export function fitOf(pack = {}, own = {}, { now = Date.now(), years = FIT_YEARS, works = null } = {}) {
  const all = works || withGroups(worksOf(own)), ids = classesOf(pack.project, pack.name), kind = labelOf(ids), price = Number(pack.price) > 0 ? Number(pack.price) : 0;
  const make = (state, text, more = {}) => ({ state, ...FIT_STATE[state], text, ratio: 0, share: 0, work: null, kind, ...more });
  if (!all.length) return make('chua-khai', 'Chưa khai hợp đồng tương tự nào để so. Khai ở trang Năng lực công ty › Hợp đồng tương tự.');
  if (!ids.length) return make('chua-ro', 'Tên gói và tên dự án không nói rõ loại công trình: chưa so được với hợp đồng của mình.');
  const closing = at(pack.closeDate) > now ? at(pack.closeDate) : now, since = sinceOf(closing, years), inTime = (work) => !at(work.when) || at(work.when) >= at(since);
  const kindred = all.filter((work) => work.classes.some((id) => ids.includes(id)));
  if (!kindred.length) return make('khac', `Khác loại: gói thuộc nhóm ${kind}, mình chưa có công trình nhóm này trong danh sách.`);
  const solo = kindred.filter((work) => !work.joint), fresh = solo.filter(inTime), any = best(fresh), old = best(solo.filter((work) => !inTime(work)));
  if (!any && old) return make('cu', `Hợp đồng ${kind} của mình đều xong trước ${since.slice(0, 4)}, nhiều hồ sơ không còn tính. Lớn nhất ${tell(old)}.`, { work: old });
  if (!any) return make('lien-danh', `Mình chỉ có hợp đồng ${kind} làm liên danh mà chưa khai phần mình làm: chưa so được cỡ gói.`);
  // Đúng loại việc của gói (kè với kè, hồ chứa với hồ chứa). Tên gói không nói rõ loại việc thì so trong cả nhóm.
  const asked = packGroups(pack), what = asked.map(groupLabel).join(', '), inMain = (work) => hits(work.main || work.groups || [], asked), inAsked = (work) => inMain(work) || hits(work.groups || [], asked);
  // Hợp đồng CHƯA XONG tính tới ngày đóng thầu không được đem ra kết luận "vừa sức". `done`: các hợp đồng đã xong, còn trong hạn; `soon`: hợp đồng đúng loại việc lớn nhất mà chưa xong.
  const ready = (work) => !openWork(work, closing), done = fresh.filter(ready), wide = best(done), soon = best(fresh.filter((work) => !ready(work) && (!asked.length || inMain(work))));
  const percent = (work) => Math.floor((work.value / price) * 100), unripe = 'Hồ sơ thường chỉ tính hợp đồng đã hoàn thành hoặc đã xong phần lớn';
  if (!wide) {   // còn trong hạn chỉ có hợp đồng chưa xong
    if (!price) return make('chua-gia', `Chưa rõ giá gói. Hợp đồng ${kind} lớn nhất của mình: ${tell(any)}, chưa xong.`, { work: any, soon: true });
    const top = soon && soon.value / price >= FIT_NEAR ? soon : any, low = top.value / price, other = asked.length > 0 && !inMain(top), share = Math.max(1, Math.min(99, Math.floor((low / FIT_FULL) * 100)));
    if (low >= FIT_NEAR) return make('sat', `Mình mới có hợp đồng chưa xong${other ? `, lại khác loại việc với gói (${what})` : ''}: ${tell(top)}, bằng ${percent(top)}% giá gói. ${unripe}: đọc Chương III rồi hãy quyết.`, { ratio: low, work: top, soon: true, other });
    return make('lon', `Lớn hơn sức một mình: hợp đồng ${kind} lớn nhất của mình là ${tell(top)}, bằng ${percent(top)}% giá gói, lại chưa xong. Đi liên danh thì nhận được tới khoảng ${share}% gói.`, { ratio: low, share, work: top, soon: true, other });
  }
  // `same`: hợp đồng mà loại việc của gói là VIỆC CHÍNH. `part`: loại việc đó chỉ là một phần trong hợp đồng khác việc chính (khoan phụt trong hợp đồng hồ chứa).
  const same = asked.length ? best(done.filter(inMain)) : wide, part = asked.length ? best(done.filter((work) => !inMain(work) && inAsked(work))) : null;
  // Có hợp đồng đúng loại việc nhưng đã quá hạn tính, hoặc chưa xong, thì nói vậy, không nói là chưa có.
  const stale = !same && !part && !soon && asked.length ? best(solo.filter((work) => !inTime(work) && inAsked(work))) : null;
  const lacking = stale ? `hợp đồng đúng loại việc (${what}) của mình đều xong trước ${since.slice(0, 4)}` : soon && asked.length ? `hợp đồng đúng loại việc (${what}) của mình chưa xong` : `chưa có hợp đồng đúng loại việc (${what})`;
  // Gói thuộc hai nhóm ("kè và đường dẫn": thủy lợi, giao thông) thì hợp đồng đem ra so thuộc nhóm nào nói đúng nhóm đó.
  const kinOf = (work) => labelOf(ids.filter((id) => work.classes.includes(id))) || kind;
  if (!price) return make('chua-gia', `Chưa rõ giá gói. Hợp đồng ${same ? (asked.length ? what : kind) : kind} lớn nhất của mình: ${tell(same || wide)}.`, { work: same || wide });
  const basis = (work) => `mình có ${tell(work)}, bằng ${percent(work)}% giá gói`, ratio = same ? same.value / price : 0, wider = wide.value / price;
  if (same && ratio >= FIT_FULL) return make('vua', `Vừa sức: ${basis(same)}.`, { ratio, work: same });
  if (same && ratio >= FIT_NEAR) return make('sat', `Sát ngưỡng: ${basis(same)}. Hồ sơ thường đòi khoảng 50%, có nơi 40–50%: đọc Chương III rồi hãy quyết.`, { ratio, work: same });
  // Cả hợp đồng thì đủ cỡ, nhưng loại việc của gói chỉ là một phần trong đó: không biết phần ấy bao nhiêu tiền, nên dừng ở "sát ngưỡng" và nói rõ việc chính của hợp đồng.
  const lead = same ? (asked.length ? `Đúng loại việc (${what}) ${basis(same)}.` : `${capital(basis(same))}.`) : '', partly = part ? part.value / price : 0, pending = soon ? soon.value / price : 0;
  if (part && partly >= FIT_NEAR && (!same || part.value > same.value)) return make('sat', `${lead ? `${lead} Còn` : 'Mình có'} ${tell(part)}${lead ? ' thì' : ','} bằng ${percent(part)}% giá gói, nhưng việc chính của hợp đồng đó là ${mainLabel(part)}, ${what} chỉ là một phần trong đó: hồ sơ chỉ tính riêng phần ${what} thì có thể không đủ. Đọc Chương III rồi hãy quyết.`, { ratio: partly, work: part, part: true });
  // Đúng loại việc và đủ cỡ, nhưng hợp đồng đó chưa xong: cũng dừng ở "sát ngưỡng".
  if (soon && pending >= FIT_NEAR) return make('sat', `${lead ? `${lead} Còn` : 'Mình có'} ${tell(soon)}${lead ? ' thì' : ','} bằng ${percent(soon)}% giá gói, nhưng hợp đồng đó chưa xong. ${unripe}: đọc Chương III rồi hãy quyết.`, { ratio: pending, work: soon, soon: true });
  // Chỉ hợp đồng KHÁC loại việc mới đủ cỡ: hồ sơ tính hay không là tuỳ cách ghi "loại kết cấu", nên dừng ở "sát ngưỡng".
  const inside = part ? `hợp đồng có phần việc ${what} lớn nhất của mình là ${tell(part)}, bằng ${percent(part)}% giá gói` : '', opener = lead || `${capital(inside || lacking)}.`;
  if (wide !== same && wide !== part && wider >= FIT_NEAR) return make('sat', `${opener} Khác loại việc nhưng cùng nhóm ${kinOf(wide)} thì có ${tell(wide)}, bằng ${percent(wide)}% giá gói: hồ sơ tính hay không tuỳ cách ghi loại kết cấu.`, { ratio: wider, work: wide, other: true });
  // Liên danh: mỗi thành viên được xét theo phần việc mình nhận, nên phần nhận được bị chặn bởi hợp đồng lớn nhất của mình.
  const top = same || part || wide, low = top.value / price, share = Math.max(1, Math.min(99, Math.floor((low / FIT_FULL) * 100)));
  return make('lon', `Lớn hơn sức một mình: ${same ? basis(top) : part ? inside : `${lacking}; cùng nhóm ${kinOf(top)} ${basis(top)}`}. Đi liên danh thì nhận được tới khoảng ${share}% gói.`, { ratio: low, share, work: top, other: !same, part: !same && Boolean(part) });
}
/** Chấm cả danh sách gói. Chỉ gói chưa mở thầu mới chấm: gói đã mở thì không còn dự được. */
export function fitPacks(packs, own, options = {}) {
  const works = withGroups(worksOf(own));
  return (packs || []).map((pack) => (pack.side === 'da' ? pack : { ...pack, fit: fitOf(pack, own, { ...options, works }) }));
}
/** Kết luận của Chương III (lib/needs-fit.js asksOf) đổi sang cùng thang với ước lượng, để gói đã đọc hồ sơ không bị ước lượng đè lên. */
/* 4.35.0: "Đủ hợp đồng tương tự, còn thiếu nhân sự / thiết bị" đứng cùng bậc với "còn vướng tài chính": hợp đồng tương tự đã đủ, còn một việc phải lo trước ngày nộp. */
const VERDICT_STATE = [[/^Công ty mình đủ|không đòi hợp đồng tương tự/, 'vua'], [/^Có thể đủ|còn vướng tài chính|còn thiếu (?:nhân sự|thiết bị)/, 'sat'], [/^Dự một mình chưa đủ/, 'lon'], [/^Khác nghề/, 'khac']];
export function fitFromAsks(asks) {
  const title = String(asks?.title || ''), state = title ? VERDICT_STATE.find(([test]) => test.test(title))?.[1] : '';
  return state ? { state, ...FIT_STATE[state], text: `Theo Chương III đã đọc: ${title}.`, ratio: 0, share: 0, work: null, kind: '', read: true } : null;
}
/** Mức hợp của một gói để hiện và để lọc: gói đã đọc Chương III thì theo hồ sơ, chưa đọc thì theo ước lượng. */
export const fitFor = (pack) => fitFromAsks(pack?.asks) || pack?.fit || null;

/* ------------------------------------------------------------------ nên tự tìm bằng từ nào --- */
/**
 * Các cụm nên tự tìm, rút từ tên và hạng mục chính của hợp đồng đã khai, xếp theo số hợp đồng rồi theo giá trị.
 * Chỉ nhìn hợp đồng TỰ KHAI: gói trúng trên e-GP đã được tính vào sức của công ty, còn muốn tìm việc gì là điều người dùng nói ra bằng bảng kê.
 * @returns {{phrase:string, count:number, value:number}[]}
 */
export function huntWords(contracts = []) {
  const tally = new Map(), add = (phrase, value) => { const had = tally.get(phrase) || { phrase, count: 0, value: 0 }; tally.set(phrase, { ...had, count: had.count + 1, value: Math.max(had.value, value) }); };
  for (const one of contracts || []) {
    if (!one?.name) continue; const text = [one.name, one.works].filter(Boolean).join(' . '), value = Number(one.ownValue) || Number(one.price) || 0;
    // Loại việc xếp đúng như khi chấm gói (sortWork): hồ, đập chỉ là nơi làm thì không thành cụm để tìm, "đường tràn xả lũ" không thành "đường giao thông".
    // Cụm gọi cả một nhóm ("thủy lợi", "hạ tầng kỹ thuật") thì lấy theo chữ có trong tên.
    const ids = sortWork({ from: 'khai', name: one.name, more: one.works || '', hint: TYPE_HINT[one.workType] || '' }).groups;
    for (const group of WORD_GROUPS) if (GENERIC.has(group.phrase) ? phraseHits(text, group.words).length : ids.includes(group.id)) add(group.phrase, value);
    // Hợp đồng chọn loại Thủy lợi mà tên không có từ nào ở trên (ví dụ "Công trình thủy lợi Ia Mơr") vẫn phải tìm được bằng chữ "thủy lợi".
    if (one.workType === 'thuy-loi' && !phraseHits(text, ['thủy lợi']).length) add('thủy lợi', value);
  }
  // Cụm gọi đúng loại việc trước; "thủy lợi", "hạ tầng kỹ thuật" gọi cả một nhóm, tìm ra rất rộng, nên đứng sau.
  return [...tally.values()].sort((a, b) => Number(GENERIC.has(a.phrase)) - Number(GENERIC.has(b.phrase)) || b.count - a.count || b.value - a.value || a.phrase.localeCompare(b.phrase, 'vi'));
}
/** Các tỉnh đã làm, tỉnh làm nhiều đứng trước. */
export function huntProvinces(contracts = []) {
  const tally = new Map();
  for (const one of contracts || []) { const name = String(one?.province || '').replace(/^(?:tỉnh|thành phố|tp\.?)\s+/iu, '').trim(); if (name) tally.set(name.toLocaleLowerCase('vi-VN'), { name, count: (tally.get(name.toLocaleLowerCase('vi-VN'))?.count || 0) + 1 }); }
  return [...tally.values()].sort((a, b) => b.count - a.count).map((one) => one.name);
}
/** Mỗi bộ săn tìm tối đa bốn cụm (giới hạn của bộ máy tìm theo từ): chia các cụm thành từng bộ, tối đa `max` bộ. */
export const HUNT_SETS_MAX = 3;
/**
 * Các bộ săn nên tạo để tự tìm gói hợp năng lực.
 * @param {object[]} contracts hợp đồng tự khai · `province`: tỉnh người dùng chọn (trống thì lấy tỉnh đã làm nhiều nhất) · `times`: giờ chạy của bộ đầu, các bộ sau lệch 15 phút
 * @returns {{hunts:object[], left:string[], words:object[], provinces:string[]}} `left`: cụm chưa đưa vào bộ nào
 */
export function suggestHunts(contracts = [], { province = '', time = '06:05', fit = 'vua', telegram = true, max = HUNT_SETS_MAX } = {}) {
  const words = huntWords(contracts), provinces = huntProvinces(contracts), where = String(province || '').trim() || provinces.slice(0, 2).join(', '), phrases = words.map((one) => one.phrase), hunts = [];
  const [hour, minute] = /^([01]\d|2[0-3]):([0-5]\d)$/.test(time) ? time.split(':').map(Number) : [6, 5];
  for (let i = 0; i < phrases.length && hunts.length < max; i += MAX_PHRASES) {
    const part = phrases.slice(i, i + MAX_PHRASES), minutes = (hour * 60 + minute + hunts.length * 15) % 1440, clock = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
    hunts.push({ name: clip(`Hợp năng lực: ${part.join(', ')}`, 70), kind: 'words', enabled: true, telegram: Boolean(telegram), times: [clock], fit: fitMode(fit) || 'ghi', criteria: { keyword: part.join(', '), province: where, category: 'XL', days: 365, side: 'chua' } });
  }
  return { hunts, left: phrases.slice(hunts.length * MAX_PHRASES), words, provinces };
}

/* ------------------------------------------------------------------ chữ cho tin Telegram và màn hình --- */
/** Dòng mức hợp của một gói, cho thẻ Telegram: "🎯 Vừa sức: mình có “…”, 18,65 tỷ (6/2024), bằng 62% giá gói." Gói đã mở thầu thì rỗng. */
export function fitLine(pack) { const fit = fitFor(pack); return fit ? `${fit.mark} ${fit.text}` : ''; }
/** Câu tóm sức của công ty, cho đầu tin và đầu trang. */
export function capacityLines(capacity) {
  if (!capacity?.classes?.length) return [];
  return capacity.classes.map((kind) => (kind.best
    ? `${kind.label[0].toLocaleUpperCase('vi-VN')}${kind.label.slice(1)}: lớn nhất ${tell(kind.best, 60)} → dự một mình gói tới khoảng ${moneyShort(kind.alone)}${kind.near > kind.alone ? `, sát ngưỡng tới ${moneyShort(kind.near)}` : ''}.`
    : kind.old ? `${kind.label[0].toLocaleUpperCase('vi-VN')}${kind.label.slice(1)}: hợp đồng đều xong trước ${capacity.since.slice(0, 4)} (lớn nhất ${tell(kind.old, 60)}).` : `${kind.label[0].toLocaleUpperCase('vi-VN')}${kind.label.slice(1)}: chỉ có hợp đồng liên danh chưa khai phần mình làm.`));
}
