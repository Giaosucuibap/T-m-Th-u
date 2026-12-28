# Hướng dẫn bản 4.36.0 và bản vá 4.36.1 — Tên chủ đầu tư theo hồ sơ mới nhất, và cập nhật chủ đầu tư của một tỉnh từ e-GP

> **Bản vá 4.36.1 (29/12/2026)** sửa thêm một chỗ ở bộ săn theo năng lực, viết ở **mục I** cuối tệp. Mọi phần còn lại của tệp này đúng cho cả hai bản; chỗ nào ghi "bản 4.36.0" thì hiểu là từ bản đó trở đi.

Ngày 28/12/2026 anh gửi ảnh trang Kế hoạch lựa chọn nhà thầu: ô Chủ đầu tư đang ghi mã `vn3600253230` mà thẻ bên dưới vẫn hiện tên dài cũ của công ty, trong khi công ty đã đổi sang tên ngắn hơn. Anh nhờ dò lại tên các công ty, các chủ đầu tư sau sáp nhập, và nói cách chính xác nhất là lấy từ muasamcong kể từ sau sáp nhập, từ xã phường tới các cơ quan ban ngành.

Bản này làm hai việc về chủ đầu tư:

1. **Sửa lỗi làm tên cũ còn hiện.** Một mã e-GP có nhiều tên (đổi tên doanh nghiệp, sắp xếp lại sau 01/07/2025) thì từ nay đứng tên là **tên trên hồ sơ mới nhất** của mã đó trên e-GP. Tên cũ ghi ở dòng "trước đây: …"; gõ tên cũ vẫn ra đơn vị đó.
2. **Thêm nút "Cập nhật từ e-GP" ở ô Chủ đầu tư.** Bấm một lần, phần mềm đọc danh sách kế hoạch lựa chọn nhà thầu của tỉnh đang chọn, từng tháng kể từ 07/2025, để lấy đủ UBND xã phường, sở ngành, Ban quản lý, trung tâm, công ty còn làm chủ đầu tư, kèm mã e-GP và tên đúng như e-GP đang ghi.

Cùng ngày anh gửi bảng kê hợp đồng tương tự của công ty. Bảng kê đó làm lộ ra một lỗi ở chỗ khác, nên bản này sửa thêm một việc thứ ba, viết ở **mục H** cuối tệp: **bảng "Sức của công ty" tính đúng hơn** (địa danh trong tên hợp đồng và ô Hạng mục chính không còn bị tính thành việc công ty đã làm).

**Vì sao phải bấm trên máy anh.** Trang muasamcong chặn trình duyệt tự động từ máy em, em không lách. Vì vậy em không tự vào đó lấy danh sách rồi đóng sẵn vào phần mềm được. Việc đọc do phần mềm làm trên máy anh, bằng chính trang e-GP anh vẫn mở. Cũng vì thế **em chưa thấy tên mới của công ty trong ảnh**, và ba điều dưới đây em chưa có bằng chứng trên e-GP thật:

- **e-GP có ghi tên mới vào hồ sơ mới của đơn vị đã đổi tên hay không.** Em dựa vào một ghi chú đã đo thật từ trước trong mã: mã `vn3400599721` xuất hiện với cả hai tên "Trung Tâm Y tế Huyện Đức Linh" và "Trung tâm Y tế khu vực Đức Linh". Nếu một đơn vị đổi tên pháp lý mà trên e-GP hồ sơ mới vẫn mang tên cũ (chưa đổi tên tài khoản e-GP), phần mềm sẽ hiện đúng như e-GP ghi, tức là tên cũ.
- **Một tỉnh thật mỗi tháng có bao nhiêu kế hoạch, lượt cập nhật mất bao lâu.** Trong phòng thử, tỉnh giả có 86 kế hoạch thì mất chừng 20 giây. Tỉnh thật nhiều hơn rất nhiều; em ước chừng vài phút tới hơn mười phút, nhưng đây là ước lượng, chưa đo.
- **Bản ghi kế hoạch thật có ngày đăng hay chỉ có ngày phê duyệt.** Có ngày đăng thì dùng ngày đăng, không thì dùng ngày phê duyệt. Hai ngày thường cách nhau vài hôm, không ảnh hưởng tới việc chọn tên.

---

## A. Cập nhật

