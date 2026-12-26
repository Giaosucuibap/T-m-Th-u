/* ============================================================================
 *  NĂNG LỰC NHÀ THẦU — soạn tin Telegram và đoạn chữ để chia sẻ (4.30.0)
 *
 *  Cùng luật với lib/telegram-cards.js: không cắt giữa một thẻ, mọi tên riêng đều thoát ký tự HTML. Tin nào cũng nói rõ chấm theo cỡ gói nào và điểm KHÔNG phải xác suất trúng thầu,
 *  vì người nhận tin trong nhóm không thấy màn hình đã sinh ra con số đó.
 * ========================================================================== */
import { esc, joinBlocks, numbered, clockText, placedText } from './telegram-cards.js';
import { firmName, fitText, monthYear, ownText, awardUrl, SORT_LABEL } from './firms.js';
import { moneyShort } from './nl-query.js';
import { safeSource } from './workspace.js';

const clip = (text, max) => { const one = String(text ?? '').replace(/\s+/g, ' ').trim(); return one.length > max ? `${one.slice(0, max - 1).trimEnd()}…` : one; };
const percent = (value) => `${String(value).replace('.', ',')}%`;
const FIT_MARK = Object.freeze({ du: '✅', xem: '⚠️', thieu: '❌', ro: '❔' });
export const quoted = (trades) => trades.map((phrase) => `“${phrase}”`).join(', ');
/** "7 gói cùng hạng mục: hồ chứa 7, đập 3, khoan phụt 1". Một hạng mục thì khỏi kể. */
export function countLine(firm, { years = 5 } = {}) {
  if (!firm.count) return `Chưa trúng gói nào cùng hạng mục trong ${years} năm`;
  const parts = firm.trades.length > 1 ? firm.trades.filter((one) => one.count).map((one) => `${one.phrase} ${one.count}`) : [], role = firm.joint ? (firm.solo ? `${firm.solo} tự làm, ${firm.joint} liên danh` : 'đều là liên danh') : '';
  return `${firm.count} gói cùng hạng mục${parts.length ? `: ${parts.join(', ')}` : ''}${role ? ` (${role})` : ''}`;
}
/** Thẻ của một nhà thầu. */
export function firmCard(firm, { index = 0, need = 0, years = 5 } = {}) {
  // Có chấm theo cỡ gói thì câu "đủ hay chưa" bên trên đã nêu gói lớn nhất.
  const facts = [!need && Number(firm.bestSolo?.value) > 0 ? `tự làm lớn nhất ${moneyShort(firm.bestSolo.value)}` : '', firm.cut?.n >= 3 ? `thường giảm giá ${percent(firm.cut.median)}` : '', firm.last ? `gói gần nhất ${monthYear(firm.last)}` : ''].filter(Boolean).join(', '), seen = firm.seen?.met ? `Đã cùng dự với công ty mình ${firm.seen.met} gói${firm.seen.cheaper ? `, chào thấp hơn mình ${firm.seen.cheaper} lần` : ''}.` : '';
  return [
    `${index ? `<b>${index}.</b> ` : ''}<b>${esc(clip(firmName(firm), 140))}</b>${firm.own ? ' (công ty mình)' : ''}`,
    `<b>${esc(firm.grade.label)}, ${firm.score} điểm</b>${firm.read ? '' : ' (tạm tính)'}. ${esc(countLine(firm, { years }))}.`,
    need && firm.fit ? `${FIT_MARK[firm.fit.state]} ${esc(fitText(firm, need))}` : '',
    facts ? esc(`${facts.charAt(0).toLocaleUpperCase('vi-VN')}${facts.slice(1)}.`) : '', seen ? esc(seen) : '',
    firm.remarks.weak.length ? `Để ý: ${esc(firm.remarks.weak.slice(0, 2).map((text) => text.charAt(0).toLocaleLowerCase('vi-VN') + text.slice(1)).join('; '))}.` : '',
    `<code>${esc(firm.code)}</code>`
  ].filter(Boolean).join('\n');
}
export const SCORE_NOTE = 'Điểm chấm từ các gói đã trúng công khai trên e-GP, chưa xét loại và cấp công trình; dùng để xếp thứ tự, không phải xác suất trúng thầu.';
const basis = ({ target, need, ratio, years, title }) => (need ? `${title ? `Chấm cho gói “${clip(title, 160)}”, giá` : 'Chấm theo gói'} ${moneyShort(target)}: cần một hợp đồng cùng hạng mục từ ${moneyShort(need)} (${ratio}%) trong ${years} năm.` : `Tính trong ${years} năm.`);
/**
 * Bảng năng lực thành các tin. `firms`: danh sách đã lọc, đã xếp; `all`: kết quả của assessFirms.
 */
