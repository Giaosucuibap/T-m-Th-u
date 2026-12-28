# Hướng dẫn bản 4.35.0 — Hồ sơ năng lực đầy đủ: nhân sự chủ chốt và thiết bị thi công

Ngày 28/12/2026 anh nhắn: phần mềm đã chạy ổn, anh muốn thêm tính năng để hoàn thiện, và nhờ em xem DauThau.info có gì thì đem áp dụng.

Em đã đối chiếu từng nhóm tính năng của DauThau.info với phần mềm (bảng ở mục H). Gần hết các nhóm phần mềm đã có tương đương. Chỗ còn hở rõ nhất là **nhân sự chủ chốt và thiết bị thi công**: Chương III của hồ sơ mời thầu đòi hai bảng này, mà tới bản 4.34.0 phần mềm mới chỉ liệt kê ra, chưa so với công ty mình. Bản 4.35.0 làm phần đó:

1. **Khai một lần** danh sách nhân sự chủ chốt và danh sách thiết bị thi công, bằng Excel hoặc gõ tay. Danh sách nhân sự, danh sách xe máy công ty đang có sẵn thì nạp thẳng.
2. **Mỗi gói đã đọc Chương III được so từng vị trí, từng loại máy** với danh sách của công ty: đủ, phải xem hay thiếu, kèm lý do và tên người, tên máy được xếp.
3. **Nhắc khi giấy tờ sắp hết hạn**: chứng chỉ hành nghề, chứng nhận an toàn lao động, kiểm định thiết bị. Nhắc ở trang Năng lực công ty, trang Hôm nay và bản tin Telegram buổi sáng.
4. **Bảng "Các gói đã đọc Chương III đòi gì"**: chức danh nào, loại máy nào các gói hay đòi, công ty đang có bao nhiêu. Để biết nên bổ sung ai, sắm hay thuê máy gì.

**Phần nào đã thử, phần nào chưa.** Em thử trên Chromium thật và trên nhân Safari, với e-GP giả và Telegram giả. Bốn điều em chưa có bằng chứng, nói trước để anh khỏi tin quá:

- **Chưa có Chương III thật nào của e-GP có hai bảng nhân sự, thiết bị để em đối chiếu.** Trên e-GP hai bảng này là biểu mẫu nhập trên Hệ thống (Báo Đấu thầu gọi là "Bảng số 02 (webform Hệ thống)" của Mục 2.2 Chương III), không phải lúc nào cũng nằm trong tệp Chương III. Em dựng tên cột theo mẫu E-HSMT xây lắp: "Vị trí công việc | Số lượng | Tổng số năm kinh nghiệm | Kinh nghiệm trong các công việc tương tự | Chứng chỉ/trình độ chuyên môn" và "Loại thiết bị và đặc điểm thiết bị | Số lượng tối thiểu cần có". Gói thật ghi tên cột khác thì máy có thể không nhận ra bảng. Vì vậy có thêm đường **dán riêng hai bảng** (mục E), và phép thử số 2 ở mục J là để kiểm đúng chỗ này.
- **Chưa thử với tệp do Microsoft Excel thật ghi.** Em thử với tệp do hai thư viện ghi Excel khác ghi và tệp do chính phần mềm ghi.
- **Chưa chạy trên iPad thật, e-GP thật, Telegram thật** cho phần mới này.
- **Trang DauThau.info chặn máy đọc tự động** (trả mã 403), em không vượt chặn. Bảng ở mục H dựa trên các bài giới thiệu tính năng của họ mà công cụ tìm kiếm còn giữ, nên có thể thiếu tính năng họ mới ra.

---

## A. Cập nhật

**Máy tính.** Giải nén `GiaoSuCuiBap-4.35.0-may-tinh.zip`, chép thư mục `GiaoSuCuiBap` đè lên thư mục cũ, mở `chrome://extensions` rồi bấm mũi tên tròn ở ô Giáo Sư Cùi Bắp. Gói thầu, bộ săn, Telegram, hợp đồng đã khai và cấu hình giữ nguyên. Bản này **không xin thêm quyền nào**.

