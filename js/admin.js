/* Admin dashboard for the demo: reads the same storage the game writes. */
(function () {
  'use strict';

  var brand = window.rrGetBrand();
  var store = new window.RRStore(brand.id);
  function $(id) { return document.getElementById(id); }

  // brand picker
  var sel = $('brandSel');
  Object.keys(window.RR_BRANDS).forEach(function (id) {
    var o = document.createElement('option');
    o.value = id;
    o.textContent = window.RR_BRANDS[id].clubName;
    if (id === brand.id) o.selected = true;
    sel.appendChild(o);
  });
  sel.addEventListener('change', function () { location.search = '?brand=' + encodeURIComponent(sel.value); });

  $('sub').textContent = brand.clubName + ' · ' + brand.gameTitle;
  $('gameLink').href = 'index.html?brand=' + encodeURIComponent(brand.id);
  document.title = brand.gameTitle + ' · Admin';

  function fmtDate(ts) {
    var d = new Date(ts);
    return d.toLocaleDateString(undefined, { day: '2-digit', month: 'short' }) + ' ' +
      d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  }

  function cell(tr, text, cls) {
    var td = document.createElement('td');
    td.textContent = text;           // textContent keeps player input from becoming HTML
    if (cls) td.className = cls;
    tr.appendChild(td);
  }

  function render() {
    var stats = store.stats();
    var overs = store.events().filter(function (e) { return e.name === 'game_over' && e.data; });
    var leads = store.leads();
    var optins = leads.filter(function (l) { return l.marketing; }).length;
    var avg = overs.length
      ? Math.round(overs.reduce(function (s, e) { return s + (e.data.score || 0); }, 0) / overs.length)
      : 0;

    $('kViews').textContent = (stats.view || 0).toLocaleString();
    $('kPlays').textContent = (stats.play_start || 0).toLocaleString();
    $('kAvg').textContent = avg.toLocaleString();
    $('kLeads').textContent = leads.length.toLocaleString();
    $('kOptin').textContent = leads.length ? Math.round(optins / leads.length * 100) + '%' : '0%';
    $('kCta').textContent = (stats.cta_click || 0).toLocaleString();

    var board = store.leaderboard(10), bb = $('boardBody');
    bb.textContent = '';
    board.forEach(function (r, i) {
      var tr = document.createElement('tr');
      cell(tr, String(i + 1));
      cell(tr, r.name);
      cell(tr, r.score.toLocaleString(), 'num');
      bb.appendChild(tr);
    });
    $('boardEmpty').hidden = board.length > 0;

    var lb = $('leadsBody');
    lb.textContent = '';
    leads.slice().reverse().forEach(function (l) {
      var tr = document.createElement('tr');
      cell(tr, fmtDate(l.ts));
      cell(tr, l.name);
      cell(tr, l.email);
      cell(tr, (l.score || 0).toLocaleString(), 'num');
      cell(tr, l.marketing ? 'Yes' : 'No', l.marketing ? 'yes' : 'no');
      lb.appendChild(tr);
    });
    $('leadsEmpty').hidden = leads.length > 0;
    $('csvBtn').disabled = leads.length === 0;
  }

  // CSV: quote every field, and stop spreadsheet formula injection (=, +, -, @)
  function csvField(v) {
    var s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  $('csvBtn').addEventListener('click', function () {
    var rows = [['date', 'name', 'email', 'score', 'marketing_opt_in']];
    store.leads().forEach(function (l) {
      rows.push([new Date(l.ts).toISOString(), l.name, l.email, l.score, l.marketing ? 'yes' : 'no']);
    });
    var csv = rows.map(function (r) { return r.map(csvField).join(','); }).join('\r\n');
    var blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = brand.id + '-leads-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0);
  });

  $('resetBtn').addEventListener('click', function () {
    if (confirm('Clear all demo scores, leads and stats for ' + brand.clubName + ' in this browser?')) {
      store.clear();
      render();
    }
  });

  // refresh if the game is open in another tab
  window.addEventListener('storage', render);
  render();
})();
