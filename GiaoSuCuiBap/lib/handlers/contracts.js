/* LỆNH MẢNG "BẢNG KÊ HỢP ĐỒNG TƯƠNG TỰ BẰNG EXCEL" (4.34.0). Đọc tệp nằm ở trang (lib/xlsx-read.js, lib/contracts-sheet.js): phần nền chỉ nhận các dòng đã đọc,
   soát lại từng dòng (lib/contracts.js) rồi mới ghi. Nội dung tệp của người dùng không đi qua đâu ngoài máy này. */
import { mergeContracts, safeContracts, CONTRACTS_MAX } from '../contracts.js';
import { contractsBook } from '../contracts-sheet.js';

/**
 * @param {{readContracts:()=>Promise<object[]>, saveContracts:(rows:object[])=>Promise<void>, readCapability:()=>Promise<object>, download:(filename:string, spec:object)=>Promise<unknown>,
 *   withLock:Function, newId?:()=>string, now?:()=>number}} deps
 */
export function contractHandlers({ readContracts, saveContracts, readCapability, download, withLock, newId = () => crypto.randomUUID(), now = Date.now }) {
  const day = () => new Date(now() + 7 * 3_600_000).toISOString().slice(0, 10);
  return {
    /** Nhập các hợp đồng đã đọc từ tệp. `mode` 'them': thêm và cập nhật · 'thay': danh sách sau cùng chỉ gồm các hợp đồng trong tệp. */
    IMPORT_CONTRACTS: async (payload = {}) => {
      const rows = (Array.isArray(payload?.contracts) ? payload.contracts : []).slice(0, CONTRACTS_MAX), mode = payload?.mode === 'thay' ? 'thay' : 'them';
      // Tệp không có dòng nào dùng được mà lại "thay cả danh sách" thì là xoá sạch: không làm theo kiểu đó.
      if (!rows.length) return { ok: false, message: 'Không có hợp đồng nào nạp được từ tệp này, danh sách đang có giữ nguyên.' };
      const merged = await withLock(async () => {
        const result = mergeContracts(await readContracts(), rows, { mode, now: new Date(now()).toISOString(), newId });
        if (!result.added && !result.updated && !result.same) return { ...result, untouched: true };
        await saveContracts(result.contracts); return result;
      });
      if (merged.untouched) return { ok: false, message: 'Không dòng nào trong tệp thành một hợp đồng hợp lệ, danh sách đang có giữ nguyên.' };
      const { contracts, ...counts } = merged; return { ok: true, ...counts, total: contracts.length, pastContracts: contracts };
    },
    /** Tải tệp mẫu (`template`) hoặc danh sách đang có ra Excel. Chưa có hợp đồng nào thì tệp xuất chính là tệp mẫu. */
    EXPORT_CONTRACTS_XLSX: async (payload = {}) => {
      const contracts = payload?.template ? [] : safeContracts(await readContracts()), blank = !contracts.length;
      await download(`GiaoSuCuiBap/${blank ? 'Mau-ke-khai-hop-dong-tuong-tu' : `Hop-dong-tuong-tu-${day()}`}.xlsx`, contractsBook({ contracts, capability: blank ? {} : await readCapability() }));
      return { ok: true, count: contracts.length, template: blank };
    }
  };
}
