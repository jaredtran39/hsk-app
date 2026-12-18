// Phiên bản cấu trúc dữ liệu tiến độ và các bước nâng cấp (migration).
// Nguyên tắc: bản app mới không bao giờ xóa tiến độ cũ. Khi đổi cấu trúc, tăng CURRENT và thêm một bước
// chuyển bản ghi cũ sang dạng mới. Bước này chạy trên dữ liệu trong máy (một lần, có sao lưu tự động trước)
// và trên mọi bản ghi tải về từ tài khoản mà máy khác ghi bằng bản app cũ hơn.
//
// Cách thêm một bước mới (ví dụ CURRENT 2 -> 3):
//   1. Đặt CURRENT: 3.
//   2. Thêm steps[3] = { name: 'mô tả', record: function (store, rec) { ...; return rec; } }
//      - store: 'cards' | 'overrides' | 'kv' | 'log'
//      - Trả về bản ghi đã sửa. Được đổi khóa (ví dụ đổi id thẻ khi khóa từ trong dữ liệu đổi):
//        bộ chạy tự xóa bản ghi khóa cũ và lưu bản ghi khóa mới. Trả về null để bỏ bản ghi.
//   3. Chạy tools/test (xem README) để kiểm bước mới trên dữ liệu mẫu.
(function (H) {
  'use strict';
  var KEYPATH = { cards: 'id', overrides: 'key', kv: 'key', log: 'id' };

  var steps = {
    // Schema 1: bản 16/12/2026 trở về trước (chỉ lưu trên máy).
    // Schema 2: thêm tài khoản và đồng bộ. Mỗi dòng nhật ký học cần một mã riêng để gộp giữa các máy không bị trùng.
    2: {
      name: 'Gắn mã riêng cho từng dòng nhật ký học',
      record: function (store, rec) {
        if (store === 'log' && !rec.id) {
          rec.id = 'm' + Number(rec.t || 0).toString(36) + '-' + (rec.seq != null ? rec.seq : Math.random().toString(36).slice(2, 8));
        }
        return rec;
      }
    }
  };

  var S = H.schema = {
    CURRENT: 2,
    steps: steps,
    KEYPATH: KEYPATH,
    keyOf: function (store, rec) { return rec ? rec[KEYPATH[store]] : undefined; },
    // Nâng một bản ghi từ schema `from` lên CURRENT. Trả về bản ghi mới (bản sao) hoặc null.
    upgradeRecord: function (store, rec, from) {
      from = from || 1;
      if (!rec || from >= S.CURRENT) return rec;
      var r = JSON.parse(JSON.stringify(rec));
      for (var n = from + 1; n <= S.CURRENT; n++) {
        var st = steps[n];
        if (st && st.record) { r = st.record(store, r); if (!r) return null; }
      }
      return r;
    },
    describe: function (from) {
      var out = [];
      for (var n = (from || 1) + 1; n <= S.CURRENT; n++) if (steps[n]) out.push(steps[n].name);
      return out;
    }
  };
})(window.HSK = window.HSK || {});
