# Hướng dẫn bản 4.37.0 — Tìm nhanh một chủ đầu tư trên e-GP theo chữ đang gõ

Ngày 29/12/2026 anh hỏi: "Sao mình tìm trong kế hoạch lựa chọn nhà thầu khi vào tỉnh Đồng Nai và mình chọn chủ đầu tư là công ty khai thác thì không hiện lên gợi ý các chủ đầu tư vậy".

**Trả lời ngắn.** Danh sách gợi ý ở ô Chủ đầu tư chỉ lấy từ hai nguồn: các Ban quản lý dự án em soạn sẵn (Đồng Nai có 5 Ban của thành phố và 2 Ban Thủy lợi của Bộ), và những đơn vị mà chính máy đó đã gặp trên e-GP. Công ty khai thác công trình thủy lợi không nằm trong phần soạn sẵn. Máy nào chưa gặp công ty này thì gõ "công ty khai thác" không khớp gì. Phần mềm không hỏng, nhưng nó đã không nói cho anh biết điều đó, và lối ra duy nhất lúc ấy là bấm **Cập nhật từ e-GP** để đọc cả tỉnh, mất hơn mười phút chỉ để lấy một công ty.

Bản này sửa đúng chỗ đó, bằng ba việc:

1. **Khung gợi ý nói thẳng.** Không có gợi ý nào thì dòng đầu ghi: "Danh sách trên máy chưa có đơn vị nào khớp “công ty khai thác” ở Thành phố Đồng Nai."
2. **Thêm nút "Tìm trên e-GP".** Bấm nút, phần mềm hỏi e-GP đúng mấy chữ anh đang gõ, trong tỉnh đang chọn, rồi đưa các đơn vị tìm được vào gợi ý. Khỏi phải cập nhật cả tỉnh.
3. **Gõ tắt cũng hiểu.** "cty", "tnhh", "mtv", "ubnd", "ban qlda" được đọc ra đủ chữ khi so gợi ý.

**Điều em chưa có bằng chứng.** Trang muasamcong chặn trình duyệt tự động từ máy em, em không lách, nên nút mới **chưa chạy lần nào trên e-GP thật**. Em thử bằng một e-GP giả lập dựng theo những gì đã đo thật ở các bản trước. Câu hỏi mà nút này gửi đi chính là câu trang Kế hoạch vẫn gửi khi anh gõ một cái tên vào ô Chủ đầu tư rồi bấm Tra cứu, kiểu hỏi đó đã chạy thật. Ba điều em chưa biết nằm ở mục F.

---

## A. Cập nhật

**Máy tính.** Giải nén `GiaoSuCuiBap-4.37.0-may-tinh.zip`, chép thư mục `GiaoSuCuiBap` đè lên thư mục cũ, mở `chrome://extensions` rồi bấm mũi tên tròn ở ô Giáo Sư Cùi Bắp. Chân trang sẽ ghi "PHIÊN BẢN 4.37.0". Gói thầu, bộ săn, Telegram, hợp đồng đã khai, danh sách chủ đầu tư đã học và cấu hình giữ nguyên. Bản này **không xin thêm quyền nào**.

Trong ảnh anh gửi ngày 28/12, máy tính còn ở **bản 4.27.0**. Bản đó chưa có cả nút Cập nhật từ e-GP lẫn nút Tìm trên e-GP. Anh cài thẳng 4.37.0, không cần qua các bản ở giữa.

**iPad, iPhone.** Mở muasamcong, chạm dấu trang Cùi Bắp. Hộp **"Có bản mới 4.37.0"** hiện ra, anh bấm **Cập nhật ngay**.

---

## B. Dùng nút "Tìm trên e-GP"

