// Token Radar dashboard (model comps-1). Reads window.RADAR, written beside dashboard/ by
// main.ts, and renders: the ranked board with search and filters, a detail view for every
// protocol (its evidence, its value range and its farm plan, the same steps board.json
// carries), the model's workings, and the live-token set. No network: every byte is data.js.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', chain: 'all', watchlistOnly: false, sort: 'implied' };

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + Math.round(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function fmtMult(n) { return 'x' + Number(n).toFixed(3); }

  var bySlug = {};
  DATA.rows.forEach(function (r) { bySlug[r.slug] = r; });

  function categories() {
    var seen = {};
    DATA.rows.forEach(function (r) { if (r.category) seen[r.category] = true; });
    return Object.keys(seen).sort();
  }
  function chains() {
    var seen = {};
    DATA.rows.forEach(function (r) { r.chains.forEach(function (c) { seen[c] = true; }); });
    return Object.keys(seen).sort();
  }

  function filtered() {
    var q = state.q.trim().toLowerCase();
    var rows = DATA.rows.filter(function (r) {
      if (state.watchlistOnly && !r.watchlist) return false;
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.chain !== 'all' && r.chains.indexOf(state.chain) === -1) return false;
      if (q && r.name.toLowerCase().indexOf(q) === -1 && r.slug.indexOf(q) === -1) return false;
      return true;
    });
    if (state.sort === 'tvl') rows.sort(function (a, b) { return b.tvl_usd - a.tvl_usd; });
    else if (state.sort === 'change') rows.sort(function (a, b) { return (b.change_7d || -1e9) - (a.change_7d || -1e9); });
    else if (state.sort === 'age') rows.sort(function (a, b) { return (b.age_days || -1) - (a.age_days || -1); });
    else rows.sort(function (a, b) { return a.rank - b.rank; });
    return rows;
  }

  function boardHtml() {
    var cats = categories().map(function (c) {
      return '<option value="' + esc(c) + '"' + (state.category === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
    var chs = chains().map(function (c) {
      return '<option value="' + esc(c) + '"' + (state.chain === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
    var rows = filtered().map(function (r) {
      var chg = r.change_7d === null ? '<span>n/a</span>'
        : '<span class="' + (r.change_7d >= 0 ? 'up' : 'down') + '">' + fmtPct(r.change_7d) + '</span>';
      return '<tr data-slug="' + esc(r.slug) + '">' +
        '<td class="rank">' + r.rank + '</td>' +
        '<td class="name"><a href="#/p/' + esc(r.slug) + '">' + esc(r.name) + '</a>' +
        (r.watchlist ? ' <span class="star" title="On the brief\'s watchlist">&#9733;</span>' : '') + '</td>' +
        '<td class="cat">' + esc(r.category || 'n/a') + '</td>' +
        '<td class="chains">' + esc(r.chains.slice(0, 3).join(', ')) + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '') + '</td>' +
        '<td class="num">' + fmtUsd(r.tvl_usd) + '</td>' +
        '<td class="num">' + chg + '</td>' +
        '<td class="num"><b>' + fmtUsd(r.implied_value_usd) + '</b>' +
        '<span class="range">' + fmtUsd(r.implied_low_usd) + ' - ' + fmtUsd(r.implied_high_usd) + '</span></td></tr>';
    }).join('');
    return '' +
    '<h1>Token <span class="radar">Radar</span></h1>' +
    '<p class="sub">Every protocol in the DefiLlama snapshot of ' + esc(DATA.as_of) + ' that still records no token, ' +
    'ranked by what its launch would be worth. The value is a range read off the market\'s own evidence: ' +
    'what already-trading protocols in the same category are worth per dollar of TVL. Click any row for its evidence and its farm plan.</p>' +
    '<div class="stats">' +
      '<div class="stat"><b>' + DATA.board_size + '</b><span>protocols ranked</span></div>' +
      '<div class="stat"><b>' + DATA.watchlist_size + '</b><span>on the watchlist &#9733;</span></div>' +
      '<div class="stat"><b>' + DATA.protocol_total + '</b><span>protocols in the snapshot</span></div>' +
      '<div class="stat"><b>' + DATA.global_peers + '</b><span>trading comps behind the model</span></div>' +
      '<div class="stat"><b>' + fmtMult(DATA.global_median) + '</b><span>global median value / TVL</span></div>' +
    '</div>' +
    '<div class="controls">' +
      '<input type="search" id="q" placeholder="Search a protocol..." value="' + esc(state.q) + '">' +
      '<select id="category"><option value="all">All categories</option>' + cats + '</select>' +
      '<select id="chain"><option value="all">All chains</option>' + chs + '</select>' +
      '<select id="sort">' +
        '<option value="implied"' + (state.sort === 'implied' ? ' selected' : '') + '>Sort: implied value</option>' +
        '<option value="tvl"' + (state.sort === 'tvl' ? ' selected' : '') + '>Sort: TVL</option>' +
        '<option value="change"' + (state.sort === 'change' ? ' selected' : '') + '>Sort: 7d change</option>' +
        '<option value="age"' + (state.sort === 'age' ? ' selected' : '') + '>Sort: age</option>' +
      '</select>' +
      '<label><input type="checkbox" id="watchlistOnly"' + (state.watchlistOnly ? ' checked' : '') + '> Watchlist only</label>' +
    '</div>' +
    '<p class="count">Showing ' + filtered().length + ' of ' + DATA.board_size + ' ranked protocols.</p>' +
    '<table><thead><tr><th>#</th><th>Protocol</th><th>Category</th><th>Chains</th>' +
    '<th class="num">TVL</th><th class="num">7d</th><th class="num">Implied value (range)</th></tr></thead>' +
    '<tbody>' + rows + '</tbody></table>' +
    modelHtml() + liveHtml() +
    '<footer>Source: ' + esc(DATA.source) + '. Snapshot frozen at ' + esc(DATA.as_of) + '; this page is static and ' +
    'makes no network calls. Implied values are a model\'s reading of the snapshot, not a price prediction.</footer>';
  }

  function modelHtml() {
    var m = DATA.model;
    var topCats = DATA.categories.slice(0, 14).map(function (c) {
      return '<tr><td>' + esc(c.category) + '</td><td class="num">' + c.peers + '</td>' +
        '<td class="num">' + (c.raw_median === null ? 'n/a' : fmtMult(c.raw_median)) + '</td>' +
        '<td class="num">' + fmtMult(c.multiple) + '</td>' +
        '<td class="num">' + fmtMult(c.multiple_low) + ' - ' + fmtMult(c.multiple_high) + '</td></tr>';
    }).join('');
    return '<section class="card"><h2>How the model works (comps-1)</h2>' +
    '<p><b>Comps, not guesses.</b> The ' + DATA.global_peers + ' protocols in the snapshot that already trade a token are the ' +
    'comparables. Each gives a ratio of market value to TVL. Per category the model takes the median ratio and the ' +
    'interquartile range; the global median is ' + fmtMult(DATA.global_median) + '.</p>' +
    '<p><b>Shrinkage.</b> A category with few comps is weak evidence, so its median is pulled toward the global median in ' +
    'log space with weight n/(n+' + m.shrink_k + '). Every multiple is clamped to [' + m.multiple_min + ', ' + m.multiple_max + '] so one ' +
    'tiny-TVL outlier cannot poison a category.</p>' +
    '<p><b>Value.</b> implied = TVL x category multiple x growth x maturity, where growth = 1 + clamp(7d change, ' +
    m.growth_floor + ', ' + m.growth_cap + ')% x ' + m.growth_weight + ' and maturity runs ' + m.maturity_floor + ' to ' +
    (m.maturity_floor + m.maturity_range) + ' over ' + m.maturity_days + ' days of age. The range beside each value is the same ' +
    'arithmetic through the category\'s quartiles: a range, not a false point.</p>' +
    '<p><b>Coverage.</b> Of ' + DATA.protocol_total + ' protocols, ' + DATA.pretoken_total + ' record no token. The board ranks ' +
    DATA.board_size + ': every one that is a launch candidate under the brief\'s own definition. Set aside, and named here so ' +
    'nothing is silently dropped: protocols that already trade, versioned pools (a name ending in V2, 2.0 and the like), ' +
    'exchanges, and wrapped, staked or bridged products of a token that already trades (WBTC is Bitcoin on Ethereum, ' +
    'wherever it sits).</p>' +
    '<h3>The evidence, by category</h3>' +
    '<table class="mini"><thead><tr><th>Category</th><th class="num">Comps</th><th class="num">Raw median</th>' +
    '<th class="num">Multiple used</th><th class="num">Range used</th></tr></thead><tbody>' + topCats + '</tbody></table>' +
    '<p class="count">Categories with the most trading comps, of ' + DATA.categories.length + ' in the model.</p></section>';
  }

  function liveHtml() {
    var rows = DATA.live.map(function (r) {
      return '<tr><td class="name">' + esc(r.name) + '</td><td class="cat">' + esc(r.category || 'n/a') + '</td>' +
        '<td class="num">' + fmtUsd(r.tvl_usd) + '</td><td class="num">' + fmtUsd(r.mcap_usd) + '</td></tr>';
    }).join('');
    return '<section class="card"><h2>Already trading</h2>' +
    '<p>The largest token-bearing protocols in the same snapshot, at the market\'s own values. They are the ' +
    'comparables the model reads; they are never ranked as launch candidates.</p>' +
    '<table class="mini"><thead><tr><th>Protocol</th><th>Category</th><th class="num">TVL</th>' +
    '<th class="num">Market value</th></tr></thead><tbody>' + rows + '</tbody></table></section>';
  }

  function detailHtml(r) {
    var stats = DATA.categories.filter(function (c) { return c.category === (r.category || '(none)'); })[0];
    var steps = r.farm_steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    return '<a class="back" href="#/">&larr; Back to the board</a>' +
    '<div class="detail-head"><h1>' + esc(r.name) + '</h1>' +
    (r.watchlist ? '<span class="badge gold">&#9733; Watchlist</span>' : '') +
    '<span class="badge">Rank #' + r.rank + ' of ' + DATA.board_size + '</span>' +
    '<span class="badge">' + esc(r.category || 'No category') + '</span></div>' +
    '<p class="sub">' + esc(r.chains.join(', ') || 'No chains recorded') + ' &middot; tracked since ' +
    esc(r.listed_at || 'unknown') + ' &middot; age ' + fmtAge(r.age_days) + '</p>' +
    '<div class="grid">' +
      '<div class="stat"><b>' + fmtUsd(r.tvl_usd) + '</b><span>TVL</span></div>' +
      '<div class="stat"><b>' + fmtUsd(r.implied_value_usd) + '</b><span>Implied launch value</span></div>' +
      '<div class="stat"><b>' + fmtUsd(r.implied_low_usd) + ' - ' + fmtUsd(r.implied_high_usd) + '</b><span>Value range</span></div>' +
      '<div class="stat"><b>' + fmtPct(r.change_7d) + '</b><span>TVL change, 7d</span></div>' +
    '</div>' +
    '<section class="card"><h2>Why this value</h2>' +
    '<p>' + esc(r.name) + ' is valued from its own category\'s evidence. ' +
    (stats && stats.peers > 0
      ? 'The category <b>' + esc(r.category || '') + '</b> has ' + stats.peers + ' trading comparable' + (stats.peers === 1 ? '' : 's') +
        ' in the snapshot; after shrinkage toward the global median the model uses ' + fmtMult(r.multiple) +
        ' of value per TVL dollar, with a range of ' + fmtMult(stats.multiple_low) + ' - ' + fmtMult(stats.multiple_high) + '.'
      : 'The category has no trading comparable in the snapshot, so the model uses the global median, ' + fmtMult(r.multiple) + ' per TVL dollar.') +
    '</p><p>TVL ' + fmtUsd(r.tvl_usd) + ' x ' + fmtMult(r.multiple) + ' x growth ' + Number(r.growth_multiplier).toFixed(2) +
    ' x maturity ' + Number(r.maturity_multiplier).toFixed(2) + ' = <b>' + fmtUsd(r.implied_value_usd) + '</b>. ' +
    'The range runs the same arithmetic through the category\'s quartiles.</p></section>' +
    '<section class="card"><h2>Farm plan</h2>' +
    '<p class="verdict">' + esc(r.farm_verdict) + '</p>' +
    '<ol class="farm">' + steps + '</ol>' +
    '<p class="count">The same steps this entry hands in with board.json, derived from the protocol\'s own record: ' +
    'its category, its chains, its TVL and its age. Nothing here is financial advice; a farm is a cost against a launch that may never come.</p></section>' +
    '<footer>Source: ' + esc(DATA.source) + ' &middot; snapshot ' + esc(DATA.as_of) + ' &middot; model comps-1.</footer>';
  }

  // A filtered board is a shareable link: #/?category=Lending&chain=Solana&watchlist=1&q=poly
  // seeds the controls before the board renders (and is how this page's own filtered
  // screenshot was taken — the view is the URL's, not a state only a click can reach).
  function seedFromUrl(hash) {
    var at = hash.indexOf('?');
    if (at === -1) return;
    var params = new URLSearchParams(hash.slice(at + 1));
    if (params.get('q')) state.q = params.get('q');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('chain')) state.chain = params.get('chain');
    if (params.get('sort')) state.sort = params.get('sort');
    if (params.get('watchlist') === '1') state.watchlistOnly = true;
  }

  function render() {
    var hash = window.location.hash || '#/';
    seedFromUrl(hash);
    var match = hash.match(/^#\/p\/(.+)$/);
    if (match && bySlug[decodeURIComponent(match[1])]) {
      app.innerHTML = detailHtml(bySlug[decodeURIComponent(match[1])]);
    } else {
      app.innerHTML = boardHtml();
      bindControls();
    }
    app.setAttribute('aria-busy', 'false');
    window.scrollTo(0, 0);
  }

  function bindControls() {
    var q = document.getElementById('q');
    var category = document.getElementById('category');
    var chain = document.getElementById('chain');
    var sort = document.getElementById('sort');
    var watchlistOnly = document.getElementById('watchlistOnly');
    if (q) q.addEventListener('input', function () { state.q = q.value; rerenderTable(); });
    if (category) category.addEventListener('change', function () { state.category = category.value; rerenderTable(); });
    if (chain) chain.addEventListener('change', function () { state.chain = chain.value; rerenderTable(); });
    if (sort) sort.addEventListener('change', function () { state.sort = sort.value; rerenderTable(); });
    if (watchlistOnly) watchlistOnly.addEventListener('change', function () { state.watchlistOnly = watchlistOnly.checked; rerenderTable(); });
    bindRows();
  }
  function bindRows() {
    var trs = app.querySelectorAll('tbody tr[data-slug]');
    Array.prototype.forEach.call(trs, function (tr) {
      tr.addEventListener('click', function () { window.location.hash = '#/p/' + tr.getAttribute('data-slug'); });
    });
  }
  // Re-render only the table body and the count, so typing in the search box keeps its focus.
  function rerenderTable() {
    var fresh = document.createElement('div');
    fresh.innerHTML = boardHtml();
    var newBody = fresh.querySelector('tbody');
    var oldBody = app.querySelector('tbody');
    if (newBody && oldBody) oldBody.innerHTML = newBody.innerHTML;
    var newCount = fresh.querySelector('.count');
    var oldCount = app.querySelector('.count');
    if (newCount && oldCount) oldCount.textContent = newCount.textContent;
    bindRows();
  }

  window.addEventListener('hashchange', render);
  render();
})();
