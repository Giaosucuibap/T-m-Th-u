/* ============================================================================
 *  THƯƠNG HIỆU ĐẶT SẴN TRONG GÓI CÀI (4.25.0)
 *
 *  Logo và tên công ty có sẵn ngay khi cài — không ai phải vào Cấu hình nạp tay. Mỗi máy vẫn tự quyết:
 *  nạp logo khác (mục lưu `brandLogo` của máy đó thắng) hoặc tắt hẳn (Cấu hình › Logo và tên công ty).
 *  Xem lib/company-brand.js: resolveBrand().
 *
 *  TỆP SINH TỰ ĐỘNG bởi tools/release/dat-thuong-hieu.mjs — đừng sửa tay:
 *    node tools/release/dat-thuong-hieu.mjs --logo <tệp ảnh> --ten "<tên công ty>"     đặt
 *    node tools/release/dat-thuong-hieu.mjs --go                                        gỡ (bản cài không mang logo)
 *  Giá trị là null (không đặt) hoặc một đối tượng JSON thuần { name, short, thumb, dataUrl } — bộ dựng bản Safari
 *  (safari/build.mjs) đọc thẳng đoạn JSON này để màn chờ có logo ngay từ lần mở đầu tiên.
 * ========================================================================== */
export const DEFAULT_BRAND = null;