**Máy tính.** Trong ảnh anh gửi, máy tính đang ở **bản 4.27.0**. Giải nén `GiaoSuCuiBap-4.36.1-may-tinh.zip`, chép thư mục `GiaoSuCuiBap` đè lên thư mục cũ, mở `chrome://extensions` rồi bấm mũi tên tròn ở ô Giáo Sư Cùi Bắp. Chân trang sẽ ghi "PHIÊN BẢN 4.36.1". Gói thầu, bộ săn, Telegram, hợp đồng đã khai và cấu hình giữ nguyên. Bản này **không xin thêm quyền nào**.

**iPad, iPhone.** Mở muasamcong, chạm dấu trang Cùi Bắp. Hộp **"Có bản mới 4.36.1"** hiện ra, anh bấm **Cập nhật ngay**.

Bản 4.36.1 gồm cả phần của 4.36.0 và 4.35.0 (nhân sự chủ chốt, thiết bị thi công). Anh chưa cài hai bản đó trên máy tính thì cài thẳng 4.36.1.

---

## B. Vì sao trước đây tên cũ còn hiện

Phần mềm vốn tự ghi nhớ tên và mã chủ đầu tư từ các hồ sơ e-GP mà anh tra. Lỗi nằm ở chỗ chọn tên khi một mã có nhiều tên:

- Trong một lượt tra, e-GP trả hồ sơ mới trước, cũ sau. Phần mềm lại để **dòng nạp sau cùng** đứng tên, tức là tên trên hồ sơ **cũ nhất**. Tên mới bị đẩy xuống làm tên gọi khác.
- Ở trang Hồ sơ chủ đầu tư, phần mềm lấy **tên dài nhất** làm tên chính. Công ty đổi sang tên ngắn hơn thì tên dài cũ vẫn thắng.

Từ bản này: tên đứng tên là tên trên hồ sơ có ngày đăng mới nhất, dù hồ sơ được nạp theo thứ tự nào. Hồ sơ không đọc được ngày thì không được thay tên của hồ sơ có ngày.

**Dữ liệu đang có trên máy anh được sửa theo hai nấc:**

- **Ngay khi lên bản này**, lần đầu mở, phần mềm đọc lại một lần các hồ sơ còn lưu trong máy (kho gói thầu và các lượt tra gần nhất). Đơn vị nào máy còn hồ sơ thì tên được sửa theo hồ sơ mới nhất, anh chưa phải bấm gì. Trong phòng thử, máy vừa tra kế hoạch ở một tỉnh trên bản 4.35.0 thì nâng cấp xong là công ty đã đổi tên hiện ngay tên mới.
- **Đơn vị mà máy không còn hồ sơ nào** thì chưa sửa được ngay. Nó được sửa ở lần đầu phần mềm gặp lại hồ sơ của đơn vị đó: anh tra kế hoạch của đơn vị đó một lần, hoặc bấm Cập nhật từ e-GP cho tỉnh đó (mục C). Cho tới lúc đó dòng của nó ghi **"chưa rõ ngày hồ sơ"** và vẫn đứng ở chỗ bình thường trong danh sách: bản cũ chỉ giữ lại một hồ sơ cho mỗi đơn vị, thường là hồ sơ cũ nhất của lượt tra, nên em không dùng ngày của hồ sơ đó để kết luận đơn vị còn hoạt động hay không.

---

## C. Cập nhật chủ đầu tư của một tỉnh từ e-GP

Làm ở trang nào có ô **Chủ đầu tư** cũng được (Kế hoạch lựa chọn nhà thầu, Tìm gói thầu, Mở thầu, Nhà thầu trúng thầu…). Danh sách dùng chung cho mọi trang.

1. Chọn **một** tỉnh ở ô Tỉnh / thành phố, ví dụ "Thành phố Đồng Nai".
2. Bấm vào ô **Chủ đầu tư**. Khung gợi ý mở ra. Ngay đầu khung có một dòng nền vàng nhạt: lần đầu nó nói danh sách hiện chỉ có các Ban quản lý dự án soạn sẵn, và có nút **Cập nhật từ e-GP**. Trên điện thoại dòng này thu gọn còn hai dòng chữ cạnh nút; chạm vào chữ thì đọc được đủ câu.
3. Bấm **Cập nhật từ e-GP**. Dưới ô hiện dòng tiến độ: "Đang đọc kế hoạch phê duyệt tháng 12/2026 ở Thành phố Đồng Nai (bước 1/18)…", kèm nút **Dừng**. Phần mềm đọc tháng mới nhất trước, lùi dần về 07/2025. Trang e-GP mở ở một tab khác, tab anh đang xem không bị chuyển đi.
4. Xong thì dòng đó ghi kết quả, ví dụ: "Đã đọc 4.210 kế hoạch của 18/18 tháng cần đọc ở Thành phố Đồng Nai: thêm 1.130 đơn vị mới vào danh sách gợi ý, 37 đơn vị đổi sang tên mới hơn." (Con số trong ví dụ là em đặt ra để minh hoạ.)