**iPad, iPhone.** Mở muasamcong, chạm dấu trang Cùi Bắp. Hộp **"Có bản mới 4.35.0"** hiện ra, anh bấm **Cập nhật ngay**.

**Tệp Excel anh đang điền theo mẫu 4.34.0 vẫn nạp được**, không phải làm lại. Tệp mẫu mới chỉ có thêm hai trang.

---

## B. Khai nhân sự và thiết bị

Mở **Năng lực công ty** (ở menu Tất cả). Khung đầu trang là **Nhân sự và thiết bị: nạp từ Excel**, có ba nút: **Chọn tệp Excel để nạp**, **Tải tệp mẫu**, **Xuất ra Excel**.

### B1. Công ty đã có danh sách nhân sự, danh sách xe máy

Bấm **Chọn tệp Excel để nạp** rồi chọn tệp đó. Không phải làm lại theo mẫu. Phần mềm nhận cột theo **tên cột**, dòng tiêu đề nằm ở đâu trong 40 dòng đầu cũng được:

| Bảng | Cột bắt buộc | Cột nhận thêm |
|---|---|---|
| Nhân sự | Chức danh (hoặc Chức vụ, Vị trí công việc, Nhiệm vụ) | Họ và tên, Trình độ (Bằng cấp), Chuyên ngành, Chứng chỉ hành nghề, Hạng chứng chỉ, Ngày hết hạn chứng chỉ, Số năm kinh nghiệm (Thâm niên), Hạn chứng nhận an toàn lao động, Đang ở công trình, Ghi chú |
| Thiết bị | Tên thiết bị (hoặc Loại thiết bị, Tên máy, Loại xe) | Thông số (Công suất, Tải trọng, Dung tích), Số lượng, Sở hữu hay thuê, Biển số, Hạn kiểm định (Đăng kiểm), Đang ở công trình, Ghi chú |

Ngoài cột bắt buộc, bảng phải có thêm ít nhất một cột trong danh sách trên thì phần mềm mới nhận là bảng nhân sự hay bảng thiết bị. Cột lạ ("Số điện thoại", "Năm sản xuất") bị bỏ qua và được nói ra.

Trước khi ghi, phần mềm cho **xem trước từng dòng**. Mỗi dòng là một trong ba loại:

- **Đọc được.**
- **Cần xem lại, vẫn nạp**, kèm điều cần xem. Ví dụ: chứng chỉ đã hết hạn, có chứng chỉ mà chưa ghi ngày hết hạn, máy đào chưa ghi dung tích gầu, kiểm định đã hết hạn, chức danh hay loại máy phần mềm chưa gặp.
- **Bỏ qua**, kèm lý do. Ví dụ: chưa ghi chức danh, không đọc được số lượng "hai", ngày hết hạn ghi sai, trùng với một dòng phía trên.

Dòng "Tổng cộng", dòng đánh số cột "(1) (2) (3)", dòng ví dụ của tệp mẫu, dòng trống không bị tính là người hay là máy; phần mềm đếm và nói ra từng loại.

Xem xong, anh bấm **Thêm vào danh sách**. Dòng nào đã có (trùng họ tên và chức danh; hoặc trùng loại máy, thông số và biển số) thì được cập nhật, dòng khác trong danh sách giữ nguyên. Muốn danh sách chỉ còn đúng những dòng trong tệp thì bấm **Thay cả danh sách**; phần mềm hỏi lại một lần trước khi xoá.

Tệp có cả bảng kê hợp đồng tương tự thì khung xem trước có thêm ô **Nạp luôn … hợp đồng tương tự có trong tệp**. Ngược lại, nạp tệp ở trang Hợp đồng tương tự mà tệp có hai bảng nhân sự, thiết bị thì ở đó cũng có ô **Nạp luôn … vào trang Năng lực công ty**. Nạp ở trang nào thì cả tệp cũng vào đủ.

### B2. Chưa có danh sách: tải tệp mẫu

