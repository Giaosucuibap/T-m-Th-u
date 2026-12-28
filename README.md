# Giáo Sư Cùi Bắp 4.37.0

**Bản 4.37.0 (29/12/2026)** thêm nút **Tìm trên e-GP** ở ô Chủ đầu tư. Người dùng chọn tỉnh Đồng Nai, gõ "công ty khai thác" và không thấy gợi ý nào: danh sách trên máy chỉ có các Ban quản lý dự án soạn sẵn và những đơn vị máy đã gặp, mà khung gợi ý không nói điều đó, lối ra duy nhất là cập nhật cả tỉnh (hơn mười phút). Nay không có gợi ý thì dòng đầu khung ghi thẳng "Danh sách trên máy chưa có đơn vị nào khớp…", ngay dưới là nút hỏi e-GP **đúng mấy chữ đang gõ** trong tỉnh đang chọn: một câu hỏi, tối đa sáu trang, rồi đưa đơn vị tìm được vào gợi ý và tự mở lại khung. Đơn vị đã đổi tên thì gõ chữ của tên cũ vẫn tìm ra, gợi ý hiện tên trên hồ sơ mới nhất kèm "trước đây". Gõ tắt cũng hiểu (cty, tnhh, mtv, ubnd, ban qlda); gõ mã đơn vị hoặc mã số thuế thì hỏi theo mã. Nút Cập nhật từ e-GP vẫn còn, dùng khi muốn đủ mọi chủ đầu tư của tỉnh. **Chưa chạy được trên e-GP thật** (tường lửa của e-GP chặn trình duyệt tự động từ máy phát triển): mới thử với e-GP giả lập. Chi tiết: [HUONG-DAN-4.37.0.md](HUONG-DAN-4.37.0.md).

### 4.36.1

**Bản vá 4.36.1 (29/12/2026)** sửa cách chọn cụm cho **bộ săn theo năng lực** khi bảng kê có nhiều loại việc hơn mười hai chỗ của ba bộ săn: loại việc đã có hợp đồng riêng được chọn trước, loại việc mới là một phần trong hợp đồng khác (ví dụ "cầu qua tràn" ghi ở ô Hạng mục chính của hợp đồng hồ chứa) đứng sau, và màn hình nói rõ vì sao. Bảng kê từ mười hai loại việc trở xuống thì không đổi gì. Ghi chú trong hộp "Có bản mới" của bản Safari được viết lại cho vừa 160 ký tự mỗi dòng (bản 4.36.0 có một dòng bị cắt cụt). Xem mục I của `HUONG-DAN-4.36.0.md`.

**Bản 4.36.0 (28/12/2026)** sửa **tên chủ đầu tư** và thêm nút **Cập nhật từ e-GP** ở ô Chủ đầu tư. Trước đây một mã e-GP mang nhiều tên thì tên của hồ sơ cũ nhất đứng tên, nên đơn vị đã đổi tên vẫn hiện tên cũ; nay đứng tên là tên trên hồ sơ có ngày đăng mới nhất, tên cũ ghi kèm là "trước đây" và gõ tên cũ vẫn ra. Ngay khi lên bản này, tên được sửa một lần theo các hồ sơ còn lưu trong máy. Chọn một tỉnh rồi bấm **Cập nhật từ e-GP** thì phần mềm đọc danh sách kế hoạch lựa chọn nhà thầu của tỉnh đó, từng tháng từ 07/2025, bằng chính trang e-GP đang mở trên máy, để gom đủ UBND xã phường, sở ngành, Ban quản lý dự án, trung tâm, công ty đang làm chủ đầu tư, kèm mã e-GP và tên đúng như e-GP ghi. Tháng đã đọc được ghi sổ, lần sau chỉ đọc tháng còn thiếu và ba tháng gần nhất; tháng quá đông kế hoạch tự chia nhỏ; bấm một lượt tra ở trang khác thì lượt cập nhật nhường ngay, bấm lại là đọc tiếp. Đơn vị chỉ có hồ sơ trước 01/07/2025, và đơn vị tên còn mang chữ huyện, thị xã, quận, nằm cuối danh sách và hiện mờ. Ô đang chứa mã e-GP thì tự hiện thẻ ghi tên hiện tại của đơn vị. Không thêm quyền nào, không gửi gì đi đâu. **Tên là tên e-GP ghi trên hồ sơ gần nhất, không phải tên trên giấy phép**: đơn vị chưa đăng hồ sơ nào dưới tên mới thì vẫn hiện tên cũ. **Chưa chạy được trên e-GP thật** (máy phát triển không vào được muasamcong): chưa biết e-GP có ghi tên mới vào hồ sơ mới của đơn vị đã đổi tên hay không, và một tỉnh thật mất bao lâu để đọc. Đọc `HUONG-DAN-4.36.0.md`.