**Trong lúc phần mềm đang đọc, anh cứ làm việc khác.** Anh bấm Tra cứu (ở bất kỳ trang nào) thì lượt cập nhật **tự nhường** ngay cho lượt tra của anh. Tháng nào đã đọc xong thì đã được ghi sổ. Tra xong, anh mở lại khung gợi ý, nút lúc này ghi **Đọc tiếp**; bấm thì phần mềm đọc nốt các tháng còn lại, không đọc lại từ đầu.

**Bấm lại khi nào.** Tháng đã đọc xong thì lần sau phần mềm bỏ qua. Riêng ba tháng gần nhất thì đọc lại (kế hoạch phê duyệt cuối tháng có thể đăng muộn vài hôm), nên lần cập nhật sau chỉ mất một phần nhỏ thời gian của lần đầu. Vừa cập nhật xong trong vòng nửa ngày mà bấm lại thì phần mềm nói là đã đủ, không hỏi lại e-GP. Em gợi ý mỗi tháng bấm một lần cho các tỉnh anh hay làm.

**Mỗi máy giữ danh sách riêng.** Cập nhật trên máy tính thì iPad chưa có, và ngược lại. Muốn cả hai có thì bấm ở cả hai.

**Mỗi lần một tỉnh.** Ô tỉnh đang ghi hai tỉnh thì dòng đầu khung nhắc để lại một tỉnh. Đang cập nhật tỉnh này mà bấm cập nhật tỉnh khác thì phần mềm từ chối, nói rõ đang cập nhật tỉnh nào.

---

## D. Đọc danh sách sau khi cập nhật

Mỗi dòng gợi ý của một đơn vị lấy từ e-GP ghi: **tên** (tên trên hồ sơ mới nhất), **mã e-GP**, **hồ sơ gần nhất tháng nào**, và nếu có thì **"trước đây: tên cũ"**.

Ví dụ với công ty trong ảnh của anh, sau khi cập nhật Đồng Nai, anh gõ vài chữ của tên cũ hoặc tên mới đều ra một dòng:

> **(tên mới của công ty, đúng như e-GP ghi trên hồ sơ gần nhất)**
> Mã e-GP vn3600253230 · hồ sơ gần nhất 12/2026 · trước đây: CÔNG TY TNHH MỘT THÀNH VIÊN KHAI THÁC CÔNG TRÌNH THỦY LỢI ĐỒNG NAI

Chọn dòng đó thì ô ghi mã, thẻ dưới ô ghi tên mới. Tra theo mã nên ra cả hồ sơ đăng dưới tên cũ lẫn tên mới.

**Thứ tự trong danh sách** (khi chưa gõ gì): các Ban soạn sẵn trong danh mục, rồi các đơn vị lấy từ e-GP theo nhóm: Ban quản lý dự án, sở ngành, UBND và đơn vị cấp xã phường, doanh nghiệp, trung tâm, y tế, trường học. Khung chỉ hiện 40 dòng đầu; gõ thêm vài chữ ("ủy ban", "xã Tân", "thủy lợi") để thu hẹp. Tỉnh có nhiều Ban trong danh mục soạn sẵn (Lâm Đồng có 32) thì 40 dòng đầu gần như toàn Ban: đơn vị lấy từ e-GP hiện ra khi anh gõ vài chữ, và dòng đầu khung vẫn ghi tổng số đơn vị đã có.

**Hai loại dòng hiện mờ và nằm cuối:**

- Đơn vị mà máy chỉ gặp hồ sơ **trước 01/07/2025**: dòng ghi "hồ sơ gần nhất 03/2025, trước sáp nhập". Đơn vị đó có thể đã giải thể hoặc đổi tên. Vẫn chọn được, để tra hồ sơ cũ của nó.
- Đơn vị tên còn mang chữ **huyện, thị xã, quận** (UBND huyện, Phòng Kinh tế và Hạ tầng huyện, Ban quản lý dự án huyện…): cấp huyện đã bỏ từ 01/07/2025, nên đây là tên trước sáp nhập.