Bấm **Tải tệp mẫu**. Tệp `Mau-ke-khai-nang-luc.xlsx` có năm trang tính: Hợp đồng tương tự, **Nhân sự chủ chốt**, **Thiết bị thi công**, Năng lực chung, Hướng dẫn. Hai trang mới có sẵn hai dòng ví dụ (nạp lại thì tự bị bỏ qua), 200 dòng kẻ sẵn và ô chọn cho Trình độ, Hạng chứng chỉ, Sở hữu hay thuê.

Mấy điều nên biết khi điền:

- **Chức danh** ghi như khi kê trong hồ sơ dự thầu. Một người đứng được hai vị trí thì ghi cả hai, cách nhau bằng dấu chấm phẩy: "Chỉ huy trưởng; cán bộ kỹ thuật thi công". Trong một gói, người đó vẫn chỉ được xếp vào một vị trí.
- **Hạng chứng chỉ** để trống thì phần mềm lấy hạng ghi trong ô Chứng chỉ hành nghề ("… hạng II").
- **Thông số chính** của máy là con số hồ sơ mời thầu hay đòi: "gầu 0,8 m3", "10 tấn", "250 lít", "110 CV". Không ghi thì phần mềm chỉ so được theo tên máy và báo "phải xem".
- **Số lượng** để trống là 1. Hai máy giống hệt nhau thì ghi số lượng 2, hoặc ghi biển số từng máy để phần mềm không gộp làm một.
- **Họ và tên không bắt buộc.** Có ghi thì phần mềm nêu tên người được xếp vào từng vị trí.

### B3. Gõ tay

Dưới mỗi danh sách có khung **Thêm hoặc sửa một người bằng tay** và **Thêm hoặc sửa một thiết bị bằng tay**. Khi anh gõ chức danh hay tên máy, dòng nhỏ bên dưới cho biết **"Phần mềm hiểu là: …"** (ví dụ "an toàn lao động", "máy bơm nước") và **"Đọc được: 20 CV"**. Không hiện gì nghĩa là phần mềm chưa nhận ra; vẫn lưu được, và khi so thì phần mềm so theo chữ.

Nút **Xóa** ở mỗi dòng phải bấm hai lần (lần đầu nút đổi thành "Bấm lần nữa để xóa").

### B4. Xuất ra, chép sang máy khác

**Xuất ra Excel** ra tệp `Nang-luc-cong-ty-<ngày>.xlsx` cùng dạng với tệp mẫu, có đủ hợp đồng, nhân sự, thiết bị đang lưu. Sửa trong Excel rồi nạp lại được. Đây cũng là cách chép hồ sơ năng lực giữa máy tính và iPad, vì mỗi máy giữ dữ liệu riêng.

---

## C. Giấy tờ sắp hết hạn

Có ba chỗ nhắc, cùng một nguồn là ngày hết hạn anh đã khai:

- **Trang Năng lực công ty**, khung **Giấy tờ sắp hết hạn**: mọi giấy đã hết hạn hoặc còn dưới 60 ngày, gần nhất đứng trước.
- **Trang Hôm nay**, thẻ **Giấy tờ năng lực sắp hết hạn**: tối đa sáu dòng, bấm vào là sang trang Năng lực công ty.
- **Bản tin Telegram buổi sáng**, mục **Giấy tờ năng lực tới hạn**. Để không nhắc một tờ giấy suốt hai tháng: giấy còn từ 7 ngày trở xuống thì ngày nào cũng nhắc; riêng sáng thứ Hai nhắc thêm giấy còn tới 30 ngày và giấy đã hết hạn. Tối đa tám dòng. Dấu 🔴 là đã hết hạn, 🟠 là còn trong 7 ngày, 🟡 là còn trong 30 ngày.

Khi so với một gói, **chứng chỉ đã hết hạn thì người đó không được tính** cho vị trí đòi chứng chỉ, và **máy hết hạn kiểm định thì không được tính**. Khung của gói nói rõ ai, máy nào bị loại vì lý do đó.

