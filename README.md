# HSK app (bản có tài khoản, 18/12/2026)

Web app tự học tiếng Trung theo HSK cho người Việt. Chuẩn mặc định: đề cương thi HSK 2025 (新版HSK考试大纲). Công tắc sang chuẩn GF 0025-2021 đã có trong Cài đặt nhưng chưa có dữ liệu.

## Chạy app

Mở `index.html` bằng trình duyệt (Chrome, Edge, Firefox, Safari). Không cần cài gì, không cần mạng, chạy được thẳng từ `file://`.

Tiến độ học lưu trong IndexedDB của trình duyệt, cài đặt lưu trong localStorage. Nếu trình duyệt chặn IndexedDB, app tự chuyển sang lưu bằng localStorage. Sao lưu bằng nút Xuất trong Cài đặt (file JSON), khôi phục bằng nút Nhập.

Phát âm dùng giọng đọc tiếng Trung có sẵn trong máy (Web Speech API). Máy chưa có giọng zh thì Cài đặt có hướng dẫn cài.

Phần Nói cần micro, mà trình duyệt chỉ cho dùng micro trên trang https hoặc `localhost`. Mở từ `file://` thì mọi phần khác vẫn chạy, riêng ghi âm bị chặn. Cách chạy có micro trên máy mình:

```
cd hsk-app
python -m http.server 8000
```

rồi mở `http://localhost:8000`.

## Cài thành app (PWA)

Khi mở qua https (ví dụ GitHub Pages) hoặc `http://localhost`, trình duyệt cho cài app lên màn hình chính, biểu tượng gấu trúc. App chạy offline nhờ service worker (`sw.js`): lần đầu lưu sẵn phần lõi (giao diện và dữ liệu cấp 1–2), dữ liệu cấp 3 trở lên lưu khi mở tới. Nút "Tải toàn bộ dữ liệu để dùng offline" ở Cài đặt > Ứng dụng lưu hết một lần (khoảng 17 MB). Mở thẳng từ `file://` thì không cài được, mọi phần học vẫn chạy.

Đăng lên GitHub Pages và bật tài khoản: làm theo `HUONG-DAN-CAI-DAT.md`, từng bước một. Sau mỗi lần sửa code hoặc build lại dữ liệu, chạy `node tools/build-sw.mjs` để service worker đổi phiên bản và tải bản mới.

## Dùng trên máy tính bảng và điện thoại

Giao diện ưu tiên máy tính bảng (iPad, tablet Android), sau đó tới điện thoại. Toàn bộ phần này nằm trong `css/responsive.css`, nạp sau cùng.

- Tablet dọc (khoảng 768–834 px): thanh điều hướng dưới, chữ và nút lớn hơn.
- Tablet ngang và máy tính (từ 900 px): cột điều hướng bên trái, nội dung rộng tới khoảng 1060 px. Thẻ ôn khi lật chia hai cột (mặt trước bên trái, đáp án bên phải). Trang chủ, danh sách từ, Cài đặt, Thống kê, menu Nghe và Nói dùng hai cột.
- Điện thoại nằm ngang: cũng dùng cột điều hướng trái để giữ chiều cao cho nội dung.
- Khi ôn thẻ, nút Lật thẻ, nút chấm điểm và nút "Bắt đầu học từ này" dính ở đáy màn hình, luôn trong tầm ngón cái.
- Khung tập viết to (tới 420–460 px trên tablet), chặn cuộn trang khi viết bằng ngón tay hoặc bút.
- Trên máy cảm ứng: nút cao tối thiểu 48 px, ẩn gợi ý phím tắt (Space, Enter, 1–4), không tự mở bàn phím ảo; khi đang gõ thì ẩn thanh điều hướng dưới để ô nhập không bị che.
- Tôn trọng vùng an toàn (tai thỏ, thanh home) và `dvh` cho Safari.

## Tài khoản và đồng bộ tiến trình

App có hai chế độ, chọn bằng `js/config.js`:

- Không tài khoản (`firebase: null`, mặc định): như các bản trước, tiến trình chỉ nằm trong trình duyệt. Mở từ `file://` luôn chạy chế độ này.
- Có tài khoản (dán cấu hình Firebase vào `firebase`): mở app phải đăng nhập bằng email và mật khẩu. Tiến trình (thẻ SRS, lịch sử học, bản ghi đè, cài đặt) lưu trên Firestore theo từng tài khoản, đồng bộ giữa các máy.

