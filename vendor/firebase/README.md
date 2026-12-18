# Firebase JS SDK (bản compat) 13.5.1

Lấy nguyên từ gói npm `firebase@13.5.1` (file `firebase-app-compat.js`, `firebase-auth-compat.js`, `firebase-firestore-compat.js`), chỉ bỏ dòng `sourceMappingURL` cuối file.
Giấy phép: Apache License 2.0, bản quyền Google LLC. Văn bản giấy phép: `licenses/firebase-LICENSE.txt`.

Để cùng thư mục với app (không tải từ CDN) để app mở được khi mất mạng và service worker lưu sẵn được.
Nâng cấp: `npm pack firebase@<phiên bản>`, chép 3 file trên vào đây, rồi chạy `node tools/build-sw.mjs`.
