/* ============================================================================
 *  TỪ NGHỀ THỦY LỢI (4.26.0) — dùng cho chấm điểm và cho ô "từ gợi ý"
 *
 *  Đo ngày 25/12/2026 trên 25 gói xây lắp thật ở Lâm Đồng, cách chấm cũ: gói đèn chiếu sáng 70 điểm, gói tràn xả lũ hồ chứa 61.
 *  Hai nguyên nhân: "công" trong "thi công" bị tính là "cống", và mọi từ khoá nặng như nhau.
 *
 *  Bảng này viết theo cách gọi công trình trong nghề, KHÔNG rút ra từ mẫu 25 gói đó (chỉnh theo mẫu rồi lại đo trên mẫu thì
 *  số nào cũng đẹp). Thêm từ thì thêm ở đây; không cần sửa chỗ nào khác.
 * ========================================================================== */
import { hasPhrase, wordsOf, wordsIn, phraseOf, accentKey, plainKey, splitPhrases, intended } from './text-match.js';

/* Mỗi nhóm: từ gọi công trình (`words`) và từ gần nghĩa gợi ý thêm khi người dùng gõ một từ của nhóm (`near`). */
export const TRADE_GROUPS = Object.freeze([
  { id: 'ho-dap', label: 'Hồ chứa', words: ['hồ chứa nước', 'hồ chứa', 'hồ thủy lợi', 'hồ', 'lòng hồ', 'cụm đầu mối', 'đầu mối'], near: ['hồ chứa', 'đập', 'tràn xả lũ', 'cụm đầu mối'] },
  { id: 'dap', label: 'Đập', words: ['đập dâng', 'đập đất', 'thân đập', 'mái đập', 'đập', 'tràn xả lũ', 'tràn'], near: ['đập', 'hồ chứa', 'tràn xả lũ', 'cống lấy nước'] },
  { id: 'chong-tham', label: 'Khoan phụt chống thấm', words: ['khoan phụt', 'chống thấm', 'phụt vữa', 'xử lý thấm'], near: ['khoan phụt', 'chống thấm', 'đập', 'hồ chứa'] },
  { id: 'ke', label: 'Kè, chống sạt lở', words: ['kè', 'chống sạt lở', 'sạt lở', 'bảo vệ bờ', 'gia cố bờ', 'chỉnh trị'], near: ['kè', 'chống sạt lở', 'bảo vệ bờ', 'tường chắn'] },
  { id: 'kenh', label: 'Kênh mương', words: ['kênh mương', 'kênh', 'mương', 'thủy lợi nội đồng', 'thủy nông', 'tưới tiêu', 'tưới'], near: ['kênh mương', 'thủy lợi', 'cống', 'trạm bơm'] },
  { id: 'cong', label: 'Cống', words: ['cống hộp', 'cống tiêu', 'cống lấy nước', 'cống ngăn mặn', 'cống', 'cửa van'], near: ['cống', 'kênh mương', 'thoát nước'] },
  { id: 'tram-bom', label: 'Trạm bơm', words: ['trạm bơm'], near: ['trạm bơm', 'kênh mương', 'cấp nước'] },
  { id: 'de-song', label: 'Đê, sông, suối', words: ['đê điều', 'đê bao', 'đê', 'sông', 'suối', 'nạo vét', 'khơi thông', 'thoát lũ', 'tiêu úng', 'ngập úng', 'ngập lụt', 'phòng chống thiên tai', 'khắc phục thiên tai', 'hậu quả thiên tai'], near: ['nạo vét', 'thoát lũ', 'kè', 'sạt lở'] },
  { id: 'thuy-loi', label: 'Thủy lợi', words: ['thủy lợi'], near: ['thủy lợi', 'kênh mương', 'hồ chứa', 'trạm bơm'] },
  { id: 'cap-nuoc', label: 'Cấp nước', words: ['cấp nước', 'nước sạch', 'nước sinh hoạt', 'tuyến ống'], near: ['cấp nước', 'nước sạch', 'đường ống', 'trạm bơm'] }
]);
const WATER = Object.freeze(TRADE_GROUPS.flatMap((group) => group.words));
const WATER_KEYS = new Set(WATER.map((word) => wordsOf(word).map((w) => w.a).join(' ')));
export const isWaterWord = (phrase) => WATER_KEYS.has(wordsOf(intended(phrase)).map((w) => w.a).join(' '));