1. Mở **Kế hoạch lựa chọn NT** (hoặc Tìm gói thầu, ô Chủ đầu tư ở trang nào cũng như nhau).
2. Ở ô **Tỉnh / thành phố** chọn đúng **một** tỉnh, ví dụ Thành phố Đồng Nai.
3. Bấm vào ô **Chủ đầu tư**, gõ vài chữ trong tên đơn vị: `công ty khai thác`.
4. Khung hiện ra ghi "Danh sách trên máy chưa có đơn vị nào khớp…", ngay dưới là dòng "Hỏi thẳng e-GP xem ở Thành phố Đồng Nai có đơn vị nào tên chứa “công ty khai thác”" với nút xanh **Tìm trên e-GP**. Anh bấm nút đó.
5. Dưới ô hiện dòng "Đang hỏi e-GP các chủ đầu tư ở Thành phố Đồng Nai có tên chứa “công ty khai thác”…". Tab đang xem không bị chuyển đi đâu.
6. Xong thì khung gợi ý **tự mở lại** với đơn vị vừa tìm được. Anh bấm chọn. Ô sẽ ghi mã e-GP của đơn vị, bên dưới có thẻ ghi tên.

Chọn theo gợi ý thì phần mềm tra bằng **mã**, nên ra đủ kế hoạch của đơn vị dù hồ sơ đăng dưới tên cũ hay tên mới.

**Đơn vị đã đổi tên.** Công ty của anh đã đổi sang tên ngắn hơn, có thể không còn chữ "khai thác". Anh vẫn gõ chữ của tên cũ được: e-GP còn giữ các kế hoạch đăng dưới tên cũ, phần mềm tìm ra mã từ đó, rồi hỏi thêm e-GP một câu theo mã để lấy tên trên hồ sơ mới nhất. Gợi ý hiện tên mới, kèm dòng "trước đây: tên cũ".

**Gõ mã cũng được.** Gõ mã đơn vị (ví dụ `vn3600253230`, mã trong ảnh anh gửi hôm 28/12) hoặc mã số thuế 10 số, rồi bấm Tìm trên e-GP: phần mềm hỏi theo mã, và dưới ô tự hiện thẻ ghi tên đơn vị.

---

## C. Nút nào dùng khi nào

| | **Tìm trên e-GP** | **Cập nhật từ e-GP** |
|---|---|---|
| Lấy gì | Các đơn vị có tên chứa mấy chữ anh gõ | Mọi chủ đầu tư của tỉnh có hồ sơ từ 07/2025 |
| Hỏi e-GP | Một câu, đọc tối đa sáu trang (300 kế hoạch mới nhất); thấy từ năm đơn vị trở xuống thì hỏi thêm mỗi đơn vị một trang | Từng tháng kể từ 07/2025 |
| Mất bao lâu | Trong phòng thử chừng hai giây; trên e-GP thật em ước mươi giây, chưa đo | Tỉnh nhiều hồ sơ có thể hơn mười phút |
| Hồ sơ trước 07/2025 | Có đọc, nên tìm được cả đơn vị cũ | Không đọc |
| Khi nào dùng | Cần một đơn vị, nhớ vài chữ trong tên | Muốn danh sách đủ để xem lướt, chọn dần |

Hai nút không chạy cùng lúc. Đang cập nhật cả tỉnh thì nút Tìm tạm ẩn; muốn tìm ngay thì bấm **Dừng** ở dòng tiến độ rồi tìm, sau đó bấm **Đọc tiếp** để cập nhật nốt, các tháng đã đọc vẫn giữ.

Tìm được một đơn vị không tính là đã cập nhật tỉnh: dòng mời Cập nhật từ e-GP vẫn còn đó.

---

## D. Gõ thế nào cho ra

- **e-GP so từng chữ trọn vẹn, không cần dấu.** `khai thac` ra, `khai th` không ra. Gõ dở chữ cuối thì gợi ý trên máy vẫn khớp (máy so phần đầu chữ), còn e-GP thì không.
- **Bớt chữ nếu không ra.** e-GP đòi tên đơn vị có **đủ mọi chữ** anh gõ. Không chắc tên thì gõ hai ba chữ chắc nhất: `khai thác thủy lợi` tốt hơn cả một cái tên dài nhớ mang máng.
- **Gõ tắt.** `cty` được gửi tới e-GP thành "công ty". Các chữ `tnhh`, `mtv`, `cp`, `ubnd`, `qlda`… thì phần mềm **không gửi đi**, vì e-GP ghi khi tắt khi đủ ("Công ty TNHH MTV…", "CÔNG TY TNHH MỘT THÀNH VIÊN…"), gửi kiểu nào cũng sót kiểu kia. Các chữ còn lại đủ để khoanh. Dòng mời tìm ghi rõ chữ nào sẽ đem hỏi.
- **Nhiều đơn vị quá.** Gõ `ubnd xã` thì e-GP trả hàng trăm kế hoạch; phần mềm đọc 300 kế hoạch mới nhất và báo "Mới đọc 300 kế hoạch mới nhất trong … kế hoạch khớp". Chưa thấy đơn vị cần tìm thì gõ thêm tên xã.
- **e-GP không có.** Khung ghi nguyên câu e-GP trả lời, kèm nút **Tìm lại**. Câu đó được nhắc trong mười phút; sau đó khung lại mời tìm như thường.

