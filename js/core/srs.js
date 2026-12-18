// Lập lịch SM-2 với 4 mức: 1 Quên, 2 Khó, 3 Được, 4 Dễ. Tách riêng để sau thay bằng FSRS.
(function (H) {
  'use strict';
  var DAY = 86400000, MIN = 60000;
  var Q = { 1: 0, 2: 3, 3: 4, 4: 5 };            // đổi mức bấm sang thang chất lượng SM-2 (0–5)
  var LEARN_STEPS = [1 * MIN, 10 * MIN];          // bước học lại trong phiên khi quên hoặc thẻ mới

  function newCard(id, wordKey, type) {
    return { id: id, word: wordKey, type: type, state: 'new', ef: 2.5, reps: 0, interval: 0, due: 0, lapses: 0, step: 0, created: Date.now(), last: 0 };
  }

  // Trả về bản sao thẻ sau khi chấm
  function grade(card, g, now) {
    now = now || Date.now();
    var c = Object.assign({}, card), q = Q[g];
    c.last = now;
    if (g === 1) {
      if (c.state === 'review') { c.lapses += 1; c.reps = 0; c.interval = 1; }
      c.state = c.state === 'review' ? 'relearn' : 'learn';
      c.step = 0; c.due = now + LEARN_STEPS[0];
    } else if (c.state === 'new' || c.state === 'learn' || c.state === 'relearn') {
      // Thẻ đang học: Khó lặp lại bước hiện tại, Được sang bước sau, Dễ tốt nghiệp ngay
      if (g === 2) { c.due = now + LEARN_STEPS[Math.min(c.step, LEARN_STEPS.length - 1)]; c.state = c.state === 'new' ? 'learn' : c.state; }
      else if (g === 3 && c.step + 1 < LEARN_STEPS.length) { c.step += 1; c.due = now + LEARN_STEPS[c.step]; c.state = c.state === 'new' ? 'learn' : c.state; }
      else {
        var wasRelearn = c.state === 'relearn';
        c.state = 'review'; c.step = 0; c.reps = Math.max(c.reps, 0) + 1;
        c.interval = wasRelearn ? Math.max(1, c.interval) : (g === 4 ? 4 : 1);
        c.ef = Math.max(1.3, c.ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
        c.due = now + c.interval * DAY;
      }
    } else {
      // Thẻ ôn: công thức SM-2
      c.reps += 1;
      if (c.reps === 1) c.interval = 1;
      else if (c.reps === 2) c.interval = 6;
      else c.interval = Math.round(c.interval * c.ef);
      if (g === 2) c.interval = Math.max(1, Math.round(c.interval * 0.8));
      if (g === 4) c.interval = Math.round(c.interval * 1.3);
      c.ef = Math.max(1.3, c.ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
      c.due = now + c.interval * DAY;
    }
    return c;
  }

  // Ước lượng khoảng cách nếu bấm từng mức, để hiện dưới nút
  function preview(card, now) {
    now = now || Date.now();
    var out = {};
    [1, 2, 3, 4].forEach(function (g) { out[g] = fmt(grade(card, g, now).due - now); });
    return out;
  }
  function fmt(ms) {
    if (ms < 60 * MIN) return Math.max(1, Math.round(ms / MIN)) + ' phút';
    if (ms < DAY) return Math.round(ms / (60 * MIN)) + ' giờ';
    if (ms < 30 * DAY) return Math.round(ms / DAY) + ' ngày';
    if (ms < 365 * DAY) return Math.round(ms / (30 * DAY)) + ' tháng';
    return (ms / (365 * DAY)).toFixed(1) + ' năm';
  }
  function isDue(card, now) { return card.state !== 'new' && card.due <= (now || Date.now()); }

  H.srs = { newCard: newCard, grade: grade, preview: preview, isDue: isDue, GRADES: { 1: 'Quên', 2: 'Khó', 3: 'Được', 4: 'Dễ' } };
})(window.HSK = window.HSK || {});
