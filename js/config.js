// Cấu hình tài khoản và đồng bộ tiến độ (Firebase).
// Để firebase: null thì app chạy "chế độ trên máy": không cần đăng nhập, tiến độ chỉ lưu trên trình duyệt đang dùng.
// Cách lấy cấu hình: xem HUONG-DAN-CAI-DAT.md, bước 2.
window.HSK = window.HSK || {};
HSK.config = {
  firebase: {
  apiKey: "AIzaSyD92LLL719o6a7uI2WxEpFv9e2I7BYhE9s",
  authDomain: "hsk-app-50a29.firebaseapp.com",
  projectId: "hsk-app-50a29",
  storageBucket: "hsk-app-50a29.firebasestorage.app",
  messagingSenderId: "755503795855",
  appId: "1:755503795855:web:903506afe91cd8067b2afa",
  measurementId: "G-8WFD5PTDRH"
 },

  // false: chỉ người được mời mới dùng được (không có nút tự tạo tài khoản).
  // true: hiện nút "Tạo tài khoản mới". Khi bật, sửa cả firestore.rules theo ghi chú trong file đó.
  allowSignup: false,

  // Chỉ dùng khi chạy thử với Firebase Emulator trên máy. Để null khi đưa lên mạng.
  // Ví dụ: emulator: { auth: "http://127.0.0.1:9099", firestoreHost: "127.0.0.1", firestorePort: 8080 }
  emulator: null
};