export function firmsMessages(all, firms, { province = '', each = 10, now = Date.now(), sort = 'score', foot = '' } = {}) {
  const shown = firms.slice(0, each), read = firms.filter((firm) => firm.read).length, mine = ownText(all);
  return numbered(joinBlocks([
    [`📊 <b>Năng lực nhà thầu: ${esc(placedText(quoted(all.trades), province))}</b>`, esc(basis(all)), `${firms.length} nhà thầu${sort !== 'score' ? `, xếp theo ${esc((SORT_LABEL[sort] || '').toLocaleLowerCase('vi-VN'))}` : ''}. ${read === firms.length ? 'Đã đọc hồ sơ trúng thầu của tất cả.' : read ? `Đã đọc hồ sơ ${read}, còn lại tạm tính trên các gói vừa tìm thấy.` : 'Tạm tính trên các gói vừa tìm thấy, chưa đọc hồ sơ từng nhà thầu.'}`, `<i>${clockText(now)}</i>`].join('\n'),
    ...shown.map((firm) => firmCard(firm, { index: firm.rank, need: all.need, years: all.years })),
    firms.length > shown.length ? `<i>Còn ${firms.length - shown.length} nhà thầu nữa.</i>` : '',
    mine && !shown.some((firm) => firm.own) ? esc(mine) : '', `<i>${SCORE_NOTE}</i>`, foot
  ]));
}
/**
 * Bộ săn vừa thấy có kết quả, và máy đã đọc xong hồ sơ đơn vị trúng: mỗi gói một khối, nói đơn vị trúng mạnh tới đâu ở đúng hạng mục đó.
 * @param {{label:string, packs:object[]}} entry việc đã xếp ở lib/runtime-firms.js
 */
export function winnersMessages(entry, all, { now = Date.now() } = {}) {
  const byCode = new Map(all.firms.map((firm) => [firm.code, firm]));
  const blocks = entry.packs.map((pack) => {
    const firms = [...new Set(pack.winnerCodes || [])].map((code) => byCode.get(code)).filter(Boolean); if (!firms.length) return '';
    const url = safeSource(pack.url || ''), title = esc(clip(pack.project || pack.name, 200));
    return [`🏆 ${url ? `<a href="${esc(url)}">${title}</a>` : `<b>${title}</b>`}${Number(pack.winningPrice) > 0 ? `, trúng ${esc(moneyShort(pack.winningPrice))}` : ''}${firms.length > 1 ? ', liên danh' : ''}`, ...firms.slice(0, 4).map((firm) => firmCard(firm, { years: all.years }))].join('\n');
  }).filter(Boolean);
  return blocks.length ? numbered(joinBlocks([`📊 <b>Năng lực đơn vị vừa trúng</b>\n<i>Bộ săn ${esc(entry.label || '')} · ${clockText(now)}</i>`, ...blocks, `<i>Tính riêng ${esc(quoted(all.trades))}, trong ${all.years} năm${all.need ? `, chấm theo gói ${moneyShort(all.target)}` : ''}. ${SCORE_NOTE}</i>`])) : [];
}
/** Gói dẫn chứng cho một nhà thầu, dùng trong câu trả lời của bot. */
export function proofLines(firm, max = 5) {
  return firm.same.slice(0, max).map((row) => { const url = safeSource(awardUrl(row)), title = esc(clip(row.project || row.name, 110)); return `– ${url ? `<a href="${esc(url)}">${title}</a>` : title}: ${Number(row.value) > 0 ? esc(moneyShort(row.value)) : 'chưa rõ giá'}${row.joint ? ' (liên danh)' : ''}${row.at ? `, ${monthYear(row.at)}` : ''}`; });
}
