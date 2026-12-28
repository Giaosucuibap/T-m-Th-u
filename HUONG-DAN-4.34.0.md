# Hướng dẫn bản 4.34.0 — Khai hợp đồng tương tự bằng Excel, tự tìm gói hợp năng lực mỗi ngày

Bản này trả lời ba câu anh hỏi ngày 27/12/2026:

1. **Kê khai thủ công thế nào?** Vẫn gõ tay được như trước, ở khung **Thêm hoặc sửa một hợp đồng bằng tay**, nay có thêm các ô chủ đầu tư, số hợp đồng, ngày hoàn thành, vai trò, phần công ty mình làm, cấp công trình, hạng mục chính, và ô chọn **Đang thi công, chưa xong**.
2. **Kê khai trên Excel rồi nạp lên được không?** Được. Bảng kê năng lực công ty đang có sẵn thì nạp thẳng tệp đó. Chưa có thì tải tệp mẫu về điền.
3. **Tự tìm hằng ngày theo năng lực đã khai?** Được. Bấm **Tạo bộ săn** ngay dưới bảng kê: mỗi ngày phần mềm tự tìm, chấm từng gói là vừa sức, sát ngưỡng hay phải liên danh, rồi nhắn Telegram để anh chọn.

**Phần nào đã thử, phần nào chưa.** Em đã thử trên Chromium thật và trên nhân Safari với e-GP giả và Telegram giả. Ba điều em chưa có bằng chứng, nói trước để anh khỏi tin quá:

- **Chưa thử với tệp do Microsoft Excel thật ghi.** Máy em không có Excel. Em thử với tệp do LibreOffice ghi, tệp do hai thư viện ghi Excel khác ghi (trong đó xlsxwriter ghi rất giống Microsoft Excel) và tệp do chính phần mềm ghi; cả ba loại đều đọc đúng. Tệp của anh mà đọc sai, anh chụp khung xem trước gửi em.
- **Mức hợp là ước lượng.** Em tính theo mức "khoảng 50% giá trị phần xây lắp của gói, có nơi 40–50%" mà Báo Đấu thầu trích từ ghi chú của Mẫu số 3A kèm Thông tư 79/2025/TT-BTC. Em **chưa đọc được bản gốc thông tư** để đối chiếu. Chương III của từng gói mới là căn cứ.
- **Chưa chạy với e-GP thật và Telegram thật** cho phần mới này.

---

## A. Cập nhật

**Máy tính.** Giải nén `GiaoSuCuiBap-4.34.0-may-tinh.zip`, chép thư mục `GiaoSuCuiBap` đè lên thư mục cũ, mở `chrome://extensions` rồi bấm mũi tên tròn ở ô Giáo Sư Cùi Bắp. Gói thầu, bộ săn, Telegram, hợp đồng đã khai và cấu hình giữ nguyên. Bản này **không xin thêm quyền nào**.

**iPad, iPhone.** Mở muasamcong, chạm dấu trang Cùi Bắp. Hộp **"Có bản mới 4.34.0"** hiện ra, anh bấm **Cập nhật ngay**.

---

## B. Khai bằng Excel

Mở **Năng lực công ty › Hợp đồng tương tự**. Khung đầu trang là **Nạp từ Excel**, có ba nút.

### B1. Nạp bảng kê công ty đang có

1. Bấm **Chọn tệp Excel để nạp**, chọn tệp `.xlsx` (hoặc `.csv`). Trên iPad, Safari mở app Tệp để anh chọn.
2. Phần mềm hiện **bảng xem trước**, chưa ghi gì cả. Mỗi dòng có một nhãn: **Đọc được**, **Cần xem lại** (vẫn nạp, kèm điều cần xem), hoặc **Bỏ qua** (kèm lý do, ví dụ "Không đọc được ngày hoàn thành 31/02/2024").
3. Xem xong bấm **Thêm vào danh sách**.

Bảng kê **không cần theo mẫu**. Phần mềm nhận cột theo tên cột, không theo thứ tự, dòng tiêu đề nằm ở đâu trong 40 dòng đầu cũng được. Cần có một cột tên và ít nhất một cột nữa.