---

## D. Khung "Chương III đòi gì" có thêm hai hàng

Gói nào Chương III có bảng nhân sự, thiết bị thì khung của gói có thêm hai hàng **Nhân sự chủ chốt** và **Thiết bị thi công**, cạnh các hàng Hợp đồng tương tự, Nguồn lực tài chính, Doanh thu bình quân. Mỗi hàng ghi hồ sơ đòi mấy vị trí, mấy người (mấy loại máy, mấy chiếc) và một câu kết quả, ví dụ:

- "Xếp đủ người cho 4 vị trí, các điều kiện đọc được đều đạt."
- "Xếp đủ người cho 4 vị trí theo chức danh đã khai. Còn điều kiện phải đối chiếu, xem từng vị trí bên dưới."
- "Thiếu 1 trong 4 vị trí: Cán bộ kỹ thuật thi công."
- "Đủ 5 loại máy hồ sơ đòi. Trong đó có máy thuê: nhớ kèm hợp đồng thuê."
- "Thiếu 2 trong 5 loại máy: Ô tô tự đổ tải trọng ≥ 7 tấn; Máy khoan phụt vữa."

Bấm **Câu trích trong hồ sơ, nhân sự, thiết bị** để mở từng dòng. Mỗi vị trí, mỗi loại máy có nhãn **Đủ**, **Phải xem** hoặc **Thiếu**, kèm tên người hay máy được xếp và lý do. Ví dụ:

- "Đủ: Võ Thành Long (Trắc đạc)"
- "Thiếu: Trần Quốc Dũng (Cán bộ kỹ thuật thi công). Mới xếp được 1 trong 2 người. Không tính: Phạm Thị Hoa (Cán bộ kỹ thuật thi công) (4 năm kinh nghiệm, hồ sơ đòi 5 năm)."
- "Thiếu: Máy đúng loại không tính được. Không tính: 3 Ô tô tự đổ Howo 10 tấn (thuê) (kiểm định hết hạn 28/11/2026)."

(Các tên trên là tên bịa trong bộ thử.)

**Phần mềm so theo các quy tắc sau:**

- **Mỗi người chỉ đứng một vị trí trong một gói, mỗi chiếc máy chỉ tính cho một dòng yêu cầu.** Phần mềm xếp sao cho lấp được nhiều vị trí nhất: người đứng được hai vị trí sẽ nhường vị trí mà người khác cũng đứng được.
- **So được:** chức danh; trình độ (trung cấp, cao đẳng, đại học, sau đại học; hồ sơ ghi "đại học hoặc cao đẳng" thì cao đẳng là đủ); hạng chứng chỉ (hạng I cao hơn hạng II, III); hạn chứng chỉ; tổng số năm kinh nghiệm; loại máy; số lượng; công suất, tải trọng, dung tích (m³, tấn, lít, kW, kVA, CV, m³/h), kể cả khoảng "8-10 tấn" và mức trần "không quá 10 tấn"; hạn kiểm định.
- **Không so được và không giả vờ so:** chuyên ngành, lĩnh vực của chứng chỉ, số năm làm công việc tương tự, "đã làm chỉ huy trưởng một công trình cấp III tương tự", hợp đồng lao động, bảo hiểm, chứng nhận huấn luyện. Vị trí nào hồ sơ có ghi điều kiện như vậy thì **không bao giờ được báo "Đủ"**, chỉ là "Phải xem", kèm lời nhắc đối chiếu.
- **Số năm ghi theo cách máy không chắc cũng là "Phải xem":** ô có chữ "hoặc" ("đại học từ 3 năm hoặc cao đẳng từ 5 năm", "tối thiểu 5 năm hoặc 1 hợp đồng"); hoặc hồ sơ ghi nhiều mức. Khi ghi nhiều mức, phần mềm chỉ dùng mức thấp nhất để loại người (dưới mức thấp nhất thì cách nào cũng trượt).
- **Điều chưa khai thì là "Phải xem"**, không phải "Đủ": người chưa khai trình độ, số năm, hạn chứng chỉ; máy chưa ghi công suất.
- **Bảng trong hồ sơ đọc không trọn** (có dòng máy không đọc được số lượng, hoặc bảng dài quá 30 dòng) thì hàng đó tối đa là "Phải xem", kèm câu "Bảng … trong hồ sơ còn dòng máy không đọc được số lượng: xem đủ bảng trên e-GP."

