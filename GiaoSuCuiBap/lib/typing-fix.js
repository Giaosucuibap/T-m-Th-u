/* ============================================================================
 *  QUÊN BẬT BỘ GÕ TIẾNG VIỆT (4.28.0) — "hoof chuwas", "ho62 chu71a" đều là "hồ chứa"
 *
 *  Gõ Telex hay VNI mà Unikey đang tắt thì ô tìm nhận được chuỗi thô, tìm không ra gì. Tệp này đọc ngược chuỗi thô ra chữ có dấu.
 *
 *  KHÔNG ĐOÁN BỪA. Gõ không dấu ("ho chua") vẫn là gõ không dấu. Chỉ đổi khi trong ô có chữ mà tự nó không phải một âm tiết tiếng Việt
 *  ("hoof", "chu71a") nhưng đọc theo phím Telex/VNI thì ra đúng một âm tiết. Dấu hiệu yếu (chỉ một phím dấu thanh ở cuối, như "box", "gas")
 *  thì phải ra chữ hay gặp trong tên công trình mới nhận. Số hiệu ("N1", "K25", "QL27", "ĐT725") không bị đụng tới.
 *  Trang luôn nói lại điều đã hiểu và có nút tìm đúng chữ đã gõ.
 *
 *  Tệp thuần tính toán.
 * ========================================================================== */

/* Vần không dấu của tiếng Việt, thêm mấy vần gặp trong tên đất Tây Nguyên (Đạ Tẻh, Đắk Lắk, Đạ Huoai). Dùng để biết một chữ có phải âm tiết không. */
const RIMES = new Set(('a ac ach ai am an ang anh ao ap at au ay e ec ech em en eng enh eo ep et eu i ia ich iec iem ien ieng iep iet ieu im in inh ip it iu '
  + 'o oa oac oach oai oam oan oang oanh oao oap oat oay oc oe oen oeo oet oi om on ong ooc oong op ot '
  + 'u ua uan uang uat uau uay uc ue uech uenh ui um un ung uo uoc uoi uom uon uong uop uot uou up ut uu uy uya uych uyen uyet uynh uyp uyt uyu '
  + 'y yem yen yeng yet yeu ynh yt ych ak ek ik ok uk eh oh uoai').split(' '));
const INITIAL = /^(?:ngh|ng|nh|ch|gh|gi|kh|ph|qu|th|tr|kr|bl|pl|dr|br|hr|kl|[bcdghklmnprstvx])?/;
/** Chữ thường không dấu này có phải một âm tiết không. */
export function isSyllable(text) {
  const word = String(text || '');
  if (!/^[a-z]+$/.test(word)) return false;
  const head = INITIAL.exec(word)[0], tail = word.slice(head.length);
  if (RIMES.has(tail)) return true;
  // "gi" vừa là phụ âm đầu vừa có thể là g + i ("gì", "gìn", "giếng").
  return head === 'gi' && (tail === '' || RIMES.has(`i${tail}`));
}

const TONES = { sac: '\u0301', huyen: '\u0300', hoi: '\u0309', nga: '\u0303', nang: '\u0323' };
const HAT = { a: 'â', e: 'ê', o: 'ô' };
const VOWEL = /[aăâeêioôơuưy]/;
const plain = (word) => word.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