| Phần mềm tìm cột | Tên cột hay gặp mà phần mềm nhận |
|---|---|
| Tên hợp đồng (bắt buộc) | Tên hợp đồng, Tên công trình, Tên gói thầu, Tên dự án, Nội dung hợp đồng |
| Giá trị | Giá trị hợp đồng, Giá trị HĐ, Giá hợp đồng |
| Phần công ty mình làm | Phần công ty mình làm, Giá trị nhà thầu thực hiện, Tỷ lệ tham gia (%) |
| Ngày hoàn thành | Ngày hoàn thành, Năm hoàn thành, Ngày nghiệm thu, Năm; không có các cột đó thì lấy cột Thời gian thực hiện |
| Vai trò | Vai trò, Tư cách tham gia (nhà thầu chính, liên danh, thầu phụ) |
| Loại, cấp | Loại công trình, Lĩnh vực, Cấp công trình, hoặc cột gộp "Loại, cấp công trình" |
| Khác | Số hợp đồng, Chủ đầu tư, Tỉnh / Địa điểm, Ngày ký, Hạng mục chính / Quy mô, Ghi chú |

Cột lạ (Người phụ trách, Điện thoại…) được bỏ qua và ghi rõ ở dòng "Cột không dùng".

**Bảng kê làm theo kiểu hồ sơ năng lực** vẫn đọc được. Năm thứ hay có trong bảng của các công ty, phần mềm xử lý như sau, và đều nói ra ở khung xem trước:

- **Tiêu đề hai dòng có ô gộp** ("Giá trị hợp đồng" ở trên, "Tổng giá trị" và "Phần nhà thầu thực hiện" ở dưới; "Thời gian thực hiện" ở trên, "Khởi công" và "Hoàn thành" ở dưới): phần mềm ghép ô trên với ô dưới. Cột "Khởi công" không bị lấy làm ngày hoàn thành.
- **Dòng "Đơn vị tính: triệu đồng"** ghi phía trên bảng: lấy làm đơn vị của cột tiền khi tiêu đề cột không ghi. Vẫn có ô chọn lại nếu sai.
- **Dòng đánh số cột** "(1) (2) (3)…" và dòng tiêu đề lặp lại ở trang sau: bỏ qua.
- **Dòng mục chia nhóm** ("I. CÔNG TRÌNH THỦY LỢI", "II. CÔNG TRÌNH GIAO THÔNG"): bỏ qua, kể cả khi dòng đó có số cộng của cả nhóm. Số cộng không bị nạp thành một hợp đồng.
- **Ô thời gian ghi cả khoảng** ("03/2022 - 11/2023", "2021-2022", "Từ 05/2024 đến 12/2024"): lấy mốc cuối làm ngày hoàn thành. Ô ghi "Đang thi công" hoặc "2025 - nay" thì hợp đồng được ghi là đang thi công (xem mục F, điều 9).

**Ba chỗ dễ đọc sai, anh nhìn kỹ ở bảng xem trước:**

- **Đơn vị tiền.** Tiêu đề ghi "(tỷ đồng)", "(triệu đồng)" thì phần mềm nhân lên. Tiêu đề không ghi thì lấy theo dòng "Đơn vị tính: …" phía trên bảng. Không có cả hai mà số nào cũng nhỏ (18,65; 9,4…) thì phần mềm **đoán** là tỷ đồng và nói rõ là đang đoán, kèm ô chọn lại. Ô nào tự ghi "38,4 tỷ" thì theo ô đó.
- **Ngày.** 05/03/2023 là ngày 5 tháng 3. Chỉ nhớ năm thì ghi năm.
- **Liên danh.** Ghi vai trò liên danh thì cần thêm phần công ty mình làm (số tiền hoặc tỷ lệ %). Chưa ghi thì hợp đồng vẫn nạp, nhưng phần mềm **chưa đem ra so cỡ gói**, vì hồ sơ chỉ tính phần việc mình làm.

Dòng "Tổng cộng", dòng trống, dòng mục, dòng đánh số cột, dòng ví dụ của tệp mẫu tự được bỏ qua, có đếm.

### B2. Chưa có bảng kê: tải tệp mẫu

Bấm **Tải tệp mẫu**. Tệp `Mau-ke-khai-hop-dong-tuong-tu.xlsx` có ba trang tính: **Hợp đồng tương tự** (13 cột, hai dòng ví dụ, 200 dòng kẻ sẵn, các ô Loại, Cấp, Vai trò có danh sách chọn), **Năng lực chung** (mã số thuế, doanh thu bình quân, nguồn lực tài chính), và **Hướng dẫn**. Điền xong lưu lại rồi nạp như mục B1. Điền trang Năng lực chung thì khi nạp phần mềm hỏi có cập nhật luôn trang Năng lực công ty không.

