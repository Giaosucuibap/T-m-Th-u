# Hướng dẫn bản 4.25.0 / 4.25.1 — Mở nhanh hơn và ít chạm hơn trên iPad; thẻ Kho gói gọn; logo đặt sẵn (chờ anh xác nhận)

> **Bản đang phát hành là 4.25.1.** Nó là 4.25.0 cộng một bản sửa cho *lần mở đầu tiên trên một máy mới* — lỗi do máy
> dựng tự động bắt được ngay sau khi 4.25.0 lên kênh (mục N). Máy của anh đã cài từ trước nên không gặp lỗi đó; mọi chỗ
> trong tệp này ghi "từ 4.25.0" đều đúng với 4.25.1. Trên máy tính, 4.25.0 và 4.25.1 giống nhau về chức năng.

Bản này làm theo ba quyết định anh đưa ngày 30/11/2026:

1. **Logo công ty** — anh trả lời "để logo cho mình nhé". Em làm xong cơ chế *logo đặt sẵn trong gói cài*, nhưng
   **chưa đưa logo của anh vào kho** vì còn một điều phải hỏi lại (mục I).
2. **Làm ý 8, 9, 10** trong mười ý tưởng của báo cáo 4.24.0: tự mở khi vào muasamcong, mở từ bản lưu sẵn trong
   máy, và app thật.
3. **Thu gọn Kho gói trên máy tính** như trang Tìm gói.

**Cái gì có ngay, cái gì cần anh làm thêm một lần:**

| Việc | Có ngay sau khi cập nhật | Cần anh làm một lần |
|---|---|---|
| Logo công ty có sẵn ở mọi máy (không phải nạp từng máy) | Cơ chế đã có, **chưa bật** | Anh xác nhận một chữ (mục I) |
| Thẻ Kho gói gọn trên máy tính | Có | — |
| Phần mềm tự kiểm bản mới ở nền | Có | — |
| Sửa lỗi "Cùi Bắp đứng mãi ở màn chờ sau khi chuyển trang" (mục K) | Có | — |
| Sửa lỗi "bấm đổi bản mà trang không tự tải lại" (mục K) | Có | — |
| Sửa lỗi "máy mới cài: trang Bắt đầu sử dụng chen ngang" (mục N, bản 4.25.1) | Có | — |
| **Ý 9** — mở ngay từ bản lưu sẵn, không chờ GitHub | — | Đổi mã của dấu trang, 2 phút (mục C) |
| **Ý 8** — mở muasamcong là Cùi Bắp có mặt, không chạm dấu trang | — | Cài ứng dụng Userscripts, 5 phút (mục D) |
| **Ý 10** — app Cùi Bắp trên Màn hình chính | — | Tài khoản Apple Developer, 99 USD/năm (mục F) |

**Em khuyên thứ tự:** cập nhật (mục A) → đổi dấu trang đời 2 (mục C, không cài gì thêm) → nếu muốn bỏ hẳn cú chạm
thì làm mục D. Mục F để sau cùng: nó tốn tiền và là phần em kiểm được ít nhất.

---

## A. Cập nhật

**iPad / iPhone (30 giây).** Không phải cài lại gì. Mở muasamcong, chạm dấu trang như mọi ngày → hộp **"Có bản mới
4.25.1"** → **Cập nhật ngay**. Bấm **Để sau** thì bản anh đang dùng chạy tiếp. Muốn quay về sau khi đã cập nhật:
**Tuỳ chọn → Phiên bản → Quay về bản …** (nút ghi số bản trước của máy anh, ví dụ 4.24.1) — từ bản này nút đó tự tải
lại trang (xem mục K). Dữ liệu giữ nguyên.

**Máy tính.** Giải nén gói mới, chép thư mục `GiaoSuCuiBap` đè lên thư mục cũ, mở `chrome://extensions`, bấm nút
tải lại (mũi tên tròn) ở ô Giáo Sư Cùi Bắp. Dữ liệu và cấu hình giữ nguyên.

---

## B. Bốn cách mở Cùi Bắp trên iPad

| Cách mở | Mỗi lần dùng anh làm gì | Cài một lần | Phần mềm lấy từ đâu khi mở | Đã kiểm tới đâu |
|---|---|---|---|---|
| **Dấu trang đời 1** (anh đang dùng) | mở muasamcong → chạm dấu trang | đã có | tải lại cả tệp (khoảng 1 MB) từ GitHub **mỗi lần chạm** | chạy trên iPad thật của anh |
| **Dấu trang đời 2** | mở muasamcong → chạm dấu trang | sửa dấu trang, 2 phút | **bản lưu sẵn trong máy** | phòng thử: nhân Safari trên Linux |
| **Bản tự mở** | mở muasamcong — hết | cài Userscripts + một tệp, 5 phút | bản lưu sẵn trong máy | phòng thử, bằng trình giả lập cách Userscripts chạy mã; **chưa** thử với ứng dụng Userscripts thật |
| **App** | chạm biểu tượng app | TestFlight | bản kèm theo app, rồi bản lưu sẵn | máy mô phỏng iPad của Apple (iPadOS 26.2), chạy tự động trên máy dựng; **chưa** lên iPad thật |

