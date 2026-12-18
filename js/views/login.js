// Màn hình đăng nhập (chỉ hiện khi app có cấu hình Firebase trong js/config.js)
(function (H) {
  'use strict';
  var u = H.u;
  function show(api, cfg) {
    cfg = cfg || {};
    document.body.classList.add('no-nav');
    H.app.setTitle('Đăng nhập');
    return new Promise(function (resolve) {
      var mode = 'in';
      function draw() {
        var up = mode === 'up';
        u.$('#main').innerHTML =
          '<form class="card login-card" id="lg" novalidate>' +
          '<div class="login-hz hz" aria-hidden="true">汉语</div>' +
          '<h2>' + (up ? 'Tạo tài khoản' : 'Đăng nhập để học') + '</h2>' +
          '<p class="small muted">' + (up ? 'Tiến độ học sẽ lưu theo tài khoản, mở trên máy nào cũng học tiếp được.' : 'Tiến độ học lưu theo tài khoản và đồng bộ giữa các máy.') + '</p>' +
          '<label class="field"><span>Email</span><input type="email" id="lg-email" autocomplete="username" inputmode="email" required></label>' +
          '<label class="field"><span>Mật khẩu</span><input type="password" id="lg-pw" autocomplete="' + (up ? 'new-password' : 'current-password') + '" minlength="6" required></label>' +
          '<p class="small" id="lg-msg" role="alert" style="min-height:1.4em;color:var(--bad)"></p>' +
          '<div class="row"><button class="btn primary" type="submit" id="lg-go">' + (up ? 'Tạo tài khoản' : 'Đăng nhập') + '</button>' +
          (up ? '' : '<button class="btn" type="button" id="lg-reset">Quên mật khẩu</button>') + '</div>' +
          (cfg.allowSignup ? '<p class="small" style="margin-top:.75rem"><button class="linkish" type="button" id="lg-mode">' + (up ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Tạo tài khoản') + '</button></p>'
            : '<p class="small muted" style="margin-top:.75rem">Chưa có tài khoản? Nhờ người quản lý app tạo cho bạn.</p>') +
          '</form>';
        var f = u.$('#lg'), msg = u.$('#lg-msg'), go = u.$('#lg-go');
        u.$('#lg-email').focus();
        f.onsubmit = function (e) {
          e.preventDefault();
          var em = u.$('#lg-email').value.trim(), pw = u.$('#lg-pw').value;
          if (!em || !pw) { msg.textContent = 'Hãy nhập email và mật khẩu.'; return; }
          go.disabled = true; msg.textContent = '';
          (up ? api.signUp(em, pw) : api.signIn(em, pw)).then(function (user) { resolve(user); }, function (err) {
            go.disabled = false; msg.textContent = H.cloud.message(err);
          });
        };
        var rb = u.$('#lg-reset');
        if (rb) rb.onclick = function () {
          var em = u.$('#lg-email').value.trim();
          if (!em) { msg.textContent = 'Nhập email trước, rồi bấm Quên mật khẩu.'; u.$('#lg-email').focus(); return; }
          rb.disabled = true;
          api.resetPassword(em).then(function () {
            msg.style.color = 'var(--ok)';
            msg.textContent = 'Nếu email này có tài khoản, thư đặt lại mật khẩu đã được gửi. Xem cả mục thư rác.';
          }, function (err) { msg.style.color = ''; msg.textContent = H.cloud.message(err); }).then(function () { rb.disabled = false; });
        };
        var mb = u.$('#lg-mode');
        if (mb) mb.onclick = function () { mode = up ? 'in' : 'up'; draw(); };
      }
      draw();
    });
  }
  H.views.login = {
    show: show,
    render: function () { H.app.go('#/home'); }
  };
})(window.HSK = window.HSK || {});
