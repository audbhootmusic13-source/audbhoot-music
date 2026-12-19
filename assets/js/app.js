(function () {
  'use strict';

  var body = document.body;
  var BASE = body.dataset.base || './';
  var BUILT = body.dataset.built === '1';
  var PAGE = body.dataset.page;
  var app = document.getElementById('app');

  var PLATFORMS = [
    ['spotify', 'Spotify', '#1DB954'], ['youtube', 'YouTube', '#FF0000'], ['appleMusic', 'Apple Music', '#FA243C'],
    ['youtubeMusic', 'YouTube Music', '#FF0000'], ['amazonMusic', 'Amazon Music', '#25D1DA'], ['jioSaavn', 'JioSaavn', '#2BC5B4'],
    ['gaana', 'Gaana', '#E72C30'], ['wynk', 'Wynk Music', '#E8112D'], ['deezer', 'Deezer', '#A238FF'], ['tidal', 'TIDAL', '#111111'],
    ['soundcloud', 'SoundCloud', '#FF5500'], ['bandcamp', 'Bandcamp', '#1DA0C3']
  ];
  var SOCIALS = [['instagram', 'Instagram', '#E4405F'], ['youtube', 'YouTube', '#FF0000'], ['spotify', 'Spotify', '#1DB954']];
  var GLYPHS = {
    spotify: '<path d="M5 9.2c4.2-1.3 9.4-.9 13.4 1.6M6 12.7c3.5-1 7.4-.7 10.5 1.2M7 16c2.7-.7 5.2-.4 7.6 1" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/>',
    youtube: '<path d="M10 8.2v7.6l6.4-3.8z" fill="#fff"/>',
    youtubeMusic: '<circle cx="12" cy="12" r="6.6" fill="none" stroke="#fff" stroke-width="1.6"/><path d="M10.6 9.6v4.8l4-2.4z" fill="#fff"/>',
    appleMusic: '<path d="M16.2 6v9.1a2.4 2.4 0 1 1-1.5-2.2V8.2l-5 1.2v7.1a2.4 2.4 0 1 1-1.5-2.2V7.3z" fill="#fff"/>',
    instagram: '<rect x="6" y="6" width="12" height="12" rx="3.4" fill="none" stroke="#fff" stroke-width="1.7"/><circle cx="12" cy="12" r="2.8" fill="none" stroke="#fff" stroke-width="1.7"/><circle cx="15.7" cy="8.3" r="1" fill="#fff"/>'
  };
  function icon(key, label, color) {
    var span = h('span', { class: 'picon', 'aria-hidden': 'true' });
    span.style.background = color;
    if (GLYPHS[key]) span.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" focusable="false">' + GLYPHS[key] + '</svg>';
    else span.textContent = label.charAt(0);
    return span;
  }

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
    return d.toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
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
  function applyColors(primary, secondary) {
    var root = document.documentElement.style;
    root.setProperty('--accent', primary);
    root.setProperty('--accent-2', secondary || primary);
    root.setProperty('--on-accent', '#ffffff');
    body.classList.add('themed');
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
    var c2 = (song.theme && song.theme.secondary) || '#160f24';
    var initials = (song.title || '?').split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 3).toUpperCase();
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + c + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient></defs>' +
      '<rect width="400" height="400" fill="url(#g)"/><text x="200" y="232" font-family="Arial,sans-serif" font-weight="800" font-size="120" ' +
      'text-anchor="middle" fill="rgba(255,255,255,.88)">' + initials.replace(/[<>&"]/g, '') + '</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function art(song, cls, onTheme) {
    var img = h('img', { class: cls, alt: song.title + ' cover art', decoding: 'async' });
    var usedRemote = false;
    function themeIt() {
      if (!onTheme) return;
      if (song.theme && song.theme.primary) applyColors(song.theme.primary, song.theme.secondary);
      else applyTheme(hexToRgb(song.accent));
    }
    function fallback() {
      if (!usedRemote && song.artworkRemote) { usedRemote = true; img.src = song.artworkRemote; return; }
      img.onerror = null; img.onload = null;
      img.src = placeholder(song);
      themeIt();
    }
    img.onerror = fallback;
    img.onload = function () {
      if (!onTheme) return;
      if (song.theme && song.theme.primary) return themeIt();
      try { applyTheme(dominant(img)); } catch (e) { themeIt(); }
    };
    if (song.theme && song.theme.primary) themeIt();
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

  /* ---------- inline Spotify player (official embed, hidden until a Spotify play button is clicked) ---------- */
  var player, playerFrame, playerTitle;
  function spotifyEmbed(url) {
    var m = /open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist|episode)\/([A-Za-z0-9]{22})/.exec(url || '');
    if (!m) return null;
    return { src: 'https://open.spotify.com/embed/' + m[1] + '/' + m[2], height: m[1] === 'track' || m[1] === 'episode' ? 80 : 152 };
  }
  function closePlayer() {
    if (!player) return;
    player.classList.remove('open');
    document.body.classList.remove('has-player');
    if (playerFrame) { playerFrame.remove(); playerFrame = null; } // removing the frame stops playback
  }
  function openPlayer(embed, title) {
    if (!player) {
      var close = h('button', { class: 'player-close', type: 'button', 'aria-label': 'Close player', text: '\u00D7' });
      close.onclick = closePlayer;
      playerTitle = h('span', { class: 'player-title' });
      player = h('div', { class: 'player', role: 'region', 'aria-label': 'Spotify player' }, [h('div', { class: 'player-bar' }, [playerTitle, close])]);
      document.body.appendChild(player);
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePlayer(); });
    }
    if (playerFrame) playerFrame.remove(); // one player only: a new song replaces the old one, so nothing overlaps
    playerTitle.textContent = title || '';
    playerFrame = h('iframe', { class: 'player-frame', src: embed.src, title: 'Spotify player: ' + (title || ''), height: String(embed.height), width: '100%', frameborder: '0', loading: 'lazy', allow: 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture' });
    player.appendChild(playerFrame);
    player.classList.add('open');
    document.body.classList.add('has-player');
  }
  /* A plain click on a Spotify link plays inline; ctrl/cmd/shift/middle-click still opens Spotify itself. */
  function wirePlay(a, url, title) {
    var embed = spotifyEmbed(url);
    if (!embed) return a;
    a.addEventListener('click', function (e) {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      openPlayer(embed, title);
    });
    return a;
  }

  /* ---------- views ---------- */
  function homeUrl() { return BASE + (BUILT ? '' : 'index.html'); }
  function brandName(artist) { return artist.displayName || (artist.name + ' MUSIC'); }

  function topbar(artist, back) {
    var brand = h('a', { class: 'brand', href: homeUrl() }, [h('span', { text: brandName(artist) })]);
    if (artist.logo) {
      var logo = h('img', { class: 'logo', src: BASE + artist.logo, alt: '', width: '36', height: '36', decoding: 'async' });
      logo.onerror = function () { logo.remove(); };
      brand.insertBefore(logo, brand.firstChild);
    }
    if (back) return h('div', { class: 'topbar' }, [brand, h('a', { class: 'back', href: homeUrl(), text: 'All songs' })]);
    return h('div', { class: 'topbar' }, [brand, h('span', { class: 'sub', text: artist.tagline || '' })]);
  }

  function directLinks(song) {
    var row = h('div', { class: 'direct' });
    PLATFORMS.slice(0, 3).forEach(function (p) {
      var url = safeUrl((song.links || {})[p[0]]);
      if (url) { var chip = h('a', { class: 'chip', href: url, target: '_blank', rel: 'noopener noreferrer' }, [icon(p[0], p[1], p[2]), h('span', { text: p[1] })]); if (p[0] === 'spotify') wirePlay(chip, url, song.title); row.appendChild(chip); }
    });
    return row.children.length ? row : null;
  }

  function songCard(s) {
    var a = h('a', { class: 'card', href: songHref(s.slug) }, [
      art(s, 'card-art'),
      h('strong', { text: s.title }),
      s.credits ? h('span', { class: 'credits', text: s.credits }) : null,
      h('span', { class: 'card-cta', text: 'Listen Now' })
    ]);
    return h('li', {}, [a]);
  }

  function socialRow(artist) {
    var soc = h('div', { class: 'socials' });
    SOCIALS.forEach(function (p) {
      var url = safeUrl((artist.social || {})[p[0]]);
      if (url) soc.appendChild(h('a', { class: 'chip', href: url, target: '_blank', rel: 'noopener noreferrer' }, [icon(p[0], p[1], p[2]), h('span', { text: p[1] })]));
    });
    return soc.children.length ? soc : null;
  }

  function footer(artist) {
    return h('footer', { text: '\u00A9 ' + new Date().getFullYear() + ' ' + brandName(artist) });
  }

  function renderHome(data) {
    var artist = data.artist, songs = data.songs;
    var f = songs.filter(function (s) { return s.slug === data.featured; })[0] || songs[0];
    document.title = brandName(artist);
    app.textContent = '';
    app.appendChild(topbar(artist, false));

    if (f) {
      var copy = h('div', { class: 'cine-copy' }, [
        h('span', { class: 'badge', text: data.featuredLabel || 'Latest Release' }),
        h('h1', { text: f.title }),
        f.credits ? h('p', { class: 'credits', text: f.credits }) : null,
        f.releaseDate ? h('p', { class: 'date', text: formatDate(f.releaseDate) }) : null,
        h('div', { class: 'cine-actions' }, [h('a', { class: 'btn btn-hero', href: songHref(f.slug), text: 'Listen Now' })]),
        directLinks(f)
      ]);
      app.appendChild(h('section', { class: 'cine', 'aria-label': 'Featured release' }, [h('div', { class: 'cine-art' }, [art(f, 'cover', true)]), copy]));
    }

    var rest = songs.filter(function (s) { return !f || s.slug !== f.slug; });
    if (rest.length) {
      app.appendChild(h('h2', { class: 'section', text: 'Explore our music' }));
      var grid = h('ul', { class: 'grid' });
      rest.forEach(function (s) { grid.appendChild(songCard(s)); });
      app.appendChild(grid);
    }

    if (artist.bio) {
      app.appendChild(h('h2', { class: 'section', text: 'About' }));
      app.appendChild(h('p', { class: 'bio', text: artist.bio }));
    }
    var soc = socialRow(artist);
    if (soc) { app.appendChild(h('h2', { class: 'section', text: 'Follow us' })); app.appendChild(soc); }

    var hubUrl = absolute(homeUrl()).replace(/index\.html$/, '');
    app.appendChild(h('h2', { class: 'section', text: 'Share this page' }));
    app.appendChild(shareRow(hubUrl, brandName(artist), 'Listen to ' + brandName(artist) + ' on every platform'));
    app.appendChild(footer(artist));
  }

  function renderSong(data, slug) {
    var artist = data.artist;
    var song = data.songs.filter(function (s) { return s.slug === slug; })[0];
    app.textContent = '';
    app.appendChild(topbar(artist, true));
    if (!song) {
      document.title = 'Song not found - ' + brandName(artist);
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
      var row = h('a', { class: 'platform', href: url, target: '_blank', rel: 'noopener noreferrer' },
        [h('span', { class: 'plabel' }, [icon(p[0], p[1], p[2]), h('span', { text: p[1] })]), h('span', { class: 'play', text: 'Play' })]);
      if (p[0] === 'spotify') wirePlay(row, url, song.title);
      list.appendChild(h('li', {}, [row]));
    });
    (song.other || []).forEach(function (o) {
      var url = safeUrl(o && o.url);
      if (!url || !o.label) return;
      list.appendChild(h('li', {}, [h('a', { class: 'platform', href: url, target: '_blank', rel: 'noopener noreferrer' },
        [h('span', { class: 'plabel' }, [icon('other', o.label, '#555'), h('span', { text: o.label })]), h('span', { class: 'play', text: 'Open' })])]));
    });

    var shareUrl = BUILT ? absolute('./').split('?')[0].split('#')[0] : absolute(songHref(slug));
    var info = h('div', {}, [h('h1', { text: song.title }), h('p', { class: 'byline', text: (song.credits || artist.name) }), song.releaseDate ? h('p', { class: 'date', text: formatDate(song.releaseDate) }) : null]);
    if (song.description) info.appendChild(h('p', { class: 'desc', text: song.description }));
    info.appendChild(list.children.length ? list : h('p', { class: 'soon', text: 'Streaming links for this song are coming soon.' }));
    info.appendChild(shareRow(shareUrl, song.title + ' - ' + artist.name, 'Listen to ' + song.title + ' by ' + (song.credits || artist.name)));

    var others = data.songs.filter(function (s) { return s.slug !== slug; });
    if (others.length) {
      info.appendChild(h('h3', { class: 'section more', text: 'More from ' + artist.name }));
      var og = h('ul', { class: 'grid grid-sm' }); others.forEach(function (o) { og.appendChild(songCard(o)); }); info.appendChild(og);
    }
    app.appendChild(h('section', { class: 'song' }, [h('div', { class: 'cover-col' }, [art(song, 'cover', true)]), info]));
    var soc2 = socialRow(artist);
    if (soc2) { info.appendChild(h('h3', { class: 'section more', text: 'Follow ' + artist.name })); info.appendChild(soc2); }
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
