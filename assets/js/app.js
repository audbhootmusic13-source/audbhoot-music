(function () {
  'use strict';

  var body = document.body;
  var BASE = body.dataset.base || './';
  var BUILT = body.dataset.built === '1';
  var PAGE = body.dataset.page;
  var app = document.getElementById('app');

  var PLATFORMS = [
    ['spotify', 'Spotify'], ['youtube', 'YouTube'], ['appleMusic', 'Apple Music'],
    ['youtubeMusic', 'YouTube Music'], ['amazonMusic', 'Amazon Music'], ['jioSaavn', 'JioSaavn'],
    ['gaana', 'Gaana'], ['wynk', 'Wynk Music'], ['deezer', 'Deezer'], ['tidal', 'TIDAL'],
    ['soundcloud', 'SoundCloud'], ['bandcamp', 'Bandcamp']
  ];
  var SOCIALS = [['instagram', 'Instagram'], ['youtube', 'YouTube'], ['spotify', 'Spotify']];

  /* ---------- helpers ---------- */
  function h(tag, props, kids) {
    var node = document.createElement(tag);
    props = props || {};
    Object.keys(props).forEach(function (k) {
      if (k === 'text') node.textContent = props[k];
      else if (k === 'class') node.className = props[k];
      else node.setAttribute(k, props[k]);
    });
    (kids || []).forEach(function (kid) { if (kid) node.appendChild(kid); });
    return node;
  }

  function safeUrl(u) {
    if (typeof u !== 'string' || !u.trim()) return '';
    try {
      var p = new URL(u.trim());
      return (p.protocol === 'https:' || p.protocol === 'http:') ? p.href : '';
    } catch (e) { return ''; }
  }

  function songHref(slug) {
    return BUILT ? BASE + 's/' + encodeURIComponent(slug) + '/' : BASE + 'song.html?s=' + encodeURIComponent(slug);
  }

  function absolute(rel) { return new URL(rel, location.href).href; }

  function formatDate(s) {
    if (!s) return '';
    var d = new Date(s);
    if (isNaN(d)) return s;
    return d.toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' });
  }

  var toastEl, toastTimer;
  function toast(msg) {
    if (!toastEl) {
      toastEl = h('div', { class: 'toast', role: 'status' });
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1800);
  }

  /* ---------- colour from artwork ---------- */
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, hh = 0, s = 0;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) hh = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) hh = (b - r) / d + 2;
      else hh = (r - g) / d + 4;
      hh /= 6;
    }
    return [hh * 360, s, l];
  }
  function hslToCss(hh, s, l) {
    return 'hsl(' + Math.round(((hh % 360) + 360) % 360) + ' ' + Math.round(s * 100) + '% ' + Math.round(l * 100) + '%)';
  }
  function hexToRgb(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return null;
    var n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function dominant(img) {
    var c = document.createElement('canvas');
    c.width = c.height = 40;
    var ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, 40, 40);
    var data = ctx.getImageData(0, 0, 40, 40).data;
    var R = 0, G = 0, B = 0, W = 0, aR = 0, aG = 0, aB = 0, n = 0;
    for (var i = 0; i < data.length; i += 4) {
      var r = data[i], g = data[i + 1], b = data[i + 2];
      aR += r; aG += g; aB += b; n++;
      var hsl = rgbToHsl(r, g, b);
      if (hsl[2] < 0.15 || hsl[2] > 0.88) continue;
      var w = hsl[1] * hsl[1] * (1 - Math.abs(2 * hsl[2] - 1)) + 0.001;
      R += r * w; G += g * w; B += b * w; W += w;
    }
    return W > 0 ? [R / W, G / W, B / W] : [aR / n, aG / n, aB / n];
  }
  function applyTheme(rgb) {
    if (!rgb) return;
    var hsl = rgbToHsl(rgb[0], rgb[1], rgb[2]);
    var s = Math.min(0.85, Math.max(0.45, hsl[1]));
    var accent = hslToCss(hsl[0], s, Math.min(0.62, Math.max(0.46, hsl[2])));
    var accent2 = hslToCss(hsl[0] + 28, Math.min(0.7, s), 0.28);
    var root = document.documentElement.style;
    root.setProperty('--accent', accent);
    root.setProperty('--accent-2', accent2);
    var l = Math.min(0.62, Math.max(0.46, hsl[2]));
    root.setProperty('--on-accent', l > 0.58 ? '#16101f' : '#ffffff');
    body.classList.add('themed');
  }

  /* ---------- artwork ---------- */
  function placeholder(song) {
    var c = song.accent || '#8b6cf0';
    var initials = (song.title || '?').split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 3).toUpperCase();
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + c + '"/><stop offset="1" stop-color="#160f24"/></linearGradient></defs>' +
      '<rect width="400" height="400" fill="url(#g)"/><text x="200" y="232" font-family="Arial,sans-serif" font-weight="800" font-size="120" ' +
      'text-anchor="middle" fill="rgba(255,255,255,.88)">' + initials.replace(/[<>&"]/g, '') + '</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function art(song, cls, onTheme) {
    var img = h('img', { class: cls, alt: song.title + ' cover art', decoding: 'async' });
    function fallback() {
      img.onerror = null; img.onload = null;
      img.src = placeholder(song);
      if (onTheme) applyTheme(hexToRgb(song.accent));
    }
    img.onerror = fallback;
    img.onload = function () {
      if (!onTheme) return;
      try { applyTheme(dominant(img)); } catch (e) { applyTheme(hexToRgb(song.accent)); }
    };
    if (song.artwork) img.src = BASE + song.artwork; else fallback();
    return img;
  }

  /* ---------- share + QR ---------- */
  var dialog;
  function showQR(url, title) {
    if (!dialog) {
      dialog = h('dialog', { 'aria-label': 'QR code' });
      document.body.appendChild(dialog);
    }
    dialog.textContent = '';
    var canvas = h('canvas', { width: '300', height: '300', role: 'img', 'aria-label': 'QR code for ' + title });
    try {
      var qr = qrcode(0, 'M');
      qr.addData(url); qr.make();
      var n = qr.getModuleCount(), quiet = 4, cell = Math.max(4, Math.floor(640 / (n + quiet * 2)));
      var dim = cell * (n + quiet * 2);
      canvas.width = canvas.height = dim;
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, dim, dim);
      ctx.fillStyle = '#111111';
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
        if (qr.isDark(r, c)) ctx.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
      }
    } catch (e) { toast('Could not make the QR code'); return; }
    var save = h('button', { class: 'btn', type: 'button', text: 'Download PNG' });
    save.onclick = function () {
      var a = document.createElement('a');
      a.download = 'audbhoot-' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-qr.png';
      a.href = canvas.toDataURL('image/png');
      a.click();
    };
    var close = h('button', { class: 'chip', type: 'button', text: 'Close' });
    close.onclick = function () { dialog.close(); };
    dialog.appendChild(h('h3', { class: 'section', text: title }));
    dialog.appendChild(canvas);
    dialog.appendChild(h('p', { text: url }));
    dialog.appendChild(h('div', { class: 'row' }, [save, close]));
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
  }

  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var t = h('textarea', { 'aria-hidden': 'true' });
      t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      try { document.execCommand('copy') ? resolve() : reject(); } catch (e) { reject(e); }
      document.body.removeChild(t);
    });
  }

  function shareRow(url, title, text) {
    var row = h('div', { class: 'share' });
    function chip(label, fn) {
      var b = h('button', { class: 'chip', type: 'button', text: label });
      b.onclick = fn; row.appendChild(b);
    }
    function link(label, href) {
      row.appendChild(h('a', { class: 'chip', href: href, target: '_blank', rel: 'noopener noreferrer', text: label }));
    }
    if (navigator.share) {
      chip('Share', function () {
        navigator.share({ title: title, text: text, url: url }).catch(function () {});
      });
    }
    chip('Copy link', function () {
      copy(url).then(function () { toast('Link copied'); }, function () { toast('Copy failed. Long-press the address bar instead.'); });
    });
    chip('QR code', function () { showQR(url, title); });
    var u = encodeURIComponent(url), t = encodeURIComponent(text);
    link('WhatsApp', 'https://wa.me/?text=' + t + '%20' + u);
    link('Telegram', 'https://t.me/share/url?url=' + u + '&text=' + t);
    link('X', 'https://twitter.com/intent/tweet?url=' + u + '&text=' + t);
    link('Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + u);
    return row;
  }

  /* ---------- views ---------- */
  function topbar(artist, back) {
    var left = back
      ? h('a', { class: 'back', href: BASE + (BUILT ? '' : 'index.html'), text: 'All songs' })
      : h('span', { class: 'brand', text: artist.name + ' MUSIC' });
    return h('div', { class: 'topbar' }, [
      back ? h('a', { class: 'brand', href: BASE + (BUILT ? '' : 'index.html'), text: artist.name + ' MUSIC' }) : left,
      back ? left : null
    ]);
  }

  function releaseList(songs) {
    var ul = h('ul', { class: 'releases' });
    songs.forEach(function (s) {
      var info = h('div', {}, [h('strong', { text: s.title }), h('span', { text: formatDate(s.releaseDate) || 'Listen now' })]);
      var a = h('a', { class: 'release', href: songHref(s.slug) }, [art(s, ''), info, h('span', { class: 'go', text: 'Open' })]);
      ul.appendChild(h('li', {}, [a]));
    });
    return ul;
  }

  function footer(artist) {
    return h('footer', { text: '\u00A9 ' + new Date().getFullYear() + ' ' + artist.name });
  }

  function renderHome(data) {
    var artist = data.artist, songs = data.songs;
    document.title = artist.name + ' MUSIC';
    app.textContent = '';
    app.appendChild(topbar(artist, false));

    var hero = h('section', { class: 'hero' }, [h('h1', { text: artist.name })]);
    if (artist.tagline) hero.appendChild(h('p', { class: 'tagline', text: artist.tagline }));
    if (artist.bio) hero.appendChild(h('p', { class: 'tagline', text: artist.bio }));
    var soc = h('div', { class: 'socials' });
    SOCIALS.forEach(function (p) {
      var url = safeUrl((artist.social || {})[p[0]]);
      if (url) soc.appendChild(h('a', { class: 'chip', href: url, target: '_blank', rel: 'noopener noreferrer', text: p[1] }));
    });
    if (soc.children.length) hero.appendChild(soc);
    app.appendChild(hero);

    if (songs.length) {
      var f = songs[0];
      var meta = h('div', { class: 'meta' }, [
        h('small', { text: 'Featured' }),
        h('h2', { text: f.title }),
        h('a', { class: 'btn', href: songHref(f.slug), text: 'Listen now' })
      ]);
      app.appendChild(h('section', { class: 'feature' }, [art(f, 'cover', true), meta]));
    }
    app.appendChild(h('h3', { class: 'section', text: 'All songs' }));
    app.appendChild(releaseList(songs));

    var hubUrl = absolute(BASE + (BUILT ? '' : 'index.html')).replace(/index\.html$/, '');
    app.appendChild(h('h3', { class: 'section more', text: 'Share this page' }));
    app.appendChild(shareRow(hubUrl, artist.name + ' MUSIC', 'Listen to ' + artist.name + ' on every platform'));
    app.appendChild(footer(artist));
  }

  function renderSong(data, slug) {
    var artist = data.artist;
    var song = data.songs.filter(function (s) { return s.slug === slug; })[0];
    app.textContent = '';
    app.appendChild(topbar(artist, true));
    if (!song) {
      document.title = 'Song not found - ' + artist.name + ' MUSIC';
      app.appendChild(h('div', { class: 'soon' }, [
        h('p', { text: 'We could not find that song.' }),
        h('a', { class: 'btn', href: BASE + (BUILT ? '' : 'index.html'), text: 'See all songs' })
      ]));
      return;
    }
    document.title = song.title + ' - ' + artist.name;

    var list = h('ul', { class: 'platforms' });
    PLATFORMS.forEach(function (p) {
      var url = safeUrl((song.links || {})[p[0]]);
      if (!url) return;
      list.appendChild(h('li', {}, [h('a', { class: 'platform', href: url, target: '_blank', rel: 'noopener noreferrer' },
        [h('span', { text: p[1] }), h('span', { class: 'play', text: 'Play' })])]));
    });
    (song.other || []).forEach(function (o) {
      var url = safeUrl(o && o.url);
      if (!url || !o.label) return;
      list.appendChild(h('li', {}, [h('a', { class: 'platform', href: url, target: '_blank', rel: 'noopener noreferrer' },
        [h('span', { text: o.label }), h('span', { class: 'play', text: 'Open' })])]));
    });

    var shareUrl = BUILT ? absolute('./').split('?')[0].split('#')[0] : absolute(songHref(slug));
    var info = h('div', {}, [h('h1', { text: song.title }), h('p', { class: 'byline', text: artist.name + (song.releaseDate ? ' \u00B7 ' + formatDate(song.releaseDate) : '') })]);
    if (song.description) info.appendChild(h('p', { class: 'desc', text: song.description }));
    info.appendChild(list.children.length ? list : h('p', { class: 'soon', text: 'Streaming links for this song are coming soon.' }));
    info.appendChild(shareRow(shareUrl, song.title + ' - ' + artist.name, 'Listen to ' + song.title + ' by ' + artist.name));

    var others = data.songs.filter(function (s) { return s.slug !== slug; });
    if (others.length) {
      info.appendChild(h('h3', { class: 'section more', text: 'More from ' + artist.name }));
      info.appendChild(releaseList(others));
    }
    app.appendChild(h('section', { class: 'song' }, [h('div', { class: 'cover-col' }, [art(song, 'cover', true)]), info]));
    app.appendChild(footer(artist));
  }

  /* ---------- boot ---------- */
  fetch(BASE + 'songs.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (data) {
      data.artist = data.artist || { name: 'AUDBHOOT' };
      data.songs = data.songs || [];
      if (PAGE === 'song') {
        var slug = body.dataset.slug || new URLSearchParams(location.search).get('s') || '';
        renderSong(data, slug);
      } else {
        renderHome(data);
      }
    })
    .catch(function (err) {
      app.textContent = '';
      var msg = location.protocol === 'file:'
        ? 'Open this site through a web server (run "npm run dev"), not by double-clicking the file.'
        : 'Could not load the song list (' + err.message + '). Please refresh.';
      app.appendChild(h('p', { class: 'status', text: msg }));
    });
})();
