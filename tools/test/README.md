# Bộ kiểm thử

Các bài kiểm tra chạy bằng Chromium thật, trên máy thường, mà **không đụng vào
máy chủ e-GP thật**. Chúng bù cho chỗ `npm test` không với tới: `npm test` chỉ
chạy logic thuần trong `lib/`, không nạp `background.js`, nên những lỗi kiểu
"biến chưa khai báo" hay "giao diện gửi thứ tầng nền không nhận" chỉ lộ ra ở đây.

## Chuẩn bị (làm một lần)

```bash
npm install -D playwright
npx playwright install chromium
```

## 1. Nạp tiện ích, kiểm tra mọi trang

```bash
node tools/test/load-test.mjs
```

Nạp tiện ích vào Chromium, mở lần lượt 16 trang giao diện, gom mọi lỗi console
và lỗi tải tài nguyên. Kết quả mong đợi: `LỖI (0)`.

## 2. Kịch bản người dùng mới (chưa lưu bộ lọc)

```bash
# cửa sổ 1
node tools/test/mock-egp.mjs
# cửa sổ 2
node tools/test/no-template.mjs
```

Mô phỏng đúng việc đầu tiên một người dùng mới làm: cài xong, bấm ngay
**Quét e-GP ngay** khi chưa lưu bộ lọc nào. Kết quả mong đợi: `SUCCESS`, lấy
được **137 gói**, và tab e-GP dừng ở trang `contractor-selection`.

Đây là bài bắt được lỗi hồi quy của 4.0.0: tab mở `/web/guest/home`, nơi
content script không còn chạy, nên lượt quét chết với thông báo tiếng Anh
`Could not establish connection. Receiving end does not exist.`

## 3. Kịch bản đang mở sẵn một trang e-GP khác

```bash
# cửa sổ 1
node tools/test/mock-egp.mjs
# cửa sổ 2
node tools/test/open-tab.mjs
```

Người dùng đang xem **trang chủ e-GP** — chuyện rất bình thường — rồi bấm
**Quét e-GP ngay**. Kết quả mong đợi: `SUCCESS`, **137 gói**.

Đây là đường hỏng THỨ HAI, cùng gốc với bài số 2 nhưng không được sửa cùng
lúc: 4.0.1 sửa route mặc định nhưng `prepareScanTabFor()` vẫn tái dùng tab
e-GP đang mở nguyên trạng, kể cả khi trang đó không có content script.

## 4. Chạy toàn trình với e-GP giả lập

```bash
# cửa sổ 1
node tools/test/mock-egp.mjs

# cửa sổ 2
node tools/test/e2e.mjs
```

`mock-egp.mjs` dựng một máy chủ HTTPS trả về **đúng hình dạng dữ liệu** của
`muasamcong.mpi.gov.vn` (137 gói thầu mẫu, phân trang kiểu `page.content` /
`totalPages` / `totalElements`). `e2e.mjs` trỏ tên miền e-GP về máy chủ đó bằng
`--host-resolver-rules`, rồi chạy nguyên luồng thật:

```
trang e-GP → page-hook.js → content.js → background.js → kho dữ liệu → popup
```

Kết quả mong đợi: lấy đủ **137/137 gói**, popup hiển thị 137 thẻ, `LỖI (0)`.

Thử cảnh báo cắt cụt:

```bash
CAP=3 node tools/test/e2e.mjs
```

Phải thấy thông báo `CHƯA LẤY HẾT: mới quét 3/14 trang…` chứ không phải
"Đã quét xong".

### Chứng thư số cho máy chủ giả lập

`mock-egp.mjs` cần `tools/test/certs/{key,cert}.pem`. Tự tạo:

```bash
mkdir -p tools/test/certs
openssl req -x509 -newkey rsa:2048 -nodes \
  -keyout tools/test/certs/key.pem -out tools/test/certs/cert.pem \
  -days 365 -subj "/CN=muasamcong.mpi.gov.vn" \
  -addext "subjectAltName=DNS:muasamcong.mpi.gov.vn"
```

Chứng thư tự ký này chỉ dùng cho máy chủ giả lập trên `127.0.0.1`, và trình
duyệt kiểm thử được chạy riêng với `--ignore-certificate-errors`. **Không**
commit thư mục `certs/`.

## 5. Đo tốc độ đọc biên bản

```bash
# cửa sổ 1
node tools/test/mock-egp.mjs
# cửa sổ 2
node tools/test/speed.mjs
```

Máy chủ giả lập dựng cả trang chi tiết biên bản, trong đó **một phần gói cố ý
không phát request nhà thầu** — đúng tình huống làm bản trước nằm chết 20 giây
mỗi gói. Kết quả mong đợi: khoảng **2,5 giây/gói**. Nếu thấy khoảng 10 giây/gói
nghĩa là mốc "trang đã tải xong" đã hỏng.

## 6. Kiểm tra tệp Excel xuất ra

```bash
node tools/test/xlsx-test.mjs      # ghi /tmp/t1.xlsx và /tmp/t2.xlsx
```

Đối chiếu bằng Python (nếu có):

```bash
python3 -c "
import openpyxl
wb = openpyxl.load_workbook('/tmp/t1.xlsx'); ws = wb.active
print('sheets', wb.sheetnames)
print('hyperlinks', [(c.coordinate, c.hyperlink.target) for r in ws.iter_rows() for c in r if c.hyperlink])
"
```

Kết quả mong đợi: mở được, số tiền là **số thật** (không phải chữ), phần trăm
lưu dạng phân số (2,76% → `0.0276`), và cột *Link e-GP* có **siêu liên kết
bấm được**.

## 7. Lọc theo ngày ở màn hình Kế hoạch lựa chọn nhà thầu

```bash
# cửa sổ 1
node tools/test/mock-egp.mjs
# cửa sổ 2
node tools/test/plans-e2e.mjs
```

Máy chủ giả lập trả 60 kế hoạch `es-plan-project-p`, một nửa phê duyệt
**20/11/2025** — đúng thứ lẫn vào kết quả mà người dùng than phiền. Quan trọng:
máy chủ giả lập **cố tình bỏ qua** bộ lọc thời gian, đúng như e-GP thật bỏ qua
lặng lẽ filter nó không hiểu. Nhờ vậy bài này chứng minh được thứ bảo đảm kết
quả là lớp lọc lại **tại chỗ**, chứ không phải bộ lọc gửi lên máy chủ.

Kết quả mong đợi: cả 5 dòng soát lại đều `ĐẠT` — không lọc thì có kế hoạch
2025 lẫn vào, lọc rồi thì `theo năm` chỉ còn `2026`, và có đếm số kế hoạch bị
loại vì ngày.

Đây là bài bắt được `fromDate is not defined` (bộ lọc làm chết cả lượt tra) và
lỗi `days` bị rơi lặng lẽ khiến mốc "3 tháng gần đây" không lọc gì cả.

## 8. Khối chọn ngày trên giao diện

```bash
node tools/test/bidopen-ui.mjs   # trang Gói đang chờ kết quả
node tools/test/plans-ui.mjs     # trang Kế hoạch lựa chọn nhà thầu
```

Không cần máy chủ giả lập. Kiểm rằng hai ô *Từ ngày / Đến ngày* chỉ hiện khi
chọn *"Tự chọn khoảng ngày"*, tự điền sẵn giá trị hợp lý, và payload gửi đi
đúng khoá. Kết quả mong đợi: `LỖI (0)`.

## 9. Kích thước cửa sổ popup

```bash
node tools/test/popup-size.mjs    # chiều rộng
node tools/test/popup-jump.mjs    # có nhảy khi nạp dữ liệu không
```

Không cần máy chủ giả lập.

Người dùng báo: bấm vào biểu tượng tiện ích thì popup hiện ra **hẹp như sợi
chỉ**, chữ vỡ dòng từng từ, nội dung nhảy loạn *"như tự động chạy"*.

Nguyên nhân là `body{max-width:100vw}`. Cửa sổ popup của Chrome **tự co theo nội
dung**, nên `100vw` tạo ra vòng lặp tự bóp: thân co lại → cửa sổ co theo →
`100vw` nhỏ đi → thân co tiếp. Thêm một bẫy nữa: `100vw` **tính cả thanh cuộn
dọc**, nên body luôn thừa ra đúng bề rộng thanh cuộn và đẻ thêm một thanh cuộn
ngang không ai cần.

`popup-size.mjs` khoá lại hai mặt: thân **không được co** theo cửa sổ dù hẹp đến
đâu, và ở bề rộng Chrome thật sự cấp cho popup thì **không sinh thanh cuộn
ngang**. Kết quả mong đợi: `KẾT LUẬN: ĐẠT`. Thử khôi phục `max-width:100vw` thì
ba dòng đầu phải báo `✗ BỊ BÓP`.

`popup-jump.mjs` nạp sẵn **3000 gói thầu** — đúng lượng dữ liệu trên máy người
dùng — rồi đo kích thước mỗi 180ms. Kết quả mong đợi: `Số lần đổi kích thước: 0`
và `Chiều rộng có đổi không: KHÔNG`.

## 10. Canary sống — đối chứng với e-GP THẬT

Đây là kịch bản **duy nhất** đụng tới dữ liệu thật, và nó **không chạy trong
Node**. Node không có token của trang e-GP nên không gọi được endpoint tìm kiếm;
canary phải chạy trong tiện ích, trên chính trang e-GP.

### Chạy

