// Phát âm bằng speechSynthesis. Giao diện speak() giữ nguyên nếu sau này thay bằng file âm thanh trong data/audio/.
(function (H) {
  'use strict';
  var synth = window.speechSynthesis || null, voices = [];
  function refresh() { voices = synth ? synth.getVoices() : []; return voices; }
  if (synth) { refresh(); if ('onvoiceschanged' in synth) synth.onvoiceschanged = function () { refresh(); H.tts._onchange && H.tts._onchange(); }; }

  function zhVoices() {
    return refresh().filter(function (v) { return /^zh([-_](CN|Hans)|$)/i.test(v.lang) || /^cmn/i.test(v.lang); })
      .concat(refresh().filter(function (v) { return /^zh/i.test(v.lang) && !/^zh([-_](CN|Hans)|$)/i.test(v.lang); }));
  }
  // Chọn giọng: theo cài đặt, nếu không thì ưu tiên giọng chạy offline (localService)
  function pick() {
    var list = zhVoices(), want = H.settings.get('voice');
    if (want) { var v = list.filter(function (x) { return x.voiceURI === want; })[0]; if (v) return v; }
    return list.filter(function (x) { return x.localService; })[0] || list[0] || null;
  }
  function speak(text, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      if (!synth) { H.u.toast('Trình duyệt này không hỗ trợ đọc thành tiếng'); return resolve(false); }
      var v = pick();
      if (!v && !zhVoices().length) { H.u.toast('Máy chưa có giọng tiếng Trung. Xem hướng dẫn trong Cài đặt.', 3500); }
      synth.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = (v && v.lang) || 'zh-CN';
      if (v) u.voice = v;
      u.rate = opts.rate || H.settings.get('rate') || 0.9;
      if (opts.pitch) u.pitch = opts.pitch;
      if (opts.voice) { var ov = zhVoices().filter(function (x) { return x.voiceURI === opts.voice; })[0]; if (ov) { u.voice = ov; u.lang = ov.lang; } }
      u.onend = function () { resolve(true); };
      u.onerror = function () { resolve(false); };
      synth.speak(u);
    });
  }
  H.tts = { speak: speak, zhVoices: zhVoices, pick: pick, supported: !!synth };
})(window.HSK = window.HSK || {});
