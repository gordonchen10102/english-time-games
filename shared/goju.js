/* GOJU sign-in pass-through and score log for English Time Games.
 * The student portal opens this site with ?goju=<pass>&lvl=<book>&log=<portal URL>.
 * The pass is checked by the portal when a score is sent, never here.
 * Stars and levels: kept on the device per student, and topped up from the portal's games log,
 * so they follow the student to any device. The portal's link also carries them (#stars=...), so they show at once. */
(function () {
  var KEY = 'goju-id', id = null;
  try { id = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  var before = id;   // who used this device last
  var q = new URLSearchParams(location.search);
  if (q.get('goju')) {
    var pass = q.get('goju'), info = {};
    try {
      var b = pass.split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
      b += '==='.slice((b.length + 3) % 4);
      info = JSON.parse(decodeURIComponent(escape(atob(b))));
    } catch (e) {}
    id = { pass: pass, name: info.n || '', label: info.l || info.c || '', cls: info.c || '',
           lvl: info.c === 'Teacher test' ? 0 : (+q.get('lvl') || 0), /* the hidden Test account sees every book */ log: q.get('log') || (id && id.log) || '' };
    try { localStorage.setItem(KEY, JSON.stringify(id)); } catch (e) {}
    // tidy the address bar so the pass is not bookmarked or shared by accident
    q.delete('goju'); q.delete('log');
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
  }

  // stars that came with the portal's link: kept for the book page, and used only for the same student
  var HAND = 'goju-stars', hm = location.hash.match(/^#stars=([\w-]+)$/);
  if (hm) {
    try {
      var hb = hm[1].replace(/-/g, '+').replace(/_/g, '/');
      localStorage.setItem(HAND, decodeURIComponent(escape(atob(hb + '==='.slice((hb.length + 3) % 4)))));
    } catch (e) {}
    history.replaceState(null, '', location.pathname + location.search);
  }
  function handed(book) {
    try { var h = JSON.parse(localStorage.getItem(HAND) || 'null'); return h && id && h.n === id.name && h.c === id.cls && h.b[book] || null; } catch (e) { return null; }
  }

  // later books stay locked for a signed-in class
  var pm = location.pathname.match(/\/level(\d+)\//);
  if (pm && id && id.lvl && +pm[1] > id.lvl) location.replace('../?books=1');

  /* Daily screen-time limit for students who come in from the portal (not the hidden Test account).
     Counts only time the page is on screen; several open tabs share one clock. Resets at midnight Taipei time.
     Each device checks in with the portal about once a minute, so the day's total is shared by every
     phone, tablet and computer the student uses. The minutes come from the portal (etMinutes);
     LIMIT_MIN is only used until the portal first answers, or if it can't be reached. */
  var LIMIT_MIN = 30;
  if (id && id.pass && id.cls !== 'Teacher test') (function () {
    var LIMIT = LIMIT_MIN * 60000, TK = 'goju-time:' + (id.cls || '') + ':' + (id.name || ''), warned = {}, pill = null, locked = false, heard = false, t0 = Date.now();
    // yyyy-mm-dd in Taipei time, the same on every browser (Taiwan has no daylight saving, so UTC+8 is exact)
    function today() { return new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10); }
    function read() { var t = null; try { t = JSON.parse(localStorage.getItem(TK) || 'null'); } catch (e) {}
      if (!t || t.d !== today()) t = { d: today(), ms: 0, last: 0, un: 0, pend: 0, srv: 0, sync: 0 };
      // minutes sent as a tab closed never get an answer; after 30 s count them as received
      if (t.pend && Date.now() - (t.pendAt || 0) > 30000) { t.srv = (t.srv || 0) + t.pend; t.pend = 0; }
      return t; }
    function used(t) { return Math.max(t.ms, (t.srv || 0) + (t.un || 0) + (t.pend || 0)); }
    function limit(t) { return t.lim != null ? t.lim * 60000 : LIMIT; }
    function sync(force) {
      var t = read(), now = Date.now();
      if (!id.log || (!force && now - (t.sync || 0) < 18000)) return;
      if (t.pend && force === 'leave') return;            // a report is already on its way
      if (force === 'leave' && !(t.un > 0)) return;       // nothing new to report
      // minutes being sent move from "unsent" to "on the way", so they can never be sent twice
      var send = t.un || 0; t.un = 0; t.pend = (t.pend || 0) + send; t.pendAt = now; t.sync = now; write(t);
      fetch(id.log + (id.log.indexOf('?') < 0 ? '?' : '&') + 't=ettime&add=' + Math.round(send) + '&pass=' + encodeURIComponent(id.pass), { keepalive: true })
        .then(function (r) { return r.json(); })
        .then(function (o) {
          var u = read();
          if (!o || o.err || typeof o.ms !== 'number') { u.pend = Math.max(0, (u.pend || 0) - send); u.un = (u.un || 0) + send; write(u); return; }
          u.pend = Math.max(0, (u.pend || 0) - send);
          if (!o.day || o.day === u.d) { u.srv = o.ms; u.lim = Number(o.limit) || 0; heard = true; }
          write(u); tick(true);
        }).catch(function () { var u = read(); u.pend = Math.max(0, (u.pend || 0) - send); u.un = (u.un || 0) + send; write(u); });
    }
    function write(t) { try { localStorage.setItem(TK, JSON.stringify(t)); } catch (e) {} }
    function css() {
      if (document.getElementById('goju-time-css')) return;
      var s = document.createElement('style'); s.id = 'goju-time-css';
      s.textContent = '#goju-pill{position:fixed;left:10px;bottom:10px;z-index:9998;background:#fff;color:#1d2433;border-radius:999px;padding:4px 10px;font:800 14px/1.4 Nunito,system-ui,sans-serif;box-shadow:0 2px 8px #0003;pointer-events:none;opacity:.9}' +
        '#goju-pill.low{background:#ffb703}#goju-pill.vlow{background:#e5484d;color:#fff}' +
        '#goju-toast{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:9999;background:#1d2433;color:#fff;border-radius:16px;padding:12px 18px;font:800 18px/1.4 Nunito,system-ui,sans-serif;box-shadow:0 6px 20px #0005;max-width:90vw;text-align:center}' +
        '#goju-lock{position:fixed;inset:0;top:0;left:0;right:0;bottom:0;z-index:10000;background:linear-gradient(#1d3557,#3a3a7a);color:#fff;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;font-family:Nunito,system-ui,sans-serif}' +
        '#goju-lock .b{max-width:460px}#goju-lock .e{font-size:90px;line-height:1}#goju-lock h2{font:800 34px/1.2 "Baloo 2",Nunito,system-ui,sans-serif;margin:14px 0 8px;color:#fff}#goju-lock p{font-size:19px;margin:6px 0;color:#e6ecff}';
      document.head.appendChild(s);
    }
    function toast(msg) { css(); var t = document.getElementById('goju-toast'); if (!t) { t = document.createElement('div'); t.id = 'goju-toast'; document.body.appendChild(t); }
      t.textContent = msg; t.style.display = 'block'; clearTimeout(toast.tm); toast.tm = setTimeout(function () { t.style.display = 'none'; }, 6000); }
    function lock() {
      if (locked) return; locked = true; css();
      try { speechSynthesis.cancel(); } catch (e) {}
      var d = document.createElement('div'); d.id = 'goju-lock'; d.setAttribute('role', 'dialog');
      d.innerHTML = '<div class="b"><div class="e">🌙</div><h2>Great job today' + (id.name ? ', ' + id.name.replace(/[<>&"]/g, '') : '') + '!</h2>' +
        '<p>You played English Time for <b>' + Math.round(limit(read()) / 60000) + ' minutes</b> today. ⭐</p><p>Time to rest your eyes. 👀<br>Come back tomorrow for more games!</p></div>';
      document.body.appendChild(d); if (pill) pill.remove();
      // keep it closed even if a game script redraws the page
      new MutationObserver(function () { if (!document.getElementById('goju-lock')) document.body.appendChild(d); }).observe(document.body, { childList: true });
    }
    function show(left) {
      css(); if (!pill) { pill = document.createElement('div'); pill.id = 'goju-pill'; document.body.appendChild(pill); }
      var m = Math.ceil(left / 60000);
      // a fresh device (or one that forgot today's time) waits for the portal's total, up to 12 s
      if (!heard && id.log && read().ms < 15000 && Date.now() - t0 < 12000) { pill.textContent = '⏳ …'; pill.className = ''; return; }
      pill.textContent = '⏳ ' + m + ' min';
      pill.className = m <= 2 ? 'vlow' : m <= 5 ? 'low' : '';
      if (m <= 5 && !warned[5]) { warned[5] = 1; if (m > 2) toast('⏳ 5 minutes left today!'); }
      if (m <= 2 && !warned[2]) { warned[2] = 1; warned[5] = 1; toast('⏳ 2 minutes left — finish your game!'); }
    }
    function tick(quiet) {
      if (locked) return;
      var t = read(), now = Date.now();
      if (document.visibilityState === 'visible') {
        // add the time since the last tick from ANY open tab, so two tabs never count double
        if (t.last && now - t.last < 20000 && now > t.last) { t.ms += now - t.last; t.un = (t.un || 0) + now - t.last; }
        t.last = now; write(t);
        if (!quiet) sync(false);
      }
      if (t.lim === 0) { if (pill) { pill.remove(); pill = null; } return; }   // the portal says: no limit
      var left = limit(t) - used(t);
      if (left <= 0) return lock();
      show(left);
    }
    function start() { tick(true); sync(true); setInterval(function () { tick(false); }, 5000);
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') { var t = read(); t.last = Date.now(); write(t); tick(); }
        else { tick(true); sync('leave'); }   // leaving the page: count up to now and report it straight away
      });
      window.addEventListener('pagehide', function () { tick(true); sync('leave'); }); }
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
    window.GOJU_TIME = { left: function () { var t = read(); return t.lim === 0 ? Infinity : Math.max(0, limit(t) - used(t)); } };
  })();

  // wrong answers: every game marks the tapped wrong option with class "wrong" and the right one with "good"
  var wrongs = [], seen = new WeakSet();
  function txt(el) { return el ? (el.dataset && el.dataset.a) || el.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function note(el) {
    if (seen.has(el)) return; seen.add(el);
    setTimeout(function () {
      var box = el.closest('.qcard,.task,#stage,#ctl,#mgr,#task,.town,.wrap') || document.body, prompt = '';
      var ps = box.querySelectorAll('.qtext,.sent,.qlab,.txt,.bub,.big,h2');
      for (var i = 0; i < ps.length && !prompt; i++) if (!ps[i].contains(el) && txt(ps[i])) prompt = txt(ps[i]);
      var good = (el.parentElement && el.parentElement.querySelector('.good')) || box.querySelector('.good');
      var row = (prompt ? prompt.slice(0, 90) + ' — ' : '') + 'chose “' + txt(el).slice(0, 60) + '”' +
        (good && good !== el ? ' → “' + txt(good).slice(0, 60) + '”' : '');
      if (wrongs.length < 40 && wrongs.indexOf(row) < 0) wrongs.push(row);
    }, 60);
  }
  new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      if (m.type === 'attributes' && m.target.classList && m.target.classList.contains('wrong')) note(m.target);
    });
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class'] });

  /* The short name each unit's feature game saves its level under (Unit 1 first). */
  var LEVEL_KEYS = {
    1: 'mask meadow barn shadow hop momo dino smoothie mirror help talent team',
    2: 'peek snap balloon tv airport flowers zoom messy belt doctor art taste',
    3: 'pets train dash ride clinic claw cab paint pic town hide bingo',
    4: 'flash arcade tidy errands truck seasons ocean safari memory gift scope career',
    5: 'town diner chores studio calendar talent zoo album pilot myday',
    6: 'show simile chat ranch storm mall spin camp host photo'
  };
  function levelKey(book, unit) { return ((LEVEL_KEYS[book] || '').split(' ')[unit - 1] || '') + '-level'; }

  // a tap since the page last changed may have started a game, so don't redraw over it
  var tapped = false;
  document.addEventListener('click', function () { tapped = true; }, true);
  window.addEventListener('hashchange', function () { tapped = false; });

  window.GOJU = {
    who: function () { return id; },
    levelKey: levelKey,
    // where a book's stars are saved on this device: one place per signed-in student
    starKey: function (base) {
      if (!id || !id.name) return base;
      var key = base + ':' + id.cls + ':' + id.name;
      try {
        // first time on the per-student place: bring over best coins, prizes and add-on choices if this
        // student was also the last one here. Stars and levels come from the log, because the old shared
        // place may hold a classmate's.
        if (localStorage.getItem(key) === null && before && before.name === id.name && before.cls === id.cls) {
          var old = JSON.parse(localStorage.getItem(base) || '{}'), keep = {};
          Object.keys(old).forEach(function (k) { if (/-(best|addons)$/.test(k) || k === 'prizes') keep[k] = old[k]; });
          localStorage.setItem(key, JSON.stringify(keep));
        }
      } catch (e) {}
      return key;
    },
    /* Add the stars and levels in the portal's log to this device's. Never lowers anything.
       o: {book, stars (the page's saved object), save, feat, games, reviews, redraw} */
    loadStars: function (o) {
      if (!id) return;
      function add(rows) {
        if (!Array.isArray(rows)) return;
        var st = o.stars, changed = false;
        function up(k, v) { if (v > (st[k] || (/-level$/.test(k) ? 1 : 0))) { st[k] = v; changed = true; } }
        rows.forEach(function (r) {   // [unit, game, best stars, highest level passed with 2+ stars]
          var unit = String(r[0]), game = String(r[1]), n = +(unit.match(/^Unit (\d+)/) || [])[1], f = n && o.feat[n], stars = Math.min(3, +r[2] || 0);
          if (!n) { o.reviews.forEach(function (x) { if (x.name === unit) up('r' + x.id, stars); }); return; }
          if (f && f.name === game) {
            up(f.key, stars);
            // three levels in every game, except Preposition Town (Level 5, Unit 1), which keeps going
            if (+r[3]) up(levelKey(o.book, n), o.book === 5 && n === 1 ? +r[3] + 1 : Math.min(3, +r[3] + 1));
          } else if (/^(Phonics|Focus) Time · /.test(game)) up('u' + n + '-phonics', stars);
          else o.games.forEach(function (g) { if (g.name === game) up('u' + n + '-' + g.id, stars); });
        });
        if (!changed) return;
        o.save();
        if (!tapped) { var y = window.scrollY; o.redraw(); window.scrollTo(0, y); }
      }
      try { add(handed(o.book)); } catch (e) {}   // the ones from the portal's link, before the page is first shown
      if (!id.log || !id.pass) return;
      fetch(id.log + (id.log.indexOf('?') < 0 ? '?' : '&') + 't=etstars&book=' + o.book + '&pass=' + encodeURIComponent(id.pass))
        .then(function (r) { return r.json(); })
        .then(function (d) { if (d) add(d.rows); })
        .catch(function () {});   // portal not reachable: keep what this device has
    },
    reset: function () { wrongs = []; },
    miss: function (row) { row = String(row).slice(0, 200); if (wrongs.length < 40 && wrongs.indexOf(row) < 0) wrongs.push(row); },
    // r: {book, unit, game, level, total, correct, stars, focus}
    log: function (r) {
      var w = wrongs.slice(); wrongs = [];
      if (!id || !id.log || !id.pass) return;
      var pct = r.total ? Math.round(r.correct / r.total * 100) : 0;
      var body = JSON.stringify({ t: 'etgame', pass: id.pass, book: r.book, unit: r.unit, game: r.game,
        level: r.level || '', total: r.total, correct: r.correct, pct: pct, stars: r.stars,
        weak: pct < 80 ? (r.focus || '') : '', wrong: w.join('\n') });
      try { fetch(id.log, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: body }); } catch (e) {}
    }
  };
  window.addEventListener('hashchange', function () { wrongs = []; });
})();