Cả bốn cách chạy **cùng một phần mềm, cùng dữ liệu** (trừ app — app có vùng lưu riêng, xem mục F). Đổi cách mở
không mất gì; dấu trang đời 1 vẫn chạy như cũ nếu anh không muốn đổi.

---

## C. Đổi sang dấu trang đời 2 (2 phút, làm một lần)

**Khác gì.** Dấu trang đời 1 mỗi lần chạm đều tải lại cả phần mềm từ GitHub rồi mới chạy — mạng tới GitHub chậm
thì anh ngồi chờ, dù bản cần dùng đã nằm sẵn trong máy. Dấu trang đời 2 chạy **ngay** bản đã lưu trong máy; việc
hỏi GitHub có bản mới không do phần mềm tự làm ở nền, **sau** khi đã mở xong (mục G).

**Cách đổi:**

1. Mở Cùi Bắp như mọi ngày (đã cập nhật lên 4.25.0).
2. **Tuỳ chọn → Mở nhanh hơn → Chép mã dấu trang đời 2.**
3. Mở cột **Dấu trang** của Safari → nhấn giữ dấu trang **Cùi Bắp** → **Sửa** → xoá hết ô địa chỉ → nhấn giữ →
   **Dán** → **Xong**.

Xong. Lần chạm sau, mục *Mở nhanh hơn* ghi "Anh đang dùng dấu trang đời 2". Mã đời 2 cũng nằm ở trang cài đặt em
gửi kèm và trong kho, tệp `safari/dist/dau-trang-2.txt`.

**Nếu đời 2 trục trặc:** dán lại mã đời 1 (tệp `safari/dist/dau-trang.txt`, cũng có ở trang cài đặt) theo đúng
cách trên. Hai đời dùng chung dữ liệu; đổi qua lại không mất gì.

**Số đo trong phòng thử** (nhân Safari trên Linux, e-GP và GitHub giả lập; thời gian từ lúc chạm tới lúc dùng được,
từ lần mở thứ hai trở đi):

| Mạng tới GitHub | Dấu trang đời 1 | Dấu trang đời 2 |
|---|---|---|
| Rất nhanh (mạng nội bộ) | 0,36 s | 0,31 s |
| Wi-Fi thường (GitHub trả lời sau 0,35 s) | 0,71 s | 0,32 s |
| 4G yếu (trễ 0,8 s, 1,5 Mbit/s) | 6,72 s | 0,33 s |
| GitHub nghẽn, máy đã có bản lưu sẵn | sau 75 s vẫn chưa mở (bài đo dừng chờ ở đó) | 0,33 s |
| GitHub nghẽn, máy chưa có gì | sau 75 s vẫn chưa mở, chưa báo gì | **báo lỗi rõ ràng sau 45 s** |

Lần mở **đầu tiên** trên một máy mới thì hai đời như nhau — đều phải tải tệp về: 0,6 s · 1,0 s · 7,0 s ở ba kiểu
mạng đầu của bảng. Mỗi số là trung vị của ba lượt đo; hai dòng "nghẽn" đo một lượt.

**Đọc bảng này cho đúng:** đây là số của phòng thử, không phải của iPad anh. Trong phòng thử, trình duyệt tải lại cả
1 MB ở mỗi lần chạm đời 1; Safari thật có thể chỉ hỏi "tệp có đổi không" rồi dùng bản nó đã nhớ, khi đó đời 1 trên
máy anh nhanh hơn số trong bảng. Phần lợi **chắc chắn** của đời 2 nằm ở mấy dòng mạng xấu: máy đã có bản lưu sẵn
thì GitHub chậm hay không trả lời anh vẫn vào được phần mềm ngay; máy chưa có gì thì ít nhất được báo lỗi rõ ràng,
không phải ngồi chờ mà không biết tới bao giờ.

---

## D. Bản tự mở — mở trang muasamcong là Cùi Bắp có mặt (5 phút, làm một lần)

Safari không cho một trang web tự chạy phần mềm của bên khác; muốn bỏ cú chạm dấu trang phải có một **tiện ích mở
rộng** của Safari làm việc đó. Em dùng ứng dụng **Userscripts** — mã nguồn mở, có trên App Store, chuyên chạy các
đoạn mã nhỏ của người dùng trên những trang họ chọn. Đoạn mã của mình (`cuibap.user.js`, khoảng 9 KB) chỉ làm
ba việc: đặt một nút nổi, tự mở Cùi Bắp, rồi giao hết cho bộ nạp của dấu trang đời 2. Nó không gửi gì đi đâu.

**Cài:**

