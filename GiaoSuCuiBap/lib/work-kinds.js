/* ============================================================================
 *  LOẠI VIỆC CỦA MỘT CÁI TÊN (tách khỏi lib/own-fit.js ở bản 4.36.0)
 *
 *  Tên gói thầu, tên dự án, tên hợp đồng nói công trình làm VIỆC GÌ: hồ chứa, kè, kênh mương, đường giao thông, cầu… Tệp này đọc ra các loại việc đó.
 *  Trước 4.36.0 phần này nằm trong lib/own-fit.js. Tách ra vì lib/needs-fit.js (xếp NHÓM CÔNG TRÌNH của hợp đồng tự khai) nay cũng phải biết việc chính của hợp đồng,
 *  mà own-fit.js lại nhập needs-fit.js: để chung thì hai tệp nhập vòng nhau.
 *
 *  NƠI LÀM KHÔNG PHẢI LOẠI VIỆC. Bảng kê thật đầu tiên người dùng nạp (28/12/2026) cho thấy tên hợp đồng đầy địa danh, và mỗi địa danh bị đọc thành một loại việc:
 *    · "Kiên cố hóa kênh … đoạn từ cầu A đến cầu B": hai cây cầu chỉ là mốc đầu, mốc cuối, vậy mà bảng sức ghi công ty làm được CẦU tới gấp đôi giá trị hợp đồng kênh đó;
 *    · "Cống thoát nước hạ lưu đường ĐT.x": con đường là mốc; "Sửa chữa tuyến đường vào trường tiểu học X": ngôi trường là nơi đường dẫn tới;
 *    · "cống tiêu dưới kênh nhánh cầu Y", "tuyến đường dọc kênh Z": cầu, kênh là chỗ công trình nằm cạnh.
 *  Từ 4.34.0 đã có quy tắc này cho hồ, đập ("Kè bảo vệ bờ hồ X" là kè) và cho đường ("cống qua đường"); 4.36.0 mở rộng cho cầu, trường học, trụ sở, kênh.
 *  Tên gõ không dấu thì không dò được: giữ nguyên mọi loại việc, không đoán.
 *
 *  Tệp thuần tính toán.
 * ========================================================================== */
import { TRADE_GROUPS, phraseHits } from './trade-words.js';

/* Mỗi nhóm việc một cụm để hỏi e-GP. Cụm của nhóm nước lấy theo cách gọi ở lib/trade-words.js; "hồ chứa" tìm cả "hồ", "kênh mương" tìm cả "kênh", "mương". */
const WATER_PHRASE = { 'ho-dap': 'hồ chứa', dap: 'đập', 'chong-tham': 'khoan phụt', ke: 'kè', kenh: 'kênh mương', cong: 'cống', 'tram-bom': 'trạm bơm', 'thuy-loi': 'thủy lợi', 'cap-nuoc': 'cấp nước' };
const OTHER_GROUPS = [
  { id: 'de', words: ['đê điều', 'đê bao', 'tuyến đê', 'đê'], phrase: 'đê' }, { id: 'nao-vet', words: ['nạo vét', 'khơi thông'], phrase: 'nạo vét' },
  { id: 'duong', words: ['đường giao thông', 'đường bê tông', 'đường nhựa', 'mặt đường', 'nền đường', 'tuyến đường', 'đường'], phrase: 'đường giao thông' }, { id: 'cau', words: ['cầu dân sinh', 'cầu bê tông', 'cầu'], phrase: 'cầu' },
  { id: 'ha-tang', words: ['hạ tầng kỹ thuật', 'san nền', 'khu dân cư', 'khu tái định cư'], phrase: 'hạ tầng kỹ thuật' }, { id: 'thoat-nuoc', words: ['thoát nước'], phrase: 'thoát nước' },
  { id: 'truong', words: ['trường học', 'trường mầm non', 'trường mẫu giáo', 'trường tiểu học', 'trường thcs', 'trường thpt', 'phòng học', 'nhà học'], phrase: 'trường học' }, { id: 'tru-so', words: ['trụ sở', 'nhà làm việc'], phrase: 'trụ sở' },
  { id: 'chieu-sang', words: ['chiếu sáng'], phrase: 'chiếu sáng' }
];
export const WORD_GROUPS = [...TRADE_GROUPS.filter((group) => WATER_PHRASE[group.id]).map((group) => ({ id: group.id, words: group.words, phrase: WATER_PHRASE[group.id] })), ...OTHER_GROUPS];
/** Cụm gọi chung cả một nhóm: tìm bằng chữ này ra rất rộng, nên xếp sau các cụm gọi đúng loại việc. */
export const GENERIC = new Set(['thủy lợi', 'hạ tầng kỹ thuật']);
export const groupLabel = (id) => WORD_GROUPS.find((group) => group.id === id)?.phrase || '';

