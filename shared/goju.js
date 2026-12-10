/* GOJU sign-in pass-through and score log for English Time Games.
 * The student portal opens this site with ?goju=<pass>&lvl=<book>&log=<portal URL>.
 * The pass is checked by the portal when a score is sent, never here. */
(function () {
  var KEY = 'goju-id', id = null;
  try { id = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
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

  // later books stay locked for a signed-in class
  var pm = location.pathname.match(/\/level(\d+)\//);
  if (pm && id && id.lvl && +pm[1] > id.lvl) location.replace('../?books=1');

  // wrong answers: every game marks the tapped wrong option with class "wrong" and the right one with "good"
  // missTick: a game just logged this wrong answer itself with GOJU.miss, so the class watcher skips it
  var wrongs = [], seen = new WeakSet(), missTick = false;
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
      if (m.type === 'attributes' && m.target.classList && m.target.classList.contains('wrong')) { if (missTick) seen.add(m.target); else note(m.target); }
    });
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class'] });

  window.GOJU = {
    who: function () { return id; },
    reset: function () { wrongs = []; },
    miss: function (row) { row = String(row).slice(0, 200); if (wrongs.length < 40 && wrongs.indexOf(row) < 0) wrongs.push(row);
      missTick = true; setTimeout(function () { missTick = false; }, 0); },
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
  // a new game (start, start at Level 1, next level, play again) starts a fresh wrong-answer list,
  // so mistakes from a game the child quit are not sent with the next game's score
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('#go,#l1,#nl,#re,[data-g]')) wrongs = [];
  }, true);
})();