Bản này cũng sửa cách phần mềm xếp **nhóm công trình và loại việc của hợp đồng tương tự đã khai** (bảng kê thật đầu tiên nạp vào làm lộ ra). Trước đây địa danh trong tên hợp đồng và ô Hạng mục chính bị đọc thành việc của hợp đồng: kênh "đoạn qua Khu dân cư X" thành hạ tầng kỹ thuật, kênh "đoạn từ cầu A đến cầu B" thành hợp đồng cầu, hồ chứa có "đường quản lý" thành giao thông; bảng Sức của công ty vì vậy ghi quá cao và gói khác nghề được báo "vừa sức". Nay nhóm công trình theo loại đã chọn cho hợp đồng, tên hợp đồng chỉ thêm nhóm khi việc chính thuộc nhóm đó, và mốc địa lý không còn là loại việc. Đọc `HUONG-DAN-4.36.0.md`, mục H.

### 4.35.0

Bản 4.35.0 (28/12/2026) làm **hồ sơ năng lực đầy đủ: nhân sự chủ chốt và thiết bị thi công**. Ở trang Năng lực công ty: khai hai danh sách một lần, bằng Excel (danh sách nhân sự, danh sách xe máy sẵn có của công ty nạp thẳng được; tệp mẫu nay có năm trang) hoặc gõ tay; trước khi nạp có bảng xem trước từng dòng. Gói nào đã đọc Chương III thì khung của gói có thêm hai hàng **Nhân sự chủ chốt** và **Thiết bị thi công**: từng vị trí, từng loại máy là đủ, phải xem hay thiếu, kèm tên người, tên máy được xếp và lý do. Mỗi người chỉ đứng một vị trí, mỗi chiếc máy chỉ tính cho một dòng; chứng chỉ hết hạn, kiểm định hết hạn thì không tính; hồ sơ còn điều kiện máy không so được (kinh nghiệm công việc tương tự, công trình đã làm) thì không bao giờ báo đủ. Thiếu người, thiếu máy không làm đổi kết luận về hợp đồng tương tự, chỉ thành "đủ hợp đồng tương tự, còn thiếu nhân sự, thiết bị". **Giấy tờ sắp hết hạn** (chứng chỉ hành nghề, chứng nhận an toàn lao động, kiểm định) được nhắc ở trang Năng lực công ty, trang Hôm nay và bản tin Telegram buổi sáng. Thêm bảng **Các gói đã đọc Chương III đòi gì**. Hai bảng nhân sự, thiết bị trên e-GP là biểu mẫu của Hệ thống, có gói không nằm trong tệp Chương III: khi đó dán riêng hai bảng vào gói đã đọc. Không thêm quyền nào. **Chưa có Chương III thật nào có hai bảng này để đối chiếu**: phần đọc bảng dựng theo tên cột của mẫu E-HSMT xây lắp; chưa thử với tệp do Microsoft Excel thật ghi; chưa chạy trên iPad thật. Bản này làm sau khi đối chiếu tính năng với DauThau.info (bảng đối chiếu ở mục H của hướng dẫn). Đọc `HUONG-DAN-4.35.0.md`.