### B3. Nạp lại, thay cả danh sách, xuất ra

- **Nạp lại tệp đã sửa**: hợp đồng trùng tên và số hợp đồng (không có số thì trùng tên và năm) được cập nhật, không thành hai dòng. Hợp đồng đang thi công, nay tệp đã ghi ngày hoàn thành, cũng được nhận lại theo tên. Câu báo ghi rõ thêm mấy, cập nhật mấy, mấy hợp đồng không đổi.
- **Thay cả danh sách**: danh sách trong phần mềm sẽ đúng bằng tệp. Phần mềm hỏi lại trước khi xoá. Tệp không có dòng nào đọc được thì phần mềm từ chối, không xoá gì.
- **Xuất danh sách ra Excel**: ra tệp cùng dạng với tệp mẫu, sửa trong Excel rồi nạp lại được. Đây cũng là cách **chép bảng kê từ máy tính sang iPad**: xuất ở máy này, nạp ở máy kia. Mỗi máy giữ dữ liệu riêng.

### B4. Dán từ Excel, không cần tệp

Mở dòng **Không tiện chọn tệp? Dán các dòng chép từ Excel**. Trong Excel bôi đen các dòng kể cả dòng tiêu đề, chép, dán vào ô, bấm **Đọc phần vừa dán**. Dán không có dòng tiêu đề thì phần mềm đoán cột và nói là đang đoán.

### B5. Tệp không đọc được

Tệp `.xls` kiểu cũ hoặc tệp có mật khẩu: mở bằng Excel, chọn **Lưu thành**, kiểu **Excel Workbook (.xlsx)**. Tệp trên 8 MB: chép riêng bảng kê sang một tệp mới. Tối đa 500 hợp đồng.

---

## C. Bảng "Sức của công ty theo bảng kê"

Có bảng kê là dưới khung nạp hiện bảng **Sức của công ty theo bảng kê**, mỗi loại việc một dòng: hồ chứa, đập, khoan phụt, kè, kênh mương, cống, trạm bơm, đường giao thông… Mỗi dòng ghi hợp đồng lớn nhất còn được tính, và hai con số:

- **Dự một mình gói tới**: gấp đôi hợp đồng lớn nhất (hợp đồng đạt 50% giá gói).
- **Sát ngưỡng tới**: gấp 2,5 lần (hợp đồng đạt 40% giá gói).

Chỉ tính hợp đồng hoàn thành trong **5 năm gần đây**. Hợp đồng cũ hơn vẫn nằm trong danh sách, nhưng dòng của nó ghi "Đều xong trước 01/01/…". Liên danh tính theo phần công ty mình làm. Có mã số thuế và đã đọc các gói đã trúng trên e-GP thì các gói đó cũng được tính.

**Con số chỉ lấy từ hợp đồng mà loại việc đó là việc chính**, tức là tên hợp đồng nói loại việc đó. Ví dụ hợp đồng "Sửa chữa, nâng cấp hồ chứa nước Suối Đá" ghi ở ô Hạng mục chính "đập đất, tràn xả lũ, khoan phụt chống thấm 850 m":

- Dòng **Hồ chứa** và dòng **Đập** có con số (đập là thân của hồ, phần mềm coi hai loại này là một).
- Dòng **Khoan phụt** ghi "Mới có ở dạng một phần việc trong: Sửa chữa, nâng cấp hồ chứa nước Suối Đá…" và **không có con số**, vì bảng kê không ghi phần khoan phụt bao nhiêu tiền.

Muốn dòng Khoan phụt có con số: khai thêm một dòng riêng cho phần việc đó, tên ghi rõ là khoan phụt, giá trị ghi đúng phần khoan phụt.

**Hợp đồng đang thi công cũng không làm ra con số.** Loại việc nào mới chỉ có hợp đồng chưa xong thì dòng đó ghi "Mới có hợp đồng chưa xong: …", hai cột số để trống. Hợp đồng xong rồi thì anh sửa lại: ghi ngày hoàn thành và bỏ dấu chọn Đang thi công (hoặc nạp lại bảng kê đã ghi ngày hoàn thành). Tên hợp đồng không nói loại việc nào ("Gói thầu số 05: Thi công xây dựng") thì ô Hạng mục chính được coi là lời tả hợp đồng, mọi loại việc ghi ở đó đều có con số.