/** Đặt dấu thanh đúng chỗ theo cách viết thường gặp: hòa, thủy, chứa, đường, giếng, quý. */
function placeTone(source, tone) {
  // "iê", "yê" đứng trước phụ âm hay u luôn là ê: gõ "giengs" vẫn là "giếng".
  const word = source.replace(/ie(?=[cmnptu])/, 'iê').replace(/ye(?=[mntu])/, 'yê');
  if (!tone) return word;
  const chars = [...word]; let from = 0;
  if (/^qu/.test(word)) from = 2; else if (/^gi/.test(word) && chars.slice(2).some((ch) => VOWEL.test(ch))) from = 2;
  const at = []; for (let i = from; i < chars.length; i++) { if (VOWEL.test(chars[i])) at.push(i); else if (at.length) break; }
  if (!at.length) return word;
  const marked = at.filter((i) => /[ăâêôơư]/.test(chars[i])), closed = at[at.length - 1] < chars.length - 1;
  const spot = marked.length ? marked[marked.length - 1] : at.length === 1 ? at[0] : at.length === 3 ? at[1] : closed ? at[at.length - 1] : at[0];
  chars[spot] += tone;
  return chars.join('').normalize('NFC');
}
const sound = (word) => isSyllable(plain(word));

/** Một chữ gõ Telex thô → chữ có dấu; không đọc được thì rỗng. */
export function fromTelex(token) {
  const text = String(token || '').toLowerCase();
  if (!/^[a-z]+$/.test(text)) return '';
  let out = '', tone = '', seen = false, changed = false;
  for (const ch of text) {
    const last = out.slice(-1);
    if (ch === 'd' && last === 'd' && !seen) { out = `${out.slice(0, -1)}đ`; changed = true; continue; }
    // "đ" có khi gõ ở cuối chữ: "dap" + "d" + "j".
    if (ch === 'd' && seen && /^d/.test(out)) { out = `đ${out.slice(1)}`; changed = true; continue; }
    if (seen && 'sfrxj'.includes(ch)) { tone = { s: TONES.sac, f: TONES.huyen, r: TONES.hoi, x: TONES.nga, j: TONES.nang }[ch]; changed = true; continue; }
    if (seen && ch === 'z') { tone = ''; changed = true; continue; }
    if (seen && ch === 'w') {
      if (/[uư][oơ]/.test(out)) out = out.replace(/[uư][oơ]/, 'ươ');
      else {
        let i = Math.max(out.lastIndexOf('a'), out.lastIndexOf('o'), out.lastIndexOf('u')); if (i < 0) return '';
        // "chuaw" là "chưa": trong vần "ua", dấu móc thuộc về u.
        if (out[i] === 'a' && out[i - 1] === 'u' && !/^qu/.test(out)) i--;
        out = `${out.slice(0, i)}${{ a: 'ă', o: 'ơ', u: 'ư' }[out[i]]}${out.slice(i + 1)}`;
      }
      changed = true; continue;
    }
    if (HAT[ch] && seen) { const i = out.lastIndexOf(ch); if (i >= 0 && (i === out.length - 1 || !VOWEL.test(last))) { out = `${out.slice(0, i)}${HAT[ch]}${out.slice(i + 1)}`; changed = true; continue; } }
    if (VOWEL.test(ch)) seen = true;
    out += ch;
  }
  return changed && sound(out) ? placeTone(out, tone) : '';
}

/** Một chữ gõ VNI thô → chữ có dấu; không đọc được thì rỗng. */
export function fromVni(token) {
  const text = String(token || '').toLowerCase();
  if (!/^[a-z]+[0-9][a-z0-9]*$/.test(text)) return '';
  let out = '', tone = '';
  for (const ch of text) {
    if (!/\d/.test(ch)) { out += ch; continue; }
    if (ch === '9') { if (!/^d/.test(out)) return ''; out = `đ${out.slice(1)}`; continue; }
    if (ch === '0') { tone = ''; continue; }
    if (ch <= '5') { if (!VOWEL.test(out)) return ''; tone = [TONES.sac, TONES.huyen, TONES.hoi, TONES.nga, TONES.nang][Number(ch) - 1]; continue; }
    if (ch === '7' && /[uư][oơ]/.test(out)) { out = out.replace(/[uư][oơ]/, 'ươ'); continue; }
    const want = { 6: 'aeo', 7: 'uo', 8: 'a' }[ch], i = Math.max(...[...want].map((v) => out.lastIndexOf(v)));
    if (i < 0) return '';
    out = `${out.slice(0, i)}${ch === '6' ? HAT[out[i]] : ch === '8' ? 'ă' : { u: 'ư', o: 'ơ' }[out[i]]}${out.slice(i + 1)}`;
  }
  return sound(out) ? placeTone(out, tone) : '';
}