1. **App Store** → tìm **Userscripts** (tác giả Justin Wasack) → cài. Theo em biết ứng dụng này miễn phí; anh nhìn
   lại nút *Nhận* khi cài.
2. Mở ứng dụng Userscripts một lần rồi đóng lại. (Nếu nó hiện nút **Set Userscripts Directory** thì bấm và chọn một
   thư mục bất kỳ trong ứng dụng Tệp; bản mới tự đặt sẵn.)
3. **Cài đặt** của iPad → **Ứng dụng** → **Safari** → **Tiện ích mở rộng** → **Userscripts** → bật.
4. Mở Safari, vào trang cài đặt em gửi kèm và chạm **Mở tệp bản tự mở** (hoặc gõ địa chỉ ở cuối mục này). Trang
   hiện ra toàn chữ mã — đúng rồi.
5. Chạm **nút tiện ích mở rộng** trên thanh địa chỉ (iPad: biểu tượng mảnh ghép; iPhone: nút ở đầu thanh địa chỉ)
   → **Userscripts**. Safari hỏi quyền thì chọn cho phép. Cửa sổ nhỏ của Userscripts hiện lời mời cài đoạn mã
   **Giao Su Cui Bap** → bấm cài.
6. Mở trang muasamcong. Nếu Safari hỏi có cho Userscripts chạy trên trang này không: chọn **Luôn cho phép trên
   trang web này**.
7. Tải lại trang. Cùi Bắp tự mở; góc dưới bên trái trang có nút **Cùi Bắp** (mang logo công ty nếu máy đã nạp logo).

Địa chỉ tệp:
`https://raw.githubusercontent.com/Giaosucuibap/T-m-Th-u/claude/procurement-search-extension-au3o5u/safari/dist/cuibap.user.js`

**Dùng:**

- Bấm **Ẩn** trên thanh của Cùi Bắp để dùng trang muasamcong như thường → chạm nút nổi **Cùi Bắp** để quay lại.
  Trong tab đã bấm Ẩn, phần mềm không tự bật lại khi anh chuyển trang.
- Mở một gói thầu ra **tab mới**: tab mới không giành quyền của tab đang chạy; nó chỉ hiện nút nổi.
- Không muốn tự mở nữa: **Tuỳ chọn → Khi mở trang muasamcong → Chỉ hiện nút Cùi Bắp**.
- Gỡ hẳn: mở ứng dụng Userscripts (hoặc cửa sổ nhỏ của nó trong Safari), tắt hoặc xoá đoạn mã. Dấu trang vẫn dùng
  được như trước.

**Về quyền của Userscripts.** Tài liệu của ứng dụng khuyên "luôn cho phép trên mọi trang web". Anh **không cần**
cho rộng như vậy: đoạn mã của mình chỉ chạy trên muasamcong. Cho phép ở trang muasamcong (bước 6) và ở trang
`raw.githubusercontent.com` lúc cài (bước 5) là đủ.

**Em chưa kiểm được gì ở mục này trên máy thật.** Ứng dụng Userscripts chỉ chạy trên máy Apple. Em thử đoạn mã bằng
một trình giả lập cách Userscripts chạy mã — chạy ở đầu trang, kể cả trường hợp mã bị đẩy sang "thế giới riêng" của
tiện ích — trong nhân Safari trên Linux. Các bước 3–6 em viết theo tài liệu của ứng dụng; **tên nút trên máy anh có
thể khác**. Nếu bước nào không khớp, anh chụp màn hình gửi em.

---

## E. Biểu tượng Cùi Bắp trên Màn hình chính (tuỳ chọn; cần mục D)

Dùng ứng dụng **Phím tắt** có sẵn của Apple:

1. Mở **Phím tắt** → dấu **+** → **Thêm tác vụ** → tìm **Mở URL** → dán địa chỉ:
   `https://muasamcong.mof.gov.vn/vi/web/guest/contractor-selection?render=search#cuibap`
2. Chạm tên phím tắt ở trên cùng → **Đổi tên** thành `Cùi Bắp` → **Thêm vào Màn hình chính**.
3. Chạm ô biểu tượng → **Chọn ảnh** → chọn ảnh biểu tượng em gửi kèm (lưu ảnh đó vào Ảnh trước) → **Thêm**.

Chạm biểu tượng: Safari mở trang muasamcong, bản tự mở thấy đuôi `#cuibap` và mở Cùi Bắp ngay — kể cả khi anh
đang để "Chỉ hiện nút".

Chưa cài mục D thì biểu tượng này chỉ mở trang muasamcong; anh vẫn phải chạm dấu trang.

**Đừng dùng** lệnh *Thêm vào Màn hình chính* của chính Safari cho trang muasamcong: trên iPadOS mới, trang thêm
kiểu đó mở thành một "ứng dụng web" có vùng lưu riêng — dữ liệu Cùi Bắp của anh sẽ không có ở đó. (Điều này em rút
ra từ tài liệu của Apple, chưa thử trên máy.)

