# Hướng dẫn bản 4.32.0 — Tải báo cáo đánh giá về máy tính, xem trên iPad

Bản này để anh lấy báo cáo đánh giá và quyết định phê duyệt của các gói đã có kết quả, đọc lại vì sao nhà thầu này trúng, nhà thầu kia trượt. Cách làm:

1. Trên **máy tính**, bấm một nút trên thẻ gói là hai tệp đó về máy. Bấm một nút khác là tải cả loạt gói đang hiện.
2. Tệp nằm trong một thư mục cố định. Cho thư mục đó **đồng bộ lên đám mây** thì mở được trên iPad.
3. Máy tính chỉ cần bật lúc bấm tải và tới khi đồng bộ xong.

**iPad và iPhone không tải thẳng được.** e-GP không phát tệp qua trang web: bấm tên tệp trên e-GP là trình duyệt gọi phần mềm Agent cài trên máy Windows, Agent mới là thứ lấy tệp về. iPad không có Agent, và em không viết phần mềm đóng giả Agent. Vì vậy máy tính là nơi tải, iPad là nơi đọc.

**Phần nào đã thử, phần nào chưa.** Em đã thử trên trình duyệt Chromium thật (nhân của Chrome) với một Agent giả và trang kết quả giả: tệp về đúng thư mục, đúng tên, đúng nội dung. Em **chưa chạy được với Agent thật của e-GP**, nên chưa dám nói chắc là Agent thật chịu đưa tệp cho Chrome theo đường này. Cuối tờ này có ba phép thử ngắn nhờ anh làm.

---

## A. Cập nhật

**Máy tính.** Giải nén `GiaoSuCuiBap-4.32.0-may-tinh.zip`. Trong đó có hai thư mục:

- `GiaoSuCuiBap`: chép đè lên thư mục cũ, mở `chrome://extensions` rồi bấm mũi tên tròn ở ô Giáo Sư Cùi Bắp. Gói thầu, bộ săn, gói đang theo dõi, Telegram và cấu hình đã lưu giữ nguyên.
- `dam-may`: tập lệnh để nối thư mục tệp với iCloud Drive hoặc OneDrive (mục F). Để ở đâu cũng được.

**iPad, iPhone.** Mở muasamcong, chạm dấu trang Cùi Bắp. Hộp **"Có bản mới 4.32.0"** hiện ra, anh bấm **Cập nhật ngay**.

---

## B. Trước khi tải: Agent của e-GP phải đang chạy

Máy anh đang dùng để ký số, nộp thầu thì đã có Agent. Muốn chắc là nó đang chạy: mở một gói bất kỳ trên e-GP, bấm tên một tệp đính kèm. Tệp về máy là Agent đang chạy.

Từ bản này **không phải cài cầu nối riêng của Cùi Bắp nữa**. Máy nào đã cài cầu nối thì phần mềm vẫn dùng cầu nối; máy chưa cài thì phần mềm nhờ Chrome tải thẳng từ Agent.

---

## C. Tải báo cáo của một gói

1. Mở **Tìm theo từ gợi ý**, gõ ví dụ `hồ chứa, đập, khoan phụt`, chọn tỉnh, bấm **Tìm gói thầu**.
2. Ở khung **Đã mở thầu**, bấm ô **Đã có kết quả** để chỉ còn các gói đã có kết quả.
3. Trên thẻ gói, bấm **Báo cáo đánh giá**.

Phần mềm mở trang kết quả của gói đó trên e-GP ở một tab nền, chờ trang tự nạp danh sách tệp, tải về rồi đóng tab. Thường mất vài giây. Xong thì ngay trong thẻ có một dòng như:

> Đã tải 2/2 tệp của IB2600123456 vào C:\Users\…\Downloads\GiaoSuCuiBap\HoSo.

Nút trên thẻ đổi theo kết quả:

| Nút | Nghĩa là |
|---|---|
| **Đã tải báo cáo** | Đã có báo cáo đánh giá. Bấm lần nữa là mở thư mục, trỏ sẵn vào tệp. |
| **Đã tải quyết định** | Gói này chủ đầu tư chỉ đăng quyết định phê duyệt, không đăng báo cáo đánh giá. |
| **Tải lại báo cáo** | Lần trước còn tệp chưa tải được. Bấm là tải lại cả gói. |
| **Báo cáo đánh giá** | Chưa tải, hoặc lần trước không tải được tệp nào. |

Gói nào anh đã tự mở trang kết quả trên e-GP (bằng Chrome đang có Cùi Bắp) thì phần mềm đã ghi được danh sách tệp, bấm nút là tải ngay, không mở thêm trang nào.

Tệp đã tải mà anh xoá hay dời đi, lần sau bấm nút phần mềm tự tải lại. Chrome chỉ đi xem tệp còn hay mất mỗi 10 giây một lần, nên vừa xoá xong mà bấm ngay thì nó chưa biết.

---

## D. Tải cả loạt