/* "ĐƯỜNG" KHÔNG PHẢI ĐƯỜNG GIAO THÔNG. Đường tràn xả lũ là tràn của hồ đập; đường hầm là hầm; còn "cống qua đường", "kè bảo vệ đường", "mương dọc đường" thì
   đường chỉ là chỗ công trình nằm cạnh. Không gỡ các cụm này ra thì gói tràn xả lũ sẽ được đem so với hợp đồng làm đường. "Đường tràn qua suối" (ngầm tràn) vẫn là đường.
   4.36.0: thêm đường làm MỐC ("hạ lưu đường ĐT.x", "đoạn từ đường A đến đường B"), và đường dây, đường ống, đường điện, đường cáp: lib/text-match.js đã không
   nhận chữ "đường" đứng một mình trong các cụm này, nhưng "TUYẾN ĐƯỜNG ống", "tuyến đường dây" thì vẫn lọt. "Tuyến đường Điện Biên Phủ" là tên một con đường. */
const NOT_ROAD = /đường\s+(?:tràn\s+(?:xả|tháo)\s+lũ|hầm|dây|ống|điện(?!\s+biên)|cáp|truyền|kính)(?![\p{L}])|(?<![\p{L}])(?:qua|dọc|ven|bên|vệ|mép|lề|hạ\s+lưu|thượng\s+lưu|từ|đến|tới|giáp)\s+đường/giu, SPILLWAY = /đường\s+tràn/giu, CAUSEWAY = /(?:ngầm|cầu)\s+tràn/giu, DAM = /(?:^|[^\p{L}])(?:hồ|đập)(?=[^\p{L}]|$)/iu;
/* "CẦU" KHÔNG PHẢI CẦU GIAO THÔNG (4.36.0). Cầu máng là một đoạn kênh; cầu công tác là của cống, của tràn; cầu trục, cầu dao, cầu chì là máy và đồ điện
   ("yêu cầu", "cầu thang" thì lib/text-match.js đã không nhận là cầu). Cầu làm MỐC: "đoạn từ cầu A đến cầu B", "hạ lưu cầu C", "tuyến ống qua cầu D".
   "Cầu qua suối" (cầu đứng trước) vẫn là cầu. */
