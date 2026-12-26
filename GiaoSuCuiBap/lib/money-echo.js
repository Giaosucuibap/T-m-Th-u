/* ============================================================================
 *  ĐỌC LẠI SỐ TIỀN VỪA GÕ (4.27.0)
 *
 *  Vài ô nhận số tiền bằng đồng: gõ 38400000000 thì không ai nhìn ra là bao nhiêu tỷ, thừa hay thiếu một số 0 cũng không biết.
 *  Ngay dưới ô hiện "= 38,4 tỷ đồng" theo từng phím gõ. Chỉ để đọc, không đổi giá trị trong ô.
 * ========================================================================== */
import { parseMoney } from './core.js';
import { moneyTile } from './nl-query.js';

/** Câu đọc lại của một giá trị; rỗng khi ô trống, bằng 0 hoặc không phải số tiền. */
export function moneyEcho(value) {
  const text = String(value ?? '').trim();
  if (/[^\d\s.,]/.test(text)) return '';                 // đã gõ kèm đơn vị ("3 tỷ") thì không cần đọc lại
  const amount = parseMoney(text);
  return Number.isFinite(amount) && amount >= 1e6 ? `= ${moneyTile(amount)} đồng` : '';
}

/** Gắn dòng đọc lại vào dưới một ô nhập; trả về hàm vẽ lại (gọi khi mã đổi giá trị ô). */
export function attachMoneyEcho(input) {
  if (!input) return () => {};
  const line = document.createElement('small');
  line.className = 'money-echo'; line.setAttribute('aria-live', 'polite');
  input.after(line);
  const paint = () => { const text = moneyEcho(input.value); if (line.textContent !== text) line.textContent = text; line.hidden = !text; };
  input.addEventListener('input', paint); input.addEventListener('change', paint);
  paint();
  return paint;
}