---

## D. Tự tìm gói hợp năng lực mỗi ngày

Dưới bảng sức là khung **Tự tìm gói hợp năng lực mỗi ngày**. Phần mềm rút từ tên và hạng mục chính của các hợp đồng ra các cụm để tìm, ví dụ "đập, hồ chứa, khoan phụt, trạm bơm" và "kênh mương, kè, đường giao thông, thủy lợi". Mỗi bộ săn tìm bốn cụm, tối đa ba bộ, chạy lệch nhau 15 phút.

1. Xem lại ô **Tìm ở tỉnh / thành phố** (phần mềm điền sẵn các tỉnh anh đã làm, gõ lại được, nhiều tỉnh cách nhau dấu phẩy, để trống là cả nước) và ô **Giờ chạy bộ đầu**.
2. Ở ô **Báo những gói nào**, chọn một trong hai:
   - **Chỉ gói vừa sức** (gồm cả gói sát ngưỡng): gói lớn hơn sức hoặc khác loại công trình thì không nhắn, cuối tin ghi đã bỏ mấy gói và vì sao.
   - **Mọi gói, kèm mức hợp**: gói nào cũng nhắn, mỗi gói thêm một dòng mức hợp.
3. Để nguyên dấu chọn ở ô **Nhắn Telegram khi có gói mới**.
4. Bấm **Tạo bộ săn**. Bấm lần nữa là cập nhật các bộ đã tạo, không thành bộ mới.

Muốn xem ngay: mở **Bộ săn tự động**, bấm **Chạy ngay**. Sửa bộ săn ở trang đó cũng có ô **Xét năng lực công ty**.

**Telegram phải đã nối** (Cấu hình › Telegram, mục H của `HUONG-DAN-4.32.0.md`). Chưa nối thì bộ săn vẫn chạy, kết quả xem ở trang Bộ săn, nhưng không nhắn được.

**Máy nào chạy bộ săn.** Bộ săn chạy trên chính máy đã tạo nó. Trên máy tính: Chrome phải đang chạy. Trên iPad: trang Cùi Bắp phải đang mở trong Safari. Lỡ giờ vì máy tắt thì lần mở kế tiếp chạy bù. Anh nói máy tính không bật liên tục được, nên cách gọn nhất là tạo bộ săn trên iPad và mỗi sáng mở Cùi Bắp một lần.

---

## E. Tin Telegram trông thế nào

Lượt đầu là tin tổng quan. Từ lượt sau chỉ nhắn khi có gói mới hoặc đổi hạn nộp. Ví dụ dưới đây là nguyên văn một tin trong phòng thử, tên đều bịa. Bảng kê thử có một hợp đồng hồ chứa 12 tỷ (ô Hạng mục chính ghi đập đất, tràn xả lũ, khoan phụt), một hợp đồng kè liên danh, một hợp đồng kênh đã quá 5 năm và một trạm bơm:

```
✅ Đã bật tự tìm: Hợp năng lực: đập, hồ chứa, khoan phụt, trạm bơm
“đập, hồ chứa, khoan phụt, trạm bơm” ở Lâm Đồng, chạy lúc 06:10 mỗi ngày.
Hiện có 4 gói: 4 chưa mở. Từ lượt sau chỉ nhắn khi có gói mới hoặc đổi hạn nộp.

CHƯA MỞ THẦU (4)
1. 🟢 Thay thế cống lấy nước hồ Cây Dầu
Gói thầu số 02: Thi công xây dựng
Đang mời thầu, nộp trước 09:00 ngày 01/01/2027 (còn 4 ngày 17 giờ)
Giá gói 7,9 tỷ · Xã Đức Trọng, Lâm Đồng
⚖️ Chưa có hợp đồng đúng loại việc (cống). Khác loại việc nhưng cùng nhóm thủy lợi thì có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 151% giá gói: hồ sơ tính hay không tuỳ cách ghi loại kết cấu.
Công ty TNHH MTV Khai thác công trình thủy lợi An Bình
IB2600810009  PL2600110011

2. 🟡 Gói thầu số 02: Khoan phụt, xử lý thấm thân đập
Dự án: Khoan phụt chống thấm đập hồ Phước Lợi
Chưa mời thầu, kế hoạch duyệt 15/12/2026
Giá gói 12,2 tỷ · Xã Đạ Huoai, Lâm Đồng
⚖️ Mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 98% giá gói, nhưng việc chính của hợp đồng đó là hồ chứa, khoan phụt chỉ là một phần trong đó: hồ sơ chỉ tính riêng phần khoan phụt thì có thể không đủ. Đọc Chương III rồi hãy quyết.
Ban Quản lý dự án thủy lợi An Bình
PL2600110006

3. 🟡 Sửa chữa hồ chứa nước Lộc Thắng
Gói thầu số 01: Thi công xây dựng công trình
Chưa mời thầu (e-GP ghi kế hoạch còn gói chưa mời, chưa nói rõ gói nào), kế hoạch duyệt 02/12/2026
Gói lớn nhất trong kế hoạch 4,85 tỷ · Xã Bảo Lâm 1, Lâm Đồng
🎯 Vừa sức: mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 247% giá gói.
Ủy ban nhân dân xã Bảo Lâm 1
PL2600110004

4. 🟡 Gói thầu số 09: Xây lắp hệ thống kênh
Dự án: Nâng cấp cụm đầu mối và hệ thống kênh hồ chứa nước Sông Lúa
Chưa mời thầu, kế hoạch duyệt 23/09/2026
Giá gói 27,3 tỷ · Xã Di Linh, Lâm Đồng
⚖️ Hợp đồng đúng loại việc (kênh mương) của mình đều xong trước 2021. Khác loại việc nhưng cùng nhóm thủy lợi thì có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 43% giá gói: hồ sơ tính hay không tuỳ cách ghi loại kết cấu.
Ban Quản lý dự án thủy lợi An Bình
PL2600110002

Chỉ báo gói vừa sức hoặc sát ngưỡng, ước lượng theo hợp đồng đã khai: Chương III của từng gói mới là căn cứ. Không báo 2 gói chưa mở lớn hơn sức một mình; xem đủ ở trang Tìm theo từ gợi ý.
```

Câu nào cũng kèm **tên hợp đồng đem ra so**, để anh thấy máy so với cái gì. Khai thêm một hợp đồng lớn thì lượt sau các gói từng bị bỏ được báo như gói mới.

---

## F. Mức hợp tính thế nào

| Ký hiệu | Nghĩa | Khi nào |
|---|---|---|
| 🎯 Vừa sức | Dự một mình được | Hợp đồng lớn nhất mà **tên hợp đồng nói đúng loại việc của gói**, **đã xong**, còn trong 5 năm, đạt từ 50% giá gói |
| ⚖️ Sát ngưỡng | Đọc Chương III rồi hãy quyết | Đạt 40–50% giá gói; hoặc loại việc của gói chỉ là **một hạng mục** trong hợp đồng của mình (gói khoan phụt mà mình có khoan phụt trong hợp đồng hồ chứa); hoặc chỉ có hợp đồng **khác loại việc** cùng nhóm (gói kè mà mình chỉ có hồ chứa đủ cỡ); hoặc hợp đồng đủ cỡ nhưng **đang thi công, chưa xong** |
| 🤝 Lớn hơn sức một mình | Phải liên danh | Dưới 40%. Câu báo ghi "đi liên danh thì nhận được tới khoảng N% gói" |
| ↔️ Khác loại công trình | Không phải nghề đã khai | Gói dân dụng mà mình chỉ khai thủy lợi |
| ⏳ Hợp đồng đã cũ | Nhiều hồ sơ không còn tính | Mọi hợp đồng cùng nhóm đều xong quá 5 năm |
| ℹ️ | Chưa đủ dữ liệu để kết luận | Chưa rõ giá gói, tên gói không nói loại công trình, chỉ có hợp đồng liên danh chưa khai phần mình |

Chín điều em đã cố ý chọn, anh thấy chỗ nào không hợp thì bảo em sửa:

1. **So đúng loại việc trước.** Gói kè so với hợp đồng kè. Hợp đồng hồ chứa có to mấy cũng chỉ đưa gói kè lên "sát ngưỡng", vì hồ sơ tính hay không là tuỳ cách ghi loại kết cấu.
2. **"Vừa sức" chỉ khi tên hợp đồng nói đúng loại việc của gói.** Loại việc chỉ ghi ở ô Hạng mục chính (khoan phụt trong hợp đồng hồ chứa) thì dừng ở "sát ngưỡng", và câu báo nói rõ việc chính của hợp đồng đó là gì. Lý do: bảng kê không ghi phần khoan phụt bao nhiêu tiền. Hồ sơ ghi "công trình thủy lợi cấp III" thì tính cả hợp đồng, còn ghi "hợp đồng khoan phụt chống thấm" thì chỉ tính phần khoan phụt.
3. **Hồ chứa và đập coi là một loại việc**, vì đập là thân của hồ. Gói sửa đập so được với hợp đồng hồ chứa và ngược lại.
4. **Hồ, đập đứng sau một loại việc khác chỉ là nơi làm.** "Cống lấy nước hồ Cây Dầu" là gói cống, "Kè bảo vệ bờ hồ Xuân Hương" là gói kè, "Kênh chính hồ Tuyền Lâm" là gói kênh. Tên có "khoan phụt", "chống thấm" cũng vậy: "Khoan phụt chống thấm thân đập hồ X" là gói khoan phụt, không phải gói đập. Hợp đồng mang tên như thế được xếp cùng cách. Hồ, đập mở đầu tên, hoặc mở đầu một vế sau dấu phẩy hay chữ "và" ("Hồ chứa nước X: kênh chính và công trình trên kênh", "Nâng cấp kênh tưới và sửa chữa đập dâng Y") thì vẫn tính là việc hồ chứa, đập.
5. **Loại việc lấy theo tên gói trước, tên dự án sau.** "Xây lắp hệ thống kênh" của dự án hồ chứa là gói kênh. Gói công ty đã trúng trên e-GP cũng xếp loại theo cách này.
6. **So với giá gói thầu**, là số lớn hơn "giá trị phần xây lắp" mà hồ sơ dùng. Vì vậy ước lượng nghiêng về thận trọng.
7. **Mốc 5 năm** đếm lùi từ năm đóng thầu của gói. Mẫu hồ sơ để chủ đầu tư tự ghi mốc; 5 năm là mức rộng hay gặp.
8. **Không biết thì không bỏ.** Gói chưa rõ giá hay chưa rõ loại vẫn được báo, kể cả khi chọn "chỉ báo gói vừa sức". Gói đã đọc Chương III (bản 4.31.0) thì theo kết luận của hồ sơ, không theo ước lượng nữa.
9. **Hợp đồng chưa xong không cho ra "vừa sức".** Hợp đồng ghi là đang thi công, hoặc ngày hoàn thành còn ở sau ngày đóng thầu của gói, thì dù to mấy cũng chỉ đưa gói lên "sát ngưỡng", và câu báo ghi "hợp đồng đó chưa xong". Lý do: hồ sơ thường chỉ tính hợp đồng đã hoàn thành hoặc đã xong phần lớn, mà phần mềm không biết hợp đồng của anh đã làm được bao nhiêu phần trăm. Khi so với Chương III đã đọc, hợp đồng chưa xong cũng chỉ ra "phải xem thêm". Hợp đồng chỉ ghi năm, không ghi ngày, thì phần mềm coi là đã xong trong năm đó.

