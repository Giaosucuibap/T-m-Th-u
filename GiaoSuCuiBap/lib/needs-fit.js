/* ============================================================================
 *  CÔNG TY MÌNH CÓ ĐÁP ỨNG CHƯƠNG III KHÔNG (4.31.0)
 *
 *  Yêu cầu đã bóc từ E-HSMT (lib/chapter3.js) đem so với: các gói công ty mình đã trúng trên e-GP (sổ `firmBook` của bản 4.30.0), các hợp đồng tự khai ở trang Hợp đồng tương tự,
 *  doanh thu và nguồn lực tài chính tự khai ở trang Năng lực công ty. Kết quả là một câu trả lời thẳng "đủ một mình / chỉ nên liên danh / khác nghề / chưa có số liệu để so", kèm lý do.
 *
 *  Vẫn giữ kỷ luật của bản 4.30.0: máy không biết cấp công trình và ngày nghiệm thu của các gói mình đã làm nên chỉ dám nói "đủ về giá trị và loại công trình", cấp thì nhắc phải đối
 *  chiếu. Gói liên danh không cộng cho bên nào. Tệp thuần tính toán.
 *
 *  4.34.0: hợp đồng tự khai nay ghi được cấp công trình, ngày hoàn thành, vai trò và phần công ty mình làm. Có khai thì dùng: hợp đồng liên danh tính theo phần mình
 *  làm, hợp đồng cấp thấp hơn cấp hồ sơ đòi thì không đem ra tính, và công trình đã khai đúng cấp thì thôi nhắc "đối chiếu cấp". Không khai thì như trước.
 *
 *  4.35.0: thêm hai hàng Nhân sự chủ chốt và Thiết bị thi công, so hai bảng yêu cầu của Chương III với danh sách công ty đã khai (lib/resources.js). Thiếu người,
 *  thiếu máy không làm đổi kết luận về hợp đồng tương tự (người và máy còn lo thêm được trước ngày nộp), chỉ thêm một câu nhắc; khi mọi thứ khác đã đủ mà còn
 *  thiếu người hoặc máy thì kết luận là "đủ hợp đồng tương tự, còn thiếu nhân sự hoặc thiết bị".
 * ========================================================================== */
import { moneyShort } from './nl-query.js';
import { YOUNG_MONTHS, monthYear } from './firms.js';
import { worthOf, doneOf, gradeRank, gradeLabel, workTypeLabel } from './contracts.js';
import { matchStaff, matchGear } from './resources.js';
import { mainKinds, kindClasses, packGroups } from './work-kinds.js';