**Câu kết luận ở đầu khung.** Thiếu người, thiếu máy **không làm đổi** kết luận về hợp đồng tương tự và tiền, vì người và máy còn lo thêm được trước ngày nộp. Cụ thể:

- Hợp đồng tương tự và tiền đều đủ, còn thiếu người hoặc máy: kết luận là **"Đủ hợp đồng tương tự, còn thiếu nhân sự"** (hoặc thiết bị, hoặc cả hai), kèm câu "Tuyển, thuê hoặc ký hợp đồng nguyên tắc trước ngày nộp; hồ sơ cho bổ sung, thay thế tới đâu thì đọc đúng mục đó trong Chương III." Gói nằm trong nhóm **Phải xem lại**. Ở bộ săn và tin Telegram, gói này đứng ở bậc "sát ngưỡng".
- Các kết luận khác (chưa đủ hợp đồng tương tự, khác nghề, còn vướng tài chính, chưa có số liệu để so) giữ nguyên, thêm một câu "Còn thiếu nhân sự chủ chốt, xem bảng dưới."
- Chưa khai người, chưa khai máy: hàng ghi "Chưa khai nhân sự ở trang Năng lực công ty", kết luận như bản trước và nói rõ là chưa so được hai mục đó.

Sửa danh sách ở trang Năng lực công ty xong, mở lại gói là thấy kết quả mới. Phần mềm không phải hỏi lại e-GP.

---

## E. Hai bảng không nằm trong trang Chương III: dán riêng

Trên e-GP, bảng nhân sự và bảng thiết bị có gói nằm ngay trong Chương III, có gói là biểu mẫu riêng trên trang. Gói đã đọc Chương III mà khung chưa có hai hàng mới thì:

1. Ở khung của gói, bấm **Dán hoặc nạp tệp** (nút ở dòng ghi nguồn đọc, cuối khung).
2. Trên e-GP, bôi đen cả bảng nhân sự và bảng thiết bị, **kể cả dòng tiêu đề**, chép rồi dán vào ô.
3. Bấm **Đọc phần vừa dán**. Phần mềm ghép hai bảng vào bản đã đọc; phần hợp đồng tương tự và tiền giữ nguyên.

Dán riêng bảng thiết bị thì chỉ bảng thiết bị được thay, bảng nhân sự đã có còn nguyên. Gói chưa đọc Chương III mà dán hai bảng thì phần mềm nói phải đọc Chương III trước.

Bảng dán phải còn dấu ngăn ô (chép từ một bảng trên trang web hoặc từ Excel thì có sẵn). Chép từ tệp PDF thường mất dấu ngăn ô, khi đó phần mềm không đoán ra bảng; anh nạp chính tệp PDF bằng nút nạp tệp.

---

## F. Bảng "Các gói đã đọc Chương III đòi gì"

Ở cuối trang Năng lực công ty, khi đã có ít nhất một gói đọc được bảng nhân sự hoặc thiết bị. Bảng gom theo chức danh và theo loại máy:

| Cột | Nghĩa |
|---|---|
| Số gói đòi | Bao nhiêu gói đã đọc có đòi chức danh hay loại máy này |
| Một gói đòi nhiều nhất | Gói đòi nhiều nhất thì đòi mấy người, mấy chiếc |
| Công ty đã khai | Số người đã khai chức danh đó, số chiếc máy loại đó |
| So với gói đòi nhiều nhất | "Đủ số", "Thiếu N người" (hoặc chiếc), hoặc "Chưa khai" |

Cột "Công ty đã khai" chỉ đếm theo chức danh và loại máy, chưa xét trình độ, chứng chỉ, công suất. Muốn biết chắc cho một gói thì xem khung của gói đó.

