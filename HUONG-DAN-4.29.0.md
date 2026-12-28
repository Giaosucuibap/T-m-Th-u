# Hướng dẫn bản 4.29.0 — Tìm xong gửi Telegram, đến giờ tự tìm rồi nhắn

Bản này cho phần mềm nhắn vào Telegram của anh theo bốn cách:

1. Tìm xong, chạm **Gửi Telegram** là danh sách gói vào điện thoại.
2. Đặt giờ một lần, mỗi ngày phần mềm tự tìm và chỉ nhắn khi có gói mới, gói đổi hạn nộp hoặc vừa có kết quả.
3. Gói anh đang theo dõi có tin gì thì nhắn tin đó.
4. Anh nhắn cho bot "hồ chứa Lâm Đồng", máy tìm trên e-GP rồi trả lời ngay trong Telegram.

**Đọc trước khi dùng: mạng của anh có thể đang chặn Telegram.** Từ cuối tháng 5/2025 các nhà mạng trong nước chặn Telegram. Ứng dụng Telegram trên điện thoại có thể vẫn chạy nhờ proxy đặt trong ứng dụng, nhưng phần mềm này không đi theo proxy đó. Mục B có cách thử mất vài giây. Mạng chặn thì phần mềm nói rõ và giữ tin lại, có đường thì tự gửi.

Mới chạy thử **trong phòng thử**: nhân Safari cỡ iPad và iPhone, Chrome, với e-GP và Telegram giả lập. Mục H có bốn phép thử ngắn nhờ anh làm trên máy thật.

---

## A. Cập nhật

**iPad, iPhone.** Mở muasamcong, chạm dấu trang Cùi Bắp. Hộp **"Có bản mới 4.29.0"** hiện ra, anh bấm **Cập nhật ngay**. Dấu trang đã cài giữ nguyên.

**Máy tính.** Giải nén gói `GiaoSuCuiBap-4.29.0-may-tinh.zip`, chép thư mục `GiaoSuCuiBap` đè lên thư mục cũ, mở `chrome://extensions` rồi bấm mũi tên tròn ở ô Giáo Sư Cùi Bắp. Gói thầu, bộ săn, gói đang theo dõi và cấu hình đã lưu giữ nguyên.

---

## B. Nối Telegram, làm một lần

**Nên nối ở máy tính trước**, vì ở đó phần mềm tự nhận ra anh. Mở **Cấu hình**, mục **Telegram**, làm ba bước ghi sẵn ở đó:

1. Trong Telegram, mở **BotFather**, gõ `/newbot`, đặt tên. BotFather trả lại một dòng dài gọi là **Bot Token**, anh chép dòng đó, chép cả tin cũng được.
2. Dán vào ô rồi bấm **Nối Telegram**.
3. Mở bot vừa tạo, bấm **START**.

Phần mềm tự nhận ra anh, gửi một tin chào và bật luôn, không phải bấm Lưu.

- **Thử đường truyền trước:** nút **Kiểm tra đường tới Telegram** ở ngay đầu mục, chưa có bot vẫn thử được. Báo "Mạng của máy này không tới được Telegram" nghĩa là mạng đang dùng chặn, không phải anh nhập sai. Đổi sang mạng khác rồi bấm lại.
- **Đưa sang iPad:** iPad và máy tính là hai nơi riêng, nối ở máy nào thì máy đó gửi được. Ở máy tính đã nối, bấm **Nối thêm máy khác**, bot nhắn cho anh một dòng mã. Trên iPad mở tin đó, chạm dòng mã để chép, vào Cấu hình, mục Telegram, dán vào ô Bot Token rồi bấm **Nối Telegram**. Xong thì xoá tin có dòng mã.
- **Chỉ dùng iPad:** Safari có thể gửi được tin mà không cho phần mềm đọc câu trả lời của Telegram. Khi đó bấm Nối, phần mềm chỉ cách lấy thêm một con số gọi là Chat ID, dán vào là xong.
- **Muốn cả phòng cùng nhận:** thêm bot vào nhóm Telegram của phòng, mở **Điền tay, gửi thử**, bấm **Dò Chat ID**, chạm tên nhóm rồi bấm **Lưu cấu hình**. Nhóm nhận gói mới, tin gói đang theo dõi, bản tin sáng, nhắc hạn nộp.
- Bot Token như chìa khoá của bot. Đừng gửi cho ai, kể cả cho em. Lộ thì vào BotFather gõ `/revoke` để lấy cái mới.

---

## C. Tìm rồi gửi

Ở trang **Gợi ý**, tìm xong thì dưới hai khung Chưa mở, Đã mở có nút **Gửi Telegram**. Màn hình đang hiện gói nào thì gửi đúng gói đó: đang lọc "Chưa mở thầu, giá 5 đến 20 tỷ" thì chỉ gửi các gói ấy.

Mỗi gói trong tin ghi tên công trình, tên gói, tình trạng, hạn nộp còn mấy ngày, giá, nơi làm, chủ đầu tư, mã IB và PL. Gói đã có kết quả thì ghi ai trúng, giá bao nhiêu, giảm mấy phần trăm. Chạm tên gói là mở đúng gói đó trên e-GP.

Danh sách dài hơn 10 gói mỗi nhóm thì tin nêu 10 gói đầu, kèm tệp Excel có đủ.

**Chưa nối bot, hoặc mạng đang chặn** thì dưới nút hiện thêm **Chia sẻ danh sách** (máy tính: **Chép danh sách**). Trên iPad chạm vào đó rồi chọn Telegram hay Zalo trong bảng chia sẻ. Cách này đi bằng chính ứng dụng Telegram của anh nên ứng dụng còn chạy được là gửi được.