---

## F. App Cùi Bắp trên iPad và iPhone (ý 10)

**Đã có gì.** Thư mục `ios-app/` trong kho là một app gốc viết bằng Swift. Nó mở trang muasamcong trong một khung
trình duyệt của hệ điều hành (cùng nhân với Safari) rồi chạy **đúng phần mềm của bản Safari** — không có bản thứ
hai để bảo trì, tính năng nào có trên Safari thì app có. App mang sẵn một bản phần mềm nên lần mở đầu không cần
GitHub; không có thanh địa chỉ và thanh tab nên phần mềm dùng trọn màn hình.

**Đã kiểm tới đâu.** Mỗi lần mã thay đổi, máy dựng tự động của GitHub (macOS, Xcode 16.4) dựng app từ mã nguồn — mã
Swift biên dịch không một cảnh báo — rồi chạy nó trên **máy mô phỏng iPad Pro 13 inch, iPadOS 26.2** với trang
muasamcong giả lập. Đây là bộ máy trình duyệt thật của iOS, không phải bản trên Linux. Kết quả 5/5 phép kiểm:

- Lần mở đầu, máy trống và GitHub bị chặn: app tự mở bằng bản phần mềm kèm theo, tìm "Lâm Đồng · Xây lắp" ra đúng
  137 gói · khớp 115.
- Tắt hẳn app rồi mở lại: chạy từ bản đã lưu trong máy, dữ liệu còn nguyên.
- Bấm Ẩn thì có nút nổi **Cùi Bắp** để quay lại.
- Không yêu cầu nào đi ra ngoài trang muasamcong giả lập.

(Riêng việc "đang Ẩn mà chuyển trang muasamcong thì phần mềm không tự phủ lên, để anh đăng nhập hay tải hồ sơ được" em
thử trong nhân Safari trên Linux, chưa thử trên máy mô phỏng.)

Số đo trên máy mô phỏng, tính từ lúc phần mềm bắt đầu chạy (hai lượt chạy gần nhất, mỗi lượt mở app hai lần): giao
diện lên sau 0,6–0,8 giây, nối xong trang e-GP sau 1,2–1,7 giây; lần mở đầu và lần mở lại không khác nhau rõ. Một
lượt chạy trước đó chậm hơn (1,3 và 2,0 giây) — máy dựng dùng chung nên số dao động. Máy thật sẽ khác.

Hai lượt chạy đầu tiên hỏng — không phải do app mà do **chứng chỉ thử của chính bài thử** (công cụ tạo chứng chỉ trên
máy Mac đời cũ sinh ra chứng chỉ sai chuẩn; nhật ký có dòng đối chứng xác nhận). Từ khi sửa, các lượt chạy đều đạt.

**Còn thiếu gì để lên iPad của anh:** một tài khoản **Apple Developer Program — 99 USD mỗi năm**. Em không đăng ký
hộ được: Apple đòi chính chủ xác minh danh tính và thanh toán. Có tài khoản rồi thì anh nhập bốn mã vào phần *Secrets*
của kho GitHub và bấm chạy một quy trình có sẵn; app sẽ lên **TestFlight** (ứng dụng thử nghiệm của Apple) và anh cài
từ đó. Từng bước ở `ios-app/README.md`, mục "Đưa lên iPad thật qua TestFlight".

**Ba điều nên biết trước khi trả tiền** (theo tài liệu của Apple em nắm được — anh xem lại trên trang của Apple lúc
đăng ký, chính sách có thể đã đổi):

- Bản dựng trên TestFlight **hết hạn sau 90 ngày**: mỗi quý phải bấm chạy lại quy trình một lần.
- Dùng trong nhóm (tối đa 100 người do anh thêm) thì không qua xét duyệt. Đưa lên **App Store** cho mọi người tải
  thì Apple xét duyệt, và một app bọc quanh trang web của cơ quan nhà nước **nhiều khả năng bị từ chối**. Em khuyên
  chỉ dùng TestFlight.
- Quy trình đưa lên TestFlight **chưa chạy thật lần nào** vì chưa có tài khoản để thử. Lần đầu có thể vướng ở khâu
  ký; nếu vướng, em đọc nhật ký và sửa.

**Dữ liệu của app tách khỏi Safari.** Chuyển sang app: ở Safari vào **Kho gói → Sao lưu dữ liệu an toàn**, rồi trong
app vào **Cấu hình → Khôi phục và xóa dữ liệu → Nhập backup**.

**Ý kiến của em:** với một người dùng trên một, hai chiếc iPad, **mục C + mục D cho gần hết cái lợi của app mà không
tốn tiền**. App đáng làm khi anh muốn phát cho nhiều người trong công ty, hoặc khi cách dùng trong Safari gặp giới
hạn mà em không gỡ được.

---

## G. Phần mềm tự kiểm bản mới thế nào