**Dòng đầu khung sau khi cập nhật** ghi tổng kết, ví dụ: "Đã cập nhật từ e-GP ngày 28/12/2026, đủ 18 tháng kể từ 07/2025: 1.240 đơn vị có hồ sơ từ 07/2025 (95 xã, phường; 14 Ban quản lý dự án; 31 sở, ngành; …), trong đó 37 đơn vị đã đổi tên." (Con số là ví dụ.) Còn tháng chưa đọc thì dòng này nói rõ còn tháng nào.

**Ô đang ghi sẵn mã e-GP** (anh gõ tay mã, hoặc mở lại trang và phần mềm điền lại tiêu chí lần trước): dưới ô tự hiện thẻ ghi tên hiện tại của đơn vị, lấy từ danh sách trên máy. Mã chưa gặp bao giờ thì không có thẻ.

Mọi dòng lấy từ e-GP đều kết bằng câu **"chưa xác nhận tình trạng pháp lý hiện tại"**: e-GP ghi tên đó trên hồ sơ, phần mềm không biết đơn vị hiện còn hoạt động hay không.

---

## E. Giới hạn cần biết

- **Tên là tên e-GP ghi, không phải tên trên giấy phép.** Đơn vị đổi tên mà chưa đăng hồ sơ nào dưới tên mới thì e-GP chưa có tên mới để phần mềm lấy.
- **Chỉ có đơn vị có kế hoạch phê duyệt từ 07/2025.** Đơn vị nào từ đó tới nay chưa có kế hoạch lựa chọn nhà thầu nào thì không có trong lượt cập nhật. Đơn vị cấp huyện đã giải thể vì vậy thường không có, trừ khi máy từng gặp hồ sơ của nó ở các lượt tra trước.
- **Đọc mọi loại gói, không chỉ xây lắp.** Ban mới lập thường đăng gói tư vấn trước rồi mới tới xây lắp, nên em không lọc loại gói. Đổi lại là số hồ sơ phải đọc nhiều hơn.
- **Tháng quá đông kế hoạch.** Mỗi câu hỏi đọc tối đa 1.500 kế hoạch. Tháng nhiều hơn thì phần mềm tự chia tháng làm ba phần, vẫn nhiều thì chia sáu. Chia sáu mà vẫn không hết (một khoảng năm ngày có hơn 1.500 kế hoạch) thì tháng đó được ghi là **chưa đọc hết**, không coi là đủ. Em nghĩ chỉ thành phố rất lớn mới gặp, nhưng chưa đo.
- **Hồ sơ đăng dưới tên tỉnh cũ** (ví dụ Bình Phước trước khi nhập vào Đồng Nai) nằm dưới tên tỉnh cũ, không hiện khi anh chọn tỉnh mới. Lượt cập nhật đọc từ 07/2025 nên hồ sơ đều mang tên tỉnh mới.
- **Nhóm đơn vị là đoán từ tên.** "Trung tâm Dịch vụ tổng hợp phường X" được xếp vào nhóm xã phường; tên lạ thì vào nhóm "đơn vị loại khác". Nhóm chỉ dùng để xếp thứ tự và đếm, không dùng để lọc hồ sơ.
- **Danh mục 781 Ban quản lý dự án soạn sẵn không đổi trong bản này.** Đó là phần em tra trên mạng ngày 22/12/2026. Nó không thay được việc cập nhật từ e-GP trên máy anh.
- Danh sách trên máy giữ tối đa 10.000 đơn vị; quá số đó thì đơn vị lâu không gặp nhất bị bỏ.

---

## F. Việc giữ kín

Lượt cập nhật chỉ đọc **danh sách kế hoạch công khai** của e-GP, bằng trang e-GP đang mở trên máy anh. Tên và mã đơn vị ghi vào danh sách **trên máy anh**, không gửi đi đâu. Anh không bấm thì phần mềm không tự đọc. Đang bật "khoá chỉnh sửa và tự động hoá" thì nút cập nhật không chạy.

---

## G. Bốn phép thử nhờ anh làm trên máy thật

Em chỉ thử được trong phòng thử. Bốn phép dưới đây cho em biết phần này chạy thế nào trên e-GP thật. Phép nào không ra như mô tả, anh chụp màn hình gửi em.

