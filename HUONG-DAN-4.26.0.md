# Hướng dẫn bản 4.26.0 — Tìm theo từ gợi ý: từ dự án tới gói thầu

Bản này làm bốn việc anh giao ngày 25/12/2026:

1. **Trang mới "Tìm theo từ gợi ý".** Gõ vài chữ như *hồ chứa, kè* và chọn tỉnh, phần mềm trả về từng dự án kèm kế hoạch lựa chọn nhà thầu và các gói thầu của nó.
2. **Từ khoá tìm đúng hơn**, và chỉ ra được gói bị loại vì chữ nào.
3. **Kế hoạch có giá ngay**, thêm ô "Có gói từ … tỷ".
4. **Điểm phù hợp chấm theo nghề thủy lợi.**

Mọi thứ mới chạy thử **trong phòng thử với e-GP giả lập**. Mục G có ba phép thử ngắn, anh làm trên e-GP thật giúp em.

---

## A. Cập nhật

**iPad, iPhone.** Mở muasamcong, chạm dấu trang Cùi Bắp như mọi ngày. Hộp **"Có bản mới 4.26.0"** hiện ra, anh bấm **Cập nhật**. Muốn quay về bản cũ: **Tuỳ chọn › Phiên bản › Quay về bản 4.25.6**.

**Máy tính.** Giải nén gói `GiaoSuCuiBap-4.26.0-may-tinh.zip`, chép thư mục `GiaoSuCuiBap` đè lên thư mục cũ, mở `chrome://extensions` rồi bấm mũi tên tròn ở ô Giáo Sư Cùi Bắp. Gói thầu, bộ săn và cấu hình đã lưu giữ nguyên.

---

## B. Tìm theo từ gợi ý

**Vào bằng cách nào.** Ô đầu tiên của trang **Hôm nay**; mục **Tìm theo từ gợi ý** trong menu (trên iPad cầm dọc là ô **Gợi ý**); hoặc bấm Ctrl K rồi gõ từ.

**Cách tìm.**

1. Gõ công trình anh quan tâm, ví dụ `hồ chứa, kè`. Dấu phẩy nghĩa là "hoặc", tối đa bốn cụm. Gõ không dấu cũng được. Bấm các từ mẫu bên dưới cũng là thêm vào ô. Có mã `PL…` hoặc `IB…` thì dán thẳng mã đó.
2. Chọn tỉnh. Tỉnh nào mới sáp nhập thì phần mềm tự tìm cả hồ sơ mang tên tỉnh cũ, ví dụ Lâm Đồng gồm cả Đắk Nông và Bình Thuận.
3. Bấm **Tìm dự án**. Kết quả hiện dần, bấm **Dừng** lúc nào cũng được mà vẫn giữ phần đã có.

Phần mềm nhớ tỉnh, loại gói và khoảng thời gian anh chọn lần trước. Mở trang ra thì không tự chạy.

**Gõ như nói cũng hiểu.**

| Anh gõ | Phần mềm hiểu |
|---|---|
| `kênh mương` | Mọi dự án có "kênh" hoặc "mương", kể cả tên chỉ ghi "Nạo vét kênh N2" |
| `hồ chứa` | Mọi hồ, kể cả "Nạo vét hồ Đa Quý" |
| `hồ chứa kè` (quên dấu phẩy) | hồ chứa, kè |
| `hồ chứa lâm đồng` | hồ chứa, ở Tỉnh Lâm Đồng |
| Ô tỉnh ghi `Đắk Nông` | Cả Tỉnh Lâm Đồng, vì hồ sơ mới không còn ghi tên cũ |

Hiểu thế nào thì ô nhập viết lại đúng như thế, anh nhìn là biết. Tên thật hiếm khi ghi đủ cụm: em đo trên 3.448 tên dự án lấy từ Báo Đấu thầu, 117 tên có kênh hoặc mương mà chỉ 8 tên có đúng cụm "kênh mương".

**Đọc một thẻ dự án.**

| Trên thẻ | Nghĩa |
|---|---|
| Nhãn góc trái, ví dụ **Đang mời thầu · Còn 6 ngày** | Giai đoạn của gói chính. Chọn loại Xây lắp thì gói chính là gói xây lắp, không tính gói tư vấn, bảo hiểm |
| Góc phải, ví dụ *Có "hồ chứa" trong tên dự án* | Vì sao dự án này có mặt. Ghi *Có nhắc tới “kênh” trong tên* nghĩa là việc chính là đường, cầu… chạy dọc kênh; các dự án này xếp phía sau |
| Bốn mốc **Kế hoạch → Mời thầu → Đóng thầu → Kết quả** | Dự án đang ở đâu, kèm ngày. Mốc chưa có dữ liệu thì ghi "chưa thấy", phần mềm không đoán |
| Khung **Kế hoạch PL…** | Các gói trong kế hoạch: gói nào đang mời, hạn nộp, giá, ai đã trúng và giảm bao nhiêu |
| **Hồ sơ** | Mở Hồ sơ quyết định của gói. Gói đang mời tự vào kho |
| **Giá từng gói** | Sang trang Kế hoạch để đọc giá của đúng từng gói |

**Lọc và xếp.** Bấm một ô giai đoạn (Đang mời thầu, Còn gói chưa mời thầu…) để chỉ xem nhóm đó. Có thêm ô lọc theo chữ, ô "Có gói từ … tỷ", bốn cách xếp và nút **Xuất Excel**. Các ô này lọc trên kết quả đã có, không hỏi lại e-GP.

