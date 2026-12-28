# Hướng dẫn bản 4.33.0 — Gửi tệp báo cáo đánh giá vào Telegram

Bản này làm đúng điều anh nhắn ngày 27/12/2026: "có, bạn làm thêm gửi tệp báo cáo vào Telegram nhé". Máy tính tải báo cáo đánh giá như bản 4.32.0, rồi gửi luôn tệp vào Telegram của anh. Anh mở Telegram trên iPad là đọc được, không cần thư mục đám mây.

Có ba cách gửi:

1. Bấm **Gửi tệp Telegram** trên thẻ của gói đã tải.
2. Đánh dấu ô **Tải báo cáo xong thì gửi luôn tệp vào Telegram**. Từ đó tải gói nào là gửi gói đó, kể cả khi tải cả loạt.
3. Nhắn cho bot **/baocao** kèm mã IB của gói, hoặc bấm **📄** dưới một gói đã có kết quả. Máy tính đang bật sẽ tải rồi gửi.

**Vẫn phải có máy tính.** Tệp của e-GP chỉ lấy được qua phần mềm Agent chạy trên Windows, nên iPad không tự lấy được. Máy tính chỉ cần bật lúc tải và gửi; gửi xong tệp nằm trong Telegram, tắt máy vẫn đọc được.

**Phần nào đã thử, phần nào chưa.** Em đã thử trên trình duyệt Chromium thật với Agent giả và Telegram giả: tệp tới đúng chat, đúng tên, đúng nội dung, kèm chú thích. Em **chưa chạy với Agent thật và Telegram thật**. Hai điều em chưa dám nói chắc: Agent thật có chịu đưa tệp khi phần mềm đọc trực tiếp hay không, và mạng ở công ty anh có tới được Telegram hay không (nhiều nhà mạng trong nước đang chặn). Cuối tờ này có bốn phép thử ngắn nhờ anh làm.

---

## A. Cập nhật

**Máy tính.** Giải nén `GiaoSuCuiBap-4.33.0-may-tinh.zip`, chép thư mục `GiaoSuCuiBap` đè lên thư mục cũ, mở `chrome://extensions` rồi bấm mũi tên tròn ở ô Giáo Sư Cùi Bắp. Gói thầu, bộ săn, Telegram, các báo cáo đã tải và cấu hình giữ nguyên.

Bản này xin thêm **một quyền**: đọc tệp từ phần mềm Agent của e-GP trên chính máy đó (địa chỉ `localhost:1234`). Anh đã đồng ý việc này trước khi em làm. Quyền chỉ dùng để lấy tệp báo cáo rồi gửi vào Telegram, chi tiết ở mục I.

**iPad, iPhone.** Mở muasamcong, chạm dấu trang Cùi Bắp. Hộp **"Có bản mới 4.33.0"** hiện ra, anh bấm **Cập nhật ngay**.

---

## B. Hai điều kiện trước khi gửi

1. **Agent của e-GP đang chạy** trên máy tính, như khi tải (mục B của `HUONG-DAN-4.32.0.md`).
2. **Telegram đã nối**: mở **Cấu hình**, mục **Telegram**, làm ba bước. Chưa thử kết nối thì làm theo mục H của `HUONG-DAN-4.32.0.md`, mất khoảng hai phút.

Không cần bật công tắc gửi tự động của Telegram. Anh bấm gửi thì phần mềm gửi.

---

## C. Gửi tệp của một gói

1. Tìm gói đã có kết quả, bấm **Báo cáo đánh giá** trên thẻ để tải về máy như trước.
2. Tải xong, cạnh nút **Đã tải báo cáo** có thêm nút **Gửi tệp Telegram**. Bấm vào.
3. Dòng báo trong thẻ cho thấy đang tới đâu, ví dụ: *Đang gửi tệp 1/2 vào Telegram (12,4 MB): scan0012.pdf*.
4. Xong thì báo: *Đã gửi 2 tệp của IB… vào Telegram (14,1 MB).* Nút đổi thành **Đã gửi Telegram**.

Báo cáo đánh giá được gửi trước, quyết định phê duyệt gửi sau.

Muốn gửi lại một gói đã gửi: bấm **Đã gửi Telegram** hai lần. Lần đầu phần mềm chỉ nhắc đã gửi lúc nào, để lỡ tay bấm không thành gửi trùng. Bấm đúp liền tay thì lần bấm thứ hai bị bỏ qua: chờ chừng một giây rồi hãy bấm lần hai.

