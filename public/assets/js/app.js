/* CLAYWEBCARD — interaksi ringan */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function toast(msg) {
    var t = $('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  window.clayToast = toast;

  // Menu mobile
  var tg = $('[data-nav-toggle]'), nav = $('[data-nav]');
  if (tg && nav) tg.addEventListener('click', function () {
    var o = nav.classList.toggle('open'); tg.setAttribute('aria-expanded', o ? 'true' : 'false');
  });

  // Salin teks
  $$('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var v = b.getAttribute('data-copy');
      var done = function () { toast('Tautan disalin'); };
      if (navigator.clipboard) navigator.clipboard.writeText(v).then(done, function () { fallback(v); done(); });
      else { fallback(v); done(); }
    });
  });
  function fallback(v) {
    var i = document.createElement('textarea'); i.value = v; document.body.appendChild(i); i.select();
    try { document.execCommand('copy'); } catch (e) {} document.body.removeChild(i);
  }

  // Bagikan
  $$('[data-share]').forEach(function (b) {
    b.addEventListener('click', function () {
      var url = b.getAttribute('data-share'), title = b.getAttribute('data-title') || document.title;
      if (navigator.share) navigator.share({ title: title, url: url }).catch(function () {});
      else { fallback(url); toast('Tautan disalin'); }
    });
  });

  // Render QR
  $$('[data-qr]').forEach(function (el) {
    if (!window.ClayQR) return;
    el.innerHTML = window.ClayQR.svg(el.getAttribute('data-qr'), { ecl: 'M', margin: 1, dark: el.getAttribute('data-dark') || '#0B0B0C' });
  });

  // Kartu bolak-balik
  $$('[data-flip]').forEach(function (c) {
    var flip = function (e) { if (e.target.closest('a,button')) return; c.classList.toggle('flipped'); };
    c.addEventListener('click', flip);
    c.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.classList.toggle('flipped'); } });
  });
  $$('[data-flip-btn]').forEach(function (b) {
    b.addEventListener('click', function () { var c = $(b.getAttribute('data-flip-btn')); if (c) c.classList.toggle('flipped'); });
  });

  // Konfirmasi aksi
  $$('form[data-confirm]').forEach(function (f) {
    f.addEventListener('submit', function (e) { if (!window.confirm(f.getAttribute('data-confirm'))) e.preventDefault(); });
  });

  // Pratinjau foto + potong 4:5 & kompres di browser (data-resize="800x1000")
  $$('[data-photo-input]').forEach(function (inp) {
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0], prev = $(inp.getAttribute('data-photo-input'));
      if (!f) return;
      var size = (inp.getAttribute('data-resize') || '').split('x').map(Number);
      var url = URL.createObjectURL(f), img = new Image();
      img.onload = function () {
        var out = url;
        if (size[0] && window.DataTransfer) {
          var W = size[0], H = size[1], ratio = W / H, sw = img.naturalWidth, sh = img.naturalHeight, cw, ch, cx, cy;
          if (sw / sh > ratio) { ch = sh; cw = sh * ratio; cx = (sw - cw) / 2; cy = 0; } else { cw = sw; ch = sw / ratio; cx = 0; cy = (sh - ch) / 4; }
          var tw = Math.min(W, Math.round(cw)), th = Math.round(tw / ratio);
          var c = document.createElement('canvas'); c.width = tw; c.height = th;
          var g = c.getContext('2d'); g.fillStyle = '#0B0B0C'; g.fillRect(0, 0, tw, th); g.drawImage(img, cx, cy, cw, ch, 0, 0, tw, th);
          c.toBlob(function (blob) {
            if (!blob) return;
            var dt = new DataTransfer(); dt.items.add(new File([blob], 'foto.jpg', { type: 'image/jpeg' })); inp.files = dt.files;
            if (prev) { prev.style.backgroundImage = 'url(' + URL.createObjectURL(blob) + ')'; prev.textContent = ''; }
          }, 'image/jpeg', 0.86);
          return;
        }
        if (prev) { prev.style.backgroundImage = 'url(' + out + ')'; prev.textContent = ''; }
      };
      img.src = url;
    });
  });

  // Daftar berulang (pengalaman / project)
  $$('[data-repeat]').forEach(function (box) {
    var tpl = $(box.getAttribute('data-template'));
    var list = $('[data-repeat-list]', box);
    var add = $('[data-repeat-add]', box);
    function bind(item) {
      var rm = $('[data-repeat-remove]', item);
      if (rm) rm.addEventListener('click', function () { item.remove(); });
    }
    $$('.repeat-item', list).forEach(bind);
    if (add && tpl) add.addEventListener('click', function () {
      var node = tpl.content.firstElementChild.cloneNode(true);
      list.appendChild(node); bind(node);
      var first = $('input,textarea', node); if (first) first.focus();
    });
  });

  // Tampilkan/sembunyikan password
  $$('[data-reveal]').forEach(function (b) {
    b.addEventListener('click', function () {
      var i = $(b.getAttribute('data-reveal')); if (!i) return;
      i.type = i.type === 'password' ? 'text' : 'password';
      b.textContent = i.type === 'password' ? 'Lihat' : 'Sembunyi';
    });
  });
})();