1. Mở e-GP, đăng nhập như bình thường.
2. Mở tiện ích → **Chẩn đoán** → **"Chạy canary sống"**.
3. Bấm **Lưu kết quả** → đặt `canary-result.json` vào **gốc kho mã**.
4. `npm test` đọc tệp đó (`tests/canary-gate.test.js`).

**Chạy sau 22h giờ Việt Nam.** e-GP là hệ thống công; đừng thêm tải vào giờ hành
chính khi các đơn vị đang nộp hồ sơ. `inCanaryWindow()` trong
`lib/canary-live.js` giữ khung 22h–5h.

### Nó canh gì

| Hỏng | Mã trạng thái | Vì sao nguy hiểm |
|---|---|---|
| Trường biến mất | `FIELD_LOST` | Mã từng trả `bidPrice` mà nay không còn. Phần mềm vẫn chạy, chỉ là cột giá trống. |
| Mã biến mất | `GONE` | e-GP không trả bản ghi nào cho mã từng tra được. |
| Mã địa bàn trôi | `AREA_DRIFT` | Lâm Đồng phải giữ cả `68` lẫn `703`. Mất `703` là **bỏ sót lặng lẽ** toàn bộ hồ sơ trước 1/7/2025 — không ai thấy bằng mắt. |

Chuỗi `'null'` mà e-GP gửi cho trường trống được tính là **trường mất**, không
phải trường có giá trị. Đây đúng lỗi đã gặp ở gói chỉ định thầu.

### Cổng chặn bản dựng

| Tình huống | Kết quả |
|---|---|
| Vừa chạy, sạch | `PASS` |
| Có `FIELD_LOST` / `GONE` / `AREA_DRIFT` | **`BLOCK`** |
| Kết quả quá 10 ngày | **`BLOCK`** — canary cũ không nói được gì về e-GP hôm nay |
| Không ghi thời điểm chạy | **`BLOCK`** |
| Chưa chạy lần nào | `WARN` — in to, không chặn |

Chưa chạy lần nào mà chặn thì không ai cài được phần mềm lần đầu, và người ta sẽ
học cách bỏ qua bài thử. Bài thử bị bỏ qua thì bằng không có.

### Hiện trạng, nói thẳng

Danh sách trong `lib/canary-live.js` mới có **9 mã**, yêu cầu là 20–30. Mỗi mã
ghi rõ `source`:

- `observed` (4 mã) — đã đọc được trên e-GP thật, có ghi chú kèm.
- `candidate` (5 mã) — lấy từ kết quả tìm kiếm, **chưa mở chi tiết xác nhận**.

Phần tra từng mã **chưa tự động**: màn hình Chẩn đoán hiện `0/9 — chưa tự động`
và `evaluateLiveCanary()` trả `ok:false` khi chưa đối chứng đủ danh sách. Nó
không báo đạt cho phần chưa làm. Phần bất biến mã địa bàn thì đã tự động đầy đủ.

Khi danh sách đủ 20 mã, xoá bài `'danh sách mã chưa đủ 20'` trong
`tests/canary-live.test.js` và nâng ngưỡng ở bài trên nó lên 20.

## 11. Chế độ "e-GP khó tính" — bắt lỗi chập chờn

Trang giả lập mặc định quá "ngoan": đổi ô là gửi yêu cầu ngay, không bao giờ bận.
e-GP thật thì không. Lỗi "e-GP chưa trả dữ liệu cho lượt tra cứu" của 4.16.0 chỉ
lộ ra khi bật các chế độ dưới đây:

```bash
MOCK_PORT=9443 MOCK_CHAOS="autoload,early,busy,nativeslow=3500,slow=300,flaky=0.2,seed=11" \
  node tools/test/mock-egp.mjs > /tmp/mock.log &
MOCK_LOG=/tmp/mock.log xvfb-run -a node tools/test/bidopen-scan.mjs GiaoSuCuiBap 12
MOCK_LOG=/tmp/mock.log xvfb-run -a node tools/test/tbmt-search.mjs  GiaoSuCuiBap 8
MOCK_LOG=/tmp/mock.log xvfb-run -a node tools/test/plan-lookup.mjs  GiaoSuCuiBap 7
```

| Chế độ | Mô phỏng |
|---|---|
| `autoload` | trang **tự tải danh sách mặc định** khi mở, như e-GP thật |
| `early` | khung kết quả hiện **trước** khi dữ liệu về |
| `busy` | đang có yêu cầu chưa xong thì **bỏ qua** thao tác đổi trang / số bản ghi |
| `nativeslow=N` | danh sách mặc định chậm N ms mỗi lần mở trang |
| `slow=N`, `firstslow=N` | mọi phản hồi / riêng yêu cầu đầu chậm N ms |
| `flaky=p`, `seed=k` | cắt ngang kết nối với xác suất p, lặp lại được theo hạt giống |

**Mỗi lượt kịch bản đóng tab e-GP cũ và đổi tỉnh + loại gói**, để lượt nào cũng đi
qua đúng cuộc đua và không trúng bộ nhớ đệm 2 phút. Có `MOCK_LOG` thì kịch bản tự
đếm trong nhật ký máy chủ xem bao nhiêu lượt thật sự hỏi e-GP — ít hơn số lượt đạt
là có lượt trúng đệm, kết quả đạt đó không chứng minh được gì. (Lần chạy đầu tiên
"đạt 10/10" trong khi 9 lượt trúng đệm; bước tự kiểm này sinh ra từ đó.)

`pkill -f mock-egp.mjs` sẽ giết luôn chính lệnh shell đang chạy nó (dòng lệnh chứa
chữ đó). Dùng mẫu neo đầu dòng: `pkill -f "^node tools/test/mock-egp"`.

## 12. Vào trang không được treo, chưa chọn gì thì không được tự chạy (4.25.6)

```bash
# cửa sổ 1
MOCK_PORT=9443 MOCK_CHAOS=autoload,plandetail,plans=90 node tools/test/mock-egp.mjs
# cửa sổ 2
MOCK_PORT=9443 xvfb-run -a node tools/test/khong-treo.mjs "$PWD/GiaoSuCuiBap"
```

Người dùng báo ngày 23/12/2026 rằng vào trang Kế hoạch là treo máy. Các bài trước không thấy vì dữ liệu thử chỉ vài chục mục;
`ket-qua-cu.mjs` dựng kết quả lượt trước cỡ thật (2.000 kế hoạch, 1.500 gói…) qua chính các hàm của phần mềm. Bài đo quãng màn
hình đứng dài nhất khi chỉ mở trang (giới hạn 1,5 giây, đổi bằng `GSCB_LONGEST_MS`), đếm tab e-GP tự mở (phải là 0), rồi đi đúng đường
người dùng đi: chọn tỉnh bằng Enter, bấm Tra cứu, chờ đọc giá, bấm lượt mới lúc đang đọc, mở lại trang. Mất khoảng 45 giây.

Bài này **không** điều khiển bằng Playwright: Playwright gắn bộ gỡ lỗi vào mọi tab vừa mở nên tab đọc giá có lúc bị giữ tới hết hạn 30
giây, số đo thành sai. Ở đây chỉ nối vào trang của tiện ích qua cổng gỡ lỗi, tab e-GP chạy như trên máy người dùng.

Trên nhân Safari: kịch bản cuối cùng của `safari-app.mjs` ("VÀO TRANG KHÔNG ĐƯỢC TREO…").

## 13. Tìm theo từ gợi ý: gói thầu, dự án, kế hoạch (4.26.0, 4.28.0)

```bash
# cửa sổ 1
MOCK_PORT=9443 MOCK_LOG=/tmp/mock.log MOCK_CHAOS=autoload,goiy,fillers=700,history=1 node tools/test/mock-egp.mjs >> /tmp/mock.log 2>&1
# cửa sổ 2 (tham số thứ hai là thư mục ảnh, bỏ trống thì không chụp)
MOCK_PORT=9443 MOCK_LOG=/tmp/mock.log xvfb-run -a node tools/test/tim-goi-y.mjs "$PWD/GiaoSuCuiBap" /tmp/anh-goi-y
```

`mock-goi-y.mjs` là một e-GP giả **biết lọc thật**: tỉnh, ngày phê duyệt, loại gói, từ khoá không dấu, danh sách mã kế hoạch. Tên công trình chỉ nằm ở kế
hoạch, thông báo mời thầu chỉ ghi "Gói thầu số 04: Thi công xây dựng", như e-GP thật. Các nút vặn của chế độ `goiy`:

| Nút | Nghĩa |
|---|---|
| `fillers=N` | thêm N kế hoạch không liên quan vào tỉnh thử, để từ ngắn ("kè" trùng "Kế hoạch") bị chìm |
| `accents=1` / `2` / `3` | câu hỏi có dấu: hiểu đúng / trả rỗng / trả như không dấu |
| `codes=1` / `2` / `3` | câu hỏi theo danh sách mã kế hoạch: hiểu đúng / trả rỗng / bỏ qua bộ lọc, trả mọi thứ |
| `history=1` | thêm các gói đã trúng từ những năm trước, ở nhiều tỉnh (4.28.0). Bản ghi đã có kết quả **không ghi địa bàn**, đúng như e-GP thật |
| `owners=1` / `2` | lọc theo mã chủ đầu tư: hiểu đúng / lặng lẽ bỏ qua bộ lọc đó |

Cách đọc ô "từ gợi ý" (quên dấu phẩy, gõ lẫn tên tỉnh, tỉnh cũ, mã IB, "kênh mương" gồm kênh và mương) kiểm ở `tests/go-tu-nhien-426.test.mjs`. Thêm từ gọi rộng hơn thì thêm ở `WIDER`
trong `GiaoSuCuiBap/lib/trade-words.js`, rồi thêm một dòng vào bảng của bài "cụm nào tìm kèm từ rộng".