Trong lúc gửi anh làm việc khác được, kể cả đóng trang. Việc gửi chạy ở phần nền của tiện ích cho tới khi xong.

---

## D. Tải xong gửi luôn

Dưới hàng nút phía trên danh sách có ô **Tải báo cáo xong thì gửi luôn tệp vào Telegram**. Đánh dấu một lần, phần mềm nhớ cho các lần sau.

- Bấm **Báo cáo đánh giá** trên một thẻ: tải xong là gửi.
- Bấm **Tải báo cáo đánh giá (… gói)**: gói nào tải xong thì gửi gói đó, rồi mới sang gói sau. Hai mươi gói có thể mất mười lăm phút hoặc hơn, tuỳ tệp nặng nhẹ. Bấm nút lần nữa để dừng.
- Giữa chừng mà Telegram không tới được thì phần mềm thôi gửi, các gói còn lại vẫn tải về máy. Câu tổng kết ghi rõ bao nhiêu gói đã gửi, bao nhiêu gói mới chỉ tải.

Chưa nối Telegram mà đánh dấu ô này thì phần mềm vẫn nhớ, và nói là chưa gửi được vì chưa nối.

---

## E. Nhắn cho bot khi anh không ngồi ở máy tính

Cách này dùng khi máy tính ở công ty đang bật và đang mở Chrome. Ở máy tính, mở **Cấu hình**, mục **Telegram**, bật **Nhận câu hỏi từ Telegram** (chỉ bật ở một máy).

- Nhắn cho bot: `/baocao IB2600123456` (thay bằng mã thông báo mời thầu của gói). Viết thường cũng được: *báo cáo đánh giá IB2600123456*.
- Hoặc tìm bằng `/ketqua hồ chứa`, rồi bấm **📄** kèm số của gói trong danh sách bot trả về.

Máy tính tìm gói, tải tệp về thư mục HoSo, gửi tệp vào đúng cuộc trò chuyện đó, rồi báo: *✅ Đã gửi 2 tệp của IB… vào Telegram*. Tệp nặng thì mất vài phút.

Trên iPad, chạm **Báo cáo đánh giá** ở thẻ gói thì dòng báo có sẵn lệnh `/baocao IB…` của đúng gói đó và nút **Chép lệnh**. Chép rồi dán vào khung chat với bot.

Máy tính tắt, hoặc Chrome đóng, thì bot không trả lời được ngay; lệnh gửi trong vòng 12 giờ sẽ được làm khi máy mở lại.

---

## F. Tệp trong Telegram trông thế nào

Mỗi tệp đi kèm bốn dòng chú thích:

```
📄 Báo cáo đánh giá · IB2600123456 · tệp 1/2
Sửa chữa, nâng cấp hồ chứa nước …
Chủ đầu tư: Ban Quản lý dự án …
Trúng thầu: Công ty …, 12,35 tỷ
```

Tên tệp mở đầu bằng mã IB. Về sau muốn tìm lại, gõ mã IB hoặc tên công trình vào ô tìm kiếm của cuộc trò chuyện với bot.

Trên iPad chạm vào tệp là mở. Muốn giữ lâu dài thì chạm nút chia sẻ, chọn **Lưu vào Tệp**.

---

## G. Giới hạn cần biết

- **Tệp trên 49 MB không gửi được.** Telegram chỉ nhận tệp tới 50 MB, phần mềm dừng ở 49 MB cho chắc lọt. Gặp tệp như vậy phần mềm bỏ qua tệp đó, gửi các tệp còn lại, và ghi rõ tệp nào nặng bao nhiêu. Tệp đó xem trong thư mục HoSo trên máy tính, hoặc qua thư mục đám mây như bản 4.32.0.
- **Tệp nặng thì lâu.** Một tệp 20 MB trên đường lên 5 Mbps mất chừng nửa phút. Phần mềm chờ mỗi tệp từ hai tới mười phút, tuỳ tệp nặng nhẹ.
- **Mỗi tệp bị lấy từ e-GP hai lần:** một lần Chrome tải về đĩa, một lần phần mềm đọc để gửi. Chrome không cho tiện ích đọc lại tệp nó vừa tải, nên phải vậy.
- **Tệp đi qua máy chủ của Telegram**, vào bot của anh và cuộc trò chuyện anh đã khai. Báo cáo đánh giá là tài liệu chủ đầu tư đã đăng công khai trên e-GP.

---

## H. Khi không gửi được