/** Từ gọi công trình CHÍNH trong một cụm người dùng gõ: "kè suối Đạ Tẻh" → "kè" (suối là chỗ đứng, không phải công trình). */
export function mainWork(phrase) {
  for (const group of TRADE_GROUPS) { const hit = phraseHits(phrase, group.words)[0]; if (hit) return hit; }
  return '';
}

/* Từ một âm tiết mà bỏ dấu thì trùng chữ hồ sơ nào cũng có ("kè"/"kế hoạch", "cống"/"thi công", "hồ"/"hồ sơ"). e-GP trả về quá nhiều thì hỏi
   thêm các cụm hay gặp chứa đúng từ đó, thay vì đọc hàng nghìn bản ghi lẫn. Cách gọi trong nghề, không rút từ mẫu nào. */
const SPREAD = new Map(Object.entries({
  'kè': ['kè chống sạt lở', 'kè bảo vệ', 'kè suối', 'kè sông', 'bờ kè', 'kè chắn'], 'cống': ['cống hộp', 'cống lấy nước', 'cống tiêu', 'cống thoát nước', 'cống qua đường', 'cống ngăn mặn'],
  'hồ': ['hồ chứa', 'hồ nước', 'hồ đập', 'hồ thủy lợi', 'lòng hồ'], 'đập': ['đập dâng', 'đập đất', 'hồ đập', 'đập tràn', 'thân đập'], 'tràn': ['tràn xả lũ', 'đập tràn', 'tràn liên hợp'],
  'đê': ['đê bao', 'tuyến đê', 'đê điều', 'đê biển', 'đê sông'], 'đường': ['đường giao thông', 'tuyến đường', 'đường liên', 'đường bê tông', 'đường nội đồng', 'mặt đường'], 'cầu': ['cầu dân sinh', 'cầu bê tông', 'cầu qua suối', 'cầu đường'], 'suối': ['kè suối', 'nạo vét suối', 'bờ suối'], 'sông': ['kè sông', 'bờ sông', 'nạo vét sông']
}).map(([word, phrases]) => [accentKey(word), Object.freeze(phrases)]));
export const spreadWords = (phrase) => { const words = wordsOf(intended(phrase)); return words.length === 1 ? SPREAD.get(words[0].a) || [] : []; };

/* CỤM CHỈ CẢ MỘT LOẠI CÔNG TRÌNH. Người gõ "kênh mương" muốn mọi kênh, mọi mương; "hồ chứa" là muốn mọi hồ. Tên thật thì hiếm khi ghi đủ cụm.
   Đo ngày 25/12/2026 trên 3.958 tên dự án khác nhau rút từ Báo Đấu thầu: 126 tên có kênh hoặc mương, chỉ 9 tên có "kênh mương"; 78 tên có hồ, chỉ 12
   tên có "hồ chứa" ("Nạo vét kênh N2", "Nạo vét hồ Đa Quý", "Hồ thủy lợi Rơ Hoa"). Nên các cụm dưới đây tìm luôn từ gọi rộng hơn. */