Các cách hỏi đó **chưa có bằng chứng trên e-GP thật**, nên bài đơn vị (`tests/tim-goi-y-426.test.mjs`, `tests/goi-thau-428.test.mjs`) thử đủ cả lúc e-GP hiểu lẫn lúc không. Trên nhân Safari:
kịch bản "TÌM THEO TỪ GỢI Ý…" của `safari-app.mjs`, lượt iPhone chạy với `accents=2,codes=2`.

Phần thêm ở 4.28.0 kiểm ở đâu:

| Việc | Bài đơn vị | Phần tính toán |
|---|---|---|
| Danh sách gói, chia Chưa mở – Đã mở, nhận ra tỉnh của gói đã có kết quả, mặt bằng giá | `tests/goi-thau-428.test.mjs` | `lib/packages.js`, `lib/discover.js` |
| Nhớ thiếu chữ, sai dấu, quên bộ gõ, gõ kèm giá, năm | `tests/nho-mang-mang-428.test.mjs` | `lib/recall.js`, `lib/typing-fix.js` |
| Theo dõi gói | `tests/theo-doi-428.test.mjs` | `lib/follow.js`, `lib/runtime-follow.js` |
| Thẻ gói, gợi ý khi gõ, gửi, Excel, lối vào | `tests/giao-dien-goi-thau-428.test.mjs` | `lib/packages-view.js`, `lib/word-suggest.js`, `lib/send-text.js`, `lib/runtime-export.js` |

Thêm một kiểu câu hỏi e-GP thì phải qua được cổng kiểm trong `page-hook.js`; bài cuối của `tests/goi-thau-428.test.mjs` chạy đúng đoạn mã của cổng đó trên mọi câu mà trang này gửi.

## 14. Màu sắc và ô từ khoá (4.27.0)

- **Màu.** Mười gam nằm ở cuối `GiaoSuCuiBap/theme.css` (khối "4.27.0 — BẢNG MÀU"); trang chọn gam bằng `data-mau` trên thẻ `<html>`, menu lấy màu theo `PAGE_COLORS` trong `shell.js`.
  Thêm trang hay sửa màu thì chạy `node --test tests/bang-mau-427.test.mjs`: bài này tính tương phản của mọi cặp chữ/nền, cả sau bộ lọc giao diện tối của bản Safari. Phần đo trên
  trang đang chạy vẫn là `bang-doc-duoc.mjs`.
- **Dấu phẩy là "hoặc".** Một chỗ đọc duy nhất: `GiaoSuCuiBap/lib/keyword-any.js`. Bài đơn vị `tests/dau-phay-427.test.mjs`; trên nhân Safari là kịch bản
  "DẤU PHẨY LÀ "HOẶC"…" của `safari-app.mjs`. Nhật ký của `mock-egp.mjs` nay ghi thêm `keyWord=“…”` để kịch bản đếm đúng số câu đã hỏi.
- **iPad báo bản mới.** Bài đơn vị `tests/cap-nhat-427.test.mjs` chạy chính `safari/src/80-phat-hanh.js` với đồng hồ và kho giả; phần bấm thật ở kịch bản "CÓ BẢN MỚI KHI PHẦN MỀM ĐANG MỞ SẴN".
- **Khung không dính nhau.** `audit-khung.mjs` thử mọi cặp khung có thể đứng cạnh nhau (tạm ẩn các dòng tắt được ở giữa) và đòi hở ít nhất 6 px; `ui-shots.mjs` gọi nó ở mọi trang. Máy có sẵn dữ
  liệu thì không thấy lỗi này, vì khoảng hở do chính dòng ở giữa tạo ra. Cặp nào chắc chắn không cùng hiện thì khai ở `NEVER_ADJACENT`, kèm lý do.

## 15. Tìm rồi gửi Telegram (4.29.0)

Không bài nào nhắn ra ngoài. `mock-telegram.mjs` là một Telegram giả dùng chung: bài đơn vị gọi thẳng, `mock-egp.mjs` đứng sau tên miền `api.telegram.org` ở các bài chạy trên trình duyệt. Nó giữ những luật
phần mềm dựa vào: đếm 4.096 ký tự trên chữ hiện ra, từ chối thẻ HTML sai, nút bấm tối đa 64 byte, `getUpdates` chờ dài, hai nơi cùng nghe thì một bên nhận 409, chưa bấm START thì "chat not found".

```bash
MOCK_PORT=9443 MOCK_CHAOS=autoload,goiy,history=1 node tools/test/mock-egp.mjs > /tmp/mock.log &
MOCK_PORT=9443 xvfb-run -a node tools/test/telegram.mjs "$PWD/GiaoSuCuiBap" /tmp/anh-telegram
```

Kịch bản đóng vai người dùng Telegram và e-GP của ngày hôm sau qua các đường sau (gửi JSON):

| Đường | Việc |
|---|---|
| `/__mock/telegram/setup` | `{token, chats}`: chỉ còn một token đúng, chỉ các chat này đã bấm START |
| `/__mock/telegram/say`, `/press` | nhắn cho bot; bấm một nút dưới tin nhắn |
| `/__mock/telegram/mode` | `blocked` nhà mạng chặn (đứt kết nối) · `silent` chặn kiểu im lặng, không trả lời gì · `blind` tới nơi nhưng trang web không được đọc trả lời · `portal` tường lửa trả một trang web thay cho Telegram · rỗng là bình thường |
| `/__mock/telegram/state` | mọi tin, tệp, câu trả lời nút bấm đã nhận |
| `/__mock/goiy/moi-thau`, `/gia-han`, `/co-ket-qua` | một gói vừa có thông báo mời thầu, được gia hạn, vừa có đơn vị trúng |

| Thứ cần thử | Bài đơn vị | Mã |
|---|---|---|
| Soạn tin, gửi lại khi mất đường, các lỗi Telegram trả về | `tests/telegram-gui-429.test.mjs` | `lib/telegram-cards.js`, `lib/runtime-telegram.js` |
| Bộ săn theo từ, chỉ báo cái mới, lượt của bộ săn nhường người dùng | `tests/bo-san-tu-429.test.mjs` | `lib/hunt-news.js`, `lib/runtime-hunt.js`, `lib/runtime-discover.js` |
| Nhận câu hỏi, nút bấm, người lạ, nhóm | `tests/nhan-bot-429.test.mjs` | `lib/bot-ask.js`, `lib/runtime-bot.js` |
| Trang Cấu hình, trang tìm, trang Bộ săn | `tests/giao-dien-telegram-429.test.mjs` | `options.*`, `discover.*`, `hunts.*` |

Trên nhân Safari là kịch bản "TÌM RỒI GỬI TELEGRAM…" của `safari-app.mjs`. Bản đó gọi Telegram từ một trang web nên mọi lệnh phải đi bằng biểu mẫu; nhật ký có dòng `TELEGRAM HỎI TRƯỚC` là hỏng.

Muốn đo việc nghe khi không mở trang nào: thêm `telepoll=25000` vào `MOCK_CHAOS` để `getUpdates` chờ đúng 25 giây như thật. Chrome tắt phần nền sau 30 giây không có việc, nên đừng tăng `POLL_SECONDS`.

## 16. Năng lực nhà thầu theo hạng mục (4.30.0)

```bash
MOCK_PORT=9443 MOCK_LOG=/tmp/mock.log MOCK_CHAOS=autoload,goiy,firms=1 node tools/test/mock-egp.mjs >> /tmp/mock.log 2>&1 &
MOCK_PORT=9443 MOCK_LOG=/tmp/mock.log xvfb-run -a node tools/test/nang-luc-nha-thau.mjs "$PWD/GiaoSuCuiBap" /tmp/anh-nang-luc
```

Tám nhà thầu trong `mock-goi-y.mjs` đều là bịa, mã số thuế bắt đầu bằng 99. Mỗi người là một tình huống phải phân biệt được: dày kinh nghiệm, có gói tự làm lớn (Miền Cao); công ty mình, đúng nghề mà gói còn nhỏ (An
Bình); chuyên khoan phụt (Sao Biển); chỉ có gói liên danh (Mây Trắng); vừa trúng gói đủ lớn (Đồi Thông); nhiều gói nhưng là việc khác, gói hồ chứa thì mang tên chung chung (Bến Đò); đúng nghề nhưng ở tỉnh khác (Miền
Đông); chỉ có gói từ hơn năm năm trước (Suối Lành). Hai nút vặn thêm vào chế độ `goiy`:

| Nút | Nghĩa |
|---|---|
| `firms=1` | có lịch sử trúng thầu của tám nhà thầu đó |
| `winners=2` | e-GP không nhận nhiều mã số thuế trong một câu (trả rỗng): phần mềm phải tự hỏi lại từng nhà thầu |

`/__mock/goiy/mien-cao-trung`: nhà thầu mạnh nhất vừa trúng gói Tân Hòa, để thử bộ săn nhắn thêm năng lực đơn vị trúng.