Trước đây việc kiểm bản mới nằm ở dấu trang: mỗi lần chạm là một lần tải. Từ 4.25.0 **phần mềm tự làm, ở nền**:

- 8 giây sau khi mở, rồi 6 giờ một lần, nó đọc một tệp nhỏ trên kho (khoảng 1,3 KB) ghi số bản mới nhất.
- Chỉ khi có bản khác nó mới tải phần mềm về. Tệp tải về phải **đúng số bản, đúng kích thước, đúng mã băm** ghi
  trong tệp nhỏ kia **và** Safari của máy phải đọc được — đủ bốn điều mới được cất vào máy.
- Cất xong nó hiện lời nhắc **"Có bản mới"** với hai nút **Cập nhật** / **Để sau**. Phần mềm **không bao giờ tự đổi
  bản đang dùng**.
- **Tuỳ chọn → Phiên bản** có dòng "Kiểm lúc …" và nút **Kiểm tra bản mới** để hỏi ngay.

Với dấu trang đời 1 mọi thứ vẫn như cũ (dấu trang tải bản mới khi chạm); phần kiểm ở nền chỉ làm thêm việc báo
sớm.

---

## H. Kho gói trên máy tính — thẻ thu gọn

Ở mật độ **Gọn** (mặc định; nút mật độ ở góc trên), mỗi thẻ trong Kho gói còn: nhãn trạng thái · mã · hạn đóng thầu,
tên gói, giá · chủ đầu tư · địa điểm, và một hàng ba nút **Chi tiết và quyết định**, **Hồ sơ quyết định · E-HSMT**,
**Theo dõi**. Bấm **Chi tiết và quyết định** thì thẻ đó mở đủ như trước (ghi chú, phân công, quyết định, checklist).
Chọn **Thoáng** thì mọi thẻ đầy đủ như bản cũ.

| Cửa sổ (Chromium với tiện ích thật, e-GP giả lập, 60 gói trong kho) | 4.24.1 | 4.25.0 · Gọn |
|---|---|---|
| 1366×768 — chiều cao thẻ (trung vị) | 433 px | **185 px** |
| 1366×768 — thẻ mỗi màn hình | 1,6 | **3,6** |
| 1280×720 — thẻ mỗi màn hình | 1,5 | **3,4** |
| 1920×1080 — thẻ mỗi màn hình | (không đo) | **5,2** |

Trên iPad bố cục Kho gói giữ nguyên.

---

## I. Logo công ty đặt sẵn — đã làm xong cơ chế, chờ anh xác nhận một chữ

**Cái đã có trong 4.25.0.** Gói cài nay *có thể* mang sẵn logo và tên một công ty. Khi gói mang sẵn:

- Máy nào cài cũng thấy logo ngay — đầu thanh điều hướng, trang chủ, cửa sổ bật lên, đầu bản in / PDF; trên iPad có
  thêm màn chờ lúc mở, thanh trên cùng và nút nổi của bản tự mở. Không phải nạp ở từng máy.
- Máy đã tự nạp logo thì **vẫn dùng logo của máy đó**.
- Ai không muốn thấy logo đặt sẵn: **Cấu hình → Logo và tên công ty → Không hiện logo công ty**, hoặc nạp logo của
  họ. Lấy lại: **Hiện lại logo đặt sẵn**.

Em đã thử trọn cơ chế này bằng một công ty giả định ("Công ty TNHH Xây lắp An Bình"), và đã diễn tập tại chỗ với logo
thật của anh để chắc mọi bài thử vẫn đạt (146 bước của bộ thử đầu-cuối: 145 đạt; bước còn lại hỏng vì chính bài thử đọc sai
phần tử khi có logo — em sửa bài thử, phần mềm không phải sửa).

**Cái em CHƯA làm: đưa logo thật của anh vào kho.** Câu "để logo cho mình nhé" em đọc được theo hai nghĩa:

- **(A)** đặt sẵn logo công ty anh vào mọi bản — bạn bè anh dùng bản này cũng thấy logo và tên công ty anh;
- **(B)** phần logo cứ để anh tự lo — mỗi máy tự nạp như hiện nay.

Lượt trước em nói sẽ làm theo (A). Đến lúc làm em dừng lại, vì đây là việc **không rút lại được**: kho mã của anh công
khai; tệp logo một khi đã đưa lên thì nằm mãi trong lịch sử của kho và trong tệp phần mềm ai có đường dẫn cũng tải
được. Làm sai ý anh ở chỗ này thì không sửa được; chờ thêm một câu trả lời thì không mất gì.

Nói cho đủ: **tên** công ty anh thì đã có trong vài tệp báo cáo cũ của kho từ bản 4.18.0 (phần "người đặt hàng" và
mấy câu nhận xét). Cái chưa có trong kho là **tệp logo**, và việc mọi bản cài — kể cả của người ngoài công ty — tự
hiện logo và tên đó trên giao diện, trên bản in.

