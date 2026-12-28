# ios-app/ — App Cùi Bắp cho iPad và iPhone

Một **vỏ gốc** (Swift, UIKit) quanh `WKWebView` — cùng nhân trình duyệt với Safari. App mở trang muasamcong rồi chạy
**đúng tệp `cuibap.js` của bản Safari** trong trang đó. Không có bản phần mềm thứ hai: mọi tính năng, mọi bản sửa của
bản Safari có mặt trong app mà không phải viết lại.

Khác với `mobile-app/` (dự án Expo làm từ 4.19.0, chỉ có Tìm gói · Kết quả · Chi tiết · Theo dõi): thư mục này mang
**toàn bộ** phần mềm như trên Safari.

## App làm thêm được gì so với dấu trang trong Safari

| Việc | Trong Safari | Trong app |
|---|---|---|
| Mở phần mềm | mở trang muasamcong rồi chạm dấu trang (hoặc cài bản tự mở) | chạm biểu tượng app |
| Lần mở đầu trên một máy mới | phải tải `cuibap.js` từ GitHub | chạy tệp **kèm theo app**, không cần GitHub |
| Thanh địa chỉ, thanh tab của Safari | chiếm chỗ | không có — phần mềm dùng trọn màn hình |
| Giữ máy thức khi bộ săn chạy | khoá thức của trình duyệt (Screen Wake Lock) | phần gốc của app giữ |
| In / lưu PDF, tệp tải về | tab mới của Safari | cửa sổ phụ trong app, bảng In và bảng Chia sẻ của hệ điều hành |

Những thứ **giống hệt** bản Safari: dữ liệu nằm trong máy (IndexedDB của trang muasamcong, trong vùng lưu riêng của
app), cách tra e-GP (trang muasamcong thật chạy trong các khung ẩn), cơ chế "hỏi trước khi cập nhật / quay về bản
trước", cập nhật ngầm.

**Dữ liệu của app và của Safari là hai nơi riêng.** Chuyển từ Safari sang app: ở Safari vào Kho gói › **Sao lưu dữ
liệu an toàn** để lấy tệp; trong app vào Cấu hình › Khôi phục và xóa dữ liệu › chọn tệp đó › **Nhập backup**.

## Cấu trúc

```
ios-app/
  project.yml                      dự án Xcode viết cho XcodeGen (tệp .xcodeproj không nằm trong kho)
  CuiBap/
    AppDelegate.swift              khởi động, một cửa sổ
    ShellViewController.swift      cửa sổ chính: WKWebView, màn chờ, cầu nối với trang, tải về, in
    ChildBrowserController.swift   cửa sổ phụ cho window.open (bản in, trang e-GP mở ở "tab mới")
    EGP.swift                      tên miền e-GP, tệp kèm theo, hộp thoại, chế độ thử (chỉ bản DEBUG)
    Info.plist, Resources/         biểu tượng, màu màn chờ, bản khai quyền riêng tư
    Resources/Web/                 (sinh ra khi dựng, không nằm trong kho) cuibap.js, nap-app.js, kem-theo.json
  scripts/
    chuan-bi.mjs                   ghi Resources/Web từ safari/dist (bản ổn định) hoặc từ mã nguồn (--tu-ma-nguon)
    tao-bieu-tuong.mjs             vẽ biểu tượng app 1024×1024 (có --logo để đặt logo công ty)
    thu-may-mo-phong.mjs           dựng + chạy thử trên máy mô phỏng với e-GP giả lập (CI gọi tệp này)
    thu-nghiem.js                  kịch bản chạy trong trang khi thử
```

### App và trang nói chuyện với nhau thế nào

App tiêm `nap-app.js` (sinh bởi `appBootstrap()` trong `safari/build.mjs`) vào cuối mỗi trang muasamcong, chỉ ở khung
chính. Đoạn mã đó gọi **bộ nạp đời 2** — cùng bộ nạp với dấu trang đời 2 và bản tự mở — theo thứ tự: bản đã lưu trong
máy → tệp kèm theo app → GitHub.

Trang gọi phần gốc qua `window.webkit.messageHandlers.gscb.postMessage({ type, … })` (có trả lời). Phần gốc **chỉ
nghe khung chính của một trang muasamcong**:

| `type` | Ai gọi | Phần gốc làm gì |
|---|---|---|
| `vai-tro` | `nap-app.js` | trả `chinh` (cửa sổ chính) hoặc `phu` (cửa sổ phụ — không mở Cùi Bắp ở đó) |
| `seed` | bộ nạp | trả nội dung `cuibap.js` kèm theo app (chỉ cho cửa sổ chính) |
| `san-sang` | Cùi Bắp, khi giao diện đã lên | gỡ màn chờ của app |
| `giu-thuc` | Cùi Bắp, khi bộ săn bật / tắt | bật / tắt "không cho máy ngủ" |
| `in` | `window.print()` | mở bảng In của hệ điều hành cho cửa sổ đang gọi |

Tệp kèm theo app là **bản ổn định** trong `safari/dist` tại lúc dựng. Sau đó phần mềm tự cập nhật như trên Safari
(tải ở nền, hỏi rồi mới đổi) — **không phải dựng lại app mỗi khi có bản phần mềm mới**. Chỉ cần dựng lại app khi sửa
mã Swift, hoặc khi bản dựng TestFlight sắp hết hạn.

## Dựng trên máy Mac

Cần Xcode 16 (CI dùng 16.4), Node 22, và XcodeGen (`brew install xcodegen`).

```bash
node ios-app/scripts/chuan-bi.mjs          # tệp kèm theo = bản ổn định trong safari/dist
cd ios-app && xcodegen generate && open CuiBap.xcodeproj
```

Trong Xcode chọn một máy mô phỏng iPad hoặc cắm iPad thật rồi bấm Run. Chạy trên máy thật cần chọn Team ở
*Signing & Capabilities* (tài khoản Apple miễn phí cũng chạy được trên máy của chính mình, bản dựng sống 7 ngày).

Chạy thử tự động như CI: `node ios-app/scripts/thu-may-mo-phong.mjs` (thêm `--may "iPad Air"` để chọn máy mô phỏng,
`--giu` để giữ máy mô phỏng mở sau khi xong).

## Kiểm thử trong CI

`.github/workflows/app-ios.yml` chạy trên máy macOS của GitHub mỗi khi `ios-app/`, `safari/` hoặc `GiaoSuCuiBap/` đổi:

1. Dựng app (Debug) kèm `cuibap.js` dựng **từ mã nguồn hiện tại**.
2. Bật máy chủ e-GP **giả lập** và proxy ánh xạ tên miền — đúng hai thứ bộ thử trên Linux dùng. App mở với tham số
   `-GSCBTestProxy 127.0.0.1:<cổng>`: mọi yêu cầu của WKWebView đi qua proxy đó; tên miền không được ánh xạ thì bị
   từ chối và ghi lại. Không yêu cầu nào tới muasamcong thật hay GitHub thật.
3. **Lượt 1** — máy chưa có gì, GitHub không vào được: Cùi Bắp phải tự mở bằng tệp kèm theo app, tìm "Lâm Đồng · Xây
   lắp" ra đúng *e-GP báo 137 · khớp 115*.
4. **Lượt 2** — tắt hẳn app rồi mở lại: phải mở từ bản lưu sẵn, tìm lại vẫn đúng.
5. Ảnh màn hình máy mô phỏng sau mỗi lượt nằm trong artifact `app-ios-may-mo-phong` và trong nhật ký.

Chế độ thử chỉ có trong bản **Debug** (`#if DEBUG`); bản Release không đọc tham số đó. Chứng chỉ thử (một gốc + một
chứng chỉ máy chủ) được tạo mới mỗi lượt, tự kiểm bằng `openssl verify` và bộ thẩm định của Apple
(`security verify-cert`) trước khi dựng app, và chỉ cài vào máy mô phỏng.

**Giới hạn của phép thử này:** là nhân WebKit thật của iOS, nhưng vẫn là máy mô phỏng — không có ngón tay, không có
mạng di động, không có trang muasamcong thật. Chưa có lượt chạy nào trên iPad thật.

## Đưa lên iPad thật qua TestFlight — việc của chủ kho