**Những câu anh có thể gặp.**

- *"Bên dưới là 3 dự án gần đúng, tìm theo “kè”."* Không có dự án nào khớp hết các chữ anh gõ nên phần mềm giữ lại từ gọi công trình và tìm rộng hơn.
- *"Từ “kè” không dấu trùng với quá nhiều chữ khác…"* e-GP so chữ không dấu nên "kè" trúng cả "Kế hoạch". Phần mềm đã hỏi thêm nhiều cách nhưng có thể còn sót. Gõ rõ hơn, ví dụ `kè suối Đạ Tẻh`, là chắc nhất.
- *"Chưa thấy thông báo mời thầu"* nghĩa là phần mềm chưa thấy, **không có nghĩa là chưa mời**. Bấm **Mở trên e-GP** để xem cho chắc.

Cuối trang có hai mục gập: **Đã bỏ … dòng e-GP trả về mà không khớp** và **Phần mềm đã hỏi e-GP những gì**.

---

## C. Từ khoá và "Không chứa từ"

Áp dụng cho trang Tìm gói, Kế hoạch và Bộ săn:

- Từ khoá nay tìm **cả trong tên dự án**. Trước đây gõ "hồ chứa" thì mất các gói tên "Gói thầu số 4: Thi công xây dựng" dù dự án là hồ chứa.
- Gõ có dấu thì so đúng dấu: "cống" không còn trúng "thi công". Gõ không dấu vẫn nhận mọi kiểu dấu.
- **"Không chứa từ" cách nhau bằng dấu phẩy:** `nội thất, phần mềm`. Viết liền là một cụm.
- Ô từ khoá ở ba trang này đòi tên có **đủ mọi chữ** đã gõ, dấu phẩy không có nghĩa là "hoặc". Gõ `hồ chứa, kè` hay `kênh mương` ở đó thì có lời nhắc ngay dưới ô, kèm đường sang trang mới. Bộ săn muốn săn cả hồ lẫn kè thì lập hai bộ.
- Trang Tìm gói có dòng *"Từ khóa đang loại N gói e-GP trả về"*, ghi rõ từng chữ và nút xem. Trang Kế hoạch có khung **Kế hoạch bị loại**.

> **Anh kiểm giúp một chỗ:** bộ săn hoặc tiêu chí đã lưu mà ô "Không chứa từ" viết liền nhiều cụm thì thêm dấu phẩy giữa các cụm. Phần mềm có nhắc ngay dưới ô đó.

---

## D. Kế hoạch lựa chọn nhà thầu

- Vừa có danh sách là thấy **tổng giá các gói** và **gói lớn nhất** của từng kế hoạch.
- Ô mới **"Có gói từ (tỷ đồng)"**: gõ `3` là chỉ giữ kế hoạch có gói từ 3 tỷ trở lên. Gõ `500 triệu` cũng được.
- Muốn biết giá của **đúng gói nào** thì vẫn bấm **Đọc giá**, vì danh sách e-GP ghi các mức giá mà không nói mức nào của gói nào.

Lần trước em viết "danh sách e-GP chỉ có tên gói" là chưa đúng, nay đính chính.

---

## E. Điểm phù hợp

Điểm nay tính theo từ nghề: hồ đập, kè, kênh mương, cống, trạm bơm, khoan phụt, cấp nước. Trước đây gói đèn chiếu sáng được 70 điểm còn gói tràn xả lũ hồ chứa chỉ 61. Các gói đã lưu được chấm lại, nên số gói **đạt ngưỡng** sẽ khác hôm qua. Điểm chỉ để xếp thứ tự đọc, không phải khả năng trúng thầu.

Bộ săn chạy lượt đầu tiên sau khi cập nhật có thể báo nhiều hơn mọi ngày: đó là các kế hoạch, gói trước đây bị bỏ sót nay mới hiện ra.

---

## F. Những chỗ đổi vị trí

- Trang **Hôm nay**: nút chính là **Tìm dự án**. Nút **Gói đang mời**: có gõ từ thì sang trang mới, chỉ hiện gói đang mời; để trống thì mở trang Tìm gói như trước.
- Cửa sổ nhỏ khi bấm biểu tượng trên Chrome: mục 1 là **Tìm theo từ gợi ý**, các mục cũ lùi xuống một số.
- **Kho gói** và **Hồ sơ quyết định** ghi thêm gói thuộc dự án nào. Hồ sơ có nút **Kế hoạch và các gói cùng dự án**.

---

## G. Ba phép thử trên e-GP thật (khoảng 5 phút)

Trang mới có hai cách hỏi e-GP em **chưa chạy thử được trên e-GP thật**: hỏi đúng dấu, và hỏi các gói theo danh sách mã kế hoạch. Lần nào phần mềm cũng tự kiểm, thấy không dùng được thì đổi cách khác và báo lên màn hình. Anh thử giúp em:

1. Gõ `hồ chứa`, chọn Lâm Đồng, bấm **Tìm dự án**.
2. Gõ `kè`, vẫn Lâm Đồng, bấm **Tìm dự án**.
3. Sau mỗi lượt, kéo xuống cuối trang, mở mục **Phần mềm đã hỏi e-GP những gì** và chụp cả bảng gửi em.

Nhìn cột **Tình trạng** là em biết e-GP thật có hiểu hai cách hỏi đó không, từ đó chỉnh cho nhanh và đủ hơn. Anh thấy dự án nào mình biết chắc có mà phần mềm không ra thì ghi thêm tên hoặc mã kế hoạch cho em.
