/*
 * Wires the game to the page: brand colours and text, screens, input,
 * score form, leaderboard, analytics events and iframe messages.
 */
(function () {
  'use strict';

  var params = new URLSearchParams(location.search);
  var brand = window.rrGetBrand();
  var store = new window.RRStore(brand.id);
  var sound = new window.RRSound();

  function $(id) { return document.getElementById(id); }

  // ---- brand -----------------------------------------------------------
  var root = document.documentElement.style;
  root.setProperty('--page', brand.colors.page);
  root.setProperty('--panel', brand.colors.panel);
  root.setProperty('--accent', brand.colors.accent);
  root.setProperty('--text', brand.colors.text);
  root.setProperty('--ball', brand.colors.ball);
  document.querySelector('meta[name="theme-color"]').setAttribute('content', brand.colors.page);
  document.title = brand.gameTitle + ' | ' + brand.clubName;

  $('brandName').textContent = brand.clubName;
  $('gameTitle').textContent = brand.gameTitle;
  $('tagline').textContent = brand.tagline;
  $('prizeText').textContent = brand.prizeText;
  $('boardPrize').textContent = brand.prizeText;
  $('consentText').textContent = brand.marketingConsentText;
  $('privacyLink').href = brand.privacyUrl;
  ['ctaBtn', 'boardCtaBtn'].forEach(function (id) {
    $(id).textContent = brand.ctaText;
    $(id).href = brand.ctaUrl;
  });

  // ---- analytics -------------------------------------------------------
  // Counts go to local storage (admin page), to Google Tag Manager / GA4 if the
  // host page has a dataLayer, and to the parent page when embedded in an iframe.
  // Emails and names are never sent to analytics.
  function track(name, data) {
    store.track(name, data);
    var payload = { event: 'rally_rush_' + name, brand: brand.id };
    if (data) Object.keys(data).forEach(function (k) { payload[k] = data[k]; });
    if (Array.isArray(window.dataLayer)) window.dataLayer.push(payload);
    if (window.parent !== window) {
      try { window.parent.postMessage({ source: 'rally-rush', name: name, brand: brand.id, data: data || null }, '*'); } catch (e) { /* ignore */ }
    }
  }

  // ---- screens ---------------------------------------------------------
  var screens = { start: $('startScreen'), over: $('overScreen'), board: $('boardScreen') };
  function show(name) {
    Object.keys(screens).forEach(function (k) { screens[k].hidden = k !== name; });
    $('hud').hidden = name !== null;
  }

  // ---- HUD -------------------------------------------------------------
  var lastLives = -1;
  function renderHud(h) {
    $('hudScore').textContent = h.score.toLocaleString();
    var m = $('hudMult');
    m.hidden = h.multiplier <= 1;
    m.textContent = 'x' + h.multiplier;
    if (h.lives !== lastLives) {
      lastLives = h.lives;
      var box = $('hudLives');
      box.textContent = '';
      for (var i = 0; i < 3; i++) {
        var dot = document.createElement('span');
        if (i >= h.lives) dot.className = 'lost';
        box.appendChild(dot);
      }
      box.setAttribute('aria-label', h.lives + ' balls left');
    }
  }

  function renderMute() {
    $('muteBtn').textContent = sound.muted ? '🔇' : '🔊';
    $('muteBtn').setAttribute('aria-label', sound.muted ? 'Turn sound on' : 'Mute sound');
  }

  // ---- game ------------------------------------------------------------
  var lastResult = null;

  var game = new window.RallyGame($('game'), brand, {
    autoplay: params.get('autoplay') === '1',
    hud: renderHud,
    sound: function (n) { sound.play(n); },
    event: function (e) { if (e.name === 'point_lost') track('point_lost', { reason: e.reason }); },
    over: function (result) {
      lastResult = result;
      sound.play('over');
      track('game_over', { score: result.score, returns: result.returns });
      showOver(result);
    }
  });

  function startGame() {
    sound.unlock();
    show(null);
    lastLives = -1;
    game.start();
    track('play_start');
  }

  function showOver(r) {
    $('finalScore').textContent = r.score.toLocaleString();
    $('finalStats').textContent = r.returns + ' returns · best rally ' + r.bestStreak +
      ' · ' + r.glassShots + ' off the glass';
    var rank = store.weekRank(r.score);
    $('finalRank').textContent = r.score > 0
      ? 'That would put you #' + rank + ' this week'
      : 'Give it another go!';
    $('scoreForm').hidden = r.score <= 0;
    $('formError').textContent = '';
    show('over');
    setTimeout(function () { if (r.score > 0) $('nameInput').focus({ preventScroll: true }); }, 50);
  }

  function showBoard(highlightId) {
    var list = $('boardList');
    list.textContent = '';
    var rows = store.leaderboard(10);
    rows.forEach(function (row) {
      var li = document.createElement('li');
      if (row.id === highlightId) li.className = 'me';
      var name = document.createElement('span');
      name.className = 'name';
      name.textContent = row.name;          // textContent: names can't inject HTML
      var pts = document.createElement('span');
      pts.className = 'pts';
      pts.textContent = row.score.toLocaleString();
      li.appendChild(name);
      li.appendChild(pts);
      list.appendChild(li);
    });
    $('boardEmpty').hidden = rows.length > 0;
    show('board');
  }

  // ---- score form ------------------------------------------------------
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  $('scoreForm').addEventListener('submit', function (e) {
    e.preventDefault();
    if (!lastResult) return;
    var name = $('nameInput').value.trim();
    var email = $('emailInput').value.trim();
    var marketing = $('consentInput').checked;
    var err = $('formError');

    if (!name) { err.textContent = 'Please enter a name for the leaderboard.'; $('nameInput').focus(); return; }
    if (email && !EMAIL_RE.test(email)) { err.textContent = 'That email doesn\'t look right.'; $('emailInput').focus(); return; }
    if (marketing && !email) { err.textContent = 'Add your email to get offers, or untick the box.'; $('emailInput').focus(); return; }

    var row = store.saveScore({ name: name, score: lastResult.score, returns: lastResult.returns });
    track('score_saved', { score: lastResult.score });
    if (email) {
      store.saveLead({ name: name, email: email, marketing: marketing, score: lastResult.score });
      track('lead_captured', { marketing_opt_in: marketing });
    }
    lastResult = null;
    showBoard(row.id);
  });

  $('consentInput').addEventListener('change', function () {
    $('marketingNote').textContent = this.checked ? ' and the offers you asked for' : '';
  });

  // ---- buttons and input -------------------------------------------------
  $('playBtn').addEventListener('click', startGame);
  $('againBtn').addEventListener('click', startGame);
  $('boardPlayBtn').addEventListener('click', startGame);
  $('boardBtn').addEventListener('click', function () { showBoard(null); });
  ['ctaBtn', 'boardCtaBtn'].forEach(function (id) {
    $(id).addEventListener('click', function () { track('cta_click'); });
  });
  $('muteBtn').addEventListener('click', function (e) {
    e.stopPropagation();
    sound.setMuted(!sound.muted);
    renderMute();
  });

  function playing() { return screens.start.hidden && screens.over.hidden && screens.board.hidden; }

  $('stage').addEventListener('pointerdown', function (e) {
    if (!playing() || e.target.closest('button, a, input, label')) return;
    e.preventDefault();
    game.swing();
  });

  document.addEventListener('keydown', function (e) {
    if (e.code !== 'Space' && e.code !== 'Enter') return;
    if (playing()) { e.preventDefault(); game.swing(); return; }
    if (!screens.start.hidden && e.code === 'Space') { e.preventDefault(); startGame(); }
  });

  window.addEventListener('resize', function () { game.resize(); });

  renderMute();
  show('start');
  track('view');

  if (params.get('debug') === '1') window.__rr = { game: game, store: store, brand: brand };
  // ?autostart=1 skips the start screen (for screenshots and promo recordings)
  if (params.get('autostart') === '1') startGame();
})();