---

## D. Đến giờ tự tìm

Chạm **Tự tìm mỗi ngày** cạnh nút gửi, chọn giờ (được hai giờ một ngày), bấm **Đặt lịch**. Tỉnh, loại gói, khoảng giá lấy theo lượt vừa tìm.

- Các gói đang hiện coi như anh đã biết. Từ hôm sau chỉ nhắn khi có **gói mới mời thầu**, **gói sắp mời**, **đổi hạn nộp** (ghi cả hạn cũ lẫn hạn mới), **vừa có kết quả**, **huỷ thầu**. Không có gì mới thì im.
- Tích **Chỉ báo gói chưa mở thầu** nếu không cần biết kết quả.
- Xem, sửa giờ, xoá ở trang **Bộ săn**. Ở đó cũng tạo được bộ săn mới, chọn loại **Theo từ gợi ý**.

**Điều kiện để chạy đúng giờ:**

| Máy | Cần gì |
|---|---|
| Máy tính | Máy đang bật, Chrome đang chạy. Không cần mở cửa sổ phần mềm. Lỡ giờ thì chạy bù khi bật lại |
| iPad, iPhone | Cùi Bắp đang mở trên Safari **và** màn hình đang sáng. Khoá máy là dừng, mở lại thì chạy bù |

Muốn sáng nào cũng có tin thì đặt lịch ở máy tính công ty.

---

## E. Gói đang theo dõi tự báo

Ở khung **Đang theo dõi** của trang Gợi ý, tích **Tự kiểm tra mỗi ngày lúc** rồi chọn giờ. Đến giờ phần mềm hỏi lại e-GP từng gói và nhắn khi có thông báo mời thầu, đổi hạn nộp, mở thầu, có kết quả. Gói sắp hết hạn nộp cũng được nhắc.

---

## F. Nhắn cho bot để tìm

Bật **Nhận câu hỏi từ Telegram trên máy này** ở Cấu hình, mục Telegram, rồi bấm nút **Lưu cấu hình** vừa hiện ra ngay dưới đó. **Chỉ bật ở một máy**, nên là máy hay mở nhất. Hai máy cùng bật thì giành tin của nhau.

| Anh nhắn | Bot làm |
|---|---|
| `hồ chứa Lâm Đồng` | Tìm và trả lời 5 gói đầu, có nút xem tiếp |
| `kè dưới 20 tỷ` | Không ghi tỉnh thì tìm ở tỉnh anh chọn lần gần nhất, và nói rõ như vậy |
| `kè suối Đạ Hàm` | Có tên riêng thì tìm cả nước |
| Dán mã `IB…`, `PL…` hoặc dán cả tin Zalo | Tìm đúng gói đó |
| `/mo hồ chứa` | Chỉ gói chưa mở thầu |
| `/ketqua hồ chứa` | Chỉ gói đã có kết quả |
| `/theodoi`, `/homnay`, `/bosan` | Gói đang theo dõi · tin trong ngày · các lịch đang chạy |

Dưới câu trả lời có nút **🔔 1, 2, 3…** để theo dõi gói đó, **Tự báo mỗi ngày**, **Tệp Excel**.

- Bot chỉ trả lời anh và nhóm anh đã khai. Người khác tìm ra bot cũng không lấy được gì.
- Kết quả anh đang xem trên máy không bị thay. Anh bấm tìm trên máy thì câu hỏi của bot nhường, xong lại làm tiếp.
- Máy tắt lúc anh nhắn thì khi mở lại máy trả lời, trong vòng 12 tiếng.
- Trong nhóm của phòng thì gõ kèm lệnh: `/tim hồ chứa Lâm Đồng`.

---

## G. Không thấy tin

1. Mở **Cấu hình**, mục **Telegram**. Có khung vàng "Còn … tin chưa gửi được" thì đọc lý do ở đó, bấm **Gửi lại ngay**. Tin giữ tối đa hai ngày.
2. Mở **Nhật ký gửi gần đây** xem tin nào đã đi, tin nào hỏng vì sao.
3. Báo "Safari không cho đọc câu trả lời của Telegram": tin thường đã tới, anh mở Telegram xem.
4. Đến giờ tự tìm mà e-GP không trả lời thì phần mềm nhắn **"Bộ săn lỗi"** kèm lý do, chạy lại được thì nhắn tiếp một tin báo đã bình thường. Nhờ vậy, im lặng nghĩa là đã tìm và không có gì mới.

---

## H. Bốn phép thử nhờ anh làm trên máy thật

Em chưa có cách thử với Telegram thật, e-GP thật. Anh làm giúp, chỗ nào khác thì chụp màn hình gửi em:

1. Cấu hình → Telegram → **Kiểm tra đường tới Telegram**. Thử trên mạng công ty và trên 4G.
2. Nối ở máy tính, rồi bấm **Nối thêm máy khác** để đưa sang iPad. Cả hai lần điện thoại đều nhận được tin chào.
3. Tìm `hồ chứa` ở Lâm Đồng, chạm **Gửi Telegram**. So vài gói với e-GP: hạn nộp, giá, mã.
4. Ở máy tính, bật **Nhận câu hỏi từ Telegram**, nhắn `hồ chứa Lâm Đồng` từ điện thoại.

Phép thử 1 báo mạng chặn ở mọi nơi anh hay dùng thì chỉ còn gửi tay bằng **Chia sẻ danh sách**, phần tự nhắn không chạy được. Khi đó em làm thêm đường gửi qua **Zalo Bot**.
