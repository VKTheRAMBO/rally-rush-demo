/*
 * Storage for scores, leads and play stats.
 *
 * This demo keeps everything in the browser (localStorage), so the admin page
 * only shows plays made in the same browser. For a client, swap this object for
 * one that calls their backend (Supabase, Firebase or their own API) with the
 * same method names. The game and admin page only use these methods.
 */
(function () {
  'use strict';

  function read(k, fallback) {
    try {
      var v = localStorage.getItem(k);
      return v ? JSON.parse(v) : fallback;
    } catch (e) { return fallback; }
  }
  function write(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ }
  }

  // Monday 00:00 local time of the week containing `ts`
  function weekStart(ts) {
    var d = new Date(ts);
    var day = (d.getDay() + 6) % 7;
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - day);
    return d.getTime();
  }

  function LocalStore(brandId) {
    this.prefix = 'rr_' + brandId + '_';
  }

  LocalStore.prototype.k = function (name) { return this.prefix + name; };

  LocalStore.prototype.saveScore = function (entry) {
    var scores = read(this.k('scores'), []);
    var row = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: String(entry.name || '').slice(0, 16),
      score: Math.max(0, Math.floor(entry.score || 0)),
      returns: entry.returns || 0,
      ts: Date.now()
    };
    scores.push(row);
    if (scores.length > 1000) scores = scores.slice(-1000);
    write(this.k('scores'), scores);
    return row;
  };

  LocalStore.prototype.allScores = function () { return read(this.k('scores'), []); };

  LocalStore.prototype.leaderboard = function (limit) {
    var start = weekStart(Date.now());
    return this.allScores()
      .filter(function (s) { return s.ts >= start; })
      .sort(function (a, b) { return b.score - a.score || a.ts - b.ts; })
      .slice(0, limit || 10);
  };

  LocalStore.prototype.weekRank = function (score) {
    var start = weekStart(Date.now());
    var better = this.allScores().filter(function (s) { return s.ts >= start && s.score > score; });
    return better.length + 1;
  };

  LocalStore.prototype.saveLead = function (lead) {
    var leads = read(this.k('leads'), []);
    leads.push({
      name: String(lead.name || '').slice(0, 16),
      email: String(lead.email || '').slice(0, 120),
      marketing: !!lead.marketing,
      score: lead.score || 0,
      ts: Date.now()
    });
    write(this.k('leads'), leads);
  };

  LocalStore.prototype.leads = function () { return read(this.k('leads'), []); };

  // Counts for the admin page, plus a short event log.
  LocalStore.prototype.track = function (name, data) {
    var stats = read(this.k('stats'), {});
    stats[name] = (stats[name] || 0) + 1;
    write(this.k('stats'), stats);

    var log = read(this.k('events'), []);
    log.push({ name: name, data: data || null, ts: Date.now() });
    if (log.length > 500) log = log.slice(-500);
    write(this.k('events'), log);
  };

  LocalStore.prototype.stats = function () { return read(this.k('stats'), {}); };
  LocalStore.prototype.events = function () { return read(this.k('events'), []); };

  LocalStore.prototype.clear = function () {
    ['scores', 'leads', 'stats', 'events'].forEach(function (n) {
      try { localStorage.removeItem(this.k(n)); } catch (e) { /* ignore */ }
    }, this);
  };

  window.RRStore = LocalStore;
  window.RRWeekStart = weekStart;
})();