### 4.34.0

Bản 4.34.0 (27/12/2026) cho **khai hợp đồng tương tự bằng Excel** và **tự tìm gói hợp năng lực mỗi ngày**. Ở Năng lực công ty › Hợp đồng tương tự: nạp thẳng bảng kê sẵn có của công ty (phần mềm nhận cột theo tên cột, đọc tiền và ngày kiểu Việt Nam, đoán đơn vị tỷ hay triệu đồng và nói là đang đoán), hoặc tải tệp mẫu về điền; trước khi nạp có bảng xem trước từng dòng; xuất lại ra Excel được. Bảng kê làm theo kiểu hồ sơ năng lực (tiêu đề hai dòng có ô gộp, dòng "Đơn vị tính", dòng mục chia nhóm, ô ghi cả khoảng thời gian) vẫn đọc được. Có bảng kê là có bảng **Sức của công ty** theo từng loại việc, và nút **Tạo bộ săn**: mỗi ngày phần mềm tự tìm, chấm từng gói chưa mở thầu là vừa sức, sát ngưỡng hay phải liên danh (kèm tên hợp đồng đem ra so), nhắn Telegram. Hợp đồng đang thi công không được lấy để báo gói vừa sức. Trang Tìm theo từ gợi ý cũng ghi mức hợp trên từng gói. Tệp chỉ đọc trên máy, không thêm quyền nào. Mức hợp là **ước lượng** theo mức 50% và 40% giá gói do Báo Đấu thầu trích từ mẫu hồ sơ; bản gốc thông tư chưa được đối chiếu, Chương III của từng gói mới là căn cứ. Chưa thử với tệp do Microsoft Excel thật ghi. Đọc `HUONG-DAN-4.34.0.md`.

### 4.33.0

Bản 4.33.0 gửi **tệp báo cáo đánh giá vào Telegram**: gói đã tải có nút **Gửi tệp Telegram**; đánh dấu ô **Tải báo cáo xong thì gửi luôn tệp vào Telegram** thì tải gói nào gửi gói đó, kể cả tải cả loạt; nhắn cho bot `/baocao` kèm mã IB, hoặc bấm 📄 dưới một gói đã có kết quả, thì máy tính đang bật tải rồi gửi. Tệp đi kèm chú thích (loại tệp, mã gói, tên gói, chủ đầu tư, đơn vị trúng), mở đọc ngay trên iPad. Tiện ích xin thêm một quyền, đọc tệp từ phần mềm Agent của e-GP trên chính máy tính (`localhost:1234`), chỉ để gửi tệp vào Telegram đã nối. Tệp trên 49 MB Telegram không nhận, xem qua thư mục đám mây như bản 4.32.0. Mới thử với Agent và Telegram giả lập. Đọc `HUONG-DAN-4.33.0.md`.

### 4.32.0

Bản 4.32.0 tải **báo cáo đánh giá** và quyết định phê duyệt của các gói đã có kết quả về máy tính: một nút trên thẻ gói, hoặc một nút tải cả loạt. Không cần cài cầu nối riêng, chỉ cần phần mềm Agent của e-GP đang chạy. Tệp nằm trong `Tải xuống › GiaoSuCuiBap › HoSo` kèm bảng kê Excel; cho thư mục đó đồng bộ lên iCloud Drive, Google Drive hoặc OneDrive (thư mục `dam-may/`) là mở được trên iPad. iPad không tải thẳng được vì e-GP chỉ phát tệp qua Agent chạy trên Windows. Phần tải mới thử với Agent giả lập, chưa chạy với Agent thật. Đọc `HUONG-DAN-4.32.0.md`.

### 4.31.0