**Không chọn gợi ý vẫn tra được.** Anh cứ để nguyên chữ đang gõ rồi bấm Tra cứu trên e-GP: phần mềm lọc các kế hoạch mà tên chủ đầu tư có đủ các chữ đó. Cách này sót hồ sơ đăng dưới tên mới của đơn vị đã đổi tên, nên với đơn vị hay tra thì nên tìm một lần rồi chọn theo gợi ý.

---

## E. Mỗi máy giữ danh sách riêng

Tìm trên máy tính thì iPad chưa có, và ngược lại. Đơn vị đã tìm một lần thì máy đó nhớ luôn, lần sau gõ là ra, không phải hỏi e-GP nữa.

---

## F. Giới hạn cần biết

- **Chưa chạy trên e-GP thật** (xem đầu tệp). Ba điều em chưa biết:
  - e-GP thật có trả hồ sơ mới trước không. Lượt tìm chỉ đọc sáu trang đầu, câu hỏi thêm theo mã chỉ đọc một trang. Nếu e-GP xếp khác đi thì đơn vị vẫn tìm ra, nhưng tên hiện có thể là tên cũ cho tới khi anh tra kế hoạch của đơn vị đó một lần.
  - e-GP so chữ trên tên chủ đầu tư, tên bên mời thầu hay cả hai. Phần mềm gửi câu hỏi cho cả hai trường như trang Kế hoạch vẫn làm.
  - Lượt tìm thật mất bao lâu. Màn hình ghi "thường xong trong mươi giây" là ước lượng.
- **Phải chọn đúng một tỉnh.** Ô tỉnh trống hoặc ghi hai tỉnh thì không có nút Tìm.
- **Tên theo đúng e-GP ghi.** Đơn vị đổi tên pháp lý mà chưa đổi tên tài khoản e-GP thì gợi ý vẫn là tên cũ, vì hồ sơ mới của họ trên e-GP vẫn mang tên cũ.
- **Đang bật "Khoá chỉnh sửa và tự động hoá"** thì nút Tìm bị từ chối, như mọi lệnh mở e-GP khác.

---

## G. Việc giữ kín

Chữ anh gõ chỉ gửi tới e-GP, như khi anh tự gõ vào ô tìm kiếm của muasamcong. Tên và mã đơn vị tìm được ghi vào danh bạ trên máy anh. Không có gì gửi tới máy chủ nào khác. Không bấm thì phần mềm không tự hỏi.

---

## H. Ba phép thử nhờ anh làm trên máy thật

Em cần biết nút mới chạy thế nào trên e-GP thật. Anh làm giúp ba phép dưới đây, chỗ nào khác với mô tả thì chụp màn hình gửi em.

1. **Đồng Nai, `công ty khai thác`, bấm Tìm trên e-GP.** Cần thấy: dòng tiến độ dưới ô, rồi khung mở lại có công ty, tên là tên mới, kèm dòng "trước đây". Anh nhìn giúp đồng hồ xem mất bao nhiêu giây.
2. **Chọn công ty vừa ra rồi bấm Tra cứu trên e-GP**, khoảng ngày từ 01/07/2025 tới nay. Cần thấy cả kế hoạch đăng dưới tên cũ lẫn tên mới.
3. **Gõ `cty khai thác`** (không bấm gì). Cần thấy công ty hiện ngay trong gợi ý, vì máy đã nhớ từ phép thử 1.

Nếu phép thử 1 báo "e-GP không có kế hoạch nào…" thì anh thử bớt còn `khai thác` rồi bấm **Tìm lại**, và gửi em ảnh cả hai lần.