| Thứ cần thử | Bài đơn vị | Mã |
|---|---|---|
| Gom gói theo nhà thầu, tách liên danh, chấm điểm, trần điểm, tên của mã số thuế chỉ thấy trong liên danh | `tests/nang-luc-nha-thau-430.test.mjs` | `lib/firms.js` |
| Hỏi e-GP theo mã số thuế, câu hỏi qua được cổng của `page-hook.js`, rớt mạng giữa chừng, sổ trên máy, nhường người dùng | `tests/doc-ho-so-nha-thau-430.test.mjs` | `lib/runtime-firms.js`, `lib/runtime-discover.js` |
| Bộ săn nhắn kèm năng lực, `/nhathau`, tin Telegram | `tests/bo-san-nang-luc-430.test.mjs` | `lib/runtime-hunt.js`, `lib/runtime-bot.js`, `lib/firms-cards.js` |
| Thẻ, bảng so sánh, mọi ô và nút có thật trên trang | `tests/giao-dien-nha-thau-430.test.mjs` | `lib/firms-view.js`, `lib/firms-panel.js` |

Trên nhân Safari là kịch bản cuối của `safari-app.mjs` ("NĂNG LỰC NHÀ THẦU…"), lượt iPhone chạy với `winners=2`.

Sửa cách chấm thì sửa cùng lúc ba nơi nói về nó: `scoreOf` và `CAPS` trong `lib/firms.js`, mục "Cách chấm" ở `howHtml` (`lib/firms-view.js`), trang "Cách chấm" của tệp Excel (`lib/runtime-export.js`).

## 17. Hồ sơ mời thầu đòi gì (4.31.0)

```bash
MOCK_PORT=9443 MOCK_LOG=/tmp/mock.log MOCK_CHAOS=autoload,goiy,firms=1,hsmt=250 node tools/test/mock-egp.mjs >> /tmp/mock.log 2>&1 &
MOCK_PORT=9443 MOCK_LOG=/tmp/mock.log xvfb-run -a node tools/test/ho-so-moi-thau.mjs "$PWD/GiaoSuCuiBap" /tmp/anh-ho-so
```

Trang chi tiết gói thầu và trang xem hồ sơ ở đây là **dựng lại theo ảnh người dùng gửi ngày 26/12/2026** (`mock-hsmt.mjs`): cách e-GP thật liệt kê và tải các chương chưa có bằng chứng. Vì vậy máy chủ thử dựng tám kiểu
trang, phần mềm phải vượt qua hết; bài này chứng minh phần mềm làm đúng trên e-GP giả, không chứng minh được trên e-GP thật.

| Kiểu (`/__mock/hsmt-kieu?no=…&kieu=…`) | Trang chi tiết | Trang xem hồ sơ |
|---|---|---|
| `bang` | danh sách chương là bảng, chỉ biểu tượng ở cột cuối bấm được | tải tệp PDF một lần |
| `cho` | dòng chương là `<li>`, mở cửa sổ trống rồi mới gán địa chỉ | nhận JSON có tệp dạng base64 |
| `xo` | chương là mục xổ, bên trong mới có "Năng lực và kinh nghiệm" | vẽ bằng bảng HTML |
| `an` | liên kết tạo ra lúc bấm | gói tệp vào blob rồi đưa cho khung xem PDF |
| `khuc` | như `bang` | tải tệp theo từng khúc (trả lời 206) |
| `taicho` | bấm Chương III thì hiện ngay trong trang | không có |
| `anh` | như `bang` | tệp là ảnh quét |
| `thieu` | không có danh sách chương | vẫn có, cho ai biết đường dẫn |

`hsmt=250`: mỗi trang hồ sơ trả lời chậm 250 ms. Trang nào cũng có nút bẫy (nộp hồ sơ, tải tất cả, đăng nhập); bấm vào là máy chủ ghi `NÚT NGUY HIỂM` và bài thử hỏng.

| Thứ cần thử | Bài đơn vị | Mã |
|---|---|---|
| Đọc chữ và bảng trong PDF (in từ Chrome, từ Word, bảng không kẻ), tệp ảnh quét, tệp hỏng | `tests/chuong-3-431.test.mjs` | `lib/pdf-text.js` |
| Bóc hợp đồng tương tự, nguồn lực tài chính, doanh thu, liên danh; so với công ty mình, từng câu kết luận | `tests/chuong-3-431.test.mjs` | `lib/chapter3.js`, `lib/needs-fit.js` |
| Hàng chờ, đường tắt, ba đường dự phòng, nhường lượt tìm, trình duyệt bỏ qua lệnh mở trang, hai tệp chạy trong trang không gọi mạng, không bấm nút nguy hiểm | `tests/doc-ho-so-431.test.mjs` | `lib/hsmt-reader.js`, `lib/runtime-needs.js`, `hsmt-hook.js`, `hsmt-content.js` |
| Khung trên thẻ, nút nhỏ ở trang Tìm gói, thanh trên đầu danh sách | `tests/doc-ho-so-431.test.mjs` | `lib/needs-view.js`, `lib/needs-panel.js` |

Trên nhân Safari là kịch bản cuối của `safari-app.mjs` ("HỒ SƠ MỜI THẦU ĐÒI GÌ…"): tám kiểu trang trên Safari có và không có Navigation API, rồi bấm thật trên iPad và iPhone.

Ba tệp PDF mẫu ở `tests/fixtures/chuong3-*.pdf` in từ Chrome và LibreOffice, số liệu bịa. Thêm kiểu trang mới của e-GP thật thì thêm một kiểu vào `mock-hsmt.mjs` trước, rồi mới sửa `hsmt-content.js`.

## 18. Tải báo cáo đánh giá về máy tính (4.32.0), gửi tệp vào Telegram (4.33.0)

```bash
MOCK_PORT=9443 MOCK_LOG=/tmp/mock.log MOCK_CHAOS=autoload,goiy,history=1,firms=1,ketqua=150 node tools/test/mock-egp.mjs >> /tmp/mock.log 2>&1 &
MOCK_PORT=9443 MOCK_LOG=/tmp/mock.log xvfb-run -a node tools/test/bao-cao-danh-gia.mjs "$PWD/GiaoSuCuiBap" /tmp/anh-bao-cao
```

Cổng 1234 phải đang trống: kịch bản tự dựng một **Agent giả** ở đó (`mock-ket-qua.mjs`). Trang kết quả và Agent đều là **dựng lại**. Hai tên trường chở tệp (`decisionFileId`/`decisionFileName`, `evalReportFileInfo`) lấy từ câu
trả lời thật mà tác giả ghi ở đầu `lib/attachments.js`; Agent thật của e-GP trả lời thế nào thì chưa có bằng chứng. Bài này chứng minh phần mềm và Chrome làm đúng phần của mình, không chứng minh được với Agent thật.

| Kiểu trang kết quả (`/__mock/ket-qua-kieu?no=…&kieu=…`) | Trang trả về |
|---|---|
| `du` | quyết định + một báo cáo, tên tệp do chủ đầu tư tự đặt (`scan0012.pdf`) |
| `hai` | quyết định + hai báo cáo; tên có ký tự ẩn, khoảng trắng thừa, rất dài |
| `qd` | chỉ có quyết định, không có báo cáo đánh giá |
| `lan` | như `du`, và trang còn gọi cả danh sách tệp hồ sơ mời thầu, trong đó có "Chương III - Tiêu chuẩn đánh giá E-HSDT.pdf" |
| `trong` | trang kết quả chưa đăng tệp nào |
| `im` | trang không gọi gì |

Agent giả đổi được cách trả lời theo từng mã tệp (`agent.modes.set(fileId, 'html' | '302' | '403' | '500' | 'cut' | 'slow' | 'empty' | 'big' | 'bigblind')`), và tắt hẳn được (`agent.stop()`). `big` và `bigblind` là tệp 60 MB, có và không báo trước
cỡ tệp; `302` là Agent chỉ sang địa chỉ khác thay vì đưa tệp (4.33.0). Agent giả ghi lại đầu trang Origin và Referer của mỗi lần được gọi (`agent.log`).

Kịch bản có sáu phần. `BCDG_PHAN=BC` chạy riêng phần B và C; `BCDG_PHAN=EF` chạy riêng hai phần gửi Telegram.

- **Phần A**, qua Playwright: bấm thật trên trang Tìm theo từ gợi ý. Playwright tự đổi chỗ lưu và tên của mọi tệp tải về, nên phần này không kiểm được tên tệp trên đĩa.
- **Phần B**, mở Chrome thẳng rồi nói chuyện qua cổng gỡ lỗi, bảng mã UTF-8 như Windows: tệp phải nằm đúng `Tải xuống/GiaoSuCuiBap/HoSo`, đúng tên, đúng nội dung, có bảng kê Excel, tải lại thì ghi đè.
- **Phần C**, như B nhưng để bảng mã POSIX: Chrome trên Linux khi đó từ chối mọi tên tệp có dấu ("Invalid filename"), phần mềm phải tải lại bằng tên không dấu. Lỗi này lộ ra đúng nhờ phần B chạy lần đầu trên máy để POSIX.
- **Phần D**, như B nhưng bật mục "Hỏi vị trí lưu từng tệp trước khi tải xuống" của Chrome. Đo ngày 27/12/2026 trên Chromium 158: khi đó mỗi lượt tải của tiện ích bật một hộp Lưu dù đã xin `saveAs: false`; lượt tải có mã ngay, nhận đủ byte, nhưng đứng ở `in_progress` với `filename` rỗng tới khi người dùng trả lời. Bài thử không bấm được vào hộp thoại của hệ điều hành, nên nó đóng vai người dùng bấm Huỷ bằng `chrome.downloads.cancel`: phần mềm phải nói đúng chuyện đó kèm cách tắt, không bật hộp cho tệp thứ hai, dừng việc tải cả loạt ở gói đầu, và nút **Mở cài đặt tải xuống** phải mở đúng `chrome://settings/downloads`. Nhánh người dùng bấm Lưu chưa thử được trên trình duyệt thật; nó được kiểm bằng `chrome.downloads` giả ở `tests/tai-bao-cao-432.test.mjs`.