Bản 4.31.0 cho thấy **Chương III đòi gì** ngay trên thẻ gói đang mời thầu: hợp đồng tương tự phải có (giá trị, loại và cấp công trình, làm xong từ ngày nào), nguồn lực tài chính, doanh thu, bảo đảm dự thầu. Ghi mã số thuế công ty mình một lần thì mỗi gói có câu kết luận: đủ, phải xem lại, phải liên danh hay khác nghề. Bấm **Đọc Chương III** trên thẻ, hoặc đọc cả loạt rồi lọc. Phần tự mở Chương III mới thử với e-GP giả lập; máy không tự mở được thì dán đường dẫn, dán phần chữ hoặc nạp tệp PDF. Đọc `HUONG-DAN-4.31.0.md`; mọi thay đổi từng bản nằm ở `CHANGELOG.md`.

### 4.30.0

Bản 4.30.0 đánh giá năng lực các nhà thầu theo đúng hạng mục đang tìm: ai từng làm hồ chứa, đập, khoan phụt, gói tự làm lớn nhất bao nhiêu, ai có hợp đồng tương tự đủ giá trị cho gói mình nhắm, công ty mình đứng thứ mấy. Con số nào cũng mở được gói dẫn chứng trên e-GP. Mở từ bộ săn (**Năng lực nhà thầu**), từ kết quả tìm (**Nhà thầu**) hoặc từ một gói (**Ai đủ sức**). Đọc `HUONG-DAN-4.30.0.md`.

### 4.29.0

Bản 4.29.0 nối việc tìm gói thầu với Telegram: tìm xong chạm **Gửi Telegram**; đặt giờ một lần thì mỗi ngày tự tìm và chỉ nhắn khi có gói mới, đổi hạn nộp hoặc vừa có kết quả; gói đang theo dõi có tin thì nhắn; nhắn cho bot "hồ chứa Lâm Đồng" là được trả lời. Mạng chặn Telegram thì nói rõ và giữ tin gửi lại. Đọc `HUONG-DAN-4.29.0.md`.

### 4.28.0

Bản 4.28.0 cho trang **Tìm theo từ gợi ý** ra thẳng gói thầu: sắp mời, đang mời, chờ kết quả, đã có kết quả kèm đơn vị trúng và giá trúng. Nhớ thiếu chữ, sai dấu, quên bật bộ gõ vẫn tìm được; có gợi ý khi gõ, theo dõi từng gói, mặt bằng giá trúng, gói tương tự, gửi qua Zalo. Đọc `HUONG-DAN-4.28.0.md`.

### 4.27.0

Bản 4.27.0 làm lại toàn bộ màu sắc và cách trình bày: mỗi trang một gam lấy từ cảnh hồ đập, băng màu đầu trang, ô số liệu nhiều màu. Trên iPad có bản mới thì chạm dấu trang là được hỏi ngay, bấm Cập nhật là đổi tại chỗ. Ở ô Từ khoá, dấu phẩy nghĩa là "hoặc": `hồ chứa, kè` tìm cả hai. Đọc `HUONG-DAN-4.27.0.md`.

### 4.26.0

Bản 4.26.0 thêm trang **Tìm theo từ gợi ý**: gõ vài chữ và một tỉnh, ra từng dự án kèm kế hoạch lựa chọn nhà thầu và các gói thầu của nó. Từ khoá so cả tên dự án, đúng dấu; kế hoạch có giá ngay từ danh sách; điểm phù hợp chấm theo nghề thủy lợi. Đọc `HUONG-DAN-4.26.0.md`.

### 4.21.0

Bản 4.21.0 biến Link điện thoại thành **app "Cùi Bắp" trên iPhone và iPad**: biểu tượng trên màn hình chính, mở toàn màn hình, iPad có bố cục 2 cột. App dùng **địa chỉ cố định** (Cloudflare Worker miễn phí trên tài khoản của chủ phần mềm, thư mục `relay/`), nên mỗi máy chỉ quét mã một lần; máy tính công ty khởi động lại thì app tự tìm lại máy tính. Mất mạng vẫn mở app xem kết quả và gói theo dõi đã lưu. Sửa hai lỗi thấy trên iPhone thật: "0 đ – 0 đ" khi không nhập giá và địa điểm lặp. Đọc `HUONG-DAN-4.21.0.md` trước khi cập nhật.