1. **Tên công ty trong ảnh.** Trang Kế hoạch, chọn Thành phố Đồng Nai, bấm ô Chủ đầu tư, bấm **Cập nhật từ e-GP**, chờ xong. Gõ `vn3600253230` hoặc vài chữ của tên công ty. Dòng gợi ý có ghi tên mới và "trước đây: CÔNG TY TNHH MỘT THÀNH VIÊN KHAI THÁC CÔNG TRÌNH THỦY LỢI ĐỒNG NAI" không? Nếu vẫn chỉ có tên dài cũ, nghĩa là trên e-GP hồ sơ mới của công ty vẫn mang tên cũ; anh gửi em ảnh một kế hoạch mới nhất của công ty đó trên muasamcong để em xem e-GP ghi tên gì.
2. **Thời gian.** Lượt cập nhật Đồng Nai mất bao lâu, dòng kết quả ghi bao nhiêu kế hoạch, bao nhiêu đơn vị? Có tháng nào bị ghi "chưa đọc hết" không?
3. **Xã phường mới.** Gõ tên một phường hoặc xã mới lập sau sáp nhập mà anh biết. Có ra "Ủy ban nhân dân phường/xã …" kèm mã e-GP không?
4. **Nhường lượt.** Đang cập nhật một tỉnh khác (ví dụ Lâm Đồng), anh bấm Tra cứu kế hoạch. Lượt tra của anh có chạy ngay không, dòng dưới ô có ghi "Lượt cập nhật đã nhường…" không, và bấm **Đọc tiếp** có chạy nốt không?

---

## H. Bảng "Sức của công ty" tính đúng hơn

Phần này không liên quan tới chủ đầu tư. Nó có trong bản 4.36.0 vì bảng kê hợp đồng tương tự thật đầu tiên nạp vào làm lộ ra ba kiểu xếp sai, kiểu nào cũng làm con số cao hơn thật và làm gói khác nghề được báo "vừa sức".

| Trước đây | Nay |
|---|---|
| Hợp đồng hồ chứa có ghi "cầu qua tràn, đường quản lý" ở ô **Hạng mục chính** được tính là cả hợp đồng **giao thông**. | Ô Hạng mục chính chỉ là danh sách phần việc bên trong. Nó không làm đổi nhóm công trình của hợp đồng. |
| Hợp đồng kênh có tên "… đoạn qua **Khu dân cư** X" được tính là cả **hạ tầng kỹ thuật**; kênh tiêu của "**Khu công nghiệp** Y" được tính là cả **công nghiệp**. | Anh đã chọn ô **Loại công trình** là gì thì hợp đồng thuộc nhóm đó. Tên hợp đồng chỉ thêm được một nhóm khi **việc chính** của hợp đồng thuộc nhóm ấy. |
| "Kiên cố hóa kênh … đoạn **từ cầu A đến cầu B**" được tính là hợp đồng **cầu**; "tuyến đường **vào trường tiểu học**" là hợp đồng **trường học**; "hạ lưu **đường** ĐT.x" là hợp đồng **đường**. | Cầu, đường, kênh, trường, trụ sở chỉ là **mốc** hoặc là **nơi công trình dẫn tới** thì không còn là loại việc. |

**Anh sẽ thấy gì.** Mở **Năng lực công ty › Hợp đồng tương tự**, xem khung **Sức của công ty**:

- Dòng **Gộp theo nhóm công trình** có thể **thấp đi** ở nhóm giao thông, hạ tầng kỹ thuật, công nghiệp. Con số mới lấy từ hợp đồng đúng nhóm.
- Trong danh sách theo loại việc, dòng **cầu** hoặc **trường học** có thể biến mất, hoặc chỉ còn ghi "mới có ở dạng một phần trong hợp đồng …" mà không có con số.
- Ở trang tìm gói và trong tin Telegram của bộ săn "theo năng lực", một số gói khu dân cư, khu công nghiệp, cầu, trường học đang "vừa sức" sẽ thành "lớn hơn sức" hoặc "khác loại". Gói kè, kênh, hồ chứa, khoan phụt, trạm bơm không đổi.

**Ba điều anh nên biết để tự chỉnh:**