**Anh chỉ cần nhắn "A" hoặc "B".** Nếu là A, em chạy một lệnh, thử lại toàn bộ và phát hành một bản nhỏ (4.25.2) —
khoảng một giờ. Trong lúc chờ, iPad và máy tính của anh vẫn dùng logo anh đã tự nạp, không có gì thay đổi.

---

## J. Đã kiểm thế nào

Mọi thứ dưới đây chạy với trang muasamcong và GitHub **giả lập** — không yêu cầu nào ra Internet thật.

| Bộ kiểm | Chạy ở đâu | Kết quả |
|---|---|---|
| Bài thử đơn vị | Linux (bốn múi giờ), Windows, và tại chỗ | 1.099 bài: 1.087 đạt, 0 hỏng; 12 bài chỉ chạy trên Windows (máy Windows của CI chạy đủ) |
| Đầu-cuối bản Safari | nhân Safari trên Linux, cỡ iPad 1024×1366 và iPhone 390×844 | 32 kịch bản, **166 / 166 bước** |
| — nâng cấp từ đúng tệp đã phát hành | 4.21.0, 4.22.0, 4.23.0, 4.24.0, 4.24.1 và **4.25.0 (bản vừa bị 4.25.1 thay)** | hỏi trước · để sau · cập nhật · quay về bản cũ — nay tải lại trang thật |
| — mười kịch bản mới | dấu trang đời 2, cập nhật ngầm, bản tự mở (hai kịch bản), phần web của app, logo đặt sẵn, kho không bị đông lạnh, nâng cấp từ 4.24.1, nâng cấp từ 4.25.0, lần mở đầu tiên trên máy mới | đạt |
| Bảng đọc được | cỡ iPad Pro 13 inch và iPhone, dữ liệu giống thật | 31 / 31 phép kiểm, 100 lượt đo bảng, 0 vi phạm |
| Bản máy tính | Chromium với tiện ích thật | bộ "e-GP khó tính" đạt; thẻ thu gọn 11 / 11 |
| App iOS | máy mô phỏng iPad Pro 13 inch, iPadOS 26.2 | 5 / 5 |
| Diễn tập với logo thật của anh | tại chỗ, không đưa lên kho | 145 / 146; chỗ hỏng là bài thử, đã sửa |
| Máy dựng tự động (CI) trên bản mã nguồn chốt của 4.25.1, ngay trước khi phát hành | GitHub Actions, commit `aa3402f` | 10 / 10 việc đạt — Linux, Windows, Chromium, Safari, máy mô phỏng iOS, mỗi loại hai lượt; đầu-cuối Safari 166 / 166 ở cả hai lượt; bài "Kho lịch sử" đạt ở cả hai lượt Chromium |

**Kênh ổn định của bản Safari:** 4.25.1 · bản dựng `48356daa9f57` (3.346.839 byte). Tệp phát hành trùng từng byte với
tệp mà bộ thử đầu-cuối đã chạy, tại chỗ và trên máy dựng tự động. (4.25.0 · bản dựng `1fc71dfd21ae` nằm trên kênh từ
sáng 01/12/2026 cho tới khi 4.25.1 thay nó — xem mục N.) Sau khi đưa lên, máy dựng tự động chạy lại một lượt nữa trên
chính commit phát hành; kết quả lượt đó em báo trong tin nhắn gửi kèm tệp này.

---

## K. Hai lỗi cũ tìm ra trong lúc làm bản này — đã sửa

### K1. Cùi Bắp đứng mãi ở màn chờ sau khi chuyển trang (có ở mọi bản trước 4.25.0)

**Anh có thể đã gặp:** đang dùng, anh chuyển sang một trang muasamcong khác (hoặc bấm vào một liên kết), rồi mở lại
Cùi Bắp — màn chờ "Đang chuẩn bị không gian tìm thầu…" đứng im mãi, mở lại mấy lần trong tab đó vẫn vậy; đóng tab rồi
mở tab mới thì hết.

**Nguyên nhân.** Khi anh chuyển trang, Safari không bỏ trang cũ ngay mà "đông lạnh" nó để nút Quay lại chạy nhanh.
Nếu đúng lúc đó phần mềm ở trang cũ đang ghi hoặc đọc dữ liệu, lượt ghi / đọc dở cũng bị đông lạnh theo — và nó vẫn
giữ kho dữ liệu. Kho thì dùng chung cho mọi trang muasamcong, nên trang mới xếp hàng chờ mãi.

**Em tìm ra thế nào.** Bộ thử tự động hỏng hai lần ở cùng một bước, lần đầu không lặp lại được. Em không coi đó là
"lỗi ngẫu nhiên": cho bộ thử tự chụp trạng thái lúc hỏng, lần hai có ảnh — phần mềm đứng đúng ở lượt đọc kho đầu tiên.
Rồi em dựng một thí nghiệm tách riêng, không dùng mã Cùi Bắp, 8 lượt mỗi kiểu:

| Trang trước đang làm gì lúc bị chuyển | Trang sau bị kẹt |
|---|---|
| Đang ghi một loạt (cách phần mềm vẫn làm) | 2 / 8 lượt |
| Đang đọc cả kho lúc khởi động (cách phần mềm vẫn làm) | **8 / 8 lượt** — kẹt ở lệnh ghi đầu tiên |
| Ghi rồi "chốt ngay" (cách mới) | 0 / 8, dữ liệu còn đủ |
| Đọc rồi "chốt ngay" (cách mới) | 0 / 8 |

**Sửa.** Mọi lượt ghi và đọc của phần mềm nay được "chốt ngay" với trình duyệt, để trình duyệt tự làm nốt mà không
cần trang còn sống; lượt nào còn dở lúc trang bị ẩn thì bị huỷ. Bài thử mới dựng đúng các tình huống trên: **tắt bản
sửa thì nó hỏng cả hai lượt chạy** với đúng triệu chứng cũ, bật lại thì đạt 7/7.

**Hai điều kèm theo:**

- Trong tuần đầu sau khi cập nhật, anh vẫn có thể gặp lỗi này **một lần** nếu trong tab còn một trang do bản cũ để
  lại. Bản mới không gỡ được kho trong trường hợp đó, nhưng không còn đứng im: màn chờ ghi rõ *"Kho dữ liệu trong máy
  chưa trả lời… ĐÓNG tab này, mở trang muasamcong ở một tab mới"*. Làm đúng như vậy; dữ liệu không mất.
- Bấm **Quay lại** về một trang từng chạy Cùi Bắp: Safari đưa lại trang đó kèm bản phần mềm với dữ liệu của lúc trước.
  Nếu trong lúc ấy anh đã dùng Cùi Bắp ở trang khác, bản cũ nay **tự dừng** và báo *"Trang này vừa được lấy lại từ bộ
  nhớ của trình duyệt"* — để dữ liệu mới không bị ghi đè bằng dữ liệu cũ. Bấm **Tải lại trang** để dùng tiếp.

### K2. Bấm đổi bản mà trang không tự tải lại (có từ 4.22.0)

**Anh có thể đã gặp:** trong **Tuỳ chọn → Phiên bản**, bấm *Quay về bản trước* hoặc *Dùng bản mới* (hoặc bấm *Cập
nhật* ở lời nhắc bản mới sau khi đã chọn Để sau). Phần mềm báo "Trang sẽ tự tải lại" — nhưng trang đứng yên; phải tự
tải lại trang bằng tay thì bản vừa chọn mới chạy.

**Nguyên nhân.** Từ 4.22.0 phần mềm có một cái chốt không cho trang muasamcong tự chuyển trang (để nó không đá phần
mềm ra ngoài giữa chừng). Cái chốt đó chặn luôn lệnh tải lại của **chính phần mềm**. Chỉ xảy ra trên Safari đời mới.

**Vì sao trước đây không ai thấy.** Bộ thử cũ *giả lập* bước tải lại thay vì tải lại thật. Khi viết bài thử cho dấu
trang đời 2 em cho bài thử tải lại thật, và nó hỏng ngay ở đó. Nay mọi bài thử nâng cấp (từ 4.21.0 tới 4.24.1) đều tải
lại thật.

---

## L. Chưa kiểm trên máy thật — nói thẳng

- **Chưa có gì trong bản này chạy trên iPad thật.** Em không có iPad; môi trường của em cũng không vào được trang
  muasamcong thật. Mọi phép thử dùng trang muasamcong **giả lập**.
- **Dấu trang đời 2 và cập nhật ngầm:** thử trong nhân Safari trên Linux (WebKitGTK) — cùng dòng mã với Safari nhưng
  không phải Safari của iPad.
- **Bản tự mở:** thêm một tầng chưa kiểm — ứng dụng Userscripts thật. Em chỉ giả lập cách nó chạy mã.
- **App:** chạy trên máy mô phỏng của Apple — bộ máy trình duyệt thật của iOS, nhưng không có ngón tay, không có mạng di động, không có trang
  muasamcong thật. Khâu ký và đưa lên TestFlight chưa chạy lần nào.
- **Biểu tượng Màn hình chính qua Phím tắt:** viết theo hiểu biết về Phím tắt, chưa thử.
- **Lỗi "trang Bắt đầu sử dụng chen ngang" ở lần mở đầu trên máy mới (mục N):** em dựng lại và sửa trong nhân Safari
  trên Linux, bằng cách làm bận máy thử; em **chưa thấy** nó trên iPad thật, cả lỗi lẫn bản sửa.
- **Lỗi kẹt màn chờ (mục K1):** nguyên nhân em xác định trong nhân Safari trên Linux. Safari của iPad dùng cùng bộ máy
  đó, nên em tin lỗi và bản sửa đều áp dụng cho máy anh — nhưng em **chưa thấy** nó trên iPad thật, cả lỗi lẫn bản sửa.