const WIDER = Object.entries({
  'hồ chứa nước': ['hồ'], 'hồ chứa': ['hồ'], 'hồ thủy lợi': ['hồ'], 'hồ đập': ['hồ', 'đập'], 'kênh mương': ['kênh', 'mương'], 'kè chống sạt lở': ['kè', 'chống sạt lở'],
  'khoan phụt chống thấm': ['khoan phụt', 'chống thấm đập', 'chống thấm hồ'], 'đê điều': ['đê'], 'đường giao thông': ['đường']
}).map(([phrase, words]) => ({ keys: wordsOf(phrase), words }));
/** Các cụm rộng hơn nên tìm kèm: "kênh mương" → kênh, mương; "hồ chứa nước Đạ Tẻh" → "hồ Đạ Tẻh". Không có thì mảng rỗng. */
export function widerPhrases(phrase) {
  const text = intended(phrase), words = wordsOf(text), plain = words.every((w) => w.a === w.p), side = plain ? 'p' : 'a';   // gõ cả cụm không dấu thì so và viết lại cũng không dấu
  for (const { keys, words: wide } of WIDER) {
    const at = words.findIndex((_, i) => keys.every((key, j) => words[i + j]?.[side] === key[side]));
    if (at >= 0) return wide.map((word) => `${text.slice(0, words[at].at)}${plain ? plainKey(word) : word}${text.slice(words[at + keys.length - 1].to)}`.replace(/\s+/g, ' ').trim());
  }
  return [];
}
/** Cụm này bỏ dấu ra thì toàn từ dễ lẫn ("hồ", "sửa chữa hồ"): e-GP trả về rất nhiều thứ khác. */
export const isMuddy = (phrase) => meaningfulWords(phrase).every((word) => spreadWords(word.text).length > 0);

/* GÕ LIỀN MỘT DANH SÁCH, QUÊN DẤU PHẨY: "hồ chứa kè", "kênh mương và trạm bơm", "đập/tràn". Chỉ tách khi MỌI chữ đều là từ gọi công trình.
   Tiếng Việt ghép theo thứ tự [bộ phận][công trình]: "đập hồ chứa", "kè suối", "cống kênh" là một cụm, không phải danh sách. Vì vậy chỉ tách khi cụm mở đầu
   bằng tên một loại công trình trọn vẹn, hoặc người dùng đã ghi "và", "với", "hay", dấu gạch. */
const BIG = ['hồ chứa nước', 'hồ chứa', 'hồ thủy lợi', 'hồ đập', 'kênh mương', 'kè chống sạt lở', 'khoan phụt chống thấm', 'đường giao thông', 'trạm bơm'];
const WORKS = [...BIG, 'tràn xả lũ', 'đập dâng', 'đập tràn', 'cống hộp', 'chống sạt lở', 'hồ', 'đập', 'kè', 'kênh', 'mương', 'cống', 'tràn', 'đê', 'cầu', 'đường'];
const LISTED = [...WORKS, 'khoan phụt', 'chống thấm', 'nạo vét', 'thủy lợi', 'cấp nước', 'thoát nước', 'nước sạch', 'chiếu sáng', 'san nền', 'hạ tầng kỹ thuật', 'trường học', 'cụm đầu mối'];
const byLength = (phrases) => phrases.map((phrase) => ({ phrase, words: wordsOf(phrase) })).sort((a, b) => b.words.length - a.words.length);
const WORKS_LONG = byLength(WORKS), LISTED_KEYS = new Map(LISTED.map((phrase) => [plainKey(wordsOf(phrase).map((w) => w.p).join(' ')), phrase]));
const keyOfPhrase = (phrase) => wordsOf(phrase).map((w) => w.p).join(' ');
/** Tên công trình đứng một mình: "Kè", "ho chua" → 'kè', 'hồ chứa'. Gõ có dấu thì phải đúng dấu. Không phải thì rỗng. */
function workName(text) {
  const words = wordsOf(text), hit = LISTED_KEYS.get(keyOfPhrase(text)) || '';
  return hit && (words.every((w) => w.a === w.p) || words.map((w) => w.a).join(' ') === wordsOf(hit).map((w) => w.a).join(' ')) ? hit : '';
}
/** Cắt cả cụm thành các từ gọi công trình đứng liền nhau; còn sót chữ nào thì trả mảng rỗng. */
export function worksInRow(phrase) {
  const words = wordsOf(phrase), side = words.every((w) => w.a === w.p) ? 'p' : 'a', out = [];
  for (let i = 0; i < words.length;) {
    const hit = WORKS_LONG.find((work) => work.words.every((w, j) => words[i + j]?.[side] === w[side]));
    if (!hit) return [];
    out.push(hit.phrase); i += hit.words.length;
  }
  return out;
}
const SOFT = /\s*(?:\/|\+|&|\s[-–—]\s|\s(?:và|với|hay|va|voi)\s)\s*/iu;
/** Một cụm người dùng gõ → các cụm thật ra họ muốn tìm. Thường là chính nó. */
export function splitWorks(phrase) {
  const parts = String(phrase ?? '').normalize('NFC').split(SOFT).filter((part) => part.trim());
  if (parts.length > 1) { const named = parts.map(workName); if (named.every(Boolean)) return named; }
  const row = worksInRow(phrase);
  return row.length > 1 && BIG.includes(row[0]) ? row : [phrase];
}