Bảng chỉ gom các gói anh đã bấm đọc Chương III trên máy này. Đọc càng nhiều gói cùng loại thì bảng càng có ý nghĩa.

---

## G. Giới hạn cần biết

- **Kết quả so là để soát nhanh, không thay việc đọc hồ sơ.** "Đủ" nghĩa là các điều kiện máy đọc được đều đạt theo số liệu anh khai. Bên mời thầu chấm theo tài liệu chứng minh kèm hồ sơ dự thầu.
- **Chức danh và loại máy nhận theo chữ.** Phần mềm biết khoảng mười nhóm chức danh và hơn hai mươi loại máy hay gặp ở công trình thủy lợi, giao thông, hạ tầng. Chữ lạ thì so theo chữ: quá nửa số chữ có nghĩa trùng nhau mới coi là cùng loại.
- **"Kỹ sư" là bằng cấp, không phải vị trí.** "Kỹ sư trắc đạc" là trắc đạc; chỉ "Kỹ sư thủy lợi" (không nói vị trí nào) mới được coi là kỹ thuật thi công. "Chỉ huy phó" không phải chỉ huy trưởng.
- **Phần mềm không biết người hay máy đang bận ở công trình nào theo thời gian.** Ô "Đang ở công trình" chỉ được ghi kèm cho anh biết, không dùng để loại.
- **Một dòng thiết bị ghi hai con số cùng đơn vị** ("lu 16 tấn, lực rung 25 tấn") thì máy không biết số nào là công suất: lấy số nhỏ để so và báo "phải xem".
- **Tối đa 200 người và 400 dòng thiết bị** trên mỗi máy.
- **Mỗi máy giữ danh sách riêng.** Khai trên máy tính thì iPad chưa có; dùng Xuất ra Excel rồi nạp ở máy kia (mục B4), hoặc dùng bản sao lưu.

---

## H. So với DauThau.info

Em xếp theo nhóm tính năng họ giới thiệu. Cột giữa là phần mềm của anh.

| DauThau.info | Phần mềm của anh | Ghi chú |
|---|---|---|
| Săn thông báo mời thầu theo bộ lọc, gửi email hằng ngày (VIP1) | Đã có: Bộ săn, gửi Telegram | Nguồn [1], [2] |
| Săn kế hoạch lựa chọn nhà thầu, dự án (VIP2, VIP5) | Đã có: trang Kế hoạch, Tìm theo từ gợi ý, đón gói từ kế hoạch | [2], [3] |
| Theo dõi gói thầu, nhắc khi gia hạn, đính chính, làm rõ, có kết quả | Đã có phần theo dõi và báo khi mời thầu, mở thầu, có kết quả. **Chưa có** báo riêng cho "làm rõ, kiến nghị" | [4]. Lý do ở dưới |
| Hồ sơ nhà thầu, điểm năng lực, đọc vị đối thủ (VIP3) | Đã có: Năng lực nhà thầu theo hạng mục, hồ sơ 360°, đối thủ | [5], [6], [7] |
| Theo dõi hoạt động của nhà thầu, của bên mời thầu | Đã có: theo dõi công trình, đối thủ, hồ sơ chủ đầu tư | [8], [9] |
| Cảnh báo gói thầu bất thường, bất thường về giá | Đã có: tín hiệu bất thường, mặt bằng giảm giá | [10], [11] |
| Tìm bằng câu tự nhiên (AI Smart Filter) | Đã có: tìm bằng câu tự nhiên, từ gợi ý | [12], [13] |
| Tra cứu thiết bị thi công nhà thầu đã kê (gói X4) | **Vừa làm theo hướng khác**: khai thiết bị, nhân sự của công ty mình và so với từng gói | [14], [15]. Dữ liệu thiết bị của nhà thầu khác thì phần mềm không có |
| Tải hồ sơ mời thầu, biên bản mở thầu, báo cáo đánh giá | Đã có (máy tính tải bằng Chrome, gửi tệp vào Telegram) | |
| Bảng kê năng lực, hợp đồng tương tự của chính mình | Đã có từ 4.34.0, nay thêm nhân sự, thiết bị | |

