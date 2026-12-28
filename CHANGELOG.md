# Nhật ký thay đổi

Tài liệu này ghi lại các thay đổi quan trọng của Giáo Sư Cùi Bắp. Cấu trúc tham khảo [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) và phiên bản tuân theo cách đánh số ngữ nghĩa ở mức sản phẩm.

## [4.37.0] — 2026-12-29

**Tìm nhanh một chủ đầu tư trên e-GP theo chữ đang gõ** (người dùng hỏi ngày 29/12/2026: "Sao mình tìm trong kế hoạch lựa chọn nhà thầu khi vào tỉnh Đồng Nai và mình chọn chủ đầu tư là công ty khai thác thì không hiện lên gợi ý các chủ đầu tư vậy").

Bấm lại đúng như vậy trên 4.36.1 với e-GP giả lập thì ra đúng hiện tượng. Danh sách gợi ý ở ô Chủ đầu tư chỉ có hai nguồn: các Ban quản lý dự án soạn sẵn (Đồng Nai có 5 Ban của thành phố và 2 Ban Thủy lợi của Bộ) và những đơn vị máy đó đã gặp trên e-GP. Công ty
khai thác công trình thủy lợi không có trong phần soạn sẵn, nên máy chưa gặp công ty này thì gõ "công ty khai thác" không khớp gì. Bộ so chữ không sai: máy đã gặp công ty thì các cách gõ "công ty khai thác", "khai thác", "công ty thủy lợi" đều ra, kể cả khi công ty
đã đổi sang tên không còn chữ "khai thác". Chỗ làm khó người dùng là màn hình: khung chỉ còn một dòng nền vàng dài năm dòng chữ nhỏ mời cập nhật cả tỉnh và dòng chân "Chưa có gợi ý khớp", không nói vì sao; và lối ra duy nhất là đọc cả tỉnh, hơn mười phút với tỉnh
nhiều hồ sơ, để lấy một công ty.

### Thêm

- **Nút "Tìm trên e-GP" trong khung gợi ý của ô Chủ đầu tư** (`investor-input.js`, `lib/owner-scan.js`, `lib/runtime-discover.js`; lệnh nền `OWNER_FIND_START`). Đang chọn đúng một tỉnh và đã gõ từ hai chữ cái trở lên thì khung mời hỏi thẳng e-GP mấy chữ đó. Bấm nút:
  phần mềm gửi **một** câu hỏi (các kế hoạch lựa chọn nhà thầu của tỉnh mà tên chủ đầu tư có đủ các chữ đã gõ, mọi năm, không lọc loại gói), đọc tối đa sáu trang là 300 kế hoạch mới nhất, ghi các đơn vị thấy được vào danh bạ trên máy, rồi **tự mở lại khung gợi ý**
  (ô vẫn đang được gõ) với các đơn vị vừa tìm. Đây chính là câu trang Kế hoạch vẫn gửi khi ô Chủ đầu tư ghi một cái tên (`buildKhlcntQuery`), nên không thêm kiểu hỏi nào chưa từng chạy thật. Lượt tìm chạy ở tab nền như lượt cập nhật: tab đang xem không bị chuyển đi.
- **Tên mới nhất của đơn vị vừa tìm.** Đơn vị đã đổi tên thì các kế hoạch đăng dưới tên mới không còn mấy chữ vừa gõ, câu hỏi đầu không thấy chúng, và gợi ý sẽ hiện tên cũ. Vì vậy khi câu đầu thấy từ năm đơn vị trở xuống, phần mềm hỏi thêm mỗi mã một trang (hồ sơ
  mới nhất của mã đó trong tỉnh). Danh bạ lấy tên trên hồ sơ mới nhất như từ 4.36.0, tên cũ thành "trước đây". Thấy nhiều hơn năm đơn vị (gõ "ubnd xã") thì không hỏi thêm.
- **Tìm được cả đơn vị chỉ có hồ sơ trước 07/2025.** Lượt cập nhật cả tỉnh chỉ đọc từ 07/2025; lượt tìm không lọc ngày. Đơn vị như vậy vẫn hiện mờ và nằm cuối, ghi "trước sáp nhập", như từ 4.36.0.
- **Hỏi theo mã.** Gõ mã đơn vị trên e-GP (`vn…`, `vnz…`) hoặc mã số thuế 10 số (phần mềm thêm "vn" đứng trước) thì hỏi đúng mã đó, một trang; tìm xong dưới ô tự hiện thẻ ghi tên đơn vị.
- **Chữ viết tắt trong tên đơn vị** (`lib/unit-words.js`, `lib/organization-directory.js`). Khi so gợi ý, cả chữ gõ lẫn tên đơn vị được đọc ra đủ chữ: "cty khai thác" khớp "Công ty … Khai thác…", "công ty một thành viên" khớp tên ghi "MTV", "ubnd xã" khớp "Ủy ban nhân
  dân xã…", "ban qlda khu vực" khớp "Ban Quản lý dự án đầu tư xây dựng khu vực…". Bảng có 22 chữ viết tắt một nghĩa trong tên cơ quan, doanh nghiệp; "ct", "tt", "kt" nhiều nghĩa nên không có. Khớp nhờ đọc chữ viết tắt xếp **sau** khớp đúng chữ đã gõ; câu gõ không
  có chữ tắt mà tên cũng không có thì kết quả như trước.
- **Chữ đem hỏi e-GP.** e-GP so từng chữ trọn vẹn, không phân biệt dấu, và đòi tên có đủ mọi chữ. "cty" được gửi thành "công ty" (không tên nào trên e-GP ghi "cty"). Chữ viết tắt mà e-GP ghi cả hai kiểu ("tnhh", "mtv", "cp", "ubnd", "qlda"…) thì **không gửi**: gửi kiểu
  nào cũng sót kiểu kia, các chữ còn lại đủ để khoanh, và danh bạ trên máy so lại cả hai kiểu. Gõ toàn chữ tắt thì gửi dạng đủ chữ của chữ đầu tiên. Tối đa 12 chữ, 80 ký tự. Dòng mời tìm ghi rõ chữ sẽ đem hỏi.

### Đổi

- **Dòng đầu khung gợi ý luôn có, và nói thẳng khi không có gợi ý**: "Danh sách trên máy chưa có đơn vị nào khớp “…” ở <tỉnh>." Trước đây không có gợi ý thì khung mất luôn dòng đầu.
- **Thứ tự các dòng.** Không có gợi ý nào: dòng đầu, dòng Tìm trên e-GP, rồi dòng cập nhật cả tỉnh lùi làm lựa chọn thứ hai (câu ngắn hơn, nút viền). Đang gõ và đã có gợi ý: gợi ý lên trước; dòng Tìm trên e-GP ("Chưa thấy đơn vị cần tìm?…") và dòng cập nhật nằm cuối.
  Ô còn trống: như 4.36.0, dòng cập nhật đứng đầu.
- **Vừa hỏi e-GP thì khung ghi câu e-GP trả lời** thay cho lời mời hỏi lại y như cũ (dòng báo dưới ô bị khung gợi ý che): có đơn vị thì chỉ nhắc câu đó; e-GP không có, hoặc chưa hỏi xong, thì kèm nút **Tìm lại**. Nhắc trong mười phút.
- Dòng chân khi không có gợi ý: "Không chọn gợi ý vẫn tra cứu được theo tên hoặc mã đang gõ." (trước là "Chưa có gợi ý khớp; có thể nhập tên hoặc mã để tra cứu.").
- `OWNER_SCAN_STATE`: `running.find` là chữ đang hỏi (rỗng nếu là lượt cập nhật cả tỉnh); báo cáo của lượt tìm có `find`, `units`. Nút Dừng dùng chung `OWNER_SCAN_STOP`.
- Máy chủ thử có lệnh `/__mock/slow?ms=N` để đổi độ chậm giữa bài (bước "đang tìm mà bấm Tra cứu").
- Trang Chính sách bảo mật ghi thêm việc nút mới làm.

### Cần biết

- **Hai lượt không chen nhau.** Đang cập nhật cả tỉnh thì khung không mời tìm, và lệnh tìm bị từ chối với câu chỉ cách (bấm Dừng rồi tìm; các tháng đã đọc vẫn giữ, sau đó bấm Đọc tiếp). Đang tìm thì chưa cập nhật được. Người dùng bấm Tra cứu ở bất kỳ trang nào thì
  lượt tìm nhường ngay, khung ghi "Lượt tìm đã nhường…" kèm nút Tìm lại.
- **Tìm được một đơn vị không phải là đã đọc đủ tỉnh.** Lượt tìm không ghi gì vào sổ các tháng đã đọc; dòng mời Cập nhật từ e-GP vẫn còn.
- **Gõ dở chữ cuối** ("khai th"): gợi ý trên máy vẫn khớp vì máy so phần đầu chữ, còn e-GP thì không. Câu trả lời ghi rõ "e-GP so từng chữ trọn vẹn: gõ đủ chữ cuối, hoặc bớt chữ rồi tìm lại."
- **Nhiều kế hoạch khớp hơn sáu trang**: báo "Mới đọc 300 kế hoạch mới nhất trong N kế hoạch khớp; chưa thấy đơn vị cần tìm thì gõ thêm chữ rồi tìm lại." Không chia nhỏ như lượt cập nhật.
- **Câu đầu hỏng** (rớt mạng, có bản ghi sai cấu trúc): báo "Chưa hỏi xong e-GP về “…”" kèm lý do, không ghi nhầm là e-GP không có; hồ sơ đã đọc được vẫn vào danh bạ. Chỉ câu hỏi thêm hỏng thì vẫn là tìm xong, gợi ý mang tên của hồ sơ đã thấy.
- **e-GP trả kế hoạch mà không tên chủ đầu tư nào có đủ các chữ đã hỏi** (e-GP thật có thể so chữ khác với e-GP giả lập): phần mềm không báo là "không có". Câu báo ghi số kế hoạch e-GP trả và số đơn vị trong các kế hoạch ấy đã vào gợi ý, khuyên gõ lại theo tên đang
  thấy hoặc bớt chữ. Trường hợp này không hỏi thêm theo mã.
- Máy tính trong ảnh người dùng gửi ngày 28/12 còn ở bản 4.27.0, chưa có cả nút Cập nhật từ e-GP. Chưa biết câu hỏi ngày 29/12 gặp trên máy nào.

### Chưa có bằng chứng trên hệ thống thật

- **Nút Tìm trên e-GP chưa chạy lần nào trên e-GP thật** (tường lửa của e-GP chặn trình duyệt tự động từ máy phát triển; không lách). Mới thử với e-GP giả lập.
- Chưa biết e-GP thật có trả hồ sơ mới trước hay không. Lượt tìm chỉ đọc sáu trang đầu, câu hỏi thêm theo mã chỉ đọc một trang; nếu e-GP xếp khác thì đơn vị vẫn tìm ra, nhưng tên hiện có thể là tên cũ cho tới khi người dùng tra kế hoạch của đơn vị đó.
- Chưa biết e-GP so chữ trên tên chủ đầu tư, tên bên mời thầu hay cả hai (máy chủ thử gộp cả bốn trường của câu hỏi).
- Chưa đo lượt tìm thật mất bao lâu. Màn hình ghi "Thường xong trong mươi giây" là ước lượng từ thời gian mở trang e-GP và đọc một trang danh sách đã đo ở các bản trước.
- Nút Cập nhật từ e-GP của 4.36.0 cũng vẫn chưa có bằng chứng trên e-GP thật.

### Kiểm thử

- `tests/tim-chu-dau-tu-437.test.mjs` (25 bài, mọi tên đơn vị và mã số là bịa). Phần tính toán: chữ gõ thành chữ gửi e-GP, chữ viết tắt, giới hạn độ dài, mã đơn vị và mã số thuế; danh bạ hiểu chữ viết tắt ở cả hai phía và giữ nguyên kết quả của câu gõ không có chữ tắt; câu
  hỏi của lượt tìm, cách đếm đơn vị khớp, các câu báo; dòng "Tìm trên e-GP", dòng đầu khung, dòng cập nhật rút gọn. Chạy nguyên `background.js` với e-GP giả biết lọc theo tên chủ đầu tư (11 bài): Đồng Nai gõ "công ty khai thác" ra công ty dưới tên mới bằng đúng hai câu hỏi,
  sổ các tháng không đổi, kết quả đang xem ở trang Tìm theo từ gợi ý vẫn nguyên; gõ tắt; mười hai xã thì không hỏi thêm; đơn vị chỉ có hồ sơ trước 07/2025; e-GP không có; hỏi theo mã; nhiều hơn sáu trang; rớt mạng ở câu đầu, ở câu hỏi thêm, bản ghi sai cấu trúc; e-GP trả kế
  hoạch mà không tên nào có đủ các chữ; các chốt chặn; hai lượt không chen nhau; nhường lượt tra của người dùng; tìm nhanh rồi cập nhật cả tỉnh.
- **Thử phá mã** (sửa sai có chủ ý từng chỗ trong phần mới rồi chạy bài kiểm): lượt đầu bắt được 55/58. Một chỗ lọt là thay đổi không ảnh hưởng gì (bỏ khỏi danh sách); hai chỗ còn lại chỉ ra hai trường hợp chưa có bài kiểm (thứ hạng của khớp nhờ chữ viết tắt; câu đầu về đủ
  trang nhưng có bản ghi sai cấu trúc mà vẫn hỏi thêm). Sau khi bổ sung bài kiểm và thêm hai chỗ sửa sai cho phần "e-GP trả kế hoạch mà không tên nào khớp": 59/59.
- Cả bộ đơn vị: 1.793 bài, 1.771 đạt, 22 bỏ qua, 0 hỏng, 0 lần gọi mạng; trên bản xuống dòng CRLF cùng kết quả. Bộ này bắt được một lỗi của chính bản này trước khi phát hành: ba dòng đầu của ghi chú "Có bản mới" dài 418 ký tự, quá hộp báo 400 ký tự của các bản Safari cũ.
- Chromium, tiện ích thật, e-GP giả lập: kịch bản mới `tim-chu-dau-tu` 11/11; cả 30 kịch bản của CI chạy lại đều đạt (`chu-dau-tu` 10/10, `tim-goi-y` 19/19, `nang-luc` 12/12, `ho-so` 18/18, `bao-cao` 36/36, `nang-luc-excel`, `telegram`, `plan-lookup`, `plans-ui`, `load-all`, `ui-shots`…).
- Nhân Safari (WebKit cỡ iPad, iPhone): cả 60 kịch bản, 368/368 bước. Kịch bản mới "TÌM NHANH CHỦ ĐẦU TƯ TRÊN e-GP…" 3/3 (hai bước trên iPad, một bước trên iPhone); kịch bản "CẬP NHẬT CHỦ ĐẦU TƯ TỪ e-GP…" 4/4.
- Nâng cấp Chromium 4.36.1 → 4.37.0 (chép đè thư mục, bấm nạp lại ở trang Tiện ích), bài thử để ngoài kho: 6/6. Ở 4.36.1 bấm Cập nhật từ e-GP cho Đồng Nai (28 đơn vị vào danh bạ, sổ đủ 18 tháng), gõ "cty khai thác" không ra. Lên 4.37.0: không xin thêm quyền; danh bạ, sổ các
  tháng, cấu hình còn nguyên; "cty khai thác" và "công ty một thành viên" nay ra công ty; gõ chữ không có trong danh sách thì dòng đầu nói rõ và có nút Tìm trên e-GP; tìm ra Ban của huyện chỉ có hồ sơ trước 07/2025; lượt tìm không đụng tới sổ các tháng; mười trang chính mở
  không lỗi.
- Bấm thử trên 4.36.1 trước khi sửa, để ngoài kho: chọn tỉnh theo bốn cách gõ ("Thành phố Đồng Nai", "Đồng Nai", "Tỉnh Đồng Nai", "đồng nai"), gõ "công ty khai thác", "khai thác", "công ty", "cty khai thác": khung mở, có dòng mời cập nhật cả tỉnh, không có gợi ý; bấm Cập nhật từ
  e-GP xong thì ba cách gõ đầu ra công ty, "cty khai thác" vẫn không ra.
- `node tools/test/cu-phap-safari.mjs`: ĐẠT (205 tệp JS). `node safari/build.mjs --check`: bản ổn định nguyên vẹn, mã dấu trang khớp. Lõi app di động khớp tiện ích.
- CI trên `b930e04`, commit được phát hành: 17/17 việc đạt ở cả hai lượt (theo push và theo PR), không việc nào phải chạy lại. Linux 1.771 đạt, 22 bỏ qua, cả ở lượt chạy lại trên bản xuống dòng CRLF; bốn múi giờ đạt; Windows 1.793 đạt, không bỏ qua bài nào. Safari
  đầu-cuối ba phần 139, 115 và 114 bước, tổng 368/368, mỗi phần chạy 20–22 phút. Chromium không bước nào hỏng (`tim-chu-dau-tu` 11/11, `chu-dau-tu` 10/10, `nang-luc-excel` 30/30, `bao-cao` 36/36), cả việc mất 45–46 phút (hạn 75 phút). App di động + bản Safari và bản thử
  Expo đạt. Việc "App iOS" lần này được cấp máy Mac và đạt đủ 9 bước ở cả hai lượt. Bước không chặn CI "đường hầm Cloudflare thật" đạt 6/6 ở cả hai lượt Windows.

**Kênh ổn định của bản Safari:** 4.37.0 · bản dựng `522a62f0f097`.
- Tệp phát hành: 6.160.206 byte, SHA-256 `25e8105c…228f`. Đủ thông tin trong `safari/dist/phien-ban.json`.
- Đưa lên sáng 29/12/2026 giờ Việt Nam (khoảng 23 giờ 45 UTC ngày 28/12), sau khi CI đạt trên `b930e04` như ghi ở trên. Mã dấu trang không đổi: máy đang dùng bản trước chạm dấu trang là thấy hộp "Có bản mới 4.37.0".

### Sau phát hành: công cụ thử (không đổi phần mềm)

- **Bài thử đường hầm Cloudflare thật** (`tools/test/phone-tunnel-live.mjs`, chỉ chạy trên máy Windows của CI, không chặn CI). Trong 11 lượt gần nhất tính tới 28/12/2026, bốn lượt hỏng ở bước gọi link `trycloudflare.com` vừa mở: suốt 90 giây đều "fetch failed". Bảy lượt đạt thì
  bước đó mất từ 7 tới 85 giây, tức là hạn 90 giây vốn đã sát. Thông báo cũ không ghi mã lỗi nên **chưa xác nhận được nguyên nhân**. Giả thuyết: cloudflared in link ra trước khi bản ghi DNS kịp có; hỏi tên ngay lúc ấy thì bộ phân giải của máy CI nhớ luôn câu "không có
  tên này". Cũng có thể chính Cloudflare đưa bản ghi lên chậm.
- Sửa: trước lần gọi đầu, bài thử hỏi thẳng máy chủ DNS gốc của vùng (máy không nhớ câu "không có") cho tới khi tên có, tối đa 150 giây, rồi mới gọi link; trước lúc đó bộ phân giải của máy không bị hỏi về tên đường hầm. Nhật ký ghi số giây đã chờ. Lần gọi hỏng nay ghi kèm
  mã lỗi thật (ENOTFOUND, ECONNRESET, hết giờ…). Không xác nhận được qua máy chủ gốc thì vẫn gọi thử như trước. Phần chờ nằm ở `tools/test/tunnel-dns.mjs`, có `tests/ham-dns-437.test.mjs` (7 bài, bộ phân giải giả, không gọi mạng); cả bộ đơn vị nay 1.800 bài.
- Chưa biết sửa như vậy có hết hỏng không: phải xem vài lượt CI tới. Nếu còn hỏng thì nhật ký lần này cho biết chậm ở DNS hay ở chỗ khác.
- Lượt CI đầu của bản sửa (`26240cc`, hai việc Windows): tên miền có trên máy chủ gốc sau 1,6 và 6,1 giây, và lần gọi đầu qua bộ phân giải của máy được ngay ở cả hai lượt (trước đó bước này mất 7–85 giây hoặc quá hạn). Hai lượt chưa đủ để kết luận, nhưng khớp với giả thuyết.
- Cũng ở lượt đó, một việc hỏng ở bước khác, "tệp .exe bị giết ngang → cloudflared bị đóng theo" (5/6). Nguyên nhân nằm ở bài thử: bước này chờ một khung `tunnel`, mà `DienThoai.cs` không gửi khung "starting" (trạng thái ban đầu của nó đã là "starting"), nên thực chất là chờ
  Cloudflare cấp xong thêm một link nữa trong 60 giây. Bước này thử việc Windows đóng cloudflared theo tệp .exe, chỉ cần cloudflared đang chạy: nay chờ tiến trình cloudflared xuất hiện (tối đa 45 giây), chờ thêm 3 giây cho tệp .exe đưa nó vào job tự huỷ, rồi mới giết tệp .exe.

## [4.36.1] — 2026-12-29

**Bộ săn theo năng lực chọn cụm đúng hơn khi bảng kê có nhiều loại việc** (bản vá). Sau khi phát hành 4.36.0, bảng kê hợp đồng tương tự thật của người dùng được cho đi qua đúng màn hình của phần mềm (chọn tệp, xem trước, bấm Thêm vào danh sách, bảng Sức, tạo bộ săn)
trên Chromium và trên nhân Safari cỡ iPad, iPhone, bằng bài thử để ngoài kho. Mọi bước đều chạy và số liệu khớp từng dòng với bộ đọc; chỗ chưa ổn là ba bộ săn phần mềm bày ra có một cụm không nên có và thiếu một cụm nên có. Bảng kê là dữ liệu riêng của
người dùng: không tệp nào, tên nào, con số nào của nó nằm trong kho; mọi ví dụ dưới đây và trong bài kiểm là tên bịa cùng kiểu.

### Sửa

- **Thiếu chỗ thì loại việc đã có hợp đồng riêng được chọn trước.** Ba bộ săn, mỗi bộ bốn cụm, là mười hai chỗ. Bảng kê cho mười bốn loại việc thì hai loại phải đứng ngoài, và trước đây phần mềm chỉ xếp theo số hợp đồng nhắc tới. Ba hợp đồng hồ chứa ghi
  "cầu qua tràn" ở ô Hạng mục chính làm "cầu" có ba lần nhắc, đứng trên "đê" (có hợp đồng riêng) và chiếm một chỗ. Mỗi sáng phần mềm đi tìm gói cầu, là loại gói không bao giờ "vừa sức" với công ty ấy (bảng Sức ghi cầu "mới có ở dạng một phần việc", không ra
  con số), còn gói đê thì không được tìm. Nay **khi cụm nhiều hơn chỗ**: loại việc là việc chính của ít nhất một hợp đồng được chọn trước, loại việc mới có ở dạng một phần trong hợp đồng khác đứng sau, rồi mới tới cụm gọi cả một nhóm ("thủy lợi", "hạ tầng kỹ
  thuật"). "Việc chính" ở đây đúng là nghĩa của bảng Sức: theo tên hợp đồng; tên không nói loại việc nào thì theo ô Hạng mục chính; hồ chứa và đập là một loại việc.
- **Đủ chỗ thì không đổi gì.** Bảng kê có từ mười hai loại việc trở xuống thì cụm nào cũng được tìm, nên thứ tự và tên bộ săn giữ nguyên như 4.36.0: xếp lại chỉ làm bộ săn người dùng đã tạo bị coi là bộ khác.
- **Màn hình nói vì sao.** Dòng "Chưa đưa vào bộ nào" dưới danh sách bộ săn, khi có cụm phải nhường chỗ, ghi thêm: loại việc đã có hợp đồng riêng được xếp trước, và nêu cụm nào mới là một phần việc trong hợp đồng khác nên đứng sau. Danh sách "phần mềm thấy công
  ty đã làm" ở trên vẫn kể đủ mọi cụm kèm số hợp đồng.
- **Ghi chú trong hộp "Có bản mới" của bản Safari bị cắt cụt.** Bộ dựng cắt mỗi dòng ghi chú ở 160 ký tự. Bản 4.36.0 phát hành với một dòng 200 ký tự, nên trên iPad dòng đó kết thúc giữa chữ ("…không còn bị tính thành việc đã là"). Ghi chú được viết lại cho
  vừa, và có bài kiểm chặn chuyện này trước khi phát hành.

### Đổi

- `suggestHunts()` trả thêm `yielded` (các cụm đã nhường chỗ) và `leftText()` soạn câu cho trang Hợp đồng tương tự. `huntWords()` giữ nguyên kết quả.
- Bài thử: bước "Gõ tay một hợp đồng liên danh" của kịch bản `nang-luc-excel` đọc danh sách ngay khi thấy chữ "Đã lưu.", trong khi trang báo trước rồi mới hỏi lại nền để vẽ danh sách. Trên máy đang bận, bước này thấy 7 dòng thay vì 8 (gặp một lần ngày
  28/12/2026 khi chạy cùng lúc với bộ thử Safari). Nay chờ dòng mới hiện ra rồi mới đọc.

### Cần biết

- Ai đã bấm "Tạo 3 bộ săn" ở bản 4.36.0 với bảng kê nhiều hơn mười hai loại việc: lên bản này, khung tự tìm bày các bộ theo cách chọn mới; bộ nào đổi cụm thì hiện như bộ mới. Bấm Tạo sẽ **thêm** bộ mới chứ không sửa bộ cũ, nên vào trang Bộ săn xoá bộ cũ có
  cụm không muốn tìm. Phần mềm không tự xoá bộ săn nào: bộ đó có thể đã được người dùng sửa tay.
- Loại việc mới là một phần việc mà vẫn muốn tìm thì tự thêm một bộ ở trang Bộ săn (tới mười hai bộ). Muốn nó có con số ở bảng Sức thì khai thêm một dòng riêng cho phần việc đó, ghi đúng giá trị của nó.
- Phép chọn này chỉ đổi cụm nào vào bộ săn gợi ý. Cách chấm một gói "vừa sức", "sát ngưỡng", "lớn hơn sức" không đổi.

### Chưa có bằng chứng trên hệ thống thật

- Chưa chạy trên máy người dùng. Bảng kê thật mới được đọc trên máy phát triển (tệp do người dùng gửi; chưa biết tệp do Microsoft Excel hay phần mềm khác ghi).
- Bộ săn tạo từ bảng kê thật chưa chạy lần nào trên e-GP thật: chưa biết mỗi cụm trả về bao nhiêu gói ở hai tỉnh được gợi ý, bao nhiêu gói trong đó vừa sức.

### Kiểm thử

- `tests/bo-san-nang-luc-4361.test.mjs` (10 bài, tên bịa): mười bốn loại việc mà mười hai chỗ thì "cầu" nhường chỗ cho "đê"; thiếu đúng một chỗ; vừa khít mười hai và đủ chỗ thì thứ tự như 4.36.0; "cầu" có một hợp đồng riêng thì giữ chỗ, hợp đồng ấy đứng đầu hay
  cuối bảng kê cũng cho cùng kết quả; tên hợp đồng không nói loại việc nào; hồ chứa và đập; loại việc mới là một phần mà đằng nào cũng không có chỗ; câu trên màn hình; bộ săn gợi ý đi qua bộ soát của trang Bộ săn. `tests/ghi-chu-phat-hanh-4361.test.mjs` (2 bài):
  ghi chú phát hành không quá 8 dòng, không dòng nào quá 160 ký tự, bộ dựng giữ nguyên từng dòng.
- **Thử phá mã** (sửa sai có chủ ý từng chỗ trong phần chọn cụm rồi chạy bài kiểm): lượt đầu bắt được 21/26. Năm chỗ lọt chỉ ra bốn trường hợp sát mép chưa có bài kiểm (vừa khít mười hai, thiếu đúng một chỗ, thứ tự hợp đồng, cụm lặp trong danh sách chưa vào
  bộ) và một điều kiện thừa trong mã. Sau khi bổ sung bài kiểm và bỏ điều kiện thừa: 28/28.
- Cả bộ đơn vị: 1.768 bài, 1.746 đạt, 22 bỏ qua, 0 hỏng, 0 lần gọi mạng; trên bản xuống dòng CRLF cùng kết quả.
- Chromium, tiện ích thật: `nang-luc-excel` 30/30 (thêm PHẦN E: nạp bảng kê mười bốn loại việc, khung tự tìm, bấm Tạo 3 bộ săn, ba cỡ cửa sổ); `tim-goi-y` 19/19, `telegram` 21 bước, `nang-luc` 12/12, `ho-so` 18/18, `chu-dau-tu` 10/10, `load-all`, `ui-shots`, `station`,
  `bulletin` đạt. `bao-cao` 36/36 khi chạy riêng; trong lượt chạy mười làn cùng lúc nó hỏng một bước vì màn hình ảo của máy thử ("Missing X server" lúc mở Chrome thẳng), không dính tới phần sửa.
- Nhân Safari (WebKit cỡ iPad, iPhone), mười kịch bản có dính tới năng lực, bộ săn, Telegram, chủ đầu tư, cập nhật: 82/82; kịch bản "KHAI NĂNG LỰC BẰNG EXCEL…" 4/4 (thêm một bước trên iPhone).
- Nâng cấp Chromium 4.36.0 → 4.36.1 (chép đè thư mục, bấm nạp lại ở trang Tiện ích): 6/6. Không xin thêm quyền; hợp đồng, ba bộ săn tạo ở bản cũ, cấu hình còn nguyên; khung tự tìm bày theo cách chọn mới; bấm Tạo thì thêm ba bộ mới, ba bộ cũ còn nguyên; chín
  trang chính mở không lỗi.
- **Bảng kê thật của người dùng** (ngoài kho; tệp chỉ được đọc trong phiên làm việc): đi qua giao diện thật của 4.36.0 rồi 4.36.1 trên Chromium và trên nhân Safari cỡ iPad, iPhone. Xem trước dưới nửa giây, nạp dưới một giây; từng hợp đồng đã lưu khớp bộ đọc chạy
  ngoài trình duyệt; nạp lại không thành hai; số liệu chung vào trang Năng lực công ty; không lỗi script, không tràn ngang, đủ chỗ chạm. Ở 4.36.1 bộ săn thứ ba có "đê", không còn "cầu".
- `node tools/test/cu-phap-safari.mjs`: ĐẠT (204 tệp JS). `node safari/build.mjs --check`: bản ổn định nguyên vẹn, mã dấu trang khớp. Lõi app di động khớp tiện ích.
- CI trên `eae0f3f`, commit được phát hành: 15 việc kiểm đạt ở cả hai lượt (theo push và theo PR). Linux 1.746 đạt, 22 bỏ qua, cả ở lượt chạy lại trên bản xuống dòng CRLF; Windows 1.768 đạt, không bỏ qua bài nào. Safari đầu-cuối ba phần 139, 115 và 111 bước, tổng
  365/365, mỗi phần chạy 20–23 phút. Chromium không bước nào hỏng (`nang-luc-excel` 30/30, `bao-cao` 36/36, `chu-dau-tu` 10/10), cả việc mất 44–47 phút (hạn 75 phút). App di động + bản Safari và bản thử Expo đạt.
- Việc "App iOS" **không chạy được** trên commit này: cả hai lượt, rồi một lần chạy lại, đều bị GitHub huỷ sau đúng 15 phút xếp hàng mà chưa được cấp máy Mac (không có tên máy, không bước nào chạy). Cùng việc đó đạt 5/5 trên `4ab8b85` chiều 28/12, khi có máy. Bản vá
  không đụng tới `ios-app/` ngoài số phiên bản, và tệp `cuibap.js` mà app iOS bọc lại đã qua 365 bước trên nhân WebKit ở dòng trên. App iOS chưa phát hành cho ai (chưa có tài khoản Apple).
- Bước không chặn CI "đường hầm Cloudflare thật" của việc Windows: một lượt 6/6, lượt kia 2/3 vì máy CI không gọi được địa chỉ `trycloudflare.com` vừa mở ("fetch failed"). Đây là dịch vụ ngoài, không dính tới bản vá.

**Kênh ổn định của bản Safari:** 4.36.1 · bản dựng `ceedfe5afcc8`.
- Tệp phát hành: 6.132.712 byte, SHA-256 `dc3ee48e…639b`. Đủ thông tin trong `safari/dist/phien-ban.json`.
- Đưa lên rạng sáng 29/12/2026 giờ Việt Nam (khoảng 18 giờ UTC ngày 28/12), sau khi CI đạt trên `eae0f3f` như ghi ở trên. Mã dấu trang không đổi: máy đang dùng 4.35.0 hay 4.36.0 chạm dấu trang là thấy hộp "Có bản mới 4.36.1".
- CI trên `00a0315`, commit đưa bản dựng lên kênh ổn định: 16/16 việc đạt. Việc "App iOS" lần này được cấp máy Mac và đạt đủ 9 bước ở cả hai lượt (lượt theo PR sau một lần chạy lại, vì lần đầu lại bị huỷ sau 15 phút xếp hàng). Bước không chặn CI "đường hầm Cloudflare
  thật" hỏng 2/3 ở cả hai lượt Windows: máy CI không gọi được địa chỉ `trycloudflare.com` vừa mở trong 90 giây. Chưa rõ nguyên nhân; bước này không dính tới bản vá.

## [4.36.0] — 2026-12-28

**Tên chủ đầu tư theo hồ sơ mới nhất, và cập nhật chủ đầu tư của một tỉnh từ e-GP** (người dùng yêu cầu ngày 28/12/2026, kèm ảnh trang Kế hoạch có ô Chủ đầu tư ghi mã `vn3600253230` mà thẻ bên dưới vẫn hiện tên dài cũ: "bạn hãy dò lại tất cả tên công ty,
cũng như các chủ đầu tư sau khi sát nhập, vì ví dụ như hiện nay công ty này đã đổi tên ngắn lại. cách chính xác nhất là bạn hãy lấy thông tin từ trang muasamcong kể từ sau sát nhập để cập nhật thêm các chủ đầu tư mới, từ xã phường, cho tới các cơ quan ban
ngành"). Máy phát triển không vào được muasamcong (tường lửa của e-GP chặn trình duyệt tự động; không lách), nên việc lấy danh sách do phần mềm làm trên máy người dùng, bằng chính trang e-GP đang mở.

**Nhóm công trình và loại việc của hợp đồng tự khai.** Cùng ngày, người dùng gửi bảng kê hợp đồng tương tự thật đầu tiên của công ty và nhờ nạp. Cho bộ đọc của phần mềm đọc thì mọi dòng dùng được đều vào, không dòng nào lỗi; nhưng bảng "Sức của công ty"
tính ra từ bảng kê đó ghi quá cao ở mấy nhóm, và gói khác nghề được báo "vừa sức". Bảng kê là dữ liệu riêng của người dùng: không tệp nào, tên nào, con số nào của nó nằm trong kho; mọi ví dụ dưới đây và trong bài kiểm là tên bịa cùng kiểu.

### Sửa

- **Một mã e-GP mang nhiều tên thì tên của hồ sơ CŨ NHẤT đứng tên** (`mergeDirectoryObservations`, `lib/organization-directory.js`). Danh bạ đơn vị học từ hồ sơ e-GP để dòng nạp sau cùng đứng tên; trong một lượt tra e-GP trả hồ sơ mới trước, nên dòng nạp sau
  cùng là hồ sơ cũ nhất, và tên mới bị đẩy xuống làm tên gọi khác. Đơn vị đã đổi tên vì vậy vẫn hiện tên cũ. Nay đứng tên là tên trên hồ sơ có ngày đăng mới nhất, dù nạp theo thứ tự nào; cùng ngày thì lấy lần máy gặp sau; hồ sơ không đọc được ngày không
  thay được tên của hồ sơ có ngày. Các tên còn lại giữ kèm ngày (`nameDays`), tối đa tám tên.
- **Trang Hồ sơ chủ đầu tư lấy tên DÀI NHẤT làm tên chính** (`discoverInvestors`, `lib/investor.js`): đơn vị đổi sang tên ngắn hơn vẫn hiện tên dài cũ. Nay lấy tên trên gói mới nhất; không gói nào ghi ngày thì giữ thứ tự e-GP trả về.
- **Hợp đồng tự khai bị xếp vào nhóm công trình nó không thuộc** (`ownWorks`, `lib/needs-fit.js`). Nhóm công trình (thủy lợi, giao thông, hạ tầng kỹ thuật, dân dụng, công nghiệp) trước đây gom mọi chữ ở tên hợp đồng, ở ô Hạng mục chính và ở loại đã
  chọn. Hồ chứa có "cầu qua tràn, đường quản lý" ở ô Hạng mục chính thành cả giao thông; kênh tiêu "đoạn qua Khu dân cư X" thành cả hạ tầng kỹ thuật; kênh tiêu của "Khu công nghiệp Y", tuyến đường "vào nhà máy nước" thành cả công nghiệp. Dòng "Gộp
  theo nhóm công trình" vì vậy ghi giao thông, hạ tầng kỹ thuật gấp nhiều lần hợp đồng thật của nhóm đó; gói khu dân cư, gói đường được báo "vừa sức" nhờ một hợp đồng kênh hay hồ chứa; phần so Chương III có thể báo "Đủ" bằng hợp đồng khác nhóm. Nay: người
  khai đã chọn loại thì nhóm là nhóm của loại đó, tên hợp đồng chỉ thêm được một nhóm khi việc chính của hợp đồng thuộc nhóm ấy ("Khoan phụt chống thấm nền đập – Nhà máy thủy điện X" chọn loại Công nghiệp vẫn thêm thủy lợi, vì việc là khoan phụt đập); chưa
  chọn loại thì theo tên, tên không nói nhóm nào mới xét ô Hạng mục chính. Ô Hạng mục chính không làm đổi nhóm của hợp đồng.
- **Địa danh trong tên bị đọc thành loại việc** (tệp mới `lib/work-kinds.js`). "Kiên cố hóa kênh … đoạn từ cầu A đến cầu B" thành hợp đồng cầu, và bảng sức ghi công ty làm được cầu tới gấp đôi giá trị hợp đồng kênh đó; "Cống thoát nước hạ lưu đường ĐT.x"
  thành hợp đồng đường; "tuyến đường vào trường tiểu học" thành hợp đồng trường học; "tuyến đường dọc kênh" thành hợp đồng kênh. Nay mốc không còn là việc: cầu, đường đứng sau "từ, đến, tới, qua, giáp, hạ lưu, thượng lưu" (cầu thêm "gần, cạnh, dưới");
  kênh, mương đứng sau "dọc, ven, qua"; cầu, trường học, trụ sở đứng ngay sau một loại việc khác trong cùng một vế của tên, như hồ, đập từ 4.34.0. Cầu, trường mở đầu tên hoặc mở đầu một vế ("Xây dựng đường và cầu qua suối", "Trường tiểu học X: nhà lớp
  học và đường nội bộ") vẫn là việc. Cầu máng là kênh; cầu công tác, cầu trục, cầu dao không phải cầu; "tuyến đường ống", "tuyến đường dây" không phải đường. Áp dụng cho tên hợp đồng, ô Hạng mục chính, tên gói thầu và tên dự án.
- **Gói thầu có chữ "Khu công nghiệp", "Cụm công nghiệp" bị coi là công trình công nghiệp** (`hitsOf`, `lib/needs-fit.js`), nên gói "Hạ tầng kỹ thuật Khu công nghiệp X" được đem so với hợp đồng làm ở nhà máy. Nay hai cụm đó là nơi làm, gõ không dấu cũng
  vậy. Áp dụng cho cả câu "loại kết cấu" của Chương III.
- **Gói "Kè bảo vệ khu dân cư X" chỉ được xếp nhóm hạ tầng kỹ thuật** (chữ nói rõ nhất trong tên là "khu dân cư"), nên không được đem so với hợp đồng kè nào đã chọn loại Kè bờ. Nay nhóm của một gói thầu, và của gói đã trúng trên e-GP, gồm cả nhóm
  của loại việc chính của gói (`packClasses`, `lib/needs-fit.js`).
- Trên màn cảm ứng, chữ "Xem nguồn" trong khung gợi ý chủ đầu tư chỉ cao 21 px và nút × của thẻ đơn vị đã chọn chỉ 26×34 px (có từ trước; kịch bản Safari mới đo khung này lần đầu). Nay "Xem nguồn" là một nút vuông 44 px ở mép phải của dòng, nút × cũng 44 px.

### Thêm

- **Nút "Cập nhật từ e-GP" ở ô Chủ đầu tư** (`investor-input.js`, `lib/owner-scan.js`, `lib/runtime-discover.js`; lệnh nền `OWNER_SCAN_START`, `OWNER_SCAN_STATE`, `OWNER_SCAN_STOP`). Nằm ở đầu khung gợi ý của mọi trang có ô Chủ đầu tư, khi ô tỉnh đang ghi một
  tỉnh. Phần mềm đọc danh sách kế hoạch lựa chọn nhà thầu của tỉnh đó, mỗi tháng một câu hỏi theo ngày phê duyệt, từ tháng mới nhất lùi về 07/2025, không lọc loại gói. Mỗi kế hoạch là một hồ sơ làm chứng cho danh bạ: đúng cặp tên với mã như bản ghi ghi
  (`procuringEntityName` với `procuringEntityCode`, `investorName` với `investorCode`); bản ghi thiếu mã, mã không phải mã e-GP, hoặc không ghi tỉnh thì bỏ. Trên màn hình hẹp (điện thoại) dòng này gọn một hàng, chạm vào chữ thì mở đủ câu, để ba đơn vị đầu danh sách vẫn nằm trong khung.
- **Sổ các tháng đã đọc**, mỗi tỉnh một sổ (`ownerScanBook` trong bộ nhớ của trình duyệt). Đọc xong tháng nào ghi sổ tháng đó; lần sau bỏ qua, riêng ba tháng gần nhất đọc lại nếu lần đọc trước đã quá nửa ngày. Dòng đầu khung gợi ý ghi đã đọc mấy tháng, còn
  tháng nào, và nút đổi thành "Đọc tiếp" hoặc "Cập nhật".
- **Tháng nhiều kế hoạch hơn một câu hỏi đọc được** (1.500): tự chia đúng khoảng ngày đó làm ba phần, vẫn nhiều thì chia sáu, và nhớ độ chia cho các tháng sau và cho lần sau. Chia sáu vẫn không hết thì tháng đó ghi là chưa đọc hết, không coi là đủ.
- **Nhường lượt.** Lượt cập nhật là một lượt riêng: kết quả đang xem ở trang Tìm theo từ gợi ý vẫn nguyên, tab đang xem không bị chuyển sang e-GP. Người dùng bấm bất kỳ lượt tra nào (Tìm gói, Kế hoạch, Kết quả, Mở thầu, bộ săn…) thì lượt cập nhật dừng ngay,
  các kế hoạch đã đọc của tháng dở vẫn vào danh bạ, và dòng dưới ô nói rõ là đã nhường. Bấm Dừng cũng vậy. Một tháng rớt mạng thì bỏ qua tháng đó, đọc tiếp các tháng sau, cuối cùng nói rõ còn tháng nào.
- **Tự sửa một lần ngay khi nâng cấp** (`lib/runtime-directory.js`). Danh bạ lưu từ bản trước không ghi ngày theo từng tên. Lần đầu mở sau khi lên 4.36.0, phần mềm đọc lại một lần các hồ sơ còn trong máy (kho gói thầu và các lượt tra gần nhất) rồi gộp vào
  danh bạ theo quy tắc mới: đơn vị nào máy còn hồ sơ thì tên được sửa theo hồ sơ mới nhất ngay, người dùng chưa phải bấm gì. Ghi lại xong thì lần mở sau không đọc kho nữa; không đọc được kho thì dùng danh bạ như đang có và lần mở sau thử lại.
- **Nhãn mới cho đơn vị học từ e-GP**: "Tên và mã theo hồ sơ e-GP · hồ sơ gần nhất 12/2026 · trước đây: <tên cũ> · chưa xác nhận tình trạng pháp lý hiện tại". Tên không rõ ngày chỉ được gọi là "tên khác trên e-GP", không gọi là tên cũ. Gõ tên cũ vẫn ra đơn vị.
- **Thứ tự và nhóm.** Đơn vị học từ e-GP được đoán nhóm theo tên (`ownerGroup`: Ban quản lý dự án, xã phường, cấp huyện cũ, trường học, y tế, doanh nghiệp, sở ngành, trung tâm) để xếp thứ tự và để đếm ở dòng tổng kết. Đơn vị máy chỉ gặp hồ sơ trước
  01/07/2025, và đơn vị tên còn mang chữ huyện, thị xã, quận, nằm cuối danh sách và hiện mờ.
- **Thẻ tên tự ghi.** Ô Chủ đầu tư đang chứa mã e-GP (gõ tay, hoặc trang điền lại tiêu chí lần trước) thì dưới ô tự hiện thẻ ghi tên hiện tại của đơn vị, đọc từ danh bạ trên máy. Thẻ này không chặn tra cứu khi đổi tỉnh như thẻ do người dùng chọn.
- Trang Tìm theo từ gợi ý ghi đúng "Đang cập nhật chủ đầu tư ở <tỉnh> từ e-GP" khi lượt này đang chạy.

### Đổi

- Nhãn cũ "Mã e-GP trong hồ sơ tại tỉnh · chưa xác nhận tình trạng pháp lý hiện tại · <ngày máy gặp>" thay bằng nhãn mới ở trên. Ngày máy gặp hồ sơ không còn hiện; thay vào đó là tháng của hồ sơ gần nhất.
- Chân khung gợi ý ghi thêm số đơn vị máy đã gặp trong hồ sơ e-GP ở tỉnh đang chọn.
- Ngày như 01/01/1970 (mốc 0 của máy tính) được coi là hồ sơ không ghi ngày.
- Phần đọc loại việc từ một cái tên (hồ chứa, kè, kênh mương, đường giao thông…) chuyển từ `lib/own-fit.js` sang tệp mới `lib/work-kinds.js`, để `lib/needs-fit.js` dùng chung mà hai tệp không nhập vòng nhau. `groupsOf`, `packGroups` vẫn lấy được từ
  `lib/own-fit.js` như trước.
- CI: bài Safari đầu-cuối chia ba phần chạy song song (trước là hai). Việc Chromium nâng hạn giờ từ 60 lên 75 phút: nó đã mất 45–46 phút, chỉ còn dư 14 phút cho một máy CI chậm.

### An toàn

- **Không thêm quyền nào.** Lượt cập nhật chỉ đọc danh sách kế hoạch công khai bằng trang e-GP đang mở trên máy, đúng bộ máy phân trang của các lượt tra khác; không gọi máy chủ nào khác. Không bấm thì không chạy.
- Mã chỉ lấy từ hồ sơ e-GP có đường dẫn e-GP và mã kế hoạch; tên nào đi với mã nấy. Chữ từ e-GP vào trang đều qua `textContent`.
- Đang khoá chỉnh sửa và tự động hoá thì `OWNER_SCAN_START` bị chặn; xem tình trạng thì vẫn được. Trang Chính sách bảo mật đã ghi việc này.

### Cần biết

- **Tên là tên e-GP ghi trên hồ sơ gần nhất, không phải tên trên giấy phép.** Đơn vị đổi tên mà chưa đăng hồ sơ nào dưới tên mới, hoặc chưa đổi tên tài khoản e-GP, thì phần mềm vẫn hiện tên cũ, đúng như e-GP.
- Đơn vị đã lưu từ bản trước mà máy không còn hồ sơ nào thì chưa sửa được ngay: tên được sửa ở lần đầu máy gặp lại hồ sơ của đơn vị (một lượt tra, hoặc một lượt cập nhật). Cho tới lúc đó dòng của đơn vị ghi "chưa rõ ngày hồ sơ" và không bị xếp
  xuống cuối: bản trước chỉ giữ hồ sơ nạp sau cùng của mỗi đơn vị, thường là hồ sơ cũ nhất của lượt tra, nên ngày của hồ sơ đó chỉ dùng để so tên nào mới hơn, không dùng làm "hồ sơ gần nhất" (dùng thì đơn vị đang hoạt động bị ghi "trước sáp nhập" ngay sau
  khi nâng cấp).
- Lượt cập nhật chỉ thấy đơn vị có kế hoạch phê duyệt từ 07/2025. Hồ sơ đăng dưới tên tỉnh cũ vẫn nằm dưới tên tỉnh cũ.
- Mỗi máy giữ danh bạ và sổ riêng. Danh bạ giữ tối đa 10.000 đơn vị.
- Danh mục 781 Ban quản lý dự án soạn sẵn (rà soát 22/12/2026) không đổi trong bản này.
- **Con số ở bảng "Sức của công ty" có thể thấp đi sau khi lên bản này**, và một số gói đang "vừa sức" thành "sát ngưỡng", "lớn hơn sức" hoặc "khác loại". Đó là những con số trước đây có được nhờ địa danh trong tên hoặc nhờ ô Hạng mục chính.
- Hợp đồng đã chọn loại nào thì thuộc nhóm của loại đó. Muốn một hợp đồng được tính cho nhóm khác thì đổi ô Loại công trình của nó; phần mềm không đoán thay người khai. Hợp đồng chưa chọn loại vẫn đọc nhóm theo chữ trong tên như trước, kể cả địa danh.
- Hợp đồng khoan phụt, xử lý nền đập ở nhà máy thủy điện, chọn loại Công nghiệp, vẫn được đem so với gói thủy lợi vì việc là khoan phụt đập. Hồ sơ mời thầu có nhận hay không tuỳ cách ghi loại kết cấu; câu trả lời luôn nêu tên hợp đồng đem ra so.
- Vẫn chưa nhận là đường: "đường Điện Biên Phủ" viết không có chữ "tuyến" (bộ dò chữ từ 4.26.0 coi "đường điện" là đường dây điện).

### Chưa có bằng chứng trên hệ thống thật

**Chưa chạy được trên e-GP thật.** Ba điều chưa chứng minh được: (1) e-GP có ghi tên mới vào hồ sơ mới của một đơn vị đã đổi tên hay không; chỗ dựa duy nhất là ghi chú đã đo thật từ trước trong `lib/investor.js` (mã `vn3400599721` mang cả hai tên "Trung Tâm
Y tế Huyện Đức Linh" và "Trung tâm Y tế khu vực Đức Linh"); (2) một tỉnh thật mỗi tháng có bao nhiêu kế hoạch và lượt cập nhật mất bao lâu; (3) bản ghi kế hoạch thật có trường ngày đăng hay chỉ có ngày phê duyệt (có thì dùng ngày đăng, không thì dùng ngày
phê duyệt). **Chưa thấy tên mới của công ty trong ảnh của người dùng.** Chưa chạy trên iPad thật.

### Kiểm thử

- Đơn vị: tệp mới `tests/chu-dau-tu-436.test.mjs`, 30 bài, ba phần. A, danh bạ đơn vị: một mã nhiều tên với đủ sáu thứ tự nạp của ba hồ sơ, mốc 01/07/2025, hồ sơ không rõ ngày, bản lưu từ trước 4.36.0, tự sửa khi nâng cấp, nhóm đoán từ tên, trang Hồ sơ chủ đầu
  tư. B, các hàm tính của lượt cập nhật: tháng và khoảng ngày theo giờ Việt Nam, chia nhỏ tháng đông, sổ các tháng đã đọc (kể cả sổ hỏng), hồ sơ làm chứng, đếm theo nhóm, câu chữ của dòng cập nhật. C, chạy nguyên phần nền với e-GP giả biết lọc theo tỉnh và
  ngày phê duyệt: đọc đủ mọi tháng, bấm lại, rớt mạng một tháng, đọc được mà không ghi được danh bạ, tháng 1.600 kế hoạch, một ngày 1.600 kế hoạch, nhường lượt, Dừng, các chốt chặn, bộ săn đang chạy ngầm phải nhường, tab e-GP không bị đưa lên trước.
- Thử phá mã: cố tình sửa sai 122 chỗ trong mã mới. 121 chỗ bị bài kiểm bắt; chỗ còn lại là mã bảo vệ hai lớp (lượt cập nhật xong không báo kết quả sang bộ săn: bộ săn vốn không nhận lượt không mang mã của một bộ săn). Ở lượt đầu lọt 16 trong 112 chỗ; xét
  từng chỗ thì lộ ra một lỗi thật (ngày 01/01/1970, mốc 0 của máy tính, bị coi là ngày đăng hồ sơ) và một dòng mã thừa đã bỏ; còn lại là thiếu bài kiểm và đã bổ sung.
- Nâng cấp trên máy tính, chạy tay trên Chromium, từ đúng bản 4.35.0 đã phát hành: tra kế hoạch ở một tỉnh trên 4.35.0 thì công ty đã đổi tên hiện tên CŨ (dựng lại đúng lỗi người dùng gặp), rồi chép đè 4.36.0 và nạp lại. Hai trường hợp, mỗi trường hợp 7/7
  bước. Lượt tra còn trong máy: không xin thêm quyền, đủ từng đơn vị trong danh bạ, công ty hiện tên MỚI kèm "trước đây" ngay sau khi nâng cấp, chưa bấm gì. Máy không còn hồ sơ của các đơn vị: dòng cũ ghi "chưa rõ ngày hồ sơ", không dòng nào ghi "trước
  sáp nhập", bấm Cập nhật từ e-GP thì ra tên mới và báo một đơn vị đổi tên. Cả hai: 26 trang mở không lỗi. Chính bài này làm lộ ra hai việc đã xử lý trước khi phát hành: ngày của hồ sơ mà bản lưu cũ còn giữ (hồ sơ cũ nhất của lượt tra) từng bị coi là
  "hồ sơ gần nhất", khiến đơn vị đang hoạt động bị ghi "trước sáp nhập" và mờ đi ngay sau khi nâng cấp; và lượt tra còn lưu trong máy đủ để sửa tên ngay, từ đó có bước tự sửa một lần.
- Chromium: `tools/test/chu-dau-tu.mjs`, 10 bước, đã đưa vào CI (`MOCK_CHAOS=autoload,goiy,units=1,slow=900`). Trên máy phát triển, 29 lượt chạy kịch bản Chromium (mọi kịch bản tiện ích của CI) đều đạt.
- Nhân Safari: kịch bản cuối của `tools/test/safari-app.mjs` ("CẬP NHẬT CHỦ ĐẦU TƯ TỪ e-GP…"), 4 bước trên iPad và iPhone; thêm bài nâng cấp từ đúng tệp 4.35.0 đã phát hành. Lượt chạy đủ đầu tiên: 59 kịch bản, 364 bước, 363 đạt. Bước hỏng là lỗi thật của bản
  này: trên iPhone dòng cập nhật mới cao hơn hai trăm điểm ảnh và đẩy các Ban ra khỏi khung gợi ý, chỉ còn thấy một Ban (kịch bản "MÀN CẢM ỨNG" đòi thấy ba Ban cùng lúc). Đã sửa bố cục cho màn hình hẹp (dòng cập nhật gọn một hàng, chạm vào chữ thì mở đủ
  câu; tên đơn vị dùng trọn bề ngang, nút mở nguồn về góc dưới bên phải) và thêm phép đo dòng đó vào kịch bản; chạy lại kịch bản đó 12/12 bước, kịch bản mới 4/4 bước.
- Nhóm công trình và loại việc: tệp mới `tests/nhom-cong-trinh-436.test.mjs`, 17 bài, mọi tên hợp đồng, giá trị, ngày tháng đều bịa. Ô Hạng mục chính không thêm nhóm; mốc là cầu, đường, kênh (kể cả mốc nằm trong ngoặc, sau dấu phẩy); cầu máng, cầu công
  tác, cầu trục; tuyến đường ống, đường dây; trường học, trụ sở là nơi tới; loại việc nào thuộc nhóm nào; hợp đồng đã chọn loại và chưa chọn loại; gói đã trúng trên e-GP; nhóm của gói thầu ("Khu công nghiệp", "Kè bảo vệ khu dân cư"); hệ quả ở mức hợp của
  gói, ở bảng Sức của công ty và ở phần so Chương III. Năm bài đầu (viết trước khi tách tệp) chạy trên mã trước khi sửa thì bốn bài hỏng; mười hai bài sau dùng các hàm mới nên không chạy được trên mã cũ, độ chặt của chúng đo bằng lượt thử phá mã dưới đây.
- Thử phá mã phần này: 77 chỗ sửa sai, 76 bị bắt; chỗ còn lại là mã tương đương (chữ đặt riêng cho loại Kè bờ trùng với chính nhãn của loại đó). Lượt đầu, với 70 chỗ, lọt 11: mười chỗ là bài kiểm chưa đủ chặt (mốc đứng sau một loại việc khác thì quy tắc "nơi làm"
  đã bỏ sẵn, nên bỏ từng chữ "qua, gần, hạ lưu, thượng lưu" không ai thấy; thêm các tên có mốc nằm ở một vế riêng) và đã bổ sung.
- Chính bảng kê thật, đọc trên máy phát triển bằng mã của kho (chỉ đọc, không lưu lại gì, chỉ ghi lại số đếm): 26 hợp đồng đổi cách xếp. 23 hợp đồng bớt nhóm công trình thừa, 7 hợp đồng bớt loại việc thừa; không hợp đồng nào được thêm nhóm hay thêm loại
  việc, không hợp đồng nào mất nhóm của loại đã chọn, không hợp đồng nào thành không rõ nhóm. Mười bốn gói thầu bịa đem chấm với bảng kê đó, trước và sau khi sửa: năm gói khác nghề (khu dân cư, khu tái định cư, khu công nghiệp, cầu, trường học) hết được báo
  "vừa sức" hay "sát ngưỡng" nhờ hợp đồng kênh, hợp đồng khoan phụt, hợp đồng đường; hai gói (đường lớn, nạo vét có mốc là cầu) vẫn "sát ngưỡng" nhưng nay so với đúng hợp đồng; bảy gói đúng nghề (đường nhỏ, khoan phụt, kè, hồ chứa, kênh, cấp nước, trạm bơm)
  giữ nguyên kết quả.
- Chromium, trên máy phát triển, chạy lại cả 29 lượt kịch bản sau khi sửa phần này: 28 đạt, `chu-dau-tu` hỏng 5/10 bước. Không phải lỗi phần mềm: bài thử chờ cứng 0,8 giây rồi đóng trang "Bắt đầu sử dụng" (trang tự mở ở lần cài đầu); sáu làn chạy cùng
  lúc thì trang đó mở muộn hơn, chiếm chỗ tab đang xem, bước "tab đang xem vẫn là trang Kế hoạch" hỏng và kéo các bước sau hỏng theo. Bài thử nay chờ trang đó hiện ra rồi mới đóng, như các kịch bản khác. Chạy lại `chu-dau-tu` 10/10, `nang-luc-excel`
  29/29, `ui-shots`, `load-all` (sau khi thêm dòng giải thích cách xếp nhóm ở khung Sức của công ty): đều đạt. Trên mã cuối, chạy lại bảy kịch bản (`tim-goi-y`, `telegram`, `nang-luc`, `ho-so`, `bao-cao`, `nang-luc-excel`, `chu-dau-tu`): đều đạt.
- Nhân Safari, trên máy phát triển, chạy lại cả 59 kịch bản (364 bước) sau khi sửa phần này: 363 đạt. Bước hỏng nằm ở kịch bản Telegram trên iPhone và không phải lỗi phần mềm: bài thử đo chỗ chạm ở trang Cấu hình khi trang chưa đặt xong bố cục theo bề
  rộng (`html[data-room]`, đặt sau một nhịp vẽ; bốn làn chạy cùng lúc thì nhịp đó tới muộn hơn cả giây), nên đo phải bố cục bốn cột của máy tính ép trong 390 px. Hàm mở trang của bài thử nay chờ bố cục xong rồi mới đi tiếp. Trên mã
  cuối, chạy lại mười kịch bản (kịch bản vừa hỏng, hai kịch bản màn cảm ứng, năm kịch bản dùng tới mức hợp của gói, kịch bản đầu và kịch bản cuối): 81/81 bước đạt.
- Cả bộ đơn vị trên máy phát triển: 1.756 bài, 1.734 đạt, 22 bỏ qua, 0 hỏng, không lần nào gọi mạng; cũng vậy trên bản xuống dòng CRLF.
- Lần đẩy đầu (`34b576c`), hai việc kiểm đơn vị của CI (Linux, Windows) hỏng ở cùng một bài: bài "một ngày 1.600 kế hoạch" bắt e-GP giả trả lời 83 câu hỏi, trên máy CI mất hơn 8 giây (máy phát triển 3 giây), quá hạn chờ của khung thử. Mã phần mềm không
  đổi. Bài đó và bài "tháng 1.600 kế hoạch" nay ghi sẵn sổ để chỉ còn vài tháng phải đọc (12 và 13 câu hỏi), và các bước chờ một lượt cập nhật có hạn chờ riêng 45 giây. Chạy lại tệp bài kiểm trong lúc máy bị tám tiến trình chiếm CPU: 30/30 đạt.
- Lần đẩy thứ hai (`bc01e2b`): lượt chạy theo PR của việc "Kiểm thử" xanh cả; ở lượt chạy theo push, việc Safari đầu-cuối phần 1/2 bị huỷ ở phút 45 khi còn một kịch bản chưa chạy. Máy CI đó mất 16 phút cài đặt (tải Chromium và WebKit; bình thường chừng
  4 phút), còn 30 kịch bản của phần đó chạy gần 29 phút. Không bước nào hỏng. Bài này nay chia ba phần, mỗi phần chừng 20 phút chạy.
- CI trên `4ab8b85`, commit được phát hành: 16/17 việc đạt. Việc còn lại là một trong hai lượt App iOS, bị huỷ sau 15 phút chờ mà chưa được GitHub cấp máy Mac, chưa chạy bước nào; lượt kia, cùng commit, đạt 5/5. Linux 1.734 đạt, 22 bỏ qua, cả ở lượt chạy lại
  trên bản xuống dòng CRLF; Windows 1.756 đạt, không bỏ qua bài nào. Safari đầu-cuối ba phần 139, 115 và 110 bước, tổng 364/364, mỗi phần chạy 21–23 phút (hạn 45 phút). Chromium không bước nào hỏng, `chu-dau-tu` 10/10, cả việc mất 45–46 phút nên commit
  liền sau (`124f97b`, chỉ sửa tệp CI) nâng hạn giờ của việc này từ 60 lên 75 phút.

**Kênh ổn định của bản Safari:** 4.36.0 · bản dựng `1c2c8c0d88da`.
- Tệp phát hành: 6.129.563 byte, SHA-256 `003ee4f8…109c`. Đủ thông tin trong `safari/dist/phien-ban.json`.
- Đưa lên tối 28/12/2026 giờ Việt Nam (khoảng 16 giờ UTC), sau khi CI đạt trên `4ab8b85` như ghi ở trên. Mã dấu trang không đổi: máy đang dùng 4.35.0 chạm dấu trang là thấy hộp "Có bản mới 4.36.0".

## [4.35.0] — 2026-12-28

**Hồ sơ năng lực đầy đủ: nhân sự chủ chốt và thiết bị thi công** (người dùng yêu cầu ngày 28/12/2026: "bây phần mềm đã chạy rất ok nhưng mà cập nhật thêm nhiều tính năng nữa để để hoàn thiện tối đa / Bạn hãy xem áp dụng thêm nhiều tính năng của đầu thầu info
để áp dụng vào cho mình"). Đối chiếu từng nhóm tính năng DauThau.info giới thiệu với phần mềm thì gần hết đã có tương đương (bảng ở mục H của `HUONG-DAN-4.35.0.md`, kèm nguồn). Chỗ còn hở rõ nhất là nhân sự và thiết bị: Chương III đòi hai bảng này, bản 4.31.0 đã
bóc ra nhưng chỉ liệt kê, chưa so với công ty. Bản này làm phần đó. Trang DauThau.info trả mã 403 cho máy đọc tự động; không vượt chặn, chỉ dựa vào các bài giới thiệu mà công cụ tìm kiếm còn giữ.

### Thêm

- **Hai danh sách ở trang Năng lực công ty** (`lib/resources.js`). Nhân sự chủ chốt: họ tên, chức danh, trình độ, chuyên ngành, chứng chỉ hành nghề, hạng, ngày hết hạn chứng chỉ, số năm kinh nghiệm, hạn chứng nhận an toàn lao động, đang ở công trình nào, ghi chú.
  Thiết bị thi công: loại, thông số chính, số lượng, sở hữu hay thuê, biển số, hạn kiểm định, đang ở công trình nào, ghi chú. Tối đa 200 người và 400 dòng thiết bị. Lưu trong hồ sơ năng lực (`settings.capability.people`, `.machines`); chưa khai thì không
  có hai khoá đó, hồ sơ lưu từ bản trước giữ nguyên dạng.
- **Nạp bằng Excel** (`lib/resources-sheet.js`). Cùng một tệp với bảng kê hợp đồng: tệp mẫu `Mau-ke-khai-nang-luc.xlsx` nay có năm trang (Hợp đồng tương tự, Nhân sự chủ chốt, Thiết bị thi công, Năng lực chung, Hướng dẫn); **Xuất ra Excel** ra
  `Nang-luc-cong-ty-<ngày>.xlsx` cùng dạng. Danh sách nhân sự, danh sách xe máy sẵn có của công ty nạp thẳng được: nhận cột theo tên cột, cần cột chức danh (hoặc tên thiết bị) và thêm ít nhất một cột riêng của bảng đó. Xem trước từng dòng (Đọc được, Cần xem
  lại, Bỏ qua kèm lý do), rồi Thêm vào danh sách hoặc Thay cả danh sách (có hỏi lại). Nạp ở trang Năng lực công ty hay ở trang Hợp đồng tương tự thì cả tệp cũng vào đủ (`readCapabilityFile`).
- **Gõ tay** từng người, từng thiết bị; khi gõ có dòng nhắc "Phần mềm hiểu là: …" cho chức danh và loại máy, "Đọc được: 20 CV" cho thông số. Xoá phải bấm hai lần.
- **So với Chương III của từng gói** (`matchStaff`, `matchGear`, `lib/needs-fit.js`, `lib/needs-view.js`). Khung "Chương III đòi gì" có thêm hai hàng Nhân sự chủ chốt và Thiết bị thi công; mở "Câu trích trong hồ sơ, nhân sự, thiết bị" thấy từng vị trí, từng
  loại máy là Đủ, Phải xem hay Thiếu, kèm tên người, tên máy được xếp và lý do. Mỗi người chỉ đứng một vị trí trong một gói (xếp sao cho lấp được nhiều vị trí nhất), mỗi chiếc máy chỉ tính cho một dòng. So được: chức danh, trình độ, hạng và hạn chứng chỉ,
  tổng số năm kinh nghiệm, loại máy, số lượng, công suất (m³, tấn, lít, kW, kVA, CV, m³/h; khoảng "8-10 tấn"; mức trần "không quá 10 tấn"), hạn kiểm định. Chứng chỉ hết hạn thì người đó không được tính cho vị trí đòi chứng chỉ; máy hết hạn kiểm định thì không
  được tính.
- **Kỷ luật "không bao giờ báo đủ khi chưa chắc".** Vị trí mà hồ sơ còn điều kiện máy không so được (lĩnh vực của chứng chỉ, kinh nghiệm công việc tương tự, công trình đã làm, hợp đồng lao động, chứng nhận), điều người dùng chưa khai, số năm ghi theo cách
  không chắc (ô có chữ "hoặc", nhiều mức khác nhau), máy chưa ghi công suất, hoặc bảng trong hồ sơ đọc không trọn: tối đa là "Phải xem", kèm lời nhắc.
- **Kết luận mới "Đủ hợp đồng tương tự, còn thiếu nhân sự"** (hoặc thiết bị, hoặc cả hai), kèm việc cần làm. Thiếu người, thiếu máy không làm đổi kết luận về hợp đồng tương tự và tiền; các kết luận khác chỉ thêm một câu. Gói như vậy nằm trong nhóm Phải xem
  lại; ở bộ săn và thẻ Telegram nó đứng ở bậc "sát ngưỡng" (`lib/own-fit.js`).
- **Đọc hai bảng từ Chương III** (`lib/chapter3.js`): tiêu đề theo mẫu E-HSMT xây lắp và vài cách ghi khác; tiêu đề lặp lại ở đầu trang sau; hàng bị ngắt trang được nối vào dòng trước; ô chỉ ghi con số lấy nghĩa theo tên cột ("7" ở cột Tổng số năm kinh
  nghiệm thành "7 năm kinh nghiệm"); dòng số lượng 0 bị bỏ qua; bảng dán từ trang web (có dấu tab ngăn ô) cũng đọc được. Bảng đọc không trọn (dòng có số thứ tự mà không đọc được số lượng, hoặc dài quá 30 dòng) mang dấu `staffCut`, `gearCut`.
- **Dán riêng hai bảng vào gói đã đọc** (`lib/runtime-needs.js`). Trên e-GP hai bảng này là biểu mẫu của Hệ thống, có gói không nằm trong tệp Chương III. Gói đã đọc thì phần dán chỉ có hai bảng được ghép thêm vào bản đã đọc, phần hợp đồng tương tự và tiền giữ
  nguyên; gói chưa đọc thì nói phải đọc Chương III trước.
- **Giấy tờ sắp hết hạn** (`papersDue`): chứng chỉ hành nghề, chứng nhận an toàn lao động, kiểm định thiết bị, tính ngày theo giờ Việt Nam. Khung ở trang Năng lực công ty (đã hết hạn hoặc còn dưới 60 ngày); thẻ ở trang Hôm nay (tối đa sáu dòng); mục "Giấy tờ
  năng lực tới hạn" trong bản tin Telegram buổi sáng (còn từ 7 ngày trở xuống thì ngày nào cũng nhắc; thứ Hai nhắc thêm giấy còn tới 30 ngày và giấy đã hết hạn; tối đa tám dòng).
- **Bảng "Các gói đã đọc Chương III đòi gì"** ở trang Năng lực công ty (`demandOf`, lệnh `GET_NEEDS_DEMAND`): chức danh, loại máy nào được đòi ở nhiều gói nhất, một gói đòi nhiều nhất bao nhiêu, công ty đã khai bao nhiêu.
- Bản đọc hồ sơ bằng AI (`lib/hsmt-ai.js`) khi so yêu cầu nhân sự, thiết bị nhìn thêm hai danh sách có cấu trúc.

### Đổi

- Tệp mẫu và tệp xuất đổi tên (`Mau-ke-khai-nang-luc.xlsx`, `Nang-luc-cong-ty-<ngày>.xlsx`) và có năm trang. **Tệp mẫu của 4.34.0 đã điền vẫn nạp được nguyên như cũ.** Chỉ khai nhân sự hay thiết bị, chưa khai hợp đồng, cũng là tệp có dữ liệu.
- Khi chưa có hợp đồng nào của công ty để so, dòng kết luận "Chưa có số liệu công ty mình để so" nói thêm còn thiếu nhân sự, thiết bị nếu hai danh sách đã khai mà còn thiếu.
- Trên màn cảm ứng, các đường dẫn ở góc thẻ của trang Hôm nay ("Mở kho gói", "Tìm thêm", "Quản lý bộ săn"…) cao đủ 44 px; trước đó chỉ cao 23 px. Hai ô gõ tay nhân sự, thiết bị dùng chữ 16 px.

### Sửa trong lúc làm

- **Bảng thiết bị không có cột số thứ tự, đứng ngay sau bảng nhân sự, bị nối hết vào tên người cuối cùng** ("Cán bộ trắc đạc Máy đầm dùi"), vì các hàng của nó trông y như phần nối của một hàng bị ngắt trang. Nay dòng tiêu đề của một bảng khác làm bảng đang
  đọc dừng lại. Lỗi do đợt thử phá mã làm lộ ra.
- **Ô "Đại học từ 3 năm kinh nghiệm hoặc cao đẳng từ 5 năm kinh nghiệm" từng cho ra "Đủ" với người cao đẳng 1 năm**: con số ở ô có chữ "hoặc" không dùng để loại người, mà không có gì khác buộc vị trí đó phải xem lại. Nay ô có "hoặc", ô ghi nhiều mức và ô nói số
  năm làm công việc tương tự đều đưa vị trí về "Phải xem"; ghi nhiều mức thì chỉ dùng mức thấp nhất để loại người. Lỗi do đợt thử phá mã làm lộ ra.
- **Bảng trong hồ sơ có dòng không đọc được số lượng thì phần mềm dừng đọc ở đó mà không nói gì**, nên các dòng đọc được mà xếp đủ là báo "Đủ" trên một bảng đọc thiếu. Nay bảng mang dấu "đọc thiếu" và hàng đó tối đa là "Phải xem", kèm câu nhắc xem đủ bảng trên
  e-GP. Dòng số lượng 0 từng làm bảng dừng sớm; nay bị bỏ qua và đọc tiếp.
- Cột "Chứng chỉ hành nghề" bị nhận là cột ngày hết hạn, vì bỏ dấu thì "hành" chứa "hạn". Nay chữ "hạn" phải đứng riêng.
- Danh sách xe máy có cột "Năm sản xuất", danh sách nhân sự có cột "Tên" và "Ghi chú" bị bộ đọc bảng kê hợp đồng đoán thành hợp đồng. Nay trang đã nhận là nhân sự hay thiết bị thì không đem đọc thành bảng kê hợp đồng; cột "Vị trí công trình", "Phần việc đảm
  nhận" của bảng kê hợp đồng không bị coi là chức danh.
- Dòng "Tổng cộng" của danh sách xe máy bị nạp thành một máy. Nay bị bỏ qua và có đếm; máy tên bắt đầu bằng chữ "Tổng" mà có biển số, thông số thì vẫn là máy.
- Phần bóc hai bảng của bản 4.31.0 chưa từng được thử: bỏ mất ô chỉ ghi con số (số năm), mất phần nối của hàng bị ngắt trang, chỉ nhận đúng một kiểu tiêu đề. Đã viết lại.
- Gói đã đọc Chương III có kết luận mới rơi về ước lượng theo giá ở bộ săn, vì bộ săn không nhận ra tiêu đề kết luận mới. Đã thêm vào bảng xếp bậc.
- Ở bảng xem trước (cả trang Hợp đồng tương tự của 4.34.0), dòng lỗi nằm ở vị trí chẵn không được tô nền đỏ. Đã sửa.
- Thứ tự kể tên những người được xếp vào một vị trí không ổn định; nay theo thứ tự đã khai.

### An toàn

- **Không thêm quyền nào.** Tệp Excel vẫn được đọc ngay trong trang; hai danh sách chỉ lưu trên máy và có trong bản sao lưu.
- Bản tin Telegram buổi sáng có ghi tên người và tên thiết bị có giấy tờ tới hạn; trang Chính sách bảo mật đã ghi việc này và cách tránh. Chữ từ danh sách đi vào trang và vào tin đều được thoát ký tự.
- Mã của dòng trong tệp không được dùng. Đang ở chế độ chỉ xem thì không ghi được hai danh sách.

### Cần biết

- **Kết quả so là để soát nhanh.** "Đủ" nghĩa là các điều kiện máy đọc được đều đạt theo số liệu đã khai; bên mời thầu chấm theo tài liệu chứng minh.
- Chức danh và loại máy nhận theo chữ (khoảng mười nhóm chức danh, hơn hai mươi loại máy hay gặp); chữ lạ thì so theo chữ. Phần mềm không so chuyên ngành, lĩnh vực của chứng chỉ, và không biết người hay máy đang bận tới khi nào.
- Bảng "Các gói đã đọc Chương III đòi gì" chỉ đếm theo chức danh và loại máy, chưa xét trình độ, chứng chỉ, công suất.
- Mỗi máy giữ danh sách riêng; chép sang máy khác bằng Xuất ra Excel rồi nạp, hoặc bằng bản sao lưu.
- **Bốn việc của DauThau.info chưa làm được**: báo khi gói có yêu cầu làm rõ, kiến nghị (các trang e-GP phần mềm đang đọc không có phần này ở dạng đọc chắc được); lịch sử vi phạm của nhà thầu (chưa có đường lấy dữ liệu); nhãn gói dành cho doanh nghiệp nhỏ (chưa
  kiểm lại điều luật); báo cáo PDF đóng sẵn. Hai việc để lại chờ người dùng quyết: thời gian chấm thầu trung bình của chủ đầu tư, biểu đồ theo năm.

### Chưa có bằng chứng trên hệ thống thật

**Chưa có Chương III thật nào của e-GP có hai bảng nhân sự, thiết bị được đem đối chiếu.** Tên cột trong bộ đọc và trong e-GP giả lập dựng theo Mẫu E-HSMT xây lắp ("Vị trí công việc | Số lượng | Tổng số năm kinh nghiệm | Kinh nghiệm trong các công việc tương tự
| Chứng chỉ/trình độ chuyên môn"; "Loại thiết bị và đặc điểm thiết bị | Số lượng tối thiểu cần có") và theo lời Báo Đấu thầu ngày 22/04/2025 rằng trên e-GP đây là "Bảng số 02 (webform Hệ thống)". Gói thật ghi tên cột khác thì máy có thể không nhận ra bảng; vì
vậy có đường dán riêng. **Chưa có tệp nào do Microsoft Excel thật ghi** (thử với tệp do xlsxwriter 3.3.7, openpyxl 3.1.5 và chính phần mềm ghi). Danh sách nhân sự, xe máy "của công ty" trong bộ thử là do người viết phần mềm dựng. Chưa chạy trên iPad thật, e-GP
thật, Telegram thật.

### Kiểm thử

- Đơn vị: thêm 48 bài trong ba tệp `tests/nhan-su-thiet-bi-435.test.mjs` (21, phần lõi), `tests/nang-luc-excel-435.test.mjs` (11, hai trang Excel và lệnh xuất), `tests/chuong-3-nhan-su-435.test.mjs` (16: bóc hai bảng, ghép bảng dán, hai hàng mới và từng câu kết
  luận, bộ săn, màn hình, lưu cài đặt và sao lưu qua nguyên phần nền, trang Hôm nay, bản tin sáng).
- Hai danh sách kiểu doanh nghiệp do xlsxwriter và openpyxl ghi (`tests/fixtures/danh-sach-xlsxwriter.xlsx`, `danh-sach-openpyxl-nhan-su.xlsx`, dựng bằng `tests/fixtures/tao-danh-sach-thu.py`): tiêu đề lớn có ô gộp, dòng đánh số cột, ô ngày kiểu Excel, dòng
  tổng là công thức, dòng trống xen giữa, một trang hợp đồng có cột "Vị trí công trình".
- Thử phá mã: cố tình sửa sai 184 chỗ trong mã mới. 182 chỗ bị bài kiểm bắt; hai chỗ còn lại là mã bảo vệ hai lớp, sửa một lớp không đổi kết quả ("25 m³/h" không bị đọc thêm thành "25 m³"; mã của dòng trong tệp không được dùng). Ở lượt đầu lọt 13 trong 163
  chỗ; xét từng chỗ thì lộ ra ba lỗi thật ghi ở mục Sửa trong lúc làm (bảng thiết bị bị nối vào người cuối, ô có "hoặc" cho ra "Đủ", bảng đọc thiếu mà không nói), còn lại là thiếu bài kiểm và đã bổ sung.
- Chromium: `tools/test/nang-luc-excel.mjs` 29 bước (thêm phần C, 9 bước, về nhân sự, thiết bị, giấy tờ sắp hết hạn, bản tin Telegram giả) và `tools/test/ho-so-moi-thau.mjs` 18 bước (thêm 5 bước: hai hàng mới, chấm Đủ, Phải xem, Thiếu, bổ sung đủ, dán riêng hai
  bảng, bảng "các gói đã đọc đòi gì"); hai kịch bản đều có sẵn trong CI. Trên máy phát triển, cả 27 kịch bản Chromium của CI đều đạt.
- Nhân Safari: kịch bản cuối của `tools/test/safari-app.mjs` ("NHÂN SỰ CHỦ CHỐT, THIẾT BỊ THI CÔNG…"), 4 bước trên iPad và iPhone; thêm bài nâng cấp từ đúng tệp 4.34.0 đã phát hành. Kịch bản này bắt được hai lỗi giao diện: ô gõ tay dùng chữ 15 px, và các đường
  dẫn ở góc thẻ của trang Hôm nay chỉ cao 23 px (lỗi có từ trước; kịch bản "MÀN CẢM ỨNG" nay đo thêm trang Hôm nay và trang Hợp đồng tương tự). Trên máy phát triển: 57 kịch bản, 352 bước, đều đạt.
- Nâng cấp trên máy tính, chạy tay trên Chromium: đang dùng 4.34.0 có hai hợp đồng, hồ sơ năng lực kiểu cũ, một bộ săn "chỉ gói vừa sức" đã chạy và một gói đã đọc Chương III; chép đè 4.35.0 rồi nạp lại. 9/9 bước: không xin thêm quyền, hồ sơ năng lực cũ đúng
  từng khoá (không thêm khoá nào), bộ săn cũ không gửi lại tin "Đã bật tự tìm", gói đã đọc ở bản cũ hiện đúng và đọc lại thì có hai hàng mới, khai thêm người và máy không làm mất các ô cũ, 26 trang mở không lỗi.
- Hạn giấy tờ trong các kịch bản tính theo ngày chạy, để kịch bản không tự hỏng khi ngày ghi cứng trôi qua.
- Cả bộ đơn vị trên máy phát triển: 1.709 bài, 1.687 đạt, 22 bỏ qua, 0 hỏng, không lần nào gọi mạng; cũng vậy trên bản xuống dòng CRLF.
- CI trên `448b1f6`, commit được phát hành: 14/15 việc đạt, việc còn lại là một trong hai lượt App iOS bị huỷ sau 15 phút chờ mà chưa được GitHub cấp máy Mac, chưa chạy bước nào (lượt kia, cùng commit, đạt 5/5). Linux 1.687 đạt, 22 bỏ qua, cả ở lượt chạy lại trên bản xuống dòng CRLF; Windows 1.709 đạt,
  0 bỏ qua; Safari đầu-cuối 352/352 bước (57 kịch bản) ở cả hai lượt; Chromium chạy kịch bản năng lực bằng Excel 29/29 bước, hồ sơ mời thầu 18/18 bước, báo cáo đánh giá 36/36 bước ở cả hai lượt.

**Kênh ổn định của bản Safari:** 4.35.0 · bản dựng `015c853ff04f`.
- Tệp phát hành: 6.058.711 byte, SHA-256 `9988ad50…dc0f`. Đủ thông tin trong `safari/dist/phien-ban.json`.
- Đưa lên chiều 28/12/2026 giờ Việt Nam (khoảng 11 giờ 30 giờ UTC), sau khi CI đạt trên `448b1f6` như ghi ở trên. Mã dấu trang không đổi: máy đang dùng 4.34.0 chạm dấu trang là thấy hộp "Có bản mới 4.35.0".

## [4.34.0] — 2026-12-27

**Khai hợp đồng tương tự bằng Excel, tự tìm gói hợp năng lực mỗi ngày** (người dùng yêu cầu ngày 27/12/2026: "bây giờ mình phải kê khai thủ công vào như thế nào hay mình kê khai trên Excel rồi mình upload lên cho bạn được không / Rồi lúc đó bạn sẽ
tự tìm hằng ngày dựa vào các kê khai năng lực của mình để bạn gửi về cho mình lựa chọn các gói thầu phù hợp"). Tới bản 4.33.0, hợp đồng tương tự chỉ gõ tay được từng cái, mỗi hợp đồng năm trường.

### Thêm

- **Nạp bảng kê từ Excel** ở Năng lực công ty › Hợp đồng tương tự: chọn tệp `.xlsx` hoặc `.csv`, hoặc dán các dòng chép từ Excel. Không bắt theo mẫu: nhận cột theo **tên cột** ("Tên công trình", "Giá trị HĐ", "Tư cách tham gia", "Năm hoàn thành"…),
  dòng tiêu đề nằm ở đâu trong 40 dòng đầu cũng được, cột lạ bỏ qua và nói ra; dán không có tiêu đề thì đoán cột và nói là đang đoán (`lib/contracts-sheet.js`).
- **Bảng xem trước từng dòng trước khi ghi**: mỗi dòng là Đọc được, Cần xem lại (vẫn nạp, kèm điều cần xem) hoặc Bỏ qua (kèm lý do). Ba chỗ dễ đọc sai được chặn: đơn vị tiền (tiêu đề ghi tỷ, triệu thì nhân lên; không ghi mà số nào cũng nhỏ thì
  đoán, nói là đang đoán, kèm ô chọn lại), số kiểu Việt Nam (38.400.000.000 và "38,4 tỷ"), ngày kiểu Việt Nam (05/03/2023 là ngày 5 tháng 3). Dòng ví dụ, dòng tổng, dòng trống, dòng trùng được bỏ qua và có đếm.
- **Bảng kê làm theo kiểu hồ sơ năng lực vẫn đọc được.** Tiêu đề hai dòng có ô gộp ("Giá trị hợp đồng" trùm "Tổng giá trị" và "Phần nhà thầu thực hiện"; "Thời gian thực hiện" trùm "Khởi công" và "Hoàn thành") được ghép ô trên với ô dưới; cột chỉ ghi
  ngày bắt đầu không bao giờ bị lấy làm ngày hoàn thành. Dòng "Đơn vị tính: triệu đồng" ghi phía trên bảng là đơn vị của cột tiền khi tiêu đề cột không ghi (vẫn có ô chọn lại). Dòng đánh số cột "(1) (2) (3)", dòng tiêu đề lặp lại ở trang sau, dòng
  mục chia nhóm ("I. CÔNG TRÌNH THỦY LỢI", kể cả khi có số cộng của nhóm) được bỏ qua và có đếm. Ô thời gian ghi cả khoảng ("03/2022 - 11/2023", "2021-2022") lấy mốc cuối làm ngày hoàn thành; bảng không có cột ngày hoàn thành thì dùng cột
  "Thời gian thực hiện". Mỗi việc này được nói ra ở khung xem trước.
- **Hợp đồng đang thi công.** Ô thời gian ghi "Đang thi công", "2025 - nay" thì hợp đồng được ghi là đang làm; khung gõ tay có ô chọn **Đang thi công, chưa xong**; xuất ra Excel ghi đúng chữ đó và nạp lại vẫn đúng. Nạp lại bảng kê khi hợp đồng đã có
  ngày hoàn thành thì hợp đồng được nhận lại theo tên, không thành hai dòng.
- **Tệp mẫu** `Mau-ke-khai-hop-dong-tuong-tu.xlsx`: ba trang tính (Hợp đồng tương tự với 13 cột, hai dòng ví dụ, 200 dòng kẻ sẵn và danh sách chọn cho Loại, Cấp, Vai trò; Năng lực chung; Hướng dẫn). **Xuất danh sách ra Excel** ra tệp cùng dạng, sửa
  rồi nạp lại được; cũng là cách chép bảng kê giữa máy tính và iPad.
- **Bộ đọc tệp Excel chạy ngay trong trang** (`lib/xlsx-read.js`): giải nén deflate, đọc mục lục ZIP, kiểm mã CRC từng phần, bảng chuỗi dùng chung, ô ngày, ô gộp, trang ẩn, lịch 1904, `.csv` nhiều bảng mã. Giới hạn 8 MB, 5.000 dòng, 60 cột, 12 trang.
  Tệp `.xls` kiểu cũ, tệp có mật khẩu, tệp PDF đặt nhầm đuôi được gọi đúng tên và chỉ cách làm.
- **Hợp đồng tự khai ghi thêm được** chủ đầu tư, số hợp đồng, ngày ký, ngày hoàn thành, vai trò (độc lập, liên danh, thầu phụ), phần công ty mình làm, cấp công trình, hạng mục chính; thêm hai loại Hạ tầng kỹ thuật và Công nghiệp, điện. Trường
  nào không khai thì không có trong bản ghi: hợp đồng lưu từ bản trước giữ nguyên dạng (`lib/contracts.js`). Tối đa 500 hợp đồng.
- **Bảng "Sức của công ty theo bảng kê"**: theo từng loại việc (hồ chứa, đập, khoan phụt, kè, kênh mương, cống, trạm bơm, đường giao thông…), hợp đồng lớn nhất còn trong 5 năm, giá gói dự một mình được và mức sát ngưỡng. Liên danh tính theo phần
  mình làm; hợp đồng quá 5 năm và hợp đồng liên danh chưa khai phần mình được nói riêng (`lib/own-fit.js`). Con số chỉ lấy từ hợp đồng mà loại việc đó là việc chính (tên hợp đồng nói loại việc đó). Loại việc chỉ ghi ở ô Hạng mục chính
  của một hợp đồng khác việc chính (khoan phụt trong hợp đồng hồ chứa) thì dòng của nó nêu tên hợp đồng mà không ra con số, kèm câu chỉ cách khai để có số.
- **Mức hợp của một gói chưa đọc Chương III** (`fitOf`): vừa sức, sát ngưỡng, lớn hơn sức một mình (kèm "đi liên danh thì nhận được tới khoảng N% gói"), khác loại công trình, hợp đồng đã cũ, hoặc chưa đủ dữ liệu để kết luận. So đúng loại việc trước; loại
  việc của gói lấy theo tên gói trước, tên dự án sau; mốc 5 năm đếm lùi từ năm đóng thầu của gói; câu nào cũng kèm tên hợp đồng đem ra so. Gói đã đọc Chương III thì theo kết luận của hồ sơ.
- **Hợp đồng chưa xong không cho ra "vừa sức".** Hợp đồng ghi là đang thi công, hoặc ngày hoàn thành còn ở sau ngày đóng thầu của gói, thì tối đa đưa gói lên "sát ngưỡng", câu báo ghi "hợp đồng đó chưa xong". Bảng sức không ra con số từ hợp đồng chưa
  xong: loại việc mới chỉ có hợp đồng như vậy thì dòng của nó ghi "Mới có hợp đồng chưa xong: …". Khi so với Chương III đã đọc, hợp đồng đủ giá trị mà chưa xong chỉ là "phải xem thêm". Hợp đồng chỉ khai năm, không khai ngày, thì coi là đã xong.
- **Việc chính và hạng mục.** "Vừa sức" chỉ khi tên hợp đồng nói đúng loại việc của gói. Loại việc chỉ ghi ở ô Hạng mục chính thì dừng ở "sát ngưỡng", câu báo nói rõ việc chính của hợp đồng đó là gì và vì sao phải xem lại. Hồ chứa và đập coi là một
  loại việc. Tên có "khoan phụt", "chống thấm" là việc chuyên biệt: hồ, đập trong tên chỉ là nơi làm. Hồ, đập đứng sau một loại việc khác cũng chỉ là nơi làm: "Kè bảo vệ bờ hồ Xuân Hương" là kè, "Cống lấy nước hồ Cây Dầu" là cống, "Kênh chính hồ
  Tuyền Lâm" là kênh. Tên hợp đồng không nói loại việc nào thì ô Hạng mục chính là lời tả hợp đồng. Gói đã trúng trên e-GP xếp loại như một gói thầu, theo tên gói trước.
- **Bộ săn theo năng lực.** Khung "Tự tìm gói hợp năng lực mỗi ngày" rút các cụm để tìm từ tên và hạng mục chính của hợp đồng, điền sẵn tỉnh đã làm, và tạo tối đa ba bộ săn (bốn cụm mỗi bộ, lệch nhau 15 phút). Bộ săn theo từ gợi ý có thêm ô
  **Xét năng lực công ty** với ba lựa chọn: không xét, ghi mức hợp vào từng gói, chỉ báo gói vừa sức (`lib/hunts.js`, `lib/runtime-hunt.js`).
- **Tin Telegram** của bộ săn có một dòng mức hợp dưới mỗi gói chưa mở thầu, và một câu cuối tin nói máy đang lọc hay ghi gì, đã bỏ mấy gói và vì sao (lớn hơn sức, khác loại công trình, hợp đồng đã quá hạn tính) (`lib/telegram-cards.js`).
- **Trang Tìm theo từ gợi ý**: mỗi gói chưa mở thầu có một dòng mang nhãn Ước lượng. Gói đã mở thầu không có; gói đã đọc Chương III thì không lặp thêm ước lượng. Sửa bảng kê ở thẻ khác rồi quay lại thì dòng này đổi theo (`lib/packages-view.js`, `discover.js`).
- **So với Chương III đã đọc** (`lib/needs-fit.js`): hợp đồng đã khai cấp mà thấp hơn cấp hồ sơ đòi thì không tính và nói rõ là vì cấp; cấp bằng hoặc cao hơn thì tính và thôi nhắc đối chiếu cấp; hai công trình cấp thấp hơn liền kề đủ giá trị thì là
  "phải xem thêm", không kết luận là đủ; liên danh tự khai tính đúng phần mình làm.

### Đổi

- Bộ ghi Excel (`lib/xlsx.js`) có thêm danh sách thả xuống cho cột (chỉ là gợi ý, gõ chữ khác vẫn được; mục có dấu phẩy bị bỏ vì Excel lấy dấu phẩy ngăn mục), ô trống giữ kiểu của cột, và cho bỏ trang "Thông tin xuất". Các tệp Excel khác của phần mềm
  không đổi.
- Khai thêm hợp đồng thì gói từng bị bộ săn "chỉ gói vừa sức" bỏ được báo như gói mới ở lượt sau. Bật "chỉ gói vừa sức" là đổi tập gói nên bộ săn báo lại từ đầu; bật "ghi mức hợp" thì không. Bộ săn lưu từ bản trước giữ nguyên chữ ký, không gửi
  lại tin "Đã bật tự tìm".
- Nhóm công trình không còn nhận nhầm chữ đứng một mình nằm trong cụm khác nghĩa: "yêu cầu", "nhu cầu", "cầu thang" không phải cầu; "đường ống", "đường dây", "đường tràn xả lũ" không phải đường giao thông.

### Sửa trong lúc làm

- Hợp đồng tên bắt đầu bằng "Cống…" bị coi là dòng "Cộng" và bị bỏ qua, vì bỏ dấu ra hai chữ trùng nhau. Dòng tổng nay so đúng dấu. Lỗi do bài kiểm bắt được trước khi phát hành.
- Khung tự tìm vẽ lại cả ô đang gõ mỗi lần đổi giá trị, làm mất con trỏ khi bấm Tab. Lỗi do kịch bản gõ từng phím trên Chromium bắt được.
- Ước lượng ban đầu so cả nhóm thủy lợi (gói kè so với hợp đồng hồ chứa): đã đổi sang so đúng loại việc trước.
- Sửa một hợp đồng bằng ô gõ tay làm mất ghi chú của nó, vì trang không có ô Ghi chú mà lệnh lưu lại ghi đè cả bản ghi. Tới 4.33.0 chuyện này không lộ ra vì ghi chú chưa có đường nào để nhập; từ bản này ghi chú nạp được từ Excel. Đã thêm ô
  Ghi chú, và lệnh lưu giữ lại mọi trường mà trang không gửi. Lỗi do phép thử nâng cấp từ 4.33.0 bắt được.
- Hợp đồng hồ chứa 18,65 tỷ ghi "khoan phụt chống thấm" ở ô Hạng mục chính từng được đem cả giá trị ra so với gói khoan phụt 12,2 tỷ và báo "vừa sức, bằng 152% giá gói"; bảng sức cũng ghi công ty dự một mình được gói khoan phụt tới 37,3 tỷ. Đó là
  nói quá: bảng kê không ghi phần khoan phụt bao nhiêu tiền, và hồ sơ có nơi chỉ tính riêng phần việc tương tự. Nay gói đó là "sát ngưỡng" kèm lý do, bảng sức không ra con số cho dòng khoan phụt. Cũng vì vậy, gói kênh công ty đã trúng trong một
  dự án hồ chứa không còn được tính là hợp đồng hồ chứa. Thấy khi đọc lại tin mẫu trước lúc phát hành.
- Chữ "hồ" trong "Kè bảo vệ bờ hồ…", "Cống lấy nước hồ…", "Kênh chính hồ…" từng làm gói và hợp đồng đó bị coi là việc hồ chứa: gói cống lấy nước 7,9 tỷ được báo "vừa sức" nhờ hợp đồng hồ chứa, và một hợp đồng kè bờ hồ sẽ được đem ra so với gói
  hồ chứa. Nay hồ, đập đứng sau một loại việc khác chỉ là nơi làm.
- Phần gợi ý cụm để tự tìm đọc chữ theo cách riêng, không dùng chung quy tắc với phần chấm gói: hợp đồng "Sửa chữa đường tràn xả lũ hồ…" sinh ra cụm "đường giao thông", hợp đồng "Kè bảo vệ bờ hồ…" sinh ra cụm "hồ chứa". Nay hai phần xếp loại việc
  bằng cùng một hàm.
- Trên trang Hợp đồng tương tự, nhãn dài (“Thành viên liên danh”, “đường giao thông · 1”) bị gãy làm hai mảnh ở cuối dòng, và số tiền rớt chữ “tỷ” xuống dòng dưới. Nay nhãn và số tiền đi liền một khối. Thấy khi soát ảnh chụp cho trang hướng dẫn.
- Thử năm kiểu bảng kê nhà thầu hay làm, trước lúc phát hành, thấy bộ nhận bảng kê đọc thiếu. Tiêu đề hai dòng có ô gộp: mất cột "Hoàn thành" và cột "Phần nhà thầu thực hiện", nên hợp đồng liên danh bị tính cả giá trị và hợp đồng nào cũng thiếu năm.
  Dòng mục có số cộng của nhóm bị nạp thành một hợp đồng mang đúng số cộng đó. Cột "Thời gian thực hiện" ghi khoảng không được dùng, nên hợp đồng cũ vẫn được tính như còn trong hạn. Dòng đánh số cột hiện thành một dòng lỗi ba câu. Nay cả năm kiểu
  đọc đúng (mục Thêm).
- Hợp đồng đang thi công, hoặc ghi ngày hoàn thành ở tương lai, từng được tính như đã xong: bảng sức ra con số từ nó và gói được báo "vừa sức". Bảng kê thật thường là "hợp đồng đã và đang thực hiện", và hợp đồng đang làm hay là hợp đồng lớn nhất,
  nên đây là chỗ nói quá dễ gặp. Nay hợp đồng chưa xong chỉ cho tới "sát ngưỡng".
- Trạng thái "đang thi công" rơi mất trên đường từ danh sách hợp đồng sang phép tính (`lib/runtime-needs.js` chép từng trường một), nên quy tắc trên chạy đúng trong bài kiểm đơn vị mà không có tác dụng trong phần mềm. Bước thử trên Chromium bắt
  được; đã thêm bài kiểm chạy nguyên phần nền cho đường đi đó.

### An toàn

- **Không thêm quyền nào.** Tệp Excel được đọc ngay trong trang, trên máy người dùng; phần mềm không gửi tệp hay nội dung tệp đi đâu. Phần nền chỉ nhận các dòng đã đọc, soát lại từng dòng rồi mới ghi.
- Tệp người dùng nạp là dữ liệu không đáng tin: mọi phần giải nén đều có giới hạn cỡ và kiểm mã CRC; chữ từ tệp đi vào trang và vào tin Telegram đều được thoát ký tự. Mã của dòng trong tệp không được dùng, nên một tệp không ghi đè được hợp đồng khác.
- Lệnh nạp không bao giờ xoá sạch danh sách vì một tệp rỗng hay hỏng, kể cả khi chọn "Thay cả danh sách". Đang ở chế độ chỉ xem thì lệnh nạp bị chặn.
- Trang Chính sách bảo mật ghi việc đọc tệp trên máy, và việc tin Telegram của bộ săn theo năng lực có ghi tên, giá trị của hợp đồng đem ra so.

### Cần biết

- **Mức hợp là ước lượng, không phải kết luận.** Hai ngưỡng 50% và 40% lấy theo lời Báo Đấu thầu trích ghi chú (13) của Mẫu số 3A kèm Thông tư 79/2025/TT-BTC (mục Trao đổi nghiệp vụ ngày 27/5/2026 và 25/8/2026). **Bản gốc thông tư chưa được đối chiếu.**
  Phần mềm so với giá gói thầu, là số lớn hơn "giá trị phần xây lắp", nên ước lượng nghiêng về thận trọng. Hai ngưỡng để một chỗ (`FIT_FULL`, `FIT_NEAR`), đổi là đổi hết.
- **Bộ săn chỉ chạy khi máy đang mở**: máy tính có Chrome đang chạy, hoặc iPad đang mở Cùi Bắp trong Safari. Lỡ giờ thì chạy bù khi mở lại. Mỗi máy giữ bảng kê riêng.
- Loại việc nhận theo chữ trong tên. Tên gói và tên dự án đều ghi chung chung thì phần mềm nói là chưa rõ, không chấm bừa.
- Phần mềm không biết từng hạng mục trong một hợp đồng đáng bao nhiêu tiền. Hợp đồng nhiều hạng mục chỉ được tính trọn giá trị cho việc chính ghi ở tên hợp đồng; muốn tính riêng một phần việc thì khai thêm một dòng cho phần đó.
- Phần mềm không biết hợp đồng đang thi công đã làm được bao nhiêu phần trăm. Hồ sơ nào cho tính hợp đồng đã xong phần lớn thì người dùng tự cân nhắc: gói đó được ghi "sát ngưỡng", không bị bỏ.
- Bảng kê có tiêu đề ba dòng trở lên, hoặc tên cột viết tắt lạ, có thể không nhận đủ cột. Khung xem trước ghi rõ nhận được cột nào và cột nào không dùng.
- Mốc 5 năm là mức rộng hay gặp; mẫu hồ sơ để chủ đầu tư tự ghi mốc.

### Chưa có bằng chứng trên hệ thống thật

**Chưa có tệp nào do Microsoft Excel thật ghi được đem thử** (máy phát triển không có Excel): bộ đọc được thử với tệp do LibreOffice 24.2 ghi, năm tệp do hai thư viện ghi Excel khác ghi (xlsxwriter 3.3.7, ghi rất giống Microsoft Excel, và openpyxl 3.1.5), tệp do
chính phần mềm ghi, và các kiểu Excel hay ghi được dựng tay. Các kiểu bảng kê "nhà thầu hay làm" là do người viết phần mềm dựng theo hiểu biết của mình, chưa phải bảng kê thật của một công ty nào. Phần bộ săn mới chạy với e-GP giả và
Telegram giả. Chưa chạy trên iPad thật.

### Kiểm thử

- Đơn vị: thêm 77 bài trong ba tệp `tests/doc-excel-434.test.mjs` (15), `tests/bang-ke-excel-434.test.mjs` (35), `tests/vua-suc-434.test.mjs` (27, trong đó bảy bài chạy nguyên phần nền với e-GP giả và Telegram giả).
- Năm bảng kê kiểu doanh nghiệp do xlsxwriter và openpyxl ghi (`tests/fixtures/bang-ke-xlsxwriter*.xlsx`, `bang-ke-openpyxl-*.xlsx`, dựng bằng `tests/fixtures/tao-bang-ke-thu.py`): tiêu đề dưới hai dòng gộp ô, tiêu đề hai dòng có ô gộp ngang và gộp dọc, dòng
  "Đơn vị tính", dòng đánh số cột, dòng mục có số cộng, chữ nhiều kiểu trong một ô, ô phần trăm, ô ngày, lịch 1904, đơn vị tỷ và triệu đồng, cột ghi khoảng thời gian, hợp đồng đang thi công, dòng tổng là công thức, trang ẩn. Ba bảng đầu phần mềm đọc
  đúng ngay lần chạy đầu; hai bảng sau là hai bảng làm lộ ra các chỗ đọc thiếu ghi ở mục Sửa trong lúc làm.
- Bộ giải nén: 9.600 lượt nén bằng zlib rồi giải nén bằng bộ đọc của phần mềm, không lượt nào sai; 3.000 tệp cố tình làm hỏng đều bị từ chối hoặc bị mã CRC bắt.
- Thử phá mã: cố tình sửa sai 134 chỗ trong mã mới, cả 134 chỗ bị bài kiểm bắt. Ba chỗ lọt ở các lượt đầu (gói rất lớn chọn nhầm hợp đồng làm mốc tính phần liên danh; bỏ quy tắc "khoan phụt là việc chuyên biệt" mà không bài nào hay; hợp đồng chưa xong
  khác loại việc bị đem ra như thể đúng loại việc) đã được bịt bằng bài kiểm thêm.
- Chromium: `tools/test/nang-luc-excel.mjs`, 20 bước (khai bằng Excel 11, sức của công ty và bộ săn 8, cửa sổ hẹp 1), có trong CI. Bước thứ 11 nạp bảng kê có ô gộp do xlsxwriter ghi rồi sửa hợp đồng đang thi công bằng ô gõ tay; chính bước này bắt được lỗi
  trạng thái đang thi công rơi mất trên đường sang phép tính.
- Nhân Safari: kịch bản số 55 của `tools/test/safari-app.mjs`, 3 bước trên iPad và iPhone (chọn tệp, tải tệp mẫu, xem trước bảng kê có ô gộp, tạo bộ săn, đọc tin Telegram giả, dán, tệp sai kiểu, gõ tay); thêm kịch bản nâng cấp từ đúng tệp 4.33.0 đã phát hành.
- Nâng cấp trên máy tính, chạy tay trên Chromium 158: đang dùng 4.33.0 có hai hợp đồng gõ tay và một bộ săn đã chạy, chép đè 4.34.0 rồi nạp lại. 8/8 bước: không xin thêm quyền, dữ liệu cũ đúng từng trường, bộ săn cũ không gửi lại tin "Đã bật tự
  tìm", bảng sức của công ty tính ngay trên hợp đồng cũ, 26 trang mở không lỗi.
- Ngày trong bảng kê thử tính theo năm hiện tại, để kịch bản không tự hỏng khi các hợp đồng thử hết hạn 5 năm.
- CI trên `e8ef7ad`, commit được phát hành: 15/15 việc đạt. Linux 1.639 đạt, 22 bỏ qua, cả ở lượt chạy lại trên bản xuống dòng CRLF; Windows 1.661 đạt, 0 bỏ qua; Safari đầu-cuối 340/340 bước (55 kịch bản) ở cả hai lượt; Chromium chạy kịch bản khai
  năng lực bằng Excel 20/20 bước ở cả hai lượt; App iOS 5/5.
- Lượt CI liền trước, trên `6d6793d` (trước khi thêm phần bảng kê kiểu hồ sơ năng lực và hợp đồng đang thi công), cũng 15/15 việc đạt.

**Kênh ổn định của bản Safari:** 4.34.0 · bản dựng `4eff10eb24fb`.
- Tệp phát hành: 5.926.296 byte, SHA-256 `50e2e932…b809`. Đủ thông tin trong `safari/dist/phien-ban.json`.
- Đưa lên chiều 27/12/2026 giờ Việt Nam (khoảng 10 giờ 30 giờ UTC), sau khi CI đạt trên `e8ef7ad` như ghi ở trên. Mã dấu trang không đổi: máy đang dùng 4.33.0 chạm dấu trang là thấy hộp "Có bản mới 4.34.0".

## [4.33.0] — 2026-12-27

**Gửi tệp báo cáo đánh giá vào Telegram** (người dùng yêu cầu ngày 27/12/2026: "có, bạn làm thêm gửi tệp báo cáo vào Telegram nhé", sau khi được hỏi rõ rằng việc này phải thêm cho tiện ích một quyền đọc tệp từ Agent của e-GP).

### Thêm

- **Nút "Gửi tệp Telegram"** trên thẻ gói đã tải báo cáo, ở trang Tìm theo từ gợi ý. Bấm là phần mềm đọc từng tệp của trang kết quả từ Agent rồi gửi vào Telegram đã nối: báo cáo đánh giá trước, quyết định phê duyệt sau. Dòng báo trong thẻ
  cho thấy đang tới tệp nào, nặng bao nhiêu. Xong thì nút thành **Đã gửi Telegram**; bấm vào lần đầu chỉ nhắc đã gửi lúc nào, bấm lần nữa mới gửi lại, để lỡ tay không thành gửi trùng (lần bấm thứ hai tới trong vòng 1,2 giây sau lời nhắc, tức bấm đúp theo thói quen, bị bỏ qua). Công tắc gửi tự động của Telegram đang tắt vẫn gửi,
  vì đây là người dùng tự bấm (`lib/reports-panel.js`, `lib/runtime-reports.js`).
- **Ô "Tải báo cáo xong thì gửi luôn tệp vào Telegram"** dưới hàng nút phía trên danh sách, nhớ qua các lần mở. Đánh dấu rồi thì tải gói nào gửi gói đó. Tải cả loạt: gói nào tải xong thì gửi xong mới sang gói sau; Telegram hỏng giữa
  chừng thì thôi gửi, các gói còn lại vẫn tải về máy, câu tổng kết ghi rõ bao nhiêu gói đã gửi, bao nhiêu gói mới chỉ tải. Chưa nối Telegram mà đánh dấu thì vẫn nhớ, và nói là còn thiếu gì.
- **Nhắn cho bot.** Lệnh mới `/baocao IB…` (viết thường cũng hiểu: "báo cáo đánh giá IB…", "gửi báo cáo IB…"), và hàng nút **📄** kèm số dưới các gói đã có kết quả trong câu trả lời của bot. Máy tính đang nghe tìm gói theo mã, tải tệp về
  thư mục HoSo, gửi tệp vào đúng cuộc trò chuyện đã hỏi (trong nhóm thì trả lời đúng tin đó), rồi báo xong kèm chỗ lưu trên máy. Gói chưa có kết quả thì nói gói đang ở bước nào; không thấy mã thì nói vậy (`lib/runtime-bot.js`, `lib/bot-ask.js`).
- **Trên iPad, iPhone**, chạm Báo cáo đánh giá thì dòng báo có sẵn lệnh `/baocao IB…` của đúng gói đó và nút **Chép lệnh**. iPad không có nút gửi tệp và không có ô "tải xong gửi luôn", vì nó không lấy được tệp.
- **Chú thích đi kèm mỗi tệp**: loại tệp, mã thông báo mời thầu, thứ tự tệp, tên gói (tên dự án khi tên gói chung chung), chủ đầu tư, đơn vị trúng và giá trúng. Tên tệp mở đầu bằng mã gói và giữ phần đuôi dù tên dài, để iPad biết mở
  bằng gì.
- **Bộ đọc tệp từ Agent** (`lib/agent-file.js`): hỏi đúng địa chỉ trang e-GP vẫn gọi, đọc theo từng khúc, phân biệt Agent tắt, Agent từ chối, Agent chỉ sang địa chỉ khác, mã tệp cũ, trang báo lỗi thay cho tệp, tệp quá cỡ, chậm quá hạn, đứt giữa chừng.

### Đổi

- **Việc gửi chạy ở nền, lệnh của trang được trả lời ngay.** Chrome cắt một lệnh chạy quá 5 phút, mà một tệp vài chục MB trên đường truyền chậm có thể lâu hơn. Trang hỏi tiến độ mỗi giây rưỡi; đóng trang thì việc gửi vẫn chạy tới khi
  xong. Mỗi lúc gửi một gói; việc đọc tệp từ Agent xếp chung hàng với việc tải, để Agent không bị hỏi hai việc một lúc.
- **Nhịp giữ phần nền thức trong lúc gửi.** Đo trên Chromium 158: không có nhịp thì Chrome tắt phần nền ở giây thứ 30, lượt gửi đứt giữa chừng; gọi một lệnh nhẹ của tiện ích mỗi 10 giây thì lượt chờ 100 giây và lượt gửi 150 giây đều đi
  trọn (`background.js`).
- Hàm gửi một tệp vào Telegram nhận hạn chờ theo cỡ tệp (120 giây, cộng một giây cho mỗi 100 KB, không quá 10 phút); bị bảo gửi chậm lại tới 30 giây thì chờ rồi gửi lại; hết hạn thì nói là đường lên chậm chứ không đổ cho đứt mạng; Telegram
  chê tệp quá nặng thì nói đúng chuyện đó (`lib/runtime-telegram.js`).
- Bộ tải bằng Chrome có thêm chế độ "không có ai ở máy" cho lệnh đến từ Telegram: Chrome hỏi chỗ lưu thì huỷ lượt tải ngay, không chờ hai phút và không để hộp Lưu treo trên màn hình; tệp vẫn được gửi vào Telegram, và câu trả lời nói rõ
  là chưa lưu được vào máy tính (`lib/chrome-agent.js`).

### An toàn

- **Thêm đúng một quyền:** `http://localhost:1234/*`, cổng của Agent trên chính máy người dùng. Quyền này có trong bản gốc 4.2.0, được bỏ khi chuyển sang cầu nối, nay trở lại với sự đồng ý của người dùng. Ba bài kiểm khoá danh sách quyền
  được sửa cho khớp và ghi rõ lý do; một bài mới dò cả mã nguồn, chỉ cho phép đúng địa chỉ này. Trang Chính sách bảo mật ghi việc đọc tệp, việc gửi tệp và quyền mới.
- Chỉ `lib/agent-file.js` đọc nội dung tệp của Agent, bằng một lệnh GET tới đúng một đường dẫn, không gửi cookie, không theo chuyển hướng (Agent chỉ sang địa chỉ khác thì dừng và nói đúng chuyện đó, không gọi nhầm là Agent chưa chạy). Đo trên Chromium 158 và kiểm lại ở mỗi lần chạy kịch bản: yêu cầu này không mang đầu trang Origin
  hay Referer, giống lượt tải thường của Chrome.
- Chỉ đọc khi người dùng bấm gửi, đã đánh dấu "tải xong gửi luôn", hoặc tự nhắn lệnh cho bot. Nội dung tệp chỉ nằm trong bộ nhớ trong lúc gửi, không ghi vào kho của tiện ích.
- Tệp quá cỡ thì không nuốt vào bộ nhớ: Agent báo trước cỡ tệp thì không đọc byte nào, không báo thì dừng đọc ngay khi vượt mức.
- Đang khoá chỉnh sửa thì không gửi. Bot chỉ nghe lệnh từ cuộc trò chuyện riêng và nhóm đã khai; lệnh quá 12 giờ thì bỏ; máy khởi động lại giữa chừng hai lần thì thôi và báo lại, không làm kẹt các câu hỏi sau.
- Vẫn như trước: không gọi API của e-GP để lấy tệp, không giả phiên đăng nhập, không viết phần mềm đóng giả Agent.

### Cần biết

- **Tệp trên 49 triệu byte không gửi.** Bot API của Telegram nhận tệp "tới 50 MB"; tài liệu không nói rõ đó là 50 triệu byte hay 50 × 1.024 × 1.024, nên phần mềm dừng ở 49 triệu byte cho chắc lọt. Mức thật chưa đo trên Telegram. Gặp tệp như vậy
  phần mềm bỏ qua tệp đó, gửi các tệp còn lại, và chỉ sang thư mục HoSo hoặc thư mục đám mây của bản 4.32.0.
- **Mỗi tệp bị lấy từ e-GP hai lần** (Chrome tải về đĩa, rồi phần mềm đọc để gửi), vì Chrome không cho tiện ích đọc lại tệp nó vừa tải.
- **Vẫn phải có máy tính đang bật.** iPad không lấy được tệp của e-GP; nó chỉ nhận tệp qua Telegram sau khi máy tính gửi.
- Trình duyệt gửi biểu mẫu thì đổi dấu xuống dòng trong chú thích thành CRLF. Telegram thật hiện chú thích đó thế nào thì chưa xem được.
- Cỡ tệp trong các câu báo tính theo MB thập phân (như cách Telegram nêu giới hạn), tệp dưới 0,1 MB thì ghi theo KB.

### Chưa có bằng chứng trên hệ thống thật

Phần gửi mới chạy với **Agent giả** và **Telegram giả**. Ba điều chưa có bằng chứng: Agent thật có chịu đưa tệp cho một yêu cầu đọc từ phần nền của tiện ích hay không (yêu cầu này không mang Origin, Referer, đã đo; lượt tải của Chrome ở
bản 4.32.0 cũng vậy và cũng chưa được thử với Agent thật); Telegram thật nhận tệp tới cỡ nào; mạng của người dùng có tới được Telegram hay không. Agent từ chối thì câu báo ghi rõ mã HTTP, và đường dự phòng là để cầu nối riêng đọc tệp đã
tải trên đĩa.

### Kiểm thử

- Đơn vị và tích hợp: 1.562 đạt, 0 hỏng (22 bỏ qua, chỉ chạy trên Windows); không bài nào gọi mạng. Có 32 bài mới: 22 bài cho bộ đọc tệp từ Agent, hàm gửi một tệp, việc gửi ở nền, ô "tải xong gửi luôn", bộ tải khi không có ai ở
  máy và phần giao diện; 10 bài cho lệnh `/baocao` và nút 📄 của bot.
- Thử phá mã: sửa sai 47 chỗ trong mã mới, cả 47 đều bị bài kiểm bắt.
- Chromium: kịch bản "Báo cáo đánh giá" nay 36 bước, đạt cả 36 (bản 4.32.0 có 21). Phần E mới, 12 bước qua Playwright với Telegram giả: chưa nối thì chỉ sang Cấu hình; hai tệp tới đúng chat, đúng tên, đúng nội dung (so mã băm),
  kèm chú thích; Agent giả thấy hai lượt đọc không có Origin, không có Referer; ô "tải xong gửi luôn" còn nguyên sau khi mở lại trang; Telegram nhận chậm thì lệnh gửi vẫn được trả lời trong vài mili giây và thẻ hiện đang gửi tệp
  nào; mạng chặn Telegram; tệp 60 MB có và không báo trước cỡ; Agent tắt lúc gửi; Agent chỉ sang địa chỉ khác; tải cả loạt kèm gửi; nhắn `/baocao` và bấm 📄; rời hết các trang giữa lượt gửi; bấm đúp vào nút của gói đã gửi không thành gửi trùng; cửa sổ hẹp 400 px. 26 kịch bản cũ
  chạy lại đủ.
- **Nhịp giữ thức được thử trên Chrome mở thẳng** (phần F mới, 3 bước). Lần thử phá đầu lộ ra một lỗ hổng của chính bài kiểm: bỏ hẳn nhịp giữ thức khỏi `background.js` mà bước "Telegram 40 giây mới nhận xong" khi đó nằm ở phần E
  vẫn đạt, vì công cụ điều khiển gắn bộ gỡ lỗi vào phần nền, và phần nền đang bị gỡ lỗi thì Chrome không bao giờ tắt. Phần F mở Chrome thẳng, chỉ nối vào một trang, và biết phần nền còn sống hay không qua danh sách đích của cổng gỡ
  lỗi. Trên Chromium 158: để yên thì Chrome tắt phần nền sau 31 giây; một lượt gửi 45 giây khi không còn trang nào của phần mềm mở vẫn đi trọn, phần nền sống ở cả 18 lần xem; bật "Nhận câu hỏi từ Telegram", để yên 40 giây rồi nhắn
  `/baocao IB…` thì máy vẫn nghe, tìm gói theo mã, tải, gửi và báo xong. Đối chứng: bỏ nhịp giữ thức thì Chrome tắt phần nền ở khoảng giây 27 của lượt gửi và bước này hỏng.
- Safari đầu-cuối: 329/329 bước (53 kịch bản) ở cả hai lượt CI, gồm bước mới trên iPad (dòng báo ghi sẵn lệnh `/baocao IB…` kèm nút Chép lệnh, không có nút gửi tệp, không có ô "tải xong gửi luôn") và kịch bản nâng cấp từ
  đúng tệp 4.32.0 đã phát hành. Trước khi đẩy, 16 kịch bản (111 bước) đã chạy đạt trên máy phát triển.
- Bản máy tính, thử trên Chromium thật: đang dùng 4.32.0 có sẵn dữ liệu, đã nối Telegram, đã tải báo cáo của một gói; chép đè 4.33.0 rồi bấm nạp lại ở `chrome://extensions`: 8/8 bước đạt. Tiện ích lên đúng 4.33.0, vẫn bật, Chrome
  không hỏi gì, quyền với cổng của Agent có hiệu lực ngay; 26 khoá dữ liệu giữ nguyên; gói tải bằng bản cũ có ngay nút **Gửi tệp Telegram** và gửi được; 26 trang mở không lỗi.
- Một chỗ sửa sau khi soát lại mã, trước khi phát hành: bộ đọc tệp từng để `redirect: 'error'`, nên nếu Agent thật trả lời bằng chuyển hướng thì người dùng sẽ thấy câu "Agent chưa chạy", bị chỉ sai chỗ. Nay dùng
  `redirect: 'manual'`: vẫn không đi theo, và nói đúng là Agent chỉ sang địa chỉ khác. Kiểm bằng bài đơn vị và một bước trên Chromium thật, với Agent giả trả 302.
- CI trên `1724c6c`, commit được phát hành: 15/15 việc đạt, lần này cả App iOS. Linux 1.562 đạt, 22 bỏ qua; Windows 1.584 đạt, 0 bỏ qua; Chromium 130 chạy kịch bản báo cáo đánh giá 36/36 bước ở cả hai lượt, phần F (Chrome mở
  thẳng) cho cùng kết quả như trên máy phát triển: để yên thì Chrome tắt phần nền sau khoảng 31 giây, trong lượt gửi 45 giây thì phần nền sống ở cả 18 lần xem; Safari như trên.
- Lượt CI liền trước, trên `d852d8f`, hỏng ở việc Windows và ở bước chạy lại bộ kiểm trên bản xuống dòng CRLF của việc Linux, cả hai lượt, đều vì một bài: bài kiểm chặn bấm đúp đọc mã nguồn bằng một mẫu có ký tự xuống dòng kiểu
  Linux nên không khớp trên bản CRLF. Lỗi nằm ở bài kiểm, không ở mã chạy. `1724c6c` sửa bài kiểm; trước khi đẩy đã chạy cả bộ trên một bản chép đổi sang CRLF ở máy phát triển: 1.562 đạt.

**Kênh ổn định của bản Safari:** 4.33.0 · bản dựng `62b4dd70a76f`.
- Tệp phát hành: 5.755.447 byte, SHA-256 `611ddd73…48b7`. Đủ thông tin trong `safari/dist/phien-ban.json`.
- Đưa lên trưa 27/12/2026 giờ Việt Nam (5 giờ 40 giờ UTC), sau khi CI đạt trên `1724c6c` như ghi ở trên. Mã dấu trang không đổi: máy đang dùng 4.32.0 chạm dấu trang là thấy hộp "Có bản mới 4.33.0".

## [4.32.0] — 2026-12-27

**Tải báo cáo đánh giá về máy tính, xem trên iPad qua thư mục đám mây** (người dùng yêu cầu ngày 27/12/2026: "mục đích của mình là tải được các biên bản kết quả để mình gửi xem và rút kinh nghiệm về lập hồ sơ dự thầu do trong các kết
quả đều có nguyên nhân rớt thầu do không đạt… bạn hãy viết cho mình để mình tải trên máy tính cũng được và gửi trên đám mây cho mình").

### Thêm

- **Nút "Báo cáo đánh giá"** trên thẻ gói đã có kết quả, ở trang Tìm theo từ gợi ý. Bấm là phần mềm mở trang kết quả của gói trên e-GP ở một tab nền, chờ trang tự nạp danh sách tệp, tải quyết định phê duyệt và báo cáo đánh
  giá về máy rồi đóng tab. Dòng báo nằm ngay trong thẻ vừa bấm, ghi số tệp và thư mục đã lưu. Nút đổi thành **Đã tải báo cáo** (bấm lần nữa là mở thư mục, trỏ sẵn vào tệp), **Đã tải quyết định** (gói chủ đầu tư chỉ đăng quyết
  định) hoặc **Tải lại báo cáo** (lần trước còn tệp chưa tải được). Tệp đã bị xoá hay dời đi thì bấm là tải lại. Gói nào người dùng đã tự mở trang kết quả trên e-GP thì
  phần mềm đã ghi được danh sách tệp, bấm nút là tải ngay, không mở thêm trang nào; câu báo "e-GP chưa trả lời" chỉ luôn cách này (`lib/reports-panel.js`, `lib/runtime-reports.js`, `lib/handlers/reports.js`).
- **Tải cả loạt.** Nút **Tải báo cáo đánh giá (… gói)** ở hàng nút phía trên danh sách tải lần lượt các gói đã có kết quả đang hiện mà chưa tải, mỗi lần bấm tối đa 20 gói; bấm lại là dừng sau gói đang tải. Agent chưa chạy, phần mềm
  đang khoá hoặc e-GP đổi cấu trúc thì dừng ngay ở gói đầu; e-GP không trả lời ba gói liền cũng dừng. Câu báo cuối loạt đếm gói có báo cáo, gói chỉ có quyết định, gói trang kết quả chưa đăng tệp.
- **Không cần cầu nối riêng nữa.** Máy chưa cài cầu nối thì phần mềm nhờ chính Chrome tải từ Agent của e-GP (`chrome.downloads`, đúng địa chỉ `localhost:1234` mà trang e-GP vẫn gọi khi người dùng bấm tên tệp); máy đã cài cầu nối thì
  vẫn dùng cầu nối, vì cầu nối soát được chữ ký đầu tệp. Hai đường lưu về cùng một thư mục `Tải xuống › GiaoSuCuiBap › HoSo`. Nút **E-HSMT** ở trang Tìm gói thầu cũng được lợi theo; nút **Tải hồ sơ** ở trang Nhà thầu trúng thầu nay dùng
  chung lệnh tải báo cáo, nên gói tải ở đó cũng vào sổ và bảng kê (`lib/chrome-agent.js`, `winners.js`).
- **Bảng kê** `00 Danh sách báo cáo đã tải.xlsx` nằm cạnh các tệp, viết lại sau mỗi lần tải (cả loạt thì một lần ở cuối): ngày tải, mã, tên gói, chủ đầu tư, đơn vị trúng, giá trúng, ngày có kết quả, tên tệp, đường dẫn trang kết quả.
  Sổ giữ 400 gói gần nhất.
- **Hộp "Xem trên iPad"** ghi thư mục thật trên máy và ba cách đưa lên đám mây. Kèm thư mục `dam-may/` trong gói cài: bấm đúp `NOI-THU-MUC-DAM-MAY.bat` là thư mục `HoSo` dời vào iCloud Drive, OneDrive hoặc Dropbox và để lại một lối
  tắt ở chỗ cũ, tệp tự lên đám mây mà phần mềm không phải gửi đi đâu. Google Drive thì dùng chính mục "Thư mục trên máy tính của bạn" của nó, không cần tập lệnh.
- **Trên iPad, iPhone** nút vẫn có: chạm thì nói rõ phải tải trên máy tính rồi xem qua thư mục đám mây, và mở hộp chỉ cách làm. Không mở trang nào, không có nút tải cả loạt.

### Sửa

- **Báo cáo đánh giá nhận theo trường e-GP chở nó, không theo tên tệp.** Trước đây tệp chỉ được gọi là báo cáo đánh giá khi tên có chữ "BCDG", "bao cao danh gia"…; chủ đầu tư đặt tên `scan0012.pdf` thì thành "Tệp khác". Ngược lại
  tệp hồ sơ mời thầu tên "Chương III - Tiêu chuẩn đánh giá E-HSDT.pdf" lại bị gọi là báo cáo đánh giá. Nay tệp nằm trong trường `evalReportFileInfo` là báo cáo, trong `decisionFile…` là quyết định, và mọi tệp của câu trả lời kết quả
  mang dấu riêng để không lẫn với tệp hồ sơ mời thầu của cùng gói (`lib/attachments.js`).
- Trang Chẩn đoán không còn báo máy chưa cài cầu nối như một lỗi.
- Bỏ hàm soát lượt tải cũ ở nền, không còn ai gọi từ khi có cầu nối.

### An toàn

- Không thêm quyền nào: `chrome.downloads` không cần quyền với `localhost`, và phần mềm không đọc nội dung tệp. Chỉ gọi đúng một địa chỉ của Agent, đúng địa chỉ trang e-GP vẫn gọi; không gọi API của e-GP để lấy tệp, không giả phiên
  đăng nhập, không viết phần mềm đóng giả Agent.
- Chỉ tải khi người dùng bấm. Mỗi lúc chỉ một tab nền; tab luôn được đóng, kể cả khi e-GP không trả lời.
- Agent trả một trang báo lỗi thay cho tệp (kiểu nội dung là chữ, hoặc dưới 200 byte) thì xoá ngay và báo, không để lại một tệp PDF hỏng. Lượt tải hỏng không để lại dòng lỗi trong danh sách tải xuống của Chrome.
- Tập lệnh `dam-may` không có lệnh xoá đệ quy nào: không xoá tệp, tệp trùng tên thì giữ cả hai, gặp tình huống lạ (thư mục đang là lối tắt tới chỗ khác, đang là một tệp, thư mục đám mây không có) thì dừng chứ không đoán.

### Cần biết

- **iPad, iPhone không tải thẳng được.** e-GP không phát tệp qua máy chủ web; tệp chỉ lấy được qua phần mềm Agent chạy trên Windows. Người dùng đã hỏi có cài Agent lên iPad hay viết phần mềm thay Agent được không: không cài được,
  và phần mềm này không đóng giả Agent trước máy chủ của Nhà nước.
- Máy tính chỉ cần bật lúc bấm tải và tới khi đồng bộ xong.
- **Chrome đang bật "Hỏi vị trí lưu từng tệp trước khi tải xuống"** thì mỗi tệp bật một hộp Lưu, dù phần mềm đã xin lưu thẳng (đo trên Chromium 158: lượt tải nhận đủ byte rồi đứng chờ, chưa có tên tệp đích). Phần mềm không tắt hộp đó
  được. Nó nhận ra tình huống này (đang tải mà quá 2 giây chưa có tên tệp đích), chờ người dùng bấm Lưu, rồi ghi thêm vào dòng báo cách tắt kèm nút **Mở cài đặt tải xuống**. Bấm Huỷ thì nói đúng là đã bấm Huỷ và không bật hộp cho
  tệp sau. Tải cả loạt dừng ở gói đầu, vì cả loạt sẽ là hàng chục hộp Lưu. Trước khi sửa, trường hợp này bị báo nhầm là "tệp lớn, Chrome còn đang tải" sau hai phút chờ (`lib/chrome-agent.js`).
- Chrome chỉ đi xem một tệp đã tải còn hay mất mỗi 10 giây một lần, nên vừa xoá tệp xong mà bấm nút thì nó chưa biết.
- Phần mềm chỉ tải, không đọc nội dung báo cáo. Bản thử bóc trang kết quả thành "ai trượt, vì sao" đã dừng theo ý người dùng.
- Chưa gửi tệp qua Telegram: muốn vậy tiện ích phải xin thêm quyền đọc tệp từ Agent, để người dùng quyết.

### Chưa có bằng chứng trên hệ thống thật

Phần tải mới chạy với **Agent giả** và **trang kết quả giả** (`tools/test/mock-ket-qua.mjs`). Hai tên trường chở tệp lấy từ câu trả lời thật mà tác giả đã ghi ở đầu `lib/attachments.js`, và cách tải bằng `chrome.downloads` từng là cách của
tiện ích trước khi có cầu nối. Nhưng lần này chưa ai chạy lại với Agent thật: Agent thật có chịu đưa tệp cho một lượt tải không mang đầu trang Origin, Referer hay không thì chưa có bằng chứng (lượt tải của Chrome đúng là không mang hai
đầu trang đó, đã đo). Vì vậy câu báo lỗi giữ nguyên mã lỗi của Chrome, và cầu nối vẫn là đường thứ hai. Tập lệnh `dam-may` mới chạy trên Windows của hệ thống kiểm tự động với thư mục giả lập, chưa chạy với iCloud hay OneDrive thật. Tên
các mục của Google Drive lấy từ kết quả tìm kiếm trang trợ giúp của Google; từ phiên làm việc này không mở được chính trang đó.

### Kiểm thử

- Đơn vị và tích hợp: 1.530 đạt, 0 hỏng (22 bỏ qua, chỉ chạy trên Windows; trong đó có 3 bài mới chạy thật tập lệnh `dam-may` bằng PowerShell); không bài nào gọi mạng. Có 33 bài mới: 28 bài cho việc nhận tệp theo
  trường e-GP chở nó, bộ tải bằng Chrome (kể cả khi Chrome hỏi chỗ lưu: bấm Lưu, bấm Huỷ, không trả lời), sổ báo cáo, bảng kê và bảng điều khiển trên trang; 5 bài cho tập lệnh nối thư mục đám mây.
- Thử phá mã: sửa sai 17 chỗ trong mã mới, cả 17 đều bị bài kiểm bắt.
- Chromium: kịch bản mới "Báo cáo đánh giá" 21/21 bước. Phần A bấm thật trên giao diện, 14 bước: Agent tắt, Agent bật, mở thư mục, tệp bị xoá thì tải lại, gói chỉ có quyết định, trang chưa đăng tệp, e-GP im lặng ba gói liền
  thì dừng cả loạt, Agent trả trang báo lỗi, người dùng tự mở trang kết quả rồi bấm nút, tải cả loạt và dừng giữa chừng, mở lại trang, hộp "Xem trên iPad", cửa sổ hẹp 400 px. Phần B và C mở Chrome thẳng, không qua công cụ điều khiển (công cụ đó tự đổi chỗ lưu của mọi tệp
  tải về): tệp nằm đúng `Tải xuống/GiaoSuCuiBap/HoSo`, đúng tên, đúng nội dung, tải lại thì ghi đè, bảng kê nằm cạnh; máy để bảng mã POSIX thì tệp về bằng tên không dấu. Phần D bật mục hỏi chỗ lưu của Chrome: bài thử đóng vai người bấm Huỷ ở hộp Lưu, phần mềm nói đúng chuyện đó, không bật hộp cho tệp sau, tải cả loạt dừng ở
  gói đầu, nút **Mở cài đặt tải xuống** mở đúng `chrome://settings/downloads`. Nhánh bấm Lưu chưa thử được trên trình duyệt thật (bài thử không bấm được vào hộp thoại của hệ điều hành), chỉ kiểm bằng `chrome.downloads` giả. 26 kịch bản cũ chạy lại đủ.
- Safari đầu-cuối: 321/321 bước (52 kịch bản) ở cả hai lượt CI, gồm bước mới trên iPad (nút vẫn có, chạm thì chỉ đường sang máy tính, không mở trang nào) và kịch bản nâng cấp từ đúng tệp 4.31.0 đã phát hành.
- Bản máy tính, thử trên Chromium thật: đang dùng 4.31.0 có sẵn dữ liệu, chép đè 4.32.0 rồi bấm nạp lại ở `chrome://extensions`: 7/7 bước đạt. Dữ liệu giữ nguyên; kết quả tìm bằng bản cũ có ngay nút mới; gói mà bản cũ đã ghi
  danh sách tệp theo cách cũ (gọi `scan0012.pdf` là "Tệp khác") được bản mới đọc lại trang kết quả và nhận đúng là báo cáo đánh giá; 26 trang mở không lỗi.
- Ba lỗi thật tìm ra lúc thử trên Chrome mở thẳng, đã sửa trước khi phát hành. Một: Chrome trên máy để bảng mã POSIX từ chối tên tệp có dấu ("Invalid filename"), hai trong ba tệp và bảng kê không về; nay phần mềm thử lại bằng tên
  không dấu. Hai: tải được một phần thì nút vẫn ghi "Đã tải", bấm lại chỉ mở thư mục; nay nút ghi **Tải lại báo cáo**. Ba: Chrome đang bật mục hỏi chỗ lưu thì lượt tải đứng chờ hộp Lưu, phần mềm chờ hai phút rồi báo nhầm "tệp lớn,
  còn đang tải"; nay nhận ra và chỉ cách tắt (xem mục Cần biết).
- CI trên `0629588`, commit được phát hành: 13/13 việc đạt, không kể App iOS. Linux 1.530 đạt, 22 bỏ qua; Windows 1.552 đạt, 0 bỏ qua (ba bài PowerShell của `dam-may` chạy thật: nối, chạy lại, gỡ, bốn tình huống phải dừng);
  Chromium 130 chạy kịch bản báo cáo đánh giá 21/21 bước ở cả hai lượt; Safari như trên. Việc App iOS bị huỷ ở cả hai lượt vì GitHub không cấp được máy Mac, chưa chạy bước nào; ở commit liền trước (`555bb85`) nó đạt cả hai lượt, và
  từ đó tới `0629588` hai thư mục `ios-app`, `mobile-app` không đổi.

**Kênh ổn định của bản Safari:** 4.32.0 · bản dựng `f4979098b89a`.
- Tệp phát hành: 5.704.032 byte, SHA-256 `c2b2fbc7…2afe`. Đủ thông tin trong `safari/dist/phien-ban.json`.
- Đưa lên sáng 27/12/2026 giờ Việt Nam (0 giờ rưỡi giờ UTC), sau khi CI đạt trên `0629588` như ghi ở trên.
- Mã dấu trang không đổi: máy đang dùng 4.31.0 chạm dấu trang là thấy hộp "Có bản mới 4.32.0".

## [4.31.0] — 2026-12-26

**Chương III đòi gì, ngay trên thẻ gói** (người dùng yêu cầu ngày 26/12/2026, kèm ba ảnh Chương III của gói IB2600638454: "thể hiện rõ yêu cầu trong chương 3 về hợp đồng tương tự, để mình xem đây là gói thầu gì mà quyết định
đấu hay không… để mình quyết định lựa chọn không cần phải mở vào trang đấu thầu của gói thầu đó").

### Thêm

- **Khung "Chương III đòi gì"** trên thẻ gói đang mời thầu, ở trang Tìm theo từ gợi ý, Tìm gói thầu và Hồ sơ quyết định. Bấm **Đọc Chương III** (ở trang Tìm gói thầu là nút nhỏ **Chương III** đứng cùng hàng nhãn, để thẻ thu
  gọn vẫn ba thẻ mỗi màn hình): phần mềm mở trang gói thầu trên e-GP ở một tab nền, tìm tới Chương III của E-HSMT, đọc
  rồi đóng tab. Khung ghi hợp đồng tương tự phải có (mấy công trình, loại kết cấu, cấp, giá trị, làm xong từ ngày nào), nguồn lực tài chính, doanh thu bình quân, và mấy điều thẻ gói chưa có: loại công trình, thời gian làm, bảo đảm
  dự thầu, loại hợp đồng. Mục mở thêm có câu trích nguyên văn, cách xét thành viên liên danh, điều kiện hiện trường tương tự, nhân sự chủ chốt, thiết bị (`lib/chapter3.js`, `lib/needs-view.js`, `lib/needs-panel.js`).
- **So với công ty mình** (`lib/needs-fit.js`): lấy các gói công ty mình đã trúng trên e-GP (đọc theo mã số thuế, dùng sổ của bản 4.30.0), hợp đồng tự khai ở trang Hợp đồng tương tự, vốn và doanh thu khai ở trang Năng lực công ty.
  Mỗi gói một câu kết luận: đủ về giá trị và loại công trình; có thể đủ, phải xem lại hợp đồng (gói mới trúng chưa đầy năm, gói liên danh, gói tên ghi chung chung); dự một mình chưa đủ, đi liên danh thì nhận được phần việc tới khoảng
  mấy phần trăm gói; khác nghề; đủ hợp đồng tương tự nhưng còn vướng tài chính; gói không đòi hợp đồng tương tự. Từng dòng yêu cầu ghi rõ công ty mình đem được công trình nào ra, giá trị bao nhiêu, trúng tháng nào.
- **Đọc cả loạt rồi lọc.** Thanh "Hồ sơ mời thầu đòi gì" trên đầu danh sách đọc một lần tối đa 10 gói đang mời, có thanh tiến trình, tên gói đang đọc và nút Dừng. Đọc xong có các ô đếm Đủ hợp đồng tương tự, Phải xem lại, Phải
  liên danh, Khác nghề, Chưa so được; bấm ô nào thì danh sách lọc theo ô đó. Ô **Tìm xong tự đọc 5 gói đầu** chỉ hiện sau khi máy đã tự đọc được ít nhất một gói.
- **Ba đường dự phòng** khi máy không tự mở được Chương III: dán đường dẫn trang Chương III, dán phần chữ của bảng năng lực và kinh nghiệm, hoặc nạp tệp PDF tải từ e-GP. Từ một đường dẫn dán vào, phần mềm học kiểu địa chỉ của
  trang xem hồ sơ để các gói sau mở thẳng. Trên máy tính, người dùng tự mở Chương III của một gói thì phần mềm nhớ lại nội dung, không bấm gì hộ (`lib/hsmt-reader.js`, `lib/runtime-needs.js`, `hsmt-hook.js`, `hsmt-content.js`).
- **Bộ đọc PDF viết riêng** (`lib/pdf-text.js`), không dùng thư viện ngoài, chạy ngay trên máy: lấy chữ và dựng lại bảng theo cột. Tệp là ảnh quét, có mật khẩu hoặc dùng phông không đọc được thì báo đúng lý do.
- **Telegram và Excel:** gói đã đọc thì tin nhắn có thêm dòng hợp đồng tương tự và câu kết luận; tệp Excel có thêm năm cột (hợp đồng tương tự phải có, giá trị, nguồn lực tài chính, doanh thu, so với công ty mình). Chia sẻ một
  gói sang Zalo cũng kèm mấy dòng này.
- **Chép chẩn đoán:** mỗi lần đọc ghi lại từng chặng (160 dòng gần nhất, mã của gói đã che) để gửi cho người bảo trì khi máy không vào được Chương III.
- Hồ sơ đã đọc nằm trên máy, 300 gói gần nhất, mở lại trang không hỏi e-GP. E-HSMT sửa đổi thì khung báo đang hiện bản cũ và có nút đọc bản mới.

### Sửa

- Trang Tìm theo từ gợi ý mở đúng lúc đang có một lượt cập nhật màn hình thì bỏ qua lượt kế tiếp, kết quả vừa về không hiện cho tới khi bấm gì đó. Nay chờ lượt đang chạy xong rồi cập nhật thêm một lượt (`discover.js`).
- Trang Tìm gói thầu trên iPad, iPhone: chữ được tô sáng trong tên gói dính liền chữ hai bên ("xây dựngkèvà đường dẫn").

### An toàn

- Chỉ đọc hồ sơ khi người dùng bấm. Mỗi gói bấm tối đa 12 lần để tìm Chương III; không bao giờ bấm nút nộp hồ sơ, đăng ký, đăng nhập, mua hồ sơ, thanh toán, xoá, huỷ, tải về. Ba gói liền không vào được thì dừng cả hàng.
- Vẫn không gọi lại API của e-GP, không đọc cookie: phần mềm mở đúng trang người dùng sẽ mở rồi chép nội dung trang đó trả về. Trên iPad, tệp trang xem tải về khi đang đọc hồ sơ thì đưa thẳng cho bộ đọc, không lưu xuống máy.
- `manifest.json` thêm hai tệp chạy trong trang trên chính hai tên miền e-GP đã có quyền, và thêm đường `/egp/*` vì trang xem hồ sơ của e-GP nằm ở đó. Không thêm quyền, không thêm tên miền. Hai tệp chỉ hoạt động ở trang chi tiết
  gói, trang xem hồ sơ, hoặc tab do phần mềm mở để đọc.
- Đang đọc hồ sơ mà người dùng bấm tìm thì lượt tìm chạy trước, đọc sau.
- Tab đọc hồ sơ mở thẳng địa chỉ cần đọc, và tự mở lại (nhiều nhất hai lần) nếu trình duyệt bỏ qua lệnh mở. Lúc đầu phần mềm mở một tab trắng rồi mới chuyển địa chỉ; chạy thử có gây tải thì 3 trong 10 lần Chrome bỏ qua lệnh
  chuyển, tab đứng ở trang trắng cho tới hết 70 giây chờ. Sau khi sửa, 36 lần đọc liền dưới tải không lần nào kẹt.

### Cần biết

- Phần mềm không biết **cấp công trình** và **ngày nghiệm thu** của các gói công ty mình đã làm, vì kết quả lựa chọn nhà thầu trên e-GP không ghi. Vì vậy câu tốt nhất chỉ là "đủ về giá trị và loại công trình", kèm lời nhắc đối chiếu
  cấp trong hợp đồng. Gói liên danh không cộng giá trị cho bên nào.
- Loại công trình của một gói đã trúng suy từ tên gói và tên dự án. Tên chỉ ghi "Thi công xây dựng" thì phần mềm nói là chưa rõ, không đoán.
- Chỉ đọc mục năng lực và kinh nghiệm của Chương III. Yêu cầu kỹ thuật, tiến độ, vật tư, biểu mẫu thì vẫn phải đọc E-HSMT.

### Chưa có bằng chứng trên hệ thống thật

Phần **tự mở Chương III** mới chạy với e-GP giả lập. Máy chủ thử dựng tám kiểu trang theo ảnh người dùng gửi (danh sách chương là bảng, là mục xổ, liên kết tạo lúc bấm; trang xem tải tệp PDF một lần, tải từng khúc, nhận tệp trong
JSON, vẽ bằng bảng HTML, hiện tại chỗ; tệp ảnh quét; gói không có danh sách chương). e-GP thật liệt kê và tải các chương theo kiểu nào thì chưa có bằng chứng. Phần **bóc yêu cầu** đã thử với đúng câu chữ trong ảnh gói IB2600638454
(ra đủ 27.399.465.000, 16.439.679.000 và 54.798.930.000 đồng) và ba tệp PDF mẫu in từ Chrome và Word, chưa thử với tệp PDF tải từ e-GP. Chưa chạy trên e-GP thật, iPad thật.

### Kiểm thử

- Đơn vị và tích hợp: 1.500 đạt, 0 hỏng (19 bỏ qua, chỉ chạy trên Windows); không bài nào gọi mạng. Có 31 bài mới cho bộ đọc PDF, bộ bóc Chương III, cách so với công ty mình, hàng chờ đọc và hai tệp chạy trong trang.
- Chromium: kịch bản mới "Hồ sơ mời thầu đòi gì" 13/13 bước, bấm thật từ lúc tìm tới tin Telegram và tệp Excel, qua đủ tám kiểu trang giả lập, không lần nào bấm nhầm nút bẫy; 25 kịch bản cũ chạy lại đủ.
- Safari đầu-cuối: 312/312 bước (51 kịch bản) ở cả hai lượt CI; kịch bản mới 7/7 bước (tám kiểu trang trên Safari có và không có Navigation API, rồi bấm thật trên iPad và iPhone); có thêm kịch bản nâng cấp từ đúng tệp 4.30.0 đã phát hành.
- Bản máy tính, thử trên Chromium thật: đang dùng 4.30.0 có sẵn dữ liệu và mã số thuế công ty mình, chép đè 4.31.0 rồi bấm nạp lại ở `chrome://extensions`: 13/13 bước đạt. Dữ liệu giữ nguyên, kết quả tìm bằng bản cũ có ngay
  khung Chương III, mã số thuế ghi từ bản cũ dùng luôn, chưa bấm thì không mở hồ sơ nào, đọc hồ sơ thì trang đang xem không bị đẩy ra sau.
- Một bước cũ của kịch bản Safari (ô Chủ đầu tư ở trang Kế hoạch trên iPhone) một lần chỉ thấy hai Ban khi máy thử chạy ba làn cùng lúc; chạy riêng và chạy lại ba làn thì đạt. Chưa bắt được lần đo hụt đó nên chưa rõ
  nguyên nhân; bài thử nay chờ danh sách ổn định rồi mới đo, và câu báo hỏng in kèm số đo.
- Lượt CI đầu của bản này (`259e8e9`) hỏng hai chỗ, đã sửa trước khi phát hành. Một là lỗi thật: ở cửa sổ hẹp cỡ iPhone dùng chuột, nút nhỏ **Chương III** đứng trước một nhãn dài đẩy nhãn "+7" của thẻ ra ngoài màn hình
  18 px, vì khi hàng dưới của thẻ xếp dọc thì khối nhãn rộng theo nội dung chứ không theo thẻ. Nay khối nhãn không rộng hơn thẻ, nhãn dài co lại bằng dấu … (`theme.css`); kịch bản Chromium có thêm phép thử này với một nhãn dài.
  Hai là lỗi của bài thử: trang Tìm gói thầu chủ ý đưa tab e-GP lên trước lúc tìm (từ 4.16.1), kịch bản mới quên bấm về lại trang kết quả nên các bước sau chạy trên một trang nằm sau, và một lượt đo ở 400 px gặp bố cục của cửa sổ
  rộng (tràn 88 px; dựng lại được đúng con số này bằng cách giữ nguyên bố cục cũ). Bài thử nay bấm về lại trang như người dùng, chờ trang dàn lại rồi mới đo, kiểm trang đang xem còn ở phía trước, và câu báo hỏng kể phần tử nào tràn.

**Kênh ổn định của bản Safari:** 4.31.0 · bản dựng `65771c41497a`.
- Tệp phát hành: 5.646.686 byte, SHA-256 `f69c9f70…bb94`. Đủ thông tin trong `safari/dist/phien-ban.json`.
- Đưa lên lúc 1 giờ sáng 27/12/2026 giờ Việt Nam (18 giờ ngày 26/12 giờ UTC), sau khi CI đạt 14/14 việc trên `da06269`: Linux, Windows, Chromium, Safari, app di động, máy mô phỏng iPad, mỗi loại hai lượt.
- Mã dấu trang không đổi: máy đang dùng 4.30.0 chạm dấu trang là thấy hộp "Có bản mới 4.31.0".

## [4.30.0] — 2026-12-26

**Năng lực nhà thầu theo đúng hạng mục** (người dùng yêu cầu ngày 26/12/2026, nói về bộ săn "Theo từ gợi ý" với chữ "hồ chứa, đập, khoan phụt", chọn "Mọi gói, cả kết quả": "Mình muốn bạn phát triển về chức
năng này để đánh giá năng lực của các nhà thầu tương tự về hạng mục thi công này").

### Thêm

- **Cách xem Nhà thầu** ở trang Tìm theo từ gợi ý, cạnh Gói thầu và Dự án, kế hoạch. Từ các gói đã có kết quả, phần mềm gom theo mã số thuế đơn vị trúng: mỗi nhà thầu mấy gói cùng hạng mục, tự làm hay liên danh, gói
  tự làm lớn nhất, gói gần nhất, thường giảm giá mấy phần trăm, từng hạng mục làm mấy gói. Mỗi thẻ có danh sách gói dẫn chứng, chạm là mở đúng trang kết quả trên e-GP (`lib/firms.js`, `lib/firms-view.js`, `lib/firms-panel.js`).
- **Chấm theo gói đang nhắm.** Chọn một gói chưa mở thầu hoặc gõ số tỷ, phần mềm chia bốn nhóm: đủ về giá trị, cần xem thêm, chưa thấy đủ, chưa rõ giá. Điểm trên 100 gồm năm tiêu chí, mỗi tiêu chí ghi rõ lấy số ở đâu.
  Có trần: chưa thấy đủ hợp đồng tương tự thì không quá 59 điểm, còn phải xem thêm thì không quá 74, vì E-HSMT xét mục này đạt hoặc không đạt.
- **Đọc đủ hồ sơ** (`lib/runtime-firms.js`): hỏi e-GP theo mã số thuế, lấy mọi gói xây lắp nhà thầu đã trúng trong năm năm, kể cả gói liên danh và gói ngoài lượt tìm. Mỗi lần tối đa 20 nhà thầu, có thanh tiến trình và nút Dừng, kết
  quả đang xem giữ nguyên. Hồ sơ đọc rồi nằm trên máy (60 nhà thầu gần nhất), quá 30 ngày thì mời đọc lại. Chưa bấm thì không hỏi e-GP câu nào, thẻ ghi "Tạm tính".
- **Công ty mình trong cùng bảng**, chỉ cần ghi mã số thuế một lần: đứng thứ mấy, kém người đứng đầu nhiều nhất ở mục nào, đi liên danh thì nhận được cỡ phần nào, đơn vị nào từng liên danh với mình mà đang đủ giá trị hợp đồng tương tự.
- **So sánh** hai đến bốn nhà thầu theo từng chỉ tiêu; lọc theo hạng mục, theo nhóm, chỉ người ngang cỡ công ty mình; theo dõi một nhà thầu ngay trên thẻ.
- **Lối vào:** nút **Năng lực nhà thầu** trên thẻ bộ săn (tự tìm trong 5 năm rồi mở bảng), nút **Ai đủ sức** trên gói chưa có kết quả, **Năng lực đơn vị trúng** trên gói đã có kết quả, khung mặt bằng giá, trang Đối thủ, Tìm nhanh.
- **Telegram:** gửi bảng năng lực kèm tệp Excel; bộ săn thấy gói vừa có kết quả thì nhắn tin báo trước như cũ, sau đó tự đọc hồ sơ và nhắn thêm năng lực đơn vị trúng (bỏ được ở trang Bộ săn; bộ săn không báo Telegram thì không tự
  đọc hồ sơ ai); nhắn bot `/nhathau hồ chứa, đập Lâm Đồng 15 tỷ` hoặc "nhà thầu nào làm khoan phụt ở Lâm Đồng" (`lib/firms-cards.js`, `lib/bot-ask.js`).
- **Excel ba trang:** bảng xếp hạng, từng gói dẫn chứng, cách chấm.
- Ô Thời gian ở trang tìm và trang Bộ săn có thêm **5 năm gần đây**.

### Sửa

- **Quay lại là về đúng chỗ đang xem.** Mở Hồ sơ 360°, hồ sơ gói rồi quay lại thì còn nguyên cách xem, gói đang nhắm, cỡ gói vừa gõ. Trên iPad, iPhone nút quay lại trước đây mở trang theo địa chỉ lúc mới vào, nên trang tìm mở
  từ Tìm nhanh cứ quay lại là hỏi e-GP lại từ đầu.
- Đoán tỉnh từ tên chủ đầu tư nhanh gấp bốn, kết quả y như cũ trên 15.089 tên đem so.

### Cần biết

- Sáu điều e-GP không cho biết trong danh sách kết quả: loại kết cấu và cấp công trình, gói đã nghiệm thu chưa và ngày nào, phần việc từng bên trong liên danh, địa bàn của gói, gói dự mà trượt, hợp đồng thầu phụ hoặc với tư nhân. Phần
  mềm nói ra chứ không đoán, nên ghi "đủ về giá trị" thay vì "đủ hợp đồng tương tự", "chưa thấy đủ" thay vì "không đủ".
- Điểm để xếp thứ tự, không phải xác suất trúng thầu.
- Tỷ lệ 50% là mức hay gặp cho hợp đồng tương tự, số đúng nằm trong E-HSMT từng gói. Cách xét thành viên liên danh theo phần việc đảm nhận lấy từ bài hướng dẫn, chưa đối chiếu được với bản gốc Thông tư 79/2025/TT-BTC.

### Chưa có bằng chứng trên hệ thống thật

Hỏi theo **một** mã số thuế đã chạy thật ở trang Nhà thầu trúng và Hồ sơ 360°. Hỏi **năm** mã số thuế trong một câu thì chưa. e-GP không nhận thì phần mềm tự hỏi lại từng nhà thầu, chậm hơn nhưng vẫn ra đủ; bài thử có cả
hai trường hợp. Chưa chạy trên e-GP thật, Telegram thật, iPad thật.

### Kiểm thử

- Đơn vị và tích hợp: 1.469 đạt, 0 hỏng (19 bỏ qua, chỉ chạy trên Windows); không bài nào gọi mạng.
- Safari đầu-cuối: 297/297 bước (49 kịch bản) ở cả hai lượt CI, có nâng cấp từ đúng tệp 4.29.0 đã phát hành và mười lăm bản trước đó.
- Chromium: kịch bản năng lực nhà thầu 12/12 bước, bấm thật từ thẻ bộ săn tới tệp Excel và tin Telegram; các kịch bản cũ chạy lại đủ.
- Sổ đầy (60 nhà thầu, 9.000 gói, 175 nhà thầu trên bảng): chấm lại mất khoảng 0,1 giây trên máy thử.

**Kênh ổn định của bản Safari:** 4.30.0 · bản dựng `fe80a792fe5a`.
- Tệp phát hành: 5.453.111 byte, SHA-256 `05ab2d87…2299a`. Đủ thông tin trong `safari/dist/phien-ban.json`.
- Đưa lên tối 26/12/2026 (giờ Việt Nam), sau khi CI đạt trên `2f16221`: Linux, Windows, Chromium, Safari, app di động mỗi loại hai lượt; máy mô phỏng iPad một lượt (lượt kia GitHub không có máy Mac nhận việc).
- Bản máy tính, thử trên Chromium thật: đang dùng 4.29.0 có sẵn dữ liệu, chép đè 4.30.0 rồi bấm nạp lại ở `chrome://extensions`: 12/12 bước đạt, kho gói, bộ săn, tiêu chí, cấu hình, gói đang theo dõi giữ nguyên, không tự
  nhắn gì sau khi nâng cấp.

## [4.29.0] — 2026-12-26

**Tìm rồi gửi Telegram** (người dùng yêu cầu ngày 26/12/2026: "Mình muốn bạn tìm rồi gửi telegram cho mình, hãy phát triển chức năng đó thật tốt nhé").

### Thêm

- **Nút Gửi Telegram** dưới kết quả của trang Tìm theo từ gợi ý. Gửi đúng các gói đang hiện, đúng bộ lọc và thứ tự. Mỗi gói ghi tên công trình, tình trạng, hạn nộp còn mấy ngày, giá, nơi làm, chủ đầu tư, mã
  IB và PL; gói đã có kết quả ghi ai trúng, giá trúng, mức giảm. Tên gói bấm được, mở đúng gói trên e-GP. Nhóm nào quá 10 gói thì gửi kèm tệp Excel có đủ (`lib/telegram-cards.js`, `lib/handlers/telegram.js`).
- **Tự tìm mỗi ngày**, đặt ngay dưới kết quả, tối đa hai giờ một ngày. Đây là loại bộ săn mới **Theo từ gợi ý** (`lib/hunts.js`, `lib/runtime-hunt.js`). Máy ghi sổ các gói đã báo (`lib/hunt-news.js`) nên lượt sau
  chỉ nhắn gói mới mời thầu, gói mới trong kế hoạch, gói đổi hạn nộp (ghi cả hạn cũ và hạn mới), gói vừa có kết quả, gói huỷ.
- **Gói đang theo dõi tự kiểm tra theo giờ** và nhắn khi có tin; nhắc cả gói theo dõi sắp hết hạn nộp mà chưa từng nằm trong kho. 4.28.0 chỉ hỏi e-GP khi người dùng bấm.
- **Nhắn cho bot để tìm** (`lib/bot-ask.js`, `lib/runtime-bot.js`), mặc định tắt. Nhắn "hồ chứa Lâm Đồng", dán mã hoặc cả tin nhắn thì bot tìm rồi trả lời, có nút theo dõi từng gói, xem tiếp, tự báo mỗi ngày, tệp
  Excel. Có lệnh /mo, /ketqua, /theodoi, /homnay, /bosan, /dung. Chỉ chat và nhóm đã khai được trả lời.
- **Nối Telegram theo ba bước** ở Cấu hình: dán token, bấm Nối, bấm START. Phần mềm tự nhận chat, gửi tin thử rồi bật luôn, không phải bấm Lưu.
  **Nối thêm máy khác**: bot nhắn một dòng mã vào chat riêng, dán sang iPad là nối xong. Safari không cho đọc câu trả lời của Telegram thì phần mềm chỉ cách lấy Chat ID (`lib/telegram-link.js`).
  Muốn cả phòng cùng nhận thì thêm bot vào nhóm, bấm Dò Chat ID rồi chạm tên nhóm. Chép cả tin của BotFather cũng được, phần mềm tự lấy đúng mã. Sang ứng dụng Telegram lâu rồi mới quay lại vẫn nhận ra.
- **Tin không mất khi mất đường** (`lib/runtime-telegram.js`). Tin được ghi sổ trước khi gửi; hỏng vì đường truyền thì giữ tối đa hai ngày và tự gửi lại. Nút **Kiểm tra đường tới Telegram** phân biệt máy mất mạng, mạng
  chặn Telegram, tường lửa trả trang khác, và trình duyệt không cho đọc câu trả lời; chưa có bot vẫn thử được.
- **Chia sẻ danh sách** (máy tính: **Chép danh sách**) hiện ra khi chưa nối bot hoặc gửi quá năm giây chưa xong. Cùng nội dung, vừa một tin nhắn; người dùng chọn Telegram hay Zalo trong bảng chia sẻ của iPad. Đường này
  không đi qua api.telegram.org nên mạng chặn vẫn dùng được, miễn là ứng dụng Telegram trên máy còn chạy.
- Bộ săn kế hoạch báo từng kế hoạch mới thay cho một dòng đếm số. Trang Bộ săn chọn loại trước, mỗi loại chỉ hiện các ô nó dùng.

### Sửa

- Gõ hoặc nhắn **"cống Lâm Đồng", "đập Lâm Đồng", "hồ chứa nước Đắk Lắk"** bị hiểu cả câu là một cái tên nên gần như không ra gì. Nay tên tỉnh đứng sau tên một loại công trình được hiểu là tỉnh. "sông Đồng Nai", "cầu
  Đồng Nai", "hồ Hòa Bình", "xã Bình Thuận" vẫn là tên riêng.
- **e-GP không trả lời câu nào** mà trong kho máy có sẵn gói khớp thì bộ săn ghi là xong. Nay ghi là lỗi và nhắn một lần, chạy lại được thì nhắn báo đã bình thường.
- Nhiều nút, ô khai là ẩn mà vẫn hiện vì có kiểu trình bày riêng. Nay có một quy tắc chung cho mọi trang.
- **Bấm Lưu ở giữa trang Cấu hình không thấy báo gì**, vì câu báo nằm ở đầu trang. Nay nút tự ghi "Đã lưu". Gạt một công tắc ở mục Telegram mà chưa lưu thì nút lưu hiện ngay dưới công tắc đó.
- Tin Telegram dài bị cắt quá sớm vì đếm cả đường dẫn ẩn; nhóm được nâng cấp đổi Chat ID thì gửi hỏng mãi. Cả hai nay tự xử lý.

### Cần biết

- **Các nhà mạng trong nước chặn Telegram từ cuối tháng 5/2025.** Ứng dụng Telegram có thể vẫn chạy nhờ proxy đặt trong ứng dụng, phần mềm thì không đi theo proxy đó. Mạng nào chặn thì phần mềm báo rõ và giữ tin lại.
- Lịch và việc nhận câu hỏi cần máy đang bật và Chrome đang chạy; trên iPad, iPhone thì Cùi Bắp phải đang mở và màn hình đang sáng.
- Chỉ bật nhận câu hỏi ở **một máy**. Công tắc này không đi theo bản sao lưu.

### Chưa có bằng chứng trên hệ thống thật

Chưa gửi được tin nào tới Telegram thật và chưa chạy trên e-GP thật. Luật của Telegram (4.096 ký tự tính trên chữ hiện ra, nút bấm 64 byte, chờ dài khi đọc tin, giữ tin chưa đọc 24 giờ) lấy từ tài liệu Bot API. Trang web trên
Safari có được đọc câu trả lời của Telegram hay không thì tài liệu không ghi, và vài lập trình viên báo là không được. Phần mềm chạy được ở cả hai trường hợp; không được đọc thì vẫn gửi được tin, còn việc nhận câu hỏi phải làm ở
máy tính.

### Kiểm thử

- Đơn vị và tích hợp: 1.427 đạt, 0 hỏng (19 bỏ qua, chỉ chạy trên Windows); không bài nào gọi mạng.
- Safari đầu-cuối: 279/279 bước (47 kịch bản) ở cả hai lượt CI, có nâng cấp từ đúng tệp 4.28.0 đã phát hành và mười bốn bản trước đó. Kịch bản Telegram thử cả hai trường hợp: đọc được và không đọc được câu trả lời
  của Telegram.
- Chromium: trang tìm rồi gửi Telegram 21/21 bước, trang tìm gói 19/19; 5.250 khối chữ không khối nào dưới 4,5:1.
- Phần nền của Chrome vẫn nhận và trả lời câu hỏi từ bot sau 105 giây không mở trang nào của phần mềm.

**Kênh ổn định của bản Safari:** 4.29.0 · bản dựng `c242a51b155d`.
- Tệp phát hành: 5.280.172 byte, SHA-256 `c19df67c…cbf89`. Đủ thông tin trong `safari/dist/phien-ban.json`.
- Đưa lên sáng 26/12/2026 (giờ Việt Nam), sau khi CI đạt trên `10d4458`: Linux, Windows, Chromium, Safari, app di động mỗi loại hai lượt; máy mô phỏng iPad một lượt (lượt kia GitHub không có máy Mac nhận việc).
- Bản máy tính, thử trên Chromium thật: đang dùng 4.28.0 có sẵn dữ liệu, chép đè 4.29.0 rồi bấm nạp lại ở `chrome://extensions`: 11/11 bước đạt, kho gói, bộ săn, tiêu chí, cấu hình, gói đang theo dõi giữ nguyên, không tự
  nhắn gì sau khi nâng cấp.

## [4.28.0] — 2026-12-25

**Tìm theo từ gợi ý ra thẳng gói thầu: chưa mở, đã mở, đã có kết quả** (người dùng yêu cầu ngày 25/12/2026: "thêm tính năng tìm gói thầu luôn … tìm gói thầu đã mở và chưa mở, để nhiều lúc mình
chỉ nhớ 1 vài tên trong công trình hoặc dự án mà không nhớ rõ của ban quản lý dự án hay xã phường nào … gói đó sắp chuẩn bị đấu hoặc đã đấu rồi và có kết quả rồi", và "áp dụng thêm nhiều ý tưởng
thật hay cho mình").

### Thêm

- **Cách xem Gói thầu** ở trang Tìm theo từ gợi ý, mặc định từ bản này (`lib/packages.js`, `lib/packages-view.js`). Mỗi gói một thẻ, chia hai khung **Chưa mở thầu** (sắp mời, đang mời) và **Đã mở
  thầu** (chờ kết quả, đã có kết quả, huỷ). Gói đã có kết quả ghi đơn vị trúng, giá trúng, mức giảm, số nhà thầu dự. Tên gói chung chung thì đưa tên công trình lên trước. Cách xem theo dự án của
  4.26.0 nằm ở nút **Dự án, kế hoạch**; phần mềm nhớ cách xem đã chọn.
- **Hỏi thêm các gói đã có kết quả.** Bản ghi kết quả của e-GP không ghi địa bàn nên không lọc theo tỉnh được. Phần mềm khoanh bằng mã chủ đầu tư: lấy từ danh bạ đơn vị có sẵn, cộng với các đơn vị vừa
  gặp trong chính lượt tìm, và ghi thêm vào danh bạ sau mỗi lượt. Đơn vị chưa gặp bao giờ thì xét theo tên tỉnh, tên xã trong tên đơn vị; vẫn không rõ thì gắn nhãn **Chưa rõ tỉnh**, không đoán.
- **Tìm nhiều tên một lúc thì xét từng tên.** Gõ "hồ chứa, suối Đạ Hàm": hồ chứa ra mười mấy gói không che mất việc suối Đạ Hàm chưa ra gì. Tên nào trống thì phần mềm tìm riêng tên đó trong mọi năm;
  vẫn không có thì ghi "Không có gói nào đúng …", kèm gợi ý tên gần giống nếu máy từng gặp.
- **Con số 0 ở nhóm đã có kết quả thì kiểm lại.** Chưa câu nào ra gói đã có kết quả thì phần mềm hỏi thử e-GP một câu chắc chắn phải có ("thi công xây dựng"), vì "không có gói nào" và "e-GP không tìm
  được kiểu này" nhìn y như nhau. Câu đó cũng rỗng, hoặc e-GP báo lỗi, thì chuyển sang đọc danh sách kết quả mới nhất của các chủ đầu tư đã biết trong tỉnh rồi tự lọc chữ, và báo rằng gói cũ hơn có
  thể còn sót. Câu thử đã ra thì máy nhớ 30 ngày, khỏi hỏi lại.
- **Nhớ mang máng vẫn ra** (`lib/recall.js`, `lib/typing-fix.js`): thiếu một chữ, sai dấu ("Đa Hàm" và "Đạ Hàm"), quên bật bộ gõ ("hoof chuwas", "ho62 chu71a"), gõ kèm giá, năm, tình trạng ("kè dưới 20
  tỷ", "hồ chứa 2024 đã có kết quả"), dán nguyên tên gói hoặc cả tin nhắn có mã. Trong khoảng thời gian đang chọn có quá ít thì tự tìm các năm trước và nói rõ.
- **Gợi ý khi gõ** (`lib/word-suggest.js`): gõ hai chữ là hiện tên công trình máy đã gặp; chạm ô trống thì hiện các lượt vừa tìm. Lấy từ dữ liệu trên máy, không hỏi e-GP. Danh sách nằm trong dòng chảy
  của trang, không đè lên ô Tỉnh và nút tìm.
- **Theo dõi một gói từ lúc còn trong kế hoạch** (`lib/follow.js`, `lib/runtime-follow.js`): báo khi có thông báo mời thầu, đổi hạn nộp, mở thầu, có kết quả. Gói chưa có mã thông báo được nhận ra bằng mã
  kế hoạch và tên gói. Tin hiện ở đầu trang và ở trang Hôm nay. Phần mềm chỉ hỏi e-GP khi người dùng bấm **Kiểm tra ngay**, hoặc ghi luôn khi một lượt tìm, một bộ săn gặp lại gói đó. Tối đa 60 gói, có trong bản
  sao lưu.
- **Mặt bằng giá trúng thầu** của các gói đang xem: mức giảm ở giữa, khoảng giảm của một nửa số gói, đơn vị trúng nhiều nhất. Dưới năm gói thì không gọi là mức thường gặp.
- **Gói tương tự**: cùng loại công trình, giá từ một nửa tới gấp đôi, đã có kết quả trong tỉnh; xem xong quay lại đúng kết quả trước mà không hỏi lại e-GP.
- **Gửi** một gói qua bảng chia sẻ của iPad, hoặc chép sẵn trên máy tính (`lib/send-text.js`). Nhãn **Mới** khi tìm lại đúng từ cũ. Bộ lọc theo chủ đầu tư, xã, năm, giá, mỗi lựa chọn kèm số gói.
- Xuất Excel theo đúng cách đang xem: danh sách gói (22 cột) và một trang mặt bằng giá trúng.
- Trang Hôm nay có khung **Đang theo dõi**; hai danh sách gói ở đó đưa tên công trình lên trước khi tên gói chung chung. Trang Tìm gói có lối sang tìm theo từ gợi ý, mang theo từ khoá, tỉnh, loại gói.

### Thay đổi cách dùng — cần biết

- Trang Tìm theo từ gợi ý mở ra ở cách xem **Gói thầu**. Nút chính ở trang Hôm nay đổi từ "Tìm dự án" thành **Tìm gói thầu**.
- Mỗi lượt tìm hỏi e-GP thêm vài câu cho phần đã có kết quả. Chọn **Tình trạng: Chưa mở thầu** thì bỏ phần này, nhanh hơn.

### Chưa có bằng chứng trên e-GP thật

Mới chạy trong phòng thử: nhân Safari cỡ iPad và iPhone, Chromium, e-GP giả lập. Bốn cách hỏi còn chờ kết quả thật: tìm chữ trong tên gói ở bước đã có kết quả; lọc theo mã chủ đầu tư ở các bước trước đó;
hỏi theo danh sách mã kế hoạch; hỏi đúng dấu. Cách nào e-GP không nhận thì phần mềm tự chuyển sang cách khác và ghi trong mục "Phần mềm đã hỏi e-GP những gì".

### Kiểm thử

- Đơn vị và tích hợp: 1.351 đạt, 0 hỏng (19 bỏ qua, chỉ chạy trên Windows); bốn múi giờ đạt; không bài nào gọi mạng. Mọi câu hỏi của bản này đều được cho chạy qua đúng cổng kiểm ở trang e-GP
  (`page-hook.js`).
- Safari đầu-cuối: 261/261 bước (45 kịch bản) ở cả hai lượt CI, có nâng cấp từ đúng tệp 4.27.0 đã phát hành và mười ba bản trước đó.
- Chromium: trang tìm gói 19/19 bước; 28 trang, 5.232 khối chữ không khối nào dưới 4,5:1, không trang nào tràn ngang, không khung nào dính nhau.
- e-GP giả lập chậm 1,5 giây mỗi câu và rớt 35% số lần: vẫn ra đủ 13 gói như lúc bình thường, mất 21 giây.

**Kênh ổn định của bản Safari:** 4.28.0 · bản dựng `74deaa3a9ddb`.
- Tệp phát hành: 5.117.519 byte, SHA-256 `02759282…0bc6a`. Đủ thông tin trong `safari/dist/phien-ban.json`.
- Đưa lên tối 25/12/2026 (giờ Việt Nam), sau khi CI đạt trên `f00a015`: Linux, Windows, Chromium, Safari, app di động mỗi loại hai lượt; máy mô phỏng iPad một lượt (lượt kia GitHub không có máy Mac
  nhận việc).
- Bản máy tính, thử trên Chromium thật: đang dùng 4.27.0 có sẵn dữ liệu, chép đè 4.28.0 rồi bấm nạp lại ở `chrome://extensions`: 9/9 bước đạt, kho gói, bộ săn, tiêu chí, cấu hình giữ nguyên, kết quả tìm
  bằng bản cũ hiện lại được.

## [4.27.0] — 2026-12-25

**Giao diện nhiều màu, iPad báo ngay khi có bản mới, dấu phẩy ở ô Từ khoá nghĩa là "hoặc"** (người dùng yêu cầu ngày 25/12/2026: "để thành bản hoàn
thiện siêu đẹp", "cho thêm màu sắc thật đẹp nữa đi … trình bày 1 cách thật bắt mắt", và "trên ipad mình vẫn chưa có update 4.26").

### Thêm

- **Bảng màu mới cho cả phần mềm.** Trước bản này mọi trang chung một màu xanh ngọc trên nền trắng xám. Nay mỗi trang một gam, lấy từ cảnh hồ đập Lâm Đồng: xanh hồ, xanh biển, tím
  phượng tím, đỏ bazan, xanh đồi chè, hồng tường vi, vàng dã quỳ… Đầu trang có băng màu với đường đồng mức như trên bản đồ địa hình; trang Hôm nay và Bắt đầu có cảnh hồ đập. Biểu tượng
  trong menu mang đúng màu của trang nó mở, ô số liệu bốn màu, điểm phù hợp là vòng tròn. Giao diện tối giữ các màu này.
  - Mười gam nằm ở cuối `theme.css`; trang chọn gam bằng `data-mau` ghi sẵn trên thẻ `<html>`. `tests/bang-mau-427.test.mjs` đo mọi cặp chữ/nền của cả mười gam, sáng lẫn tối: từ 4,5:1 trở lên.
- **Trình bày lại từng trang.** Ô nhập cùng hàng thẳng nhau, nút chính nằm trong khung của nó, ô số liệu một cỡ, số lớn ghi gọn ("38,4 tỷ", rê chuột thấy đủ từng đồng), ghi chú dài gập lại, công tắc
  gạt ở Cấu hình, hết biểu tượng emoji. Bốn bộ lọc ít dùng trên kết quả Tìm gói gom vào mục **Lọc thêm**, ghi số điều kiện đang bật.
- **Dấu phẩy nghĩa là "hoặc" ở ô Từ khoá** của Tìm gói, Kế hoạch, Bộ săn, Biên bản mở thầu và mọi ô lọc nhanh (`lib/keyword-any.js`). Gõ `hồ chứa, kè` là hỏi e-GP hai câu rồi gộp, bỏ trùng.
  Trước đó phải có đủ mọi chữ nên gần như không ra gì. Tối đa mười cụm mỗi lượt.
  - Không phải dấu phẩy nào cũng là "hoặc": dán nguyên tên dự án ("Sửa chữa, nâng cấp hồ chứa nước…") vẫn đòi đủ chữ; `kè, xã Đạ Huoai` là kè **ở** xã đó. Dòng nhắc dưới ô ghi đúng điều sẽ tìm.
  - Gõ `kênh mương` hoặc quên dấu phẩy (`hồ chứa kè`) thì có nút đổi giúp ngay dưới ô.
  - Dán nhiều mã TBMT cách nhau bằng dấu phẩy cũng được. Ô "Phải có từ" thì dấu phẩy vẫn là "và".
- **Nút "Tách thành…" cho ô "Không chứa từ" viết liền.** `nội thất phần mềm trụ sở` tách thành ba cụm bằng một lần bấm, ở cả trang Tìm gói lẫn ngay trên thẻ của bộ săn đã lưu.
- Ô câu thường hiểu "kè hoặc hồ chứa", "kè, cống và đập", "chưa đóng thầu", "còn hạn".
- Ô tiền ghi bằng đồng có dòng đọc lại ngay bên dưới: gõ `38400000000` thì hiện "= 38,4 tỷ đồng" (Hợp đồng, Năng lực, Cấu hình).

### Sửa

- **iPad có bản mới mà không báo.** Dựng lại đúng máy đang dùng 4.25.6 trong phòng thử thì thấy năm chỗ hở: phần mềm đang mở sẵn thì chạm dấu trang không hỏi kho; vừa hỏi xong thì 20 phút sau mới
  hỏi lại, kể cả khi mở lại trang; tab để sẵn thì 6 giờ mới hỏi; lời báo ở góc chỉ hiện một lần; đã quay về bản cũ thì im luôn. Nay **chạm dấu trang là hỏi ngay**, quay lại tab cũng hỏi, và nửa giờ
  một lần khi đang dùng. Bấm **Cập nhật** là đổi bản tại chỗ, không tải lại trang e-GP. Hộp hỏi có thêm ô **Từ nay tự cập nhật, không hỏi nữa**. Dấu trang đã cài không phải làm lại.
- **Biên bản mở thầu: ô giá đọc nhầm.** Ô này nhận số bằng đồng mà không ghi đơn vị, gõ `3` là lọc từ 3 đồng. Nay ghi "tỷ đồng" như các trang khác; vẫn nhận `500 triệu` và số viết đủ.
- Từ khoá có dấu trừ hoặc ngoặc kép (`kè -trụ`, `"hồ chứa"`) được gửi nguyên cho e-GP nên ra ít hoặc không ra gì. Nay chỉ gửi phần chữ cần có, việc loại làm tại máy.
- Trên iPhone, danh sách gợi ý Chủ đầu tư ở trang ngắn chỉ hiện hai dòng vì trang không cuộn thêm được. Nay ô nhập luôn lên được đầu màn hình.
- Tiến độ tra Kế hoạch theo từ khoá ghi nhầm là "Tra chủ đầu tư". Nay ghi đúng đang hỏi từ nào, lượt mấy.
- Chữ trắng ở góc phải thanh tiêu đề nằm trên phần sáng nhất của dải màu nên khó đọc; nay có nền riêng.
- Máy còn ít dữ liệu thì mới thấy: ở Tìm gói và Hồ sơ chủ đầu tư, hai khung xếp trên dưới dính liền nhau; trang Kế hoạch và Soi địa bàn in câu lỗi tiếng Anh của trình duyệt khi chưa nối được
  e-GP; trang Gói lặp lại chỉ nhầm chỗ của Kho lịch sử. Nay các khung luôn cách nhau, câu báo bằng tiếng Việt, khung trống có nút đi tiếp. `tools/test/audit-khung.mjs` đo khoảng hở giữa mọi cặp
  khung có thể đứng cạnh nhau, kể cả khi các dòng ở giữa đang ẩn; chạy trên CI cùng bài chụp mọi trang.

### Thay đổi cách dùng — cần biết

- Bộ săn đã lưu có dấu phẩy ở ô Từ khoá: từ bản này là "hoặc", nên lượt chạy đầu tiên có thể báo nhiều hơn mọi ngày.
- Trang Tìm gói, phần kết quả: lọc theo mức đối chiếu, điểm, tỉnh và hạn đóng thầu nay nằm trong **Lọc thêm**.

### Chưa có bằng chứng trên e-GP thật

Mới chạy trong phòng thử: nhân Safari cỡ iPad và iPhone, Chromium, e-GP giả lập. Hai cách hỏi của trang "Tìm theo từ gợi ý" vẫn chờ kết quả trên e-GP thật như ghi ở bản 4.26.0.

### Kiểm thử

- Đơn vị và tích hợp: 1.305 đạt, 0 hỏng (19 bỏ qua, chỉ chạy trên Windows); bốn múi giờ đạt; không bài nào gọi mạng.
- Safari đầu-cuối: 250/250 bước (44 kịch bản) ở cả hai lượt CI, có nâng cấp từ đúng tệp 4.26.0 và 4.25.6 đã phát hành.
- Chromium: 5.229 khối chữ trên 28 trang không còn khối nào dưới 4,5:1, không trang nào tràn ngang, không khung nào dính nhau.
- Hai lỗi của công cụ thử làm CI đỏ (trình duyệt cắt ngang kết nối thì cả bài dừng; cầu mạng giả lập không đóng được khi xong bài) đã truy tới gốc và có bài kiểm: `tests/cau-mang-thu-427.test.mjs`.

**Kênh ổn định của bản Safari:** 4.27.0 · bản dựng `b43c3040f890`.
- Tệp phát hành: 4.917.093 byte, SHA-256 `73dbad69…d1918`. Đủ thông tin trong `safari/dist/phien-ban.json`.
- Đưa lên chiều 25/12/2026 (giờ Việt Nam), sau khi CI đạt trên `b45ad17`: Linux, Windows, Chromium, Safari, app di động mỗi loại hai lượt. Máy mô phỏng iPad: lượt này GitHub không có máy Mac nhận
  việc; cùng bản dựng đó đã chạy đạt đủ năm bước ở lượt của `2dfbe41` (lượt ấy ghi hỏng vì công cụ thử không dọn xong, không phải vì app).
- Bản máy tính, thử trên Chromium thật: đang dùng 4.26.0 có sẵn dữ liệu, chép đè 4.27.0 rồi bấm nạp lại ở `chrome://extensions`: 8/8 bước đạt, kho gói, bộ săn, tiêu chí, cấu hình giữ nguyên.

## [4.26.0] — 2026-12-25

**Tìm theo từ gợi ý: từ vài chữ và một tỉnh ra trọn mạch dự án → kế hoạch → gói thầu** (người dùng yêu cầu ngày 25/12/2026: "khi mình
tìm theo 1 vài từ gợi ý thì bạn sẽ đưa ra từ kế hoạch lựa chọn nhà thầu cho đến gói thầu cũng như dự án có liên quan đến từ đó ở vị trí
tỉnh đó cho phù hợp nhất"). Bản này làm luôn ba việc người dùng chọn trong bản đánh giá 4.25.6: lọc từ khoá theo cả tên dự án, lấy giá
ngay từ danh sách kế hoạch, chấm điểm theo nghề thủy lợi.

### Thêm

- **Trang "Tìm theo từ gợi ý"** (`discover.html`, `lib/discover.js`, `lib/runtime-discover.js`, `lib/discover-view.js`). Tên công trình nằm ở
  kế hoạch, còn thông báo mời thầu hay chỉ ghi "Gói thầu số 4: Thi công xây dựng"; tìm "hồ chứa" trong thông báo mời thầu thì không bao giờ
  ra gói đó. Trang này hỏi cả hai nơi rồi nối bằng mã kế hoạch.
  - Gõ vài từ hoặc bấm từ mẫu, chọn tỉnh. Dấu phẩy là "hoặc", tối đa bốn cụm (gõ hơn thì nói rõ cụm nào chưa tìm); gõ không dấu cũng được; dán mã PL… hoặc IB… thì ra trọn dự án đó.
  - **Cụm chỉ cả một loại công trình thì tìm luôn từ rộng hơn**: "kênh mương" gồm mọi kênh, mọi mương; "hồ chứa" gồm mọi hồ. Đo trên 3.448 tên dự án khác nhau rút từ các bài
    của Báo Đấu thầu: 117 tên có kênh hoặc mương, chỉ 8 tên có đúng cụm "kênh mương"; 52 tên có hồ, chỉ 7 tên có "hồ chứa". Tìm đúng cụm là bỏ qua phần lớn. Màn hình ghi rõ
    đã tìm kèm từ nào: “kênh mương” (cả “kênh”, “mương”). Cùng giai đoạn thì tên ghi đúng cụm đứng trước.
  - **Công trình chính đứng trước, chỗ chỉ nhắc tới đứng sau.** Trong các tên thật có chữ "kênh", gần một nửa là "Đường dọc kênh…", "Cầu bắc qua kênh…". Những dự án đó vẫn có trong kết
    quả nhưng xếp sau và ghi rõ *Có nhắc tới “kênh” trong tên*.
  - **Gõ như nói cũng hiểu**: quên dấu phẩy ("hồ chứa kè"), có lời dẫn ("công trình kè"), gõ luôn tên tỉnh ("hồ chứa lâm đồng"), gõ tên tỉnh cũ (Đắk Nông thì tìm cả Lâm Đồng và nói rõ). Hiểu
    thế nào thì ô nhập viết lại đúng như thế. Ô Tỉnh đang ghi tỉnh khác thì không tự đổi mà hỏi lại bằng một nút. "Kè sông Đồng Nai", "hồ Hòa Bình" là tên sông, tên hồ, không bị coi là tỉnh.
  - Mỗi dự án một thẻ: tên, chủ đầu tư, địa điểm, bốn mốc (kế hoạch, mời thầu, đóng thầu, kết quả), rồi từng kế hoạch với từng gói, giá, hạn
    nộp, ai trúng và giảm bao nhiêu.
  - Xếp theo mức liên quan: nguyên cụm trong tên dự án, trong tên gói, đủ chữ rải rác, gần đúng. Cùng mức thì gói đang mời, sát hạn đứng trước.
  - Tỉnh đã sáp nhập thì hỏi kèm mã tỉnh cũ: Lâm Đồng gồm cả hồ sơ cũ của Đắk Nông, Bình Thuận.
  - Từ rộng ra vài trăm kế hoạch thì hỏi gói mời thầu của 180 kế hoạch liên quan nhất, mới nhất, và nói rõ phần chưa hỏi tới.
  - Không có dự án nào đúng thì tìm nới theo từ gọi công trình ("kè suối Đạ Tẻh" → "kè") và ghi rõ là gần đúng.
  - Ô giai đoạn vừa là số liệu vừa là bộ lọc; thêm lọc chữ, "Có gói từ … tỷ", bốn cách xếp, tệp Excel ba bảng.
  - Gói đang mời thầu tự vào kho kèm tên dự án, mở được Hồ sơ quyết định ngay. Không báo động, không nhắn Telegram.
  - Lối vào: trang chủ, menu, dải biểu tượng (ô "Gợi ý"), Tìm nhanh Ctrl K, cửa sổ bật lên. Mở trang thì không tự chạy.
- **Từ ngắn không còn bị chìm.** e-GP so chữ không dấu: "kè" trùng "Kế hoạch", "cống" trùng "Thi công". Trang mới đọc thử hai trang; còn nhiều
  thì hỏi lại đúng dấu; e-GP không hiểu câu có dấu thì hỏi các cụm hay gặp trong nghề ("kè chống sạt lở", "kè suối"…). Phần nào chưa đọc hết thì nói thẳng.
- **Giá ngay từ danh sách kế hoạch.** Tổng giá các gói và gói lớn nhất hiện khi danh sách vừa về, không chờ mở từng trang chi tiết. Ô mới **"Có gói
  từ (tỷ đồng)"**: kế hoạch chắc chắn không có gói đủ lớn thì bỏ ngay, khỏi mở trang. *Đính chính:* ghi chú 4.25.6 nói danh sách e-GP chỉ có tên gói là
  chưa đúng. Danh sách có đủ các mức giá, chỉ không nói mức nào của gói nào; giá của đúng từng gói vẫn phải đọc ở trang chi tiết.
- **Thấy được kế hoạch, gói bị loại và loại vì chữ nào.** Trang Tìm gói: "Từ khóa đang loại N gói e-GP trả về", kèm từng chữ và nút xem. Trang Kế
  hoạch: khung "Kế hoạch bị loại".
- **Tên dự án dưới tên gói** ở Tìm gói, Kho gói và Hồ sơ quyết định. Hồ sơ có thêm nút "Kế hoạch và các gói cùng dự án".

### Sửa

- **Từ khoá chỉ so với tên gói nên mất dự án đúng.** Nay so với cả tên dự án và tên kế hoạch. Thử trên 32 gói thật: tìm kế hoạch bỏ sót 22/36 còn 0/36.
- **"Không chứa từ" loại oan.** Trước đây mỗi chữ rời là một điều kiện và so không dấu: loại "trụ sở" mất 13/15 gói thủy lợi (vì "sở", "số"), loại "cổng" mất
  14/15 (vì "công"). Nay loại đúng cụm, đúng dấu: 0/15 ở cả hai phép thử.
- **Điểm phù hợp xếp ngược.** Gói đèn chiếu sáng 70 điểm, gói tràn xả lũ hồ chứa 61, vì "công" trong "thi công" bị tính là "cống" và mọi từ nặng như nhau. Nay chấm theo
  từ nghề (`lib/trade-words.js`), biết tên dự án thì chấm cả tên dự án. Trên 15 gói thủy lợi thật, số gói đạt 70 điểm: 4 → 9, biết tên dự án thì 14. Bảng từ
  được viết sau khi đã nhìn các gói này nên con số chỉ để tham khảo.
- **Ô từ khoá trang Kế hoạch lấy ví dụ "hồ chứa, kênh mương", mà gõ đúng như vậy thì ra 0 kế hoạch**, vì ô này đòi tên có đủ mọi chữ. Đã đổi ví dụ. Ở Kế hoạch, Tìm gói và Bộ săn, gõ nhiều cụm hoặc
  gõ "kênh mương", "hồ chứa" thì có lời nhắc ngay dưới ô: đang đòi những chữ gì, muốn lấy cả thì làm thế nào, kèm đường sang trang mới.
- "Hồ" không còn nhận "xã Vân Hồ", "xã Hồ Tràm", "đường Hồ Xuân Hương", "hồ bơi"; "đường" không nhận "đường ống", "đường dây".
- Khung gập đang mở không tự đóng khi thẻ đổi chữ đếm ngược ("Còn 59 phút" sang "Còn 58 phút").
- Trang chủ với kho 2.000 gói tổng hợp nhanh hơn khoảng 8 lần (113 → 15 ms): hàm đọc ngày nhớ các mốc đã đọc.
- Vệt xám ở góc trên bên trái mọi trang.

### Thay đổi cách dùng — cần biết

- **Ô "Không chứa từ" cách nhau bằng dấu phẩy**: `nội thất, phần mềm`. Viết liền là một cụm. Tiêu chí và bộ săn lưu từ bản cũ mà viết liền nhiều cụm
  thì cần thêm dấu phẩy; phần mềm nhắc ngay dưới ô đó.
- Từ khoá gõ có dấu thì so đúng dấu; gõ không dấu vẫn nhận mọi kiểu dấu. Riêng vài chục từ nghề gõ nhanh không dấu ("ke", "ho chua") được hiểu là từ nghề.
- Trang chủ: nút chính là **Tìm dự án** (trang mới). Nút **Gói đang mời**: có gõ từ thì cũng sang trang mới, lọc sẵn gói đang mời; để trống thì mở trang Tìm gói với tỉnh và loại đã chọn.
  Trước đó trong lúc viết bản này, gõ "hồ chứa, kè" rồi bấm nút đó là ra 0 gói. Loại gói mặc định là Xây lắp.
- Cửa sổ bật lên: "Tìm theo từ gợi ý" là mục 1, các mục cũ lùi một số.
- Điểm phù hợp của các gói đã lưu được chấm lại, nên số gói "đạt ngưỡng" sẽ khác hôm qua. Việc chấm lại không bắn thông báo nào.
- Bộ săn: lượt chạy đầu tiên sau khi cập nhật có thể báo nhiều hơn mọi ngày, vì các kế hoạch, gói trước đây bị bỏ sót nay mới hiện ra.

### Chưa có bằng chứng trên e-GP thật

Hai cách hỏi của trang mới chưa chạy thử được với e-GP thật: hỏi **đúng dấu** và hỏi theo **danh sách mã kế hoạch**. Vì vậy lần nào phần mềm cũng tự kiểm: kèm một
mã đã biết chắc để đối chứng, so số lượng và so từng dòng với câu hỏi thường. Thấy e-GP không hiểu, hoặc báo lỗi, thì đổi sang cách khác (hỏi cụm hay gặp, đối chiếu danh sách gói của cả tỉnh) và
nói ra trên màn hình; hai lượt liền như vậy thì máy nhớ để bảy ngày sau mới thử lại. Mục "Phần mềm đã hỏi e-GP những gì" cuối trang ghi đủ từng câu. Giá trong danh sách kế hoạch mới có một mẫu thật, nên mỗi lần mở trang chi tiết phần
mềm đối chiếu lại; lệch một lần là thôi dùng để loại kế hoạch.

### Kiểm thử

- 1.283 bài đơn vị và tích hợp; tám tệp mới: `so-tu-khoa-426`, `cham-diem-426`, `tim-goi-y-426`, `go-tu-nhien-426`, `giao-dien-goi-y-426`, `gia-danh-sach-426`, `doc-ngay-426` và khung
  `nen-gia-426` chạy nguyên tầng nền với một e-GP giả biết lọc (`tools/test/mock-goi-y.mjs`). Phá mã có chủ ý 67 chỗ ở phần mới: bài kiểm
  bắt được cả 67 (sáu chỗ lọt lúc đầu, đã viết thêm bài).
- `tools/test/tim-goi-y.mjs` (Chromium, chạy trên CI) và kịch bản Safari "TÌM THEO TỪ GỢI Ý" (iPad, iPhone, giao diện tối, mất mạng, bấm Dừng).
- `tools/test/khong-treo.mjs` thêm trang mới với 1.500 kế hoạch cũ: đứng dài nhất 0,30 giây. Gom lại 2.000 kế hoạch trong lúc đang tìm (mỗi giây một lần): khoảng 0,3 giây xuống 0,03. Bài này bắt được một lỗi thật: dự án có hàng chục kế hoạch cùng
  tên thì thẻ dựng hơn 10.000 phần tử; nay mỗi thẻ hiện ba kế hoạch đáng xem nhất, bấm mới hiện phần còn lại.
- Bài đầu-cuối Safari trên CI tách làm hai phần chạy song song (`--phan 1/2`): cả việc từ 48 còn 21 phút.
- Trong lúc viết, một bài kiểm lỡ gọi e-GP thật vài lần để lấy danh sách tỉnh công khai (không kèm thông tin nào của người dùng). Đã chặn: khung kiểm thử nay báo hỏng nếu có bài nào gọi mạng.

**Kênh ổn định của bản Safari:** 4.26.0 · bản dựng `4934a264b33c`.
- Tệp phát hành: 4.787.397 byte, SHA-256 `0729f234…51ea6`. Đủ thông tin trong `safari/dist/phien-ban.json`.
- Đưa lên trưa 25/12/2026 (giờ Việt Nam), sau khi CI đạt hết trên `453417e`: Linux, Windows, Chromium, Safari, app di động mỗi loại hai lượt, máy mô phỏng iPad một
  lượt (lượt kia GitHub không có máy Mac nhận việc, chưa chạy bước nào); bài đầu-cuối Safari 236/236 bước ở cả hai lượt, có nâng cấp từ đúng tệp 4.25.6 đã phát hành.
- Bản máy tính, thử trên Chromium thật: đang dùng 4.25.6 có sẵn dữ liệu, chép đè 4.26.0 rồi bấm nạp lại ở `chrome://extensions`. So từng trường của 38 gói trong kho:
  chỉ các trường do cách chấm điểm mới sinh ra là đổi; bộ săn, tiêu chí, cấu hình, gói đang theo dõi giữ nguyên; 26 trang mở không lỗi.

## [4.25.6] — 2026-12-24

**Vào trang Kế hoạch là treo máy, phần mềm tự chạy ngầm khi chưa chọn gì** (người dùng báo tối 23/12/2026: "khi mình bấm vô 1 lựa
chọn kế hoạch lựa chọn nhà thầu thì hay bị treo lắm vì nó tự chạy ngầm khi chưa chọn tỉnh cũng như ban quản lý dự án và các thông
tin khác … hãy tìm cách khắc phục triệt để").

Chạy thử tái hiện được lỗi trên cả hai loại máy. Quãng màn hình đứng dài nhất khi **chỉ mở trang, không bấm gì**:

| Máy đang giữ kết quả lượt trước | Nhân Safari cỡ iPad: trước → sau | Chromium 1366×768: trước → sau |
|---|---|---|
| Kế hoạch, 500 kế hoạch | 6,5 giây → 0,24 | 3,1 giây → 0,13 |
| Kế hoạch, 2.000 kế hoạch | **220 giây** → 0,34 | 16,4 giây → 0,22 |
| Mở thầu, 600 gói | **75 giây** → 0,22 | 7,7 giây → 0,20 |
| Trúng thầu, 1.500 gói | 9,8 giây → 0,23 | 6,9 giây → 0,26 |
| Phân tích địa bàn, 1.500 gói | 3,7 giây → 0,20 | 2,4 giây → 0,43 |

Trang nào cũng tự mở một trang e-GP dù chưa chọn gì; nay là 0.

### Sửa — sáu nguyên nhân cộng lại

1. **Vừa mở trang đã dựng lại toàn bộ kết quả lượt trước**, mỗi kế hoạch một bảng. Nay năm trang tra cứu chỉ dựng phần đang xem (Kế
   hoạch, Mở thầu: 20 mục, máy cảm ứng 10; ba trang kia 50 / 25), có nút sang trang và ô **lọc nhanh trên cả danh sách**. Bấm tiêu đề cột
   vẫn xếp cả danh sách; số tổng hợp và tệp Excel vẫn tính trên toàn bộ. (`lib/paged-list.js`)
2. **Tự mở trang e-GP khi chưa chọn gì.** Trên iPad trang e-GP chạy chung luồng xử lý với giao diện, nên nó bận bao lâu thì màn hình đứng
   bấy lâu. Nay mở màn hình thì không mở trang e-GP nào. Máy tính: chọn xong một tiêu chí mới mở sẵn. iPad, iPhone: chỉ tải khi bấm tra cứu; lần mở
   phần mềm đầu tiên trên máy vẫn thử một lần rồi nhớ kết quả 30 ngày (trang e-GP hỏng hay đổi giao diện thì quên ngay, lần sau thử lại).
   (`lib/warm-egp.js`, `safari/src/90-main.js`)
3. **Mở phần mềm trên iPad là tự quét e-GP**, nếu máy có lưu bộ lọc e-GP và 18 giờ qua chưa quét. Hai ô "Quét mỗi ngày" và "Quét bù khi mở"
   ở Cấu hình bật sẵn vì viết cho Chrome trên máy tính; trên iPad "lúc mở" là mỗi lần chạm vào Cùi Bắp. Đo trên máy có kho 3.000 gói: tự
   tải trang e-GP, gửi 4 yêu cầu tìm, màn hình đứng 13–22% của 15 giây đầu, từng nhịp tới 0,71 giây; nay không tải, không gửi gì, đứng 1%,
   dài nhất 0,10 giây. Trên iPad, iPhone hai ô này tắt cho tới khi người dùng tự bật, và phép kiểm tra e-GP hằng tuần (25 truy vấn) không còn tự chạy. (`autoScanOn` trong `lib/pace.js`)
4. **Tra xong kế hoạch thì tự mở lần lượt tới 200 trang chi tiết để lấy giá**, sang trang khác vẫn chạy. Đo với trang e-GP giả lập bận 1,2
   giây mỗi lần mở: sau lượt tra màn hình đứng 96% thời gian, sang trang khác vẫn 91%. Nay chỉ tự đọc các kế hoạch mới phê duyệt nhất (máy
   tính 20, iPad 10); trên iPad đọc từng trang một, nghỉ giữa hai trang, chờ khi người dùng đang chạm hay cuộn, và thôi hẳn khi rời trang.
   Cùng phép đo: 58% trong lúc đọc 10 kế hoạch (từng nhịp dưới 0,35 giây) rồi về 0; sang trang khác là 0%.
5. **Chọn gợi ý tỉnh bằng phím Enter (phím "Xong" trên iPad) là khởi động luôn một lượt tra cả tỉnh** ở trang Kế hoạch, Trúng thầu, Địa
   bàn — lỗi có từ 4.23.0, và đúng là "tự chạy khi chưa chọn Ban". Nay Enter ở ô gợi ý chỉ chọn. Ô gõ tự do: Enter là tra trên máy tính,
   trên máy cảm ứng chỉ cất bàn phím.
6. **Bấm "Tra cứu" ngay sau khi chọn tỉnh thì cú bấm có lúc mất**, vì dòng chữ dưới ô xã/phường đổi số dòng làm nút xê đi.

Kèm theo:
- Trang Kế hoạch hiện số liệu nhanh hơn trên máy có kho 5.000 gói: 1,85 → 1,04 giây; Trúng thầu 3,43 → 1,27 giây (các lệnh lúc mở trang
  không còn đọc cả kho gói).
- Lượt chạy theo giờ hẹn trên iPad chờ người dùng ngơi tay 20 giây rồi mới bắt đầu (lượt lỡ giờ trước đây chạy ngay lúc mở phần mềm). Lượt
  tự kiểm tra các đối thủ đang theo dõi chờ lại trước mỗi đối thủ.
- Sao lưu tự động lên Telegram trên iPad không còn chen vào lúc vừa mở phần mềm: chờ ngơi tay 5 giây, đóng gói từng cụm. Kho 5.000 gói:
  nhịp khựng dài nhất 0,68 → 0,09 giây; nội dung tệp giống hệt.
- Tên kế hoạch không còn trắng chữ khi rê chuột.

### Thay đổi cách dùng — cần biết

- **Giá từng gói đọc theo yêu cầu.** Danh sách e-GP chỉ có tên gói; giá nằm ở trang chi tiết từng kế hoạch. Kế hoạch chưa đọc vẫn nằm
  chung danh sách, mang nhãn **"Chưa đọc giá"**, và **không cộng vào tổng giá**. Bấm *Đọc giá trang này*, *Đọc hết*, hoặc nút trên từng kế
  hoạch; *Dừng đọc* lúc nào cũng được. Tệp Excel có cả kế hoạch chưa đọc, cột giá để trống và ghi rõ.
- Đang đọc giá mà bấm một lượt tra mới thì phần đọc giá nhường ngay, không còn báo "một lượt đang chạy".
- Mở lại trang có dòng *"Kết quả lượt tra trước · … Không có gì đang chạy"*.
- iPad, iPhone: từ lần mở thứ hai thanh trên cùng ghi "Sẵn sàng" thay cho "Đã nối e-GP" cho tới lượt tra đầu tiên. **Lượt tra đầu tiên vì
  thế lâu hơn trước**, bằng đúng thời gian tải trang e-GP (lúc đó mới tải); các lượt sau như cũ.
- **iPad, iPhone: quét tự động tắt sẵn.** Muốn quét mỗi ngày hay quét bù khi mở thì bật ở *Cấu hình › Lịch chạy*; phần mềm chờ ngơi tay 20 giây
  rồi mới quét. Bộ săn người dùng tự đặt giờ vẫn chạy như cũ. Máy tính không đổi.
- iPad, iPhone: biên bản mở thầu đọc từng gói một thay vì hai gói cùng lúc — chậm hơn, đổi lại màn hình không đứng.
- Bộ săn kế hoạch chạy trên iPad mỗi lượt đọc giá tối đa 10 kế hoạch mới nhất; trên Chrome giữ mức cũ 200.

### Kiểm thử

- 41 bài đơn vị mới (`tests/khong-treo-4256`, `tests/doc-gia-theo-yeu-cau-4256` và bốn bài thêm vào tệp cũ). Phá mã có chủ ý 50 chỗ: 49 chỗ bài
  kiểm bắt được, chỗ còn lại không làm đổi hành vi.
- `tools/test/khong-treo.mjs` (Chromium, chạy trên CI): nạp kết quả cũ cỡ lớn, đo màn hình đứng, đếm tab e-GP, đi đúng đường người dùng.
  Chạy trên 4.25.5 thì hỏng 11/12 bước, trên bản này đạt 12/12.
- Kịch bản Safari mới (cuối `tools/test/safari-app.mjs`): cùng việc đó trên nhân Safari cỡ iPad, với trang e-GP giả lập nặng; thêm phần mất mạng
  đúng lúc tra lượt đầu rồi có mạng lại, và mở phần mềm trên máy đã dùng lâu (có bộ lọc, lượt quét cũ, báo thức quá hạn).
- Trường hợp nặng nhất phần mềm cho phép (e-GP trả 2.000 kế hoạch) trên nhân Safari: lấy danh sách 55 giây, quãng đứng dài nhất 0,14 giây;
  đọc giá 0,16 giây; lần lọc nhanh đầu tiên 0,42 giây.
- `tools/test/mock-egp.mjs`: thêm `cpu=N` (trang e-GP bận N mili-giây), `plandetail` (trang chi tiết kế hoạch), `plans=N`.

### Giới hạn

- **Chưa thử trên iPad thật và e-GP thật.** Các số trên đo trong phòng thử; trang e-GP thật nặng hay nhẹ hơn trang giả lập thì chưa biết.
- Bấm tra cứu thì trang e-GP vẫn phải tải: trên iPad màn hình có thể khựng ngắn đúng lúc đó. Đây là giới hạn của cách chạy trong Safari.

**Kênh ổn định của bản Safari:** 4.25.6 · bản dựng `5a2601bbbdd6`.
- Tệp phát hành: 4.555.445 byte, SHA-256 `066ae039…b7d8`. Đủ thông tin trong `safari/dist/phien-ban.json`.
- Đưa lên rạng sáng 24/12/2026 (giờ Việt Nam), sau khi CI đạt 10/10 việc trên `bd92dc6`: Linux, Windows, Chromium, Safari, máy mô phỏng iPad
  mỗi loại hai lượt; bài đầu-cuối Safari 222/222 ở cả hai lượt, có nâng cấp từ đúng tệp 4.25.5 đã phát hành.

## [4.25.5] — 2026-12-23

**Thêm các Ban Quản lý Đầu tư và Xây dựng Thủy lợi của Bộ Nông nghiệp và Môi trường** (người dùng yêu cầu ngày 23/12/2026: "thêm ba
Ban Thủy lợi 1, 7, 10 vào luôn nhé").

Kết quả: **781 → 788 tên** — thêm 3 Ban hiện hành và 4 tên cũ. 781 bản ghi theo tỉnh và 57 mã e-GP đã đối chiếu giữ nguyên.

**Kênh ổn định của bản Safari:** 4.25.5 · bản dựng `d4bc3ea4a26f`.
- Tệp phát hành: 4.486.328 byte, SHA-256 `48f84e2d…b611`. Đủ thông tin trong `safari/dist/phien-ban.json`.
- Đưa lên sáng 23/12/2026 (giờ Việt Nam), sau khi CI đạt trên `742fd24`: Linux, Windows, Chromium, Safari mỗi loại hai lượt; bài đầu-cuối
  Safari 204/204 ở cả hai lượt, có nâng cấp từ đúng tệp 4.25.4 đã phát hành; máy mô phỏng iPad (lượt đầu GitHub không có máy Mac nhận việc,
  chưa chạy bước nào, chạy lại một lần).
- Trùng từng byte với tệp mà các bài đầu-cuối tại chỗ (204/204) đã chạy. Trên kênh chỉ `cuibap.js` và `phien-ban.json` đổi.
- Máy đang dùng bản cũ sẽ thấy hộp "Có bản mới" và được hỏi trước khi cập nhật.

### Thêm

- **Ban Thủy lợi 1, 7, 10.** Đây là Ban của Bộ, mỗi Ban làm chủ đầu tư ở nhiều tỉnh, nên hiện trong gợi ý của từng tỉnh mình phụ
  trách, ngay sau các Ban của tỉnh, và ghi rõ "Bộ Nông nghiệp và Môi trường":
  - *Thủy lợi 7:* Đà Nẵng, Quảng Ngãi, Gia Lai, Đắk Lắk, Khánh Hòa, Lâm Đồng — Quyết định 3564/QĐ-BNNMT ngày 29/8/2025.
  - *Thủy lợi 10:* Đồng Nai, TP.HCM, Tây Ninh, Đồng Tháp, Vĩnh Long, Cần Thơ, An Giang, Cà Mau — Quyết định 3565/QĐ-BNNMT, hiệu lực
    từ 01/9/2025.
  - *Thủy lợi 1:* 20 tỉnh/thành còn lại, từ Huế trở ra. 14 tỉnh có trong các quyết định thành lập năm 2006 (117, 114/2006/QĐ-BNN);
    6 tỉnh là suy ra — xem "Giới hạn".
- **Tên cũ của bốn Ban đã sáp nhập năm 2025**, để tìm hồ sơ đăng trước đó: Ban Thủy lợi 8 (nay là Ban 7), Ban Thủy lợi 9 (nay là Ban
  10), Ban Thủy lợi 2 và 4 (nay là Ban 1). Nằm cuối danh sách, ghi rõ Ban nào thay.
- Gõ "thủy lợi 7", "BQL thủy lợi 7", có dấu hay không dấu đều ra; "Thủy lợi 1" không lẫn với "Thủy lợi 10". Chưa chọn tỉnh thì gõ kèm
  tên tỉnh ("thủy lợi 7 lâm đồng") cũng ra.
- Ba Ban này chưa có mã e-GP nên tìm theo tên. Khi phần mềm gặp mã của Ban đó trong một hồ sơ e-GP ở bất kỳ tỉnh nào thuộc vùng, mã ấy
  được dùng cho mọi tỉnh Ban đó phụ trách; hồ sơ ở ngoài vùng thì để riêng.

### Sửa

- **Tìm gói bị khựng trên máy đã dùng nhiều — lỗi do danh mục lớn lên ở 4.25.3 và 4.25.4.** Mỗi lần nạp thêm hồ sơ, phần mềm so từng
  Ban trong danh mục với từng đơn vị đã thấy trên e-GP. Danh mục tăng từ 173 lên 781 tên nên việc này chậm khoảng 4,5 lần. Đo trên
  nhân Safari: máy đã thấy 300 đơn vị mất 0,74 giây mỗi lần nạp, 1.500 đơn vị mất 3,4 giây. Nay tra thẳng theo tỉnh và tên: còn
  0,07 và 0,12 giây. Cách nối mã giữ nguyên: so với 4.25.4 trên cùng dữ liệu, danh sách, mã và thứ tự gợi ý giống hệt.
- README ghi 449 Ban hiện hành chỉ có tin báo chí làm nguồn; đúng là 456 (số trong mục 4.25.4 dưới đây đã đúng).

### Thay đổi

- **Thứ tự gợi ý:** Ban của cả tỉnh → Ban của Bộ → Ban khu vực, trực thuộc, chuyên một việc → Ban xã/phường → tên cũ. Tỉnh chỉ có Ban
  khu vực (Quảng Ninh, Phú Thọ) thì các Ban đó vẫn đứng trước Ban của Bộ.
- `tools/danh-muc/cap-nhat-danh-muc.mjs` nhận thêm phần `ministry`: Ban của Bộ nằm ở danh sách riêng (`ministryBoards`), ghi tên Bộ và
  các tỉnh phụ trách, không ghi tên một tỉnh. Công cụ từ chối bản ghi thiếu nguồn, sai tỉnh hoặc tự điền mã.

### Giới hạn — cần biết khi dùng

- **Chưa đối chiếu trên e-GP thật.** Nếu chọn Ban mà không ra kết quả, gõ ngắn hơn vào ô Chủ đầu tư, ví dụ "thủy lợi 7".
- **Ban Thủy lợi 1 ở Hải Phòng, Huế, Hưng Yên, Quảng Ninh, Quảng Trị, Thanh Hóa là suy ra:** đây là phần còn lại ngoài vùng của Ban 7 và
  Ban 10, chưa thấy văn bản nêu tên các tỉnh này. Ghi chú của bản ghi nói rõ.
- Ban Thủy lợi 2 và 4: mốc "tên cũ" ghi theo ngày ký Quyết định 1811/QĐ-TTg (23/8/2025, yêu cầu xong trước 01/01/2026), chưa đọc
  quyết định sáp nhập riêng của Bộ.
- Chưa đưa vào Ban Thủy lợi 3 (Thanh Hóa) và Ban Thủy lợi 5 (Quảng Bình, Quảng Trị, Thừa Thiên Huế cũ): Quyết định 1811/QĐ-TTg yêu cầu kết thúc
  hoạt động hai Ban này, chuyển việc cho hai công ty khai thác công trình Cửa Đạt và Tả Trạch. Không thấy hai Ban làm chủ đầu tư trong các
  bài Báo Đấu thầu năm 2026 đã đọc.

## [4.25.4] — 2026-12-22

**Danh mục Ban quản lý dự án, đợt hai — và hai lỗi làm người dùng tưởng thiếu Ban, thiếu hồ sơ.** Làm tiếp yêu cầu của người dùng ngày
22/12/2026 ("cập nhật hết tất cả các tỉnh thành") sau khi người dùng mở thêm 18 trang mạng cho máy làm việc.

Kết quả: **278 → 781 bản ghi** — 674 Ban hiện hành và 107 tên cũ; 57 mã e-GP đã đối chiếu giữ nguyên.
- 491 Ban cấp xã, phường, đặc khu ở 27 tỉnh/thành (4.25.3 có 124, ở 21 tỉnh/thành). Nhiều nhất: Hà Nội 126, TP.HCM 98, Tây Ninh 33.
- 183 Ban cấp tỉnh, khu vực và Ban chuyên một việc.
- Trong 173 bản ghi gốc, 147 đã thấy lại ở nguồn mới; 26 **chưa thấy lại** và giữ nguyên (Sơn La 13, Lâm Đồng 5, còn lại
  rải rác ở 6 tỉnh/thành).

**Kênh ổn định của bản Safari:** 4.25.4 · bản dựng `381d0a67f1e2`.
- Tệp phát hành: 4.464.234 byte, SHA-256 `8562cec7…e43e`. Đủ thông tin trong `safari/dist/phien-ban.json`.
- Đưa lên rạng sáng 23/12/2026 (giờ Việt Nam), sau khi CI đạt 11/11 việc trên `ecc1d45`: Linux, Windows, Chromium, Safari và máy
  mô phỏng iOS mỗi loại hai lượt; bài đầu-cuối Safari 194/194 ở cả hai lượt, có nâng cấp từ đúng tệp 4.25.3 đã phát hành.
- Trùng từng byte với tệp mà các bài đầu-cuối tại chỗ (194/194) đã chạy. Trên kênh chỉ `cuibap.js` và `phien-ban.json` đổi.
- Máy đang dùng bản cũ sẽ thấy hộp "Có bản mới" và được hỏi trước khi cập nhật.

### Sửa

- **Khung gợi ý của ô Chủ đầu tư quá hẹp nên mỗi lần chỉ thấy MỘT Ban.** Trên iPad dọc (1024×1366) khung chỉ rộng bằng ô nhập,
  204 px, cao 340 px, mỗi Ban chiếm gần hết khung — dễ tưởng tỉnh chỉ có một Ban. Nay khung rộng tới 600 px, cao tới 560 px,
  mỗi Ban hai dòng; đầu khung ghi số gợi ý và nhắc cuộn xuống khi còn. Đo bằng nhân Safari: chọn Đồng Nai thấy cùng lúc 5/5 dòng
  trên iPad, 4/5 trên iPhone. Hiện tới 40 Ban một lượt (trước là 20) nên Lâm Đồng ra đủ 31. Dùng chung cách đặt chỗ với ô chọn
  tỉnh: không tràn màn hình, không nằm dưới bàn phím. Đã xem ở cả 9 trang có ô này, ba cỡ màn hình.
- **Ô "Xã / Phường / Ban QLDA"** (Kế hoạch, Tìm gói, Thị trường, Bộ săn) cũng liệt kê Ban nên sửa cùng lúc: khung rộng tới 600 px
  (trước 300 px), cuộn được tới 300 dòng (trước 80). Ban của tỉnh và Ban khu vực đứng đầu, rồi xã/phường, rồi Ban cấp xã và tên cũ —
  Hà Nội nay có 126 Ban cấp xã, xếp như cũ thì mở ô ra không thấy xã/phường nào. Khi e-GP chưa trả danh mục xã/phường, ô này vẫn
  báo lỗi như cũ nhưng vẫn chọn được Ban, vì danh mục Ban nằm sẵn trong phần mềm.
- **Chọn đúng Ban mà vẫn sót hồ sơ.** Đồng Nai, Bắc Ninh, Quảng Ninh vừa đổi từ tỉnh sang thành phố: hồ sơ đăng trước đó trên
  e-GP ghi "… **tỉnh** Đồng Nai", danh mục ghi "… **thành phố** Đồng Nai", mà e-GP đòi khớp mọi chữ. Nay tên gửi lên ô tìm bỏ
  chữ "tỉnh"/"thành phố" đứng trước tên tỉnh, nên hồ sơ ghi "tỉnh", "thành phố" hay "TP." đều ra. Đo trên 67 Ban tìm theo tên
  có đuôi này, mỗi Ban bốn cách ghi: trước đây 192 trong 268 cách ghi bị loại oan, nay không còn.
- **7 Ban được tìm bằng tên ngắn hơn** khi đã chọn tỉnh, vì tin đấu thầu cho thấy hồ sơ không ghi kèm tên tỉnh/thành: ba Ban cấp
  thành phố của TP.HCM, Ban giao thông Sơn La, Ban vốn ODA Cần Thơ, Ban số 1 Hưng Yên (tên cũ), Ban khu vực Thủ Đức (tên cũ).
- **Sai mốc ngày của Đồng Nai.** Bản 4.25.3 ghi Ban cũ "đã tổ chức lại từ 17/11/2026"; đúng là **25/07/2026**, ngày quyết định
  thành lập ba Ban mới (Tuổi Trẻ, Nhân Dân). 17/11/2026 chỉ là ngày ban hành quy định chức năng.
- Tên đúng của một Ban Đắk Lắk: "Ban Quản lý **các** dự án đầu tư xây dựng khu vực phía Đông tỉnh Đắk Lắk".

### Thêm

- **Tên cũ của các Ban vừa tổ chức lại (107)**, để tìm hồ sơ đăng trước đó, mỗi tên kèm mốc và lý do:
  - *TP.HCM (41):* 37 Ban khu vực (Quận 1 … Phú Giáo) theo Quyết định 699/QĐ-UBND, và 4 Ban cấp tỉnh của Bình Dương, Bà Rịa -
    Vũng Tàu theo Quyết định 570, 571/QĐ-UBND — hiệu lực 01/02/2026.
  - *Cần Thơ (28)* Ban khu vực giải thể tháng 5/2026; *Hải Phòng (15)* từ 01/02/2026; *Huế (6)* từ 01/10/2026; *Điện Biên (4)*
    từ 15/4/2026; *Đồng Nai, Hưng Yên, Lào Cai, Ninh Bình* mỗi nơi 2; *Đồng Tháp, Quảng Trị, Đà Nẵng, Cà Mau, Nghệ An* mỗi nơi 1.
- **Nối tên cũ với Ban thay thế.** Dòng gợi ý của Ban mới ghi "thay cho Ban … khu vực Quận 12", của tên cũ ghi "từ 01/02/2026 thay
  bằng Ban … phường Thới An". Gõ "quận 12" ra cả hai, Ban đang hoạt động đứng trước. Chỉ nối ở nơi nguồn nêu rõ (51 tên cũ).
- **Ban hiện hành mới:** 26 Ban khu vực của Vĩnh Long; Ban nông nghiệp và phát triển nông thôn Gia Lai; Ban Thuận Bắc (Khánh Hòa);
  Ban Đồng Hới (Quảng Trị); Ban khu vực Phú Quốc (An Giang); Ban công trình y tế Cần Thơ; Ban khu kinh tế, công nghiệp và Ban
  di tích Cố đô Huế; Ban di tích Cổ Loa - Thành cổ Hà Nội; và các Ban cấp xã nói trên.
- Gõ "Ban QLDA …" hoặc "Ban QLDA ĐTXD …" vẫn ra đúng Ban dù danh mục chỉ lưu tên đủ.
- `tools/danh-muc/bao-dau-thau.py`: liệt kê, tải và rút tên chủ đầu tư từ Báo Đấu thầu, để các đợt rà sau làm lại được.

### Thay đổi

- **Thứ tự gợi ý:** Ban của cả tỉnh → Ban khu vực, trực thuộc, chuyên một việc → Ban xã/phường → tên cũ. Trước đây Ban số 1, 2, 3
  Lâm Đồng nằm sau 27 Ban khu vực. Ban có tên không nói rõ cấp (phường Tô Châu ở An Giang, 9 xã/phường ở Bắc Ninh; Buôn Hồ, Tuy Hòa,
  Nghi Sơn, Bắc Sông Hương… gọi theo địa danh) cũng được xếp đúng nhóm.
- Nhãn "Theo báo chí" cho Ban chỉ có Tuổi Trẻ, Tiền Phong, Nhân Dân, Báo Lào Cai làm nguồn. Dòng độ phủ của danh mục ghi "văn bản
  chính thức hoặc tin báo chí".
- *Bài thử (phần mềm không đổi):* kịch bản nâng cấp tìm lời nhắc "Có bản mới" sau khi chạy xong cả một lượt tìm gói, trong khi lời
  nhắc tự ẩn sau 9 giây — máy bận là báo hỏng oan. Dựng lại được khi ép tải (bài cũ hỏng 6/8 bước, bài mới đạt 8/8); nay xem lời
  nhắc ngay khi phần mềm vừa mở.

### Giới hạn — cần biết khi dùng

- **Chưa đối chiếu trên e-GP thật.** 724 bản ghi chưa có mã e-GP và được tìm theo tên. 456 Ban hiện hành chỉ có tin báo chí (chủ yếu
  Báo Đấu thầu, chép tên chủ đầu tư từ Hệ thống mạng đấu thầu quốc gia) làm nguồn, và được ghi rõ như vậy.
- **23 trong 126 Ban của Hà Nội được ghép tên theo mẫu chung** ("Ban Quản lý dự án đầu tư - hạ tầng xã/phường …"): Hà Nội lập Ban ở
  cả 126 xã, phường, 103 Ban đã thấy đích danh, 23 Ban này thì chưa. Ghi chú của từng bản ghi nói rõ.
- Đồng Nai: 22 Ban khu vực cũ gộp trong một dòng tên chung "Ban Quản lý dự án khu vực" vì chưa có danh sách tên đủ.
- Danh mục chưa phải kiểm kê toàn bộ: xã, phường không xuất hiện trên Báo Đấu thầu trong năm 2026 thì chưa có. Việc còn lại ghi ở
  `tools/danh-muc/nghien-cuu-2026-12/GHI-CHU.md`, phần 4.

## [4.25.3] — 2026-12-22

**Rà lại danh mục Ban quản lý dự án của cả 34 tỉnh/thành.** Người dùng báo (iPad, màn hình "Kế hoạch lựa chọn nhà
thầu", 22/12/2026): chọn Đồng Nai chỉ ra **một** Ban cũ, trong khi tỉnh đã tách thành Ban giao thông, Ban dân dụng,
Ban nông nghiệp, và nhiều tỉnh khác cũng đã sắp xếp lại. Danh mục trước đó rà ngày 05/10/2026.

Kết quả: **173 → 278 bản ghi** (275 Ban hiện hành + 3 tên cũ được giữ lại), 57 mã e-GP đã đối chiếu giữ nguyên.
- Thêm 105 bản ghi ở 24 tỉnh/thành: 28 Ban cấp tỉnh, 3 Ban khu vực (Cà Mau), 73 Ban cấp xã/phường, 1 tên cũ (Hưng Yên).
- 57 Ban đang có được **thấy lại** trong nguồn quý IV/2026 (thêm nguồn, ghi ngày rà mới).
- 2 Ban đã tổ chức lại chuyển thành **tên cũ** (Đồng Nai, Hưng Yên) — xem mục "Thay đổi".
- 114 bản ghi còn lại **chưa thấy lại** trong đợt này và giữ nguyên như bản 05/10/2026 (nhiều nhất: Lâm Đồng 30,
  TP.HCM 33 Ban phường/xã, Sơn La 16).

**Kênh ổn định của bản Safari:** 4.25.3 · bản dựng `acd89260e7af`.
- Tệp phát hành: 3.584.956 byte, SHA-256 `c4f35eab…4141`. Đủ thông tin trong `safari/dist/phien-ban.json`.
- Đưa lên ngày 22/12/2026, sau khi CI đạt 9/9 việc trên `aeea38b`: Linux, Windows, Chromium, Safari mỗi loại hai
  lượt; máy mô phỏng iOS; bài đầu-cuối Safari 184/184 ở cả hai lượt, có nâng cấp từ đúng tệp 4.25.2 đã phát hành.
- Trên `05260fb` một trong hai lượt Safari hỏng 1/184 bước (kịch bản 33, "logo đặt sẵn"): bài thử đọc thanh điều hướng
  ngay sau khi mở lại trang, trước khi trang kịp dựng. Dựng lại được khi máy bận (hỏng 6/6 lượt), sửa bài thử ở
  `aeea38b` (đạt 6/6); phần mềm không đổi. Việc iOS lần đầu bị GitHub huỷ vì không có máy Mac nhận việc (chưa chạy
  bước nào); chạy lại thì đạt.
- Bản dựng trùng với bản đã chạy các bài đầu-cuối tại chỗ và trên CI. Trên kênh chỉ `cuibap.js` và `phien-ban.json` đổi.
- Máy đang dùng bản cũ sẽ thấy hộp "Có bản mới" và được hỏi trước khi cập nhật.

**Nguồn của đợt rà, và giới hạn của nó.** Từ máy làm việc chỉ đọc được hai loại nguồn:
1. Nguyên văn văn bản của UBND/HĐND cấp tỉnh trên luatvietnam.vn (quyết định quy định chức năng, quy chế phối hợp, nghị
   quyết và quyết định giao kế hoạch đầu tư công — các văn bản này ghi tên chủ đầu tư).
2. Tin đấu thầu của Báo Đấu thầu (cơ quan của Bộ Tài chính) từ tháng 9 đến 22/12/2026: gần 500 bài, mục "Điểm tin kế
   hoạch lựa chọn nhà thầu" ghi tên chủ đầu tư kèm tên tỉnh, lấy từ Hệ thống mạng đấu thầu quốc gia.

Cổng thông tin các tỉnh và phần lớn báo khác không đọc được (mạng của máy làm việc không cho phép). **Chưa đối chiếu
trực tiếp trên e-GP.** Ban mới chưa có mã e-GP nên phần mềm tìm theo tên; tên trên e-GP có thể viết khác tên pháp lý
(có hay không "tỉnh", "TP." hay "thành phố"). Mọi nguồn trích trong tệp rà soát đều được máy kiểm lại: tên Ban phải có
trong chính văn bản hoặc bài báo đó.

### Thêm

- **Ban cấp tỉnh mới (28), kèm nguồn:**
  - *Đồng Nai (3):* Ban QLDA Đầu tư xây dựng Công trình giao thông / dân dụng / nông nghiệp thành phố Đồng Nai —
    QĐ 121, 122, 120/2026/QĐ-UBND ngày 17/11/2026.
  - *Hưng Yên (3):* Ban QLDA ĐTXD công trình giao thông / dân dụng / nông nghiệp — QĐ 3057/QĐ-UBND ngày 29/9/2026
    (viện dẫn trong QĐ 3428/QĐ-UBND ngày 03/11/2026), QĐ 67/2026/QĐ-UBND ngày 30/11/2026.
  - *Nghệ An (2):* Ban QLDA công trình giao thông Nghệ An; Ban QLDA Nông nghiệp và Môi trường Nghệ An —
    QĐ 83/2026/QĐ-UBND ngày 02/12/2026.
  - *Cà Mau (2):* Ban QLDA xây dựng công trình giao thông Cà Mau (QĐ 021/2025/QĐ-UBND; NQ 45/NQ-HĐND ngày 13/11/2026);
    Ban QLDA công trình Nông nghiệp tỉnh Cà Mau (NQ 45/NQ-HĐND).
  - *Lào Cai (2):* Ban QLDA ĐTXD tỉnh Lào Cai; Ban QLDA ĐTXD công trình giao thông tỉnh Lào Cai — NQ 40/NQ-HĐND ngày
    11/8/2026.
  - *Thái Nguyên (2):* Ban QLDA ĐTXD các công trình dân dụng và công nghiệp tỉnh Thái Nguyên (NQ 366/NQ-HĐND ngày
    17/11/2026); Ban Quản lý các dự án vốn nước ngoài tỉnh Thái Nguyên (NQ 365/NQ-HĐND).
  - *An Giang:* Ban QLDA Đầu tư Xây dựng - Giao thông tỉnh An Giang — QĐ 4039/QĐ-UBND ngày 26/8/2026.
  - *Phú Thọ:* Ban QLDA Khu vực Vĩnh Phúc — QĐ 30/2025/QĐ-UBND; NQ 38/NQ-HĐND ngày 14/10/2026.
  - *Quảng Ngãi:* Ban QLDA ĐTXD các công trình dân dụng và công nghiệp tỉnh Quảng Ngãi — QĐ 168/2026/QĐ-UBND ngày
    02/12/2026.
  - *Thanh Hóa:* Ban QLDA ĐTXD các công trình dân dụng và công nghiệp Thanh Hóa — QĐ 3707/QĐ-UBND ngày 03/11/2026,
    QĐ 96/2026/QĐ-UBND ngày 15/9/2026.
  - *TP.HCM:* Ban QLDA ĐTXD hạ tầng đô thị Thành phố Hồ Chí Minh — NQ 126 và 158/NQ-HĐND (30/10 và 09/12/2026).
  - *Gia Lai:* Ban Quản lý các dự án đầu tư xây dựng tỉnh Gia Lai — QĐ 1736/QĐ-UBND ngày 10/9/2025, QĐ 4967/QĐ-UBND
    ngày 21/11/2026.
  - *Chỉ có Báo Đấu thầu làm nguồn (8):* Hà Nội (Ban công trình giao thông; Ban công trình hạ tầng kỹ thuật và nông
    nghiệp), Hà Tĩnh (Ban công trình giao thông và phát triển đô thị; Ban công trình nông nghiệp và phát triển nông
    thôn; Ban khu vực Khu kinh tế), Quảng Ninh (Ban khu vực II), Đà Nẵng (Ban Quản lý các dự án đầu tư cơ sở hạ tầng ưu
    tiên), Cần Thơ (Ban QLDA sử dụng vốn ODA).
- **Ban cấp xã/phường (73) và Ban khu vực ở Cà Mau (3)** theo tin kế hoạch lựa chọn nhà thầu của Báo Đấu thầu quý
  IV/2026: Hà Nội 23, TP.HCM 14, Bắc Ninh 6, Hưng Yên 6, Phú Thọ 4, Tây Ninh 4, và 1–2 Ban ở 12 tỉnh/thành khác. Chỉ
  lấy khi bài báo ghi tên tỉnh ngay sau tên Ban.
- **Nhãn "Theo Báo Đấu thầu"** cho Ban chỉ có tin của Báo Đấu thầu làm nguồn (84 Ban). Trước đây mọi Ban trong danh mục
  đều ghi "Nguồn chính thức"; tin báo không phải văn bản của cơ quan nhà nước nên không được ghi như vậy.
- **Công cụ cập nhật danh mục** `tools/danh-muc/cap-nhat-danh-muc.mjs` và tệp rà soát
  `tools/danh-muc/ra-soat-2026-12.json` (ghi từng thay đổi kèm nguồn, ngày, lý do). Công cụ từ chối ghi khi: nguồn không
  phải https hoặc thiếu ngày, ngày ở sau ngày rà, có mã e-GP hay mã số thuế trong tệp rà soát, trùng tên trong một
  tỉnh, hoặc một tỉnh hết Ban hiện hành. Mã e-GP đã đối chiếu chỉ đi theo đúng pháp nhân cũ.
- `tests/danh-muc-4253.test.mjs` (10 bài) và tệp thử nâng cấp từ đúng bản 4.25.2 đã phát hành.

### Thay đổi

- **Ban đã tổ chức lại không bị xoá mà chuyển thành "Tên cũ".** Hồ sơ đăng trước ngày tổ chức lại vẫn mang tên cũ trên
  e-GP (Báo Đấu thầu ngày 24/11/2026 còn gọi "Ban Quản lý dự án đầu tư xây dựng TP. Đồng Nai"). Bản ghi tên cũ vẫn
  chọn được, mang chữ "(tên cũ)" trong dòng gợi ý, nhãn "Tên cũ · đã tổ chức lại từ …", và luôn xếp cuối danh sách.
  - Đồng Nai: Ban QLDA ĐTXD thành phố Đồng Nai — quy định chức năng bị bãi bỏ từ 17/11/2026 (Điều 2 QĐ 120/2026/QĐ-UBND).
  - Hưng Yên: Ban QLDA ĐTXD số 1 và số 02 — tổ chức lại theo QĐ 3057/QĐ-UBND ngày 29/9/2026.
- **Thứ tự gợi ý:** Ban cấp tỉnh trước, Ban cấp xã/phường sau, tên cũ cuối cùng. Trước đây xếp thuần theo bảng chữ cái,
  nên ở tỉnh có nhiều Ban cấp xã, Ban cấp tỉnh bị lẫn vào giữa.
- Dòng dưới ô chọn xã/phường đổi thành "… đơn vị có nguồn trong danh mục (văn bản chính thức hoặc tin của Báo Đấu
  thầu) · rà soát 2026-12-22".

### Chưa chắc — cần rà thêm khi đọc được cổng thông tin các tỉnh

- **Cần Thơ:** có tin (chưa đọc được nguyên văn) rằng 28 Ban khu vực đã giải thể giữa năm 2026. Hai Ban khu vực Vĩnh
  Thạnh và Vị Thủy trong danh mục giữ nguyên, chưa xác nhận còn hoạt động.
- **Sơn La, Lai Châu, Cao Bằng, phần lớn Lâm Đồng, Huế, Đồng Tháp, Quảng Trị, Điện Biên, Tuyên Quang:** không thấy văn
  bản nào trong đợt này nói các Ban đang có đã đổi, nhưng cũng chỉ thấy lại được một phần.
- **Đắk Lắk:** 7/8 Ban thấy lại trong NQ 50/NQ-HĐND ngày 09/12/2026; "Ban khu vực phía Đông" thì không.
- Danh mục vẫn **chưa phải kiểm kê đầy đủ**: cả nước có hàng trăm Ban cấp xã/phường, danh mục mới có 120.

## [4.25.2] — 2026-12-19

**e-GP đổi cách gửi yêu cầu tìm kiếm: gộp 3 truy vấn trong một yêu cầu.** Từ 19/12/2026 người dùng trên iPad (Safari,
4.25.1, màn hình "Mở thầu · Chờ kết quả", Lâm Đồng · Xây lắp · 7 ngày gần đây) gặp lỗi tra cứu "e-GP gửi yêu cầu tìm
kiếm theo dạng mới mà tiện ích chưa biết, nên chưa gắn được tiêu chí (dạng yêu cầu: `mảng[3]{pageSize,pageNumber,
query[1]}`)". Bản này sửa lỗi đó cho cả tiện ích Chrome và bản Safari (hai bản dùng chung từng ký tự `page-hook.js`).

**Kênh ổn định của bản Safari:** 4.25.2 · bản dựng `ac29565cf961`.
- Tệp phát hành: 3.354.743 byte, SHA-256 `9638c42e…157e`. Đủ thông tin trong `safari/dist/phien-ban.json`.
- Đưa lên ngày 19/12/2026, sau khi CI đạt 9/9 việc trên `1435b12`:
  - Linux, Windows, Chromium, Safari: mỗi loại hai lượt;
  - máy mô phỏng iOS;
  - bài đầu-cuối Safari 176/176 ở cả hai lượt, có kịch bản gộp 3 truy vấn và nâng cấp từ đúng tệp 4.25.1;
  - Chromium chạy `shape=batch3`, `batch3t`, `batch3,side,sidemulti,wrap`: đều đạt 2/2 ở cả hai lượt.
- Bản dựng trùng với bản đã chạy các bài đầu-cuối tại chỗ và trên CI.
- Trên kênh chỉ `cuibap.js` và `phien-ban.json` đổi.
- Máy đang dùng bản cũ sẽ thấy hộp "Có bản mới" và được hỏi trước khi cập nhật.

### Sửa

- **Tra cứu báo "dạng mới mà tiện ích chưa biết" ở mọi màn hình tra cứu e-GP.**
  - *Nguyên nhân:* từ 4.17.3, `page-hook.js` cố ý bỏ qua mọi yêu cầu tìm kiếm có dạng mảng nhiều phần tử. Lý do lúc đó:
    mảng nhiều phần tử khi ấy chỉ là yêu cầu *đếm* gộp, và thay `query` vào đó sẽ sinh trang kết quả giả. Nay e-GP gửi
    **mọi** lượt tìm dưới dạng mảng 3 truy vấn, nên không lần thao tác nào gắn được tiêu chí. `content.js` thử hết các
    cách rồi báo đúng câu trong ảnh chụp.
  - *Sửa:*
    - Mảng 2–10 phần tử mà mọi phần tử đều là truy vấn tìm kiếm (`query` là mảng 1–5 đối tượng) nay được gắn tiêu chí.
    - Nếu đúng một phần tử có bộ lọc `type` trùng loại hồ sơ đang tra cứu, chỉ phần tử đó được thay. Nếu không, mọi
      phần tử được thay.
    - Trang kết quả được đọc ở đúng vị trí của truy vấn đã thay trong câu trả lời: câu trả lời là mảng, hoặc nằm trong
      `data`/`responses`/`results` với đúng số phần tử. Khi thay mọi phần tử, đọc ở phần tử có `pageNumber` lớn nhất.
    - Yêu cầu đếm gộp (mọi phần tử xin ≤ 1 bản ghi) vẫn được coi là yêu cầu phụ và không bị đụng tới.
    - Không đọc phỏng đoán: nếu câu trả lời không tách được theo từng truy vấn, phần mềm báo lỗi và nêu dạng câu trả lời,
      chứ không lấy nhầm dữ liệu của truy vấn khác.
  - *Lời báo lỗi rõ hơn:* dạng yêu cầu nay nêu từng dạng phần tử khác nhau và loại hồ sơ của mỗi phần tử, ví dụ
    `mảng[3] {pageSize,pageNumber,query[1]} | {dem}; loại: es-notify-contractor,?,-`. `content.js` hiện lý do mà hook
    gửi lên, thay cho câu chung "Phản hồi e-GP không có bảng kết quả hợp lệ".
  - *Chưa biết chắc:* ba truy vấn trên e-GP thật khác nhau thế nào, và e-GP thật trả lời dưới dạng gì. Cách sửa phủ các
    dạng có thể có và **không bao giờ đọc nhầm**. Nếu e-GP thật trả lời theo dạng khác, câu báo lỗi mới sẽ nêu đúng dạng
    đó để sửa tiếp. Bản sửa mới chỉ được kiểm trong máy chủ e-GP giả lập, chưa chạy trên e-GP thật.
- **Bản Safari: hộp "Có bản mới" có thể cắt mất câu "Bản mới chỉ thay khi anh đồng ý."** Hộp báo chỉ hiện 400 ký tự.
  Lời nhắn được ghép từ 3 ý đầu của ghi chú phát hành rồi tới câu này, nên ghi chú dài đẩy câu đó ra khỏi khung. Lỗi do
  bài đầu-cuối Safari bắt được, khi đang soạn ghi chú cho chính bản này.
  - Sửa: hàm `updateMessage` trong `safari/src/80-phat-hanh.js` lấy trọn từng ý còn vừa khung và luôn giữ câu cuối.
  - Bản đang cài trên các máy vẫn hiện theo cách cũ. Vì vậy ghi chú của 4.25.2 được viết đủ ngắn (361 ký tự).
    `tests/ghi-chu-phat-hanh-4252.test.mjs` giữ giới hạn này cho các bản sau.

### Kiểm thử

- `tests/nhieu-truy-van-4252.test.mjs` (mới, 14 bài):
  - đúng dạng trong ảnh chụp;
  - đọc theo `pageNumber` lớn nhất;
  - chỉ thay phần tử trùng loại;
  - câu trả lời là một đối tượng (chỉ nhận khi đã thay mọi phần tử);
  - câu trả lời bọc trong `data`/`responses`/`results`;
  - câu trả lời sai số phần tử;
  - đường fetch và XHR;
  - JSON mã hoá hai lần;
  - dạng phần tử lạ;
  - câu trả lời mảng một phần tử;
  - lời báo lỗi đưa lên `content.js`;
  - yêu cầu đếm gộp với pageSize 0/1 dạng số và dạng chuỗi.
  
  Với `page-hook.js` của 4.25.1, chỉ 1 trong 13 bài đầu đạt.
- `tests/cau-truc-moi-4172.test.mjs`: bài "mảng nhiều truy vấn" đổi theo hành vi mới.
- Máy chủ e-GP giả lập có hai chế độ mới:
  - `shape=batch3`: mảng 3 truy vấn giống hệt nhau;
  - `shape=batch3t`: 3 truy vấn với 3 bộ lọc `type` khác nhau.
  
  Giả lập trả lời từng truy vấn theo thứ tự. Nhật ký ghi `SEARCH page=… (gộp N truy vấn)`.
- Bài đầu-cuối Chromium "Mở thầu · Chờ kết quả" (`bidopen-scan.mjs`):
  - **`page-hook.js` của 4.25.1 dưới `shape=batch3`: hỏng 2/2 lượt**, đúng câu báo lỗi trong ảnh;
  - bản mới dưới `shape=batch3`, `shape=batch3t`, `shape=batch3,wrap` và `shape=batch3,side,sidemulti,wrap`: đạt 2/2
    lượt, đọc đủ 137/137 bản ghi;
  - tám dạng yêu cầu cũ vẫn đạt 2/2.
  
  CI chạy thêm `shape=batch3`, `shape=batch3t` và `shape=batch3,side,sidemulti,wrap`.
- Bài đầu-cuối Safari (`safari-app.mjs`) có thêm kịch bản "e-GP GỘP 3 TRUY VẤN": dấu trang thật, nhân WebKit, phải ra
  đúng 137 · khớp 115. Chạy tại chỗ: lần đầu ĐẠT 167/168, hỏng đúng bước hộp "Có bản mới" (xem mục Sửa). Sau khi sửa:
  ĐẠT 168/168.
- Thử nâng cấp từ **đúng tệp 4.25.1 đã phát hành** (bản đang chạy trên các máy):
  - tệp thử: `tools/test/fixtures/cuibap-4.25.1-48356daa9f57.js.gz`, SHA-256 trùng `phien-ban.json` của 4.25.1;
  - kịch bản gồm: hỏi trước, để sau, cập nhật, quay về, tự cứu, mất mạng tới GitHub;
  - kết quả tại chỗ: ĐẠT 8/8 bước.

### Không đổi

- Phần mềm vẫn không tự gọi API tìm kiếm của e-GP. Tiêu chí chỉ được gắn vào yêu cầu do chính trang e-GP gửi (e-GP có
  reCAPTCHA).

## [4.25.1] — 2026-12-01

**Bản Safari: lần mở đầu tiên trên một máy mới — trang "Bắt đầu sử dụng" hiện ngay và chỉ một lần.** Bản sửa nhỏ, phát
hành vài giờ sau 4.25.0. Lượt CI chạy trên chính commit phát hành 4.25.0 (`2879793`) có hai việc hỏng — một việc Safari
và một việc Chromium, mỗi việc là một trong hai lượt chạy song song mà lượt kia cùng commit đạt. Không chạy lại cho qua:
cả hai được truy tới nguyên nhân. Một là **lỗi của phần mềm**, có từ bản Safari đầu tiên (mục Sửa); một là **bài thử chờ
sai cách** (mục Kiểm thử). Tiện ích Chrome (bản máy tính) không đổi gì ngoài số bản.

**Kênh ổn định của bản Safari:** 4.25.1 · bản dựng `48356daa9f57` (3.346.839 byte, SHA-256 `01ac4d7b…7ff9` — đủ trong
`safari/dist/phien-ban.json`), đưa lên ngày 01/12/2026 sau khi CI đạt 10/10 việc trên `aa3402f` (Linux, Windows,
Chromium, Safari và máy mô phỏng iOS, mỗi loại hai lượt; bài đầu-cuối Safari 166/166 và bài đo bảng 31/31 phép kiểm ·
100 lượt đo · 0 vi phạm ở cả hai lượt, đều chạy đúng bản dựng này; bài "Kho lịch sử" đạt ở cả hai lượt Chromium). Tệp
phát hành trùng từng byte với tệp bài đầu-cuối đã chạy tại chỗ. Trên kênh chỉ `cuibap.js` và `phien-ban.json` đổi;
`dau-trang.txt`, `dau-trang-2.txt`, `cuibap.user.js`, `cuibap.meta.js` giữ nguyên từng byte. Máy đang dùng 4.21.0 –
4.25.0 được **hỏi trước** và giữ bản đang dùng để quay về — sáu đường nâng cấp đã thử với đúng tệp đã phát hành. 4.25.0
(bản dựng `1fc71dfd21ae`) nằm trên kênh ổn định khoảng hai giờ (`2879793` → commit phát hành này).

### Sửa

- **Bản Safari, mọi bản từ 10/11/2026 tới 4.25.0: ở lần mở đầu tiên trên một máy mới, trang "Bắt đầu sử dụng" có thể chen
  vào thay trang đang xem.** Lớp vỏ chờ đúng 60 ms cho nền (`background.js`, `onInstalled`) tự mở trang đó; hết 60 ms mà
  chưa có trang nào thì vào trang chủ. Nền chỉ mở sau khi đã ghi xong cấu hình ban đầu xuống kho, và chạy chung một luồng
  với việc dựng trang chủ — máy chậm thì trang chủ hiện ra trước, rồi 1–2 giây sau bị thay, có khi đúng lúc người dùng đã
  chạm sang trang khác. Máy đã cài từ trước không gặp: chỉ xảy ra khi kho của máy còn trống (máy mới cài, app mở lần
  đầu, hoặc sau khi xoá dữ liệu trang web của Safari).
  - *Phát hiện:* CI ngày 01/12/2026, việc Safari `142315821307` trên `2879793` — năm bước đầu-cuối hỏng (ba bước của
    kịch bản "Tính năng 4.22.0", hai bước của "Logo đặt sẵn"); bảng chẩn đoán mà bài thử in lúc hỏng đều ghi *Trang tiện
    ích đang mở: onboarding.html*.
  - *Dựng lại* trong nhân Safari với đúng tệp 4.25.0 đã phát hành, máy sạch: máy rảnh 6/6 lượt chỉ có trang "Bắt đầu sử
    dụng"; máy bận (24 tiến trình trên 4 nhân) **8/8 lượt** trang chủ hiện ở giây thứ 2 rồi bị thay ở giây 3,3–3,7. Bản
    đã sửa, cùng điều kiện: 0/6.
  - *Sửa:* lần đầu thì lớp vỏ tự mở trang đầu (`boot()` trong `safari/src/90-main.js`, `FIRST_RUN_PAGE`); lệnh mở chính
    trang đó của nền, tới sau, chỉ được ghi nhận — đúng một lệnh, của khung nền, trong phút đầu (`create()` trong
    `40-egp.js`; `chrome.tabs.create` của từng khung nay báo khung nào gọi). Mọi lệnh mở khác chạy như trước.
  - Kịch bản đầu-cuối mới "LẦN MỞ ĐẦU TIÊN trên một máy mới" (4 bước; tuỳ chọn thử `slowBackgroundOpenMs` dựng "máy
    chậm" một cách tất định): **tắt bản sửa thì hỏng 3/4 bước** với đúng triệu chứng cũ. `tests/safari-lan-dau-4251.test.mjs`
    giữ ba mảnh của bản sửa.

### Kiểm thử

- `tools/test/history.mjs` (bài "Kho lịch sử" trong việc Chromium của CI) chờ **theo điều kiện** thay vì ngủ một quãng cố
  định. Trên commit phát hành `2879793`, một trong hai lượt Chromium hỏng ở bài này (lượt kia cùng commit đạt): bài bấm
  "Chạy lượt kế tiếp ngay", ngủ đúng 1,5 giây rồi đọc `HISTORY_STATUS`, trong khi một nhịp điều phối chỉ ghi trạng thái
  một lần ở cuối — sau khi đã giữ được tab e-GP và giao lượt kế tiếp (đo: 0,94–1,01 giây khi máy rảnh, tới 1,3 giây khi
  máy bận, vài giây khi phải mở tab mới). Không coi là lỗi ngẫu nhiên: dựng lại tất định bằng cách ép nhịp chậm (đóng tab
  e-GP giữa hai lượt, trang giả lập tải chậm 2,5 giây) — bài cũ hỏng 2/2 với đúng ba dòng báo của CI, bài mới đạt 2/2;
  điều kiện thường 3/3, máy bận 2/2. Phần mềm không đổi: chính nhật ký của lượt hỏng cho thấy nhịp đó đã làm đúng (mục 1
  ghi "Xong", mục 2 bị gián đoạn khi người dùng chen).
- `tools/test/safari-app.mjs`: thêm kịch bản nâng cấp từ **đúng tệp 4.25.0 vừa bị thay**
  (`tools/test/fixtures/cuibap-4.25.0-1fc71dfd21ae.js.gz`) và kịch bản "Lần mở đầu tiên" — nay 32 kịch bản. Bước "logo đặt
  sẵn, lần mở đầu" chờ thanh điều hướng của trang có mặt rồi mới so (trước đây đọc ngay).

### Không đổi

- Tiện ích Chrome (bản máy tính): chỉ đổi số bản. Gói cài 4.25.0 giống gói 4.25.1 về chức năng.
- Dấu trang đời 1, dấu trang đời 2 và tệp của bản tự mở: không đổi một ký tự (bộ nạp vẫn là `2.0.0`, mã băm ghim trong bài
  thử) — ai đã đổi dấu trang hoặc đã cài bản tự mở không phải làm lại gì.
- `brand-default.js` vẫn là `null`.

## [4.25.0] — 2026-12-01

**Mở phần mềm trên iPad nhanh và ít chạm hơn (ý 8, 9, 10 trong báo cáo 4.24.0), thẻ Kho gói thu gọn trên máy tính,
cơ chế logo công ty đặt sẵn trong gói cài.** Ba cách mở mới dùng chung MỘT bộ nạp ("bộ nạp đời 2"): chạy ngay bản phần mềm
đã lưu sẵn trong máy, không chờ GitHub; việc hỏi bản mới do chính phần mềm làm ở nền sau khi đã mở xong.

**Kênh ổn định của bản Safari:** 4.25.0 · bản dựng `1fc71dfd21ae` (3.343.955 byte, SHA-256 `2e022028…d551` — đủ
trong `safari/dist/phien-ban.json`), đưa lên ngày 01/12/2026 sau khi CI đạt 10/10 việc trên `fa0bb7a` (Linux, Windows,
Chromium, Safari và máy mô phỏng iOS, mỗi loại hai lượt; bài đầu-cuối Safari 154/154 và bài đo bảng 31/31 phép kiểm ·
100 lượt đo · 0 vi phạm ở cả hai lượt, đều chạy đúng bản dựng này). Tệp phát hành trùng từng byte với tệp bài đầu-cuối
đã chạy tại chỗ. Lần đầu có thêm ba tệp trên kênh: `dau-trang-2.txt`, `cuibap.user.js`, `cuibap.meta.js` (mã băm ghi ở
mục `tep` của `phien-ban.json`; `--check` soát cả ba). Dấu trang đời 1 đã cài không đổi; máy đang dùng 4.21.0 – 4.24.1
được **hỏi trước** và giữ bản đang dùng để quay về — năm đường nâng cấp đã thử với đúng tệp đã phát hành
(`tools/test/fixtures/cuibap-4.21.0…` tới `cuibap-4.24.1-faaa9f1384d6.js.gz`). So với `fa0bb7a`, commit phát hành chỉ
đổi tệp trong `safari/dist`, tài liệu và một dòng in của `tools/test/do-mo-may.mjs`. 4.24.1 nằm trên kênh ổn định
khoảng bảy giờ (`3217e66` → commit phát hành này).

### Thêm

- **Dấu trang đời 2 (ý 9)** — `safari/dist/dau-trang-2.txt`, hàm `bookmarklet2()` / `loaderCore()` trong
  `safari/build.mjs`, phiên bản bộ nạp `2.0.0`. Thứ tự: bản mới nhất đã tải về (IndexedDB `gscb-safari`, ngăn `goi`,
  khoá `js`) → bản đó hỏng thì bản đang dùng (khoá `dung`) → tệp kèm theo app (nếu chạy trong app) → tải từ GitHub
  với hạn chờ 45 giây. Dấu trang đời 1 **vẫn chạy như cũ**; ai muốn nhanh hơn thì đổi một lần (Tuỳ chọn › Mở nhanh
  hơn › Chép mã dấu trang đời 2). Nguyên tắc "tệp mới nhất chạy trước và quyết định" giữ nguyên, nên hộp "Có bản
  mới", "Để sau", "Quay về bản trước" hoạt động y như trước.
- **Cập nhật ngầm** (`safari/src/80-phat-hanh.js`) — 8 giây sau khi mở, rồi 6 giờ một lần, phần mềm đọc
  `phien-ban.json` (khoảng 1,3 KB). Chỉ khi số bản dựng khác bản đã cất mới tải `cuibap.js`; tệp tải về phải đúng
  số bản, đúng số byte, đúng SHA-256 **và** Safari của máy phân tích được cú pháp thì mới được cất. Cất xong hiện
  lời nhắc "Có bản mới" với nút **Cập nhật** / **Để sau**; phần mềm không bao giờ tự đổi bản đang dùng. Tuỳ chọn ›
  Phiên bản có dòng "Kiểm lúc …" và nút **Kiểm tra bản mới**.
- **Bản tự mở (ý 8)** — `safari/dist/cuibap.user.js` + `cuibap.meta.js`, một userscript cho ứng dụng miễn phí
  *Userscripts* của Safari (iPad, iPhone, Mac). Mở trang muasamcong là Cùi Bắp có mặt; có **nút nổi "Cùi Bắp"** ở
  góc dưới bên trái (mang logo công ty) để mở lại sau khi bấm Ẩn. Không giành khi Cùi Bắp đang chạy ở tab khác;
  không tự mở lại trong tab vừa bấm Ẩn; Tuỳ chọn › *Khi mở trang muasamcong* chọn "Tự mở" hoặc "Chỉ hiện nút".
  Địa chỉ có đuôi `#cuibap` luôn mở — dùng cho **biểu tượng trên Màn hình chính** (tạo bằng ứng dụng Phím tắt).
- **App iOS (ý 10)** — thư mục `ios-app/`: vỏ gốc bằng Swift quanh WKWebView (cùng nhân với Safari), mở trang
  muasamcong rồi chạy **đúng tệp `cuibap.js` của bản Safari** — không có mã nguồn thứ hai để bảo trì. App mang sẵn
  một bản `cuibap.js` nên lần mở đầu không cần GitHub; có cửa sổ phụ cho bản in / tab mới, bảng chia sẻ cho tệp tải
  về, hộp thoại gốc, giữ máy thức khi bộ săn chạy. `.github/workflows/app-ios.yml` dựng app và chạy thử trên máy mô
  phỏng iPad của macOS với e-GP giả lập. `.github/workflows/app-ios-testflight.yml` (chạy tay) đưa lên TestFlight —
  **chưa chạy lần nào**, cần tài khoản Apple Developer và bốn bí mật của kho (xem `ios-app/README.md`).
- **Kho gói trên máy tính: thẻ thu gọn** như trang Tìm gói (mật độ "Gọn", mặc định): nhãn trạng thái đứng đầu, một
  hàng ba nút (**Chi tiết và quyết định**, **Hồ sơ quyết định · E-HSMT**, **Theo dõi**); giá và hạn không bị cắt chữ.
  Máy cảm ứng giữ bố cục cũ.
- **Logo công ty đặt sẵn trong gói cài** — `GiaoSuCuiBap/lib/brand-default.js` + `resolveBrand()` trong
  `lib/company-brand.js`. Máy chưa lưu gì dùng logo đặt sẵn; máy tự nạp logo thì dùng của máy; Cấu hình › Logo và
  tên công ty có thêm **Không hiện logo công ty** và **Hiện lại logo đặt sẵn**. Bản Safari mang logo trong `PACK.brand`
  nên màn chờ, thanh trên cùng và nút nổi có logo ngay lần mở đầu. `tools/release/dat-thuong-hieu.mjs` đặt / gỡ
  thương hiệu qua đúng đường xử lý ảnh của trang Cấu hình. **Gói 4.25.0 phát hành chưa đặt thương hiệu nào** (tệp
  `brand-default.js` để `null`): đưa logo vào kho công khai là việc không rút lại được, nên chờ chủ kho xác nhận.
- Chẩn đoán của bản Safari có thêm hai dòng: "Cách mở: …" và "Kiểm bản mới: …".

### Sửa

- **Bản Safari, mọi bản trước 4.25.0: Cùi Bắp đứng mãi ở màn chờ sau khi chuyển trang.** Người dùng chuyển trang thì
  WebKit cất trang cũ vào bộ đệm Quay lại (back/forward cache) — "đông lạnh" nguyên trạng, kể cả một giao dịch IndexedDB
  đang dở. Kho dùng chung cho mọi trang muasamcong, nên trang kế tiếp đọc hoặc ghi đúng ngăn đó chờ mãi; cả tab hỏng cho
  tới khi trang đông lạnh bị dọn. Bản tự mở và app chuyển trang nhiều hơn dấu trang, nên lỗi này phải sửa trước khi phát
  hành hai cách mở đó.
  - *Phát hiện:* bộ thử đầu-cuối hỏng hai lần ở cùng một bước với "Hết hạn chờ: phần mềm khởi động" (lần đầu không tái
    hiện được — không coi là lỗi ngẫu nhiên, nên bộ thử được sửa để tự chụp trạng thái lúc hỏng). Ảnh chụp lần hai cho
    thấy phần mềm đứng ở lượt đọc kho đầu tiên.
  - *Xác định nguyên nhân* bằng thí nghiệm không dùng mã Cùi Bắp (WebKit 2.52, 8 lượt mỗi kiểu): đang ghi một loạt rồi
    chuyển trang → trang sau kẹt 2/8; đang duyệt con trỏ rồi chuyển trang → trang sau kẹt **ghi** 8/8; chốt giao dịch ngay
    sau khi phát lệnh (`IDBTransaction.commit()`) → 0/8, dữ liệu còn đủ; huỷ giao dịch dở lúc `pagehide` → trang sau đọc
    được ngay 6/6 (chỉ đóng kho thì vẫn kẹt 3/3).
  - *Sửa* (`safari/src/20-storage.js`): mọi giao dịch của lớp vỏ được chốt ngay sau khi phát lệnh; đọc cả ngăn dùng
    `getAll` thay con trỏ; lúc trang bị ẩn thì huỷ giao dịch còn dở; các khung của tiện ích (kho lịch sử có IndexedDB
    riêng, giao dịch nhiều bước) được bọc `guardTransactions()` để làm đúng việc đó. Bộ nạp đời 2 chốt ngay lượt đọc và
    chờ kho tối đa 4 giây rồi đi tiếp tới GitHub.
  - *Khi kho bị một trang của bản cũ giữ* (bản cũ chưa có bản sửa): phần mềm không cứu được kho nhưng không còn đứng im —
    màn chờ, hoặc một dải ở đầu trang nếu chưa có giao diện, nói rõ kho đang bị giữ và phải làm gì (đóng tab, mở tab mới).
  - *Kèm theo:* trang được "rã đông" khi bấm Quay lại mang theo một bản Cùi Bắp với dữ liệu cũ; nếu trong lúc đó phần mềm
    đã chạy ở trang khác thì bản rã đông nay tự dừng (dấu phiên trong `localStorage`), không ghi đè dữ liệu mới.
  - Kịch bản đầu-cuối "KHO KHÔNG BỊ ĐÔNG LẠNH" dựng đúng các tình huống trên; **tắt bản sửa thì nó hỏng 2/2 lượt** với
    đúng triệu chứng cũ. `tests/safari-kho-dong-lanh-425.test.mjs` giữ cấu trúc của bản sửa.
- **Bản Safari 4.22.0–4.24.1, Safari có Navigation API: phần mềm tự chặn lệnh tải lại trang của chính nó.** Chốt
  "không cho trang muasamcong tự chuyển trang" (4.22.0) chặn luôn `location.reload()` mà phần mềm gọi sau khi người
  dùng bấm *Quay về bản trước*, *Dùng bản mới*, *Cập nhật* (ở lời nhắc bản mới) và nút *Tải lại trang* của màn hình
  báo dừng: lời báo "Trang sẽ tự tải lại" hiện ra nhưng trang đứng yên, phải tự tải lại bằng tay. Nay phần mềm mở
  một cửa 8 giây cho chính lệnh của nó (`hub.guard.letUntil`, `reloadTop()`); khi giao diện đang chạy thuộc về một
  bản cũ được trao quyền thì ẩn giao diện trước rồi mới tải lại.
  - *Phát hiện:* khi viết bài thử cho dấu trang đời 2, bài thử thực hiện **tải lại thật** thay vì giả lập — chẩn đoán
    ghi "Trang chính tự chuyển trang bị chặn: 1". Các bài nâng cấp từ 4.21.0 → 4.24.0 nay cũng tải lại thật.

### Kiểm thử

- `tools/test/safari-app.mjs`: thêm tám kịch bản — nâng cấp từ đúng tệp 4.24.1 đang phát hành
  (`tools/test/fixtures/cuibap-4.24.1-faaa9f1384d6.js.gz`), dấu trang đời 2, cập nhật ngầm, bản tự mở, bản tự mở trên
  Safari đời cũ có mã chống nhúng khung, phần web của app iOS, logo đặt sẵn, kho không bị đông lạnh khi chuyển trang. Khi một bước hỏng, bài thử in trạng thái
  và ảnh chụp vào nhật ký.
- `tools/test/mock-egp.mjs` đóng vai cả máy chủ tệp của GitHub (ETag/304, gzip, `phien-ban.json` tính từ tệp đang
  phục vụ; làm chậm, bóp băng thông, treo, lệch số bản) — bài thử không chạm GitHub thật.
- `tools/test/do-mo-may.mjs`: đo thời gian mở theo từng cách mở và từng kiểu mạng (bảng dưới).
- `tools/test/cu-phap-safari.mjs` soát thêm cú pháp của bốn đoạn mã mở phần mềm (dấu trang đời 1, đời 2, bản tự mở,
  đoạn nạp của app) ở mức Safari 16.4.
- `tests/safari-nap2-425.test.mjs` ghim mã băm của bộ nạp `2.0.0` và của dấu trang đời 1: đổi một ký tự trong mã
  người dùng đã cài là bài thử hỏng.
- `ios-app/scripts/thu-may-mo-phong.mjs` (chạy trong `app-ios.yml`, máy macOS của CI): dựng app, cài lên máy mô phỏng
  iPad, mở với e-GP giả lập qua proxy thử, rồi tắt hẳn và mở lại. Chứng chỉ thử được tạo bằng tệp cấu hình tường minh
  và **được kiểm trước khi dùng**: trên macOS, `openssl req -addext` của OpenSSL 1.1.1 sinh chứng chỉ có hai trường
  Basic Constraints mà iOS từ chối — nguyên nhân hai lượt chạy đầu hỏng (nhật ký CI có dòng đối chứng). App không tự
  tin chứng chỉ nào, kể cả ở chế độ thử; `tests/app-ios-425.test.mjs` giữ điều đó và giữ việc bản tự mở với app dùng
  chung một đoạn "nút nổi + tự mở".
- `tools/test/the-gon.mjs` đo thêm thẻ Kho gói ở ba cỡ cửa sổ máy tính.
### Số đo

**Thời gian mở trên iPad** — `tools/test/do-mo-may.mjs`: nhân Safari trên Linux (WebKitGTK) cỡ iPad, e-GP và GitHub
giả lập; tính từ lúc chạm dấu trang tới lúc trang đầu dùng được; trung vị ba lượt (hai dòng "không trả lời" đo một
lượt). Đây là số của phòng thử; độ trễ của từng kiểu mạng là giả định, không phải số đo trên mạng của người dùng.

| Đường tới GitHub | Đời 1 · lần đầu | Đời 1 · lần sau | Đời 2 · lần đầu | Đời 2 · lần sau |
|---|---|---|---|---|
| Không trễ | 0,59 s | 0,36 s | 0,65 s | **0,31 s** |
| Wi-Fi: trả lời sau 0,35 s | 0,96 s | 0,71 s | 0,98 s | **0,32 s** |
| 4G yếu: trễ 0,8 s, 1,5 Mbit/s | 7,02 s | 6,72 s | 7,00 s | **0,33 s** |
| Không trả lời, máy đã có bản lưu sẵn | — | sau 75 s chưa mở | — | **0,33 s** |
| Không trả lời, máy chưa có gì | sau 75 s chưa mở, chưa báo gì | — | báo lỗi sau 45 s | — |

Trong phòng thử, dấu trang đời 1 tải lại trọn tệp (1.049.816 byte sau khi nén) ở mỗi lần chạm; Safari thật có thể chỉ
hỏi "tệp có đổi không" rồi dùng bản nó đã nhớ, khi đó đời 1 trên máy thật nhanh hơn các số trên. Lần sau của đời 2
không gửi yêu cầu nào tới GitHub trước khi mở.

**Kho gói trên máy tính** — `tools/test/the-gon.mjs`: Chromium với tiện ích thật, e-GP giả lập, 60 gói trong kho.

| Cửa sổ | 4.24.1 | 4.25.0 · Gọn |
|---|---|---|
| 1366×768 — chiều cao thẻ (trung vị) | 433 px | **185 px** |
| 1366×768 — thẻ mỗi màn hình | 1,6 | **3,6** |
| 1280×720 — thẻ mỗi màn hình | 1,5 | **3,4** |
| 1920×1080 — thẻ mỗi màn hình | (không đo) | **5,2** |

### Không đổi

- Dấu trang đời 1 mà người dùng đã cài (mã băm được ghim trong bài thử) và mọi dữ liệu đã lưu.
- Bố cục Kho gói trên máy cảm ứng (iPad, iPhone).
- Tệp `brand-default.js` để `null`: không máy nào thấy logo nào khác ngoài logo tự nạp ở chính máy đó.

## [4.24.1] — 2026-11-30

**Bản máy tính: thẻ gói thầu thu gọn. Bản Safari: sửa cơ chế dự phòng trên Safari đời cũ.** Khi soát gói cài
4.24.0, phép đo trên Chromium cho thấy phần "thẻ gói gọn" của 4.24.0 mới có tác dụng trên máy cảm ứng: ở 1366×768
thẻ trên máy tính vẫn cao 524 px (4.23.0: 550), tức 1,3 thẻ mỗi màn hình. Bản này đưa cơ chế thu gọn đã dùng trên
iPad từ 4.22.0 sang máy tính. Trong lúc chờ CI của bản này, một lượt chạy hỏng đã lộ ra một lỗi có từ 4.22.0 trong
bản Safari (mục Sửa).

**Kênh ổn định của bản Safari:** 4.24.1 · bản dựng `faaa9f1384d6` (3.288.238 byte, SHA-256 `c6292589…54f7` — đủ
trong `safari/dist/phien-ban.json`), đưa lên ngày 30/11/2026 sau khi CI đạt 8/8 việc ở cả hai lượt chạy trên
`7393a2d` (bài đầu-cuối 98/98 ở cả hai lượt; bài đo bảng trên CI chạy đúng bản dựng này: 31/31 phép kiểm, 100 lượt
đo, 0 vi phạm). Tệp phát hành trùng từng byte với tệp bài đầu-cuối đã chạy tại chỗ. Dấu trang đã cài không đổi; máy
đang dùng 4.23.0 hoặc 4.24.0 được **hỏi trước** và giữ bản đang dùng để quay về — cả hai đường nâng cấp đã thử với
đúng tệp đã phát hành (`tools/test/fixtures/cuibap-4.23.0-dae03b85bb4d.js.gz`, `cuibap-4.24.0-645c660e5b8e.js.gz`).
4.24.0 nằm trên kênh ổn định khoảng ba giờ (`fd9309c` → commit phát hành này).

### Đổi

- **Trang Tìm gói thầu trên máy tính, mật độ "Gọn" (mặc định):** thẻ thu gọn còn hàng trạng thái · mã · nhãn hạn
  đóng thầu, tên gói, giá · chủ đầu tư · địa điểm, điểm phù hợp, một nhãn ưu tiên (nhãn cảnh báo trước) và ô **+N**
  (hai nhãn khi cửa sổ từ 1600 px), cùng hàng nút Theo dõi · E-HSMT · Xem e-GP · Hồ sơ quyết định · **Chi tiết**.
  Bấm **Chi tiết** hoặc ô **+N** thì thẻ đó mở đủ nhãn, checklist hồ sơ, phần giải thích điểm, nút Khung BPTC; thẻ
  đã mở giữ nguyên khi danh sách vẽ lại.
- **Nút mật độ ở góc trên** nay có thêm nghĩa trên trang này: **Gọn** = thẻ thu gọn, **Thoáng** = thẻ đầy đủ như các
  bản trước. Lựa chọn được nhớ. Việc ẩn/hiện do `theme.css` làm theo `<html data-density>`, không phải vẽ lại.
- `search.js`: mọi máy nhận cùng một mã thẻ (nhãn đã đánh dấu, ô +N, nút Chi tiết); trước đây chỉ máy cảm ứng.

### Sửa

- **Bản Safari, Safari đời cũ (không có Navigation API): vòng lặp "chạm → trang tự tải lại".** Khi trang e-GP dựng
  trong khung ẩn tự "nhảy ra", cả trang muasamcong bị tải lại; một dấu trong `sessionStorage` cho lần chạm kế tiếp
  biết để vào chế độ hạn chế thay vì thử khung lần nữa. Từ 4.22.0 dấu đó bị gỡ **ngay** khi phép dò báo khung dùng
  được — nhưng lệnh chuyển trang của khung chỉ có hiệu lực khi trang mới về tới, có khi cả giây sau. Nếu thứ tự là
  "dò được → trang bị tải lại" thì dấu đã mất, lần chạm sau lại thử khung, lại bị tải lại. Nay dò được (hoặc dò thất
  bại) rồi vẫn **giữ dấu 20 giây**; trang còn sống qua quãng đó mới gỡ (`safari/src/90-main.js`, `settleBootFlag`).
  Cái giá: trên Safari đời cũ, tự tải lại trang trong 20 giây đầu rồi chạm lại thì lần đó vào chế độ hạn chế (có lời
  báo; lần chạm sau trở lại bình thường).
  - *Phát hiện:* CI ngày 30/11/2026 — cùng commit `37f7088`, một lượt chạy đạt, một lượt hỏng đúng kịch bản này.
    Không coi là "lỗi ngẫu nhiên": tái hiện tại chỗ khi máy bận 2/5 lần; sau khi sửa 8/8 đạt.
  - *Phạm vi thực tế:* chỉ xảy ra khi trang muasamcong có mã chống nhúng khung **và** Safari không có Navigation
    API. Trang muasamcong hiện nay cho dựng trong khung (bản Safari đang chạy ở chế độ đầy đủ trên iPad thật), nên
    người dùng chưa gặp; đây là sửa cho đường dự phòng.
  - `tools/test/mock-egp.mjs` có thêm `bustslow=N` để dựng đúng thứ tự gây lỗi một cách tất định; bài đầu-cuối thêm
    hai bước (thứ tự gây lỗi; và "trang bình thường thì dấu tự gỡ, không nhận nhầm"). Tắt bản sửa thì bước mới hỏng.

### Số đo (Chromium với tiện ích thật, e-GP giả lập, trang Tìm gói thầu)

| Cửa sổ | 4.23.0 | 4.24.0 | 4.24.1 · Gọn | 4.24.1 · Thoáng |
|---|---|---|---|---|
| 1366×768 — chiều cao thẻ (trung vị) | 550 px | 524 px | **187 px** | 557 px |
| 1366×768 — thẻ mỗi màn hình | 1,4 | 1,3 | **3,5** | 1,2 |
| 1920×1080 — chiều cao thẻ | 487 px | 426 px | **187 px** | — |
| 1920×1080 — thẻ mỗi màn hình | 2,2 | 2,3 | **5,1** | — |

1280×720 ở mật độ Gọn: 3,3 thẻ mỗi màn hình.

### Không đổi

- Giao diện trên máy cảm ứng (iPad, iPhone, máy tính bảng): như 4.24.0. Mọi quy tắc thu gọn mới đều mang
  `:not([data-touch])`; có bài kiểm giữ ranh giới đó.
- Trang Kho gói đã lưu trên máy tính: thẻ ở đó có bảng quyết định (trạng thái, người phụ trách, ghi chú) dùng để
  làm việc, nên chưa thu gọn.

### Kiểm thử

Bài mới `tools/test/the-gon.mjs` (có trên CI, việc Chromium): đo ở 1366, 1280, 1920 px; bấm Chi tiết, ô +N; chuyển
Gọn/Thoáng; nhớ lựa chọn sau khi tải lại — 7/7. `tests/the-gon-may-tinh-4241` (5 bài).

Chạy lại tại chỗ ngày 30/11/2026 (e-GP giả lập), sau bản sửa cho bản Safari: `npm test` 1.046 bài — 1.034 đạt, 0
hỏng, 12 chỉ chạy trên Windows; bản CRLF; 4 múi giờ; bản Safari đầu-cuối 21 kịch bản, **98/98** (thêm hai bước cho
đường dự phòng); kịch bản vừa sửa chạy 8 lần liền khi máy bận: 8/8; bài đo bảng 46/46 · 150 lượt đo · 0 vi phạm;
Chromium: nạp 27 trang, chụp và đo ở 1366 và 1920 px, thẻ thu gọn 7/7, tìm gói dưới e-GP khó tính và khi bị cắt 6 yêu
cầu đầu, kết quả tức thì, nhãn Mới/Đổi, tab mở sẵn — đều đạt. Bài mới: `tests/safari-dau-thu-khung-4241` (3 bài).
Trước khi phát hành: thêm kịch bản nâng cấp từ đúng tệp 4.24.0 (bài đầu-cuối thành 22 kịch bản); bốn kịch bản nâng cấp
32/32; với tệp phát hành đã nằm trong `safari/dist`: các kịch bản 1, 8, 11, 12, 16–19 đạt 57/57.

## [4.24.0] — 2026-11-30

**Giao diện mới trên máy tính và iPad, logo công ty của người dùng trong khung, mở bằng một chạm.** Ngày 30/11/2026
chủ phần mềm báo bản Safari chạy ổn định và tìm nhanh, nhưng mỗi lần mở phải bấm nhiều bước, và muốn giao diện
chuyên nghiệp hơn, có logo công ty. Hướng dẫn, số đo trước/sau và mười ý tưởng của tổ kỹ sư: `HUONG-DAN-4.24.0.md`.

**Kênh ổn định của bản Safari:** 4.24.0 · bản dựng `645c660e5b8e` (3.282.711 byte, SHA-256 `cf601b1b…cd00` — đủ
trong `safari/dist/phien-ban.json`), đưa lên ngày 30/11/2026 sau khi mọi phép kiểm tại chỗ và CI đạt (9/9 việc ở cả
hai lượt chạy trên `d87f85b`; bài đo bảng trên CI chạy đúng bản dựng này: 31/31 phép kiểm, 100 lượt đo, 0 vi phạm).
Tệp phát hành trùng từng byte với tệp mà bài đầu-cuối 96/96 đã chạy. Dấu trang đã cài không đổi; máy đang dùng
4.23.0 được **hỏi trước** khi cập nhật và giữ 4.23.0 để quay về — bước nâng cấp này đã thử với đúng tệp 4.23.0
đang phát hành.

### Thêm

- **Trang chủ "Hôm nay"** (`home.html`, `lib/home-summary.js`, lệnh `HOME_SUMMARY`): gói sắp đóng thầu (gói đang theo
  dõi hoặc đạt ngưỡng đứng trước), gói mới ghi nhận 3 ngày qua, bộ săn (lượt tới, bộ đang lỗi), bốn ô số liệu. Lấy
  từ dữ liệu đã có trên máy bằng một lệnh chỉ đọc trả vài KB — không gọi e-GP khi mở. Ô tìm nhanh và các bộ tìm
  kiếm đã lưu trao tiêu chí cho trang Tìm gói thầu rồi **chạy luôn** (trước: bộ đã lưu chỉ điền tiêu chí). Chạm vào
  ô tìm nhanh thì trang tra cứu e-GP được mở sẵn ở nền. Bản Safari mở vào trang này; **Tuỳ chọn → Trang mở đầu**
  cho chọn lại "Tìm gói thầu". Máy tính: nút **Hôm nay** ở cửa sổ bật lên.
- **Logo và tên công ty của người dùng** (`lib/company-brand.js`): hiện ở đầu thanh điều hướng, trang chủ, cửa sổ
  bật lên, đầu bản In / Lưu PDF, màn chờ của bản Safari. Mục nạp logo ở Cấu hình có từ trước nhưng logo chỉ làm
  hình chìm, và hình chìm đã tắt từ 4.18.0 — nạp xong không thấy logo ở đâu. Nay Cấu hình có thêm ô tên công ty và
  phần xem thử; logo được cắt lề trống, tạo ảnh nhỏ cho khung; một bản sao nhỏ trong `localStorage` để vẽ ngay
  khi mở trang. Lưu trên máy, không nằm trong sao lưu hay tệp chẩn đoán; chỉ nhận ảnh điểm (PNG/JPEG/WEBP). Kho mã
  không mang logo của công ty nào.
- **Dải điều hướng hẹp**: cửa sổ rộng 720–1179 px (iPad cầm dọc) thu thanh trái thành dải 88 px gồm bảy trang dùng
  hằng ngày; nút "Tất cả" mở toàn bộ danh mục dạng ngăn kéo.
- Bản Safari: mục **Mở bằng một chạm** trong Tuỳ chọn (bật thanh Mục ưa thích của Safari để dấu trang nằm sẵn dưới
  thanh địa chỉ).
- `tools/test/ui-shots.mjs` ghi lại **phần tử** có tương phản kém (trước chỉ đếm).

### Đổi

- **Khung sáng** (`theme.css`, mục "HỆ THIẾT KẾ 2.0"): thanh điều hướng nền trắng, mục đang xem tô nhạt màu thương
  hiệu; **một thanh tiêu đề dính cho mọi trang** (thanh đường dẫn của các trang đời mới được đưa ra ngoài `<main>`);
  khối giới thiệu lớn ở đầu trang chỉ còn một dòng dẫn, trang Tìm gói thầu bỏ hẳn.
- **Thẻ gói thầu**: hạn đóng thầu lên hàng đầu của thẻ thành nhãn màu (đỏ trong ngày · vàng dưới 3 ngày · xanh còn
  thời gian) kèm giờ đóng chính xác; hàng số liệu còn giá · chủ đầu tư · địa điểm; điểm phù hợp thu gọn; nút thao
  tác có viền. Máy tính bảng: thẻ thu gọn hiện **một** nhãn (trước là ba) và ô +N, cùng hàng với nút.
- **Biểu mẫu tìm**: Tỉnh/thành và Loại gói thầu lên hàng đầu. Ở bố cục bốn cột (cửa sổ từ 1151 px) ô Chủ đầu tư
  rộng gấp đôi: dòng chú thích của ô này còn hai dòng thay vì bốn, không còn khoảng trống dưới các ô bên cạnh, nút
  "Tìm gói thầu" lên cao thêm chừng 45 px ở 1366×768.
- **Cửa sổ bật lên**: tên và dòng phụ ở đầu cửa sổ luôn một dòng (dòng phụ rút còn "Radar đấu thầu & thị trường";
  có tên công ty thì là "Giáo Sư Cùi Bắp").
- Giao diện tối của bản Safari: thanh trái (nay nền sáng) tối theo trang như mọi bề mặt; logo công ty nằm trên ô
  nền trắng. Thanh trên cùng của lớp vỏ dùng bảng màu sáng/tối chung, mang tên công ty.

### Số đo (nhân Safari, iPad Pro 13 inch cầm dọc 1032×1244, mức phóng 110%, dữ liệu giống thật)

| | 4.23.0 | 4.24.0 |
|---|---|---|
| Bề rộng phần nội dung | 781 | 935 điểm |
| Đáy nút "Tìm gói thầu" | 1165 | 986 / 1244 |
| Chiều cao thẻ gói (trung vị) | 464 | 287 điểm |
| Thẻ gói trên một màn hình | 2,5 | 3,7 |
| Bảng phải cuộn ngang / 50 | 16 | 13 |
| Chạm dấu trang → màn hình đầu | 0,33 | 0,32 giây |
| Chuyển trang | 0,05 | 0,05 giây |

Thời gian khởi động và chuyển trang **không đổi** (đã dưới nửa giây trong phòng thử); cái bớt đi là số lần chạm và
cuộn.

### Sửa

- Ba nhãn còn màu của bảng cũ, tương phản 2,85–4,15:1 (nhãn số trang, nhãn "Lịch sử tra cứu", nhãn nhóm trong cửa
  sổ bật lên) nay đạt chuẩn.
- Bài đầu-cuối của bản Safari tự hỏng vào các ngày 1–9 hằng tháng (mẫu kiểm giờ đóng thầu chỉ nhận ngày hai chữ
  số) — sửa mẫu.
- Tài liệu của 4.23.0 ghi bài đầu-cuối của bản Safari có 89 phép kiểm; nhật ký CI của chính bản đó là 88/88. Con số
  trong tài liệu lệch một đơn vị (đếm sai khi viết), không có phép kiểm nào bị bỏ — đã sửa ở ba nơi ghi.
- Lỗi của chính bản này, bài đầu-cuối bắt được trước khi phát hành: dấu mặc định ở đầu thanh điều hướng bị tải từ
  máy chủ e-GP trong bản Safari khi chưa nạp logo (đường dẫn ảnh ghép từ biến nên bộ dựng không đổi được) — nay
  viết nguyên văn.

### Kiểm thử (30/11/2026, phòng thử, e-GP giả lập)

`npm test` 1.038 bài: 1.026 đạt, 0 hỏng, 12 bỏ qua (chỉ chạy trên Windows). Bản Safari đầu-cuối trong WebKitGTK
2.52.6: 21 kịch bản, 96/96 — thêm kịch bản nâng cấp từ đúng tệp 4.23.0 đang phát hành
(`tools/test/fixtures/cuibap-4.23.0-dae03b85bb4d.js.gz`, SHA-256 của tệp gốc `12e024f1…347f`). Bài đo bảng: 46/46 phép kiểm, 150 lượt đo ở ba cỡ máy, 0 vi phạm. Chromium: nạp 27 trang
không lỗi; chụp và đo 27 trang ở 1366 và 1920 px không tràn ngang; 23 bước của bộ tra cứu đều đạt. Bài mới:
`tests/thuong-hieu-424`, `tests/trang-chu-424`, `tests/khung-giao-dien-424` (31 bài).

### Chưa kiểm

4.24.0 chưa chạy trên iPad thật hay muasamcong thật. Tên tiếng Việt của thiết lập "Show Favorites Bar" chưa xác
minh. Giao diện tối làm nhạt màu logo (giới hạn của cách đảo màu cả khung). Chưa thử Cốc Cốc, Edge, máy Mac.

## [4.23.0] — 2026-11-21

**Hai lỗi người dùng thấy trên iPad thật, sửa ở mọi màn hình.** Ngày 21/11/2026 chủ phần mềm gửi hai ảnh chụp bản
4.22.0 trên iPad: cột tên nhà thầu bị bóp còn 2–3 chữ cái mỗi dòng trong khi cột số phình ra, và ô Tỉnh/thành phố
không gợi ý được "Đồng Nai". Hướng dẫn: `HUONG-DAN-4.23.0.md`. Nguyên nhân, vì sao phòng thử để lọt, đánh giá ưu
nhược sau khi chạy thử lại: `BAO-CAO-THAM-DINH-SAFARI.md`, mục 10.

**Kênh ổn định của bản Safari:** 4.23.0 · bản dựng `dae03b85bb4d` (3.208.761 byte, SHA-256 `12e024f1…347f` — đủ
trong `safari/dist/phien-ban.json`), đưa lên ngày 21/11/2026 sau khi mọi phép kiểm tại chỗ và CI đạt (8/8 việc ở cả
hai lượt chạy trên `e5f13a3`; bài đo bảng trên CI chạy đúng bản dựng này: 31/31 phép kiểm, 100 lượt đo, 0 vi phạm).
Dấu trang đã cài không đổi; máy đang dùng 4.22.0 được **hỏi trước** khi cập nhật và giữ 4.22.0 để quay về.

### Sửa lỗi

- **Bảng bị bóp cột tên (lỗi do 4.22.0 gây ra).** Bản 4.22.0 thêm `overflow-wrap:anywhere` cho mọi ô bảng trên máy
  cảm ứng; bề rộng tối thiểu của ô chữ thành một ký tự, nên bảng không vừa màn hình thì trình duyệt ép đúng cột
  tên (59 px cho tên 39 ký tự → 13 dòng) còn các cột số `nowrap` giữ nguyên ("16 / 0" chiếm 157 px). Nay:
  - `lib/table-fit.js` — **bộ dàn cột dùng chung cho mọi bảng**: đo bề rộng thật của nội dung và tiêu đề, chia
    cột (số rộng bằng số; tiêu đề dài xuống hai dòng; cột tên khoảng 40% khung, tối đa 340 px), dồn chỗ thừa cho
    cột chữ. Bảng không vừa thì cuộn ngang trong khung riêng (`.table-scroll`), **ghim cột tên**, mép phải mờ
    dần, có dòng nhắc. Tự dàn lại khi bảng đổi nội dung, khung đổi bề rộng, phông chữ nạp xong, đổi Gọn/Thoáng.
  - Bề rộng đặt trên **ô** của một hàng, không dùng `<col>`: khi trang phóng bằng `zoom` (110% mặc định trên
    iPad), nhân Safari không nhân mức phóng cho bề rộng của `<col>` (120 px hiện ra 127 px thay vì 132 px).
  - Ô bảng chỉ còn `overflow-wrap:break-word`; bỏ mẹo `display:block` cho bảng dưới 700 px của 4.22.0.
- **Ô Tỉnh/thành phố không gợi ý được Đồng Nai.** Danh mục không cũ (lấy từ e-GP, đã có "Thành phố Đồng Nai");
  lỗi ở `<datalist>` của trình duyệt: iPad chỉ hiện 3 gợi ý trên thanh bàn phím và không hiểu gõ không dấu. Nay:
  - `lib/suggest.js` + `lib/province-names.js` — **ô gợi ý riêng** cho mọi ô tỉnh/thành (11 màn hình) và ô
    Xã/phường / Ban QLDA: bỏ dấu, bỏ "tỉnh / thành phố / tp", chữ cái đầu (`hcm`, `brvt`), tên gọi khác, **29 tên
    tỉnh đã sáp nhập** (Nghị quyết 202/2025/QH15) trỏ về đơn vị hiện hành kèm ghi chú, sửa lỗi gõ nhầm một ký
    tự. Dòng cao 48 px trên máy cảm ứng; danh sách tự tránh bàn phím ảo và thanh tiêu đề dính.
  - Tên cũ còn trong danh mục e-GP (trạng thái 0) hiện ở cuối, ghi rõ "chỉ có hồ sơ đăng trước 1/7/2025".
  - "Tìm bằng câu thường" hiểu tên tỉnh cũ: "ở Bình Thuận" → điền *Tỉnh Lâm Đồng* và nói lý do.
  - Danh mục tỉnh/thành nhớ **7 ngày** thay vì 30 (năm 2026 có ba tỉnh thành thành phố trực thuộc trung ương).

### Thêm

- **Sắp xếp theo cột** ở mọi bảng danh sách (`lib/table-sort.js`): chạm tiêu đề cột; số kiểu Việt Nam
  (`12.480.335.000 đ`, `13,8%`, `1,25 tỷ`), ngày, chữ; ô trống luôn ở cuối.
- **Chế độ thẻ trên điện thoại**: khung hẹp hơn 430 px và bảng danh sách không vừa thì mỗi dòng thành một thẻ
  (nhãn cột trên giá trị, cột tên làm tiêu đề thẻ), có ô "Sắp xếp theo". Bảng so sánh vẫn là bảng, ghim cột
  "Tiêu chí".
- **Biểu mẫu theo chỗ thật** (`<html data-room>` do `shell.js` ghi từ bề rộng của `<main>`): iPad 12,9" cầm dọc
  rơi vào khe giữa các mốc bố cục cũ nên biểu mẫu bốn cột bị chật; nay hai cột, ô số liệu 2×2.

### Sửa thêm trong vòng rà bằng dữ liệu giống thật

- Bảng "Gói đã trúng": mã TBMT và hai nút xếp dọc trong ô (cột từ 487 px còn khoảng 180 px); nút "Tải hồ sơ"
  (cần cầu nối Windows) ẩn trên bản Safari.
- Bề rộng tác giả ghi cứng trên ô (`width:34%`) không còn thắng phần chia cột.
- iPhone: ô số liệu tổng hợp không còn đẩy trang rộng hơn màn hình khi con số dài (trước: tràn 18–61 px ở 4
  màn hình); dòng nhắc "vuốt ngang" được xuống dòng.
- Danh sách gợi ý rộng tối thiểu 300 px khi ô nhập hẹp; cuộn tức thì khi cần chỗ (trang đặt cuộn mượt làm phép
  tính chỗ trống bị sớm, danh sách nằm ngoài màn hình); **đóng ngay khi con trỏ sang ô khác** (bản đầu nán 160 ms,
  che nút "Tìm gói thầu" — bài đo "kết quả tức thì" bắt được: thẻ đầu tiên từ 0,20 giây thành 1,06 giây); trên
  máy cảm ứng, chọn xong thì bàn phím hạ xuống và danh sách tính lại vị trí khi bàn phím ảo trượt lên.
- Cột chia sát nội dung được cộng 0,75 px dự phòng và bảng tính cả hai viền dọc của chính nó (trước: tiêu đề "Số
  gói" rớt hai dòng vì hụt chưa tới 1 px; bảng "vừa khung" rộng hơn khung 2 px).
- Tiêu đề cột rất dài (bảng so sánh: cả tên gói) không còn kéo mỗi cột lên 473–605 px trên điện thoại.
- Cột chữ chứa một từ không ngắt được (tên tệp, đường dẫn): bề rộng thật thành mức sàn, bảng tự vào khung cuộn.

### Kiểm thử

- **`tools/test/bang-doc-duoc.mjs` (mới, chạy trên CI)** — nạp dữ liệu giống thật (`MOCK_CHAOS=real`,
  `tools/test/mock-real.mjs`: tên công ty 40–70 ký tự, số tiền 13 chữ số, 34 tỉnh thành + 34 tên cũ, 168 gói, 150
  kết quả, 72 kế hoạch) rồi đo từng bảng trên từng màn hình bằng nhân Safari. Kết quả: **46 phép kiểm, 150 lượt đo bảng, 0 vi phạm** ở ba cỡ máy — iPad Pro 13" trong Safari cầm dọc (1032×1244, đúng máy của anh), xoay ngang (1376×900) và iPhone (390×844); mỗi cỡ 35 màn hình, 50 bảng. Cỡ iPad
  lấy từ chính ảnh của người dùng (2064×2752 điểm ảnh, Safari chiếm 132 điểm); phép kiểm bàn phím ảo mô phỏng vùng
  nhìn còn 841 điểm như trong ảnh.
  **Đối chứng:** cùng bài đo chạy trên tệp 4.22.0 đã phát hành (`--goi tools/test/fixtures/cuibap-4.22.0-081028c6ffac.js.gz`)
  ra **61 vi phạm** trên 49 bảng ở cỡ iPad đó (cột "Nhà thầu" 61 px, tên 67 ký tự thành 25 dòng, ô dài nhất 105 dòng).
- `tools/test/safari-app.mjs`: kịch bản nâng cấp nay chạy cho cả hai bản đã phát hành (4.21.0 và **4.22.0**, mẫu thử
  `tools/test/fixtures/cuibap-4.22.0-081028c6ffac.js.gz`) — 20 kịch bản, 88 phép kiểm.
- `npm test`: 995 đạt / 1007 (12 bỏ qua theo nền tảng); thêm `tests/bang-doc-duoc-423.test.mjs` (20),
  `tests/goi-y-tinh-423.test.mjs` (17), `tests/sap-xep-bang-423.test.mjs` (6), `tests/dong-bo-phien-ban-423.test.mjs` (1).
- **CI bắt hai thiếu sót của khâu chuẩn bị** ở lần đẩy đầu (`7bf181b`), đều không phải lỗi phần mềm: lõi app di
  động chưa được đồng bộ theo số phiên bản mới (`mobile-app/scripts/sync-core.mjs`), và một bài kiểm thử mới so
  chuỗi hai dòng mà không đưa CRLF về LF nên đỏ trên Windows. Đã sửa ở `4d4dac5`; `npm test` nay tự kiểm chuyện
  đồng bộ phiên bản.
- Chromium + e-GP giả lập khó tính: 21/21 kịch bản.
- **Chưa kiểm được:** iPad thật, bàn phím ảo thật, trang muasamcong thật.

## [4.22.0] — 2026-11-11

**Bản Safari thành phần mềm của iPad thật sự, và tám tính năng mới không cần máy chủ.** Làm theo bản thẩm định
ngày 11/11/2026 (9 nhược điểm, 10 tính năng đề xuất). Hướng dẫn: `HUONG-DAN-4.22.0.md`. Thẩm định lại sau khi
làm: `BAO-CAO-THAM-DINH-SAFARI.md`, mục "Thẩm định lại sau 4.22.0".

**Kênh ổn định của bản Safari:** 4.22.0 · bản dựng `081028c6ffac` (3.111.915 byte, SHA-256 `ebd91d78…0b9d` — đủ
trong `safari/dist/phien-ban.json`), đưa lên ngày 11/11/2026 sau khi mọi phép kiểm tại chỗ và CI đạt. Dấu trang đã
cài không đổi; máy đang dùng 4.21.0 được hỏi trước khi cập nhật.

### Sửa lỗi
- **Thao tác lùi của Safari làm trắng màn hình.** Mỗi lần đổi màn hình, lớp vỏ thêm một mục vào lịch sử của tab
  (27 lần đổi: 4 → 31 mục); lùi một bước thì khung giao diện về `about:blank`. Nay khung dùng
  `location.replace`, và thao tác lùi được bắt thành "về màn hình trước của Cùi Bắp".
- **Link điện thoại (Chrome trên máy tính): lỗi ghép địa chỉ cố định hiện rồi tự mất.** Trang tự làm mới 2 giây
  một lần và nhịp làm mới ghi đè dòng "Mã ghép nối không đúng" (đo: hiện 1,78 giây; có lượt mất gần như ngay).
  Lỗi có từ 4.21.0, bộ kiểm thử trên GitHub bắt được. Nay dòng báo lỗi giữ tới lần bấm "Ghép nối" kế tiếp; các
  dòng trạng thái chỉ ghi lại khi nội dung đổi (trình đọc màn hình không bị đọc lặp).
- **Trang Đối thủ: lời báo đi trước danh sách.** Sau "Kiểm tra ngay trên e-GP", dòng "7 gói mới" hiện trước còn
  danh sách "Động thái mới" tới sau một lượt hỏi tiện ích; trên máy chậm có lúc thấy lời báo mà chưa thấy gói
  (CI đỏ 1/2 lượt). Nay vẽ danh sách xong mới hiện lời báo, cùng một nhịp.

### Bản Safari
- **Phát hành an toàn**: `safari/dist/cuibap.js` là bản ỔN ĐỊNH, chỉ đổi bằng `node safari/build.mjs
  --phat-hanh`. Có bản mới thì **hỏi trước**; "Để sau" 3 ngày; quay về bản trước và ghim; lần mở dở dang thì
  hỏi thử lại hay dùng bản kia; tuỳ chọn tự cập nhật.
- **Màn cảm ứng**: mọi chỗ bấm từ 44 px; thẻ gói thu gọn (iPad 521 → 360 px, iPhone 842 → 470 px), 20 gói một
  trang, nút "Chi tiết"; giờ đóng thầu ghi trên thẻ; chú thích rê chuột thành chạm để mở. Mọi kiểu nằm sau
  `html[data-touch]` nên giao diện máy tính không đổi.
- **Tuỳ chọn**: cỡ hiển thị A−/A+ (90–145%), giao diện tối (đảo màu trên khung + bảng màu tối tính ngược), giữ
  máy thức (Wake Lock), phiên bản.
- Ẩn mục chỉ dùng được trên máy tính (Link điện thoại, cầu nối Windows, nút E-HSMT), đổi câu chữ viết cho
  Chrome, bỏ gợi ý phím tắt.
- Thẻ Kho gói và thẻ Kế hoạch dùng bộ biểu tượng nét thay emoji (emoji đổi màu lạ khi bật giao diện tối).

### Tính năng mới (Chrome và Safari)
- **Tìm bằng câu thường** (`lib/nl-query.js`): câu nói → từ khoá, giá, tỉnh, loại gói, chủ đầu tư, hạn đóng
  thầu. Làm bằng luật, không AI; chỉ điền tiêu chí, người dùng bấm mới tìm.
- **Sao lưu tự động lên Telegram** (`lib/telegram-backup.js`, `lib/runtime-backup.js`): mỗi ngày một tệp an
  toàn (không token); dữ liệu không đổi thì không gửi; nhập lại được cả `.json` và `.json.gz`.
- **Theo dõi đối thủ** (`lib/rival-watch.js`, `lib/runtime-rivals.js`): danh sách mã số thuế; báo gói mới dự /
  mới trúng; tra e-GP có hạn mức (mỗi đối thủ một lần/ngày, mỗi lượt 5), dừng khi bận, khi khoá, khi e-GP đổi
  cấu trúc.
- **Gói lặp lại hằng năm** (`lib/recurring.js`, `forecast.html`): cùng chủ đầu tư, tên chỉ khác năm; kỳ dự kiến
  suy từ các năm trước.
- **Hồ sơ quyết định** (`brief.html`): thông tin gói; **cạnh tranh theo lịch sử** (`lib/competition.js` — dưới 5
  mẫu không đưa trung vị, không gọi là xác suất); **đọc E-HSMT bằng AI qua cầu nối không cần khoá API**
  (`lib/hsmt-ai.js`: soạn câu lệnh, đọc câu trả lời JSON, bảng đối chiếu với năng lực công ty kèm câu trích).
- **In / Lưu PDF** (`lib/print.js`): Chrome mở hộp thoại in; bản Safari mở bản chụp đứng riêng ở tab mới.
- **Nhóm chat của phòng**: tin nghiệp vụ gửi thêm vào một nhóm Telegram; tin riêng tư thì không.
- **Năng lực công ty** thêm mã số thuế, doanh thu bình quân, nguồn lực tài chính.

### Chưa làm (thiếu điều kiện, ghi rõ trong hướng dẫn)
AI gọi thẳng trong phần mềm (cần khoá API trả phí); email tự động, nhiều tài khoản, app màn hình chính có đồng
bộ (cần máy chủ / token Cloudflare); chạy nền và thông báo của iPad (cần tiện ích Safari chính thức: máy Mac +
tài khoản Apple Developer); báo hợp đồng sắp hết hạn (không có dữ liệu thời hạn).

### Kiểm thử
- `npm test`: 951 bài đạt, 12 bài chỉ chạy trên Windows (thêm 9 tệp `*-422.test.mjs`).
- **Chốt mức Safari tối thiểu (16.4)**: `tools/test/cu-phap-safari.mjs` (CI) phân tích mọi tệp JS được gói, tệp
  gói và bản ổn định ở mức ES2023; `tests/safari-toi-thieu-422.test.mjs` cấm hàm và tính năng CSS chỉ có ở
  Safari mới hơn. Soát tĩnh — không thay được việc chạy trên máy 16.4 thật.
- `tests/link-dien-thoai-422.test.mjs` chạy đúng `phone.js` trong trang giả: gõ sai mã ghép nối, năm nhịp làm
  mới, dòng báo lỗi còn nguyên. `tools/test/phone-relay.mjs` 9/9, `phone-link.mjs` 7/7.
- Chạy cả 19 kịch bản Safari ở chế độ "mọi lượt đọc chậm thêm 0,35 giây" (tìm lỗi thứ tự hiển thị): 80/80; năm
  kịch bản mới nhất với mọi lệnh chậm thêm 0,25 giây: 39/39.
- `tools/test/ui-shots.mjs`: lỗi "Target crashed" lúc nạp dữ liệu là trình duyệt thử nghiệm tự sập ở một tab
  e-GP giả lập (SEGV; 8/24 vòng với 4.22.0, 5/24 với 4.21.0), không phải trang của tiện ích. Kịch bản bỏ qua
  đúng lỗi đó, đếm và ghi vào `bao-cao.json`; trang đang chụp mà sập thì vẫn hỏng như thường.
- `tools/test/safari-app.mjs`: 19 kịch bản, 80 phép kiểm trong WebKit 2.52.6 ở cỡ iPad và iPhone, e-GP giả
  lập — thêm: thao tác lùi; nâng cấp từ đúng bản 4.21.0 đã phát hành trước đó; tuỳ chọn; màn cảm ứng; các tính năng
  mới (kể cả gửi tệp sao lưu rồi nhập lại chính tệp đó, và nội dung bản in).
- Chưa kiểm được trên iPad thật và muasamcong thật: xem mục F của hướng dẫn.

## [4.21.0 · bản Safari] — 2026-11-10

**Giáo Sư Cùi Bắp chạy thẳng trên Safari của iPad / iPhone — không cần máy tính, không quét mã, không cài app.**
Tiện ích Chrome không đổi (vẫn 4.21.0, không phải cài lại gì trên máy tính). Thêm thư mục `safari/`: một dấu
trang (bookmarklet) nạp toàn bộ tiện ích vào tab muasamcong đang mở. Hướng dẫn: `HUONG-DAN-SAFARI-IPAD.md`.
Thẩm định: `BAO-CAO-THAM-DINH-SAFARI.md`. Kỹ thuật: `safari/README.md`.

### Có gì
- **`safari/dist/cuibap.js`** — một tệp duy nhất gói nguyên văn tiện ích (118 mô-đun, 23 trang, phông, biểu
  tượng) cùng lớp mô phỏng `chrome.*`. Dấu trang tải tệp này từ kho GitHub rồi chạy trong trang muasamcong:
  - `background.js` chạy trong một khung ẩn; 23 trang giao diện chạy trong khung nhìn thấy;
  - trang tra cứu và trang chi tiết **thật** của e-GP được dựng trong khung ẩn ("tab ảo"), có `page-hook.js` và
    `content.js` **nguyên văn** — mọi yêu cầu vẫn do chính trang e-GP phát đi, kèm mã reCAPTCHA của nó.
- **Dấu trang** (`safari/dist/dau-trang.txt`): một dòng, chỉ ký tự ASCII. Luôn hỏi bản mới nhất; mất mạng tới
  GitHub thì chạy bản dự phòng đã cất trong IndexedDB; nhánh phát triển không còn thì lấy ở `main`.
- **Thanh trên cùng** của bản Safari: quay lại, trạng thái nối e-GP, **chuông thông báo** (thay thông báo của hệ
  điều hành), xem trang e-GP đang điều khiển, **Chẩn đoán** (có nút chép để gửi người bảo trì), Ẩn.
- **Ba tầng dự phòng** khi e-GP tự chuyển trang: bắt lệnh chuyển trang bằng Navigation API (Safari 26.2+) →
  bám theo khung tự chuyển (Safari cũ) → chế độ hạn chế dùng chính trang đang mở.
- Chốt: một tab chạy một lúc; trang muasamcong không tự chuyển trang được khi Cùi Bắp đang hiện; e-GP trả tệp
  thì lưu tệp; địa chỉ cũ `mpi` được đổi về tên miền của tab.

### Kiểm thử
- `tools/test/safari-app.mjs`: chạy **đúng mã dấu trang** trong WebKit (nhân Safari) cỡ iPad 1024×1366 và iPhone
  390×844 — 14 kịch bản, 41 phép kiểm. Số liệu tìm gói trùng **từng mã TBMT** với tiện ích Chrome thật.
- `tests/safari-ban-dung.test.mjs`: 24 bài — tệp dựng khớp mã nguồn, `content.js`/`page-hook.js` nguyên văn,
  mã dấu trang an toàn và chạy đúng trong 10 tình huống, hàm phân loại địa chỉ không nhận tên miền giả.
- CI: job Linux kiểm `safari/dist` khớp mã nguồn; job app chạy bài WebKit (bắt buộc có WebKit).

### Giới hạn — nói thẳng
- **Chưa chạy trên iPad thật và chưa chạy với trang muasamcong thật.** Mọi kết quả ở trên là với nhân Safari
  trên Linux và trang e-GP giả lập.
- Không có: Tải E-HSMT bằng một nút và Link điện thoại (cần cầu nối trên Windows); chạy nền khi đóng tab;
  thông báo đẩy của hệ điều hành.
- Phải chạm dấu trang sau mỗi lần tải lại trang. Dữ liệu nằm trong Safari, cùng nguồn với trang e-GP; Safari có
  thể dọn dữ liệu của trang lâu không mở.

## [4.21.0] — 2026-11-09

**App "Cùi Bắp" trên iPhone và iPad, địa chỉ cố định.** Biểu tượng trên màn hình chính, quét mã một lần cho
mỗi máy; máy tính công ty khởi động lại thì app tự tìm lại máy tính. Hướng dẫn: `HUONG-DAN-4.21.0.md`. Giao
thức: mục "Địa chỉ cố định" trong `native-agent/DIEN-THOAI-GIAO-THUC.md`. Triển khai: `relay/README.md`.

### Có gì
- **Địa chỉ cố định** `https://thau.<tên>.workers.dev`: một Cloudflare Worker (`relay/src/worker.js`) chạy
  trên tài khoản Cloudflare miễn phí của chủ phần mềm.
  - Phát giao diện iPhone/iPad, nên app mở được cả khi máy tính công ty đang tắt.
  - Giữ "con trỏ" tới đường hầm `….trycloudflare.com` hiện tại của máy tính, chuyển `/api/*` tới đúng đường
    hầm đó.
  - Máy tính hay Chrome khởi động lại thì đường hầm đổi; tiện ích tự đăng ký đường hầm mới, thử lại sau 1, 2,
    5, 10, 30 phút nếu lỗi. Điện thoại không phải quét lại mã.
- **Ghép nối một lần** ở **Hệ thống › Link điện thoại**, mục "Địa chỉ cố định — không phải quét lại mã":
  nhập địa chỉ và mã ghép nối 8 ký tự, bấm Ghép nối. Mã QR trên trang chuyển sang địa chỉ cố định. Có nút Bỏ
  ghép.
- **App trên màn hình chính** (ứng dụng web cài được):
  - Tab Thông tin có mục "Cài thành app trên màn hình chính", hướng dẫn từng bước cho iPhone và iPad. Khoá
    được gắn tạm vào địa chỉ trong lúc "Thêm vào MH chính", rồi gỡ ra.
  - Mục "Dán link kết nối" cho biểu tượng đã cài mà chưa có khoá.
  - `sw.js` giữ vỏ app và tệp tĩnh. Mất mạng vẫn mở được, xem được kết quả gần nhất và gói theo dõi. Lệnh
    `/api/` và `/_gscb/` không bao giờ lưu đệm.
- **iPad**: bố cục 2 cột (tiêu chí bên trái, danh sách bên phải) khi màn hình rộng từ 900 điểm; trang chi
  tiết và các tab căn giữa trên máy tính bảng. **iPhone**: tìm xong tự cuộn tới kết quả.
- Báo trạng thái rõ: máy tính tắt (kèm "lần cuối thấy máy tính" theo giờ Việt Nam), khoá đã cũ, máy tính
  chưa báo địa chỉ, mất mạng. Mở lại app từ nền thì tự kiểm lại kết nối.
- `relay/trien-khai.mjs`: dựng giao diện, tạo kho KV, đăng ký tên workers.dev, triển khai Worker, sinh mã
  ghép nối và in ra **một lần**.

### Sửa lỗi (thấy trên ảnh chụp iPhone thật với e-GP thật, bản 4.20.0)
- Thẻ kết quả hiện **"0 đ – 0 đ"** khi không nhập khoảng giá. Nguyên nhân: bản lưu lượt tra đổi ô giá trống
  thành chuỗi `"0"`. Nay giá chỉ hiện khi lớn hơn 0, sửa ở cả tiện ích lẫn app.
- Địa điểm lặp **"Tỉnh Lâm Đồng; Tỉnh Lâm Đồng"**: gộp trùng, giữ thứ tự.
- Tab Thông tin trên Safari luôn ghi **"bản 1.0.0"**, vì bản web không có `Constants.expoConfig` nên rơi về số
  dự phòng. Nay lấy từ một hằng số (`src/core/version.js`); bài kiểm thử chặn lệch với `app.json`.
- Trang Link điện thoại ghi "khoá … không gửi lên máy chủ nào", rồi "không gửi lên Cloudflare". Câu này **chưa
  đúng**: điện thoại gửi khoá kèm mỗi lệnh, đi ngang Cloudflare tới máy tính. Đã sửa câu chữ cho đúng.
- Đã ghép địa chỉ cố định mà trang vẫn hướng dẫn "link đổi khi khởi động lại" và "không cần Thêm vào MH chính".
  Nay hướng dẫn đổi theo chế độ, mục Telegram ghi rõ không cần nữa. Bài đầu-cuối kiểm cả hai chế độ.

### An toàn
- Mã ghép nối 8 ký tự (bảng chữ Crockford: chữ O và số 0 như nhau). Worker chỉ giữ SHA-256 của mã, dưới
  dạng bí mật. Sai 20 lần trong một giờ thì khoá ghép nối một giờ.
- Lúc ghép, tiện ích sinh cặp khoá ECDSA P-256. Khoá riêng nằm trong `chrome.storage.local`, không rời máy
  tính; trang Link điện thoại không bao giờ nhận khoá riêng.
- Đăng ký đường hầm phải có chữ ký ECDSA của máy tính đã ghép, đồng hồ lệch không quá ±15 phút, không nhận
  bản cũ hơn con trỏ hiện tại (chống phát lại). Chỉ nhận `https://<tên>.trycloudflare.com`, trừ
  `api.trycloudflare.com`.
- Con trỏ còn mang `keySig` = HMAC-SHA256 (khoá điện thoại, địa chỉ đường hầm, thời điểm), do máy tính ký.
  Điện thoại tự kiểm `keySig`, rồi gửi lệnh kèm `X-GSCB-Target`. Worker chỉ chuyển tiếp khi đích trùng con
  trỏ hiện tại, nên không thành máy chuyển tiếp mở. Kẻ sửa được kho KV cũng không lừa được điện thoại gửi
  lệnh tới máy lạ, vì không có khoá điện thoại để ký con trỏ.
- Nói thẳng: Worker chạy trên tài khoản của chủ phần mềm và thấy lệnh đi qua, gồm cả tiêu đề `X-GSCB-Key`.
  Ở 4.20.0, đường hầm trycloudflare cũng kết thúc TLS tại Cloudflare. Giữ kín mật khẩu tài khoản Cloudflare
  như giữ kín khoá.
- Trang tĩnh có CSP `script-src 'self'`, `frame-ancestors 'none'`, `X-Frame-Options: DENY`. Thân lệnh tối đa
  64 KB.

### Kiểm thử
- `tests/relay-421.test.mjs`, 7 bài. Chạy chính mã Worker trong Node với kho KV giả:
  - trang tĩnh và CSP;
  - ghép nối: mã sai, khoá sau 20 lần;
  - đăng ký: chữ ký sai, đồng hồ lệch, phát lại, địa chỉ lạ;
  - chuyển tiếp chỉ tới đường hầm hiện tại; báo máy tính tắt;
  - **runtime thật của tiện ích** ghép và đăng ký qua Worker, điện thoại tự kiểm chữ ký;
  - nhận diện link trực tiếp và mất mạng.
- `tools/test/phone-relay.mjs`, đầu-cuối, 9/9. Chrome thật nạp tiện ích, native messaging thật khởi động cầu
  nối, Worker chạy giả lập trên https, e-GP giả lập:
  - ghép nối, từ chối mã sai;
  - điện thoại tra qua địa chỉ cố định (115 gói), chỉ nói chuyện với địa chỉ cố định;
  - máy tính "khởi động lại" sang đường hầm mới: điện thoại tự nối lại, không quét mã;
  - máy tính tắt rồi bật lại; đổi khoá thì khoá cũ hết hiệu lực;
  - **WebKit 2.52.6, nhân của Safari**, cỡ iPhone 390×844 và iPad Pro 1024×1366: tìm gói, tự cuộn tới kết
    quả trên iPhone, 2 cột trên iPad;
  - không trang nào ra e-GP thật.
- CI Linux chạy thêm bài đầu-cuối này, cài `webkit2gtk-driver`, lưu ảnh chụp iPhone/iPad.

### Giới hạn
- **Chưa chạy trên iPhone hay iPad thật qua địa chỉ cố định.** Phần link trực tiếp 4.20.0 đã chạy thật trên
  iPhone với e-GP thật (Lâm Đồng, xây lắp, 124 gói).
- Vỏ Safari thật (nút Chia sẻ, "Thêm vào MH chính", vuốt cuộn) không giả lập được.
- Cần tài khoản Cloudflare miễn phí và một lần triển khai. Gói miễn phí: 100.000 lượt gọi mỗi ngày.
- Máy tính công ty vẫn là máy tra e-GP. Tắt hẳn thì không tra mới được.
- Chưa có thông báo đẩy; gói mới vẫn báo qua Telegram. Chưa lên App Store.

## [4.20.0] — 2026-11-08

**Link điện thoại.** iPhone tra gói thầu bằng Safari, không cài gì: máy tính công ty (Chrome + tiện ích)
làm máy tra e-GP. Hướng dẫn: `HUONG-DAN-4.20.0.md`. Giao thức: `native-agent/DIEN-THOAI-GIAO-THUC.md`.

### Có gì
- Trang mới **Hệ thống › Link điện thoại**: bật/tắt, mã QR (quét bằng Camera iPhone), đổi khoá, và tuỳ
  chọn **gửi link mới qua Telegram** khi link đổi.
- Cầu nối mới `GiaoSuCuiBap.DienThoai.exe` (C# 5, .NET Framework có sẵn trong Windows, không thư viện ngoài):
  - Chrome khởi động tệp này qua native messaging `vn.giaosucuibap.dienthoai`.
  - Phục vụ giao diện iPhone và API ở `127.0.0.1`, cổng ngẫu nhiên; ra Internet qua **cloudflared**
    (đường hầm `https://….trycloudflare.com` của Cloudflare).
  - Tắt link hoặc tắt Chrome thì tệp thoát, cloudflared thoát theo. Kể cả khi tệp bị tắt ngang, job tự huỷ
    của Windows vẫn đóng cloudflared.
- Lệnh tìm từ điện thoại chạy **đúng luồng Tìm gói thầu** của tiện ích (`startTbmtSearch`):
  - cùng hàng đợi, cùng khoá chống chạy chồng;
  - bị chặn khi đang khoá chỉnh sửa hoặc khi e-GP đổi cấu trúc;
  - mỗi lúc một lượt điện thoại, tối đa 15 phút, bấm Dừng từ điện thoại được.
- Giao diện iPhone là bản web của `mobile-app` ở chế độ máy tính công ty (`EXPO_PUBLIC_GSCB_MODE=remote`):
  - Tìm gói, kết quả, chi tiết, theo dõi.
  - **Thêm vào Lịch iPhone**: tệp `.ics` có 3 lời nhắc, trước 72 giờ, 24 giờ và 3 giờ.
  - Mở lại link là thấy lượt tra gần nhất.
- Tệp cài một lần `native-agent/BAT-LINK-DIEN-THOAI.bat` (gỡ: `GO-LINK-DIEN-THOAI.bat`), không cần quyền
  Administrator. Tệp tự làm ba việc:
  - chép cầu nối và giao diện vào `%LOCALAPPDATA%\GiaoSuCuiBap\DienThoai`;
  - tải cloudflared **2026.10.7**, chỉ nhận đúng 55.390.512 byte và SHA-256 `2493dbc1…1343`, rồi in chữ ký
    số Cloudflare, Inc.;
  - đăng ký với Chrome (HKCU).

### An toàn
- Khoá ngẫu nhiên 192 bit, chỉ nằm sau dấu `#` của link, nên không gửi lên máy chủ nào.
- Mọi lệnh API đòi tiêu đề `X-GSCB-Key`, so khớp trong thời gian không đổi. API không mở CORS.
- Trang HTML có CSP `script-src 'self'` và `frame-ancestors 'none'`.
- Chặn đường dẫn `..`, `\`, `:`, `//`. Giới hạn phần đầu 16 KB, thân 64 KB.
- Tiêu chí từ điện thoại chỉ giữ 9 trường đã biết, mỗi trường tối đa 500 ký tự (lọc ở cả cầu nối lẫn tiện ích).
- Link qua Telegram chỉ gửi vào **chat riêng** (Chat ID số dương), tắt xem trước link. Gửi lỗi thì tự thử lại
  sau 10 phút, không thành tin rác mỗi phút.

### Kiểm thử
- `tests/dien-thoai-host-420.test.mjs`: 7 bài cho máy phục vụ, đóng vai Chrome (khung native messaging) và
  vai điện thoại (HTTP). Chạy trên .NET Framework thật ở CI Windows và dưới Mono ở CI Linux. Các bài kiểm:
  - từ chối mã tiện ích lạ, khoá sai dạng;
  - lọc tiêu chí, lượt chồng trả BUSY, tiến độ, kết quả, Dừng;
  - CSP, ứng dụng một trang, chặn leo thư mục;
  - tệp `.ics`, yêu cầu quá cỡ, thân chunked.
- `tests/phone-link-420.test.mjs`: 14 bài.
  - Phần thuần: khoá, link, lọc tiêu chí, kết quả gửi điện thoại, tin Telegram.
  - Runtime với cổng native và kho giả: tìm, chặn, PC_BUSY, quá giờ, đổi khoá, nối lại, Telegram đúng một lần.
  - Hợp đồng ba phía: mã tiện ích suy từ khoá manifest, tên cầu nối, tiêu đề khoá, danh sách tiêu chí C#.
  - Tệp cài: chỉ chữ ASCII, ghim cloudflared khớp tài liệu, `.bat` xuống dòng CRLF.
  - Trên Windows của CI: **cài thật** (tải cloudflared, kiểm mã băm và chữ ký số, HKCU, tệp kê khai, cài
    lại, từ chối tệp bị sửa, gỡ sạch).
- `tools/test/phone-link.mjs` (đầu-cuối, 7/7): Chrome thật nạp tiện ích, native messaging thật khởi động cầu
  nối, tiện ích tra e-GP giả lập, rồi trang điện thoại cỡ iPhone:
  - tìm ra 115 gói khớp;
  - Lịch `.ics`;
  - đổi khoá thì link cũ hết hiệu lực;
  - tắt link thì cầu nối dừng;
  - không trang nào ra e-GP thật.
  Bài đầu-cuối bắt được và đã sửa một lỗi thật: quét mã QR mới (chỉ khác phần `#k=`) thì Safari không tải
  lại trang, nên điện thoại vẫn giữ khoá cũ.
- `tools/test/phone-tunnel-live.mjs`, mạng thật trên CI Windows:
  - cloudflared mở đường hầm `trycloudflare.com`;
  - gọi từ Internet: có khoá và thiếu khoá, lệnh tìm đi vòng về qua đường hầm;
  - giết ngang cầu nối thì cloudflared chết theo.
  Bài này phụ thuộc dịch vụ miễn phí của Cloudflare nên không chặn CI.

### Giới hạn
- **Chưa chạy trên iPhone thật và e-GP thật.**
- TryCloudflare là dịch vụ thử nghiệm miễn phí, không cam kết thời gian hoạt động.
- Link đổi khi máy tính hoặc Chrome khởi động lại.
- Mạng chặn cổng 7844 của Cloudflare thì đường hầm không lên.

## [App di động 1.0.0 — thử nghiệm] — 2026-11-08

App iPhone/Android đầu tiên, thư mục `mobile-app/` (Expo SDK 58, React Native). Hướng dẫn: `HUONG-DAN-APP-IPHONE.md`.

### Có gì
- **Tìm gói thầu (TBMT)** theo tỉnh, loại gói, từ khoá, khoảng giá, chủ đầu tư (nhiều CĐT), bắt buộc/loại trừ.
- **Chi tiết gói**: điểm phù hợp kèm lý do, đối chiếu từng tiêu chí, mở trang e-GP, chia sẻ (Zalo…).
- **Theo dõi & nhắc hạn**: 3 lời nhắc hẹn sẵn trên điện thoại (còn 3 ngày / 24 giờ / 3 giờ), kêu cả khi app
  đóng; tra lại thấy gói gia hạn thì tự hẹn lại theo hạn mới.
- Lịch sử 10 lượt tra, dùng lại tiêu chí một chạm. Dữ liệu chỉ lưu trên điện thoại.

### Cách làm — không viết lại lõi
- App dùng **nguyên văn** các tệp đã kiểm thử của tiện ích: 13 tệp `lib/` (dựng truy vấn e-GP, chuẩn hoá,
  chấm điểm, lọc tiêu chí cứng, đối soát độ phủ) và `page-hook.js` + `content.js` (tiêm vào trang e-GP mở
  trong khung trình duyệt nhúng của app, qua một lớp đệm thay `chrome.runtime`). `scripts/sync-core.mjs`
  chép lại; bài kiểm thử chặn hai bên lệch nhau.
- Mọi yêu cầu tìm kiếm do chính trang e-GP phát đi; app không tự gọi máy chủ e-GP.

### Kiểm thử
- 29 bài đơn vị (giao thức, đối soát, đường hỏng, lưu trữ, nhắc hạn, định dạng giờ VN).
- 7 kịch bản cầu nối trên Chromium thật với e-GP giả lập (gồm chế độ "khó tính": mạng rớt 25%, trang tự
  tải danh sách, bỏ qua thao tác lúc bận; bấm Dừng giữa chừng; nhiều chủ đầu tư).
- Đóng gói thử cho iOS (Hermes) và web; chụp 7 màn hình cỡ iPhone, 0 lỗi console.
- **Chưa** chạy trên iPhone thật và **chưa** chạy với e-GP thật — xem `HUONG-DAN-APP-IPHONE.md`.
- `expo install --check`: mọi thư viện khớp SDK 58. `expo-doctor` 19/20 — mục còn lại cần mạng tới danh bạ
  thư viện React Native. Đã sửa lỗi cấu hình doctor bắt được: SDK 58 bỏ khóa `splash` cấp trên cùng → chuyển
  sang plugin `expo-splash-screen`.

### Bản thử cho iPhone qua Expo Go
- Quy trình GitHub `app-ban-thu.yml`: khi kho có bí mật `EXPO_TOKEN` (mã tài khoản Expo do chủ phần mềm tự
  thêm), mỗi lần mã app đổi sẽ kiểm thử, đăng bản thử (EAS Update, nhánh `thu-nghiem`, iOS) rồi in mã QR mở
  bằng Expo Go. Chưa có bí mật thì bỏ qua, không báo lỗi.
- `runtimeVersion` theo chính sách `sdkVersion` (= `exposdk:58.0.0`), vì Expo Go chỉ nạp bản cập nhật cùng SDK.

### Sửa an toàn cho bộ kiểm thử tiện ích
- 24 kịch bản `tools/test/*.mjs` dùng `--no-proxy-server` để chặn proxy. Trên máy có proxy hệ thống (đã
  gặp ở môi trường phát triển), Chromium bỏ qua cờ này cùng lệnh trỏ tên miền về e-GP giả lập — trang mở
  ra là **e-GP thật**. Đổi sang `--proxy-server=direct:// --proxy-bypass-list=*` (đã kiểm: trỏ tên miền
  hoạt động trở lại). Kịch bản cầu nối của app còn chặn cứng ở tầng trình duyệt: yêu cầu tới e-GP chỉ được
  phục vụ từ máy giả lập, mọi tên miền khác bị huỷ, và bài thử tự dừng nếu trang đầu tiên không phải bản
  giả lập.

## [4.19.0] — 2026-11-06

Khắc phục các điểm yếu nêu trong báo cáo thẩm định 4.18.0. Báo cáo mới: `BAO-CAO-THAM-DINH-4.19.0.md`.

### Trạm săn — chạy cả khi đóng Chrome, lượt lỡ giờ được chạy bù
- **Sửa lỗi thật:** trang Bộ săn ghi "máy tắt thì chạy bù khi mở lại", nhưng mỗi lần Chrome khởi động
  `ensureHuntAlarms()` xoá báo thức và đặt lại vào lần tới — lượt 06:05 lỡ khi máy tắt mất hẳn. Nay
  lượt lỡ giờ được chạy bù khoảng 2 phút sau khi Chrome chạy lại (mỗi bộ cách nhau 1 phút), không chạy
  bù cho giờ chưa từng hẹn (bộ săn mới tạo / vừa bật lại / vừa đổi giờ), không chạy trùng khi lượt đúng
  giờ đã chạy (`lib/station.js`, kiểm thử ở 4 múi giờ).
- Nhịp tim 30 phút ghi các khoảng máy/Chrome không chạy; Telegram báo "máy tắt từ … đến …, đang chạy bù
  bộ săn …" đúng một lần.
- Quyền `background` là **tuỳ chọn**: người dùng tự bật ở trang Bộ săn để Chrome chạy tiếp khi đóng cửa sổ.
- `native-agent/BAT-TRAM-SAN.bat` + `tram-san.ps1`: tác vụ Task Scheduler cho tài khoản đang dùng — mở
  Chrome chạy nền khi đăng nhập Windows và đánh thức máy (WakeToRun) trước giờ săn 3 phút. Đăng ký/gỡ thật
  trên Windows trong CI.

### Không để hỏng âm thầm (phụ thuộc giao diện e-GP)
- Bộ săn lỗi → Telegram ngay lần đầu; hồi phục → Telegram; không nhắn lặp.
- Dải cảnh báo trên các trang tra cứu khi tiện ích đã tự dừng vì e-GP đổi cấu trúc, hoặc bộ săn đang lỗi.
- **Chẩn đoán › Kiểm chứng toàn trình trên e-GP thật** (một chạm, chạy trên máy người dùng): Tìm gói →
  Kế hoạch (danh sách + trang chi tiết) → Mở thầu (đọc biên bản) → kiểm tra cấu trúc 25 mã; xuất tệp
  bằng chứng có SHA-256, không chứa tên gói/nhà thầu/giá. Chỉ ĐẠT khi dữ liệu về thật.

### Kho lịch sử biên bản mở thầu
- Phân tích › **Kho lịch sử**: nạp dần biên bản của các gói đã có kết quả — từng tháng của tỉnh + lĩnh
  vực, rồi toàn bộ lịch sử 4 năm của các chủ đầu tư đang theo dõi. Chạy ban đêm, tiếp tục được khi tắt
  máy, luôn nhường lượt tra cứu của người dùng, giờ bộ săn và giờ canary; chờ 2 giờ sau lượt soi biên bản
  của người dùng để không thay mất kết quả đang xem. Bảng độ phủ ghi rõ biên bản đọc đủ / thiếu / chưa đọc
  được và tháng chạm giới hạn 2.000 dòng của e-GP.

### Gói cài có lại cầu nối E-HSMT
- CI Windows biên dịch `NativeHost.cs`, chạy bộ kiểm thử trên đúng tệp đó, rồi giữ tệp (artifact + nhật ký
  base64 kèm SHA-256). `tools/release/lay-cau-noi-tu-ci.mjs` chỉ nhận tệp khớp mã băm, độ dài, chữ ký MZ.

### Kiến trúc
- `lib/runtime-telegram.js` (gửi tin, dò Chat ID, đẩy gói mới) tách khỏi `background.js`.
- `lib/message-registry.js` — mỗi lệnh đúng một chủ; `lib/handlers/` (tự động hoá 15 lệnh, điều hướng 13,
  tra cứu kho 4). `background.js` 4.394 → 4.120 dòng; khối switch 126 → 94 nhánh.

### Kiểm thử
- 836 bài đơn vị (825 đạt trên Linux, 11 chỉ chạy trên Windows), 4 múi giờ; CI Chromium thêm 3 kịch bản
  (trạm săn, nút kiểm chứng, kho lịch sử).
- Tự rà trước phát hành, đã sửa: lượt kiểm chứng lấy từ bộ nhớ đệm 2 phút không còn được tính là đã hỏi e-GP
  (chờ đệm hết hạn rồi hỏi lại); kho lịch sử tự tạm dừng khi người dùng bấm Dừng lượt của kho.

## [4.18.0] — 2026-11-06

### Giao diện mới — đo được, không cảm tính
Đo bằng `tools/test/ui-shots.mjs` trên 23 trang ở 1366×768 (có dữ liệu thật từ e-GP giả lập):

| Chỉ số | 4.17.3 | 4.18.0 |
|---|---|---|
| Khối chữ nhỏ hơn 12px | 57,9% (cửa sổ bật lên: cỡ giữa 9px) | 0% trên mọi trang tiện ích |
| Khối chữ không đạt tương phản WCAG 2.1 AA | 14,3% | 0,1% (6/5.738) |
| Kiểu khung trang | 2 (thanh trái / đầu trang tối) | 1 |
| Tràn ngang, ô vượt khung, lỗi trang | 0 | 0 |

- `theme.css` — hệ thống thiết kế nạp sau cùng trên mọi trang: bảng màu xanh ngọc đậm, 4 tầng chữ đều
  ≥ 4,5:1, thang cỡ chữ (chữ thân 15px), nút, ô nhập, bảng, thẻ gói, thông báo thống nhất.
- Phông **Be Vietnam Pro** đủ 400/500/600/700 (SIL OFL 1.1, tách bảng mã tiếng Việt / Latin / Latin mở rộng,
  woff2) thay 2 tệp TTF — gói nhẹ hơn 68 KB.
- Toàn bộ 320 khai báo cỡ chữ cũ được quy đổi theo một bảng duy nhất (7–8px→12, 9→12,5, 10→13, 11→13,5,
  12→14, 13→14,5, 14–20px +1); có bài kiểm thử chặn cỡ chữ dưới 12px quay lại.
- `shell.js`: **một khung cho mọi trang** — 13 trang đầu trang tối được tự chuyển vào khung có thanh trái.
  Điều hướng nhóm theo công việc (Tra cứu e-GP · Theo dõi · Phân tích thị trường · Năng lực công ty · Hệ thống);
  ba trang tra cứu e-GP trước đây nằm trong "Nâng cao" nay ở ngay đầu. Bỏ thanh 4 bước trùng lặp. Màn hình
  hẹp: thanh trái thành ngăn kéo.
- Cửa sổ bật lên: không còn bị chèn thanh 4 bước (bị bóp chữ) và dòng "Đến nội dung chính" lộ ra.
- Emoji trên nút, thẻ chuyển tab, tiêu đề → bộ biểu tượng SVG chung. Đoạn giải thích dài thu vào
  "Cách tra cứu và phạm vi dữ liệu".

### Kỹ năng mới — Tìm nhanh (Ctrl K)
- `lib/quick-find-core.js` + `lib/quick-find.js`: gõ mã TBMT/KHLCNT → khớp chính xác trong kho trên máy
  và lệnh tra mã đó trên e-GP; gõ chữ (không dấu) → gói trong kho có đủ mọi từ, gói còn hạn trước;
  gõ tên trang → chuyển trang. Nền: thông điệp `QUICK_FIND` chỉ đọc kho, trả ≤ 8 gói, không có trong
  danh sách thông điệp trang e-GP được gửi.
- `search.html?q=IB…&run=1` (từ Tìm nhanh): chỉ giữ đúng mã làm tiêu chí rồi tìm ngay.

### Tăng tốc — kết quả tức thì từ kho
- Bấm *Tìm gói thầu* với tiêu chí mới: trong lúc e-GP chưa trả trang nào, hiện ngay các gói đã lưu
  khớp tiêu chí — lọc bằng **đúng cổng tiêu chí** của lượt mới (`passesHardFilter`). Dải xanh ghi rõ là
  dữ liệu đã lưu, có thể cũ; **khoá Xuất Excel và Lịch đóng thầu** cho tới khi dữ liệu e-GP về.
- Đo trên Chromium, e-GP giả lập chậm (`tools/test/instant-results.mjs`, 3 lần mỗi bản):
  thẻ gói đầu tiên **8,26 giây → 0,22 giây** (trung vị; từng lần 8,25/8,28/8,26 và 0,22/0,22/0,20);
  thời gian e-GP trả đủ dữ liệu không đổi (16,6 giây so với 16,7 giây).

### Sửa lỗi
- *Mở thầu · Chờ kết quả*: ô "Số gói tối đa sẽ đọc" hiện **trống** khi mở lại lượt có số gói ngoài danh sách
  chọn (bộ săn, bản cũ, kịch bản), và lượt sau âm thầm dùng 150. Nay thêm đúng giá trị đó vào ô chọn.
- Thanh trái: nhóm tự mở vì chứa trang đang xem không còn bị ghi nhớ sang mọi trang khác.
- *Tìm gói thầu*: lượt **đang chạy** chưa có kết quả bị ô phạm vi gọi là "bản lưu cũ chưa lưu riêng giá"
  (có từ trước); trong lúc hiện danh sách tạm, dòng đếm và dòng chất lượng dữ liệu mô tả kho chứ không phải
  lượt đang tìm. Nay mỗi dòng ghi đúng nguồn của nó.

### Kiểm thử
- 16 bài mới (`tests/giao-dien-418.test.mjs`, `tests/tim-nhanh-418.test.mjs`) — đỏ toàn bộ trên 4.17.3.
- Kịch bản Chromium mới: `ui-shots.mjs` (chặn khi chữ < 12px hoặc tương phản kém vượt 1%),
  `instant-results.mjs`; CI chạy cả hai.

**Chưa xác nhận được:** chưa chạy trên e-GP thật (môi trường phát triển bị chặn truy cập).

## [4.17.3] — 2026-10-20

### Sửa lại cho đúng nguyên nhân thật — dựa trên bản tác giả 4.17.1 đã chạy trên e-GP thật
Người dùng gửi bản tác giả 4.17.1 (cùng ngày). page-hook của bản đó **chỉ nhận mảng
một phần tử** — y như 4.17.1 của nhánh này — mà vẫn đọc đủ 156/156 bản ghi trên
`muasamcong.mof.gov.vn` (theo báo cáo kèm bản đó). Vậy yêu cầu tìm kiếm CHÍNH của e-GP
mới **không đổi dạng**; chẩn đoán "e-GP đổi dạng yêu cầu" ở 4.17.2 không trúng nguyên nhân.
Khác biệt thật nằm ở hai chỗ:

- **Yêu cầu phụ của trang** (không mang `query`) bị tính là "e-GP đổi cấu trúc" và làm
  dừng cả lượt. Nay page-hook gắn nhãn `side`, content.js bỏ qua hoàn toàn — như bản tác giả.
- **Thời gian chờ quá ngắn** cho trang e-GP mới (luồng chính bận): chờ xác nhận giao tiêu
  chí ~2 → ~5 giây (bản tác giả: 5 giây); chờ trang phát yêu cầu sau thao tác 5 → 8 giây
  (bản tác giả: 20 giây cho một thao tác — nhánh này thao tác lại tối đa 4 lần).
- **Bỏ** việc gắn tiêu chí vào mảng NHIỀU truy vấn (thêm ở 4.17.2): đó thường là yêu cầu đếm
  của trang. Trên máy giả lập có yêu cầu đếm gộp, 4.17.2 hỏng "trang trả về không đúng thứ tự";
  4.17.3 đạt.
- Không còn dừng giữa chừng khi gặp yêu cầu có `query` mà không gắn được: thử đủ các cách thao
  tác, không lần nào được mới kết luận (vẫn kèm "dạng yêu cầu").
- Giữ các dạng phòng xa của 4.17.2 (đối tượng có `query`, JSON lồng, Blob/ArrayBuffer, phản hồi
  bọc `data`) — chúng không chạm yêu cầu phụ.
- Máy giả lập thêm `sidemulti` (yêu cầu đếm gộp) và `slowfire=N` (trang phát yêu cầu chậm);
  CI chạy 8 tổ hợp.

**Vẫn chưa xác nhận trên e-GP thật** từ môi trường này; bằng chứng trang thật là của bản tác giả
(tệp bằng chứng không có trong gói nhận được nên không đối chiếu được mã băm).

## [4.17.2] — 2026-10-20

### Sửa lỗi "e-GP đã gửi yêu cầu tìm kiếm theo một cấu trúc tiện ích không nhận ra"
Người dùng gặp ở "Gói đang chờ kết quả" (Tỉnh Lâm Đồng, 15 ngày) ngay sau khi e-GP
chuyển sang `muasamcong.mof.gov.vn`. Nguyên nhân: `page-hook.js` chỉ gắn được tiêu
chí vào **đúng một dạng** thân yêu cầu tìm kiếm — chuỗi JSON của mảng một phần tử —
và `content.js` dừng cả lượt ngay lần đầu thấy một yêu cầu khác dạng.

- `page-hook.js` nhận thêm: đối tượng không bọc mảng; mảng nhiều truy vấn (gắn vào
  tất cả, phản hồi dạng mảng lấy phần tử đầu); JSON mã hoá hai lần; thân **Blob /
  ArrayBuffer / Uint8Array** gửi bằng XHR hoặc fetch (bản cũ biến Blob thành `"{}"`);
  phản hồi bọc thêm lớp `{data:{page}}`. Dạng mới **bắt buộc** đã có sẵn `query`
  dạng mảng — yêu cầu phụ (đếm, gợi ý) không bị nhét tiêu chí, tránh đọc nhầm danh
  sách mặc định thành kết quả.
- `content.js`: một yêu cầu khác dạng (có thể là yêu cầu phụ của trang) không còn
  làm hỏng cả lượt — thử lại bằng thao tác khác; lặp lại lần thứ hai mới kết luận.
- Khi vẫn không gắn được, câu báo lỗi ghi **dạng yêu cầu** (chỉ tên trường và kiểu,
  không có giá trị), ví dụ `dạng yêu cầu: Blob → đối tượng {pageSize,query[1]}`,
  và nói rõ đây không phải kết quả rỗng — một ảnh chụp đủ để sửa đúng chỗ.
- Máy e-GP giả lập thêm chế độ `shape=obj|multi|double|blob|form`, `side`, `wrap`;
  CI chạy "Gói đang chờ kết quả" với 7 dạng. Bản 4.17.1 hỏng 6/7 (đúng câu lỗi
  người dùng gặp), bản 4.17.2 đạt 7/7.
- 12 bài kiểm thử mới (`tests/cau-truc-moi-4172.test.mjs`), đỏ 11/12 trên 4.17.1.

**Chưa xác nhận được:** chưa thấy tận mắt yêu cầu của trang e-GP mới (môi trường
phát triển bị chặn truy cập). Nếu e-GP dùng một dạng ngoài các dạng trên, lỗi sẽ
hiện kèm "dạng yêu cầu: …" để sửa trong một lần.

## [4.17.1] — 2026-10-19

### e-GP đổi địa chỉ sang Bộ Tài chính
Hệ thống mạng đấu thầu quốc gia chuyển từ `muasamcong.mpi.gov.vn` sang
**`muasamcong.mof.gov.vn`** (cùng phần mềm EGP_v2.0, cùng cấu trúc đường dẫn —
xác minh qua chỉ mục tìm kiếm công khai; môi trường phát triển không truy cập
trực tiếp được trang này).

- `lib/egp-host.js`: một nơi duy nhất giữ hai địa chỉ. Đường dẫn phần mềm **tự
  tạo** (mở trang tra cứu, trang chi tiết, danh mục địa bàn, tab mở sẵn) dùng
  địa chỉ **mới**; mọi chỗ **kiểm tra** nhận **cả hai** địa chỉ, nên tab đang mở
  ở địa chỉ cũ, kho gói đã lưu và dữ liệu tham chiếu cũ vẫn dùng được. Liên kết cũ
  khi đưa ra cho người dùng bấm được đổi sang địa chỉ mới. Không nhận tên miền
  giả/lồng (`…mof.gov.vn.evil.com`), http, cổng lạ.
- `manifest.json`: thêm đúng `https://muasamcong.mof.gov.vn/*` vào quyền và chỗ
  chạy tiện ích, cùng phạm vi như địa chỉ cũ. Không thêm quyền nào khác.
- Kịch bản thử trình duyệt chặn cả hai tên miền về máy giả lập; các kịch bản kiểm
  tra trực tiếp trên e-GP thật (`tests/live-*`…) chuyển sang địa chỉ mới.
- 8 bài kiểm thử mới (`tests/dia-chi-moi-4171.test.mjs`), đỏ 7/8 trên 4.17.0.

**Chưa xác nhận được:** chưa chạy trên trang `muasamcong.mof.gov.vn` thật. Nếu
địa chỉ mới đổi cả đường dẫn dịch vụ (`/o/egp-portal-contractor-selection-v2/…`),
kiểm tra cấu trúc e-GP ở Chẩn đoán sẽ báo ĐỎ và phần mềm tự dừng quét.

## [4.17.0] — 2026-10-08

Mười hạng mục nâng cấp theo kế hoạch sau 4.16.1. Mỗi hạng mục có bài kiểm thử
đỏ trên mã cũ / xanh trên mã mới, và — khi đo được — số đo trước/sau trên
Chromium thật với máy chủ e-GP giả lập. **Không chạm e-GP thật** khi kiểm thử.

### Nhanh hơn
1. **Tab e-GP mở sẵn** (`lib/runtime-query.js` · `prewarm`). Mở màn hình tra cứu
   là mở sẵn trang tra cứu e-GP ở tab nền; không gửi tiêu chí, không bấm gì, không
   bao giờ điều hướng tab của người dùng; chỉ một tab; chống Chrome cho tab ngủ.
   Tắt được ở Cấu hình. Đo (trang tải chậm 4 s, chờ nhập 6 s): lượt đầu
   **11,8 s → 5,9 s**, luôn đúng 1 tab e-GP. Mức lợi trên e-GP thật phụ thuộc thời
   gian tải trang thật — chưa đo được.
3. **Quét nhanh phần mới cho Bộ săn TBMT** (`lib/delta-scan.js`). Chỉ hỏi gói đăng
   từ lần trước (lùi 1 ngày). Người dùng chủ động bật. Vì bộ lọc ngày đăng **chưa
   được đo trên e-GP thật cho TBMT**: mỗi 24 giờ vẫn quét đầy đủ; e-GP bỏ qua bộ lọc
   hoặc lọc sai thì **tự tắt** và nói lý do; lượt nhanh trả 0 gói khi chưa kiểm
   chứng thì quét đầy đủ ngay. Đo: 1 trang thay vì 3; hai tình huống e-GP bỏ qua /
   lọc sai đều bị phát hiện.
4. **Hiện ngay kết quả lượt trước, nhãn Mới/Đổi** (`lib/run-baseline.js`). Tìm lại
   cùng tiêu chí: hiện ngay kết quả lượt trước (ghi rõ "có thể đã cũ") trong lúc
   chờ e-GP. Xong thì gắn "Mới" (chỉ khi cả hai lượt đã tải đủ) / "Đổi" (kèm trường
   đổi), so bằng ảnh chụp dữ liệu từng lượt.

### Ổn định và đo được
2. **Sổ giai đoạn + bảng "Độ ổn định tra cứu e-GP"** ở Chẩn đoán (`lib/run-trace.js`):
   tỉ lệ lỗi, trung vị/p95, hỏng ở giai đoạn nào, theo chức năng. Chỉ số và nhãn,
   không lưu tiêu chí hay dữ liệu gói.
5. **Tự chạy lại khi hỏng trước trang đầu** (`lib/run-retry.js`): rớt kết nối ở
   trang đầu → gửi lại có giãn cách (0,8 s, 1,6 s); vẫn hỏng trước khi có dữ liệu →
   tải lại trang e-GP, chạy lại đúng tiêu chí một lần. Không chạy lại khi đã có dữ
   liệu, sai cấu trúc, HTTP 4xx/429, người dùng dừng. Đo (e-GP cắt 6 yêu cầu đầu):
   4.16.1 **hỏng sau 0,7 s**; 4.17.0 **thành công 137/137 sau 9,5 s**.
6. **CI GitHub Actions** (`.github/workflows/kiem-thu.yml`): Linux (bộ kiểm thử, 4
   múi giờ, bản CRLF), Windows (biên dịch cầu nối E-HSMT từ mã nguồn, chạy cả các
   bài chỉ chạy được trên Windows — 0 bài bỏ qua), Chromium + e-GP giả lập khó tính
   (mọi kịch bản ở trên).
7. **Kiểm tra cấu trúc e-GP hằng đêm** (tùy chọn) và **nhắn Telegram khi chuyển
   ĐỎ / hồi phục** (`lib/live-canary.js`). Không nhắn lặp; "chưa xác định" không
   báo động.

### Hiểu thị trường
8. **Chỉ số minh bạch tham khảo** (`lib/transparency.js`): hình thức lựa chọn, qua
   mạng, thời gian mời thầu so với mốc tham chiếu, số nhà thầu dự, giảm giá. Trên
   thẻ gói, danh sách nhà thầu trúng thầu và Excel. Thiếu dữ liệu không bị trừ
   điểm. Không phải kết luận vi phạm. Mốc 18/9 ngày là mốc tham chiếu — người viết
   không chắc tuyệt đối điều kiện áp dụng, cần đối chiếu Luật Đấu thầu 2023.
9. **Soi quan hệ chủ đầu tư – nhà thầu** (`lib/relations.js`): ít cạnh tranh, chỉ
   1 nhà thầu, nhãn "Cần xem", đối tác liên danh thường xuyên. Tỉ trọng chỉ tính
   theo đúng phạm vi dữ liệu đã tải.
10. **Bản tin sáng qua Telegram** (`lib/morning-bulletin.js`): một tin mỗi ngày (mặc
    định 07:00 giờ VN, tắt sẵn): gói mới 24 giờ, gói theo dõi sắp đóng ≤3 ngày, tình
    trạng hệ thống. Kiểm đầu cuối với Telegram giả.

### Sửa lỗi phát hiện trong quá trình làm
- 8 kịch bản thử trình duyệt trong `tools/test` **không chặn tên miền e-GP** — với
  tab mở sẵn, chúng sẽ gọi e-GP thật. Đã chặn hết, có bài canh gác.
- Ô "Giờ" của lịch kiểm tra nhận 0–23 nhưng lõi âm thầm đổi giờ ngoài 0–4 thành
  2 giờ sáng. Nay ô chỉ nhận 0–4 và nói rõ.
- Bộ lọc tín hiệu từ trang e-GP làm rơi trường mới; "không đo được" bị ghi 0 ms;
  bản tin bị cắt nhiều tin do đường dẫn dài; lưu Cấu hình gửi bù trùng "Gửi thử";
  một bài kiểm thử phụ thuộc kiểu xuống dòng (đỏ trên Windows). Tất cả đã sửa kèm
  bài kiểm thử.

### Chưa làm được / cần biết
- **Cổng phát hành của tác giả** (`tools/check-live-evidence.py`) vẫn chặn vì bằng
  chứng kiểm tra trực tiếp trên e-GP thật là của mã nguồn cũ. Tôi không được chạy
  trên e-GP thật và **không làm giả** bằng chứng đó. Cần chạy `tests/live-*.mjs`
  trên máy có mạng tới e-GP trước khi coi là phát hành chính thức.
- Lợi ích tốc độ thật trên e-GP (tab mở sẵn, quét nhanh) chưa đo được trên e-GP thật.

## [4.16.1] — 2026-10-07

Nhận bản **4.16.0 của tác giả** làm nền (các bản 4.13–4.16 do tác giả phát hành
riêng; xem `BAO-CAO-SUA-LOI-4.16.0.md` và các tệp `HUONG-DAN-*`). Kho mã chuyển
sang đúng bố cục của tác giả: tiện ích nằm trong `GiaoSuCuiBap/`, kiểm thử và
công cụ ở ngoài.

### Sửa lỗi chập chờn "e-GP chưa trả dữ liệu cho lượt tra cứu"

Người dùng gặp ở màn hình *Gói đang chờ kết quả*, lúc được lúc mất. Nguyên nhân:
trang tra cứu e-GP tự tải danh sách mặc định khi mở; tiện ích đổi ô số bản ghi
đúng lúc trang còn bận, giao diện e-GP bỏ qua, không yêu cầu nào được gửi, tiện ích
chờ 25 giây rồi đổ lỗi cho e-GP.

Tái hiện trên máy chủ giả lập có chế độ "e-GP khó tính" (`MOCK_CHAOS`): bản gốc
0/6 (Gói đang chờ kết quả) và 0/4 (Tìm gói thầu), lượt nào cũng đúng câu lỗi.
Bản sửa 10/10, 8/8, 7/7 (Kế hoạch), và 24/24 khi thêm 20% kết nối bị cắt. Mọi
lượt đạt đều được tự kiểm là thật sự hỏi e-GP, không trúng bộ nhớ đệm.

- `page-hook.js` báo `EGP_SEARCH_ACTIVITY` (số yêu cầu e-GP đang bay, gồm cả yêu
  cầu e-GP tự phát), `KQLCNT_REQUEST_SENT` (yêu cầu mang tiêu chí đã rời trình
  duyệt) và `KQLCNT_REQUEST_REJECTED` (e-GP gửi yêu cầu dạng lạ, không gắn được
  tiêu chí).
- `content.js`: khởi động trang đầu và sang trang sau đều **bắt tay có xác nhận**
  — chờ trang rảnh, thao tác, thấy yêu cầu đi rồi mới tính hạn chờ phản hồi (45
  giây); bị bỏ qua thì làm lại (tối đa 4 lần, luân phiên ba cách).
- Rớt kết nối / hết hạn / 5xx ở một trang: tự đọc lại tối đa 3 lần, đi thẳng tới
  đúng trang đích theo trang e-GP đang mở (cách cũ "lùi rồi tiến" lệch trang khi
  chính bước lùi cũng rớt).
- Phản hồi XHR không còn bị khối `catch` rỗng nuốt khi đọc nội dung ném lỗi.
- Mỗi kiểu thất bại có câu báo riêng; câu lỗi không còn hiện hai lần ở màn hình
  Gói đang chờ kết quả.

### Khác

- Chốt hoà theo mã gói khi sắp xếp: kết quả lặp lại được bất kể thứ tự dữ liệu về.
- Bỏ mặc định phiên bản ghim cứng `'4.15.0'` trong `lib/live-canary.js`.
- Bài kiểm phiên bản đổi từ ghim `'4.16.0'` sang bất biến manifest = version_name
  = package.json.
- 10 bài cầu nối Windows bỏ qua kèm lý do trên hệ điều hành khác thay vì báo đỏ giả.

### Kiểm thử

666 bài: 656 đạt, 0 đỏ, 10 bỏ qua (cần Windows). 108 ca múi giờ đạt. Chromium: 23
trang nạp 0 lỗi; kịch bản mới `tools/test/bidopen-scan.mjs`, `tbmt-search.mjs`,
`plan-lookup.mjs`.

**Chưa chạy trên e-GP thật.** Cổng `tools/check-live-evidence.py` của tác giả chặn
bản này ("Unit source mismatch") cho tới khi chạy lại bộ kiểm trực tiếp — đúng như
thiết kế. Không đóng gói `evidence/` của 4.16.0.

## [4.12.0] — 2026-09-24

Nhận bản **4.11.0 của tác giả** làm nền (bản này khác hẳn bản 4.11.0 của nhánh:
tác giả đã tự làm cả nhóm B2 — tách service worker, chỉ mục, cache truy vấn,
một tab e-GP dùng lại — và cả B3 — cầu nối E-HSMT qua native messaging). Bản
4.12.0 giữ nguyên những phần đó và bổ sung bốn việc.

Bộ kiểm thử: **474 bài, xanh trên cả 4 múi giờ.** Mỗi thay đổi dưới đây đều đã
kiểm bằng cách hoàn tác mã nguồn và xác nhận bài thử báo đỏ.

### Nhanh hơn 4,2–4,7 lần ở mọi cỡ kho

Đo có mốc đối chiếu (trung vị 7 lượt, bỏ lượt khởi động), trên chính bản của
tác giả và bản này:

| Thao tác | Kho | Bản tác giả | Bản này | Nhanh gấp |
|---|---|---|---|---|
| Gõ một phím vào ô tìm | 3.000 | 322 ms | **77 ms** | 4,2× |
| Đổi bộ lọc điểm | 3.000 | 85 ms | **19 ms** | 4,5× |
| Gõ một phím vào ô tìm | 20.000 | 2.374 ms | **506 ms** | 4,7× |
| Đổi bộ lọc điểm | 20.000 | 649 ms | **137 ms** | 4,7× |

Nút thắt **không** nằm ở chỗ ai cũng đoán. Tách từng phần trên kho 20.000 gói:
lọc theo chữ chỉ tốn **1 ms**, chọn qua chỉ mục **0–2 ms**, chấm cổng lọc
186 ms — còn **phép sắp xếp tốn 2.198 ms**.

Nguyên nhân: `compareTenders` gọi `decisionRank`, mà hàm này gọi `statusOf` và
`daysToClose` — cả hai phân tích chuỗi ngày. Sắp n phần tử cần ~n·log₂n phép so
sánh, mỗi phép chạy chúng hai lần: ~570.000 lần phân tích ngày cho **một** lần
sắp, và nó chạy lại mỗi lần gõ phím.

Sửa: tính khoá sắp xếp một lần cho mỗi dòng rồi so sánh trên số đã tính. Kèm
theo, chuỗi tìm kiếm đã chuẩn hoá được nhớ lại trên bản ghi bằng thuộc tính
**không liệt kê được** — nên nó vô hình với `JSON.stringify`, với bản sao lưu,
với tệp Excel và với mốc phiên bản kết quả.

`tests/toc-do-sap-xep.test.js` khoá lại điều quan trọng nhất: **thứ tự phải
trùng khớp hoàn toàn** thứ tự cũ, trên cả 4 kiểu sắp. Tối ưu kiểu này chỉ đúng
khi mọi khoá chỉ phụ thuộc vào chính dòng đó; sai một chỗ là thứ tự đổi âm thầm.

### Kết quả tra cứu nay LẶP LẠI ĐƯỢC

Hai gói bằng điểm, bằng hạng, bằng giá thì trước đây đứng theo thứ tự chúng
tình cờ nằm trong kho — hai lần tra cùng tiêu chí có thể cho hai bảng khác thứ
tự. In ra hai lần, so hai tờ, thấy lệch, và không có cách nào biết bên nào
đúng. Nay chốt hoà bằng khoá gói, thứ tự cố định.

### Bảng Excel: kẻ ô, đậm, nghiêng, màu theo kết luận

`lib/xlsx.js` trước đây khai `<borders count="1">` với một khung **rỗng**,
không có font nghiêng, không có màu nền. Nay:

- **Kẻ khung từng ô** bằng nét xám nhạt — bảng 24 cột không kẻ thì in ra không
  dò được hàng. Ô thiếu giá vẫn có khung và vẫn **trống**, không thành "0 đ".
- **Màu nền mang đúng ba kết luận** của cổng lọc: xanh nhạt *Khớp*, vàng nhạt
  *Chưa đủ dữ liệu*, đỏ nhạt *Ngoài tiêu chí*. Không có kết luận thì chỉ kẻ dải
  chẵn/lẻ — tô màu khi không có căn cứ là nói một kết luận không tồn tại.
- **Đậm** tên gói, giá gói, cột đối chiếu; **nghiêng xám** lý do đối chiếu.
- **Dải đầu bảng** hai dòng gộp ô: tên báo cáo, phạm vi lọc, mạch đối soát
  e-GP, thời điểm xuất. Người nhận file không ngồi cạnh người xuất file.

Quan trọng hơn cách hiển thị: **bảng kiểu nay sinh ra bằng mã từ một danh sách
duy nhất**. Trước đây chỉ số kiểu và các `<xf>` được gõ tay ở hai chỗ cách nhau
150 dòng; lệch một ô là cả bảng sai kiểu — tiền thành ngày, chữ thành phần trăm
— mà tệp vẫn mở được nên không ai thấy ngay.

### Bộ icon: một dáng duy nhất ở mọi cỡ

Bộ cũ là **ba cái dấu khác nhau**: 16/32px vòng tròn + dấu tích; 48px thêm vạch
ngắm và khung tài liệu chen chúc; 128px một cảnh radar khác hẳn. Người dùng
nhận ra phần mềm bằng cái dấu trên thanh công cụ.

`tools/make-icons.mjs` sinh cả bộ từ một nguồn, giản lược dần mà **không đổi
dáng**: vòng radar + dấu tích giữ nguyên ở mọi cỡ; vạch ngắm thêm từ 48px; khung
tài liệu, vòng ngoài và chấm quét chỉ ở 128px. Nét khai riêng theo từng cỡ, vì ở
16px một nét 4/128 chỉ còn nửa điểm ảnh và biến thành vệt xám.

### Sửa lỗi

- **`Failed to fetch` hiện thẳng ra màn hình.** Chụp màn hình bản 4.11.0 thì
  dưới ô *Xã / Phường* hiện đúng hai chữ đó: tiếng Anh, không nói cái gì hỏng,
  không nói phải làm sao. Tệ hơn: ô chọn xã im lặng ngừng hoạt động, nên người
  dùng vẫn bấm tìm và vẫn nhận kết quả — chỉ là kết quả **không hề lọc theo
  xã**, mà trông vẫn bình thường. Nay mỗi câu lỗi nói đủ ba điều: hỏng ở đâu,
  tiêu chí xã đang **chưa được áp dụng**, và phải làm gì tiếp.
- **Mã loại gói không tồn tại bị hiểu là "không lọc gì".** Một mã gõ sai
  (`TV_DESING`), một bộ săn lưu từ bản cũ, hay một hằng số đổi tên đều rơi về
  chuỗi rỗng, và người dùng thấy bộ lọc đang bật mà nhận về toàn bộ gói thầu.
  Nay `isUnknownCategory()` phân biệt "không chọn" với "mã không hiểu".
- **Màn hình kế hoạch không được truyền danh mục địa bàn**, nên mọi tiêu chí xã
  đều rơi vào "Chưa đủ dữ liệu" — bộ lọc xã ở đó chưa bao giờ dùng được.
- **Gói con của kế hoạch mượn được tên xã của kế hoạch mẹ.** `wards` bị bỏ sót
  trong danh sách xoá khi gói con đã khai địa bàn riêng.
- **Câu "chính xác tuyệt đối" quay lại `winners.js`.** Xem mục 4.11.0 của nhánh
  về lý do đây là chuyện có hại thật, không phải chuyện câu chữ.
- **Giá lẻ và giá chẵn khác độ đậm** trong cùng một cột Excel.
- **Phiên bản ghim cứng `'4.11.0'`** làm mặc định trong `lib/live-canary.js`.
  Bằng chứng canary chỉ có nghĩa khi gắn đúng phiên bản đã chạy nó; một số ghim
  cứng sẽ lặng lẽ cũ đi sau mỗi lần nâng bản.

### Khớp xã: nhận lại chứng cứ bằng chữ, nhưng có điều kiện

Bản 4.11.0 bỏ hẳn chuỗi địa điểm, chỉ tính mã. Đúng về nguyên tắc, nhưng rất
nhiều hồ sơ e-GP ghi địa bàn bằng chữ mà không kèm mã — chọn xã xong là gần như
toàn bộ rơi vào "Chưa đủ dữ liệu", và bộ lọc xã hoá ra vô dụng.

Nay chứng cứ chữ được nhận lại, với điều kiện chặt: chuỗi phải nêu tên xã, **và**
hồ sơ phải có thêm chứng cứ tỉnh thuộc phạm vi đã chọn — mã tỉnh (chắc chắn) hoặc
tên tỉnh trong chuỗi. Nêu mỗi tên xã trần thì không đủ, vì "Đức Trọng" có ở nhiều
tỉnh. Kết luận này mang lý do riêng `ward-text` để phân biệt với `ward-code`.

Chữ chỉ đủ để **công nhận**, không đủ để **loại bỏ**: chuỗi nêu một xã khác
trong cùng tỉnh vẫn là "Chưa đủ dữ liệu", vì địa chỉ chủ đầu tư không phải địa
điểm thi công.

### Phép thử của nhánh phải cập nhật theo

21 bài đỏ khi hợp nhất. Không bài nào là lỗi sản phẩm — tác giả đã đổi hợp đồng
theo hướng chặt hơn, và bài thử đang khoá hành vi cũ:

- **Tên gói không còn quyết định lĩnh vực gói thầu.** Chỉ trường e-GP khai mới
  tính; viết tắt trong tên (TVGS, TVTK) vẫn phân nhánh tư vấn nhưng không tự
  nâng một gói chưa khai lên thành "Tư vấn". Đã kiểm: gói đó **không biến mất**,
  nó vào nhóm "Chưa đủ dữ liệu".
- **Xã nhận dạng bằng CẶP (mã xã, mã tỉnh cha)**, không phải mã trần.
- **`host_permissions` thu hẹp**: bỏ `http://localhost:1234/*`, chuyển sang
  `nativeMessaging`. Bài thử ghim cứng danh sách cũ nay đổi thành "không được
  **nới rộng**" — ghim cứng thì một lần thu hẹp hợp lệ cũng báo đỏ, và người sửa
  sẽ quen tay cập nhật fixture cho xong, để lần nới rộng thật sau đó lọt luôn.
- Bài kiểm Excel ghim `s="2"` đổi thành đọc ngược `styles.xml` và kiểm **ý
  nghĩa** kiểu ô.

## [4.11.0] — 2026-09-14

Nhận bản **4.10.1** của tác giả làm nền, rồi làm tiếp nhóm **B1 — Chính xác hơn nữa**.

Bộ kiểm thử: **453 bài, xanh trên cả 4 múi giờ** (UTC, Asia/Ho_Chi_Minh,
America/New_York, Pacific/Auckland). Mỗi mục dưới đây đều đã được kiểm bằng cách
hoàn tác mã nguồn và xác nhận bài thử báo đỏ — một bài thử chưa từng đỏ thì chưa
chứng minh được điều gì.

### Khớp xã theo MÃ, không chỉ theo chữ *(B1.3)*

`lib/area-match.js` thêm lớp đối chiếu theo `parentCode`. Trước đây tiêu chí
"Đức Trọng" khớp bằng cụm chữ, nên một xã trùng tên ở tỉnh khác cũng lọt vào —
và người dùng không có cách nào biết. Nay:

1. Hai bên đều có mã → kết luận dứt khoát theo mã.
2. Chỉ một bên có mã → đối chiếu tên, có giới hạn theo mã tỉnh.
3. Không đủ căn cứ → **`Chưa đủ dữ liệu`**, giữ lại cho người dùng tự xét, chứ
   không âm thầm vứt đi.

`tests/ward-code.test.js` — 14 bài. Hoàn tác về khớp chữ làm đỏ 2 bài.

### Canary sống — đối chứng với e-GP thật *(B1.1)*

Toàn bộ 453 bài hiện chạy trên dữ liệu tự dựng. Chúng chứng minh phần mềm không
tự hỏng, và **chỉ vậy**. Chúng không biết e-GP vừa đổi tên một trường hay vừa bỏ
một mã tỉnh — đúng những thứ làm phần mềm trả kết quả thiếu mà vẫn xanh hết.

`lib/canary-live.js` lấp chỗ đó, canh ba thứ: **trường biến mất**, **mã biến
mất**, và **mã địa bàn trôi** (Lâm Đồng phải giữ cả `68` lẫn `703` — mất `703`
là bỏ sót lặng lẽ toàn bộ hồ sơ trước 1/7/2025).

Node không có token của trang e-GP nên không gọi được endpoint tìm kiếm. Vì vậy
chia đôi: chạy thật trong tiện ích (**Chẩn đoán → "Chạy canary sống"**, sau 22h),
ghi ra `canary-result.json`; `npm test` đọc tệp đó và **chặn bản dựng** nếu đỏ
hoặc quá 10 ngày. Chưa chạy lần nào thì chỉ cảnh báo to — chặn ở đó thì không ai
cài được lần đầu và người ta sẽ học cách bỏ qua bài thử.

`tests/canary-live.test.js` (17 bài) + `tests/canary-gate.test.js` (2 bài).

**Còn dở, nói rõ:** danh sách mới có 9 mã, trong đó 4 mã đã đọc được trên e-GP
thật (`source:'observed'`), 5 mã mới lấy từ kết quả tìm kiếm chưa mở chi tiết
(`source:'candidate'`). Yêu cầu là 20–30 mã. Phần tra từng mã **chưa tự động**;
màn hình Chẩn đoán ghi thẳng `0/9 — chưa tự động` chứ không báo đạt.

### Một cửa duy nhất cho lọc, thống kê và xuất *(B1.4)*

Bản 4.10.1 đã gom về một cửa: `passesHardFilter()` chấm từng bản ghi trước khi
lưu. `tests/mot-cua-duy-nhat.test.js` (11 bài) khoá lại điều đó, và bài quan
trọng nhất **cắt đúng hàm `exportCsv` trong `background.js` ra chạy thật** với
danh sách khoá y hệt cái màn hình gửi sang, trên 7 tổ hợp bộ lọc. Chèn thử một
bộ lọc điểm riêng vào đường xuất → bài này đỏ ngay.

Kèm theo: mọi lý do loại trừ phát ra đều phải có nhãn tiếng Việt; cổng phải
thuần (đảo thứ tự chấm vẫn ra cùng kết quả, không sửa dữ liệu gốc); gói thiếu
giá vẫn phải có trong tệp với ô giá **trống**, không phải "0 đ".

### Bỏ chữ "tuyệt đối" khỏi giao diện *(B1.5)*

Dữ liệu nằm ở một hệ thống bên ngoài mà phần mềm này không kiểm soát. Hứa "chính
xác tuyệt đối" với người đi đấu thầu là có hại thật: họ sẽ thôi đối chiếu lại
với e-GP, và một lần bỏ sót sẽ không ai phát hiện. Đã bỏ lời hứa còn sót trong
`winners.js`. `tests/khong-hua-tuyet-doi.test.js` quét chuỗi người-dùng-đọc và
chặn 5 mẫu hứa hẹn, kèm phép tự kiểm để bộ mẫu không xanh một cách vô nghĩa.

### Loại gói theo `investField` *(B1.2)* — đã đúng sẵn

Kiểm lại `matchesTenderCategory`: nó đã đọc `tenderFieldOf(record)` trước, tên
gói chỉ dùng phụ để phân nhánh tư vấn. Không sửa gì.

## [4.10.1] — 2026-09-14 · của tác giả

Hợp nhất nguyên trạng. Những thay đổi đáng kể nhất, đã kiểm chứng lại:

- **Cổng ba trạng thái** `Khớp / Chưa đủ dữ liệu / Ngoài tiêu chí` cùng 26 lý do
  loại trừ đặt tên rõ ràng (`lib/hard-filter.js`, `lib/match-gate.js`).
- **Đối soát số lượng trên thông báo kết thúc**: *"e-GP báo 137 · đã tải 137 ·
  khớp 123 · ngoài tiêu chí 14 · trang 3/3"*.
- **Bỏ hẳn bộ lọc ngày gửi lên máy chủ ở màn hình kế hoạch.** Máy chủ chỉ lọc
  được ngày ĐĂNG TẢI còn người dùng chọn ngày PHÊ DUYỆT; nới biên 30 ngày chỉ
  che được phần lớn độ lệch, kế hoạch phê duyệt tháng 6 mà tháng 8 mới đăng vẫn
  bị mất. Bỏ hẳn thì chậm hơn, đổi lại không bỏ sót.
- **Thiếu ngày phê duyệt thì GIỮ LẠI**, không lấy ngày đăng tải thay thế — lấy
  mốc khác thay vào là trả lời một câu hỏi khác rồi dán nhãn câu hỏi đã hỏi.
- **Từ chối chạy khi chưa tra được danh mục địa bàn**, thay vì âm thầm bỏ tiêu
  chí tỉnh rồi tìm toàn quốc.
- Bộ kiểm thử `node:vm` nạp thẳng `background.js` với `chrome` API giả lập.

### Phép thử của nhánh này phải cập nhật theo

Bốn bài về bộ lọc ngày KHLCNT đang khoá lại hành vi CŨ (nới biên máy chủ, lùi về
ngày đăng tải). Hành vi mới đúng hơn, nên sửa bài chứ không sửa mã.

Hai bài an toàn neo vào chuỗi mã nguồn cũng vỡ, **không phải vì mất điều kiện an
toàn nào** mà vì mốc cắt đoạn và danh sách khoá đã đổi hợp lệ. Đã viết lại theo
hướng kiểm *tính chất*: `PLAN_KEYS` nay được kiểm là danh sách trắng đóng không
chứa `url`/`method`/`headers`/`token`, thay cho việc ghim cứng đúng ba phần tử —
cách cũ khiến một bổ sung hợp lệ cũng báo đỏ, và người sửa sẽ học cách nới nó ra
cho xong, mất luôn tác dụng bảo vệ.

## [4.9.2] — 2026-09-11

Sửa cửa sổ popup bị bóp hẹp và nội dung nhảy loạn.

### Sửa lỗi

- **Bấm vào biểu tượng tiện ích thì popup hiện ra hẹp như sợi chỉ**, chữ vỡ
  dòng từng từ, nội dung nhảy loạn *"như tự động chạy"*.

  Thủ phạm là một khai báo CSS duy nhất: `body{max-width:100vw}`.

  Cửa sổ popup của Chrome **tự co theo nội dung**, nên `100vw` tạo ra một vòng
  lặp tự bóp:

  > thân co lại → cửa sổ co theo → `100vw` nhỏ đi → thân co tiếp

  Đo được trước khi sửa: cửa sổ 320px → thân 320px; 240px → 240px; 200px →
  200px. Sau khi sửa, thân giữ nguyên **420px** ở mọi bề rộng cửa sổ.

  Thêm một cái bẫy nữa của `100vw`: nó **tính cả thanh cuộn dọc**. Ở cửa sổ
  420px, thân là 420px trong khi vùng nhìn thấy chỉ 405px — dư đúng 15px, đủ
  để đẻ ra một thanh cuộn **ngang** mà không ai cần. Đúng thanh cuộn thấy trong
  ảnh người dùng gửi.

  Popup của Chrome cho phép tới 800px nên 420px luôn vừa; nay chốt cứng bằng số
  và chặn tràn ngang, không dùng đơn vị nào phụ thuộc khung nhìn.

- **"Nhảy loạn như tự động chạy" không phải lỗi riêng.** Đã đo: nạp sẵn 3000
  gói — đúng lượng dữ liệu trên máy người dùng — rồi theo dõi kích thước mỗi
  180ms trong 2,5 giây. Kết quả `420x821`, **không đổi lần nào**. Cảm giác
  "đang tự chạy" chính là trình duyệt đo đi đo lại trong lúc vòng lặp co bóp
  chạy; hết vòng lặp thì hết nhảy.

### Kiểm thử

- `tools/test/popup-size.mjs` — khoá hai mặt: thân **không được co** theo cửa
  sổ dù hẹp đến đâu, và ở bề rộng Chrome thật sự cấp cho popup thì **không
  sinh thanh cuộn ngang**. Đã thử khôi phục `max-width:100vw`: ba dòng đầu báo
  `✗ BỊ BÓP` ngay.
- `tools/test/popup-jump.mjs` — nạp 3000 gói rồi đo kích thước liên tục.

### Ghi chú

Các chỗ `calc(100vw - N)` còn lại trong `workspace.css` nằm trên hộp thoại và
khay nổi của **trang lớn**, không phải trên `body` của một cửa sổ tự co, nên
không dính vòng lặp này. Đã rà và giữ nguyên.

## [4.9.1] — 2026-09-11

Sửa lỗi gói **chỉ định thầu** bấm vào ra trang trắng, và mở đường về kế hoạch.

### Sửa lỗi

- **Mã gói hiển thị sai: `IB2600501375-null` thay vì `IB2600501375-00`.**

  e-GP trả về nguyên văn **chuỗi ký tự `'null'`** cho `notifyVersion` của gói
  chỉ định thầu — loại không đi qua bước mở thầu nên thiếu hẳn nhiều trường.
  `cleanText('null')` trả lại `'null'`, một chuỗi *có nội dung*, nên phép chống
  đỡ `|| '00'` không bao giờ chạy.

  Từ một chỗ nhận nhầm "không có dữ liệu" thành "dữ liệu", hỏng theo dây chuyền:
  mã hiển thị sai → khoá chống trùng sai → **tham số link tra cứu mang chữ
  `null`** → bấm vào thì e-GP mở ra trang trắng trơn, mọi ô đều rỗng.

  Nay `cleanText()` coi `'null'` / `'undefined'` / `'NaN'` là **rỗng**. Không
  trường nào của e-GP có giá trị thật đúng bằng mấy chữ đó.

- **Nút "Tải hồ sơ" cũng hỏng theo, cùng một gốc.** Nó mở chính link đó rồi chờ
  trang tự gọi endpoint tệp đính kèm; trang trắng thì không có gì để chờ.

- **Tham số thiếu trong link để rỗng thay vì ghi `undefined`.** Link do chính
  e-GP sinh ra ghi `bidOpenId=undefined`, không phải `bidOpenId=`. Gói chỉ định
  thầu thiếu cả loạt trường như vậy, nên đây đúng là ca hay gặp. Đã thống nhất
  theo quy ước của e-GP.

- **Một bản ghi mang hai giá trị phiên bản khác nhau** — trường `version` ghi
  `'1'` trong khi mã đầy đủ ghi `-01`, nên khoá chống trùng có thể lệch giữa
  hai lần đọc cùng một gói. Ba màn hình nay dùng chung `normalizeVersion()`.

### Tính năng mới

- **Nút "📋 Xem KHLCNT" trên mỗi gói đã trúng thầu.** Mở thẳng Kế hoạch lựa
  chọn nhà thầu sinh ra gói đó, điền sẵn mã kế hoạch và **bỏ giới hạn thời
  gian** (kế hoạch có thể duyệt từ lâu, mốc mặc định 3 tháng sẽ cắt mất).

  Đây là đường vòng **có chủ ý**. Bản ghi KQLCNT chỉ có `planNo`, không có id
  nội bộ của kế hoạch, mà thiếu id thì trang chi tiết e-GP lại trắng — đúng thứ
  đang phải chữa. Nên đi qua luồng tìm kiếm KHLCNT đã chạy được, chắc ăn hơn.

- **Báo lỗi tải hồ sơ nói rõ ba khả năng** thay vì một câu chung chung, và với
  gói không qua mạng thì chỉ thẳng sang nút "Xem KHLCNT".

### Kiểm thử

- `tests/chi-dinh-thau.test.js` — 7 bài dựng lại đúng bản ghi trong ảnh người
  dùng gửi (`IB2600501375`, `notifyVersion: 'null'`), chốt rằng mã ra đúng
  `IB2600501375-00`, link không còn chữ `null`, và **gói qua mạng bình thường
  không bị đụng tới**. Đã thử khôi phục `cleanText` cũ: 5/7 bài báo đỏ.
- `tools/test/plan-link.mjs` — chạy toàn trình trong Chromium: từ thẻ gói trúng
  thầu bấm "Xem KHLCNT" → mở đúng `plans.html?planNo=…`, ô từ khoá điền sẵn mã
  kế hoạch, mốc thời gian về "không giới hạn". `LỖI (0)`.
- Tổng: **144 → 151 bài**, đạt hết ở bốn múi giờ.

### Còn chưa xác nhận được

- Đã sửa **nguyên nhân làm hỏng link** (kiểm chứng được: mã khớp đúng e-GP,
  link sạch chữ `null`). Nhưng **chưa xác nhận được** trang chi tiết KQLCNT của
  e-GP có dựng ra nội dung cho gói chỉ định thầu hay không — việc đó cần máy
  chủ thật. Nếu e-GP vẫn trả trang trắng thì đó là phía e-GP, và nút
  "Xem KHLCNT" là đường đi vòng đã chuẩn bị sẵn cho tình huống đó.

## [4.9.0] — 2026-09-11

Hợp nhất bản 4.8.0 của tác giả vào nhánh này, và sửa hai lỗi lọc ngày mà bản
4.8.0 mang theo — cả hai đều **vô hình trên máy đặt giờ Việt Nam**.

### Nhận từ 4.8.0

Bản 4.8.0 được xây trên chính mã 4.2.0 của nhánh này và là một bản mở rộng
thật, không phải nhánh song song. Đã chạy lại toàn bộ kịch bản hồi quy của
nhánh này trên nó: **đạt hết**. Những chỗ 4.8.0 làm tốt hơn, giữ nguyên:

- **Đọc biên bản mở thầu** viết lại tốt hơn bản 4.2.0 ở bốn điểm:
  ba đồng hồ độc lập (tải trang 45 giây / chờ dữ liệu 25 giây, tự gia hạn mỗi
  lần e-GP trả lời / trần tuyệt đối 90 giây không gia hạn được); đọc hai gói
  song song thay vì tuần tự; **chứng thực bảng trước khi nhận** — phải biết
  loại biên bản, đã xác minh mốc giá, và số nhà thầu đọc được khớp số e-GP công
  bố, nếu không thì ghi rõ là chưa đủ; và quan trọng nhất, dùng `chrome.alarms`
  làm chốt canh. Bản 4.2.0 chỉ dùng `setTimeout`, thứ **chết theo service
  worker** khi Chrome cho worker ngủ — một lỗi MV3 thật của bản 4.2.0.
- **Bỏ bộ lọc ngày gửi lên máy chủ ở màn hình mở thầu.** Bản 4.2.0 gửi range
  trên `publicDateKqmt`. Nhưng đó là ngày ĐĂNG biên bản: gói IB2600486024 đăng
  26/8/2026 mà mở thật 5/9/2026. Lọc máy chủ bằng ngày đăng là cắt mất gói vừa
  mở — bỏ sót, thứ tệ nhất. 4.8.0 bỏ hẳn lớp đó và đối chiếu
  `bidRealityOpenDate` tại chỗ. Một lớp đúng hơn hai lớp có một lớp nói sai.
- **`statusOf()` tính lại vòng đời mỗi lần đọc** thay vì tin trường `status` đã
  lưu. Trường đó không bao giờ là tín hiệu riêng từ e-GP — chính phần mềm gán
  nó lúc quét — nên "ưu tiên giá trị đã lưu" chỉ có tác dụng đóng băng một kết
  quả cũ: gói quét tuần trước vẫn hiện ĐANG MỞ dù đã hết hạn từ lâu.
- **Nhãn độ đầy đủ dữ liệu nói đúng việc hơn**: "Đủ trường chính" thay cho "Dữ
  liệu tốt". Phần mềm đếm được trường nào có nguồn, nó không phán xét được dữ
  liệu tốt hay xấu.
- Mười vòng tính năng 4.3–4.8: chọn loại gói thầu, bộ săn tự động theo giờ,
  theo dõi chủ đầu tư, năng lực công ty, checklist HSDT, hợp đồng tương tự,
  ma trận HĐ×HSMT, đối thủ địa bàn, bản đồ Leaflet, nhật ký điều chỉnh, duyệt
  Go nhiều bước, đồng bộ JSON qua USB có HMAC, và chế độ chỉ xem.

### Sửa lỗi

- **Bộ lọc ngày loại oan bản ghi, không báo gì.** `parseDate()` neo mốc e-GP
  vào giờ Việt Nam (đúng), nhưng `parseDayMs()` lại dựng biên khoảng bằng **giờ
  máy**. Hai cách neo khác nhau cho cùng khái niệm "ngày", lệch nhau đúng 7
  tiếng:

  > Kế hoạch phê duyệt 01/06/2026 lúc 05:00 giờ Việt Nam → `2026-05-31T22:00Z`.
  > Biên dưới của "từ ngày 01/06" trên máy UTC → `2026-06-01T00:00Z`.
  > 22:00 ngày 31/05 < 00:00 ngày 01/06 → **kế hoạch biến mất khỏi kết quả.**

- **`firstStampMs()` ném đi toàn bộ việc neo giờ** — nó dùng thẳng
  `new Date(raw)` thay vì `parseDate()`, đúng tại chỗ mọi bộ lọc khoảng ngày so
  sánh. e-GP thường trả chuỗi không kèm múi giờ (`'2026-03-31T23:59:00'`), mà
  `new Date()` hiểu chuỗi đó theo giờ máy. Gói mở thầu tối muộn ngày cuối khoảng
  rơi ra ngoài.

  Cả hai nay dùng chung hằng số `VN_UTC_OFFSET_HOURS` khai báo một chỗ duy nhất.

- **Cảnh báo "Đã quá hạn" không đời nào chạy được.** Điều kiện sinh ra nó đòi
  gói đang MỞ và số ngày còn lại < 0 — nhưng ngày còn lại < 0 thì vòng đời đã
  là ĐÃ ĐÓNG. Bỏ hẳn nhánh chết thay vì để đó.
- **Bản ghi rỗng được cộng 16 điểm tin cậy.** `bidStatus()` trả `PLAN` cho mọi
  bản ghi thiếu mã TBMT, kể cả bản ghi trống trơn, rồi `dataConfidence()` miễn
  cho "kế hoạch" khoản thiếu hạn nộp. Nay phải **có mã kế hoạch** mới được miễn.
- Bỏ ba tham chiếu ảnh trong `vendor/leaflet.css` trỏ tới tệp không có trong
  gói. Bản đồ chỉ dùng `circleMarker`, không dùng `L.marker` hay
  `control.layers`, nên ba ảnh đó vĩnh viễn không hiển thị — giữ lại chỉ là
  ship sẵn ba yêu cầu tải hỏng.

### Kiểm thử

Bản 4.8.0 gửi kèm 3 tệp kiểm thử và **không có** bộ chạy trong trình duyệt.
Nhánh này khôi phục lại toàn bộ: **144 bài**, gồm cả 21 bài của 4.8.0 và bộ
kịch bản Chromium + máy chủ e-GP giả lập ở `tools/`.

- `tests/timezone.test.js` — chạy lại đúng kịch bản đã làm lộ hai lỗi trên.
- `npm run test:tz` chạy toàn bộ ở **bốn múi giờ**. Đây không phải cẩn thận
  thừa: bản lỗi **đạt hết 5/5** khi chạy ở giờ Việt Nam. Chạy một múi giờ là tự
  bịt mắt trước cả một lớp lỗi im lặng.
- Bài kiểm thử múi giờ đầu tiên tôi viết **cũng bỏ sót** lỗi `firstStampMs`, vì
  nó dựng dữ liệu mẫu bằng `parseDate()` nên chuỗi nào cũng có hậu tố `Z` — mà
  `Z` thì `new Date()` cũng hiểu đúng. Đã viết lại bằng nguyên dạng chuỗi e-GP
  trả về.
- Mọi bài sửa đều đã thử phá lại mã nguồn để chắc chắn nó báo đỏ thật.

### Còn chưa xác nhận được

- Mọi phép đo vẫn trên **e-GP giả lập**. Chưa có lượt canary trên máy chủ thật.
- Không kiểm chứng được con số "161/161 đạt" trong báo cáo 4.8.0: gói không kèm
  bộ kiểm thử tương ứng.
- `market.html` tải ảnh bản đồ từ `tile.openstreetmap.org`. Mỗi lần mở **Soi
  địa bàn**, trình duyệt để lộ cho bên thứ ba biết đang xem vùng bản đồ nào.
  Không nghiêm trọng, nhưng ngược với tinh thần "dữ liệu nằm tại máy" của phần
  còn lại, và người dùng nên biết.

## [4.2.0] — 2026-09-03

Lọc theo ngày cho màn hình **Kế hoạch lựa chọn nhà thầu**.

### Tính năng mới

- **Chọn khoảng thời gian khi tra KHLCNT.** Trước đây màn hình này tra không
  giới hạn thời gian, nên kế hoạch phê duyệt từ **2025** nằm lẫn với kế hoạch
  2026 — người dùng phải tự nhặt bằng mắt. Nay có ô *"Kế hoạch phê duyệt
  trong"*: 30 ngày / **3 tháng (mặc định)** / 6 tháng / 12 tháng / không giới
  hạn / **tự chọn Từ ngày – Đến ngày**.

  Mốc đối chiếu là **ngày phê duyệt** (`decisionDate`), đúng ngày in trên mỗi
  thẻ kết quả, chứ không phải ngày đăng tải. Kế hoạch không có ngày phê duyệt
  thì lùi về ngày đăng tải; kế hoạch **không có mốc nào thì được giữ lại** —
  loại bỏ là bịa ra kết luận từ chỗ không có dữ liệu.

  Lọc theo ngày còn thu hẹp phạm vi rất nhiều: cùng một lần tra Lâm Đồng, mốc
  3 tháng cắt bớt một nửa số kế hoạch phải xét, nên ít chạm trần 40 trang hơn.

### Chi tiết kỹ thuật

- Lọc **hai lớp**, đúng cách đã dùng ở màn hình mở thầu:
  1. **Máy chủ** — filter `range` trên `publicDate`, **đã nới biên 30 ngày**.
     Nới biên là bắt buộc: máy chủ soi ngày *đăng tải*, lớp tại chỗ soi ngày
     *phê duyệt*, hai mốc lệch nhau vài ngày. Không nới thì máy chủ cắt mất
     kế hoạch mà lớp tại chỗ lẽ ra giữ — tức là **bỏ sót**.
  2. **Tại chỗ** — `khlcntInDateRange()`. Đây mới là thứ quyết định. Chưa có
     phép đo nào chứng minh e-GP lọc được `range` trên bản ghi
     `es-plan-project-p`; nếu nó bỏ qua lặng lẽ như vẫn thường thế, kết quả
     vẫn đúng.
- Gom `parseDayMs` / `dateRangeFrom` / `firstStampMs` / `padRange` về
  `lib/core.js` để hai màn hình dùng chung một chỗ, không lệch nhau được nữa.

### Sửa lỗi

- **`fromDate is not defined` — bộ lọc ngày làm chết cả lượt tra.**
  `startPlanLookup()` đọc `fromDate`/`toDate` mà quên khai báo. Bắt được nhờ
  chạy thật trên Chromium; phép thử đơn vị không đụng tới `background.js` nên
  không thấy.
- **Mốc sẵn (30/90/180/365 ngày) không lọc gì cả.** Giao diện gửi `days` lên
  nhưng tầng nền không nhận, không một lời báo lỗi — chọn "3 tháng gần đây"
  mà vẫn ra kế hoạch 2025.

### Kiểm thử

- `tests/khlcnt-date-range.test.js` — 15 bài, dùng đúng hai kế hoạch trong ảnh
  người dùng gửi (`PL2500319720` phải bị loại, `PL2600286616` phải được giữ),
  cùng các bài cho nới biên máy chủ và cho `parseDayMs` từ chối ngày không tồn
  tại thay vì để JavaScript cuộn sang ngày khác.
- `tests/ui-payload-contract.test.js` — 5 bài đối chiếu **trang giao diện gửi
  gì** với **tầng nền đọc gì**. Chặn đúng hai lỗi ở trên mà không cần Chromium.
  Đã thử bỏ `days` đi để chắc chắn phép thử báo đỏ thật.
- `tools/test/plans-e2e.mjs` — chạy toàn trình trên e-GP giả lập. Máy chủ giả
  lập **cố tình bỏ qua** bộ lọc thời gian, đúng như e-GP thật bỏ qua lặng lẽ
  filter nó không hiểu; nhờ vậy phép thử chứng minh được công đầu thuộc về lớp
  lọc tại chỗ. Kết quả: không lọc → 5 kế hoạch 2025 lẫn vào; lọc → **0**.
- `tools/test/plans-ui.mjs` — kiểm khối ngày trên `plans.html` bằng Chromium.
- Tổng: **93 → 113 bài, đạt hết**.

### Còn chưa làm được

- Chưa xác nhận được trên e-GP **thật** rằng máy chủ có lọc `range` trên
  `es-plan-project-p` hay không. Chỉ ảnh hưởng tốc độ, không ảnh hưởng kết quả.

## [4.1.1] — 2026-09-02

Tăng tốc đọc biên bản mở thầu và sửa nhãn trạng thái nói sai.

### Sửa lỗi

- **Đọc biên bản rất chậm.** Vòng lặp chờ MỘT hạn duy nhất 20 giây cho mỗi gói.
  Gói có dữ liệu trả lời sau 2–3 giây nên không sao; nhưng gói mà e-GP **không
  phát request nhà thầu** thì vòng lặp nằm chết đủ 20 giây rồi mới sang gói kế.
  Với 150 gói mà 30 gói không có dữ liệu, riêng phần nằm chờ vô ích đã là 10 phút.

  Nay tách làm hai mốc: `BBMT_SETTLE_MS` bắt đầu đếm **sau khi trang đã tải
  xong** (request nhà thầu luôn phát trong hoặc ngay sau lúc tải), còn hạn 20
  giây chỉ còn là trần tuyệt đối phòng trang không bao giờ tải xong. Nghỉ giữa
  hai gói giảm 700 → 450 ms.

  Đo trên e-GP giả lập, 8 gói với 4 gói không trả dữ liệu:

  | | Trước | Sau |
  |---|---|---|
  | Tổng thời gian | 86,1 giây | **19,7 giây** |
  | Trung bình | 10,8 giây/gói | **2,5 giây/gói** |

  Nhanh gấp **4,4 lần**. Ước tính 150 gói: khoảng 27 phút → khoảng 6 phút.

- **Gói đã đọc xong vẫn hiện "Chưa đọc".** Một lần đọc có **ba** kết cục nhưng
  giao diện chỉ có hai nhãn, và cả hai đều nói sai:
  - e-GP trả bảng **rỗng** → hiện *"Chưa đọc biên bản gói này"*, y hệt gói còn
    chưa tới lượt. Đây là lý do người dùng thấy gói số 1 ghi "chưa đọc" trong
    khi gói số 3 đã có bảng, và tưởng phần mềm trả kết quả lộn xộn — thực ra
    thứ tự đọc vẫn đúng, chỉ là nhãn nói sai.
  - **hết hạn chờ** → hiện *"e-GP không trả dữ liệu"*, một kết luận về e-GP mà
    ta không có cơ sở đưa ra. Hết hạn chờ chỉ có nghĩa là chưa biết.

  Nay tách rõ bốn trạng thái `PENDING` / `OK` / `EMPTY` / `TIMEOUT`, mỗi trạng
  thái một câu nói đúng việc đã xảy ra. Thông báo kết thúc cũng đếm riêng gói
  chưa có nhà thầu dự và gói hết hạn chờ, kèm gợi ý quét lại.

### Kiểm thử

- Bổ sung 5 bài cho bốn trạng thái đọc, gồm bài chốt rằng **bảng rỗng không bao
  giờ bị coi là chưa đọc**, và bài đọc được dữ liệu lưu từ bản cũ chưa có
  `readState`.
- `tools/test/speed.mjs` đo thời gian đọc trên e-GP giả lập; máy chủ giả lập
  nay dựng cả trang chi tiết biên bản, trong đó **một phần gói cố tình không
  phát request nhà thầu** — đúng tình huống làm bản cũ nằm chết.

### Kết quả

`npm test`: 89/89 → **93/93 đạt**.

### Ghi chú

Không tăng tốc bằng cách mở nhiều tab song song. Toàn bộ thiết kế là chạy bằng
chính giao diện e-GP ở nhịp một người dùng bấm chuột; bắn song song đổi lấy vài
phút bằng rủi ro bị khoá truy cập, một cái giá không đáng.

### Hạn chế còn lại

- Lượt quét sau vẫn đọc lại các gói mà lần trước e-GP trả bảng rỗng. Kho quan
  sát chỉ ghi gói đọc được nhà thầu, nên chưa phân biệt được "đã hỏi rồi, không
  có ai dự" với "chưa hỏi". Sửa đúng cần thêm một khoá lưu trữ riêng.

## [4.1.0] — 2026-09-02

Sửa lỗi bộ lọc thời gian ở màn hình **Gói đang chờ kết quả**, và bổ sung chọn
khoảng ngày theo yêu cầu người dùng.

### Sửa lỗi

- **Bộ lọc thời gian không có tác dụng.** Người dùng chọn "Mở thầu trong vòng
  15 ngày" (tháng 9/2026) nhưng nhận về gói mở thầu tháng 4–5 năm **2023**.

  Nguyên nhân: truy vấn lọc bằng `searchType:'greater_equal'` với chuỗi ISO
  trong `fieldValues`. e-GP **không hiểu dạng này và bỏ qua lặng lẽ** — không
  báo lỗi, chỉ trả về mọi gói từ trước tới nay. Dạng đã được đo là chạy đúng
  (ghi trong `lib/kqlcnt.js`) là `searchType:'range'` với `from`/`to` là **số
  epoch mili-giây**.

  Ngoài ra `days` và `fromYear/toYear` cùng đẩy filter lên một trường, nên máy
  chủ nhận hai điều kiện chồng nhau.

  Sửa ở hai lớp, vì máy chủ nuốt lỗi thay vì báo nên lớp máy chủ không đủ tin:
  1. truy vấn gửi lên đúng định dạng, gộp về **một** filter `range`;
  2. dữ liệu tải về được **lọc lại tại chỗ** — đây mới là thứ bảo đảm kết quả
     nằm đúng khoảng, bất kể máy chủ làm gì. Cùng cách `lib/khlcnt.js` đã dùng
     cho xã/phường. Số gói bị loại được báo ngay trên thanh tiến trình.
- **Khoảng giá gói thầu cũng dính đúng lỗi đó** trên cùng màn hình: hai filter
  `greater_equal`/`less_equal` chồng lên `bidPrice`. Gộp về một filter `range`
  với `from`/`to` là số, đúng dạng bắt được từ request do chính e-GP dựng.
- **Ngày không tồn tại bị JavaScript cuộn sang ngày khác.** `2026-13-45` thành
  14/02/2027, `31/02` thành 03/03 — người dùng sẽ nhận kết quả của một khoảng
  họ không hề chọn. Nay đối chiếu lại cả ba thành phần sau khi dựng `Date`.

### Thêm mới

- Ô **Từ ngày / Đến ngày** ở màn hình Gói đang chờ kết quả. Chọn
  "Tự chọn khoảng ngày…" trong ô *Mở thầu trong khoảng* để hiện, và hai ô được
  gợi ý sẵn 30 ngày gần đây. Bỏ trống một đầu thì đầu đó không giới hạn; chọn
  ngược từ/đến thì tự hoán đổi.
- Thêm hai mốc nhanh **6 tháng** và **1 năm gần đây**.
- Thứ tự ưu tiên khi có nhiều cách chọn: khoảng ngày → khoảng năm → N ngày gần
  đây.

### Kiểm thử

- Thêm `tests/bbmt-date-range.test.js` (19 bài): định dạng filter gửi lên, quy
  đổi lựa chọn thành khoảng, biên của khoảng, ngày không hợp lệ, khoảng giá, và
  lớp lọc tại chỗ — trong đó có bài dùng **đúng bốn gói năm 2023 từ ảnh chụp
  màn hình người dùng gửi** làm dữ liệu kiểm tra.
- Gói thiếu mốc thời gian được **giữ lại** kèm ghi chú, không loại — loại bỏ sẽ
  là bịa ra kết luận từ chỗ không có dữ liệu.

### Kết quả

`npm test`: 70/70 → **89/89 đạt**. Khối chọn ngày đã chạy thử trong Chromium: 0 lỗi.

### Hạn chế còn lại

- Trường đã đo được là lọc `range` chắc chắn đúng là `publicDate`. Chưa có phép
  đo nào chứng minh `publicDateKqmt` cũng vậy. Vì thế lớp lọc tại chỗ là bắt
  buộc, không phải phòng xa. Cần canary trên e-GP thật để biết máy chủ có lọc
  sẵn hay không — nếu không, lượt quét sẽ chậm hơn nhưng **kết quả vẫn đúng**.

## [4.0.3] — 2026-09-02

Dọn tài liệu và chặn một lớp sai sót lặp lại. Không thay đổi hành vi phần mềm.

### Sửa lỗi

- README công bố số phiên bản lệch với `manifest.json`. Đã xảy ra **hai lần**
  liên tiếp khi bump phiên bản, và lần trước còn kéo theo hai câu sai sự thật
  nằm cạnh số hiệu cũ. Nay README nói đúng phiên bản đang cài.
- Các bước cài đặt trong README không còn gắn cứng số phiên bản, nên lần bump
  sau không phải sửa lại.

### Kiểm thử

- Thêm `tests/version-consistency.test.js` (6 bài): `manifest.json`,
  `package.json` và tiêu đề README phải cùng một số hiệu; CHANGELOG phải có mục
  cho phiên bản hiện tại và đặt nó lên đầu; các bước cài đặt không được nhắc số
  phiên bản cụ thể.

### Kết quả

`npm test`: 64/64 → **70/70 đạt**.

## [4.0.2] — 2026-09-02

Bản vá sau khi chạy 4.0.1 **thật trong Chromium**. 4.0.1 đạt 57/57 kiểm thử tự
động nhưng vẫn còn một lỗi cùng gốc với lỗi nó vừa sửa, vì lỗi này chỉ lộ ra
khi nạp tiện ích vào trình duyệt.

### Sửa lỗi

- **Đang mở sẵn một trang e-GP khác thì không quét được gói nào.** 4.0.1 đã
  sửa route mặc định (`EGP_DEFAULT_URL`), nhưng `prepareScanTabFor()` vẫn tái
  dùng tab e-GP đang mở **nguyên trạng** khi chưa có bộ lọc. Người dùng đang
  xem trang chủ e-GP rồi bấm "Quét e-GP ngay" sẽ nhận nguyên văn
  `Could not establish connection. Receiving end does not exist.` và 0 gói.
  Đo trong Chromium: 4.0.1 = `ERROR`, 0 gói; sau khi sửa = `SUCCESS`, 137 gói.
  - `lib/core.js` thêm `EGP_SCAN_PAGE`, `hasContentScript()`, `scanTargetUrl()`
    làm nguồn sự thật duy nhất về phạm vi content script.
  - `prepareScanTabFor()` điều hướng tab về trang tìm kiếm khi tab hiện tại
    nằm ngoài phạm vi đó, thay vì dùng lại.

### Kiểm thử

- Thêm `tests/content-script-scope.test.js` (7 bài): dịch chính
  `content_scripts.matches` trong `manifest.json` sang RegExp rồi đối chiếu với
  `hasContentScript()`, nên manifest và phần nền không thể lệch nhau lần nữa.
  Có bài chốt riêng rằng `background.js` không được viết tay URL trang chủ e-GP.
- `tests/background-security.test.js` kiểm thêm cả đường thứ hai, không chỉ
  route mặc định.
- `tests/structure.test.js` bỏ qua `tools/`, `scripts/`, `test/`, `dist/` khi
  soi tài nguyên và script inline — các thư mục này không được đóng gói.
- Thêm `tools/test/`: máy chủ e-GP giả lập trả đúng hình dạng dữ liệu thật,
  cùng bốn kịch bản chạy trong Chromium — nạp tiện ích, người dùng mới, đang mở
  sẵn trang e-GP khác, và toàn trình. Chạy được **mà không đụng vào máy chủ
  e-GP thật**.
- Thêm `tools/pack.mjs` đóng gói `.zip` cài được, dùng chung danh sách loại trừ
  với `tests/structure.test.js`.

### Kết quả đo được

| | 4.0.1 | 4.0.2 |
|---|---|---|
| `npm test` | 57/57 đạt | **64/64 đạt** |
| Nạp 16 trang trong Chromium | 0 lỗi | 0 lỗi |
| Người dùng mới bấm Quét | `SUCCESS`, 137 gói | `SUCCESS`, 137 gói |
| Đang mở trang chủ e-GP rồi bấm Quét | `ERROR`, **0 gói** | **`SUCCESS`, 137 gói** |

### Hạn chế còn lại

- Bản giả lập dựng lại đúng hình dạng dữ liệu e-GP nhưng **không** dựng lại
  reCAPTCHA v3, trạng thái phiên hay thay đổi giao diện tương lai. Vẫn cần
  canary trên e-GP thật trước khi triển khai rộng.

## [4.0.1] — 2026-09-02

4.0.1 là bản hợp nhất chọn lọc sau khi đối chiếu 4.0.0 với 3.9.2. Mục tiêu là giữ lớp quyết định, bảo mật và độ tin cậy của 4.0, đồng thời phục hồi các thao tác nghiệp vụ mà 3.9.2 làm tốt hơn. Bản này **không** đưa trở lại cơ chế phát lại nguyên request/header/body cũ có thể chứa token, CAPTCHA, CSRF hoặc dữ liệu phiên.

### Khôi phục và hoàn thiện nghiệp vụ

- Khôi phục liên kết bấm được thật trong báo cáo XLSX bằng phần tử hyperlink và tệp quan hệ OOXML; chỉ tạo liên kết cho URL HTTP(S) hợp lệ.
- Khôi phục mặc định **20 trang mỗi lượt quét**, cho phép chọn 1–40 trang và giải thích rõ rằng hạ giới hạn có thể bỏ sót cơ hội.
- Khi nâng từ cấu hình mặc định 5 trang của nhánh 4.0.0, tự chuyển về 20 trang; các giá trị tuỳ chỉnh khác của người dùng được giữ nguyên.
- Khôi phục bộ lọc **Chỉ gói đạt ngưỡng** trên Dashboard đầy đủ.
- Khôi phục nút xoá từng gói khỏi dữ liệu cục bộ, kèm xác nhận trước khi xoá.

### Dữ liệu một phần và thông báo

- Lượt quét `PARTIAL` được chốt là **Hoàn tất một phần**, không bị nâng sai thành `SUCCESS`.
- Lượt `PARTIAL` vẫn chạy thông báo Desktop, cảnh báo gói điểm cao, Telegram và xuất báo cáo di động nếu người dùng đã bật các đầu ra tương ứng.
- Thông báo Desktop/Telegram của lượt `PARTIAL` ghi rõ dữ liệu chưa đầy đủ và yêu cầu kiểm tra phạm vi còn thiếu.
- Sau một lượt `PARTIAL`, quét khi khởi động có thời gian chờ hai giờ để tránh lặp request mỗi lần mở Chrome; lượt `SUCCESS` vẫn dùng cửa sổ 18 giờ.

### An toàn và độ tin cậy

- Sao lưu an toàn chuyển sang danh sách trắng dữ liệu được phép xuất, loại queue/request lồng, cache và log tích hợp không cần thiết.
- Loại bỏ đường xuất full backup chứa bí mật tích hợp; người dùng phải cấu hình lại Telegram thủ công sau khi nhập.
- Backup an toàn giữ năm mốc Radar gần nhất mỗi gói và bỏ các trường dẫn xuất có thể tính lại để tệp kho tối đa nằm trong giới hạn nhập 30 MB; dữ liệu đang dùng vẫn giữ tối đa 20 mốc.
- Template/request e-GP được scrub cả khi nâng cấp, xuất và nhập; token, CAPTCHA, cookie, header xác thực và dữ liệu phiên không được dùng lại.
- Nhập backup giữ đúng các trạng thái kết thúc như `PARTIAL` và `TIMEOUT`; trạng thái không hợp lệ được xử lý fail-closed thay vì giả thành công.
- Giữ các lớp bảo vệ của 4.0.0: URL/endpoint allowlist, request sanitization, cô lập job/tab, timeout/reconcile, CSP, import không tự bật Telegram hoặc lịch tự động, chuẩn hoá tiền/ngày/từ khoá và sửa tổng hợp liên danh/HHI.
- Nhận active run/lookup bằng claim nguyên tử trong storage để hai thao tác khởi chạy gần nhau không cùng chiếm một job.
- Phân trang chỉ chuyển tiếp sau ACK; trang chưa được xác nhận sẽ retry, còn trang lặp theo `jobId + pageIndex` được xử lý idempotent.
- Timeout chuyển thành lease theo `lastProgressAt` và chỉ gia hạn sau khi trang đã được ghi nhận bền vững.
- Đối soát khi service worker khởi động lạnh; coordinator BBMT chi tiết mất khỏi RAM được chốt an toàn thay vì treo giả.
- Sửa route e-GP mặc định để luôn mở đúng trang tìm kiếm lựa chọn nhà thầu có content bridge.

### Kiểm thử phát hành

- Kiểm tra workbook có quan hệ hyperlink ngoài đúng chuẩn, không chỉ tô xanh/gạch chân chuỗi URL.
- Kiểm tra mặc định/migration 20 trang, lọc đạt ngưỡng, xoá từng gói và hành vi `PARTIAL` trong các đường thông báo/startup.
- Kiểm tra claim nguyên tử, ACK/retry, chống ghi trùng trang, gia hạn lease, cold-start reconcile và route e-GP mặc định.
- Kết quả QA cuối: **57/57 kiểm thử tự động đạt, 0 lỗi, 0 bỏ qua**.

### Hạn chế đã biết

- Chưa chạy E2E bằng Chrome/Chromium thật hoặc đối chiếu trực tiếp phiên e-GP đang vận hành trong môi trường đóng gói; cần pilot/canary trước khi triển khai rộng.
- Luồng quét chi tiết BBMT kết thúc an toàn nếu service worker bị dọn, nhưng chưa tự tiếp tục từ đúng cursor; người dùng cần chạy lại.
- Không có OpenAI/AI tạo sinh trong phiên bản này. Nếu bổ sung, API key phải nằm ở backend có kiểm soát quyền, redaction, quota/chi phí và audit; không đặt key trong extension trình duyệt.

## [4.0.0] — 2026-09-02

Phiên bản 4.0.0 là đợt nâng cấp về quy trình ra quyết định, độ tin cậy dữ liệu, an toàn tích hợp và khả năng kiểm thử. Phần mềm vẫn cần canary trực tiếp trên e-GP trước khi triển khai rộng.

### Thêm mới

- Dashboard điều hành gồm:
  - số cơ hội đang mở;
  - số cơ hội phù hợp;
  - số cơ hội khẩn cấp còn tối đa 3 ngày và đạt ngưỡng điểm;
  - số cơ hội đang ở pipeline hoạt động;
  - thẻ cơ hội ưu tiên số 1;
  - bộ lọc, sắp xếp và phân trang 80 kết quả/lần.
- Pipeline Go/No-Go với sáu trạng thái:
  - `NEW` — Mới phát hiện;
  - `REVIEW` — Đang sàng lọc;
  - `GO` — Quyết định dự thầu;
  - `BID` — Đang lập HSDT;
  - `SUBMITTED` — Đã nộp;
  - `NO_GO` — Không tham gia.
- Lưu người phụ trách, ghi chú nội bộ, thời điểm cập nhật và giữ lại dữ liệu quyết định qua các lần quét.
- Radar thay đổi cho giá gói thầu, hạn đóng thầu, tên gói, địa điểm và chủ đầu tư; giữ tối đa 20 thay đổi gần nhất cho mỗi cơ hội.
- Chỉ số độ đầy đủ dữ liệu dựa trên các trường có thể kiểm tra: mã, tên, giá, hạn/trạng thái kế hoạch, địa điểm, đơn vị và liên kết chính thức.
- Nhãn dữ liệu: **Dữ liệu tốt**, **Dữ liệu khá**, **Cần xác minh**.
- Cảnh báo có thể kiểm chứng: gần hạn, thiếu trường, trúng từ khoá loại trừ và thiếu liên kết chính thức.
- Khuyến nghị hành động tiếp theo theo loại dữ liệu, thời hạn và điểm sàng lọc.
- Các cột quyết định, người phụ trách, ghi chú và lịch sử thay đổi trong báo cáo Excel.
- Bộ nhận diện mới gồm logo SVG/PNG và icon Chrome ở các kích thước tiêu chuẩn.
- Màn hình onboarding giải thích giới hạn của điểm số, độ đầy đủ dữ liệu và yêu cầu kiểm tra nguồn trước quyết định GO.
- Bộ kiểm thử tự động bằng Node.js cho logic nghiệp vụ, manifest/CSP, import/cú pháp, tài nguyên, Excel và liên danh.

### Thay đổi

- Thu hẹp phạm vi content script từ mọi trang e-GP xuống đúng các trang lựa chọn nhà thầu.
- Thay cơ chế phát lại nguyên request cũ bằng quy trình:
  1. trích xuất truy vấn công khai;
  2. loại bỏ token/CAPTCHA/CSRF/phiên và header nhạy cảm;
  3. mở trang e-GP;
  4. để chính trang tạo phiên bảo mật hiện hành;
  5. chỉ chấp nhận endpoint nằm trong allowlist chính xác.
- Chỉ chấp nhận URL nguồn HTTPS thuộc chính xác miền `muasamcong.mpi.gov.vn`.
- Xếp mọi TBMT đang mở (`OPEN`) trước KHLCNT (`PLAN`) trong thứ tự ưu tiên.
- Watchlist tự động theo các trạng thái pipeline đang hoạt động.
- Radar chỉ tạo thay đổi khi cả giá trị cũ và mới đều tồn tại, giảm báo nhầm khi một lần lấy DOM bị thiếu trường.
- Mỗi tác vụ được gắn mã công việc và tab riêng; đóng/huỷ một tab không dừng tác vụ ở tab khác.
- Đánh dấu rõ kết quả phân trang chưa đầy đủ do giới hạn, timeout hoặc huỷ.
- Tệp nhập được giới hạn 15 MB, chuẩn hoá dữ liệu, giới hạn độ dài/số lượng mảng và vô hiệu tích hợp ngoài sau khôi phục.
- Thêm Content Security Policy chặt hơn: chỉ chạy script nội bộ, chặn object, base URI và nhúng frame.
- Khi Chrome hỗ trợ, `chrome.storage.local` chỉ cho trusted contexts truy cập.
- Cập nhật giao diện desktop/mobile, khả năng đọc, trạng thái nút và hiển thị tiến trình.

### Sửa lỗi

- Sửa đếm trùng từ khoá lồng nhau, ví dụ cụm “kênh mương” không còn đồng thời cộng thêm “kênh” nếu cùng một vị trí khớp.
- Sửa phân tách tiền Việt/Anh và số thập phân, gồm các dạng như `3,5 tỷ` và `1.234,56 tỷ`.
- Từ chối ngày không tồn tại như `31/02/2026` thay vì âm thầm chuẩn hoá sang ngày khác.
- Tránh nhận URL HTTP, miền giả mạo gần giống hoặc `javascript:` làm liên kết nguồn.
- Cải thiện nhận diện kết quả trúng thầu theo trạng thái ba giá trị `true/false/null`; không còn coi các từ chung như “đạt” hoặc chỉ có con số là bằng chứng thắng thầu.
- Sửa phân tích liên danh:
  - đếm mỗi gói thầu một lần;
  - không ánh xạ mảng mã số thuế và mảng tên theo vị trí;
  - chỉ dùng tên đã xác minh từ gói độc lập có đúng một mã số thuế;
  - tách giá trị độc lập và liên danh;
  - chỉ tính HHI trên giá trị độc lập, không nhân toàn bộ giá gói cho từng thành viên liên danh.
- Áp dụng cùng cách xử lý liên danh cho hồ sơ chủ đầu tư.
- Giữ cấu trúc dòng tốt hơn khi đọc DOM và kiểm tra đúng trạng thái hiển thị/disabled của nút.
- Tự đối soát và dọn tác vụ mồ côi sau timeout hoặc khi tab đã đóng.

### An toàn và quyền riêng tư

- Allowlist endpoint chỉ cho phép đúng đường dẫn tìm kiếm lựa chọn nhà thầu và đúng phương thức/body dự kiến.
- Loại sâu các trường có tên liên quan đến token, CAPTCHA, CSRF/XSRF, JWT, session, authorization, signature, secret, cookie và password.
- Chỉ chuyển tiếp các header an toàn cần thiết.
- **Sao lưu an toàn** loại Bot Token và Chat ID Telegram.
- **Sao lưu đầy đủ** hiển thị cảnh báo vì có thể chứa bí mật.
- Tệp chẩn đoán che thông tin nhạy cảm và chỉ lưu hình dạng endpoint, không lưu giá trị nghiệp vụ chi tiết.
- Nhập bản sao lưu luôn xoá bí mật Telegram và tắt Telegram, quét tự động, quét lúc khởi động, xuất tự động.
- Khôi phục cài đặt gốc yêu cầu xác nhận hai lần và xoá storage/lịch.

### Kiểm thử

- Bổ sung `npm test` với Node.js 20+.
- Kiểm tra chuẩn hoá văn bản, tiền, ngày, URL, ID và request template.
- Kiểm tra redaction, pipeline, xếp hạng, độ đầy đủ, cảnh báo, Radar, hành động tiếp theo và lọc dữ liệu.
- Kiểm tra manifest, CSP, public key, kích thước icon, cú pháp/import JavaScript, tài nguyên, ID HTML trùng và inline script.
- Kiểm tra xuất XLSX.
- Kiểm tra riêng logic liên danh, chống ánh xạ tên theo vị trí và chống nhân trùng giá trị/HHI.
- Kết quả tại thời điểm bàn giao: **44/44 kiểm thử tự động đạt**, gồm kiểm tra hồi quy đường xuất/nhập/migration backup.

### Hạn chế đã biết

- Bộ kiểm thử tự động không chứng minh tương thích trực tiếp với mọi trạng thái phiên, CAPTCHA hoặc thay đổi tương lai của e-GP.
- Chưa có kiểm thử end-to-end được duy trì trên môi trường e-GP thật.
- Môi trường bàn giao không có Chromium/Chrome nhị phân; chưa chạy được E2E giao diện thật trong lần đóng gói này.
- Quét chi tiết BBMT có timeout bền để không treo, nhưng chưa resume cursor sau khi service worker bị dọn; cần chạy lại tác vụ.
- Chưa có đồng bộ đội nhóm, phân quyền hay mã hoá đầu-cuối cho dữ liệu cục bộ.
- Chưa có parser E-HSMT sinh ma trận tuân thủ kèm trích dẫn tệp/trang.
- Không có OpenAI/AI tạo sinh trong phiên bản này; điểm số là logic xác định cục bộ.
- Phân tích thị trường phụ thuộc vào phạm vi và độ đầy đủ của dữ liệu đã thu thập.
- Telegram và Agent localhost là tích hợp ngoài tuỳ chọn, cần người dùng tự đánh giá rủi ro.

## [3.9.2] — Mốc đối chiếu cho 4.0.1

### Điểm được giữ lại trong 4.0.1

- Báo cáo XLSX có liên kết nguồn bấm được.
- Giới hạn quét mặc định 20 trang, phù hợp hơn cho lượt rà soát rộng.
- Dashboard có bộ lọc chỉ hiển thị gói đạt ngưỡng và thao tác xoá từng gói.
- Bộ nghiệp vụ rộng gồm TBMT, KHLCNT, kết quả, mở thầu, địa bàn, nhà thầu, chủ đầu tư, lịch quét, Telegram và xuất báo cáo.

### Điểm không được hợp nhất nguyên trạng

- Không giữ cơ chế phát lại nguyên request đã bắt vì có thể mang token/CAPTCHA/CSRF/header phiên hết hạn và mở rộng bề mặt rò rỉ.
- Không đánh đổi pipeline Go/No-Go, Radar, độ đầy đủ dữ liệu, trạng thái `PARTIAL`, cô lập job/tab, sửa liên danh/HHI hoặc quy trình backup/import an toàn của nhánh 4.0.

## [3.9.1] — Mốc nền trước 4.0

### Điểm mạnh

- Có bộ tính năng rộng cho nghiệp vụ Việt Nam: TBMT, KHLCNT, kết quả theo mã số thuế, mở thầu/giảm giá và quét địa bàn.
- Có hồ sơ nhà thầu 360, chủ đầu tư, phân tích, bộ lọc lưu, lịch chạy, thông báo Desktop/Telegram và xuất Excel.
- Lấy dữ liệu từ e-GP chính thức và lưu cục bộ, không phụ thuộc máy chủ của nhà phát triển.
- Hữu ích cho doanh nghiệp xây dựng cần gom nhiều công đoạn tra cứu vào một công cụ.

### Vấn đề được xác định

- Dashboard thiên về danh sách hơn là buồng lái ra quyết định.
- Chưa có pipeline Go/No-Go, người phụ trách, ghi chú nội bộ và lịch sử thay đổi có cấu trúc.
- Chưa phân biệt rõ độ đầy đủ dữ liệu với điểm phù hợp; chưa có cảnh báo nguồn/thiếu trường minh bạch.
- Chuẩn hoá tiền/ngày/từ khoá còn trường hợp biên dễ sai.
- Cơ chế phát lại URL/body/header đã bắt có thể hỏng khi token/CAPTCHA/CSRF hết hạn và làm tăng bề mặt tin cậy.
- Content script chạy trên phạm vi e-GP rộng hơn nhu cầu.
- Tác vụ song song và huỷ/đóng tab chưa được cô lập chắc chắn.
- Sao lưu/nhập có thể mang theo bí mật và tự động hoá ngoài ý muốn.
- Phân tích liên danh có nguy cơ nhân trùng giá trị và ghép tên/mã theo vị trí.
- Chưa có bộ kiểm thử hồi quy tự động đủ để chặn lỗi trước phát hành.

Các điểm trên là cơ sở của thiết kế 4.0.0; không phải tuyên bố rằng toàn bộ rủi ro đã được loại bỏ.