Cách hoạt động:

- Chỉ người được mời mới vào: bạn tạo tài khoản trong Firebase Console và thêm email vào danh sách `allowed`. Luật `firestore.rules` chỉ cho mỗi tài khoản đọc, ghi dữ liệu của chính mình.
- Offline trước: mọi thao tác ghi vào IndexedDB của máy (mỗi tài khoản một cơ sở dữ liệu riêng), xếp vào hàng chờ, rồi đẩy lên mây sau vài giây, khi có mạng lại, khi rời trang và 2 phút một lần. Mất mạng vẫn học bình thường. Chấm nhỏ trên thanh điều hướng cho biết trạng thái (xanh: đã lưu lên mây).
- Hai máy cùng sửa một thẻ: bản sửa sau cùng được giữ. Lịch sử học của hai máy được gộp, không mất dòng nào.
- Dữ liệu có số phiên bản (`js/core/schema.js`). Bản app mới đổi cấu trúc dữ liệu thì thêm một bước nâng cấp vào đó; app tự nâng cấp dữ liệu cũ, trên máy và trên mây, và chụp bản sao lưu trước khi nâng cấp. App không bao giờ xoá dữ liệu khi cập nhật. Một máy còn chạy bản cũ gặp dữ liệu mới hơn thì tạm dừng đồng bộ và báo cập nhật, không ghi đè.
- Máy giữ 5 bản sao lưu gần nhất (Cài đặt > Sao lưu và khôi phục), tạo trước khi nâng cấp, khôi phục từ file, xoá dữ liệu hoặc nhận lệnh xoá từ máy khác.
- Lần đầu đăng nhập trên máy đã học ở chế độ không tài khoản, app hỏi có gộp tiến trình cũ vào tài khoản không.
- Đăng xuất: app đẩy nốt dữ liệu chờ (hỏi lại nếu chưa đẩy được), rồi xoá bản sao trên máy đó.

Muốn mở đăng ký tự do sau này: xem mục 12 trong `HUONG-DAN-CAI-DAT.md`.

Thêm bước nâng cấp dữ liệu khi sửa app: tăng `CURRENT` trong `js/core/schema.js` và thêm `steps[N]`, một hàm nhận bản ghi cũ và trả bản ghi mới. Không đổi tên khoá (keyPath) của các kho dữ liệu.

## Có gì trong app