**Chưa làm lần nào.** Cần một tài khoản **Apple Developer Program** (99 USD mỗi năm). Em không tạo hộ được: Apple yêu
cầu chính chủ đăng ký, xác minh danh tính và thanh toán.

1. **Đăng ký** tại developer.apple.com/programs (đăng nhập bằng Apple ID của anh). Đăng ký *cá nhân* thường xong
   trong 1–2 ngày; đăng ký *tổ chức* cần mã D-U-N-S của công ty và lâu hơn.
2. **Tạo app** trong App Store Connect (appstoreconnect.apple.com) › Apps › dấu **+** › New App: nền tảng iOS, tên
   tuỳ anh, Bundle ID `vn.giaosucuibap.app` (đăng ký Bundle ID này trước ở developer.apple.com › Certificates,
   Identifiers & Profiles › Identifiers). Muốn mã khác thì đặt biến `IOS_BUNDLE_ID` của kho.
3. **Tạo khoá API**: App Store Connect › Users and Access › Integrations › App Store Connect API › tạo khoá với vai
   trò **App Manager**. Tải tệp `AuthKey_XXXX.p8` (chỉ tải được một lần), ghi lại **Key ID** và **Issuer ID**.
4. **Nhập bốn bí mật** vào kho GitHub (Settings › Secrets and variables › Actions › New repository secret):
   `APPLE_TEAM_ID` (developer.apple.com › Membership), `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` (dán nguyên nội
   dung tệp .p8). Giá trị bí mật chỉ máy dựng của GitHub đọc được; **đừng gửi chúng qua khung trò chuyện**.
5. **Chạy**: tab Actions › *App iOS — TestFlight* › Run workflow. Lượt này dựng bản Release, ký bằng chứng chỉ Apple
   cấp tự động qua khoá API, rồi tải lên. Apple xử lý xong (vài phút tới vài giờ) thì bản dựng hiện ở mục TestFlight.
6. **Cài**: trên iPad cài ứng dụng *TestFlight* của Apple, đăng nhập đúng Apple ID; thêm chính anh (và tối đa 100
   người trong nhóm) làm *Internal Tester* ở App Store Connect › TestFlight.

Điều cần biết trước khi trả tiền — phần này em viết theo tài liệu của Apple em nắm được, **anh nên xem lại trên trang
của Apple lúc đăng ký** vì chính sách có thể đã đổi:

- Bản dựng TestFlight **hết hạn sau 90 ngày**: mỗi quý phải chạy lại bước 5 một lần (một lần bấm).
- Người thử nội bộ (*internal*) không qua xét duyệt. Mời người ngoài nhóm (*external*) hoặc đưa lên App Store thì
  Apple xét duyệt, và một app bọc quanh trang web của cơ quan nhà nước **nhiều khả năng bị từ chối** — em khuyên
  chỉ dùng TestFlight nội bộ.
- Lượt TestFlight **chưa chạy thật lần nào**, vì chưa có tài khoản để thử. Lần chạy đầu có thể vướng ở khâu ký; nhật
  ký của lượt chạy sẽ cho biết vướng ở đâu.

## Quy tắc khi sửa

- App **không được có lô-gic nghiệp vụ**. Thêm tính năng thì thêm vào tiện ích (`GiaoSuCuiBap/`) — bản Safari và
  app nhận cùng lúc.
- Lời nhờ mới giữa trang và phần gốc: thêm vào bảng ở trên, vào `userContentController(_:didReceive:replyHandler:)`
  và vào `tests/app-ios-425.test.mjs`. Phần gốc chỉ nghe khung chính của trang muasamcong — giữ nguyên điều đó.
- Đổi mã do `loaderCore()` sinh ra là đổi cả dấu trang đời 2 đã cài trên máy người dùng: phải tăng `NAP_VERSION`
  (`tests/safari-nap2-425.test.mjs` ghim mã băm).
- Chế độ thử chỉ nằm trong `#if DEBUG` và chỉ làm một việc: đặt proxy. App **không bao giờ tự nhận một chứng chỉ**, kể cả
  khi thử — mọi lời hỏi xác thực giao cho hệ điều hành; bài thử đưa gốc thử vào kho tin cậy của máy mô phỏng.
