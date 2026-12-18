// Luyện nói: ghi âm (MediaRecorder), đường cao độ (YIN), thang Chao, nhận dạng giọng nói (Web Speech API)
// Cần ngữ cảnh an toàn (https hoặc localhost) để dùng micro. Mọi xử lý âm thanh chạy trên máy, không gửi đi đâu.
// Riêng nhận dạng giọng nói: nếu trình duyệt không có chế độ xử lý trên máy (processLocally), âm thanh do trình duyệt gửi lên máy chủ của nhà cung cấp trình duyệt.
(function (H) {
  'use strict';
  var u = H.u, MAX_MS = 10000, MAX_RECS = 50;

  // ---------- Micro ----------
  function whyNot() {
    if (location.protocol === 'file:') return 'file';
    if (!window.isSecureContext) return 'insecure';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return 'nomedia';
    if (!window.MediaRecorder) return 'norecorder';
    return null;
  }
  var REASON = {
    file: 'Bạn đang mở app trực tiếp từ file (file://). Trình duyệt chặn micro ở chế độ này.',
    insecure: 'Trang không chạy qua https hoặc localhost nên trình duyệt chặn micro.',
    nomedia: 'Trình duyệt này không cho trang dùng micro.',
    norecorder: 'Trình duyệt này không có MediaRecorder để ghi âm.',
    denied: 'Trình duyệt hoặc khung xem đang chặn micro (chưa cấp quyền, hoặc trang đang chạy trong khung không được phép dùng micro).',
    nodevice: 'Không tìm thấy micro trên máy.'
  };

  // Bắt đầu ghi. Trả về { stop(): Promise<{blob,url,ms}> , level(): 0..1 }
  function start() {
    var why = whyNot();
    if (why) return Promise.reject(Object.assign(new Error(REASON[why]), { code: why }));
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } }).then(function (stream) {
      var types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
      var type = types.filter(function (t) { return MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t); })[0];
      var rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined), chunks = [], t0 = Date.now(), done, timer;
      var finished = new Promise(function (res) { done = res; });
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = function () {
        clearTimeout(timer);
        stream.getTracks().forEach(function (t) { t.stop(); });
        var blob = new Blob(chunks, { type: rec.mimeType || type || 'audio/webm' });
        done({ blob: blob, url: URL.createObjectURL(blob), ms: Date.now() - t0 });
      };
      // Mức âm lượng để vẽ vạch
      var ac, an, buf;
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); an = ac.createAnalyser(); an.fftSize = 512; ac.createMediaStreamSource(stream).connect(an); buf = new Float32Array(an.fftSize); } catch (e) { an = null; }
      rec.start();
      timer = setTimeout(function () { if (rec.state !== 'inactive') rec.stop(); }, MAX_MS);
      return {
        stop: function () { if (rec.state !== 'inactive') rec.stop(); if (ac) try { ac.close(); } catch (e) {} return finished; },
        finished: finished,
        level: function () { if (!an) return 0; an.getFloatTimeDomainData(buf); var s = 0; for (var i = 0; i < buf.length; i++) s += buf[i] * buf[i]; return Math.min(1, Math.sqrt(s / buf.length) * 6); }
      };
    }, function (e) {
      var code = e && (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') ? 'nodevice' : 'denied';
      throw Object.assign(new Error(REASON[code]), { code: code });
    });
  }

  // ---------- Lưu bản ghi gần nhất cho mỗi mục (tối đa 50 bản, xoá bản cũ nhất) ----------
  var memRecs = {};
  function save(id, blob) {
    if (H.store.isFallback()) { memRecs[id] = blob; return Promise.resolve(); }
    return H.store.put('recs', { id: id, t: Date.now(), blob: blob, size: blob.size }).then(function () {
      return H.store.all('recs');
    }).then(function (rows) {
      rows.sort(function (a, b) { return b.t - a.t; });
      return Promise.all(rows.slice(MAX_RECS).map(function (r) { return H.store.del('recs', r.id); }));
    }).catch(function () { memRecs[id] = blob; });
  }
  function load(id) {
    if (memRecs[id]) return Promise.resolve(memRecs[id]);
    if (H.store.isFallback()) return Promise.resolve(null);
    return H.store.get('recs', id).then(function (r) { return r ? r.blob : null; }).catch(function () { return null; });
  }

  // ---------- Cao độ (YIN, de Cheveigné và Kawahara 2002) ----------
  function decode(blob) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return Promise.reject(new Error('Trình duyệt không có Web Audio'));
    var ac = new AC();
    return blob.arrayBuffer().then(function (ab) {
      return new Promise(function (res, rej) { var p = ac.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
    }).then(function (buf) { try { ac.close(); } catch (e) {} return buf; });
  }
  function downsample(x, sr) {
    var f = Math.max(1, Math.floor(sr / 16000)); if (f === 1) return { x: x, sr: sr };
    var n = Math.floor(x.length / f), y = new Float32Array(n);
    for (var i = 0; i < n; i++) { var s = 0; for (var k = 0; k < f; k++) s += x[i * f + k]; y[i] = s / f; }
    return { x: y, sr: sr / f };
  }
  // Trả về mảng f0 (Hz hoặc 0 nếu không phát thanh), mỗi khung cách nhau hop giây
  function yinTrack(x, sr, opts) {
    opts = opts || {};
    var fmin = opts.fmin || 70, fmax = opts.fmax || 450, th = opts.threshold || 0.15;
    var W = Math.round(0.04 * sr), hop = Math.round(0.01 * sr), tauMin = Math.floor(sr / fmax), tauMax = Math.ceil(sr / fmin), N = W - tauMax;
    var d = new Float32Array(tauMax + 1), out = [], rms = [];
    for (var s = 0; s + W <= x.length; s += hop) {
      var e = 0; for (var i = 0; i < W; i++) e += x[s + i] * x[s + i]; rms.push(Math.sqrt(e / W));
    }
    var rmax = Math.max.apply(null, rms.concat([1e-9])), frame = 0;
    for (s = 0; s + W <= x.length; s += hop, frame++) {
      if (rms[frame] < rmax * 0.08) { out.push(0); continue; }
      for (var tau = 1; tau <= tauMax; tau++) {
        var sum = 0; for (var j = 0; j < N; j++) { var df = x[s + j] - x[s + j + tau]; sum += df * df; } d[tau] = sum;
      }
      var run = 0, best = -1; d[0] = 1;
      for (tau = 1; tau <= tauMax; tau++) { run += d[tau]; d[tau] = run ? d[tau] * tau / run : 1; }
      for (tau = tauMin; tau <= tauMax; tau++) {
        if (d[tau] < th) { while (tau + 1 <= tauMax && d[tau + 1] < d[tau]) tau++; best = tau; break; }
      }
      if (best < 0) { out.push(0); continue; }
      var a = d[best - 1] || d[best], b = d[best], c = d[best + 1] || d[best], den = a + c - 2 * b;
      var t = den ? best + (a - c) / (2 * den) : best;
      out.push(sr / t);
    }
    return { f0: out, hop: hop / sr };
  }
  function median(a) { var b = a.slice().sort(function (p, q) { return p - q; }); return b.length ? b[Math.floor(b.length / 2)] : 0; }
  // Làm mượt, sửa nhảy quãng tám, đổi sang nửa cung quanh trung vị của người nói
  function analyse(blob) {
    return decode(blob).then(function (buf) {
      var ds = downsample(buf.getChannelData(0), buf.sampleRate), tr = yinTrack(ds.x, ds.sr), f = tr.f0;
      var voiced = f.filter(function (v) { return v > 0; }), med = median(voiced);
      if (voiced.length < 5 || !med) return { st: [], hop: tr.hop, voiced: 0, dur: buf.duration };
      f = f.map(function (v) { if (!v) return 0; while (v > med * 1.8) v /= 2; while (v < med * 0.55) v *= 2; return v; });
      var sm = f.map(function (v, i) {
        if (!v) return 0;
        var w = f.slice(Math.max(0, i - 2), i + 3).filter(function (q) { return q > 0; });
        return median(w);
      });
      // Bỏ đoạn phát thanh quá ngắn (dưới 3 khung)
      for (var i = 0; i < sm.length; i++) {
        if (sm[i] && !sm[i - 1]) { var k = i; while (k < sm.length && sm[k]) k++; if (k - i < 3) for (var q = i; q < k; q++) sm[q] = 0; i = k; }
      }
      var med2 = median(sm.filter(function (v) { return v > 0; })) || med;
      return { st: sm.map(function (v) { return v ? 12 * Math.log(v / med2) / Math.LN2 : null; }), hop: tr.hop, voiced: voiced.length, dur: buf.duration, medianHz: med2 };
    });
  }
  // Nửa cung -> thang Chao: trung vị = 3, mỗi bậc khoảng 2,5 nửa cung (gần đúng)
  function toChao(st) { return Math.max(0.6, Math.min(5.4, 3 + st / 2.5)); }

  // ---------- Thanh điệu theo câu: [[hanzi, pinyin], ...] -> [{base, tone, from}] (đã biến điệu) ----------
  function tonesOf(tokens) {
    var list = [], chars = '';
    tokens.forEach(function (t) {
      var hz = t[0], py = (t[1] || '').normalize('NFC');
      if (!/[㐀-鿿]/.test(hz)) return;
      var flat = py.replace(/\s+/g, '').toLowerCase();
      var w = H.db.wordsByHanzi(hz).filter(function (x) { return x.pinyinNum && (x.pinyin || '').replace(/\s+/g, '').toLowerCase().normalize('NFC') === flat; })[0];
      var sy = w ? H.pinyin.sylls(w.pinyinNum) : py.split(/\s+/).filter(Boolean).map(H.pinyin.parse);
      var hzc = Array.from(hz);
      if (sy.length === hzc.length - 1 && hzc[hzc.length - 1] === '儿') hzc.pop();
      if (sy.length !== hzc.length) {
        // pinyin liền (ví dụ "Zhōngwén"): tách bằng pinyin-pro nếu đã nạp
        if (window.pinyinPro) sy = window.pinyinPro.pinyin(hz, { toneType: 'num', type: 'array' }).map(H.pinyin.parse);
        if (sy.length !== hzc.length) { sy = hzc.map(function () { return { base: '?', tone: 5 }; }); }
      }
      sy.forEach(function (s, i) { list.push(s); chars += hzc[i]; });
    });
    return H.pinyin.sandhi(chars, list);
  }
  var NEUTRAL = { 1: 2, 2: 3, 3: 4, 4: 1, 5: 2 };
  // Mẫu thang Chao cho từng âm tiết
  function template(sy) {
    return sy.map(function (s, i) {
      var t = s.tone, last = i === sy.length - 1;
      if (t === 1) return [5, 5];
      if (t === 2) return [3, 5];
      if (t === 3) return last ? [2, 1, 4] : [2, 1];
      if (t === 4) return [5, 1];
      var p = i ? sy[i - 1].tone : 5, v = NEUTRAL[p] || 2; return [v, v];
    });
  }

  // ---------- Vẽ ----------
  function css(name, fb) { try { return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fb; } catch (e) { return fb; } }
  function draw(canvas, sy, an) {
    var dpr = window.devicePixelRatio || 1, Wc = canvas.clientWidth || 320, Hc = canvas.clientHeight || 160;
    canvas.width = Wc * dpr; canvas.height = Hc * dpr;
    var g = canvas.getContext('2d'); if (!g) return;
    g.scale(dpr, dpr); g.clearRect(0, 0, Wc, Hc);
    var padL = 22, padR = 8, padT = 10, padB = 18, w = Wc - padL - padR, h = Hc - padT - padB;
    var Y = function (v) { return padT + (5 - v) / 4 * h; };
    var ink = css('--muted', '#888'), line = css('--line', '#ddd'), acc = css('--accent', '#c0392b'), tpl = css('--t2', '#2e86de');
    g.font = '11px system-ui, sans-serif'; g.fillStyle = ink; g.strokeStyle = line; g.lineWidth = 1;
    for (var v = 1; v <= 5; v++) { g.beginPath(); g.moveTo(padL, Y(v)); g.lineTo(padL + w, Y(v)); g.stroke(); g.fillText(String(v), 6, Y(v) + 4); }
    // Đoạn có tiếng của người nói
    var st = (an && an.st) || [], a = -1, b = -1;
    for (var i = 0; i < st.length; i++) if (st[i] != null) { if (a < 0) a = i; b = i; }
    var n = sy.length || 1, seg = w / n;
    // Mẫu (dải mờ)
    g.strokeStyle = tpl; g.globalAlpha = 0.35; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
    template(sy).forEach(function (pts, k) {
      g.beginPath();
      pts.forEach(function (p, q) { var x = padL + seg * k + seg * (0.12 + 0.76 * q / (pts.length - 1)); if (q) g.lineTo(x, Y(p)); else g.moveTo(x, Y(p)); });
      g.stroke();
    });
    g.globalAlpha = 1;
    // Ranh giới âm tiết và nhãn
    g.fillStyle = ink; g.lineWidth = 1; g.strokeStyle = line;
    sy.forEach(function (s, k) {
      if (k) { g.setLineDash([3, 3]); g.beginPath(); g.moveTo(padL + seg * k, padT); g.lineTo(padL + seg * k, padT + h); g.stroke(); g.setLineDash([]); }
      g.fillText(H.pinyin.mark(s.base, s.tone), padL + seg * k + 4, Hc - 4);
    });
    // Đường của người nói
    if (a >= 0 && b > a) {
      g.strokeStyle = acc; g.lineWidth = 2.5; g.beginPath(); var pen = false;
      for (i = a; i <= b; i++) {
        if (st[i] == null) { pen = false; continue; }
        var x = padL + (i - a) / (b - a) * w, y = Y(toChao(st[i]));
        if (pen) g.lineTo(x, y); else { g.moveTo(x, y); pen = true; }
      }
      g.stroke();
    }
  }

  // ---------- Nhận dạng giọng nói ----------
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  var asr = { supported: !!SR, localStatus: null };
  // Tên hàm theo bản nháp Web Speech API hiện tại (available/install với processLocally). Trình duyệt chưa có thì bỏ qua.
  asr.checkLocal = function () {
    if (!SR) return Promise.resolve('unsupported');
    var fn = SR.available || SR.availableOnDevice;
    if (typeof fn !== 'function') return Promise.resolve(asr.localStatus = 'unknown');
    var p;
    try { p = SR.available ? SR.available({ langs: ['zh-CN'], processLocally: true }) : SR.availableOnDevice('zh-CN'); } catch (e) { return Promise.resolve(asr.localStatus = 'unknown'); }
    return Promise.resolve(p).then(function (s) { return (asr.localStatus = String(s || 'unknown')); }, function () { return (asr.localStatus = 'unknown'); });
  };
  asr.installLocal = function () {
    try {
      var p = SR.install ? SR.install({ langs: ['zh-CN'], processLocally: true }) : SR.installOnDevice ? SR.installOnDevice('zh-CN') : null;
      return Promise.resolve(p).then(function (ok) { return asr.checkLocal().then(function () { return ok; }); });
    } catch (e) { return Promise.resolve(false); }
  };
  asr.recognize = function () {
    if (!SR) return Promise.reject(new Error('Trình duyệt này không có nhận dạng giọng nói (SpeechRecognition).'));
    return new Promise(function (resolve, reject) {
      var r = new SR(), local = false, got = null;
      r.lang = 'zh-CN'; r.interimResults = false; r.maxAlternatives = 3; r.continuous = false;
      if (asr.localStatus === 'available' && 'processLocally' in r) { try { r.processLocally = true; local = true; } catch (e) {} }
      r.onresult = function (e) {
        var res = e.results[0], alts = [];
        for (var i = 0; i < res.length; i++) alts.push(res[i].transcript);
        got = { text: alts[0] || '', alts: alts, local: local };
      };
      r.onerror = function (e) {
        var m = { 'no-speech': 'Không nghe thấy tiếng nói.', 'not-allowed': REASON.denied, 'service-not-allowed': 'Trình duyệt không cho dùng dịch vụ nhận dạng.', network: 'Nhận dạng cần mạng nhưng không kết nối được.', 'language-not-supported': 'Trình duyệt không nhận dạng được tiếng Trung.' };
        reject(new Error(m[e.error] || ('Lỗi nhận dạng: ' + e.error)));
      };
      r.onend = function () { if (got) resolve(got); else reject(new Error('Không nghe thấy tiếng nói.')); };
      try { r.start(); } catch (e) { reject(e); }
      asr._stop = function () { try { r.stop(); } catch (e) {} };
    });
  };
  asr.stop = function () { if (asr._stop) asr._stop(); };

  // ---------- So từng âm tiết ----------
  var DIG = '零一二三四五六七八九';
  function numToZh(s) {
    return s.replace(/\d+/g, function (m) {
      var n = Number(m); if (n < 10) return DIG[n];
      if (n < 100) return (n >= 20 ? DIG[Math.floor(n / 10)] : '') + '十' + (n % 10 ? DIG[n % 10] : '');
      return m.split('').map(function (d) { return DIG[d]; }).join('');
    });
  }
  function hanOnly(s) { return Array.from(numToZh(String(s || ''))).filter(function (c) { return /[㐀-鿿]/.test(c); }); }
  // target: chuỗi chữ Hán; tones: mảng âm tiết đích (từ tonesOf). Kết quả: [{want, wantPy, got, gotPy, r:'ok'|'tone'|'bad'|'miss'|'extra'}]
  function compare(target, tones, heard) {
    return H.seg.ensurePinyinPro().then(function () {
      var A = hanOnly(target), B = hanOnly(heard);
      var pyB = B.length && window.pinyinPro ? window.pinyinPro.pinyin(B.join(''), { toneType: 'num', type: 'array' }).map(H.pinyin.parse) : B.map(function () { return { base: '?', tone: 5 }; });
      var pyA = A.map(function (c, i) { return tones[i] || { base: '?', tone: 5 }; });
      // Gióng hàng (Levenshtein): cùng chữ hoặc cùng âm (bỏ thanh) thì không tốn
      var n = A.length, m = B.length, D = [], i, j;
      for (i = 0; i <= n; i++) { D[i] = []; for (j = 0; j <= m; j++) D[i][j] = i === 0 ? j : j === 0 ? i : 0; }
      var same = function (i, j) { return A[i] === B[j] || pyA[i].base === pyB[j].base; };
      for (i = 1; i <= n; i++) for (j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (same(i - 1, j - 1) ? 0 : 1));
      var out = []; i = n; j = m;
      while (i > 0 || j > 0) {
        if (i > 0 && j > 0 && D[i][j] === D[i - 1][j - 1] + (same(i - 1, j - 1) ? 0 : 1)) {
          var a = pyA[i - 1], b = pyB[j - 1], r = A[i - 1] === B[j - 1] ? 'ok' : a.base !== b.base ? 'bad' : (a.tone === b.tone || a.tone === 5 || b.tone === 5) ? 'ok' : 'tone';
          out.unshift({ want: A[i - 1], wantPy: H.pinyin.mark(a.base, a.tone), got: B[j - 1], gotPy: H.pinyin.mark(b.base, b.tone), r: r }); i--; j--;
        } else if (i > 0 && D[i][j] === D[i - 1][j] + 1) { out.unshift({ want: A[i - 1], wantPy: H.pinyin.mark(pyA[i - 1].base, pyA[i - 1].tone), r: 'miss' }); i--; }
        else { out.unshift({ got: B[j - 1], gotPy: H.pinyin.mark(pyB[j - 1].base, pyB[j - 1].tone), r: 'extra' }); j--; }
      }
      return out;
    });
  }

  H.voice = { whyNot: whyNot, REASON: REASON, canRecord: function () { return !whyNot(); }, start: start, save: save, load: load, analyse: analyse, yinTrack: yinTrack,
    tonesOf: tonesOf, template: template, toChao: toChao, draw: draw, asr: asr, compare: compare, hanOnly: hanOnly, MAX_MS: MAX_MS };
})(window.HSK = window.HSK || {});