- Trang chủ: số thẻ đến hạn, từ mới còn trong ngày, chuỗi ngày học. Bốn nút bắt đầu học ngay: 5, 10, 20 phút và Tuỳ chọn (1–120 phút); nút dùng lần trước được tô đậm, hết giờ thì phiên dừng ở thẻ đang học. Thời gian mặc định chỉnh trong Cài đặt.
- Từ vựng: 11.000 mục HSK 1–9. Cả 9 cấp có nghĩa Việt và âm Hán Việt (AI soạn), pinyin, nghĩa Anh (cấp 7–9 thiếu 686 từ), từ loại. Từ HSK 1–3 có câu ví dụ có pinyin và nghĩa Việt. Xem theo cấp, theo bài (nhập CSV cột `hanzi,lesson`), theo bộ thủ. Tìm theo chữ, pinyin có hoặc không dấu, Hán Việt, nghĩa Việt, nghĩa Anh.
- Ôn tập SRS (SM-2, 4 mức Quên/Khó/Được/Dễ), 5 loại thẻ: nhận diện, nhớ lại, nghe, thanh điệu, viết (tắt mặc định). Phím tắt: Space lật thẻ, 1 đến 4 chấm điểm. Sổ tay lỗi gom thẻ quên từ 8 lần (đổi được).
- Chữ Hán: 3.088 chữ nhận diện HSK 1–9; cả 9 cấp có âm Hán Việt. 214 bộ thủ Khang Hy, trang chữ tách "Cấu tạo (theo dữ liệu)" và "Câu gợi nhớ (mẹo nhớ, không phải từ nguyên)".
- Tập viết với hanzi-writer: xem thứ tự nét, tô theo nét mờ, tự viết (sai 3 lần trên một nét thì hiện gợi ý), lưới 田 hoặc 米, bài nhìn nghĩa viết chữ, nghe rồi viết, viết nhanh 1 phút.
- Nghe: thanh của âm tiết đơn, tổ hợp thanh từ hai âm tiết, nghe chọn từ, nghe gõ pinyin, chính tả câu (gõ chữ Hán hoặc pinyin, hoặc xếp ô chữ), 15 hội thoại ngắn có câu hỏi (hai giọng nếu máy có hai giọng zh).
- Đọc (Giai đoạn 2): 63 bài đọc phân cấp HSK 1–3 từ kho hsk30, bật tắt pinyin trên đầu chữ, dịch Việt hoặc Anh, nghe từng câu hoặc cả bài, chạm từ để tra (pinyin, Hán Việt, nghĩa, thêm vào ôn tập), gạch chân chấm từ vượt cấp đang học. Bài tập tạo từ chính bài: hiểu nghĩa câu, điền từ, sắp xếp câu. Trang phân tích văn bản: dán đoạn bất kỳ, app tách từ, tô theo cấp, ước tính cấp.
- Nói (Giai đoạn 2): nhại theo từ và câu (ghi âm, nghe lại, nghe xen kẽ mẫu và bạn, đường cao độ trên thang Chao có tính biến điệu), đọc to có nhận dạng giọng nói và so từng âm tiết, trả lời ngắn theo hội thoại, nói từ từ khoá (từ HSK 3). Giữ bản ghi gần nhất của mỗi mục, tối đa 50 bản.
- Hình minh hoạ 2D tự vẽ theo lối tranh màu nước (màu loang trên giấy ngà, mép màu đậm khi khô, vân giấy, nét chì nâu mảnh): 15 hình con vật, cây cối, hoa quả và một cảnh núi non có gấu trúc, trúc, hạc ở trang chủ, màn hình trống, cuối buổi học, thẻ và trang của từ về con vật, cây cối. Hiệu ứng màu nước làm bằng ba bộ lọc SVG khai báo một lần trong trang (`#wc-defs` trong `js/ui/art.js`), không dùng ảnh. Ở chế độ tối, hình vẫn nằm trên mảng giấy sáng. Nền có mây loang trôi, lá và cánh hoa màu nước rơi nhẹ, tắt được trong Cài đặt, tự dừng khi máy bật giảm chuyển động.
- Thống kê (Giai đoạn 3): tiến độ từng cấp (đã học, đang nhớ, thuộc), tỷ lệ nhớ 30 ngày, số thẻ đến hạn 7 ngày tới, thời gian học theo ngày, kết quả theo kỹ năng, các cặp thanh hay nghe nhầm.
- Cài đặt: chuẩn, cấp (HSK 1 đến HSK 7–9), số từ mới mỗi ngày, loại thẻ, kiểu pinyin, màu thanh điệu, giao diện sáng tối, cỡ chữ Hán, giọng đọc, tốc độ, xuất nhập, xóa dữ liệu.

Dữ liệu nguồn chỉ đọc. Sửa nghĩa, âm Hán Việt, nhãn, câu gợi nhớ trong app được lưu riêng thành bản ghi đè (override), gắn nhãn "của bạn".

## Cấu trúc