**Mới (10/11/2026) — chạy thẳng trên Safari của iPad / iPhone, không cần máy tính.** Một dấu trang nạp toàn bộ tiện ích vào tab muasamcong: đủ mọi màn hình, dữ liệu vẫn do chính trang e-GP trả về. Tiện ích trên Chrome không đổi. Bản này **chưa được chạy trên iPad thật và trang muasamcong thật** — đọc `HUONG-DAN-SAFARI-IPAD.md` (cài 3 phút, kiểm 2 phút) và `BAO-CAO-THAM-DINH-SAFARI.md`. Mã nguồn: `safari/`.

## Ghi chú các bản trước

### 4.20.0

Bản 4.20.0 thêm **Link điện thoại**: iPhone tra gói thầu bằng Safari, không cài gì; máy tính công ty (Chrome + tiện ích) làm máy tra e-GP và trả kết quả về điện thoại qua đường hầm https của Cloudflare. Cài một lần trên máy tính bằng `native-agent/BAT-LINK-DIEN-THOAI.bat`, bật ở **Hệ thống › Link điện thoại**, quét mã QR bằng Camera iPhone; link mới có thể tự gửi qua Telegram. Đọc `HUONG-DAN-4.20.0.md` trước khi cập nhật; giao thức kỹ thuật ở `native-agent/DIEN-THOAI-GIAO-THUC.md`.

### 4.19.0

Bản 4.19.0 khắc phục các điểm yếu trong báo cáo thẩm định 4.18.0: **trạm săn** (chạy bù lượt lỡ giờ, Chrome chạy nền tuỳ chọn, Task Scheduler đánh thức máy), **kiểm chứng toàn trình trên e-GP thật** một chạm ở trang Chẩn đoán, **kho lịch sử** biên bản mở thầu nạp dần, cảnh báo khi bộ săn hỏng, gói cài có lại cầu nối E-HSMT dựng và kiểm thử trên Windows CI, và bước đầu tách `background.js`. Đọc `HUONG-DAN-4.19.0.md` trước khi cập nhật; đánh giá chi tiết ở `BAO-CAO-THAM-DINH-4.19.0.md`.

### 4.16.0

Sửa lọc ngày phê duyệt KHLCNT tại máy chủ theo trường chỉ mục thực tế đã kiểm chứng, xếp ngày phê duyệt mới nhất trước và đọc bảng chi tiết để gắn đúng tên–lĩnh vực–giá từng gói. Bản lưu cũ không được dùng giá từ mảng tổng hợp chưa đối chiếu. Tiến độ không đọc cả kho; khoảng thời gian được cố định đến lúc xuất Excel. Giới hạn ACK, chống gửi trùng, Dừng và phục hồi sau khi worker khởi động lại được kiểm thử. Đọc `HUONG-DAN-4.16.0.md` ở thư mục gốc trước khi cập nhật; hướng dẫn này bổ sung cách thay thư mục và giới hạn thử lại.