- **Phần E** (4.33.0), qua Playwright, gửi tệp vào **Telegram giả** (`mock-telegram.mjs`, điều khiển qua `/__mock/telegram/…`): chưa nối thì chỉ sang Cấu hình; đã nối thì hai tệp tới đúng chat, đúng tên, đúng nội dung (so mã băm), kèm
  chú thích; Agent giả phải thấy hai lượt đọc **không có Origin, không có Referer**; ô "tải xong gửi luôn" còn nguyên sau khi mở lại trang; Telegram trả lời chậm (`mode: 'cham=3000'`) thì lệnh gửi vẫn được trả lời trong 1,5 giây và thẻ
  hiện đang gửi tệp nào; Telegram bị chặn; tệp 60 MB; Agent tắt lúc gửi; tải cả loạt kèm gửi, dừng giữa chừng, Telegram hỏng giữa chừng; Agent chỉ sang địa chỉ khác (`302`) thì không đi theo và không gọi nhầm là Agent tắt; nhắn `/baocao` và bấm 📄 cho bot; rời hẳn mọi trang của tiện ích giữa
  lượt gửi thì việc gửi vẫn chạy tới cùng. Trình duyệt gửi biểu mẫu thì đổi xuống dòng trong chú thích thành CRLF; kịch bản đổi lại trước khi so.
- **Phần F** (4.33.0), mở Chrome thẳng như phần B, thử **nhịp giữ phần nền thức**. Phải mở thẳng: Playwright gắn bộ gỡ lỗi vào phần nền của tiện ích, mà phần nền đang bị gỡ lỗi thì Chrome không bao giờ tắt. Đã thử ngày 27/12/2026:
  bỏ hẳn nhịp giữ thức khỏi `background.js`, bước "Telegram 40 giây mới nhận xong" từng nằm ở phần E vẫn đạt, tức là bước đó không chứng minh được gì. Ở phần F bài thử chỉ nối vào một trang, và biết phần nền còn sống hay không
  qua danh sách đích của cổng gỡ lỗi (`/json/list`, đọc thì không gắn vào đâu). Ba bước: (1) để yên, không trang nào của phần mềm mở, thì Chrome phải tắt phần nền (trên Chromium 158: sau 31 giây), không có điều này thì hai bước sau
  vô nghĩa; (2) gửi một tệp mà Telegram giả 45 giây mới nhận xong (`mode: 'cham=45000'`), sau khi rời hết các trang: phần nền phải còn sống ở mọi lần xem (mỗi 3 giây), tệp phải tới, sổ phải ghi; (3) bật "Nhận câu hỏi từ Telegram",
  để yên 40 giây, rồi nhắn `/baocao IB…`: máy phải tìm gói theo mã, tải, gửi tệp và báo xong. Đối chứng đã chạy tay: bỏ nhịp giữ thức thì bước (2) hỏng, phần nền bị tắt ở khoảng giây 27 của lượt gửi.
  Với `cham=N`, Telegram giả chỉ ghi nhận tệp sau N mili giây; bên gửi bỏ đi giữa chừng thì coi như chưa nhận tệp nào.

Chrome chỉ đi xem một tệp đã tải còn hay mất mỗi 10 giây một lần (giới hạn của `chrome.downloads.search`), nên bước "xoá tệp rồi bấm lại" chờ 10,5 giây trước khi bấm.

| Thứ cần thử | Bài đơn vị | Mã |
|---|---|---|
| Nhận tệp của trang kết quả theo tên trường, không lẫn tệp hồ sơ mời thầu | `tests/tai-bao-cao-432.test.mjs` | `lib/attachments.js` |
| Tải bằng `chrome.downloads`, từng kiểu Chrome ngắt lượt tải, trang báo lỗi thay cho tệp, tên tệp Chrome chịu nhận, tên không dấu | `tests/tai-bao-cao-432.test.mjs` | `lib/chrome-agent.js` |
| Mở trang kết quả ở tab nền, sổ các gói đã tải, bảng kê, tải lại, iPad | `tests/tai-bao-cao-432.test.mjs` | `lib/runtime-reports.js` |
| Tập lệnh nối thư mục đám mây (chạy thật chỉ trên Windows) | `tests/dam-may-432.test.mjs` | `dam-may/noi-thu-muc-dam-may.ps1` |
| Đọc tệp từ Agent: đúng một địa chỉ, Agent tắt, từ chối, trang báo lỗi, tệp quá cỡ thì dừng đọc, chậm, đứt giữa chừng | `tests/gui-bao-cao-telegram-433.test.mjs` | `lib/agent-file.js` |
| Gửi một tệp vào Telegram: hạn chờ theo cỡ tệp, bị bảo gửi chậm lại, tệp quá nặng, mạng chặn | `tests/gui-bao-cao-telegram-433.test.mjs` | `lib/runtime-telegram.js` |
| Gửi các tệp của một gói ở nền, tiến độ để trang hỏi, không gửi trùng, ô "tải xong gửi luôn", chưa nối Telegram, đang khoá, iPad | `tests/gui-bao-cao-telegram-433.test.mjs` | `lib/runtime-reports.js` |
| Bot: `/baocao` kèm mã, nút 📄, gói chưa có kết quả, Agent tắt, Chrome hỏi chỗ lưu mà không ai ở máy, trong nhóm, máy khởi động lại giữa chừng | `tests/bot-bao-cao-433.test.mjs` | `lib/runtime-bot.js`, `lib/bot-ask.js` |

Trên nhân Safari là một bước trong kịch bản "TÌM THEO TỪ GỢI Ý…" của `safari-app.mjs`: chạm nút trên iPad thì được chỉ đường, không mở trang nào; từ 4.33.0 dòng báo có sẵn lệnh `/baocao IB…` kèm nút Chép lệnh, và iPad không có nút gửi tệp.

`tests/nen-gia-426.mjs` (khung chạy nguyên phần nền) từ 4.33.0 nhận thêm `agent` (Agent giả: một hàm `fetch`), `page` (câu trả lời của trang kết quả khi một tab e-GP được mở) và `askSave` (Chrome đang hỏi chỗ lưu); `chrome.downloads` giả của nó
đủ lệnh để `lib/chrome-agent.js` chạy thật.

## 19. Khai năng lực bằng Excel, tự tìm gói hợp năng lực (4.34.0)

```bash
MOCK_PORT=9443 MOCK_LOG=/tmp/mock.log MOCK_CHAOS=autoload,goiy node tools/test/mock-egp.mjs >> /tmp/mock.log 2>&1 &
MOCK_PORT=9443 MOCK_LOG=/tmp/mock.log xvfb-run -a node tools/test/nang-luc-excel.mjs "$PWD/GiaoSuCuiBap" /tmp/anh-nang-luc
```

Kịch bản có bốn phần, 29 bước (từ 4.35.0 thêm phần C về nhân sự, thiết bị, xem mục 20). Có thư mục ảnh thì ngoài ảnh màn hình còn ghi nguyên văn bốn tin Telegram ra tệp `tin-*.txt`, đọc được đúng như người nhận thấy.

- **Phần A**, khai bằng Excel: tải tệp mẫu rồi nạp lại chính nó; nạp một bảng kê "của công ty" không theo mẫu (cột giá trị ghi theo tỷ đồng mà tiêu đề không nói, dòng sai ngày, dòng trùng, dòng tổng, cột lạ); nạp tệp do
  LibreOffice ghi (`tests/fixtures/bang-ke-hop-dong-libreoffice.xlsx`); nạp lại không thành hai lần; dán các dòng chép từ Excel; tệp `.xls` cũ, PDF, tệp trên 8 MB; thay cả danh sách; xuất rồi nạp lại; gõ tay; và một bảng kê kiểu nhà thầu hay làm do xlsxwriter ghi
  (`tests/fixtures/bang-ke-xlsxwriter-o-gop.xlsx`: tiêu đề hai dòng có ô gộp, dòng "Đơn vị tính", dòng đánh số cột, dòng mục I, II có số cộng, một hợp đồng "Đang thi công"), rồi sửa hợp đồng đang thi công bằng ô gõ tay và xem bảng sức đổi theo.
- **Phần B**, tự tìm: bảng "Sức của công ty" khớp phép tính của `lib/own-fit.js`, loại việc chỉ ghi ở ô Hạng mục chính (khoan phụt trong hợp đồng hồ chứa) có tên hợp đồng mà không ra con số, và gói khoan phụt vì thế chỉ là "sát ngưỡng"; tạo bộ săn từ bảng kê (gõ từng phím, ô đang gõ không được vẽ lại); bộ săn "chỉ gói vừa sức" và "ghi mức hợp" chạy thật với e-GP giả, đọc tin ở **Telegram giả**;
  khai thêm một hợp đồng lớn thì gói từng bị bỏ được báo như gói mới; trang Tìm theo từ gợi ý có dòng mức hợp trên từng gói chưa mở, đổi theo khi bảng kê đổi; chưa khai gì mà bật xét năng lực.
- **Phần C** (4.35.0): nhân sự chủ chốt, thiết bị thi công, xem mục 20.
- **Phần D**: năm cỡ cửa sổ không tràn ngang ở trang Hợp đồng tương tự và trang Năng lực công ty, không lỗi console.

Ba điều bài này **không** chứng minh:

1. Chưa có tệp nào do **Microsoft Excel thật** ghi (máy phát triển không có Excel). Bộ đọc `lib/xlsx-read.js` được thử với tệp do LibreOffice 24.2 ghi, tệp do xlsxwriter 3.3.7 và openpyxl 3.1.5 ghi (năm bảng kê kiểu doanh nghiệp ở
   `tests/fixtures/`, dựng bằng `tao-bang-ke-thu.py`, đọc ở `tests/bang-ke-excel-434.test.mjs`). Các kiểu bảng này do người viết phần mềm dựng theo hiểu biết của mình, chưa phải bảng kê thật của một công ty nào, tệp do chính phần mềm ghi, và các kiểu Excel hay ghi được dựng tay ở
   `tests/doc-excel-434.test.mjs` (chữ nhiều đoạn, tiền tố `x:`, đường dẫn tuyệt đối, lịch 1904, mục ZIP để trống cỡ ở đầu).
2. Hai ngưỡng 50% và 40% của mức hợp lấy theo lời Báo Đấu thầu trích ghi chú (13) Mẫu số 3A kèm Thông tư 79/2025/TT-BTC. **Bản gốc thông tư chưa được đối chiếu.** Các bài kiểm khoá cách tính theo hai ngưỡng đó, không chứng minh
   hai ngưỡng đó đúng với mọi hồ sơ; vì vậy trên màn hình và trong tin, kết quả luôn mang chữ "ước lượng" và tên hợp đồng đem ra so.
3. Playwright tự đổi tên mọi tệp tải về thành một mã ngẫu nhiên, nên kịch bản không kiểm được **tên tệp** trên đĩa. Tên tệp (từ 4.35.0 là `Mau-ke-khai-nang-luc.xlsx`, `Nang-luc-cong-ty-<ngày>.xlsx`, ngày theo giờ Việt Nam) được kiểm ở bài đơn vị.

Ngày trong bảng kê thử tính theo năm hiện tại (hợp đồng chỉ được đem ra so trong 5 năm): ghi cứng năm thì kịch bản tự hỏng khi sang năm mới. Phép tính theo một ngày cố định nằm ở `tests/vua-suc-434.test.mjs`.

| Thứ cần thử | Bài đơn vị | Mã |
|---|---|---|
| Giải nén deflate, mục lục ZIP, bảng chuỗi dùng chung, ô ngày, ô gộp, trang ẩn, `.csv` nhiều bảng mã, tệp hỏng và tệp quá cỡ | `tests/doc-excel-434.test.mjs` | `lib/xlsx-read.js` |
| Số tiền và ngày kiểu Việt Nam, đơn vị của cột, nhận cột theo tên, từng lỗi và điều cần xem lại của một dòng, dòng tổng (không nhầm "Cống" với "Cộng"), dán không có tiêu đề | `tests/bang-ke-excel-434.test.mjs` | `lib/contracts-sheet.js` |
| Tệp mẫu (trang hợp đồng, trang năng lực chung, trang hướng dẫn; từ 4.35.0 có năm trang), danh sách thả xuống, ô trống giữ kiểu cột; xuất rồi nạp lại không đổi gì | `tests/bang-ke-excel-434.test.mjs` | `lib/contracts-sheet.js`, `lib/xlsx.js` |
| Hợp đồng ghi thêm được gì, liên danh tính phần mình làm, nhập thêm và thay cả danh sách, lệnh nạp không bao giờ xoá sạch vì một tệp hỏng, tên tệp xuất | `tests/bang-ke-excel-434.test.mjs` | `lib/contracts.js`, `lib/handlers/contracts.js` |
| Loại việc đọc từ tên, sức của công ty, mức hợp của một gói ở từng tình huống, cụm nên tự tìm, câu "không báo N gói" | `tests/vua-suc-434.test.mjs` | `lib/own-fit.js` |
| Việc chính và hạng mục: "vừa sức" chỉ khi tên hợp đồng nói đúng loại việc của gói; loại việc chỉ ghi ở ô Hạng mục chính thì sát ngưỡng và bảng sức không ra số; hồ chứa và đập là một; khoan phụt là việc chuyên biệt; hồ, đập đứng sau một loại việc khác chỉ là nơi làm; gói đã trúng trên e-GP xếp loại theo tên gói | `tests/vua-suc-434.test.mjs` | `lib/own-fit.js` |
| Cấp công trình đã khai, hai công trình cấp thấp hơn liền kề, liên danh tự khai khi so với Chương III | `tests/vua-suc-434.test.mjs` | `lib/needs-fit.js` |
| Bảng kê kiểu nhà thầu hay làm: tiêu đề hai dòng có ô gộp, dòng "Đơn vị tính", dòng đánh số cột và tiêu đề lặp lại, dòng mục chia nhóm, ô ghi cả khoảng thời gian, cột "Thời gian thực hiện"; và những dòng trông giống mà không phải (hợp đồng đầu bảng toàn ô chữ, bảng đánh số La Mã, hợp đồng viết hoa) | `tests/bang-ke-excel-434.test.mjs` | `lib/contracts-sheet.js` |
| Hợp đồng đang thi công: lưu, nạp, xuất, nhận lại theo tên khi đã xong; không cho ra "vừa sức", bảng sức không ra số, Chương III chỉ là "phải xem thêm"; và đường đi nguyên phần nền từ danh sách hợp đồng tới tin Telegram | `tests/bang-ke-excel-434.test.mjs`, `tests/vua-suc-434.test.mjs` | `lib/contracts.js`, `lib/own-fit.js`, `lib/needs-fit.js`, `lib/runtime-needs.js` |
| Bộ săn "chỉ gói vừa sức" và "ghi mức hợp" chạy nguyên phần nền: tin đầu, khai thêm hợp đồng, đổi chế độ, chưa khai gì, chế độ chỉ xem | `tests/vua-suc-434.test.mjs` | `lib/runtime-hunt.js`, `lib/hunts.js`, `lib/hunt-news.js`, `lib/telegram-cards.js` |

Trên nhân Safari là kịch bản "KHAI NĂNG LỰC BẰNG EXCEL…" của `safari-app.mjs`: chọn tệp qua ô chọn tệp, tải tệp mẫu qua nút lưu tệp của lớp vỏ, tạo bộ săn, đọc tin ở Telegram giả trên iPad, xem trước bảng kê có ô gộp do xlsxwriter ghi; dán, tệp sai kiểu và gõ tay trên iPhone.

## 20. Nhân sự chủ chốt, thiết bị thi công (4.35.0)

Không có kịch bản riêng: phần này nằm trong hai kịch bản đã có, chạy như ở mục 17 và mục 19.

- `nang-luc-excel.mjs`, **phần C**, 9 bước: tệp mẫu năm trang; nạp một danh sách nhân sự và một danh sách xe máy "của công ty" không theo mẫu (dòng chưa ghi chức danh, số lượng ghi bằng chữ, dòng tổng, cột lạ, kiểm định đã hết hạn); xem trước từng dòng; thêm
  và thay cả danh sách (có hỏi lại); gõ tay với dòng nhắc "Phần mềm hiểu là…"; xoá phải bấm hai lần; lưu khung nghề không làm mất hai danh sách; xuất rồi nạp lại không đổi gì; nạp tệp ở trang Hợp đồng tương tự thì hai danh sách cũng vào; khung giấy tờ sắp hết
  hạn; thẻ ở trang Hôm nay; bản tin sáng gửi vào Telegram giả có mục "Giấy tờ năng lực tới hạn".
- `ho-so-moi-thau.mjs`, nhóm "Nhân sự chủ chốt, thiết bị thi công", 5 bước: bật hai bảng cho một gói (`/__mock/hsmt-nhan-su?no=IB…&bat=1`), đọc lại thì khung có hai hàng mới; chưa khai thì nói là chưa khai; khai rồi thì từng vị trí, từng loại máy được chấm
  Đủ, Phải xem, Thiếu kèm lý do, kết luận thành "đủ hợp đồng tương tự, còn thiếu nhân sự và thiết bị" và gói vào nhóm Phải xem lại; bổ sung đủ thì trở lại "đủ" mà không hỏi lại e-GP; gói đã đọc mà không có hai bảng thì dán hai bảng chép từ trang web vào
  (có dấu tab ngăn ô), phần hợp đồng tương tự giữ nguyên; bảng "Các gói đã đọc Chương III đòi gì" ở trang Năng lực công ty.
- Trên nhân Safari là kịch bản cuối của `safari-app.mjs` ("NHÂN SỰ CHỦ CHỐT, THIẾT BỊ THI CÔNG…"), 4 bước trên iPad và iPhone, và bài nâng cấp từ đúng tệp 4.34.0 đã phát hành. Kịch bản "MÀN CẢM ỨNG" đo thêm trang Hôm nay và trang Hợp đồng tương tự.

Hai bảng trong Chương III giả lập (`mock-hsmt.mjs`: `crewFor`, `STAFF_COLS`, `GEAR_COLS`) dựng theo tên cột của Mẫu E-HSMT xây lắp: "Vị trí công việc | Số lượng | Tổng số năm kinh nghiệm | Kinh nghiệm trong các công việc tương tự | Chứng chỉ/trình độ chuyên
môn" và "Loại thiết bị và đặc điểm thiết bị | Số lượng tối thiểu cần có". **Chưa có Chương III thật nào của e-GP có hai bảng này để đối chiếu.** Trên e-GP đây là biểu mẫu của Hệ thống ("Bảng số 02 (webform Hệ thống)", Báo Đấu thầu 22/04/2025), có gói không
nằm trong tệp Chương III; vì vậy có đường dán riêng. Bài này chứng minh phần mềm đọc đúng bảng dựng theo mẫu, không chứng minh được trên hồ sơ thật. Khi có ảnh hay tệp của một gói thật thì sửa `mock-hsmt.mjs` theo đó trước, rồi mới sửa `lib/chapter3.js`.

