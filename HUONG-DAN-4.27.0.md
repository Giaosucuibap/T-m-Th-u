# Hướng dẫn bản 4.27.0 — Màu mới, iPad tự báo bản mới, dấu phẩy là "hoặc"

Bản này làm ba việc anh giao ngày 25/12/2026:

1. **Làm lại màu sắc và cách trình bày cả phần mềm.**
2. **iPad có bản mới là hỏi ngay** khi anh chạm dấu trang.
3. **Gõ `hồ chứa, kè` ở trang nào cũng tìm cả hai.**

Mới chạy thử **trong phòng thử**: nhân Safari cỡ iPad và iPhone, Chrome, e-GP giả lập. Mục F có ba phép thử ngắn trên e-GP thật, nếu anh chưa làm ở bản trước.

---

## A. Cập nhật

**iPad, iPhone.** Mở muasamcong, chạm dấu trang Cùi Bắp. Hộp **"Có bản mới 4.27.0"** hiện ra, anh bấm **Cập nhật ngay**.

Bản đang nằm trong máy anh (4.25.6 hoặc 4.26.0) còn lỗi "có bản mới mà không báo", nên lần này có thể chưa thấy hộp đó. Khi ấy anh làm bằng tay một lần:

1. Trong Cùi Bắp, chạm **Tuỳ chọn** (biểu tượng thanh trượt ở góc trên bên phải).
2. Ở mục **Phiên bản**, chạm **Kiểm tra bản mới**.
3. Chạm **Cập nhật**.

Từ 4.27.0 trở đi anh không phải làm các bước này nữa. Dấu trang đã cài giữ nguyên, không phải cài lại.

**Máy tính.** Giải nén gói `GiaoSuCuiBap-4.27.0-may-tinh.zip`, chép thư mục `GiaoSuCuiBap` đè lên thư mục cũ, mở `chrome://extensions` rồi bấm mũi tên tròn ở ô Giáo Sư Cùi Bắp. Gói thầu, bộ săn và cấu hình đã lưu giữ nguyên.

---

## B. Từ nay iPad cập nhật thế nào

- **Chạm dấu trang là phần mềm hỏi kho ngay**, kể cả khi Cùi Bắp đang mở sẵn. Có bản mới thì hộp hỏi hiện ra sau chừng một giây (đo trong phòng thử), kèm vài dòng nói bản mới có gì.
- Bấm **Cập nhật ngay** là đổi bản tại chỗ, không tải lại trang muasamcong.
- Bấm **Để sau** thì vẫn dùng bản cũ. Nút phiên bản ở thanh trên vẫn sáng để anh bấm lúc nào tiện; ba ngày sau phần mềm hỏi lại.
- Không muốn bị hỏi thì tích ô **Từ nay tự cập nhật, không hỏi nữa** trong hộp đó. Đổi ý thì vào **Tuỳ chọn › Phiên bản**.
- Bản mới có gì không ưng: **Tuỳ chọn › Phiên bản › Quay về bản trước**.

---

## C. Màu sắc và cách trình bày

Mỗi trang một màu lấy từ cảnh hồ đập Lâm Đồng: Tìm gói xanh biển, Kế hoạch tím phượng tím, Mở thầu đỏ bazan, Trúng thầu xanh đồi chè, Bộ săn hồng tường vi, Tìm theo từ gợi ý vàng dã quỳ. Biểu tượng trong menu mang đúng màu của trang nó mở, quen mắt rồi thì tìm trang nhanh hơn.

Vài chỗ đổi vị trí:

| Trang | Nay ở đâu |
|---|---|
| Tìm gói | Ô chọn mức đối chiếu, điểm, tỉnh trong kết quả, hạn đóng thầu nằm trong **Lọc thêm**, ngay trên danh sách. Số bên cạnh là số điều kiện đang bật |
| Mở thầu | Nút chính là **Đọc biên bản mở thầu**. Ô giá ghi theo **tỷ đồng**: gõ `3` là 3 tỷ |
| Các trang phân tích | Ghi chú dài gập lại, bấm mới mở. Số lớn ghi gọn như "38,4 tỷ" |
| Cấu hình | Các lựa chọn bật tắt là công tắc gạt |

Muốn nền tối thì vào **Tuỳ chọn**, chọn **Tối**. Màu của từng trang vẫn giữ.

---

## D. Ô "Từ khoá": dấu phẩy nghĩa là "hoặc"

Áp dụng ở Tìm gói, Kế hoạch, Bộ săn, Mở thầu và các ô lọc nhanh.

| Anh gõ | Phần mềm tìm |
|---|---|
| `hồ chứa, kè` | Tên có "hồ chứa" hoặc có "kè" |
| `hồ chứa kè` | Tên phải có đủ cả hai. Dưới ô có nút đổi sang "hoặc" |
| `kênh mương` | Tên có đủ hai chữ. Dưới ô có nút **Tìm cả tên có "kênh" hoặc "mương"** |
| `kè, xã Đạ Huoai` | Kè ở xã Đạ Huoai (cụm sau là nơi chốn nên phải có) |
| Dán nguyên tên một dự án có dấu phẩy | Đúng dự án đó, như trước |
| `IB2600012345, IB2600012346` | Cả hai hồ sơ |

Dưới ô luôn có một dòng ghi rõ phần mềm sẽ tìm gì. Mỗi cụm là một lượt hỏi e-GP, tối đa mười cụm.

Ô **Phải có từ** thì ngược lại: dấu phẩy là "và", tên phải có đủ.

> Bộ săn nào của anh đã ghi `hồ chứa, kè` thì lượt chạy đầu tiên sau khi cập nhật có thể báo nhiều hơn mọi ngày, vì trước đây gần như không ra gì.

---

## E. Ô "Không chứa từ" viết liền: có nút tách giúp

Bản trước em nhờ anh tự thêm dấu phẩy vào các bộ săn cũ. Nay phần mềm làm giúp: mở trang **Bộ săn**, bộ nào ghi viết liền như `nội thất phần mềm trụ sở` thì thẻ có dòng nhắc và nút **Tách thành: nội thất, phần mềm, trụ sở**. Bấm một lần là lưu lại.

---

## F. Ba phép thử trên e-GP thật (khoảng 5 phút)

Trang **Tìm theo từ gợi ý** có hai cách hỏi e-GP em chưa chạy thử được trên e-GP thật. Anh thử giúp em:

1. Gõ `hồ chứa`, chọn Lâm Đồng, bấm **Tìm dự án**.
2. Gõ `kè`, vẫn Lâm Đồng, bấm **Tìm dự án**.
3. Sau mỗi lượt, kéo xuống cuối trang, mở mục **Phần mềm đã hỏi e-GP những gì** và chụp cả bảng gửi em.

Mọi thay đổi khác của bản này nằm ở `CHANGELOG.md`.
