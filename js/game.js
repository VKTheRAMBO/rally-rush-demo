/*
 * Rally Rush - game engine.
 * Top-down padel court, drawn on a 420x740 logical canvas that scales to fit.
 * One input: tap / click / Space to swing. Timing decides the shot quality.
 * Padel rule used: the ball must bounce once on your side; it may then come
 * back off the back glass, and you can still return it before a second bounce.
 */
(function () {
  'use strict';

  var W = 420, H = 740;
  var COURT = { l: 36, r: 384, t: 84, b: 676 };
  var NET_Y = 380;
  var PLAYER_Y = 625, OPP_Y = 160;

  // Physics (checked with a simulation: every speed gives a glass second chance)
  var G = 700, REST = 0.7, DAMP = 0.95, GLASS = 0.9, SIDE = 0.8;
  var LAND_MIN = 505, LAND_MAX = 575;
  var T_SLOW = 1.15, T_FAST = 0.62;

  // Hitting
  var REACH_X = 70, REACH_Y = 40, REACH_Z = 115;
  var PERFECT_Y = 12, GOOD_Y = 24;
  var SWING_TIME = 0.16, SWING_COOLDOWN = 0.3;
  var LIVES = 3;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function RallyGame(canvas, brand, hooks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.brand = brand;
    this.c = brand.colors;
    this.hooks = hooks || {};
    this.autoplay = !!this.hooks.autoplay;
    this.particles = [];
    this.texts = [];
    this.trail = [];
    this.player = { x: W / 2, y: PLAYER_Y, swing: 0, cooldown: 0 };
    this.opp = { x: W / 2, y: OPP_Y, swing: 0 };
    this.ball = null;
    this.time = 0;
    this.resetStats();
    this.state = 'attract';
    this.serveTimer = 0.6;
    this.resize();

    var self = this;
    this.last = performance.now();
    requestAnimationFrame(function loop(t) {
      self.frame(t);
      requestAnimationFrame(loop);
    });
  }

  var P = RallyGame.prototype;

  P.resetStats = function () {
    this.score = 0;
    this.lives = LIVES;
    this.returns = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.glassShots = 0;
    this.perfects = 0;
  };

  P.resize = function () {
    var rect = this.canvas.getBoundingClientRect();
    var cssW = rect.width || W;
    var s = (cssW / W) * Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(W * s);
    this.canvas.height = Math.round(H * s);
    this.ctx.setTransform(s, 0, 0, s, 0, 0);
  };

  P.emit = function (name, data) {
    if (typeof this.hooks[name] === 'function') this.hooks[name](data);
  };

  P.sound = function (name) { this.emit('sound', name); };

  P.hud = function () {
    this.emit('hud', {
      score: this.score, lives: this.lives, streak: this.streak,
      multiplier: this.multiplier(), state: this.state
    });
  };

  P.multiplier = function () { return 1 + Math.min(3, Math.floor(this.streak / 4)); };

  P.shotTime = function () {
    return clamp(T_SLOW - this.returns * 0.025, T_FAST, T_SLOW);
  };

  // ---- game flow -------------------------------------------------------

  P.start = function () {
    this.resetStats();
    this.ball = null;
    this.trail = [];
    this.texts = [];
    this.state = 'serve';
    this.serveTimer = 0.9;
    this.hud();
  };

  P.makeShot = function (x0, y0, z0, tx, ty, T, phase) {
    this.ball = {
      x: x0, y: y0, z: z0,
      vx: (tx - x0) / T,
      vy: (ty - y0) / T,
      vz: (0.5 * G * T * T - z0) / T,
      phase: phase, bounces: 0, glass: false,
      target: { x: tx, y: ty }
    };
    this.trail = [];
  };

  P.opponentShot = function () {
    var tx = rand(COURT.l + 55, COURT.r - 55);
    var ty = rand(LAND_MIN, LAND_MAX);
    this.makeShot(this.opp.x, OPP_Y, 40, tx, ty, this.shotTime(), 'toPlayer');
    this.opp.swing = 0.2;
    this.sound('hitOpp');
  };

  P.swing = function () {
    if (this.state !== 'play' && this.state !== 'serve') return;
    if (this.player.cooldown > 0) return;
    this.player.swing = SWING_TIME;
    this.player.cooldown = SWING_COOLDOWN;
    this.sound('swing');
  };

  P.playerHit = function (dy) {
    var b = this.ball;
    var quality = dy < PERFECT_Y ? 'perfect' : dy < GOOD_Y ? 'good' : 'ok';
    var base = quality === 'perfect' ? 100 : quality === 'good' ? 60 : 30;
    var bonus = b.glass ? 50 : 0;

    if (this.state === 'play') {
      this.streak++;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      this.returns++;
      if (b.glass) this.glassShots++;
      if (quality === 'perfect') this.perfects++;
      var pts = (base + bonus) * this.multiplier();
      this.score += pts;
      var label = quality === 'perfect' ? 'PERFECT' : quality === 'good' ? 'GOOD' : 'OK';
      this.floatText(b.x, b.y - b.z * 0.55 - 26, label + '  +' + pts, quality === 'perfect' ? this.c.accent : this.c.text);
      if (b.glass) this.floatText(b.x, b.y - b.z * 0.55 - 50, 'OFF THE GLASS!', this.c.ball);
      this.hud();
    }

    this.burst(b.x, b.y - b.z * 0.55, quality === 'perfect' ? 18 : 10);
    this.sound(quality === 'perfect' ? 'perfect' : 'hit');

    var tx = rand(COURT.l + 55, COURT.r - 55);
    var ty = rand(200, 300);
    this.makeShot(b.x, b.y, Math.max(b.z, 20), tx, ty, this.shotTime() * 0.95, 'toOpp');
  };

  P.miss = function (reason) {
    this.sound('miss');
    if (this.state === 'attract') {
      this.ball = null;
      this.serveTimer = 0.6;
      return;
    }
    this.lives--;
    this.streak = 0;
    this.floatText(W / 2, NET_Y + 120, reason, '#ff8a8a');
    this.state = 'point';
    this.pointTimer = 1.1;
    this.emit('event', { name: 'point_lost', reason: reason, lives: this.lives });
    this.hud();
  };

  P.gameOver = function () {
    this.state = 'over';
    this.ball = null;
    this.hud();
    this.emit('over', {
      score: this.score, returns: this.returns, bestStreak: this.bestStreak,
      glassShots: this.glassShots, perfects: this.perfects
    });
  };

  // ---- effects ---------------------------------------------------------

  P.floatText = function (x, y, text, color) {
    this.texts.push({ x: clamp(x, 90, W - 90), y: y, text: text, color: color, life: 1 });
  };

  P.burst = function (x, y, n) {
    for (var i = 0; i < n; i++) {
      var a = rand(0, Math.PI * 2), sp = rand(60, 220);
      this.particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.35, 0.7) });
    }
  };

  // ---- update ----------------------------------------------------------

  P.frame = function (t) {
    var dt = Math.min((t - this.last) / 1000, 1 / 30);
    this.last = t;
    this.time += dt;
    this.update(dt);
    this.draw();
  };

  P.update = function (dt) {
    var pl = this.player, op = this.opp, b = this.ball;
    var auto = this.autoplay || this.state === 'attract';

    pl.swing = Math.max(0, pl.swing - dt);
    pl.cooldown = Math.max(0, pl.cooldown - dt);
    op.swing = Math.max(0, op.swing - dt);

    if (this.state === 'serve' || this.state === 'attract') {
      if (!b) {
        this.serveTimer -= dt;
        if (this.serveTimer <= 0) {
          if (this.state === 'serve') this.state = 'play';
          this.opponentShot();
          this.hud();
        }
      }
    }

    if (this.state === 'point') {
      this.pointTimer -= dt;
      if (this.pointTimer <= 0) {
        this.ball = null;
        if (this.lives <= 0) { this.gameOver(); }
        else { this.state = 'serve'; this.serveTimer = 0.6; this.hud(); }
      }
    }

    b = this.ball;
    if (b && this.state !== 'over') {
      // move
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= G * dt;
      this.trail.push({ x: b.x, y: b.y - b.z * 0.55 });
      if (this.trail.length > 8) this.trail.shift();

      // floor bounce
      if (b.z <= 0 && b.vz < 0) {
        b.z = 0; b.bounces++;
        b.vz = -b.vz * REST; b.vx *= DAMP; b.vy *= DAMP;
        if (this.state !== 'point') this.sound('bounce');
      }
      // side walls
      if (b.x < COURT.l + 6 && b.vx < 0) { b.x = COURT.l + 6; b.vx = -b.vx * SIDE; this.sound('glass'); }
      if (b.x > COURT.r - 6 && b.vx > 0) { b.x = COURT.r - 6; b.vx = -b.vx * SIDE; this.sound('glass'); }
      // back glass, player side
      if (b.y > COURT.b - 6 && b.vy > 0) {
        b.y = COURT.b - 6; b.vy = -b.vy * GLASS;
        if (b.phase === 'toPlayer') b.glass = true;
        this.sound('glass');
      }
      // back glass, opponent side
      if (b.y < COURT.t + 6 && b.vy < 0) { b.y = COURT.t + 6; b.vy = -b.vy * GLASS; }

      if (this.state === 'play' || this.state === 'attract') {
        if (b.phase === 'toPlayer') {
          var dx = Math.abs(b.x - pl.x), dy = Math.abs(b.y - pl.y);
          var inReach = b.bounces >= 1 && dx < REACH_X && dy < REACH_Y && b.z < REACH_Z;
          if (auto && pl.swing <= 0 && b.bounces >= 1 && dy < 9 && dx < REACH_X) {
            pl.swing = SWING_TIME;
          }
          if (pl.swing > 0 && inReach) {
            this.playerHit(dy);
          } else if (b.bounces >= 2) {
            this.miss('DOUBLE BOUNCE');
          } else if (b.glass && b.vy < 0 && b.y < pl.y - REACH_Y - 6) {
            this.miss('MISSED');
          }
        } else if (b.phase === 'toOpp') {
          if (b.bounces >= 1 && (b.y <= OPP_Y + 30 || b.bounces >= 2)) {
            this.opponentShot();
          }
        }
      }
    }

    // movement: players drift to where the ball will cross their line
    b = this.ball;
    var targetX = W / 2, targetO = W / 2;
    if (b && b.phase === 'toPlayer' && this.state !== 'point') {
      targetX = b.vy > 0 ? b.x + b.vx * ((pl.y - b.y) / b.vy) : b.x;
    }
    if (b && b.phase === 'toOpp') {
      targetO = b.vy < 0 ? b.x + b.vx * ((op.y - b.y) / b.vy) : b.x;
    }
    pl.x += clamp(clamp(targetX, COURT.l + 30, COURT.r - 30) - pl.x, -430 * dt, 430 * dt);
    op.x += clamp(clamp(targetO, COURT.l + 30, COURT.r - 30) - op.x, -400 * dt, 400 * dt);

    // effects
    for (var i = this.particles.length - 1; i >= 0; i--) {
      var p = this.particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (var j = this.texts.length - 1; j >= 0; j--) {
      var tx = this.texts[j];
      tx.y -= 34 * dt; tx.life -= dt * 0.9;
      if (tx.life <= 0) this.texts.splice(j, 1);
    }
  };

  // ---- drawing ---------------------------------------------------------

  P.draw = function () {
    var ctx = this.ctx, c = this.c;
    ctx.fillStyle = c.page;
    ctx.fillRect(0, 0, W, H);
    this.drawCourt(ctx, c);
    this.drawTarget(ctx, c);
    this.drawPlayer(ctx, this.opp, c.opponent, true);
    this.drawBall(ctx, c);
    this.drawPlayer(ctx, this.player, c.player, false);
    this.drawEffects(ctx, c);
  };

  P.drawCourt = function (ctx, c) {
    var L = COURT.l, R = COURT.r, T = COURT.t, B = COURT.b, w = R - L;
    // surface with subtle bands
    var band = (B - T) / 8;
    for (var i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? c.courtAlt : c.court;
      ctx.fillRect(L, T + i * band, w, band + 1);
    }
    // faint brand name on each half
    ctx.save();
    ctx.globalAlpha = 0.09;
    ctx.fillStyle = c.lines;
    ctx.font = '900 34px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.brand.shortName, W / 2, (T + NET_Y) / 2 + 8);
    ctx.fillText(this.brand.shortName, W / 2, (NET_Y + B) / 2 - 8);
    ctx.restore();

    // lines
    var serviceOff = (NET_Y - T) * 0.695;
    ctx.strokeStyle = c.lines;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(L, T, w, B - T);
    ctx.beginPath();
    ctx.moveTo(L, NET_Y - serviceOff); ctx.lineTo(R, NET_Y - serviceOff);
    ctx.moveTo(L, NET_Y + serviceOff); ctx.lineTo(R, NET_Y + serviceOff);
    ctx.moveTo(W / 2, NET_Y - serviceOff); ctx.lineTo(W / 2, NET_Y + serviceOff);
    ctx.stroke();

    // side walls: glass near the back, mesh in the middle (like a real padel court)
    var glassLen = 118;
    this.wall(ctx, L - 14, T, 14, glassLen, c.glass, c.glassEdge);
    this.wall(ctx, R, T, 14, glassLen, c.glass, c.glassEdge);
    this.wall(ctx, L - 14, B - glassLen, 14, glassLen, c.glass, c.glassEdge);
    this.wall(ctx, R, B - glassLen, 14, glassLen, c.glass, c.glassEdge);
    this.mesh(ctx, L - 14, T + glassLen, 14, B - T - glassLen * 2, c.mesh);
    this.mesh(ctx, R, T + glassLen, 14, B - T - glassLen * 2, c.mesh);
    // back glass
    this.wall(ctx, L - 14, T - 22, w + 28, 22, c.glass, c.glassEdge);
    this.wall(ctx, L - 14, B, w + 28, 22, c.glass, c.glassEdge);
    ctx.fillStyle = c.glassEdge;
    ctx.font = '700 11px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = 0.85;
    ctx.fillText(this.brand.clubName.toUpperCase(), W / 2, B + 11);
    ctx.fillText(this.brand.clubName.toUpperCase(), W / 2, T - 11);
    ctx.globalAlpha = 1;

    // net with shadow and posts
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(L, NET_Y + 3, w, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(L, NET_Y - 5, w, 8);
    ctx.strokeStyle = c.lines;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(L - 6, NET_Y - 5); ctx.lineTo(R + 6, NET_Y - 5); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    for (var x = L; x < R; x += 8) {
      ctx.beginPath(); ctx.moveTo(x, NET_Y - 5); ctx.lineTo(x, NET_Y + 3); ctx.stroke();
    }
    ctx.fillStyle = c.lines;
    ctx.fillRect(L - 9, NET_Y - 9, 6, 14);
    ctx.fillRect(R + 3, NET_Y - 9, 6, 14);
  };

  P.wall = function (ctx, x, y, w, h, fill, edge) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.moveTo(x + 2, y + h * 0.15); ctx.lineTo(x + w * 0.4, y + 2);
    ctx.stroke();
    ctx.restore();
  };

  P.mesh = function (ctx, x, y, w, h, color) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    for (var i = -w; i < h + w; i += 7) {
      ctx.beginPath(); ctx.moveTo(x, y + i); ctx.lineTo(x + w, y + i + w); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + w, y + i); ctx.lineTo(x, y + i + w); ctx.stroke();
    }
    ctx.restore();
  };

  P.drawTarget = function (ctx, c) {
    var b = this.ball;
    if (!b || b.phase !== 'toPlayer' || b.bounces > 0 || this.state === 'point') return;
    var pulse = 0.5 + 0.5 * Math.sin(this.time * 10);
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.25 * pulse;
    ctx.strokeStyle = c.ball;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(b.target.x, b.target.y, 13 + pulse * 3, 8 + pulse * 2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  P.drawBall = function (ctx, c) {
    var b = this.ball;
    if (!b) return;
    var fade = this.state === 'point' ? Math.max(0, this.pointTimer / 1.1) : 1;
    ctx.save();
    ctx.globalAlpha = fade;
    // shadow on the floor
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, 6 + b.z * 0.02, 3.5 + b.z * 0.01, 0, 0, Math.PI * 2);
    ctx.fill();
    // trail
    for (var i = 0; i < this.trail.length; i++) {
      var p = this.trail[i];
      ctx.globalAlpha = fade * (i / this.trail.length) * 0.35;
      ctx.fillStyle = c.ball;
      ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = fade;
    var r = 6.5 + Math.min(b.z, 160) * 0.018;
    var by = b.y - b.z * 0.55;
    ctx.fillStyle = c.ball;
    ctx.beginPath(); ctx.arc(b.x, by, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(b.x - r * 0.9, by, r * 0.9, -0.9, 0.9); ctx.stroke();
    ctx.restore();
  };

  P.drawPlayer = function (ctx, p, color, isOpp) {
    var dir = isOpp ? 1 : -1;            // which way the player faces (up for us)
    var swingK = p.swing > 0 ? 1 - p.swing / (isOpp ? 0.2 : SWING_TIME) : 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(3, 6, 19, 11, 0, 0, Math.PI * 2); ctx.fill();
    // racket arm swings through an arc in front of the body
    var ang = (isOpp ? Math.PI / 2 : -Math.PI / 2) + (-0.9 + swingK * 1.8) * (isOpp ? -1 : 1);
    var rx = Math.cos(ang) * 22, ry = Math.sin(ang) * 22;
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(8 + rx * 0.6, ry * 0.6); ctx.stroke();
    ctx.save();
    ctx.translate(8 + rx, ry);
    ctx.rotate(ang);
    ctx.fillStyle = isOpp ? 'rgba(255,255,255,0.55)' : this.c.accent;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, 0, 11, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
    // body and head
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(0, 0, 15, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.arc(0, dir * 1, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, dir * 1 - 1, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  P.drawEffects = function (ctx, c) {
    ctx.save();
    for (var i = 0; i < this.particles.length; i++) {
      var p = this.particles[i];
      ctx.globalAlpha = Math.max(0, p.life * 1.4);
      ctx.fillStyle = c.ball;
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 18px system-ui, -apple-system, Segoe UI, sans-serif';
    for (var j = 0; j < this.texts.length; j++) {
      var t = this.texts[j];
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life * 1.5));
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  };

  RallyGame.SIZE = { W: W, H: H };
  window.RallyGame = RallyGame;
})();