Hạn giấy tờ trong kịch bản tính theo ngày chạy (hôm nay cộng trừ mấy ngày): ghi cứng ngày thì kịch bản tự hỏng khi ngày đó trôi qua. Phép tính theo một ngày cố định nằm ở bài đơn vị.

| Thứ cần thử | Bài đơn vị | Mã |
|---|---|---|
| Nhận chức danh, loại máy, con số có đơn vị từ chữ; trình độ, hạng chứng chỉ, sở hữu hay thuê; chuẩn hoá, bỏ trùng, gộp khi nạp lại; giấy tờ sắp hết hạn theo giờ Việt Nam | `tests/nhan-su-thiet-bi-435.test.mjs` | `lib/resources.js` |
| So nhân sự: mỗi người một vị trí (ghép cặp), trình độ, hạng, số năm, chứng chỉ hết hạn, điều chưa khai, điều kiện máy không so được; số năm ghi có "hoặc", ghi nhiều mức, số năm làm công việc tương tự | `tests/nhan-su-thiet-bi-435.test.mjs` | `lib/resources.js` |
| So thiết bị: mỗi chiếc một dòng, công suất (khoảng, mức trần), hết kiểm định, máy thuê, dòng đòi lớn được chọn trước; bảng "các gói đã đọc đòi gì" | `tests/nhan-su-thiet-bi-435.test.mjs` | `lib/resources.js` |
| Tệp mẫu năm trang, xuất rồi nạp lại; danh sách không theo mẫu; từng lỗi của một dòng; ba chỗ dễ nhận nhầm (cột "Chứng chỉ hành nghề", ô dài không phải tên cột, danh sách xe máy bị đoán thành bảng kê hợp đồng); hai tệp do xlsxwriter và openpyxl ghi; lệnh xuất | `tests/nang-luc-excel-435.test.mjs` | `lib/resources-sheet.js`, `lib/handlers/contracts.js` |
| Bóc hai bảng từ PDF: tiêu đề lặp lại, hàng ngắt trang, ô chỉ ghi con số, dòng số lượng 0, dòng không đọc được số lượng (dấu "đọc thiếu"), bảng sau không có cột số thứ tự; bảng dán có dấu tab; dán riêng vào gói đã đọc | `tests/chuong-3-nhan-su-435.test.mjs` | `lib/chapter3.js`, `lib/runtime-needs.js` |
| Hai hàng mới và từng câu kết luận; bộ săn và thẻ Telegram xếp gói thiếu người, thiếu máy ở bậc "sát ngưỡng"; màn hình; lưu cài đặt, sao lưu, chế độ chỉ xem qua nguyên phần nền; trang Hôm nay; bản tin sáng | `tests/chuong-3-nhan-su-435.test.mjs` | `lib/needs-fit.js`, `lib/needs-view.js`, `lib/own-fit.js`, `lib/capability.js`, `lib/home-summary.js`, `lib/morning-bulletin.js` |

Hai tệp thử `tests/fixtures/danh-sach-xlsxwriter.xlsx` và `danh-sach-openpyxl-nhan-su.xlsx` dựng bằng `tests/fixtures/tao-danh-sach-thu.py` (xlsxwriter 3.3.7, openpyxl 3.1.5). Vẫn chưa có tệp nào do Microsoft Excel thật ghi. Mọi họ tên, biển số trong bài kiểm là bịa.

## 21. Cập nhật chủ đầu tư từ e-GP, tên đơn vị theo hồ sơ mới nhất (4.36.0)

```bash
MOCK_CHAOS=autoload,goiy,units=1,slow=900 node tools/test/mock-egp.mjs &
xvfb-run -a node tools/test/chu-dau-tu.mjs "$PWD/GiaoSuCuiBap" [thư-mục-ảnh]
```

`chu-dau-tu.mjs`, 10 bước, bấm thật trên trang Kế hoạch và trang Tìm gói thầu: trước khi cập nhật ô Chủ đầu tư chỉ có các Ban soạn sẵn và dòng mời cập nhật; bấm **Cập nhật từ e-GP** thì có dòng tiến độ với nút Dừng, tab đang xem không bị chuyển sang e-GP; xong
thì gõ tên CŨ của một công ty ra đúng một dòng dưới tên MỚI kèm "trước đây: …"; chọn thì thẻ ghi tên mới, ô ghi mã; tra kế hoạch theo mã ra cả hồ sơ đăng dưới tên cũ; mở lại trang (ô điền lại mã) thì dưới ô tự hiện thẻ tên mới; danh sách có UBND phường xã, sở
ngành, đơn vị còn mang tên cấp huyện nằm cuối và mờ; đang cập nhật mà bấm Tra cứu thì lượt cập nhật nhường, bấm "Đọc tiếp" thì chạy nốt; bấm Dừng; bốn cỡ cửa sổ không tràn ngang; không lỗi console. `slow=900` làm mỗi câu hỏi chậm gần một giây để kịp bấm giữa lượt.

Trên nhân Safari là kịch bản cuối của `safari-app.mjs` ("CẬP NHẬT CHỦ ĐẦU TƯ TỪ e-GP…"), 4 bước: ba bước trên iPad (cập nhật, tên mới, nhường lượt rồi đọc tiếp) và một bước trên iPhone với `bulk=1600`, tức tháng 03/2026 có 1.600 kế hoạch, nhiều hơn một câu hỏi
đọc được, phần mềm phải tự chia nhỏ. Kịch bản này bắt được hai chỗ chạm quá nhỏ có từ trước trong khung gợi ý (chữ "Xem nguồn" cao 21 px, nút × của thẻ 26×34 px). Bài nâng cấp nay chạy thêm từ đúng tệp 4.35.0 đã phát hành
(`tools/test/fixtures/cuibap-4.35.0-015c853ff04f.js.gz`).

### Nhóm công trình và loại việc của hợp đồng tự khai (4.36.0)

Không có kịch bản trình duyệt riêng: đây là phần thuần tính toán (`lib/work-kinds.js`, `lib/needs-fit.js`, `lib/own-fit.js`), kiểm bằng `tests/nhom-cong-trinh-436.test.mjs` (17 bài, mọi tên hợp đồng đều bịa) và chạy lại các kịch bản đã có dùng tới mức hợp
của gói (`nang-luc-excel`, `ho-so`, `tim-goi-y`, `telegram` trên Chromium; "KHAI NĂNG LỰC BẰNG EXCEL…", "HỒ SƠ MỜI THẦU ĐÒI GÌ…", "NHÂN SỰ CHỦ CHỐT…" trên nhân Safari). Bảng kê thật làm lộ ra lỗi là dữ liệu riêng của người dùng, không nằm trong kho.

### Bộ săn theo năng lực khi cụm nhiều hơn chỗ (4.36.1)

Phép chọn cụm (`suggestHunts`, `leftText` trong `lib/own-fit.js`) kiểm bằng `tests/bo-san-nang-luc-4361.test.mjs` (10 bài, tên bịa): mười bốn loại việc mà mười hai chỗ thì "cầu" (chỉ có ở ô Hạng mục chính của ba hợp đồng hồ chứa)
nhường chỗ cho "đê"; thiếu đúng một chỗ; vừa khít mười hai; đủ chỗ thì giữ nguyên thứ tự cũ; "cầu" có hợp đồng riêng thì giữ chỗ; tên hợp đồng không nói loại việc; hồ chứa và đập; câu trên màn hình. Trên giao diện: kịch bản `nang-luc-excel` có thêm
PHẦN E (Chromium), kịch bản "KHAI NĂNG LỰC BẰNG EXCEL…" có thêm một bước trên iPhone (nhân Safari), cùng bộ tên bịa đó. `tests/ghi-chu-phat-hanh-4361.test.mjs` chặn việc một dòng ghi chú phát hành dài quá 160 ký tự bị cắt cụt trong hộp "Có bản mới".

Bài Safari đầu-cuối trên CI chia **ba** phần từ 4.36.0 (`--phan 1/3`, `2/3`, `3/3`): mỗi nửa đã lên gần 29 phút, gặp máy CI tải gói cài chậm là chạm hạn 45 phút.

Dữ liệu thử (`mock-goi-y.mjs`, tuỳ chọn `owners`; trên máy chủ thử là `units=1`, `bulk=N`): các đơn vị ở Đồng Nai với kế hoạch ghi **ngày tuyệt đối** rải theo tháng từ đầu 2025, vì lượt cập nhật đọc theo tháng lịch. Có một công ty giữ mã mà đổi sang tên ngắn
hơn từ 09/2026; một phường và mười hai xã có kế hoạch sau 01/07/2025; một Ban của huyện chỉ có hồ sơ trước ngày đó; một Phòng của huyện còn đăng một kế hoạch đầu tháng 7/2025; một bản ghi ghi chủ đầu tư ở `procuringEntityName` (dạng bản ghi năm 2023); một bản
ghi không có mã đơn vị; một đơn vị ở tỉnh khác. Giờ ghi 09:00 và ngày tránh sát các mốc 1, 10, 20, cuối tháng, để máy chạy ở múi giờ nào thì một kế hoạch cũng nằm gọn trong đúng một khoảng ngày. **Mọi tên đơn vị và mã số là bịa.**

