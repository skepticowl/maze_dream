/* Maze Dream · gobbo per il palco.
   Scritto in JavaScript "vecchio" (var, function, niente async/=>/?.) perché
   deve girare anche su Firefox 52 del tablet Android 4. */
(function () {
  'use strict';

  var KEY = 'mazedream.v1';
  var BAND = 'Maze Dream';
  var $ = function (id) { return document.getElementById(id); };

  // ---------------------------------------------------------------- stato
  var state = load();
  function load() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { s = {}; }
    s.settings = s.settings || {};
    var d = { theme: 'dark', fit: true, size: 30, fitMax: 64, speed: 3 };
    for (var k in d) if (!(k in s.settings)) s.settings[k] = d[k];
    s.sets = Array.isArray(s.sets) ? s.sets : [];
    return s;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }
  var S = state.settings;

  var songs = [], byId = {};

  // ---------------------------------------------------------------- utilità
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  var ACC = { 'à': 'a', 'á': 'a', 'â': 'a', 'ä': 'a', 'è': 'e', 'é': 'e', 'ê': 'e', 'ë': 'e', 'ì': 'i', 'í': 'i',
    'î': 'i', 'ï': 'i', 'ò': 'o', 'ó': 'o', 'ô': 'o', 'ö': 'o', 'ù': 'u', 'ú': 'u', 'û': 'u', 'ü': 'u', 'ñ': 'n', 'ç': 'c' };
  function fold(s) {
    return String(s || '').toLowerCase().replace(/[àáâäèéêëìíîïòóôöùúûüñç]/g, function (c) { return ACC[c]; })
      .replace(/[‘’`]/g, "'");
  }
  var toastTimer;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.className = 'on';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = ''; }, 2200);
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function songName(s) { return s.type === 'cover' && s.artist ? s.title + ' — ' + s.artist : s.title; }

  // ---------------------------------------------------------------- tema e schermo intero
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', S.theme === 'light' ? 'light' : 'dark');
    var icon = S.theme === 'light'
      ? '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>'
      : '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>';
    each('.themeBtn', function (b) { b.innerHTML = icon; });
  }
  function each(sel, fn) { Array.prototype.forEach.call(document.querySelectorAll(sel), fn); }

  var root = document.documentElement;
  var fsReq = root.requestFullscreen || root.mozRequestFullScreen || root.webkitRequestFullscreen;
  var fsEnabled = document.fullscreenEnabled || document.mozFullScreenEnabled || document.webkitFullscreenEnabled;
  function fsElement() { return document.fullscreenElement || document.mozFullScreenElement || document.webkitFullscreenElement; }
  function toggleFull() {
    if (fsElement()) (document.exitFullscreen || document.mozCancelFullScreen || document.webkitExitFullscreen).call(document);
    else fsReq.call(root);
  }
  function drawFull() {
    var on = !!fsElement();
    each('.fullBtn', function (b) {
      b.hidden = !(fsReq && fsEnabled);
      b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">' +
        (on ? '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>' : '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>') + '</svg>';
      b.title = on ? 'Esci da schermo intero' : 'Schermo intero';
    });
    if (current) refit();
  }
  ['fullscreenchange', 'mozfullscreenchange', 'webkitfullscreenchange'].forEach(function (ev) {
    document.addEventListener(ev, drawFull);
  });

  // ---------------------------------------------------------------- schermo sempre acceso
  // Wake Lock dove c'è; su Firefox vecchio un video nero muto in ciclo (Firefox non
  // spegne lo schermo mentre c'è un video in riproduzione). Il primo tocco lo sblocca.
  var awake = (function () {
    var lock = null, wanted = false, video = null;
    if (!('wakeLock' in navigator)) {
      video = document.createElement('video');
      video.muted = true;
      video.loop = true;
      video.className = 'awake';
      video.setAttribute('aria-hidden', 'true');
      video.setAttribute('playsinline', '');
      video.src = 'data:video/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAVTEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHYTbuMU6uEElTDZ1OsggEfTbuMU6uEHFO7a1OsggU97AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsirXsYMPQkBNgI1MYXZmNTguNDUuMTAwV0GNTGF2ZjU4LjQ1LjEwMESJiEDdTAAAAAAAFlSua8KuAQAAAAAAADnXgQFzxYgmNyh8muq0w5yBACK1nIN1bmSGhVZfVlA4g4EBI+ODhDuaygDgAQAAAAAAAAawgSC6gSASVMNnQJlzcwEAAAAAAAAnY8CAZ8gBAAAAAAAAGkWjh0VOQ09ERVJEh41MYXZmNTguNDUuMTAwc3MBAAAAAAAAXmPAi2PFiCY3KHya6rTDZ8gBAAAAAAAAIUWjh0VOQ09ERVJEh5RMYXZjNTguOTEuMTAwIGxpYnZweGfIokWjiERVUkFUSU9ORIeUMDA6MDA6MzAuMDAwMDAwMDAwAAAfQ7Z1QLXngQCjpIEAAIAwAgCdASogACAAAEcIhYWImYSIAgIAB5DzycD+/6tQgKOagQPoANEBAAEQEAAYAB5X9AwAD5gA/v+rUICjmoEH0ADRAQABEBAAGAAeV/QMAA+YAP7/q1CAo5qBC7gA0QEAARAQABgAHlf0DAAPmAD+/6tQgKOagQ+gANEBAAEQEAAYAB5X9AwAD5gA/v+rUICjmoETiADRAQABEBAAGAAeV/QMAA+YAP7/q1CAH0O2dUCr54IXcKOagQAAANEBAAEQEAAYAB5X9AwAD5gA/v+rUICjmYED6ACxAQABEBAUYAB5X9AwAD5g/v+rUICjmoEH0ADRAQABEBAAGAAeV/QMAA+YAP7/q1CAo5qBC7gA0QEAARAQABgAHlf0DAAPmAD+/6tQgKOagQ+gANEBAAEQEAAYAB5X9AwAD5gA/v+rUICjmoETiADRAQABEBAAGAAeV/QMAA+YAP7/q1CAH0O2dUCr54Iu4KOagQAAANEBAAEQEAAYAB5X9AwAD5gA/v+rUICjmoED6ADRAQABEBAAGAAeV/QMAA+YAP7/q1CAo5mBB9AAsQEAARAQFGAAeV/QMAA+YP7/q1CAo5qBC7gA0QEAARAQABgAHlf0DAAPmAD+/6tQgKOagQ+gANEBAAEQEAAYAB5X9AwAD5gA/v+rUICjmoETiADRAQABEBAAGAAeV/QMAA+YAP7/q1CAH0O2dUCr54JGUKOagQAAANEBAAEQEAAYAB5X9AwAD5gA/v+rUICjmoED6ADRAQABEBAAGAAeV/QMAA+YAP7/q1CAo5qBB9AA0QEAARAQABgAHlf0DAAPmAD+/6tQgKOZgQu4ALEBAAEQEBRgAHlf0DAAPmD+/6tQgKOagQ+gANEBAAEQEAAYAB5X9AwAD5gA/v+rUICjmoETiADRAQABEBAAGAAeV/QMAA+YAP7/q1CAH0O2dUCr54JdwKOagQAAANEBAAEQEAAYAB5X9AwAD5gA/v+rUICjmoED6ADRAQABEBAAGAAeV/QMAA+YAP7/q1CAo5qBB9AA0QEAARAQABgAHlf0DAAPmAD+/6tQgKOagQu4ANEBAAEQEAAYAB5X9AwAD5gA/v+rUICjmYEPoACxAQABEBAUYAB5X9AwAD5g/v+rUICjmoETiADRAQABEBAAGAAeV/QMAA+YAP7/q1CAHFO7a5G7j7OBALeK94EB8YIBvvCBAw==';
      document.body.appendChild(video);
      document.addEventListener('click', function () {
        if (wanted && video.paused) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
      }, true);
    }
    function on() {
      wanted = true;
      if (video) { var p = video.play(); if (p && p.catch) p.catch(function () {}); return; }
      if (lock || document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then(function (l) {
        if (!wanted) { l.release(); return; }
        lock = l;
        l.addEventListener('release', function () { if (lock === l) lock = null; });
      }, function () {});
    }
    function off() {
      wanted = false;
      if (video) { video.pause(); return; }
      if (lock) { var l = lock; lock = null; l.release().catch(function () {}); }
    }
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && wanted) on();
    });
    return { on: on, off: off };
  })();

  // ---------------------------------------------------------------- scalette
  function currentSet() {
    var set = null;
    state.sets.forEach(function (s) { if (s.id === state.currentSet) set = s; });
    if (!set && state.sets.length) { set = state.sets[0]; state.currentSet = set.id; }
    return set;
  }
  function newSet(name) {
    var s = { id: uid(), name: name, songs: [] };
    state.sets.push(s);
    state.currentSet = s.id;
    save();
    return s;
  }
  function setSongs(set) {
    return set ? set.songs.filter(function (id) { return byId[id]; }) : [];
  }
  function toggleInSet(id) {
    var set = currentSet() || newSet('Scaletta');
    var i = set.songs.indexOf(id);
    if (i === -1) {
      set.songs.push(id);
      toast('Aggiunta a «' + set.name + '» (' + set.songs.length + ')');
    } else {
      set.songs.splice(i, 1);
      toast('Tolta da «' + set.name + '»');
    }
    save();
  }

  // ---------------------------------------------------------------- elenco canzoni
  function rowHtml(s, num, extra) {
    var set = currentSet();
    var inSet = set && set.songs.indexOf(s.id) !== -1;
    return '<div class="row"><a href="#/s/' + encodeURIComponent(s.id) + '">' +
      '<span class="n">' + (num || '') + '</span><span class="txtcol"><span class="t">' + esc(s.title) + '</span>' +
      (s.type === 'cover' && s.artist ? '<span class="a">' + esc(s.artist) + '</span>' : '') +
      (extra ? '<span class="hit">' + extra + '</span>' : '') + '</span></a>' +
      '<button type="button" class="add' + (inSet ? ' in' : '') + '" data-add="' + esc(s.id) + '" title="' +
      (inSet ? 'Togli dalla scaletta' : 'Aggiungi alla scaletta') + '">' + (inSet ? '&#10003;' : '+') + '</button></div>';
  }

  function renderList() {
    var q = fold($('q').value.trim());
    var html = '';
    [['originale', 'Originali ' + BAND], ['cover', 'Cover']].forEach(function (g) {
      var list = songs.filter(function (s) { return s.type === g[0]; });
      var total = list.length;
      var out = '';
      var n = 0;
      list.forEach(function (s, i) {
        var extra = '';
        if (q) {
          var inName = fold(s.title + ' ' + s.artist).indexOf(q) !== -1;
          if (!inName) {
            var hit = null;
            s.text.split('\n').some(function (ln) {
              if (fold(ln).indexOf(q) !== -1) { hit = ln.replace(/\*/g, ''); return true; }
              return false;
            });
            if (!hit) return;
            extra = '«' + esc(hit.trim()) + '»';
          }
        }
        n++;
        out += rowHtml(s, '', extra);
      });
      html += '<h2 class="group">' + g[1] + '<small>' + (q ? n + ' di ' + total : total) + '</small></h2>' +
        (out || '<p class="empty">' + (q ? 'Nessun risultato' : 'Ancora nessuna canzone') + '</p>');
    });
    $('songList').innerHTML = html;
  }

  // ---------------------------------------------------------------- pagina scalette
  function renderSets() {
    var set = currentSet();
    $('setSel').innerHTML = state.sets.length
      ? state.sets.map(function (s) {
        return '<option value="' + esc(s.id) + '"' + (set && s.id === set.id ? ' selected' : '') + '>' +
          esc(s.name) + ' (' + setSongs(s).length + ')</option>';
      }).join('')
      : '<option value="">Nessuna scaletta</option>';
    $('setRen').disabled = $('setDel').disabled = !set;
    var ids = setSongs(set);
    $('setPlay').disabled = !ids.length;
    $('setItems').innerHTML = ids.length ? ids.map(function (id, i) {
      var s = byId[id];
      return '<li class="row"><a href="#/set/' + encodeURIComponent(set.id) + '/' + i + '">' +
        '<span class="n">' + (i + 1) + '</span><span class="txtcol"><span class="t">' + esc(s.title) + '</span>' +
        (s.type === 'cover' ? '<span class="a">' + esc(s.artist || 'cover') + '</span>' : '') + '</span></a>' +
        '<button type="button" class="ctl" data-up="' + i + '" title="Su"' + (i ? '' : ' disabled') + '>&#9650;</button>' +
        '<button type="button" class="ctl" data-down="' + i + '" title="Giù"' + (i < ids.length - 1 ? '' : ' disabled') + '>&#9660;</button>' +
        '<button type="button" class="ctl x" data-rm="' + i + '" title="Togli">&#10005;</button></li>';
    }).join('') : '<li class="empty">' + (set ? 'Scaletta vuota: aggiungi le canzoni qui sotto.' : 'Crea una scaletta con «+ Nuova».') + '</li>';
    $('setAdd').innerHTML = songs.map(function (s) { return rowHtml(s, ''); }).join('');
  }

  $('setSel').addEventListener('change', function () { state.currentSet = this.value; save(); renderSets(); });
  $('setNew').addEventListener('click', function () {
    var name = prompt('Nome della nuova scaletta:', 'Concerto ' + new Date().toLocaleDateString());
    if (name && name.trim()) { newSet(name.trim()); renderSets(); }
  });
  $('setRen').addEventListener('click', function () {
    var set = currentSet();
    var name = set && prompt('Nuovo nome:', set.name);
    if (name && name.trim()) { set.name = name.trim(); save(); renderSets(); }
  });
  $('setDel').addEventListener('click', function () {
    var set = currentSet();
    if (!set || !confirm('Eliminare la scaletta «' + set.name + '»?')) return;
    state.sets = state.sets.filter(function (s) { return s !== set; });
    state.currentSet = state.sets.length ? state.sets[0].id : null;
    save();
    renderSets();
  });
  $('setPlay').addEventListener('click', function () {
    var set = currentSet();
    if (set && setSongs(set).length) location.hash = '#/set/' + encodeURIComponent(set.id) + '/0';
  });
  $('setItems').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button') : null;
    var set = currentSet();
    if (!b || !set) return;
    set.songs = setSongs(set);
    var i;
    if (b.hasAttribute('data-up')) { i = +b.getAttribute('data-up'); set.songs.splice(i - 1, 0, set.songs.splice(i, 1)[0]); }
    else if (b.hasAttribute('data-down')) { i = +b.getAttribute('data-down'); set.songs.splice(i + 1, 0, set.songs.splice(i, 1)[0]); }
    else if (b.hasAttribute('data-rm')) { set.songs.splice(+b.getAttribute('data-rm'), 1); }
    save();
    renderSets();
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-add]') : null;
    if (!b) return;
    toggleInSet(b.getAttribute('data-add'));
    if (page === 'sets') renderSets(); else renderList();
  });
  $('q').addEventListener('input', renderList);

  // ---------------------------------------------------------------- testo della canzone
  function inline(s) {
    return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/\*([^*]+)\*/g, '<i>$1</i>')  // *corsivo*, come nel documento Word
      .replace(/\s*\(?\s*[x×]\s?(\d+)\s*\)?\s*$/i, function (m, n) { return ' <span class="rep">&times;' + n + '</span>'; });
  }
  function secClass(label) {
    var l = fold(label);
    if (/chorus|ritornello|\brit\b|refrain/.test(l)) return 'chorus';
    if (/solo|strumentale|instrumental|interludio|interlude/.test(l)) return 'solo';
    return '';
  }
  function lyricsHtml(text) {
    var out = '', open = false;
    function start(label, rest) {
      if (open) out += '</div>';
      out += '<div class="sec ' + secClass(label) + '">';
      // le strofe non hanno etichetta: basta lo spazio tra le sezioni
      if (/^(verse|strofa)\b/i.test(label) && !rest) label = '';
      if (label) out += '<span class="lab">' + esc(label) + (rest ? ' ' + inline(rest).trim() : '') + '</span>';
      open = true;
    }
    var pendingBlank = false;
    text.split('\n').forEach(function (ln) {
      var m = ln.match(/^\s*\[([^\]]+)\]\s*(.*)$/);
      if (m) { start(m[1].trim(), m[2].trim()); pendingBlank = false; return; }
      if (!ln.trim()) { pendingBlank = open; return; }
      if (!open) start('', '');
      if (pendingBlank) { out += '<div class="ln blank"></div>'; pendingBlank = false; }
      out += '<div class="ln">' + inline(ln) + '</div>';
    });
    if (open) out += '</div>';
    return out + '<div class="endmark">&#8226; &#8226; &#8226;</div>';
  }

  // ---------------------------------------------------------------- gobbo
  var current = null;   // canzone aperta
  var ctx = null;       // { ids: [...], i: n, set: scaletta o null }
  var page = 'songs';

  function openSong(id, context) {
    var s = byId[id];
    if (!s) { location.hash = '#/'; return; }
    var first = !current;
    current = s;
    ctx = context;
    $('listView').hidden = true;
    $('viewer').hidden = false;
    $('stitle').textContent = s.title;
    var meta = [];
    if (s.type === 'cover' && s.artist) meta.push(['', s.artist]);
    if (s.key) meta.push(['Tonalità', s.key]);
    if (s.chords) meta.push(['Accordi', s.chords]);
    if (s.bpm) meta.push(['BPM', s.bpm]);
    if (s.note) meta.push(['Note', s.note]);
    $('smeta').innerHTML = meta.map(function (m) {
      return '<span>' + (m[0] ? m[0] + ' ' : '') + '<b>' + esc(m[1]) + '</b></span>';
    }).join('');
    $('lyrics').innerHTML = lyricsHtml(s.text);
    $('vpos').textContent = ctx.set ? (ctx.i + 1) + '/' + ctx.ids.length : (s.type === 'cover' ? 'Cover' : '');
    $('vname').textContent = ctx.set ? ctx.set.name : (s.type === 'cover' ? s.artist : BAND);
    var prev = byId[ctx.ids[ctx.i - 1]], next = byId[ctx.ids[ctx.i + 1]];
    $('prev').disabled = !prev;
    $('next').disabled = !next;
    $('prev').querySelector('.nm').textContent = prev ? prev.title : '';
    $('next').querySelector('.nm').textContent = next ? next.title : (ctx.set ? 'Fine scaletta' : '');
    document.title = s.title + ' · Maze Dream';
    stopScroll();
    window.scrollTo(0, 0);
    refit();
    if (first) awake.on();
  }

  function closeViewer() {
    current = null;
    stopScroll();
    awake.off();
    document.body.classList.remove('bare');
    $('viewer').hidden = true;
    $('listView').hidden = false;
    document.title = 'Maze Dream · Gobbo';
  }

  function go(delta) {
    if (!ctx) return;
    var i = ctx.i + delta;
    if (i < 0 || i >= ctx.ids.length) { toast(delta > 0 ? 'Era l\'ultima' : 'È la prima'); return; }
    if (ctx.set) location.replace('#/set/' + encodeURIComponent(ctx.set.id) + '/' + i);
    else location.replace('#/s/' + encodeURIComponent(ctx.ids[i]));
  }
  $('prev').addEventListener('click', function () { go(-1); });
  $('next').addEventListener('click', function () { go(1); });
  $('back').addEventListener('click', function () {
    location.hash = ctx && ctx.set ? '#/scalette' : '#/';
  });

  // ---- dimensione del testo: "Adatta" sceglie il carattere più grande (e le colonne)
  //      con cui la canzone sta tutta nello schermo, senza scorrere
  var fitsOnScreen = true;
  function availHeight() {
    var bare = document.body.classList.contains('bare');
    // altezza vera delle barre (cambia tra tablet e telefono)
    return window.innerHeight - (bare ? 16 : $('vbar').offsetHeight + $('vnav').offsetHeight + 24);
  }
  function setCols(n) {
    var ly = $('lyrics');
    var v = n > 1 ? String(n) : 'auto';
    ly.style.MozColumnCount = v;
    ly.style.columnCount = v;
  }
  function refit() {
    if (!current) return;
    var sheet = $('sheet'), ly = $('lyrics'), stage = $('stage');
    $('fitBtn').setAttribute('aria-pressed', S.fit ? 'true' : 'false');
    if (!S.fit) {
      stage.className = '';
      ly.style.height = '';
      setCols(1);
      sheet.style.maxWidth = '46em';
      sheet.style.fontSize = S.size + 'px';
      fitsOnScreen = document.documentElement.scrollHeight <= window.innerHeight + 2;
      return;
    }
    stage.className = 'fit';
    sheet.style.maxWidth = 'none';
    var H = availHeight();
    var W = stage.clientWidth - 36;
    var maxCols = Math.max(1, Math.min(3, Math.floor(W / 360)));
    function fits(px, cols) {
      sheet.style.fontSize = px + 'px';
      setCols(cols);
      ly.style.height = 'auto';
      var top = ly.offsetTop - sheet.offsetTop;
      if (cols === 1) return top + ly.offsetHeight <= H;
      ly.style.height = Math.max(40, H - top) + 'px';
      return ly.scrollWidth <= ly.clientWidth + 1;
    }
    var best = null;
    for (var c = 1; c <= maxCols; c++) {
      var lo = 12, hi = S.fitMax, ok = 0;
      while (lo <= hi) {
        var mid = (lo + hi) >> 1;
        if (fits(mid, c)) { ok = mid; lo = mid + 1; } else hi = mid - 1;
      }
      // più colonne solo se il carattere viene davvero più grande
      if (ok && (!best || ok > best.px * 1.12)) best = { px: ok, cols: c };
    }
    if (best) {
      fits(best.px, best.cols);
      if (best.cols === 1) ly.style.height = '';
      fitsOnScreen = true;
    } else {
      // troppo lunga anche col carattere minimo: si scorre, alla dimensione minima
      sheet.style.fontSize = '12px';
      setCols(maxCols);
      ly.style.height = 'auto';
      setCols(1);
      fitsOnScreen = false;
    }
  }
  var resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(refit, 120);
  });
  // la rotazione del tablet: le misure giuste arrivano un po' dopo l'evento
  window.addEventListener('orientationchange', function () { setTimeout(refit, 500); });

  function setSize(delta) {
    if (S.fit) {
      // in "Adatta" A−/A+ cambiano il massimo
      var px = parseInt($('sheet').style.fontSize, 10) || S.fitMax;
      S.fitMax = Math.max(14, Math.min(120, (delta > 0 ? Math.max(px, S.fitMax) : Math.min(px, S.fitMax)) + delta * 4));
      toast('Carattere massimo: ' + S.fitMax);
    } else {
      S.size = Math.max(12, Math.min(120, S.size + delta * 2));
    }
    save();
    refit();
  }
  $('smaller').addEventListener('click', function () { setSize(-1); });
  $('bigger').addEventListener('click', function () { setSize(1); });
  function toggleFit() {
    if (S.fit) S.size = parseInt($('sheet').style.fontSize, 10) || S.size;
    S.fit = !S.fit;
    save();
    refit();
    toast(S.fit ? 'Adatta allo schermo' : 'Carattere fisso: ' + S.size + ' (si scorre)');
  }
  $('fitBtn').addEventListener('click', toggleFit);

  // ---- scorrimento automatico
  var scrolling = false, lastT = 0, carry = 0;
  function drawScrollBtn() {
    $('scrollBtn').setAttribute('aria-pressed', scrolling ? 'true' : 'false');
    $('scrollBtn').innerHTML = scrolling
      ? '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></svg>'
      : '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>';
  }
  function step(t) {
    if (!scrolling) return;
    if (lastT) {
      carry += (t - lastT) / 1000 * S.speed * 9;
      var px = Math.floor(carry);
      if (px >= 1) {
        carry -= px;
        var before = window.pageYOffset;
        window.scrollBy(0, px);
        if (window.pageYOffset === before && atBottom()) { stopScroll(); return; }
      }
    }
    lastT = t;
    requestAnimationFrame(step);
  }
  function startScroll() {
    if (S.fit && fitsOnScreen) {
      // tutto già sullo schermo: per scorrere serve il carattere fisso
      S.size = Math.max(S.size, parseInt($('sheet').style.fontSize, 10) || S.size);
      S.fit = false;
      save();
      refit();
    }
    scrolling = true; lastT = 0; carry = 0;
    drawScrollBtn();
    requestAnimationFrame(step);
  }
  function stopScroll() { scrolling = false; drawScrollBtn(); }
  $('scrollBtn').addEventListener('click', function () { if (scrolling) stopScroll(); else startScroll(); });
  $('speed').value = S.speed;
  $('speed').addEventListener('input', function () { S.speed = +this.value; save(); });
  $('speed').addEventListener('change', function () { S.speed = +this.value; save(); });

  function atBottom() {
    return window.pageYOffset + window.innerHeight >= document.documentElement.scrollHeight - 4;
  }
  function atTop() { return window.pageYOffset <= 2; }

  // ---- tocchi: un tocco sul testo nasconde/mostra le barre, scorrere di lato cambia canzone
  var tx = 0, ty = 0, tt = 0, swiped = false;
  $('stage').addEventListener('touchstart', function (e) {
    var t = e.touches[0];
    tx = t.clientX; ty = t.clientY; tt = Date.now(); swiped = false;
  }, { passive: true });
  $('stage').addEventListener('touchend', function (e) {
    var t = e.changedTouches[0];
    var dx = t.clientX - tx, dy = t.clientY - ty;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8 && Date.now() - tt < 800) {
      swiped = true;
      go(dx < 0 ? 1 : -1);
    }
  });
  $('stage').addEventListener('click', function () {
    if (swiped) { swiped = false; return; }
    document.body.classList.toggle('bare');
    refit();
  });

  // ---- tastiera e pedaliere bluetooth (mandano frecce o PagSu/PagGiù)
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    var tag = (e.target.tagName || '').toLowerCase();
    if (!current) {
      if (e.key === '/' && tag !== 'input') { e.preventDefault(); $('q').focus(); }
      return;
    }
    if (tag === 'input' && e.target.type !== 'range') return;
    var k = e.key;
    var page = window.innerHeight * 0.8;
    if (k === 'ArrowRight' || k === 'Right') { go(1); }
    else if (k === 'ArrowLeft' || k === 'Left') { go(-1); }
    else if (k === 'PageDown' || k === ' ' || k === 'Spacebar' || k === 'ArrowDown' || k === 'Down' || k === 'Enter') {
      if (atBottom()) go(1); else window.scrollBy(0, page);
    } else if (k === 'PageUp' || k === 'ArrowUp' || k === 'Up') {
      if (atTop()) go(-1); else window.scrollBy(0, -page);
    } else if (k === 'Escape' || k === 'Esc' || k === 'Backspace') { $('back').click(); }
    else if (k === '+' || k === '=') { setSize(1); }
    else if (k === '-') { setSize(-1); }
    else if (k === 'f' || k === 'F') { toggleFit(); }
    else if (k === 's' || k === 'S') { $('scrollBtn').click(); }
    else if (k === 'b' || k === 'B') { document.body.classList.toggle('bare'); refit(); }
    else return;
    e.preventDefault();
  });

  // ---- orologio (per i tempi del concerto)
  function tick() {
    var d = new Date();
    $('clock').textContent = d.getHours() + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  tick();
  setInterval(tick, 15000);

  // ---------------------------------------------------------------- navigazione
  function route() {
    var h = location.hash.replace(/^#\/?/, '');
    var parts = h.split('/').map(function (p) { try { return decodeURIComponent(p); } catch (e) { return p; } });
    if (parts[0] === 's' && parts[1]) {
      var all = songs.map(function (s) { return s.id; });
      openSong(parts[1], { ids: all, i: all.indexOf(parts[1]), set: null });
      return;
    }
    if (parts[0] === 'set' && parts[1]) {
      var set = null;
      state.sets.forEach(function (s) { if (s.id === parts[1]) set = s; });
      var ids = setSongs(set);
      var i = Math.max(0, Math.min(ids.length - 1, parseInt(parts[2], 10) || 0));
      if (!set || !ids.length) { location.hash = '#/scalette'; return; }
      if (state.currentSet !== set.id) { state.currentSet = set.id; save(); }
      openSong(ids[i], { ids: ids, i: i, set: set });
      return;
    }
    if (current) closeViewer();
    page = parts[0] === 'scalette' ? 'sets' : 'songs';
    $('songsPage').hidden = page !== 'songs';
    $('setsPage').hidden = page !== 'sets';
    each('.tabs a', function (a) {
      if (a.getAttribute('data-page') === page) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    if (page === 'sets') renderSets(); else renderList();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  each('.themeBtn', function (b) {
    b.addEventListener('click', function () {
      S.theme = S.theme === 'light' ? 'dark' : 'light';
      save();
      applyTheme();
    });
  });
  each('.fullBtn', function (b) { b.addEventListener('click', toggleFull); });
  applyTheme();
  drawFull();
  drawScrollBtn();

  // ---------------------------------------------------------------- dati e offline
  function start(data) {
    songs = (data && data.songs) || [];
    byId = {};
    songs.forEach(function (s) { byId[s.id] = s; });
    info = songs.length + ' canzoni · versione ' + (data.version || '?');
    drawInfo();
    route();
  }
  var info = '', offlineReady = false;
  function drawInfo() { $('offline').textContent = info + (offlineReady ? ' · pronta anche offline' : ''); }
  var CACHE_KEY = KEY + '.songs';
  fetch('songs.json', { cache: 'no-cache' }).then(function (r) {
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }).then(function (data) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch (e) {}
    start(data);
  }).catch(function () {
    // senza rete e senza service worker: l'ultima copia salvata
    var data = null;
    try { data = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch (e) {}
    if (data) { start(data); toast('Offline: canzoni dall\'ultima copia'); }
    else $('songList').innerHTML = '<p class="empty">Impossibile caricare le canzoni. Serve la rete la prima volta.</p>';
  });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').then(function () {
      return navigator.serviceWorker.ready;
    }).then(function () {
      offlineReady = true;
      drawInfo();
    }, function () {});
  }
})();
