/* LỆNH MẢNG "BẢNG KÊ HỢP ĐỒNG TƯƠNG TỰ BẰNG EXCEL" (4.34.0). Đọc tệp nằm ở trang (lib/xlsx-read.js, lib/contracts-sheet.js): phần nền chỉ nhận các dòng đã đọc,
   soát lại từng dòng (lib/contracts.js) rồi mới ghi. Nội dung tệp của người dùng không đi qua đâu ngoài máy này. */
import { mergeContracts, safeContracts, CONTRACTS_MAX } from '../contracts.js';
import { capabilityBook } from '../resources-sheet.js';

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
    /**
     * Tải tệp mẫu (`template`) hoặc những gì đang có ra Excel. 4.35.0: tệp có thêm hai trang Nhân sự chủ chốt và Thiết bị thi công (lib/resources-sheet.js), nên tên tệp
     * là "năng lực" chứ không riêng "hợp đồng tương tự". Chưa khai gì thì tệp xuất chính là tệp mẫu.
     */
    EXPORT_CONTRACTS_XLSX: async (payload = {}) => {
      const template = Boolean(payload?.template), contracts = template ? [] : safeContracts(await readContracts()), capability = template ? {} : (await readCapability()) || {};
      const people = Array.isArray(capability.people) ? capability.people.length : 0, machines = Array.isArray(capability.machines) ? capability.machines.length : 0, blank = !contracts.length && !people && !machines;
      await download(`GiaoSuCuiBap/${blank ? 'Mau-ke-khai-nang-luc' : `Nang-luc-cong-ty-${day()}`}.xlsx`, capabilityBook({ contracts, capability: blank ? {} : capability }));
      return { ok: true, count: contracts.length, people, machines, template: blank };
    }
  };
}
