/* CLAYWEBCARD — interaksi ringan */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function toast(msg) {
    var t = $('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }
  window.clayToast = toast;

  // Menu mobile
  var tg = $('[data-nav-toggle]'), nav = $('[data-nav]');
  if (tg && nav) tg.addEventListener('click', function () {
    var o = nav.classList.toggle('open'); tg.setAttribute('aria-expanded', o ? 'true' : 'false');
  });

  function fallbackCopy(v) {
    var i = document.createElement('textarea'); i.value = v; document.body.appendChild(i); i.select();
    try { document.execCommand('copy'); } catch (e) {} document.body.removeChild(i);
  }
  $$('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var v = b.getAttribute('data-copy'), done = function () { toast('Disalin'); };
      if (navigator.clipboard) navigator.clipboard.writeText(v).then(done, function () { fallbackCopy(v); done(); });
      else { fallbackCopy(v); done(); }
    });
  });
  $$('[data-share]').forEach(function (b) {
    b.addEventListener('click', function () {
      var url = b.getAttribute('data-share'), title = b.getAttribute('data-title') || document.title;
      if (navigator.share) navigator.share({ title: title, url: url }).catch(function () {});
      else { fallbackCopy(url); toast('Tautan disalin'); }
    });
  });

  // QR
  function qrDarkFor(el) {
    var c = getComputedStyle(el).getPropertyValue('--t-qr').trim();
    return el.getAttribute('data-dark') || c || '#0B0B0C';
  }
  $$('[data-qr]').forEach(function (el) {
    if (!window.ClayQR) return;
    el.innerHTML = window.ClayQR.svg(el.getAttribute('data-qr'), { ecl: 'M', margin: 1, dark: qrDarkFor(el) });
  });

  // Download QR sebagai PNG (latar terang + teks nama)
  $$('[data-qr-download]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (!window.ClayQR) return;
      var url = b.getAttribute('data-qr-download'), name = b.getAttribute('data-name') || 'qr';
      var svg = window.ClayQR.svg(url, { ecl: 'M', margin: 2, dark: '#0B0B0C', light: '#FFFFFF' });
      var img = new Image();
      img.onload = function () {
        var S = 1200, pad = 90, c = document.createElement('canvas'); c.width = S; c.height = S + 150;
        var g = c.getContext('2d');
        g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height);
        g.imageSmoothingEnabled = false; g.drawImage(img, pad, pad, S - pad * 2, S - pad * 2);
        g.fillStyle = '#0B0B0C'; g.textAlign = 'center';
        g.font = '600 46px Montserrat, Arial, sans-serif'; g.fillText(name, S / 2, S - 10);
        g.fillStyle = '#8E6B2C'; g.font = '500 28px Montserrat, Arial, sans-serif'; g.fillText('CLAYWEBCARD', S / 2, S + 60);
        var a = document.createElement('a'); a.download = 'QR-' + name.replace(/[^a-z0-9]+/gi, '-') + '.png'; a.href = c.toDataURL('image/png'); a.click();
        toast('QR diunduh');
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  });

  // Kartu bolak-balik
  $$('[data-flip]').forEach(function (c) {
    c.addEventListener('click', function (e) { if (e.target.closest('a,button')) return; c.classList.toggle('flipped'); });
    c.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.classList.toggle('flipped'); } });
  });
  $$('[data-flip-btn]').forEach(function (b) {
    b.addEventListener('click', function () { var c = $(b.getAttribute('data-flip-btn')); if (c) c.classList.toggle('flipped'); });
  });

  $$('form[data-confirm]').forEach(function (f) {
    f.addEventListener('submit', function (e) { if (!window.confirm(f.getAttribute('data-confirm'))) e.preventDefault(); });
  });

  // Kompres gambar di browser. data-resize="800x1000" = potong rasio; data-resize-max="1400" = perkecil saja
  function processImage(file, crop, max) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var sw = img.naturalWidth, sh = img.naturalHeight, cx = 0, cy = 0, cw = sw, ch = sh, tw, th;
        if (crop) {
          var ratio = crop[0] / crop[1];
          if (sw / sh > ratio) { ch = sh; cw = sh * ratio; cx = (sw - cw) / 2; } else { cw = sw; ch = sw / ratio; cy = (sh - ch) / 4; }
          tw = Math.min(crop[0], Math.round(cw)); th = Math.round(tw / ratio);
        } else {
          var k = Math.min(1, max / Math.max(sw, sh)); tw = Math.round(sw * k); th = Math.round(sh * k);
        }
        var c = document.createElement('canvas'); c.width = tw; c.height = th;
        var g = c.getContext('2d'); g.fillStyle = '#0B0B0C'; g.fillRect(0, 0, tw, th); g.drawImage(img, cx, cy, cw, ch, 0, 0, tw, th);
        c.toBlob(function (blob) { resolve(blob ? new File([blob], 'foto.jpg', { type: 'image/jpeg' }) : file); }, 'image/jpeg', 0.84);
      };
      img.onerror = function () { resolve(file); };
      img.src = url;
    });
  }
  $$('input[type=file][data-resize], input[type=file][data-resize-max]').forEach(function (inp) {
    inp.addEventListener('change', function () {
      var files = Array.prototype.slice.call(inp.files || []);
      var lim = +inp.getAttribute('data-max-files') || 99;
      if (files.length > lim) { toast('Maksimal ' + lim + ' foto'); files = files.slice(0, lim); }
      if (!files.length || !window.DataTransfer) return;
      var crop = (inp.getAttribute('data-resize') || '').split('x').map(Number);
      crop = crop[0] ? crop : null;
      var max = +inp.getAttribute('data-resize-max') || 1400;
      Promise.all(files.map(function (f) { return processImage(f, crop, max); })).then(function (out) {
        var dt = new DataTransfer(); out.forEach(function (f) { dt.items.add(f); }); inp.files = dt.files;
        var prev = inp.getAttribute('data-preview') && $(inp.getAttribute('data-preview'));
        if (prev) {
          if (prev.hasAttribute('data-multi')) {
            prev.innerHTML = ''; out.forEach(function (f) { var d = document.createElement('div'); d.className = 'thumb'; d.style.backgroundImage = 'url(' + URL.createObjectURL(f) + ')'; prev.appendChild(d); });
          } else { prev.style.backgroundImage = 'url(' + URL.createObjectURL(out[0]) + ')'; prev.textContent = ''; }
        }
      });
    });
  });

  // Daftar berulang dengan batas (data-max)
  $$('[data-repeat]').forEach(function (box) {
    var tpl = $(box.getAttribute('data-template')), list = $('[data-repeat-list]', box), add = $('[data-repeat-add]', box);
    var max = +box.getAttribute('data-max') || 0;
    function sync() { if (add && max) add.disabled = list.children.length >= max; }
    function bind(item) { var rm = $('[data-repeat-remove]', item); if (rm) rm.addEventListener('click', function () { item.remove(); sync(); }); }
    $$('.repeat-item', list).forEach(bind); sync();
    if (add && tpl) add.addEventListener('click', function () {
      if (max && list.children.length >= max) { toast('Batas paket Anda: ' + max); return; }
      var node = tpl.content.firstElementChild.cloneNode(true); list.appendChild(node); bind(node); sync();
      var first = $('input,textarea', node); if (first) first.focus();
    });
  });

  // Template terkunci
  $$('.tpl.locked').forEach(function (l) {
    l.addEventListener('click', function (e) { e.preventDefault(); toast('Template ini khusus paket Premium'); });
  });
})();