```
index.html
manifest.webmanifest, sw.js, icons/   cài app (PWA)
css/        theme.css (biến màu, sáng tối), base.css, layout.css, components.css, art.css, study.css, responsive.css (tablet, điện thoại, cảm ứng)
js/config.js  cấu hình Firebase (null = không tài khoản), allowSignup
js/core/    util, settings, schema (phiên bản dữ liệu, bước nâng cấp), store (IndexedDB, hàng chờ, sao lưu), srs (SM-2, tách riêng để thay bằng FSRS), data, deck, app (router, khung)
js/cloud/   cloud.js (đăng nhập, gọi Firestore), sync.js (đồng bộ hai chiều)
js/lang/    pinyin.js (dấu thanh, biến điệu, tô màu), hanviet.js, segment.js (tách từ theo đề cương)
js/audio/   tts.js (phát âm), voice.js (ghi âm, cao độ YIN, thang Chao, nhận dạng giọng nói)
js/ui/      art.js (hình SVG tự vẽ, nền chuyển động)
js/views/   home, words, review, hanzi, write, listen, read, speak, settings, stats, login
vendor/hanzi-writer/, vendor/pinyin-pro/, vendor/firebase/ (nạp khi cần)
firestore.rules, firebase.json   luật bảo mật Firestore, cấu hình emulator
HUONG-DAN-CAI-DAT.md             các bước cài Firebase và GitHub Pages
data/
  meta.js              danh sách file theo chuẩn và cấp, nạp theo yêu cầu
  levels.js            cấp của 3.100+ chữ theo cả hai tài liệu
  radicals.js          214 bộ thủ
  hsk-2025-l1-2.js     từ vựng và chữ cấp 1–2
  hsk-2025-l3.js       từ vựng và chữ cấp 3
  hsk-2025-l4.js ... l6.js  mỗi cấp một file
  hsk-2025-l7.js       cấp 7–9 (một nhóm theo đề cương, khoảng 6,5 MB)
  readings.js          102 bài đọc cấp 1–7 (63 bài cấp 1–3 có bản dịch Việt) (kho hsk30, CC BY 4.0) kèm bản dịch Việt
  dialogues.js         15 hội thoại ngắn (AI soạn)
  strokes/             dữ liệu nét theo nhóm cấp
licenses/   giấy phép của từng nguồn
tools/      script tải nguồn, build và kiểm dữ liệu; generated/ chứa nội dung AI soạn theo lô <= 100 mục; test/ kiểm thử chế độ tài khoản
```

Chia file theo cấp: HSK 1–2 một file, HSK 3 một file, từ HSK 4 trở đi mỗi cấp một file (`data/hsk-2025-l3.js`, `data/hsk-2025-l4.js`...). Mỗi file chứa cả từ vựng và chữ của cấp đó. Mọi file dữ liệu là script thường gán vào `window.HSK`, không dùng module hay `fetch()`.

## Build lại dữ liệu

Cần Node.js 22 trở lên. Không cài gói npm nào.

```
node tools/fetch-sources.mjs          # tải nguồn vào tools/raw/ (sau proxy: NODE_USE_ENV_PROXY=1)
node tools/build-data.mjs --levels=1,2,3,4,5,6,7  # sinh data/*.js (7 = nhóm 7–9)
node tools/validate-data.mjs          # kiểm dữ liệu, in báo cáo ra tools/coverage-report.md
node tools/build-sw.mjs               # sinh lại sw.js với danh sách file mới
```

`tools/raw/` không nằm trong bộ bàn giao (63 MB), chạy lại `fetch-sources.mjs` để tải.

## Kiểm thử chế độ tài khoản

Không cần cho việc chạy app. Cần Node.js 22 và Java 21 trở lên (cho Firebase emulator).

```
cd tools/test
npm install
npm test
```

`emu-adapter.test.js` kiểm phần gọi Firebase và luật bảo mật (20 kiểm tra). `e2e.test.js` chạy cả app trong trình duyệt giả lập với hai máy giả và một tài khoản (46 kiểm tra: đăng nhập, mời, đồng bộ, offline, xung đột, nâng cấp dữ liệu, xoá, sao lưu, đăng xuất). Log có dòng `PERMISSION_DENIED` là đúng: đó là các ca kiểm việc bị chặn.

## Nguồn dữ liệu và giấy phép