Danh mục tổ chức và gợi ý tên/mã từ bản 4.15.0 được giữ lại. Có 788 tên ở 34 tỉnh/thành (rà ngày 22/12/2026, bản 4.25.5): 677 Ban hiện hành, gồm 31 Ban QLDA Lâm Đồng, 491 Ban cấp xã, phường, đặc khu ở 27 tỉnh/thành và 3 Ban Thủy lợi (1, 7, 10) của Bộ Nông nghiệp và Môi trường, mỗi Ban hiện ở mọi tỉnh mình phụ trách; và 111 tên cũ của Ban đã tổ chức lại (giữ để tìm hồ sơ đăng dưới tên cũ, ghi rõ "Tên cũ" và Ban nào thay). 57 mã e-GP đã đối chiếu trực tiếp; chưa có mã thì tìm theo tên. 456 Ban hiện hành chỉ có tin báo chí làm nguồn và được ghi rõ "Theo Báo Đấu thầu" hoặc "Theo báo chí". Cập nhật danh mục bằng `node tools/danh-muc/cap-nhat-danh-muc.mjs <tệp rà soát>`; đợt rà gần nhất nằm ở `tools/danh-muc/ra-soat-2026-12.json`. Danh mục chưa phải kiểm kê toàn bộ mọi Ban đang hoạt động. Nạp thư mục `GiaoSuCuiBap` tại `chrome://extensions`. Đọc `HUONG-DAN-4.16.0.md` trước khi cập nhật. Kho và lịch sử tiếp tục dùng IndexedDB; nên xuất sao lưu trước khi cập nhật. Cầu nối E-HSMT trong `native-agent` giữ nguyên thành phần 4.11.0.

Ví dụ: nhập `Đức Trọng; Đơn Dương; Phan Thiết` vào Chủ đầu tư và chọn `Tỉnh Lâm Đồng`. Tên trong danh sách kết hợp theo HOẶC; tỉnh và tiêu chí khác kết hợp theo VÀ. Mỗi mục được tra riêng, gộp theo mã và phiên bản để tránh đếm trùng. Tối đa 20 mục, 500 ký tự; dấu phẩy được giữ trong tên tổ chức.

Áp dụng tại tìm TBMT, KHLCNT, mở thầu, nhà thầu trúng thầu, phân tích địa bàn, hồ sơ chủ đầu tư, đối thủ, bộ săn và bộ lọc chủ đầu tư trong phân tích quan hệ. Phân tích quan hệ dùng kho quan sát đã có. Tra nhà thầu trúng thầu có thể để trống tên/MST để xem các nhà thầu trúng trong nhóm chủ đầu tư đã chọn. Tỉnh của kết quả thiếu địa bàn được đối chiếu qua cùng mã và phiên bản TBMT; chưa chứng minh được thì hiện riêng, không tính vào bảng khớp. Excel giữ tiêu chí ở Đối soát và tách Chưa đủ dữ liệu ở ba báo cáo kết quả trúng thầu/địa bàn/hồ sơ chủ đầu tư.

Giữ kho phân trang, so sánh lượt tìm, sửa lỗi đọc biên bản và 25 mã canary lúc 02:00 thứ Hai giờ Việt Nam. Quyền và mã tiện ích không đổi. Các báo cáo kèm theo phân biệt dữ liệu mô phỏng, Chrome thực và e-GP trực tiếp. Người bảo trì dùng Node.js hỗ trợ `node:test`: chạy `npm test`; kiểm tra múi giờ bằng `npm run test:tz`.

Với người bảo trì mã nguồn: `npm run build` chạy kiểm thử rồi kiểm tra bằng chứng e-GP trực tiếp trong `evidence`. Cổng kiểm tra sẽ chặn bản dựng khi canary Đỏ/Chưa xác định, thiếu trường, tỉnh 703 không khớp Lâm Đồng, mã nguồn thay đổi hoặc bằng chứng đã quá 24 giờ. Không đổi trạng thái trong file để bỏ qua; phải thu lại bằng chứng trên bản mã mới. Kiểm thử tải hồ sơ dùng máy chủ mẫu trong tiến trình thử, không gọi phần mềm e-GP cá nhân.

Chọn Ban QLDA trong bộ chọn xã/phường/ban sẽ chuyển đơn vị vào Chủ đầu tư, không coi mã tổ chức là mã xã. Gợi ý dùng chỉ mục riêng; không đọc toàn bộ kho khi gõ. Có nguồn và ngày đối chiếu; tên/mã mâu thuẫn không được tự lựa chọn. Ví dụ gõ ban 1 tỉnh lâm đồng và chọn đúng đơn vị, tiêu chí dùng mã vn5800939408.