/* CÔNG TRÌNH CHÍNH, HAY CHỈ NHẮC TỚI? "Nạo vét kênh N2" là việc kênh; "Đường dọc kênh 61", "Cầu bắc qua kênh 79", "Khu dân cư phía Nam hồ Mùa Thu" thì kênh, hồ chỉ là
   chỗ đứng. Trong các tên dự án thật có chữ "kênh" (Báo Đấu thầu, cả nước), gần một nửa là đường và cầu. Cách nhận: trước chữ đó đã có tên một công trình KHÁC HỌ mà hai bên không
   nối bằng "và", "kết hợp", dấu phẩy. Cùng họ thì không tính: "đập hồ", "cống lấy nước hồ", "kênh mương hồ" đều là việc hồ. Chỉ dùng để xếp thứ tự và ghi nhãn, không bỏ dự án nào. */
const ROADS = ['đường', 'cầu', 'quốc lộ', 'tỉnh lộ', 'hương lộ', 'đại lộ', 'hẻm', 'ngõ', 'vỉa hè', 'giao thông'];
const BUILDINGS = ['trường', 'nhà văn hóa', 'nhà ở', 'nhà làm việc', 'nhà máy', 'nhà đa năng', 'nhà ông', 'nhà bà', 'trụ sở', 'dân cư', 'tái định cư', 'đô thị', 'khu công nghiệp', 'cụm công nghiệp', 'công viên', 'chợ', 'bệnh viện', 'trạm y tế', 'trung tâm', 'chiếu sáng', 'cây xanh', 'nghĩa trang', 'cảnh quan', 'quảng trường', 'bến xe', 'cấp điện', 'trạm biến áp'];
const toKeys = (phrases) => phrases.map((phrase) => wordsOf(phrase).map((w) => w.a));
/* Tra theo chữ đầu của mỗi cụm: khỏi thử từng cụm ở từng vị trí. */
const byFirst = (phrases) => { const map = new Map(); for (const keys of toKeys(phrases)) map.set(keys[0], [...(map.get(keys[0]) || []), keys]); return map; };
const NOT_WATER = byFirst([...ROADS, ...BUILDINGS]), NOT_ROAD = byFirst([...BUILDINGS, 'kênh', 'mương', 'hồ', 'đập', 'kè', 'cống', 'đê', 'thoát nước', 'cấp nước', 'trạm bơm', 'thủy lợi']);
const ROAD_KEYS = new Set(toKeys(['đường', 'cầu', 'đường giao thông', 'tuyến đường', 'mặt đường']).map((keys) => keys.join(' '))), TRAFFIC = wordsOf('giao thông').map((w) => w.a);
/* Chữ đứng giữa "và" với tên công trình: "đường và hệ thống kênh", "đường kết hợp cứng hóa các tuyến kênh". */
const BETWEEN = new Set('hệ thống tuyến các cụm đoạn một số những xây dựng nâng cấp sửa chữa cải tạo nạo vét kiên cố hóa cứng làm mới gia bờ mái lát bê tông hoàn thiện mở rộng lắp đặt công trình hạng mục khơi thông thay thế khắc phục chỉnh trang nền mặt trục'.split(' ').map(accentKey));
const JOINS = new Set(['và', 'với', 'hợp', 'cùng'].map(accentKey));
const families = new Map();
function familyOf(phrase) {
  if (!families.has(phrase)) { const want = phraseOf(phrase).words.map((w) => w.a), key = want.join(' '); if (families.size >= 2000) families.clear(); families.set(phrase, { want, others: WATER_KEYS.has(key) ? NOT_WATER : ROAD_KEYS.has(key) ? NOT_ROAD : null }); }
  return families.get(phrase);
}
/** Từ gọi công trình `phrase` có mặt trong tên mà ở MỌI chỗ đều chỉ được nhắc tới. Tên không dấu thì không đoán. */
export function onlyMentions(text, phrase) {
  const { want, others } = familyOf(phrase);
  if (!others) return false;
  const source = String(text ?? '').normalize('NFC'), words = wordsIn(source), at = (i, keys) => keys.every((one, k) => words[i + k]?.a === one), gap = (i) => source.slice(words[i - 1].to, words[i].at);
  let aside = false;
  for (let i = 0; i < words.length; i++) {
    if (!at(i, want)) continue;
    if (!words.some((word, j) => j < i && others.get(word.a)?.some((keys) => j + keys.length <= i && at(j, keys))) || at(i - 2, TRAFFIC)) return false;
    let k = i; while (k > 0 && !/[,;:+&/]/.test(gap(k)) && BETWEEN.has(words[k - 1].a)) k--;
    if (k > 0 && (JOINS.has(words[k - 1].a) || /[,;:+&/]/.test(gap(k)))) return false;
    aside = true;
  }
  return aside;
}