Dòng báo trong thẻ ghi lý do.

| Dòng báo | Việc cần làm |
|---|---|
| Chưa nối Telegram. Mở Cấu hình, mục Telegram… | Bấm **Nối Telegram** ngay trong dòng báo, làm ba bước. |
| Mạng của máy này không tới được Telegram. | Mạng đang chặn Telegram. Bấm **Kiểm tra đường tới Telegram**; đổi sang mạng khác (4G) rồi bấm **Gửi tệp Telegram** lại. Tệp đã tải vẫn nằm trên máy. |
| Không liên lạc được với phần mềm hỗ trợ e-GP trên máy (localhost:1234) … | Agent chưa chạy. Mở Agent rồi bấm lại. |
| “tên tệp”: Tệp nặng … MB, quá mức 50 MB mà Telegram nhận. | Xem tệp đó trong thư mục HoSo hoặc qua thư mục đám mây. Các tệp khác của gói đã gửi. |
| Phần mềm hỗ trợ e-GP từ chối tệp này (HTTP 403)… hoặc …trả về một trang báo lỗi thay cho tệp… hoặc …không đưa tệp mà chỉ sang một địa chỉ khác… | Agent thật không chịu đưa tệp cho phần mềm đọc. Chụp dòng báo gửi em (xem đoạn dưới). |
| Gửi tệp chưa xong sau … giây: đường truyền lên Telegram chậm… | Thử lại lúc mạng khá hơn; tệp nặng quá thì xem qua thư mục đám mây. |
| Không rõ kết quả gửi Telegram: phần mềm vừa khởi động lại giữa chừng. | Mở Telegram xem tệp đã tới chưa; chưa thì bấm gửi lại. |
| Đang khóa chỉnh sửa và tự động hóa … | Vào Cấu hình tắt chế độ chỉ xem. |

**Nếu tải về máy được mà gửi Telegram thì Agent từ chối:** nghĩa là Agent thật phân biệt lượt tải của Chrome với lượt đọc của phần mềm. Anh chụp dòng báo gửi em. Khi đó em đổi sang cách khác: để cầu nối riêng của Cùi Bắp (cài một lần trên máy tính) đọc tệp đã tải trên đĩa rồi gửi.

---

## I. Quyền mới và việc giữ kín

- Tiện ích có thêm quyền với đúng một địa chỉ: `http://localhost:1234`, là phần mềm Agent trên chính máy anh. Không phải một trang web nào.
- Phần mềm chỉ gọi đúng một đường dẫn của Agent, cũng là đường dẫn trang e-GP vẫn gọi khi anh bấm tên tệp. Không đăng nhập thay anh, không dùng chữ ký số, không gọi máy chủ e-GP để lấy tệp.
- Phần mềm chỉ đọc tệp khi anh bấm **Gửi tệp Telegram**, đã đánh dấu ô gửi luôn, hoặc tự nhắn lệnh cho bot.
- Nội dung tệp chỉ nằm trong bộ nhớ trong lúc gửi, không lưu vào kho của tiện ích.
- Bot chỉ nghe lệnh từ cuộc trò chuyện riêng và nhóm anh đã khai trong Cấu hình. Người lạ nhắn cho bot thì bị bỏ qua.

---

## J. Bốn phép thử nhờ anh làm trên máy thật

Chỗ nào khác với mô tả thì anh chụp màn hình gửi em.

1. **Gửi một gói.** Agent đang chạy, Telegram đã nối. Tải một gói có báo cáo đánh giá rồi bấm **Gửi tệp Telegram**. Em cần biết: dòng báo trong thẻ ghi gì, Telegram nhận mấy tệp, mở tệp trên iPad có đọc được không.
2. **Tải xong gửi luôn.** Đánh dấu ô gửi luôn, bấm **Báo cáo đánh giá** ở một gói khác. Tệp có tự vào Telegram không.
3. **Tải cả loạt ba đến năm gói** khi ô đó đang được đánh dấu. Câu tổng kết ghi gì, Telegram nhận đủ tệp của từng gói không.
4. **Nhắn cho bot từ iPad** khi máy tính đang bật và đã bật Nhận câu hỏi từ Telegram: gửi `/baocao` kèm mã IB của một gói đã có kết quả. Bot trả lời gì, tệp có tới không.

Nếu phép thử 1 hỏng ngay từ bước tải thì làm trước ba phép thử ở mục I của `HUONG-DAN-4.32.0.md`.