Căn cứ của hai mức 50% và 40%: Báo Đấu thầu, mục Trao đổi nghiệp vụ về tiêu chí hợp đồng tương tự, [ngày 27/5/2026](https://baodauthau.vn/trao-doi-nghiep-vu-ngay-2752026-tieu-chi-hop-dong-tuong-tu-post199574.html) và [ngày 25/8/2026](https://baodauthau.vn/trao-doi-nghiep-vu-ngay-2582026-tieu-chi-hop-dong-tuong-tu-post205875.html). Em nhắc lại: em chưa đọc bản gốc thông tư. Anh nắm luật đấu thầu hơn em, hai con số này sai với thực tế anh gặp thì cho em biết, em đổi một chỗ là đổi hết.

---

## G. Trang Tìm theo từ gợi ý

Có bảng kê thì mỗi gói **chưa mở thầu** ở trang này có thêm một dòng mang nhãn **Ước lượng**, cùng nội dung như trong tin Telegram. Gói đã mở thầu không có dòng này. Gói đã đọc Chương III thì khung "Chương III đòi gì" bên dưới đã có kết luận của hồ sơ, nên không hiện thêm ước lượng. Khai thêm hay sửa hợp đồng ở thẻ khác rồi quay lại, dòng này tự đổi theo.

---

## H. Khi so với Chương III đã đọc

Ba điều mới ở khung "Chương III đòi gì":

- **Cấp công trình.** Hợp đồng đã khai cấp mà cấp đó thấp hơn cấp hồ sơ đòi thì không đem ra tính, và câu báo nói rõ là vì cấp. Cấp bằng hoặc cao hơn thì tính, và không còn câu nhắc "đối chiếu cấp trong hợp đồng". Hợp đồng không khai cấp thì như trước.
- **Hai công trình cấp thấp hơn liền kề** đủ giá trị: phần mềm báo "có thể đủ, phải xem lại" và nhắc anh đọc đúng câu đó trong Chương III. Phần mềm không tự kết luận là đủ.
- **Liên danh tự khai**: đã ghi phần mình làm thì tính đúng phần đó.

---

## I. Giới hạn cần biết

- Bộ săn chỉ chạy khi máy đang mở (mục D). Không có máy chủ nào chạy thay.
- Mỗi máy giữ bảng kê riêng. Chép sang máy khác bằng Xuất rồi Nạp (mục B3).
- Tên gói ghi chung chung ("Thi công xây dựng") mà tên dự án cũng không nói loại công trình thì phần mềm không chấm được, và nói là chưa rõ.
- Phần mềm không biết từng hạng mục trong một hợp đồng đáng bao nhiêu tiền. Hợp đồng nhiều hạng mục chỉ được tính trọn giá trị cho việc chính ghi ở tên hợp đồng (mục C và mục F, điều 2).
- Phần mềm không biết hợp đồng đang thi công đã làm được bao nhiêu phần trăm. Hồ sơ nào cho tính hợp đồng đã xong từ 80% khối lượng thì anh tự cân nhắc: gói đó phần mềm ghi "sát ngưỡng", không bỏ.
- Bảng kê có tiêu đề ba dòng trở lên, hoặc tên cột viết tắt lạ, có thể không nhận đủ cột. Khung xem trước ghi rõ nhận được cột nào và cột nào không dùng: thiếu cột nào anh nhìn là thấy.
- Phần mềm nhận loại việc theo chữ trong tên và thứ tự các chữ. "Đường tràn xả lũ", "cống qua đường", "đường ống" không bị coi là đường giao thông; "kè bờ hồ", "cống lấy nước hồ" không bị coi là việc hồ chứa. Còn những cách gọi em chưa lường tới thì có thể nhận sai. Gặp thì anh chụp gửi em.
- Tệp `.xls` kiểu cũ, tệp có mật khẩu, tệp trên 8 MB không đọc.

---

## J. Việc giữ kín

Tệp Excel **chỉ được đọc ngay trên máy anh đang dùng**. Phần mềm không gửi tệp hay nội dung tệp đi đâu, và không xin thêm quyền nào. Thứ duy nhất rời máy là các tin Telegram anh đã bật, trong đó có tên và giá trị của hợp đồng đem ra so. Không muốn tên hợp đồng xuất hiện trong Telegram thì ở bộ săn chọn **Không xét năng lực công ty**.

---

## K. Bốn phép thử nhờ anh làm trên máy thật

1. **Nạp bảng kê thật của công ty** (tệp do Excel ghi). Dòng "Cột nhận ra" có đủ các cột anh cần không? Bảng xem trước có dòng nào đọc sai tiền, sai ngày, sai vai trò không? Có thì anh chụp khung xem trước gửi em.
2. **Xem bảng Sức của công ty**: hợp đồng lớn nhất của từng loại việc có đúng như anh biết không? Dòng nào ghi "mới có ở dạng một phần việc" hoặc "mới có hợp đồng chưa xong" mà anh thấy đáng ra phải có con số?
3. **Tạo bộ săn rồi bấm Chạy ngay**: Telegram có nhận tin không? Gói ghi "vừa sức" có đúng là gói anh thấy làm được không, và có gói nào bị bỏ oan không?
4. **Lấy một gói anh đã đọc Chương III**: mức hồ sơ đòi thật là bao nhiêu phần trăm giá gói? Lệch với 50% thì báo em để chỉnh ngưỡng.