/** Các cụm có mặt trong đoạn chữ, cụm dài trước; "kênh mương" đã khớp thì không đếm thêm "kênh". */
export function phraseHits(texts, phrases) {
  const unique = new Map();
  for (const phrase of phrases || []) { const key = wordsOf(phrase).map((w) => w.a).join(' '); if (key && !unique.has(key)) unique.set(key, String(phrase).trim()); }
  const hits = [];
  for (const [key, label] of [...unique].sort((a, b) => b[0].split(' ').length - a[0].split(' ').length || b[0].length - a[0].length)) {
    if (hits.some((hit) => ` ${hit.key} `.includes(` ${key} `)) || !hasPhrase(texts, label)) continue;
    hits.push({ key, label });
  }
  return hits.map((hit) => hit.label);
}
/** Từ gọi công trình thủy lợi có trong tên gói / tên dự án. */
export const waterHits = (texts) => phraseHits(texts, WATER);
/** Cấu hình của người dùng có nói tới thủy lợi không: có thì mới cộng thêm cho nghề này. */
export function wantsWater(settings = {}) {
  return waterHits([settings.requirementText, ...(settings.positiveKeywords || [])].filter(Boolean)).length > 0;
}

/* CHỮ KHÔNG NÓI LÊN LOẠI CÔNG TRÌNH. Tên gói chỉ gồm những chữ này ("Gói thầu số 4 Thi công xây dựng công trình") là tên chung chung:
   muốn biết làm gì phải xem tên dự án. Cũng dùng để không cộng điểm "giống yêu cầu" cho các chữ gói nào cũng có.
   Cụm chung xét TRƯỚC từng chữ: "vệ sinh môi trường" là chữ chung, nhưng "trường" trong "trường học" thì không. */