Ở hàng nút phía trên danh sách có nút **Tải báo cáo đánh giá (… gói)**. Bấm là phần mềm tải lần lượt từng gói đã có kết quả đang hiện mà chưa tải.

- Mỗi lần bấm tối đa **20 gói**, vì mỗi gói phải mở một trang trên e-GP. Còn gói thì bấm lần nữa.
- Muốn dừng thì bấm lại chính nút đó (lúc này ghi **Dừng tải**). Phần mềm dừng sau gói đang tải.
- Lọc trước rồi mới bấm thì chỉ tải những gói còn hiện: theo chủ đầu tư, năm, giá, hay bấm tên một đơn vị ở dòng "Trúng nhiều nhất" để lấy các gói đơn vị đó trúng.
- Agent chưa chạy thì phần mềm dừng ngay ở gói đầu và nói rõ, không thử tiếp.
- Chrome đang bật mục hỏi chỗ lưu cho từng tệp thì phần mềm cũng dừng ở gói đầu, vì cả loạt sẽ là hàng chục hộp Lưu. Cách tắt ghi ở mục G.
- Xong hết thì nút đổi thành **Mở thư mục báo cáo**.

Câu báo cuối loạt ghi bao nhiêu gói có báo cáo đánh giá, bao nhiêu gói chỉ có quyết định, bao nhiêu gói trang kết quả chưa đăng tệp.

---

## E. Tệp nằm ở đâu, tên gì

**Thư mục:** `Tải xuống (Downloads) › GiaoSuCuiBap › HoSo`. Đường dẫn đầy đủ trên máy anh hiện trong hộp **Xem trên iPad**, có nút **Mở thư mục**.

**Tên tệp** mở đầu bằng mã thông báo mời thầu, phần sau là tên chủ đầu tư đặt, ví dụ `IB2600123456_BCDG goi 05.pdf`. Tải lại cùng gói thì ghi đè, không sinh thêm bản `(1)`.

**Bảng kê** `00 Danh sách báo cáo đã tải.xlsx` nằm cùng thư mục, viết lại sau mỗi lần tải. Mỗi gói một dòng: ngày tải, mã, tên gói, chủ đầu tư, đơn vị trúng, giá trúng, ngày có kết quả, tên các tệp, đường dẫn trang kết quả. Trên iPad mở bảng kê trước là biết tệp nào của gói nào.

Phần mềm chỉ tải, không đọc nội dung báo cáo.

---

## F. Xem trên iPad

Làm một lần, chọn một cách. Trong phần mềm, nút **Xem trên iPad** (ở dòng báo sau khi tải) cũng ghi lại ba cách này.

**Cách 1: iCloud Drive hoặc OneDrive.** Máy tính phải có iCloud cho Windows (cài từ Microsoft Store, đăng nhập Apple ID, bật iCloud Drive) hoặc OneDrive (Windows 10, 11 có sẵn).

1. Mở thư mục `dam-may`, bấm đúp `NOI-THU-MUC-DAM-MAY.bat`. Máy có cả hai dịch vụ thì gõ số để chọn.
2. Tập lệnh tạo thư mục `GiaoSuCuiBap-HoSo` trong thư mục đám mây, chuyển các tệp đã tải sang đó, và để lại ở chỗ cũ một lối tắt. Cùi Bắp vẫn tải như trước, tệp tự lên đám mây.
3. Trên iPad: ứng dụng **Tệp › iCloud Drive › GiaoSuCuiBap-HoSo**, hoặc ứng dụng OneDrive.

Tập lệnh không xoá tệp nào; tệp trùng tên thì giữ cả hai; chạy lại nhiều lần không sao. Muốn gỡ thì bấm đúp `GO-NOI-THU-MUC-DAM-MAY.bat`, tệp đã tải vẫn nằm trong thư mục đám mây. Các trường hợp khác (Chrome lưu tệp ở ổ khác, dùng Dropbox) ghi trong `dam-may/DOC-TRUOC.txt`.

**Cách 2: Google Drive.** Không cần tập lệnh. Cài Google Drive cho máy tính, đăng nhập. Trong phần cài đặt của nó, vào mục *Thư mục trên máy tính của bạn* (Folders from your computer), thêm thư mục `HoSo` ở trên, chọn *Đồng bộ hoá với Google Drive* (Sync with Google Drive). Trên iPad mở ứng dụng Drive, thư mục nằm ở mục *Máy tính* (Computers). Tên các mục em lấy từ kết quả tìm kiếm trang trợ giúp của Google (từ phiên làm việc này em không mở được chính trang đó), nên có thể khác đôi chút tuỳ phiên bản.

**Cách 3: không cài gì.** Trên máy tính mở drive.google.com, kéo các tệp trong thư mục `HoSo` vào. Mỗi lần tải thêm phải kéo lại.

---

## G. Khi không tải được

Dòng báo trong thẻ ghi lý do. Mấy câu hay gặp:

| Dòng báo | Việc cần làm |
|---|---|
| Không liên lạc được với phần mềm hỗ trợ e-GP trên máy (localhost:1234) … (NETWORK_FAILED) | Agent chưa chạy. Mở Agent rồi bấm lại. |
| Trang kết quả của IB… chưa có tệp quyết định hay báo cáo đánh giá nào: chủ đầu tư chưa đăng. | Không có gì để tải. Vài hôm sau thử lại. |
| e-GP chưa trả lời khi mở trang kết quả của IB… | e-GP chậm, hoặc trang đòi đăng nhập. Thử lại; hoặc bấm **Mở e-GP** trên thẻ, chờ trang hiện các tệp kết quả, rồi quay lại bấm nút lần nữa. |
| Phần mềm hỗ trợ e-GP trả về một trang báo lỗi thay cho tệp … | Agent không đưa tệp. Bấm **Tải lại báo cáo**. Vẫn vậy thì xem đoạn dưới. |
| Phần mềm hỗ trợ e-GP từ chối tệp này (SERVER_FORBIDDEN) | Như dòng trên. |
| Chrome bật hộp hỏi chỗ lưu cho từng tệp; dòng báo ghi "Chrome đang hỏi chỗ lưu cho từng tệp…" | Bấm **Lưu** trong hộp thì tệp vẫn về. Muốn khỏi bị hỏi: bấm **Mở cài đặt tải xuống** ngay trong dòng báo, tắt mục *Hỏi vị trí lưu từng tệp trước khi tải xuống*. Tải cả loạt chỉ chạy tiếp khi đã tắt mục này. |
| Đang khóa chỉnh sửa và tự động hóa … | Vào Cấu hình tắt chế độ chỉ xem. |

**Nếu Agent đang chạy, bấm tên tệp trên e-GP vẫn tải được, mà bấm trong Cùi Bắp thì không:** nghĩa là Agent thật không chịu đưa tệp cho Chrome theo đường em đã làm. Anh chụp dòng báo trong thẻ gửi em, kèm cụm chữ trong ngoặc ở cuối (ví dụ `SERVER_FORBIDDEN`). Khi đó còn đường thứ hai là cầu nối riêng của Cùi Bắp, cài một lần trên máy tính; em gửi bộ cài và phần mềm tự chuyển sang dùng nó.

---

## H. Thử kết nối Telegram

Anh nói đã cài Telegram nhưng chưa thử kết nối. Em không vào được Telegram của anh nên không thử thay được, và anh **đừng gửi Bot Token cho ai, kể cả cho em**. Anh thử bốn bước này trên máy tính, mất khoảng hai phút:

1. Mở **Cấu hình**, mục **Telegram**. Bấm **Kiểm tra đường tới Telegram**. Báo tới được thì sang bước 2. Báo "Mạng của máy này không tới được Telegram" là mạng đang chặn, không phải anh nhập sai: đổi sang 4G rồi bấm lại.
2. Chưa có bot thì trong Telegram mở **BotFather**, gõ `/newbot`, đặt tên, chép dòng Bot Token nó trả về. Dán vào ô rồi bấm **Nối Telegram**.
3. Mở bot vừa tạo trong Telegram, bấm **START**. Phần mềm tự nhận ra anh và gửi một tin chào. Nhận được tin chào là đã nối xong.
4. Tìm một lượt bất kỳ, bấm **Gửi Telegram** ở hàng nút phía trên danh sách. Điện thoại phải nhận được danh sách gói.

Muốn iPad cũng gửi được thì ở máy tính đã nối, bấm **Nối thêm máy khác** và làm theo tin bot gửi. Chi tiết hơn ở `HUONG-DAN-4.29.0.md`, mục B và G.

Bản này chưa gửi tệp báo cáo qua Telegram. Anh đã chọn thư mục đám mây nên em làm theo hướng đó. Muốn tệp tự vào Telegram thì em làm tiếp được, nhưng tiện ích phải xin thêm một quyền (đọc tệp từ Agent trên máy), nên em chờ anh nói.

---

## I. Ba phép thử nhờ anh làm trên máy thật

Chỗ nào khác với mô tả thì anh chụp màn hình gửi em.

1. **Tải một gói.** Agent đang chạy. Tìm một gói đã có kết quả mà anh biết là có báo cáo đánh giá, bấm **Báo cáo đánh giá**. Em cần biết: dòng báo trong thẻ ghi gì, trong thư mục `HoSo` có mấy tệp, mở tệp PDF có đọc được không.
2. **Tắt Agent rồi bấm lại** ở một gói khác. Phải ra dòng "Không liên lạc được với phần mềm hỗ trợ e-GP…". Dòng khác thì chép lại giúp em.
3. **Đưa lên iPad.** Làm một trong ba cách ở mục F, tải thêm một gói, rồi mở trên iPad xem tệp mới có lên không và mất bao lâu.

Em cũng chưa chạy tập lệnh `dam-may` trên máy có iCloud hay OneDrive thật; hệ thống kiểm tự động mới chạy nó trên Windows với thư mục giả lập.