**Chưa chạy được trên e-GP thật** (tường lửa của e-GP chặn trình duyệt tự động từ máy phát triển; không lách). Ba điều bài này không chứng minh được: e-GP có ghi tên mới vào hồ sơ mới của một đơn vị đã đổi tên hay không (trong mã có ghi chú đã đo thật từ trước:
một mã mang hai tên "Trung Tâm Y tế Huyện Đức Linh" và "Trung tâm Y tế khu vực Đức Linh"); một tỉnh thật có bao nhiêu kế hoạch mỗi tháng và lượt cập nhật mất bao lâu; bản ghi kế hoạch thật có trường ngày đăng (`publicDate`) hay chỉ có ngày phê duyệt.

| Thứ cần thử | Bài đơn vị | Mã |
|---|---|---|
| Một mã nhiều tên: tên trên hồ sơ mới nhất đứng tên dù nạp theo thứ tự nào; hồ sơ không rõ ngày không thay được tên có ngày; tên chỉ khác chữ hoa; bản lưu từ trước 4.36.0; nạp lại danh bạ đã lưu không đổi gì; nhãn "hồ sơ gần nhất", "trước đây", "trước sáp nhập" (mốc đúng ngày 01/07/2025); ngày theo giờ Việt Nam | `tests/chu-dau-tu-436.test.mjs` (phần A) | `lib/organization-directory.js` |
| Nâng cấp từ bản trước: đọc lại một lần các hồ sơ còn trong máy để sửa tên ngay; máy không còn hồ sơ thì giữ tên và ghi "chưa rõ ngày hồ sơ", không ghi nhầm "trước sáp nhập"; kho đọc hỏng thì lần sau thử lại; danh bạ đã ghi bằng bản mới thì không đọc kho | `tests/chu-dau-tu-436.test.mjs` (phần A) | `lib/runtime-directory.js`, `lib/organization-directory.js` |
| Thứ tự gợi ý (sở ngành, xã phường, doanh nghiệp; đơn vị cũ nằm cuối), gõ tên cũ vẫn ra, nhóm đơn vị đoán từ tên; trang Hồ sơ chủ đầu tư lấy tên trên gói mới nhất | `tests/chu-dau-tu-436.test.mjs` (phần A) | `lib/organization-directory.js`, `lib/investor.js` |
| Các tháng phải đọc, khoảng ngày theo giờ Việt Nam, câu hỏi không lọc loại gói, chia nhỏ tháng đông, sổ các tháng đã đọc (kể cả sổ hỏng), hồ sơ làm chứng đúng cặp tên với mã, đếm theo nhóm, câu chữ của dòng cập nhật | `tests/chu-dau-tu-436.test.mjs` (phần B) | `lib/owner-scan.js`, `investor-input.js` |
| Chạy nguyên phần nền với e-GP giả: đọc đủ mọi tháng, kết quả đang xem vẫn nguyên; bấm lại; rớt mạng một tháng; tháng 1.600 kế hoạch; một ngày 1.600 kế hoạch; nhường lượt cho Tìm theo từ gợi ý và cho Kế hoạch; Dừng; các chốt chặn; đọc được mà không ghi được danh bạ (bộ nhớ đầy); bộ săn đang chạy ngầm phải nhường lượt cập nhật; tab e-GP không bị đưa lên trước; sổ nhớ độ chia cho lần sau; dữ liệu của bản trước đang mang tên cũ | `tests/chu-dau-tu-436.test.mjs` (phần C) | `lib/runtime-discover.js`, `lib/runtime-directory.js`, `background.js` |


## 22. Tìm nhanh một chủ đầu tư trên e-GP theo chữ đang gõ (4.37.0)

```bash
MOCK_CHAOS=autoload,goiy,units=1,slow=300 node tools/test/mock-egp.mjs &
xvfb-run -a node tools/test/tim-chu-dau-tu.mjs "$PWD/GiaoSuCuiBap" [thư-mục-ảnh]
```

`tim-chu-dau-tu.mjs`, 11 bước, bấm thật trên trang Kế hoạch và trang Tìm gói thầu: ở Đồng Nai gõ "công ty khai thác" thì dòng đầu khung gợi ý ghi danh sách trên máy chưa có đơn vị khớp, dòng **Tìm trên e-GP** đứng ngay dưới, dòng cập nhật cả tỉnh lùi xuống
làm lựa chọn thứ hai; bấm nút thì có dòng tiến độ dưới ô, tab đang xem không bị chuyển sang e-GP, khung gợi ý tự mở lại với công ty dưới tên MỚI kèm "trước đây: …" (công ty trong máy chủ thử đã đổi sang tên không còn chữ "khai thác"); chọn rồi tra kế hoạch
theo mã ra cả hồ sơ tên cũ lẫn tên mới; gõ tắt "cty tnhh mtv thủy lợi" ra ngay từ danh sách trên máy; "ubnd xã" hỏi e-GP ra mười hai xã; e-GP không có đơn vị nào thì câu trả lời nằm trong khung kèm nút **Tìm lại**; gõ một mã chưa gặp thì hỏi theo mã và dưới ô
tự hiện thẻ tên; đang tìm mà bấm Tra cứu thì lượt tìm nhường; chưa chọn đúng một tỉnh hoặc mới gõ một chữ cái thì không có nút; bốn cỡ cửa sổ không tràn ngang; không lỗi console.

Bước "nhường" cần e-GP trả lời chậm đúng lúc đó, nên máy chủ thử có thêm lệnh `/__mock/slow?ms=N` (đổi độ chậm của mọi phản hồi tìm kiếm giữa bài; `ms=0` là hết chậm). Cả bài chạy với `slow=300`, riêng bước đó tự đặt 6.000 ms rồi trả lại.

Trên nhân Safari là kịch bản cuối của `safari-app.mjs` ("TÌM NHANH CHỦ ĐẦU TƯ TRÊN e-GP…"), 3 bước: hai bước trên iPad (tìm ra công ty dưới tên mới, đủ chỗ chạm 44 px; gõ tắt, e-GP không có, nhường lượt) và một bước trên iPhone (dòng đứng đầu thì chữ trọn bề
ngang, nút nằm dưới và rộng hết khung; "ubnd xã" ra mười hai xã).

**Chưa chạy được trên e-GP thật.** Câu hỏi của lượt tìm (tên chủ đầu tư có đủ các chữ, khoanh mã tỉnh) là chính câu trang Kế hoạch vẫn gửi khi ô Chủ đầu tư ghi một cái tên, kiểu hỏi đó đã chạy thật từ các bản trước. Ba điều bài này không chứng minh được:
e-GP thật trả hồ sơ mới trước hay không (lượt tìm chỉ đọc sáu trang đầu, và câu hỏi thêm theo mã chỉ đọc một trang); e-GP có so chữ trên cả tên bên mời thầu lẫn tên chủ đầu tư như máy chủ thử hay không; lượt tìm thật mất bao lâu (màn hình ghi "thường xong trong
mươi giây" là ước lượng, chưa đo).

| Thứ cần thử | Bài đơn vị | Mã |
|---|---|---|
| Chữ gõ → chữ gửi e-GP: "cty" thành "công ty"; chữ viết tắt e-GP ghi cả hai kiểu (tnhh, mtv, ubnd, qlda…) thì không gửi; gõ toàn chữ tắt; mã đơn vị, mã số thuế gõ trần; giới hạn 12 chữ, 80 ký tự; chữ không đáng hỏi | `tests/tim-chu-dau-tu-437.test.mjs` (phần A) | `lib/unit-words.js` |
| Danh bạ hiểu chữ viết tắt ở cả hai phía; khớp đúng chữ đã gõ xếp trước khớp nhờ đọc chữ tắt; câu gõ không có chữ tắt thì kết quả như trước | `tests/tim-chu-dau-tu-437.test.mjs` (phần B) | `lib/organization-directory.js` |
| Câu hỏi của lượt tìm (không lọc ngày và loại gói, sáu trang; theo mã thì một trang), đếm đơn vị khớp theo chữ trọn vẹn, câu báo; dòng "Tìm trên e-GP", dòng đầu khung, dòng cập nhật rút gọn | `tests/tim-chu-dau-tu-437.test.mjs` (phần C) | `lib/owner-scan.js`, `investor-input.js` |
| Chạy nguyên phần nền với e-GP giả: ra công ty dưới tên mới bằng hai câu hỏi, sổ các tháng không đổi, kết quả đang xem vẫn nguyên; gõ tắt; mười hai xã không hỏi thêm; đơn vị chỉ có hồ sơ trước 07/2025; e-GP không có; theo mã; hơn sáu trang; rớt mạng ở câu đầu, ở câu hỏi thêm, bản ghi sai cấu trúc; các chốt chặn; hai lượt không chen nhau; nhường lượt tra của người dùng; tìm nhanh rồi cập nhật cả tỉnh; e-GP trả kế hoạch mà không tên nào có đủ các chữ đã hỏi | `tests/tim-chu-dau-tu-437.test.mjs` (phần D, 11 bài) | `lib/runtime-discover.js`, `background.js` |

Thử phá mã (sửa sai có chủ ý rồi xem bài kiểm có bắt được không): 59 chỗ trong sáu tệp trên, bắt đủ 59. Hai chỗ lọt ở lượt đầu (thứ hạng của khớp nhờ chữ viết tắt; câu đầu về đủ trang nhưng có bản ghi sai cấu trúc mà vẫn hỏi thêm) đã có bài kiểm riêng.