const GENERIC_PHRASES = ['an toàn giao thông', 'an toàn lao động', 'vệ sinh môi trường', 'bảo vệ môi trường', 'lựa chọn nhà thầu', 'nhà thầu', 'trang thiết bị', 'chi phí khác', 'cơ sở hạ tầng'].map((phrase) => wordsOf(phrase).map((w) => w.a));
const GENERIC = new Set(('gói thầu số thi công xây dựng xây lắp lắp đặt công trình hạng mục toàn bộ chi phí thiết bị dự phòng và cùng các của thuộc dự án đầu tư phần chính phụ trợ cung cấp mua sắm thực hiện '
  + 'theo tại trên địa bàn tỉnh thành phố huyện xã phường thôn ấp khu vực giai đoạn đợt năm bổ sung điều chỉnh trừ còn lại khác hoàn thiện hoàn thành nâng cấp sửa chữa cải tạo mở rộng làm mới bảo đảm '
  + 'ưu tiên việc cần tìm loại từ đến trong ngoài với để là có những khối lượng kế hoạch tc xl tb tbxl cptb').split(' ').map(accentKey));
const GENERIC_PLAIN = new Set([...GENERIC].map((key) => plainKey(key)));
/** Các từ còn lại sau khi bỏ cụm chung và chữ chung. Tên ghi hoàn toàn không dấu thì so không dấu. */
function specificWords(text) {
  const words = wordsOf(text), plain = words.every((w) => w.a === w.p), side = plain ? 'p' : 'a', dropped = new Set();
  for (const phrase of GENERIC_PHRASES) {
    const keys = plain ? phrase.map(plainKey) : phrase;
    for (let i = 0; i + keys.length <= words.length; i++) if (keys.every((key, j) => words[i + j][side] === key)) for (let j = 0; j < keys.length; j++) dropped.add(i + j);
  }
  return words.filter((w, i) => !dropped.has(i) && !/^\d/.test(w.p) && w.p.length >= 2 && !(plain ? GENERIC_PLAIN : GENERIC).has(w[side]));
}
/** Tên gói không cho biết làm công trình gì (chỉ có chữ chung, số, mã gói). */
export const isVagueTitle = (name) => specificWords(name).length === 0;
/** Các từ đáng kể của một đoạn mô tả (bỏ chữ chung, số), so có dấu; để chấm "giống yêu cầu". */
export function meaningfulWords(text) {
  const source = String(text ?? '').normalize('NFC');
  return [...new Map(specificWords(source).map((w) => [w.a, { ...w, text: source.slice(w.at, w.to).toLowerCase() }])).values()];
}

/** Chủ đầu tư chuyên ngành thủy lợi: tên gói chung chung mà chủ đầu tư là đơn vị này thì vẫn đáng xem. */
export const isWaterOwner = (name) => ['thủy lợi', 'thủy nông', 'đê điều', 'phòng chống thiên tai', 'hồ chứa'].some((phrase) => hasPhrase(name, phrase));

/* Gợi ý thêm cho việc ngoài nghề nước. Để riêng: nhóm nằm trong TRADE_GROUPS là được cộng điểm nghề. */
const NEAR_ONLY = [{ words: ['đường giao thông', 'đường'], near: ['đường bê tông', 'đường nội đồng', 'cầu', 'cống', 'thoát nước'] }, { words: ['thoát nước'], near: ['thoát nước', 'cống', 'mương'] }];
/** Từ gần nghĩa nên tìm thêm, theo các từ người dùng đã gõ (bỏ những từ đã có). */
export function nearWords(typed, limit = 5) {
  const phrases = splitPhrases(typed).map(intended), have = new Set(phrases.map((phrase) => wordsOf(phrase).map((w) => w.a).join(' '))), out = [];
  for (const group of [...TRADE_GROUPS, ...NEAR_ONLY]) {
    if (!phrases.some((phrase) => group.words.some((word) => hasPhrase(phrase, word)))) continue;
    for (const word of group.near) { const key = wordsOf(word).map((w) => w.a).join(' '); if (!have.has(key) && !out.includes(word)) out.push(word); }
  }
  return out.slice(0, limit);
}
