# Hướng dẫn cài đặt: tài khoản Firebase và GitHub Pages

Làm theo thứ tự. Mất khoảng 30–45 phút cho lần đầu. Mọi thứ ở đây dùng gói miễn phí, không cần thẻ thanh toán.

Kết quả cuối: app chạy ở địa chỉ `https://<tên-github>.github.io/<tên-repo>/`, mở trên máy nào cũng đăng nhập được, tiến trình học lưu trên mây theo từng tài khoản.

Ghi chú: tên nút trong Firebase Console có thể đổi theo thời gian hoặc hiện tiếng Việt nếu trình duyệt để tiếng Việt. Hướng dẫn ghi tên tiếng Anh, kèm mô tả vị trí.

### Cách tìm một mục trong Firebase Console (giao diện mới)

Giao diện mới đã bỏ nhóm "Build" ở menu trái. Các mục giờ chia theo nhóm sản phẩm, ví dụ Authentication thường nằm trong **Security**, Firestore trong **Databases & Storage**. Tên nhóm có thể khác trên máy bạn, nên dùng một trong hai cách chắc chắn dưới đây:

- **Ô tìm kiếm:** gõ tên mục (ví dụ `Authentication`, `Firestore`) vào ô tìm kiếm ở thanh trên cùng của Console rồi chọn kết quả.
- **Sửa địa chỉ:** mở dự án, thanh địa chỉ có dạng `https://console.firebase.google.com/project/MA-DU-AN/overview`. Thay chữ `overview` ở cuối bằng `authentication` hoặc `firestore` rồi Enter.

Mã dự án (MA-DU-AN) thường có thêm vài ký tự ở cuối, khác với tên bạn đặt. Luôn lấy mã từ thanh địa chỉ sau khi bấm vào dự án trong danh sách, đừng tự gõ theo tên. Nếu gặp trang "This project does not exist or you do not have permission to view it", là do mã sai hoặc trình duyệt đang đăng nhập tài khoản Google khác (xem ảnh đại diện góc trên phải).

## 0. Cần có

- Một tài khoản Google (để vào Firebase Console).
- Một tài khoản GitHub.
- Git trên máy (Windows: cài Git for Windows từ git-scm.com).
- Thư mục `hsk-app` đã giải nén.

## 1. Tạo dự án Firebase

1. Mở https://console.firebase.google.com, đăng nhập Google.
2. Bấm **Create a project** (hoặc **Add project**).
3. Đặt tên, ví dụ `hsk-app-kha`. Ghi lại mã dự án (project ID) hiện bên dưới tên; mã này có thể có thêm ký tự ở cuối.
4. Bước hỏi Google Analytics: tắt đi (app không dùng). Bấm **Create project**, chờ xong rồi bấm **Continue**.

Dự án mới mặc định ở gói Spark (miễn phí). Không nâng gói.

## 2. Thêm web app, dán cấu hình, bật đăng nhập email

Lấy cấu hình:

1. Ở trang tổng quan dự án, bấm biểu tượng web `</>` (Add app > Web). Nếu không thấy, bấm bánh răng cạnh **Project Overview** ở góc trên trái > **Project settings**, kéo xuống mục **Your apps** > bấm `</>`.
2. Đặt tên app, ví dụ `hsk-web`. **Không** tích ô Firebase Hosting. Bấm **Register app**.
3. Màn hình hiện một đoạn `const firebaseConfig = { ... }`. Chép phần trong ngoặc nhọn. Lỡ đóng màn hình này thì vào lại **Project settings > Your apps**, chọn app `hsk-web`, mục **SDK setup and configuration** chọn **Config**.
4. Mở `js/config.js` bằng trình soạn thảo (Notepad, VS Code), thay `firebase: null,` bằng cấu hình vừa chép, ví dụ:

```js
  firebase: {
    apiKey: "AIza...",
    authDomain: "hsk-app-kha.firebaseapp.com",
    projectId: "hsk-app-kha",
    storageBucket: "hsk-app-kha.firebasestorage.app",
    messagingSenderId: "123456789",
    appId: "1:123456789:web:abc123"
  },
```