Vì vậy bản mới **chỉ thay khi anh bấm Cập nhật**, bản cũ luôn được giữ để quay về, và dấu trang đời 1 anh đang dùng
không bị đụng tới.

---

## M. Việc cần anh làm hoặc quyết

1. **Cập nhật** iPad và máy tính (mục A).
2. **Đổi dấu trang sang đời 2** (mục C) — rồi cho em biết mở có nhanh hơn không.
3. **Có cài bản tự mở không** (mục D). Nếu cài: báo em bước nào trong hướng dẫn không khớp với máy anh.
4. **Có làm app không** (mục F): quyết định ở anh vì có chi phí hằng năm.
5. Gửi em bảng **Chẩn đoán → Chép chẩn đoán** sau khi cập nhật: nay có thêm dòng "Cách mở" và "Kiểm bản mới", em sẽ
   biết máy anh đang chạy cách nào và mất bao lâu.

---

## N. Bản 4.25.1 — hai việc máy dựng tự động báo đỏ ngay sau khi 4.25.0 lên kênh

Sau khi đưa 4.25.0 lên kênh ổn định, máy dựng tự động chạy thêm một lượt trên chính commit phát hành. Lượt đó có **hai
việc báo đỏ trên mười** — mỗi việc là một trong hai lượt chạy song song, lượt kia cùng mã thì đạt. Kiểu hỏng "lúc có lúc
không" như vậy rất dễ bị gọi là "lỗi ngẫu nhiên" rồi bấm chạy lại. Em không làm thế; cả hai đều có nguyên nhân rõ:

**N1. Lỗi thật của phần mềm — có từ bản Safari đầu tiên (10/11/2026), không phải do 4.25.0.**

- **Triệu chứng:** ở *lần mở đầu tiên trên một máy mới* (máy chưa có dữ liệu Cùi Bắp), nếu máy chậm thì trang chủ hiện ra
  trước, rồi 1–2 giây sau trang **"Bắt đầu sử dụng"** chen vào thay — có khi đúng lúc người dùng đã chạm sang trang khác.
- **Ai gặp:** máy mới cài (bạn bè anh cài lần đầu), app mở lần đầu, hoặc máy vừa bị xoá dữ liệu trang web của Safari.
  **iPad của anh đã cài từ trước nên không gặp.** Không mất dữ liệu; chỉ là bị kéo sang trang khác ngoài ý muốn.
- **Nguyên nhân:** phần mềm "chờ đúng 60 phần nghìn giây cho phần nền mở trang Bắt đầu sử dụng, không thấy thì vào trang
  chủ". Máy nhanh thì 60 phần nghìn giây là đủ; máy chậm thì không, và phần nền mở trang đó muộn.
- **Em dựng lại được:** với đúng tệp 4.25.0 đã phát hành, khi máy thử bận: **8 / 8 lượt** bị như trên; máy rảnh: 0 / 6.
  Bản đã sửa, cùng điều kiện máy bận: **0 / 6**.
- **Sửa:** lần đầu thì phần mềm tự mở trang "Bắt đầu sử dụng" ngay, đúng một lần; lệnh mở muộn của phần nền chỉ được ghi
  nhận, không chuyển trang nữa. Có bài thử mới giữ việc này — tắt bản sửa thì bài thử hỏng 3 / 4 bước.

**N2. Một bài thử chờ sai cách — phần mềm không sai.** Bài thử "Kho lịch sử" (bản máy tính) bấm nút rồi *ngủ đúng 1,5
giây* mới đọc kết quả, trong khi việc nó chờ mất khoảng 1 giây lúc máy rảnh và lâu hơn lúc máy bận. Em đo, dựng lại đúng
triệu chứng (bài cũ hỏng 2 / 2 khi ép việc đó chậm), rồi sửa bài thử thành "chờ tới khi xong". Chính nhật ký của lượt hỏng
cho thấy phần mềm đã làm đúng.

**Vì sao phát hành thêm 4.25.1 thay vì để đó:** N1 là lỗi người mới cài sẽ gặp ngay ở lần mở đầu tiên — đúng lúc họ có ấn
tượng đầu về phần mềm. Bản sửa nhỏ (ba chỗ trong lớp vỏ của bản Safari), đã qua lại toàn bộ bộ thử.

**Với anh:** nếu anh đã kịp bấm cập nhật lên 4.25.0 thì lần chạm tới phần mềm sẽ hỏi thêm một lần "Có bản mới 4.25.1"
— bấm **Cập nhật ngay** là xong, không phải làm lại bước nào khác (dấu trang đời 2 và bản tự mở, nếu anh đã đổi / đã cài,
giữ nguyên). Trên máy tính: gói 4.25.1 em gửi kèm thay cho gói 4.25.0; hai gói giống nhau về chức năng.