const squeeze = (value) => ` ${String(value ?? '').normalize('NFC').toLocaleLowerCase('vi-VN').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `, fold = (value) => squeeze(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
/**
 * Nhóm công trình, theo cách E-HSMT hay ghi ở "loại kết cấu". Một tên có thể thuộc hai nhóm ("kè và đường dẫn"). So ĐÚNG DẤU: bỏ dấu thì "đắp đất" thành "đập", "thi công" thành "cống".
 * `loose`: chữ đứng một mình thì mơ hồ (cống qua đường, kè ta luy), chỉ dùng khi không có chữ nào khác nói rõ.
 */
export const CLASSES = Object.freeze([
  { id: 'thuyloi', label: 'thủy lợi', words: ['thủy lợi', 'thuỷ lợi', 'hồ chứa', 'hồ đập', 'đập', 'đầu mối', 'kênh', 'mương', 'tưới', 'trạm bơm', 'tràn xả lũ', 'cống lấy nước', 'cống đầu mối', 'đê biển', 'đê sông', 'đê điều', 'tuyến đê', 'nạo vét', 'khoan phụt', 'chống sạt lở', 'kè bờ', 'kè sông', 'kè suối', 'bờ sông', 'bờ suối', 'nông nghiệp và phát triển nông thôn', 'nông nghiệp và môi trường', 'nông nghiệp ptnt'], loose: ['kè', 'cống', 'đê'] },
  { id: 'giaothong', label: 'giao thông', words: ['giao thông', 'đường bộ', 'quốc lộ', 'tỉnh lộ', 'đường tỉnh', 'đường huyện', 'đường liên', 'đường nối', 'đường vào', 'đường dẫn', 'đường gtnt', 'đường bê tông', 'đường nhựa', 'mặt đường', 'nền đường', 'cầu đường', 'cầu treo', 'cầu dân sinh', 'xây dựng cầu', 'sửa chữa cầu', 'cầu qua', 'vỉa hè', 'nút giao', 'láng nhựa', 'thảm bê tông nhựa'], loose: ['đường', 'cầu'] },
  { id: 'hatang', label: 'hạ tầng kỹ thuật', words: ['hạ tầng kỹ thuật', 'hạ tầng khu', 'cấp nước', 'thoát nước', 'nước sạch', 'nước sinh hoạt', 'nước thải', 'chiếu sáng', 'san nền', 'khu dân cư', 'khu tái định cư', 'công viên', 'cây xanh', 'bãi rác'], loose: [] },
  { id: 'dandung', label: 'dân dụng', words: ['dân dụng', 'trường học', 'trường mầm non', 'trường mẫu giáo', 'trường tiểu học', 'trường thcs', 'trường thpt', 'trường trung học', 'phòng học', 'nhà học', 'nhà văn hóa', 'nhà văn hoá', 'trụ sở', 'nhà làm việc', 'bệnh viện', 'trạm y tế', 'hội trường', 'nhà ở', 'nhà công vụ', 'kết cấu dạng nhà'], loose: [] },
  { id: 'congnghiep', label: 'công nghiệp, điện', words: ['công nghiệp', 'đường dây', 'trạm biến áp', 'lưới điện', 'điện lực', 'nhà máy', 'năng lượng mặt trời'], loose: [] }
]);
/* Tên gõ không dấu (hay gặp ở hợp đồng tự khai) thì so không dấu, bỏ các chữ dễ lẫn. */
const BARE = new Set(['đập', 'kè', 'cống', 'đê', 'cầu', 'tưới']);
/* Chữ đứng một mình mà nằm trong cụm khác nghĩa thì không tính: "yêu cầu", "nhu cầu", "cầu thang" không phải cầu; "đường ống", "đường dây", "đường tràn xả lũ" không phải
   đường giao thông (4.34.0: mức hợp của gói được ước lượng theo nhóm này, nhận nhầm là so nhầm hợp đồng). */
const NOT_LOOSE = / (?:yêu|nhu|toàn) cầu | cầu (?:thang|trục|dao|chì|lông) | đường (?:ống|dây|kính|điện|cáp|truyền|hầm|tràn xả lũ|tràn tháo lũ) /gu;
/* "Khu công nghiệp", "cụm công nghiệp" là NƠI làm, không phải công trình công nghiệp (4.36.0): hạ tầng của một khu công nghiệp là hạ tầng kỹ thuật, kênh tiêu của khu
   công nghiệp là kênh. Không gỡ ra thì gói "Hạ tầng kỹ thuật Khu công nghiệp X" được đem so với hợp đồng làm ở nhà máy thủy điện. */
const NOT_PLANT = / (?:khu|cụm|cum) (?:công nghiệp|cong nghiep) /gu, plantless = (text) => text.replace(NOT_PLANT, ' . ').replace(NOT_PLANT, ' . ');
function hitsOf(source) {
  const hay = plantless(squeeze(source)), plain = plantless(fold(source)), bare = hay === plain, clean = hay.replace(NOT_LOOSE, ' . ').replace(NOT_LOOSE, ' . ');
  const has = (text) => (word) => (bare ? !BARE.has(word) && plain.includes(fold(word)) : text.includes(` ${word} `)), pick = (key, text) => CLASSES.filter((one) => one[key].some(has(text))).map((one) => one.id);
  return { strong: pick('words', hay), loose: pick('loose', clean) };
}
export function classesOf(...texts) { const { strong, loose } = hitsOf(texts.filter(Boolean).join(' . ')); return strong.length ? strong : loose; }
/**
 * Loại công trình E-HSMT đòi. `sure`: hồ sơ ghi thẳng một loại ("công trình giao thông đường bộ"). Nhiều hồ sơ lại liệt kê việc ("có các hạng mục đào đất, đắp đất, kè đá, lát nền, thoát nước"):
 * khi đó gom mọi nhóm nhắc tới và không bao giờ kết luận là khác nghề.
 */
function wantOf(structure) {
  const { strong, loose } = hitsOf(structure), listed = /bao gồm|gồm các|hạng mục|công việc/iu.test(String(structure).normalize('NFC'));
  return listed ? { ids: [...new Set([...strong, ...loose])], sure: false } : { ids: strong.length ? strong : loose, sure: strong.length > 0 };
}
const label = (ids) => ids.map((id) => CLASSES.find((one) => one.id === id)?.label).filter(Boolean).join(', ');
/** Các nhóm theo đúng thứ tự của CLASSES, mỗi nhóm một lần. */
const order = (ids) => CLASSES.map((one) => one.id).filter((id) => ids.includes(id));
/**
 * Nhóm công trình của một GÓI THẦU (4.36.0): theo chữ ở tên dự án và tên gói, thêm nhóm của loại việc chính của gói (lib/work-kinds.js). "Kè bảo vệ khu dân cư X" có chữ
 * nói rõ nhất là "khu dân cư" (hạ tầng kỹ thuật) nhưng việc của gói là kè: thiếu nhóm thủy lợi thì gói kè đó không bao giờ được đem so với hợp đồng kè.
 */
export const packClasses = (pack = {}) => order([...classesOf(pack.project, pack.name), ...kindClasses(packGroups(pack))]);
const at = (value) => Date.parse(value || '') || 0, months = (value, now) => (at(value) ? (now - at(value)) / (30.44 * 86_400_000) : Infinity);

/* Chữ để xếp nhóm cho loại công trình đã chọn ở hợp đồng tự khai (tên hợp đồng nhiều khi không nói rõ). */
const KIND_WORDS = { 'thuy-loi': 'thủy lợi', 'ke-bo': 'kè bờ', 'cap-thoat': 'cấp nước', 'dan-dung': 'dân dụng', 'giao-thong': 'giao thông', 'ha-tang': 'hạ tầng kỹ thuật', 'cong-nghiep': 'công nghiệp' };
/** Các công trình công ty mình có thể đem ra chứng minh, từ hai nguồn, cùng hình dạng. */
export function ownWorks({ rows = [], contracts = [] } = {}) {
  const won = rows.map((row) => ({ name: row.project || row.name, value: Number(row.value) || 0, when: row.at || '', joint: Boolean(row.joint), from: 'egp', no: row.no, classes: packClasses({ project: row.project, name: row.name }) }));
  // Hợp đồng tự khai: liên danh thì tính phần mình làm; liên danh mà chưa khai phần đó thì coi như gói liên danh trên e-GP (chưa cộng cho ai).
  /* NHÓM CÔNG TRÌNH CỦA HỢP ĐỒNG TỰ KHAI (4.36.0). Bảng kê thật đầu tiên nạp vào (28/12/2026) cho thấy cách cũ, gom mọi chữ ở tên, ở ô Hạng mục chính và ở loại
     đã chọn, xếp một hợp đồng vào những nhóm nó không thuộc: hồ chứa có "đường quản lý, cầu qua tràn" ở ô Hạng mục chính thành cả giao thông; kênh tiêu "đoạn qua
     Khu dân cư X" thành cả hạ tầng kỹ thuật; kênh tiêu của một khu công nghiệp thành cả công nghiệp. Bảng sức vì vậy ghi quá cao, và gói khu dân cư, gói đường được báo
     "vừa sức" nhờ một hợp đồng kênh, hồ chứa. Hồ sơ mời thầu xét công trình tương tự theo loại công trình của cả hợp đồng. Nay:
       · người khai ĐÃ CHỌN loại thì nhóm là nhóm của loại đó; tên hợp đồng chỉ thêm được một nhóm khi VIỆC CHÍNH của hợp đồng (lib/work-kinds.js, đã bỏ địa danh)
         thuộc nhóm ấy: "Khoan phụt chống thấm đập – Nhà máy thủy điện X" chọn loại Công nghiệp vẫn thêm thủy lợi vì việc là khoan phụt đập;
       · chưa chọn loại thì theo tên hợp đồng; tên không nói nhóm nào mới xét tới ô Hạng mục chính.
     Ô Hạng mục chính liệt kê phần việc bên trong, không làm đổi nhóm của hợp đồng. */
  const classesOfOwn = (one) => {
    const typed = classesOf(KIND_WORDS[one.workType] || workTypeLabel(one.workType)), named = classesOf(one.name);
    if (!typed.length) return named.length ? named : classesOf(one.works);
    const backed = kindClasses(mainKinds(one.name)); return order([...typed, ...named.filter((id) => backed.includes(id))]);
  };
  const told = contracts.filter((one) => one?.name).map((one) => { const worth = worthOf(one); return { name: one.name, value: worth.value, when: doneOf(one), day: Boolean(one.doneDate), open: Boolean(one.ongoing), joint: !worth.sure, from: 'khai', no: one.id, grade: gradeRank(one.grade) >= 0 ? one.grade : '', classes: classesOfOwn(one) }; });
  return [...told, ...won];
}
/**
 * Hợp đồng tự khai CHƯA XONG tính tới mốc `by` (ms): người khai ghi là đang làm, hoặc ngày hoàn thành còn ở phía trước. Hồ sơ mời thầu thường chỉ tính hợp đồng
 * đã hoàn thành hoặc đã xong phần lớn, nên hợp đồng như vậy không được đem ra kết luận là đủ. Chỉ khai năm (không khai ngày) thì không coi là chưa xong.
 */
export const openWork = (work, by = Date.now()) => work?.from === 'khai' && (Boolean(work.open) || (Boolean(work.day) && at(work.when) > by));
export const STATE = Object.freeze({ du: { label: 'Đủ', tone: 'good' }, xem: { label: 'Phải xem thêm', tone: 'warn' }, thieu: { label: 'Chưa đủ', tone: 'bad' }, chua: { label: 'Chưa có số để so', tone: 'info' } });

/** Một công trình tương tự E-HSMT đòi → công ty mình có gì gần nhất. */
function matchWork(need, works, { now, read }) {
  const { ids: want, sure } = wantOf(need.structure), since = at(need.since), inTime = (one) => !since || !at(one.when) || at(one.when) >= since, best = (list) => list.reduce((top, one) => (one.value > 0 && (!top || one.value > top.value) ? one : top), null);
  // Hợp đồng đã khai cấp mà cấp đó thấp hơn cấp hồ sơ đòi thì không đem ra tính (cấp bằng hoặc cao hơn đều được). Không khai cấp thì như trước: vẫn tính, và nhắc đối chiếu.
  const rank = need.grade?.rank, low = (one) => Number.isFinite(rank) && Boolean(one.grade) && gradeRank(one.grade) > rank, asked = need.grade ? `cấp ${need.grade.grade}${need.grade.up ? ' trở lên' : ''}` : '';
  const kindred = works.filter((one) => !want.length || one.classes.some((id) => want.includes(id))), same = kindred.filter((one) => !low(one)), fresh = same.filter(inTime), under = best(kindred.filter((one) => low(one) && inTime(one) && !one.joint));
  const ripeOne = (one) => (one.from === 'khai' ? !openWork(one, now) : months(one.when, now) >= YOUNG_MONTHS);   // hợp đồng tự khai: đã xong; gói trúng trên e-GP: đã đủ một năm
  const solo = fresh.filter((one) => !one.joint), done = best(solo.filter(ripeOne)), any = best(solo), group = best(fresh.filter((one) => one.joint)), kind = (sure && label(want)) || 'loại này';
  const tell = (one) => `“${one.name.length > 110 ? `${one.name.slice(0, 109)}…` : one.name}”, ${moneyShort(one.value)}${need.grade && one.grade ? `, ${gradeLabel(one.grade)}` : ''}${one.open ? ' (đang thi công)' : at(one.when) ? ` (${one.from === 'khai' && !one.day ? one.when.slice(0, 4) : monthYear(one.when)})` : ''}`;
  const lowNote = under && under.value >= need.value ? ` Có ${tell(under)} đủ giá trị nhưng hồ sơ đòi ${asked}.` : '';
  const base = { want, best: done || any || group, share: need.value > 0 && done ? Math.min(100, Math.floor((done.value / need.value) * 100)) : 0 };
  if (!works.length) return { ...base, state: 'chua', text: read ? 'Chưa thấy công ty mình trúng gói xây lắp nào trên e-GP trong 5 năm. Có hợp đồng ngoài e-GP thì khai ở trang Hợp đồng tương tự.' : 'Chưa có danh sách công trình của công ty mình để so.' };
  if (!need.value) return { ...base, why: 'gia', state: fresh.length ? 'xem' : 'thieu', text: fresh.length ? `Có ${fresh.length} công trình ${kind}. E-HSMT không ghi giá trị đọc được, xem câu trích.` : `Chưa thấy công trình ${kind} nào.` };
  if (done?.value >= need.value) return { ...base, state: 'du', graded: Boolean(need.grade && done.grade), text: `Có ${tell(done)}, cần từ ${moneyShort(need.value)}.` };
  if (any?.value >= need.value) return { ...base, why: any.from === 'khai' ? 'chuaxong' : 'moi', state: 'xem', text: `Có ${tell(any)}, đủ giá trị nhưng ${any.from === 'khai' ? 'hợp đồng đó chưa xong' : 'mới trúng chưa đầy năm'}: nghiệm thu rồi mới tính.` };
  if (group?.value >= need.value) return { ...base, why: 'liendanh', state: 'xem', text: `Có ${tell(group)} nhưng là gói liên danh: chỉ tính phần công ty mình làm.` };
  /* HAI CÔNG TRÌNH CẤP THẤP HƠN LIỀN KỀ (4.34.0). Ghi chú (13) Mẫu số 3A kèm Thông tư 79/2025/TT-BTC, theo Báo Đấu thầu trích lại: hai công trình cấp thấp hơn liền kề,
     mỗi công trình đạt mức giá trị quy định, được tính là một công trình tương tự. Bản gốc thông tư chưa được đối chiếu và mức giá trị do từng hồ sơ ghi, nên chỉ dừng ở
     "phải xem thêm", không kết luận là đủ. */
  const below = Number.isFinite(rank) ? kindred.filter((one) => one.grade && gradeRank(one.grade) === rank + 1 && inTime(one) && !one.joint && !openWork(one, now) && one.value >= need.value) : [];
  if (below.length >= 2) return { ...base, best: best(below), graded: true, why: 'capduoi', state: 'xem', text: `Chưa có công trình ${kind} ${asked} đủ giá trị, nhưng có ${below.length} công trình ${gradeLabel(below[0].grade)} (thấp hơn liền kề) đủ giá trị, lớn nhất ${tell(best(below))}.` };
  // Gói chỉ ghi "Thi công xây dựng": chưa biết là công trình gì thì không được nói là không có.
  const vague = works.filter((one) => !one.classes.length && !one.joint && one.value >= need.value && (!since || !at(one.when) || at(one.when) >= since)), ripe = vague.filter(ripeOne), unclear = ripe.length ? ripe : vague;
  if (unclear.length) return { ...base, why: ripe.length ? 'ten' : 'tenmoi', state: 'xem', text: `${fresh.length ? `Công trình ${kind} lớn nhất của mình mới ${tell(done || any || group)}.` : `Chưa thấy công trình ${kind} nào của mình.`} Còn ${unclear.length} gói đủ giá trị nhưng tên không nói rõ là công trình gì${ripe.length ? '' : unclear.every((one) => one.from === 'khai') ? ', lại chưa xong' : ', lại mới trúng chưa đầy năm'}, lớn nhất ${tell(best(unclear))}.` };
  // Đúng nghề nhưng làm trước mốc ngày của hồ sơ: không phải khác nghề, chỉ là không còn được tính.
  if (!fresh.length && same.length) return { ...base, state: 'thieu', text: `Công trình ${kind} của mình đều trước ${need.since.split('-').reverse().join('/')}, hồ sơ không tính. Lớn nhất ${tell(best(same) || same[0])}.${lowNote}` };
  // Đúng nghề nhưng mọi công trình đã khai đều dưới cấp hồ sơ đòi: cũng không phải khác nghề.
  if (!fresh.length && under) return { ...base, best: under, state: 'thieu', why: 'cap', text: `Công trình ${kind} của mình đều dưới cấp hồ sơ đòi (${asked}). Lớn nhất ${tell(under)}.` };
  if (!fresh.length) return { ...base, state: 'thieu', other: sure, text: `Chưa thấy công ty mình làm công trình ${kind} nào${need.since ? ` từ ${need.since.slice(0, 4)} tới nay` : ''}.` };
  return { ...base, state: 'thieu', text: `Công trình ${kind} lớn nhất của mình mới ${tell(done || any || group)}, cần từ ${moneyShort(need.value)}.${lowNote}` };
}

/**
 * So cả gói.
 * @param {object} needs kết quả readNeeds
 * @param {{price?:number, own?:{read:boolean, rows:object[], contracts:object[], revenue:number, cash:number, taxCode:string}, now?:number}} input
 * @returns {{rows:{id:string,title:string,need:string,state:string,text:string,quote:string}[], verdict:{id:string,tone:string,title:string,text:string}, share:number, cover:number}}
 */
export function judgeNeeds(needs, { price = 0, own = {}, now = Date.now() } = {}) {
  const works = ownWorks(own), rows = [], hits = [];
  for (const [i, need] of (needs?.similar || []).entries()) {
    const hit = matchWork(need, works, { now, read: Boolean(own.read) }); hits.push(hit);
    rows.push({ id: `similar${i}`, title: needs.similar.length > 1 ? `Hợp đồng tương tự ${i + 1}` : 'Hợp đồng tương tự', need: similarText(need), state: hit.state, text: hit.text, quote: need.quote });
  }
  const compare = (id, title, need, have, what) => { if (!need?.value) return; rows.push({ id, title, need: `${what} từ ${moneyShort(need.value)}`, state: !(have > 0) ? 'chua' : have >= need.value ? 'du' : 'thieu', text: !(have > 0) ? 'Chưa khai ở trang Năng lực công ty.' : have >= need.value ? `Công ty mình khai ${moneyShort(have)}.` : `Công ty mình khai ${moneyShort(have)}, thiếu ${moneyShort(need.value - have)}.`, quote: need.quote }); };
  compare('finance', 'Nguồn lực tài chính', needs?.finance, Number(own.cash) || 0, 'Tiền, tài sản thanh khoản hoặc hạn mức tín dụng'); compare('revenue', 'Doanh thu bình quân', needs?.revenue, Number(own.revenue) || 0, `Bình quân ${needs?.revenue?.years || 3} năm gần nhất`);
  // Nhân sự chủ chốt, thiết bị thi công: gói có bảng yêu cầu thì mới có hàng. `items`: từng vị trí, từng loại máy, để màn hình mở ra xem.
  // Bảng trong hồ sơ đọc thiếu (lib/chapter3.js: còn dòng không lấy được số lượng) thì không bao giờ là "đủ": hạ xuống "phải xem" và nói rõ vì sao.
  const partial = (got, cut, what) => (got && cut ? { ...got, state: got.state === 'du' ? 'xem' : got.state, text: `${got.text} Bảng ${what} trong hồ sơ còn dòng máy không đọc được số lượng: xem đủ bảng trên e-GP.` } : got);
  const staff = partial(matchStaff(needs?.staff, own.people, { now }), needs?.staffCut, 'nhân sự'), gear = partial(matchGear(needs?.gear, own.machines, { now }), needs?.gearCut, 'thiết bị');
  if (staff) rows.push({ id: 'staff', title: 'Nhân sự chủ chốt', need: `${staff.items.length} vị trí${staff.total > staff.items.length ? `, ${staff.total} người` : ''}`, state: staff.state, text: staff.text, quote: '', items: staff.items });
  if (gear) rows.push({ id: 'gear', title: 'Thiết bị thi công', need: `${gear.items.length} loại máy${gear.total > gear.items.length ? `, ${gear.total} chiếc` : ''}`, state: gear.state, text: gear.text, quote: '', items: gear.items });
  // Đi liên danh thì phần việc nhận được bị chặn bởi công trình tương tự yếu nhất.
  const shares = hits.map((hit) => (hit.state === 'du' ? 100 : hit.share)), share = shares.length ? Math.min(...shares) : 0, cover = price > 0 ? Math.floor((price * share) / 100) : 0;
  return { rows, verdict: verdictOf(needs, rows, hits, { share, cover, price, own }), share, cover };
}
/** "1 công trình giao thông đường bộ, cấp I trở lên, từ 27,4 tỷ, làm xong từ 01/01/2022" */
export function similarText(need) {
  const day = need.since ? need.since.split('-').reverse().join('/') : '', head = need.structure || need.unit;
  return [`${need.count} ${fold(head).trim().startsWith(fold(need.unit).trim()) ? '' : `${need.unit} `}${head}`.replace(/\s+/g, ' ').trim(), need.grade ? `cấp ${need.grade.grade}${need.grade.up ? ' trở lên' : ''}` : '', need.value ? `từ ${moneyShort(need.value)}` : '', day ? `làm xong từ ${day}` : ''].filter(Boolean).join(', ');
}
/** Bản gọn để ghi vào tin Telegram và tệp Excel. Chưa có số liệu công ty mình thì chỉ có phần hồ sơ đòi. */
export function asksOf(needs, { price = 0, own = {}, now = Date.now() } = {}) {
  if (!needs) return null; const { verdict } = judgeNeeds(needs, { price, own, now }), known = !['chua', 'chua-doc'].includes(verdict.id);
  return { similar: needs.similar.map(similarText).join('; ') || (needs.applies === false ? 'Không đòi hợp đồng tương tự' : ''), value: Math.max(0, ...needs.similar.map((one) => one.value || 0)), finance: needs.finance?.value || 0, revenue: needs.revenue?.value || 0, title: known ? verdict.title : '', verdict: known ? `${verdict.title}. ${verdict.text}`.trim() : '' };
}
/** Vì sao mới chỉ là "có thể đủ". Chi tiết công trình nào đã có ở hàng bên dưới, ở đây chỉ nói phải xem lại điều gì. */
const DOUBT = { capduoi: 'Mẫu hồ sơ cho tính hai công trình cấp thấp hơn liền kề là một công trình tương tự khi mỗi công trình đạt mức giá trị hồ sơ ghi: đọc đúng câu đó trong Chương III của gói.', moi: 'Công trình đủ lớn thì mới trúng chưa đầy một năm, nghiệm thu rồi mới được tính.', chuaxong: 'Hợp đồng đủ lớn của mình thì chưa xong, nghiệm thu rồi mới được tính.', liendanh: 'Công trình đủ lớn là gói liên danh, chỉ được tính phần công ty mình làm.', ten: 'Có gói đủ giá trị nhưng tên ghi chung chung, mở hợp đồng xem có đúng loại công trình này không.', tenmoi: 'Có gói đủ giá trị nhưng tên ghi chung chung, lại mới trúng chưa đầy một năm: đúng loại công trình này và đã nghiệm thu thì mới được tính.', gia: 'Hồ sơ không ghi giá trị đọc được, xem câu trích.' };
function verdictOf(needs, rows, hits, { share, cover, price, own }) {
  const similar = rows.filter((row) => row.id.startsWith('similar')), means = rows.filter((row) => row.id === 'staff' || row.id === 'gear'), other = rows.filter((row) => !row.id.startsWith('similar') && !means.includes(row)), lower = (row) => row.title.toLocaleLowerCase('vi-VN');
  // Người và máy còn lo thêm được trước ngày nộp, nên thiếu thì chỉ nhắc thêm một câu (`crew`), không đổi kết luận về hợp đồng tương tự và tiền.
  const lacking = means.filter((row) => row.state === 'thieu'), crew = lacking.length ? ` Còn thiếu ${lacking.map(lower).join(' và ')}, xem bảng dưới.` : '';
  const short = other.filter((row) => row.state === 'thieu'), money = `${short.length ? ` Còn thiếu ${short.map(lower).join(', ')}.` : ''}${crew}`, grade = needs?.similar?.some((one, i) => one.grade && !hits[i]?.graded) ? ' Cấp công trình e-GP không ghi, anh đối chiếu trong hợp đồng.' : '';
  const part = share >= 1 ? `tới khoảng ${share}% gói${cover ? `, cỡ ${moneyShort(cover)}` : ''}` : '';
  if (needs?.applies === false) return { id: short.length ? 'thieu' : 'khong-doi', tone: short.length ? 'warn' : 'good', title: 'Gói này không đòi hợp đồng tương tự', text: money.trim() };
  if (!similar.length) return { id: 'chua-doc', tone: 'info', title: 'Chưa đọc được yêu cầu hợp đồng tương tự', text: 'Mở Chương III trên e-GP để xem trực tiếp.' };
  // Chưa có hợp đồng nào của công ty để so, nhưng người và máy đã khai thì vẫn được chấm ở hai hàng dưới: thiếu thì nói luôn ở đây, kẻo người đọc tưởng chưa so gì.
  if (similar.some((row) => row.state === 'chua')) return { id: 'chua', tone: 'info', title: 'Chưa có số liệu công ty mình để so', text: `${own.taxCode ? 'Bấm Đọc hồ sơ công ty mình, máy lấy các gói đã trúng trên e-GP rồi so ngay.' : 'Ghi mã số thuế công ty mình một lần là máy tự so.'}${crew}` };
  if (hits.some((hit) => hit.other)) return { id: 'khac-nghe', tone: 'bad', title: `Khác nghề: gói đòi công trình ${label([...new Set(hits.filter((hit) => hit.other).flatMap((hit) => hit.want))]) || 'loại khác'}`, text: `Chưa thấy công ty mình có công trình loại này, dự một mình thì trượt ngay ở bước năng lực.${money}` };
  if (similar.some((row) => row.state === 'thieu')) return { id: 'lien-danh', tone: 'warn', title: 'Dự một mình chưa đủ hợp đồng tương tự', text: needs.joint === 'du-ca' ? `Gói này đòi từng thành viên liên danh phải đủ như nhà thầu độc lập nên đi liên danh cũng chưa được.${money}` : `${part ? `Đi liên danh thì nhận được phần việc ${part}, vì từng thành viên được xét theo phần việc mình làm.` : 'Phải đi liên danh với đơn vị đã có công trình đủ giá trị.'}${money}` };
  if (similar.some((row) => row.state === 'xem')) return { id: 'xem', tone: 'warn', title: 'Có thể đủ, phải xem lại hợp đồng của mình', text: `${[...new Set(hits.filter((hit) => hit.state === 'xem').map((hit) => DOUBT[hit.why]))].join(' ')}${part && share < 100 ? ` Không dùng được thì đi liên danh, nhận phần việc ${part}.` : ''}${money}${grade}` };
  if (short.length) return { id: 'thieu-tien', tone: 'warn', title: 'Đủ hợp đồng tương tự, còn vướng tài chính', text: `${money.trim()}${grade}` };
  if (lacking.length) return { id: 'thieu-nguoi-may', tone: 'warn', title: `Đủ hợp đồng tương tự, còn thiếu ${lacking.map((row) => (row.id === 'staff' ? 'nhân sự' : 'thiết bị')).join(' và ')}`, text: `${lacking.map((row) => row.text).join(' ')} Tuyển, thuê hoặc ký hợp đồng nguyên tắc trước ngày nộp; hồ sơ cho bổ sung, thay thế tới đâu thì đọc đúng mục đó trong Chương III.${grade}` };
  const blank = [...other, ...means].filter((row) => row.state === 'chua').map(lower), COUNT = { 2: 'hai mục', 3: 'ba mục', 4: 'bốn mục' };
  // Người và máy: xếp đủ nhưng còn điều kiện máy không so được thì nói rõ là phải đối chiếu, không nói "cũng đủ".
  const crewNote = means.some((row) => row.state === 'xem') ? ' Nhân sự, thiết bị xếp đủ theo danh sách đã khai, còn điều kiện phải đối chiếu.' : means.length && means.every((row) => row.state === 'du') ? ' Nhân sự, thiết bị đã khai cũng đủ.' : '';
  const funds = other.length && other.every((row) => row.state === 'du') ? 'Các số tài chính đã khai cũng đủ.' : '';
  return { id: 'du', tone: 'good', title: 'Công ty mình đủ về giá trị và loại công trình', text: `${blank.length ? `Chưa khai ${blank.join(', ')} nên chưa so được ${COUNT[blank.length] || 'mục'} đó.` : funds}${crewNote}${grade}`.trim() };
}