**Bốn việc em chưa làm được, và vì sao:**

1. **Báo khi gói có yêu cầu làm rõ, kiến nghị.** Các trang e-GP mà phần mềm đang đọc được (theo các bản chụp em có) không có phần này ở dạng đọc được chắc. Làm khi chưa thấy trang thật là đoán mò.
2. **Lịch sử vi phạm, bị cấm thầu của nhà thầu.** Phần mềm chưa có đường lấy dữ liệu này từ e-GP.
3. **Nhãn "gói dành cho doanh nghiệp nhỏ, siêu nhỏ".** Em chưa kiểm lại điều luật hiện hành nên chưa dám gắn nhãn.
4. **Báo cáo PDF đóng sẵn.** Phần mềm xuất Excel và gửi Telegram; PDF chưa làm.

Hai việc làm được nhưng em để lại, chờ anh nói có cần không: thời gian chấm thầu trung bình của từng chủ đầu tư, và biểu đồ theo năm cho nhà thầu.

**Khác biệt gốc.** DauThau.info là dịch vụ có máy chủ gom dữ liệu cả nước suốt nhiều năm; phần mềm của anh chạy trên máy anh, hỏi thẳng e-GP mỗi lần cần. Vì vậy thứ gì cần kho dữ liệu lịch sử lớn thì họ mạnh hơn. Bù lại, phần mềm so được với năng lực riêng của công ty mình (hợp đồng, tiền, người, máy) mà dữ liệu đó không rời khỏi máy.