const AQUEDUCT = /cầu\s+máng/giu, NOT_BRIDGE = /cầu\s+(?:trục|dao|chì|công\s+tác)(?![\p{L}])|(?<![\p{L}])(?:từ|đến|tới|qua|giáp|gần|cạnh|dưới|hạ\s+lưu|thượng\s+lưu)\s+cầu(?![\p{L}])/giu;
/* KÊNH LÀM MỐC (4.36.0): "tuyến đường dọc kênh N1", "cầu qua kênh", "tuyến ống qua mương". "Công trình trên kênh", "bờ kênh", "mái kênh" thì vẫn là việc của kênh. */
const NOT_CANAL = /(?<![\p{L}])(?:dọc|ven|qua)\s+(?:kênh\s+mương|kênh|mương)(?![\p{L}])/giu;
/** Chữ của một cái tên sau khi gỡ các cụm chỉ là mốc, là nơi công trình nằm cạnh. */
function cleaned(text) {
  const one = String(text).normalize('NFC').replace(NOT_ROAD, (hit) => (/tràn/iu.test(hit) ? ' tràn xả lũ ' : /hầm/iu.test(hit) ? ' hầm ' : ' . '));
  // "Đường tràn", "ngầm tràn", "cầu tràn" qua suối là công trình giao thông; chỉ khi tên có hồ hoặc đập thì "đường tràn" mới là tràn của hồ đập.
  return (DAM.test(one) ? one.replace(SPILLWAY, ' tràn ') : one.replace(SPILLWAY, ' đường ')).replace(CAUSEWAY, ' cầu ').replace(AQUEDUCT, ' kênh ').replace(NOT_BRIDGE, ' . ').replace(NOT_CANAL, ' . ');
}
/** Các loại việc có mặt trong một đoạn chữ (tên gói, tên dự án, hạng mục chính). */
export const groupsOf = (...texts) => { const text = cleaned(texts.filter(Boolean).join(' . ')); return text.trim() ? WORD_GROUPS.filter((group) => !GENERIC.has(group.phrase) && phraseHits(text, group.words).length).map((group) => group.id) : []; };
/** Hồ chứa và đập coi là một loại việc (đập là thân của hồ). Khoan phụt, chống thấm là việc chuyên biệt: có nó trong tên thì hồ, đập trong tên chỉ là nơi làm. */
const TWIN = ['ho-dap', 'dap'], SPECIAL = ['chong-tham'];
const narrow = (ids) => (ids.some((id) => SPECIAL.includes(id)) ? ids.filter((id) => !TWIN.includes(id)) : ids);
/* NƠI LÀM KHÔNG PHẢI LOẠI VIỆC. "Cống lấy nước hồ Cây Dầu", "Kè bảo vệ bờ hồ Xuân Hương", "Kênh chính hồ Tuyền Lâm", "Đường quản lý hồ chứa nước X": hồ, đập đứng ngay
   SAU một loại việc khác, trong cùng một vế của tên, chỉ nói công trình nằm ở đâu. Còn "Hồ chứa nước X: kênh chính", "Sửa chữa đập, cống lấy nước hồ X",
   "Nâng cấp kênh tưới và sửa chữa đập dâng X" thì hồ, đập mở đầu tên hoặc mở đầu một vế (sau dấu phẩy, chữ "và"): đó là việc của gói. Chỉ khi MỌI chỗ nhắc hồ, đập
   trong tên đều là nơi làm thì mới bỏ. Tên gõ không dấu thì không dò được: giữ nguyên mọi loại việc, không đoán.
   4.36.0: cầu, trường học, trụ sở cũng vậy. "Tuyến đường vào trường tiểu học X" là đường, "Kè bảo vệ trụ sở UBND xã" là kè, "cống tiêu dưới kênh nhánh cầu Y" là cống và kênh;
   còn "Trường tiểu học X: nhà lớp học và đường nội bộ", "Xây dựng đường và cầu qua suối" thì trường, cầu mở đầu một vế nên vẫn là việc của gói. */
const CLAUSE = /[,;:+&()/]|(?:^|[^\p{L}])(?:và|cùng|kết hợp|kèm)(?=[^\p{L}])/giu;
/* Với cầu, trường, trụ sở thì gạch nối có khoảng trắng hai bên và các chữ "hạng mục", "gồm" cũng mở một vế mới: "Đường ĐT.x – hạng mục cầu Y", "Tuyến đường A - cầu B"
   là có làm cầu. Với hồ, đập thì giữ cách ngắt vế của 4.34.0 ("Kênh chính – hồ X" vẫn là kênh). */