Giữ nguyên dấu phẩy cuối. `allowSignup: false` và `emulator: null` để nguyên.

Các giá trị này nằm công khai trong code trang web, đó là cách Firebase thiết kế. Thứ bảo vệ dữ liệu là luật bảo mật ở bước 4, không phải việc giấu `apiKey`.

Bật đăng nhập email:

5. Mở **Authentication** (ô tìm kiếm, hoặc đổi đuôi địa chỉ thành `/authentication`, xem phần "Cách tìm một mục" ở đầu) > **Get started**.
6. Tab **Sign-in method** > chọn **Email/Password** > bật công tắc đầu tiên (Email/Password). Không cần bật "Email link". Bấm **Save**.

## 3. Tạo cơ sở dữ liệu Firestore

1. Mở **Firestore Database** (ô tìm kiếm, hoặc đổi đuôi địa chỉ thành `/firestore`) > **Create database**.
2. Nếu được hỏi phiên bản (edition), chọn **Standard**.
3. Chọn vị trí (location). Gần Việt Nam nhất: `asia-southeast1` (Singapore). **Không đổi được sau khi tạo.**
4. Chọn **Start in production mode**. Bấm **Create**.

## 4. Dán luật bảo mật

1. Trong Firestore Database (đuôi địa chỉ `/firestore`), mở tab **Rules**.
2. Xoá hết nội dung đang có, dán toàn bộ nội dung file `firestore.rules` trong thư mục `hsk-app`.
3. Bấm **Publish**.

Luật này làm ba việc: chỉ email có trong danh sách mời mới dùng được; mỗi tài khoản chỉ đọc, ghi dữ liệu của chính mình; chặn mọi collection lạ.

## 5. Tạo tài khoản cho bạn

Tạo tài khoản đăng nhập:

1. Mở **Authentication** (đuôi địa chỉ `/authentication`) > tab **Users** > **Add user**.
2. Nhập email của bạn và một mật khẩu (ít nhất 6 ký tự, nên dài hơn). Bấm **Add user**.

Đưa email vào danh sách mời:

3. Mở **Firestore Database** (đuôi địa chỉ `/firestore`) > tab **Data** > **Start collection**.
4. Collection ID: `allowed` (đúng chữ thường như vậy). Bấm **Next**.
5. Document ID: email của bạn, **viết thường toàn bộ**, ví dụ `ten.ban@gmail.com`.
6. Thêm một trường cho có, ví dụ Field `ten`, Type `string`, Value `Kha`. Bấm **Save**.

Email trong `allowed` phải trùng từng ký tự với email đăng nhập (không có khoảng trắng thừa), chỉ khác là viết thường.

## 6. Mời người khác, thu hồi, đổi mật khẩu

Mời thêm một người: lặp lại bước 5 với email của họ (thêm user trong Authentication và thêm một document mới trong collection `allowed`, dùng nút **Add document**). Gửi họ địa chỉ app, email và mật khẩu tạm. Họ đổi mật khẩu bằng nút "Quên mật khẩu" ở màn hình đăng nhập, hoặc trong Cài đặt > Tài khoản.

Mỗi người có kho dữ liệu riêng, không ai đọc được tiến trình của người khác, kể cả bạn qua app. Bạn vẫn xem được mọi dữ liệu trong Firebase Console vì bạn là chủ dự án.

Thu hồi quyền một người:

- Xoá document email của họ trong `allowed`. Từ lúc đó họ không đọc, ghi được gì trên mây nữa.
- Nếu muốn chặn hẳn đăng nhập: Authentication > Users > menu ba chấm ở dòng của họ > **Disable account**.

Email đặt lại mật khẩu do Firebase gửi, có thể rơi vào thư rác.

## 7. Đưa app lên GitHub

1. Vào https://github.com/new, tạo repo mới, ví dụ `hsk-app`. Chọn **Public** (GitHub Pages miễn phí cần repo công khai). Không tích tạo README.
2. Mở cửa sổ lệnh (Windows: Git Bash hoặc PowerShell) trong thư mục `hsk-app`, chạy:

```
git init
git add .
git commit -m "HSK app: tài khoản và đồng bộ"
git branch -M main
git remote add origin https://github.com/<tên-github>/hsk-app.git
git push -u origin main
```

Thay `<tên-github>` bằng tên tài khoản GitHub. Lần đầu push, Git mở cửa sổ đăng nhập GitHub. Thư mục khoảng 30 MB, push mất vài phút tuỳ mạng.

3. Trên trang repo: **Settings > Pages**. Mục **Build and deployment**, Source chọn **Deploy from a branch**, Branch chọn `main` và thư mục `/ (root)`. Bấm **Save**.
4. Chờ 1–3 phút. Trang Pages hiện địa chỉ `https://<tên-github>.github.io/hsk-app/`.

Repo công khai nghĩa là ai cũng xem được code và cấu hình Firebase. Tiến trình học thì không, vì nó nằm trong Firestore và luật ở bước 4 chặn người lạ.

## 8. Cho phép tên miền GitHub đăng nhập

1. Mở **Authentication** (đuôi địa chỉ `/authentication`) > tab **Settings** > **Authorized domains** > **Add domain**.
2. Nhập `<tên-github>.github.io` (không có `https://`, không có `/hsk-app`). Bấm **Add**.

Thiếu bước này, đăng nhập báo lỗi tên miền chưa được phép. `localhost` có sẵn trong danh sách, nên chạy thử trên máy qua `http://localhost:8000` vẫn đăng nhập được.

## 9. Kiểm tra

1. Mở địa chỉ Pages, đăng nhập bằng tài khoản ở bước 5.
2. Học vài thẻ. Chấm nhỏ trên thanh điều hướng chuyển xanh khi đã lưu lên mây (cam: đang chờ đẩy lên, rỗng: đang offline, đỏ: lỗi).
3. Mở app trên máy thứ hai (hoặc điện thoại), đăng nhập cùng tài khoản. Tiến trình vừa học phải hiện ra.
4. Firestore Database > Data: thấy `users` > mã tài khoản của bạn > các collection `cards`, `logdays`.

Mang tiến trình từ bản cũ sang: nếu trước đây bạn học bằng cách mở `index.html` trực tiếp (`file://`), dữ liệu đó nằm riêng trong trình duyệt và địa chỉ GitHub không đọc được. Cách chuyển:

1. Mở bản cũ như trước, vào Cài đặt, bấm nút Xuất file sao lưu, lưu file JSON.
2. Mở bản trên GitHub, đăng nhập, vào Cài đặt > **Khôi phục từ file**, chọn file đó. App nâng cấp dữ liệu cũ lên phiên bản mới và đưa lên tài khoản. Lưu ý: khôi phục sẽ thay toàn bộ dữ liệu đang có trong tài khoản (app chụp bản sao lưu trước), nên làm việc này trước khi học trên bản mới.

Nếu đã học ở chế độ không tài khoản trên chính địa chỉ GitHub (trước khi dán cấu hình), lần đăng nhập đầu app tự hỏi có gộp vào tài khoản không.

## 10. Cập nhật app sau này

1. Sửa code hoặc dữ liệu.
2. Chạy `node tools/build-sw.mjs` (cần Node.js 22) để app trên các máy biết có bản mới.
3. `git add .`, `git commit -m "..."`, `git push`. GitHub Pages tự đăng bản mới sau 1–3 phút. Lần mở app kế tiếp tải bản mới.

Tiến trình học không mất khi cập nhật: nó nằm trên Firestore và trong IndexedDB, tách khỏi code. Nếu bản mới đổi cấu trúc dữ liệu, thêm bước nâng cấp vào `js/core/schema.js` (xem README). App tự nâng cấp dữ liệu cũ và giữ bản sao lưu trước khi nâng cấp.

## 11. Giới hạn miễn phí