Nguồn (đều là bài của DauThau.info):
[1] [10 tính năng hữu ích DauThau.info đã ra mắt năm 2024](https://dauthau.asia/news/tin-tuc/10-tinh-nang-huu-ich-dauthau-info-da-ra-mat-nam-2024-1498.html) ·
[2] [So sánh VIP1 và VIP2](https://dauthau.asia/news/tin-tuc/so-sanh-vip1-va-vip2-tren-dauthau-info-doanh-nghiep-nen-chon-goi-nao-1981.html) ·
[3] [So sánh VIP1 và VIP5](https://dauthau.asia/news/tin-tuc/so-sanh-vip1-va-vip5-tren-dauthau-info-1975.html) ·
[4] [Tự động gửi email cảnh báo](https://dauthau.asia/news/tin-tuc/dauthau-info-tu-dong-gui-email-canh-bao-1621.html) ·
[5] [Giới thiệu gói VIP3](https://dauthau.asia/news/tin-tuc/gioi-thieu-goi-vip3-1434.html) ·
[6] [Điểm năng lực nhà thầu là gì](https://dauthau.asia/news/tin-tuc/diem-nang-luc-nha-thau-tren-phan-mem-dauthau-info-la-gi-1345.html) ·
[7] [Cách đọc vị năng lực đối thủ qua hồ sơ nhà thầu](https://dauthau.asia/news/tin-tuc/cach-doc-vi-nang-luc-doi-thu-qua-ho-so-nha-thau-1996.html) ·
[8] [Theo dõi hoạt động của nhà thầu](https://dauthau.asia/news/tin-tuc/dauthau-info-bo-sung-tinh-nang-theo-doi-hoat-dong-cua-nha-thau-1830.html) ·
[9] [Theo dõi hoạt động của bên mời thầu, chủ đầu tư](https://dauthau.asia/news/tin-tuc/dauthau-info-bo-sung-tinh-nang-theo-doi-hoat-dong-cua-ben-moi-thau-chu-dau-tu-1852.html) ·
[10] [Cảnh báo gói thầu bất thường](https://dauthau.asia/news/tin-tuc/dauthau-info-ra-mat-tinh-nang-canh-bao-goi-thau-bat-thuong-1379.html) ·
[11] [Cảnh báo bất thường về giá](https://dauthau.asia/news/tin-tuc/tinh-nang-canh-bao-bat-thuong-ve-gia-trong-dau-thau-tren-dauthau-info-1939.html) ·
[12] [Ra mắt AI Smart Filter](https://dauthau.asia/news/tin-tuc/ra-mat-ai-smart-filter-ban-thu-nghiem-1681.html) ·
[13] [Hướng dẫn dùng AI Smart Filter](https://dauthau.asia/news/tin-tuc/huong-dan-su-dung-ai-smart-filter-1682.html) ·
[14] [Tra cứu thiết bị thi công trong gói X4](https://dauthau.asia/news/tin-tuc/tinh-nang-moi-tra-cuu-thiet-bi-thi-cong-nay-da-co-trong-goi-x4-1849.html) ·
[15] [Ra mắt gói X4](https://dauthau.asia/news/tin-tuc/ra-mat-goi-phan-mem-x4-1538.html) ·
[Trang giới thiệu tính năng](https://dauthau.asia/about/gioi-thieu-tinh-nang.html).
Về bảng nhân sự trên e-GP: [Báo Đấu thầu, 22/04/2025, "Yêu cầu về kinh nghiệm đối với chỉ huy trưởng công trình"](https://baodauthau.vn/yeu-cau-ve-kinh-nghiem-doi-voi-chi-huy-truong-cong-trinh-post177722.html).

---

## I. Việc giữ kín

- Danh sách nhân sự, thiết bị **chỉ lưu trên máy anh**, cùng chỗ với hợp đồng đã khai. Phần mềm không gửi danh sách đi đâu.
- Tệp Excel được đọc ngay trong trang, không tải lên máy chủ nào.
- **Bản tin Telegram buổi sáng có ghi tên người và tên máy có giấy tới hạn** (ví dụ "Chứng nhận an toàn lao động của … hết hạn ngày …"). Tin đi qua máy chủ của Telegram tới đúng cuộc trò chuyện anh đã nối. Không muốn tên nhân sự đi qua Telegram thì đừng khai ngày hết hạn, hoặc tắt bản tin sáng.
- Bản sao lưu (trang Sao lưu) có chứa hai danh sách. Giữ tệp sao lưu như giữ hồ sơ nhân sự.
- Đang ở chế độ **chỉ xem** thì không ghi được hai danh sách.

---

## J. Bốn phép thử nhờ anh làm trên máy thật

Mỗi phép vài phút. Phép số 2 quan trọng nhất, vì đó là chỗ em chưa có hồ sơ thật để đối chiếu.

1. **Nạp danh sách thật của công ty.** Ở trang Năng lực công ty, chọn tệp danh sách nhân sự hoặc danh sách xe máy công ty đang dùng (đừng sửa gì trước). Xem khung xem trước: số người, số máy đọc được có đúng không, cột nào bị bỏ, dòng nào bị báo lỗi và lý do có đúng không. Sai chỗ nào anh chụp khung đó gửi em.
2. **Đọc Chương III một gói thật đang mời thầu** (gói xây lắp có đòi nhân sự, thiết bị). Xem khung có hai hàng Nhân sự chủ chốt, Thiết bị thi công không. Nếu **không có**, anh chụp giúp em phần bảng nhân sự, thiết bị của gói đó trên e-GP (để em biết tên cột thật), rồi thử dán hai bảng theo mục E.
3. **So kết quả với cách anh tự chấm.** Với gói ở phép 2, mở "Câu trích trong hồ sơ, nhân sự, thiết bị": vị trí nào phần mềm báo Đủ, Thiếu có khớp với nhận định của anh không. Chỗ nào phần mềm báo Đủ mà anh thấy chưa đủ là chỗ em cần biết nhất.
4. **Giấy tờ sắp hết hạn.** Khai thử một người có chứng chỉ hết hạn trong 5 ngày tới. Xem trang Hôm nay có thẻ nhắc không, và sáng hôm sau bản tin Telegram có mục "Giấy tờ năng lực tới hạn" không.