const CLAUSE_WIDE = /[,;:+&()/]|\s[–—-]\s|(?:^|[^\p{L}])(?:và|cùng|kết hợp|kèm|hạng mục|gồm)(?=[^\p{L}])/giu;
const PLACES = [[TWIN, CLAUSE], [['cau'], CLAUSE_WIDE], [['truong'], CLAUSE_WIDE], [['tru-so'], CLAUSE_WIDE]];
const finder = (ids, flags) => new RegExp(`(?:^|[^\\p{L}])(?:${ids.flatMap((id) => WORD_GROUPS.find((group) => group.id === id).words).sort((a, b) => b.length - a.length).map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?=[^\\p{L}]|$)`, flags);
/** Các loại việc của MỘT cái tên (tên gói, tên dự án, tên hợp đồng), đã bỏ hồ, đập, cầu, trường, trụ sở chỉ là nơi làm. */
function placeless(name) {
  let ids = groupsOf(name); if (ids.length < 2) return ids;
  const text = cleaned(name).toLocaleLowerCase('vi-VN');
  // Vế đứng ngay trước chỗ nhắc (tính từ dấu ngắt gần nhất) có nói một loại việc khác thì chỗ nhắc đó là nơi làm.
  const placed = (other, marks) => (hit) => { const before = text.slice(0, hit.index + 1), cut = [...before.matchAll(marks)].reduce((end, mark) => Math.max(end, mark.index + mark[0].length), 0); return other.test(before.slice(cut)); };
  for (const [family, marks] of PLACES) {
    const mine = ids.filter((id) => family.includes(id)), rest = ids.filter((id) => !family.includes(id)); if (!mine.length || !rest.length) continue;
    const found = [...text.matchAll(finder(mine, 'giu'))]; if (found.length && found.every(placed(finder(rest, 'iu'), marks))) ids = rest;
  }
  return ids;
}
/** Việc chính mà một cái tên nói ra: đã bỏ nơi làm; có khoan phụt, chống thấm thì hồ, đập trong tên cũng chỉ là nơi làm. */
export const mainKinds = (name) => narrow(placeless(name));
/**
 * Loại việc CỦA GÓI. Tên gói nói rõ hơn tên dự án ("Xây lắp hệ thống kênh" của dự án hồ chứa là gói kênh), nên có thì theo tên gói; tên gói chỉ ghi
 * "Thi công xây dựng" thì theo tên dự án. Tên gói nhắc hai loại việc ("kè và đường dẫn") mà dự án chỉ nói một ("Kè chống sạt lở…") thì việc chính là loại có ở cả hai.
 * Tên có "khoan phụt", "chống thấm" là gói chuyên việc đó: hồ, đập trong tên chỉ là nơi làm. Hồ, đập đứng sau một loại việc khác ("cống lấy nước hồ Cây Dầu") cũng chỉ là nơi làm.
 */
export function packGroups(pack = {}) {
  const mine = mainKinds(pack.name), whole = mainKinds(pack.project); if (!mine.length) return whole;
  const both = mine.length > 1 ? mine.filter((id) => whole.includes(id)) : []; return both.length ? both : mine;
}
/** Trong `ids` có loại việc đang hỏi không. */
export const hits = (ids, asked) => ids.some((id) => asked.includes(id)) || (ids.some((id) => TWIN.includes(id)) && asked.some((id) => TWIN.includes(id)));
/* Loại việc nào thì thuộc nhóm công trình nào (mã nhóm như CLASSES của lib/needs-fit.js). Cống không có ở đây: cống lấy nước là thủy lợi, cống thoát nước là hạ tầng. */
const KIND_CLASS = { 'ho-dap': 'thuyloi', dap: 'thuyloi', 'chong-tham': 'thuyloi', ke: 'thuyloi', kenh: 'thuyloi', 'tram-bom': 'thuyloi', de: 'thuyloi', 'nao-vet': 'thuyloi', duong: 'giaothong', cau: 'giaothong', 'thoat-nuoc': 'hatang', 'cap-nuoc': 'hatang', 'chieu-sang': 'hatang', truong: 'dandung', 'tru-so': 'dandung' };
/** Các nhóm công trình mà những loại việc này thuộc về. */
export const kindClasses = (ids) => [...new Set((ids || []).map((id) => KIND_CLASS[id]).filter(Boolean))];