1. **Loại công trình là do anh quyết.** Muốn một hợp đồng được tính cho nhóm khác thì sửa ô Loại công trình của nó (sửa trong Excel rồi nạp lại, hoặc bấm Sửa ngay trên dòng). Phần mềm không đoán thay anh.
2. **Việc chính trong tên vẫn được tính.** Hợp đồng "Khoan phụt chống thấm nền đập – Nhà máy thủy điện X" mà anh chọn loại Công nghiệp, điện thì thuộc nhóm công nghiệp và **cả thủy lợi**, vì việc là khoan phụt đập. Hồ sơ mời thầu có nhận hợp đồng ở thủy điện cho gói thủy lợi hay không là tuỳ câu "loại kết cấu" của từng hồ sơ: phần mềm luôn ghi tên hợp đồng nó đem ra so, anh nhìn tên là biết.
3. **Hợp đồng chưa chọn loại** thì phần mềm vẫn đọc nhóm theo chữ trong tên như trước, kể cả địa danh. Chọn loại là cách chắc nhất.

Phần này em kiểm bằng bảng kê của anh ngay trên máy phát triển (chỉ đọc, không lưu vào đâu) và bằng bài kiểm dùng tên bịa. Em **chưa** thấy nó chạy trên máy anh.

## I. Bản vá 4.36.1: bộ săn theo năng lực chọn cụm đúng hơn

Sau khi phát hành 4.36.0, em cho bảng kê của anh đi qua đúng màn hình của phần mềm: chọn tệp, xem trước, bấm Thêm vào danh sách, xem bảng Sức, tạo bộ săn. Mọi bước đều chạy. Chỗ chưa ổn nằm ở ba bộ săn phần mềm bày ra.

| Bản 4.36.0 | Bản 4.36.1 |
|---|---|
| Xếp cụm theo số hợp đồng nhắc tới. Ô Hạng mục chính của vài hợp đồng hồ chứa có ghi "cầu qua tràn", nên **cầu** được nhắc đủ nhiều để chiếm chỗ cuối của bộ thứ ba, còn **đê** bị để ngoài. | Ba bộ săn có mười hai chỗ. Khi bảng kê cho nhiều loại việc hơn thế, loại việc **đã có hợp đồng riêng** vào trước; loại việc **mới là một phần** trong hợp đồng khác đứng sau. Bộ thứ ba có **đê**, không còn **cầu**. |

Lý do: gói cầu không bao giờ "vừa sức" với một bảng kê như vậy (bảng Sức ghi cầu "mới có ở dạng một phần việc", không có con số), nên tìm gói cầu mỗi sáng chỉ tốn lượt hỏi e-GP và thêm tin không dùng được. Gói đê thì có hợp đồng để so.

**Anh sẽ thấy gì.** Ở khung **Tự tìm gói hợp năng lực mỗi ngày**, dưới ba bộ săn có dòng: "Chưa đưa vào bộ nào: … Mỗi bộ săn tìm tối đa bốn cụm, nên loại việc đã có hợp đồng riêng được xếp trước; “cầu” mới là một phần việc trong hợp đồng khác nên đứng sau." Danh sách "phần mềm thấy công ty đã làm" ở phía trên vẫn kể đủ mọi cụm kèm số hợp đồng.

**Điều anh nên biết:**

1. Bảng kê từ mười hai loại việc trở xuống thì không đổi gì so với 4.36.0: cụm nào cũng được tìm, tên bộ săn giữ nguyên.
2. Muốn vẫn tìm một cụm đứng ngoài (cầu, trụ sở, thủy lợi…) thì vào **Bộ săn tự động**, thêm một bộ với cụm đó. Phần mềm cho tạo tới mười hai bộ.
3. Nếu anh đã bấm **Tạo 3 bộ săn** ở bản 4.36.0: lên 4.36.1, khung này bày bộ thứ ba theo cụm mới và coi nó là bộ mới. Bấm Tạo sẽ **thêm** bộ mới chứ không sửa bộ cũ; vào **Bộ săn tự động** xoá bộ cũ có chữ "cầu" là xong.
4. Hộp "Có bản mới" trên iPad ở bản 4.36.0 có một dòng ghi chú bị cụt giữa chữ. Bản này đã viết lại cho vừa.

Phần này em kiểm bằng bảng kê của anh trên máy phát triển (Chromium và nhân Safari cỡ iPad, iPhone; tệp chỉ được đọc trong phiên làm việc, không lưu vào đâu) và bằng bài kiểm dùng tên bịa. Em **chưa** thấy nó chạy trên máy anh.