Gói Spark của Firestore cho mỗi ngày: 50.000 lượt đọc, 20.000 lượt ghi, 20.000 lượt xoá, 1 GiB lưu trữ; hạn mức đặt lại khoảng nửa đêm giờ Thái Bình Dương (khoảng 14–15 giờ chiều giờ Việt Nam). Nguồn: https://firebase.google.com/docs/firestore/quotas

Ước tính (của tôi, chưa đo trên dự án thật): một buổi học 20 phút ghi khoảng vài chục đến 100–200 lượt (mỗi thẻ học là một lượt, gộp theo đợt), mỗi lần mở app đọc phần thay đổi kể từ lần trước. Vài người học hằng ngày dùng xa dưới hạn mức. Việc tốn nhất là khôi phục một file sao lưu lớn hoặc Xoá dữ liệu: mỗi thẻ một lượt ghi hoặc xoá.

Vượt hạn mức thì Firestore từ chối đến khi đặt lại. App vẫn học được offline và đẩy lên sau, không mất dữ liệu.

Authentication bằng email/mật khẩu không tính phí theo số người dùng ở mức dùng này.

## 12. Mở đăng ký tự do (khi cần)

Hiện chỉ người được mời mới vào. Muốn ai cũng tự tạo tài khoản:

1. `js/config.js`: đổi `allowSignup: false` thành `allowSignup: true`. Màn hình đăng nhập hiện thêm dòng "Chưa có tài khoản? Tạo tài khoản".
2. `firestore.rules`: trong hàm `isMember()`, đổi phần thân thành `return signedIn();`. Dán lại vào tab Rules, bấm **Publish**.
3. Chạy `node tools/build-sw.mjs`, commit, push.

Cân nhắc trước khi mở: bất kỳ ai có địa chỉ app đều tạo được tài khoản và dùng chung hạn mức miễn phí của bạn. Dữ liệu từng người vẫn tách riêng. Nếu chỉ thêm vài người, mời từng người (bước 6) an toàn hơn.

## 13. Xử lý sự cố

| Hiện tượng | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| Firebase báo "This project does not exist or you do not have permission" | Mã dự án trong địa chỉ sai, hoặc đăng nhập nhầm tài khoản Google | Về trang chủ Console, bấm vào dự án để lấy mã đúng từ thanh địa chỉ; kiểm ảnh đại diện góc trên phải |
| Đăng nhập báo tên miền chưa được phép | Thiếu bước 8 | Thêm `<tên-github>.github.io` vào Authorized domains |
| Đăng nhập được nhưng hiện màn hình "Chưa vào được" | Email chưa có trong `allowed`, hoặc Document ID có chữ hoa hay khoảng trắng | Kiểm lại bước 5, Document ID viết thường, đúng từng ký tự |
| App vẫn chạy chế độ không tài khoản sau khi dán cấu hình | Mở từ `file://`, hoặc `js/config.js` sai cú pháp | Mở qua địa chỉ Pages hoặc `http://localhost`; kiểm dấu phẩy, ngoặc trong `config.js` (F12 > Console xem lỗi) |
| Báo lỗi quyền (permission) khi đồng bộ | Chưa Publish luật ở bước 4, hoặc dán thiếu | Dán lại toàn bộ `firestore.rules`, bấm Publish |
| Chấm trạng thái rỗng, cam lâu, hoặc đỏ | Mất mạng, vượt hạn mức ngày, hoặc lỗi quyền | Học tiếp bình thường; app tự đẩy lên khi có mạng hoặc sau khi hạn mức đặt lại |
| Thanh báo "Tài khoản đã có dữ liệu từ bản app mới hơn" | Máy này còn chạy bản app cũ | Tải lại trang (Ctrl+Shift+R) để lấy bản mới |
| Trang GitHub hiện 404 | Pages chưa bật hoặc chưa xong | Kiểm bước 7.3, chờ vài phút |
| Không nhận email đặt lại mật khẩu | Thư rác, hoặc gõ sai email | Xem thư rác; hoặc chủ dự án đặt mật khẩu mới trong Authentication > Users |