/* Số hiệu: chữ cái viết tắt kèm số ("N1", "KM25", "DT725"). Không phải VNI. */
const CODE = /^(?:[bcdfghklmnpqrstvx]{1,4}|km|xl|tv|tb|goi|so|lo|to|khu|ap|thon|cum|dot|pl|ib|bp|ql|tl|dt|hl|dh|tx|cs)\d+[a-z]?$/;
/* Chữ hay gặp trong tên công trình, viết không dấu. Một dấu hiệu yếu đứng một mình chỉ được nhận khi ra một trong các chữ này. */
const COMMON = new Set(('ke ho dap cong cau kenh muong duong tram bom nuoc suoi song dien truong nha lang xa phuong huyen thi tran thon ap khu chua sua nang cap xay dung moi lap '
  + 'chong han lu sat lo nao vet be tong giao thong ong nhanh tuyen hem ngo via he cay xanh cho benh vien tru so thoat cua van thuy loi dau tu gieng khoan phut tham').split(' '));
const cased = (from, to) => (/[A-Z]{2}/.test(from) && from === from.toUpperCase() ? to.toUpperCase() : /^[A-Z]/.test(from) ? to.charAt(0).toUpperCase() + to.slice(1) : to);
const LETTERS = /[A-Za-z]/;

/** Đọc cả ô theo một kiểu gõ. `grade(chữ)`: 2 = dấu hiệu chắc, 1 = yếu, 0 = tự nó không nói lên gì. */
function readAll(tokens, decode, grade) {
  let sure = 0, weak = 0, strange = 0, common = 0;
  const out = tokens.map((token) => {
    const low = token.toLowerCase();
    if (!LETTERS.test(token) || CODE.test(low)) return token;
    const word = decode(low);
    if (!word) { if (/^[a-z]{4,}$/.test(low) && !isSyllable(low)) strange++; return token; }
    const level = grade(low);
    if (level === 2) sure++; else if (level === 1) { weak++; if (COMMON.has(plain(word))) common++; }
    return cased(token, word);
  });
  return sure > 0 || (!strange && (weak > 1 || (weak === 1 && common === 1))) ? out.join('') : '';
}
/**
 * Đọc lại cả ô. Trả { text, from }: `from` là chữ gốc khi đã đổi, rỗng khi giữ nguyên.
 * Đã gõ được một chữ có dấu nghĩa là bộ gõ đang bật: không đụng vào.
 */
export function fixTyping(value) {
  const source = String(value ?? '').normalize('NFC'), same = { text: source, from: '' };
  if (/[^\u0000-\u007f]/.test(source.replace(/[“”‘’–—…]/g, ''))) return same;
  const tokens = source.split(/([^A-Za-z0-9]+)/);
  // "thoong" tự nó đọc được (như "xoong") nên không phải dấu hiệu, nhưng khi cả ô đã chắc là Telex thì nó là "thông".
  const telex = (word) => (isSyllable(word) && !/oo/.test(word) ? '' : fromTelex(word));
  const text = readAll(tokens, telex, (word) => (isSyllable(word) ? 0 : /w|aa|ee|oo|dd/.test(word) ? 2 : 1))
    // VNI: "ke2" một mình có thể là "kè" mà cũng có thể là số 2, nên chỉ mình nó thì chưa đủ; số nằm giữa chữ hoặc số 6–9 mới chắc.
    || readAll(tokens, fromVni, (word) => (/\d[a-z]/.test(word) || /[6-9]/.test(word) ? 2 : 0));
  return text && text !== source ? { text, from: source } : same;
}