| Dữ liệu | Nguồn | Giấy phép | Trạng thái |
|---|---|---|---|
| Danh sách 11.000 mục từ, pinyin, từ loại theo đề cương 2025; 3.088 chữ nhận diện | harukicoder/hsk30, `corpus/syllabus2025/` (trích từ PDF đề cương chính thức) | Mã MIT. Bảng dữ liệu: trích xuất dữ kiện, tác giả không nhận quyền sở hữu, gỡ nếu cơ quan phát hành phản đối | Đã dùng |
| 1.200 chữ viết tay 2025; bảng cấp chuẩn 2021 | Gói hsk30 0.3.0 (`src/hsk30/data/`) | MIT | Đã dùng |
| Danh sách chuẩn 2021 kèm pinyin, từ loại, phồn thể | ivankra/hsk30 | MIT (dữ liệu gốc là văn bản của Bộ Giáo dục TQ) | Đã dùng |
| Nghĩa tiếng Anh, cách đọc của chữ | CC-CEDICT, lấy qua drkameleon/complete-hsk-vocabulary | CC BY-SA 4.0 (CC-CEDICT). Kho drkameleon ghi MIT nhưng phần nghĩa vẫn theo CC BY-SA | Đã dùng |
| Cấu tạo IDS, bộ thủ, loại chữ, gợi ý từ nguyên | Make Me a Hanzi, `dictionary.txt` | LGPL v3+ | Đã dùng |
| Dữ liệu nét | hanzi-writer-data 2.0.1 | Arphic Public License | Đã dùng (gói lại theo cấp) |
| Thư viện tập viết | hanzi-writer 3.7.3 (`vendor/hanzi-writer/, vendor/pinyin-pro/ (nạp khi cần)`) | MIT | Đã dùng |
| Đăng nhập, đồng bộ (SDK Firebase compat 13.5.1, `vendor/firebase/`) | npm firebase | Apache 2.0 | Đã dùng |
| Đổi văn bản sang pinyin (câu AI soạn, văn bản dán vào) | pinyin-pro 3.29.5 (`vendor/pinyin-pro/`) | MIT | Đã dùng |
| Bài đọc phân cấp: 63 bài cấp 1–3 (trong 102 bài), 369 câu ví dụ lấy từ đây | HSK 3.0 Graded Reader Corpus, Alvaro Serrano (harukicoder/hsk30, `corpus/`) | CC BY 4.0. Đã thay đổi: tách dấu câu, thêm bản dịch Việt | Đã dùng |
| CC-CEDICT bản gốc (mdbg.net) | MDBG | CC BY-SA 4.0 | Máy build hiện tại không truy cập được |
| Unihan (kVietnamese) | unicode.org | Unicode License | Máy build hiện tại không truy cập được |
| Câu ví dụ | Tatoeba | CC BY 2.0 FR | Máy build hiện tại không truy cập được |
| Nghĩa tiếng Anh cho 6 mục CC-CEDICT bản drkameleon thiếu (你好, 一下, 没事, 那个, 这个, 哪个) | chinesenotes.com, hbreader.org, Wiktionary; đường dẫn từng mục ghi trong `src.enUrl` | CC BY-SA 3.0 (Chinese Notes), CC-CEDICT (hbreader), CC BY-SA 4.0 (Wiktionary) | Đã dùng |

Do AI soạn, gắn `src: "ai"` và hiện nhãn "AI – cần kiểm" trong app: nghĩa tiếng Việt và âm Hán Việt (cấp 1–9), nhãn khớp nghĩa Hán Việt (khớp, gần nghĩa, bẫy nghĩa, hoặc để trống khi không nhãn nào hợp), tên và nghĩa tiếng Việt của 214 bộ thủ, câu gợi nhớ của 657 chữ, 631 câu ví dụ tự soạn, bản dịch Việt của 611 câu bài đọc và 63 tên bài, 15 hội thoại và câu hỏi. Pinyin của câu tự soạn sinh bằng pinyin-pro, có sửa một số chữ đa âm (得, 只, 长, 还, 儿 hoá), gắn nhãn "pinyin tự động".

Khi đưa lên GitHub Pages công khai: phần nghĩa tiếng Anh theo CC BY-SA, phần lấy từ Make Me a Hanzi theo LGPL, dữ liệu nét theo Arphic Public License. Thư mục `licenses/` giữ văn bản giấy phép và ghi công.

## Độ phủ dữ liệu (đề cương 2025)

Chi tiết trong `tools/coverage-report.md`. Tóm tắt:

- Từ: 300 + 200 + 500 = 1.000, khớp số công bố. Nghĩa Anh, nghĩa Việt, Hán Việt, câu ví dụ 100%. Từ loại thiếu ở 16 cụm cố định (你好, 为什么...).
- Chữ: 246 + 125 + 284 = 655, khớp số công bố. Pinyin, Hán Việt, bộ thủ, dữ liệu nét, câu gợi nhớ 100%. Cấu tạo IDS 85–89% tuỳ cấp.
- Câu ví dụ: 1.000 câu, 369 lấy từ kho bài đọc, 631 tự soạn. Mọi câu chứa từ đích, không câu nào có từ vượt cấp của từ đích (kiểm bằng tách từ theo đề cương).
- Bài đọc cấp 1–3: 63 bài, 577 câu, 100% có bản dịch Việt. Hội thoại: 15 bài, 59 câu, 30 câu hỏi, không có từ vượt cấp.
- Cấp 4, 5, 6: 1.000 + 1.600 + 1.800 từ, khớp số công bố. Nghĩa Việt và Hán Việt 100%; nghĩa Anh 98%, 98%, 95%. Chữ 441 + 431 + 413: pinyin, Hán Việt, bộ thủ, nét 100%. Chưa có câu ví dụ và câu gợi nhớ.
- Cấp 7–9: 5.600 từ, 1.148 chữ. Pinyin, nét, nghĩa Việt, Hán Việt 100%; nghĩa Anh 88%; từ loại 92%. Nhãn khớp nghĩa Hán Việt: 1.434 khớp, 76 gần nghĩa, 66 bẫy nghĩa, 4.024 để trống. Chưa có câu ví dụ.
- Bài đọc cấp 4–7: 39 bài, 574 câu, mới có bản Anh.

## Giới hạn đã biết

- Chưa có dữ liệu chuẩn GF 0025-2021; công tắc trong Cài đặt hiện "chưa có dữ liệu".
- Cấp 7–9 có 686 từ không có nghĩa Anh để đối chiếu, nên nghĩa Việt AI của các từ này cần kiểm kỹ hơn. Thành ngữ bốn chữ cũng nên kiểm trước.
- Cấp 4 trở lên chưa có câu ví dụ, chữ cấp 4 trở lên chưa có câu gợi nhớ, 39 bài đọc cấp 4–7 chưa có bản dịch Việt.
- Đề cương có 41 cặp từ đồng hình (cùng chữ, cùng pinyin, khác nghĩa, như 本 cấp 1 và cấp 5). Mục thứ hai mang khóa có hậu tố `#2`, nên hiện đủ số từ của mỗi cấp.
- Mọi nội dung AI chưa được người kiểm. Bảng kiểm `2026-12-15 Bang kiem noi dung AI HSK1-3.xlsx`, `2026-12-15 Bang kiem noi dung AI HSK4-6.xlsx` và `2026-12-16 Bang kiem noi dung AI HSK7-9.xlsx` liệt kê từng mục.
- Đường cao độ là gần đúng: ranh giới âm tiết chia đều theo thời gian, mức giữa lấy theo giọng người nói, mỗi bậc Chao quy ước khoảng 2,5 nửa cung. Dùng để thấy hướng lên xuống của thanh, không phải điểm số.
- Nhận dạng giọng nói (đọc to) đoán chữ theo ngữ cảnh, nên thanh điệu suy ra từ kết quả chỉ là gợi ý. Trình duyệt không có chế độ xử lý trên máy thì âm thanh được gửi lên dịch vụ của nhà cung cấp trình duyệt; app ghi rõ điều này ở trang Nói. Firefox chưa có nhận dạng giọng nói.
- Cấp của bài đọc theo đánh giá của tác giả kho hsk30; một số bài có tên riêng hoặc từ trên cấp, được gạch chân chấm khi đọc.
- Bài tập Đọc và chính tả tạo tự động từ câu có sẵn; phương án nhiễu của bài điền từ chọn theo cùng từ loại nên đôi khi vẫn hợp nghĩa.
- Đề cương 2025 ghi pinyin có biến điệu của 一 và 不 (yíbàn, bú kèqi); dữ liệu giữ nguyên như nguồn.
- Chất lượng giọng đọc phụ thuộc giọng zh cài trong máy. Giọng máy có thể đọc sai thanh với chữ đa âm.
- Đã chạy thử mọi màn hình bằng trình duyệt giả lập (jsdom): không lỗi console. Hình minh hoạ màu nước đã xem qua ảnh chụp bằng WebKit (engine của Safari) ở tablet, điện thoại, sáng và tối; chưa xem trên iPad thật. Chưa thử trên trình duyệt thật; phần ghi âm, cao độ và nhận dạng giọng nói cần kiểm tay trên Chrome hoặc Edge qua `localhost`.
