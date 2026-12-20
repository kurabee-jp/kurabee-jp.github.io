'use strict';

// 商品詳細、カテゴリごとの確認事項、期間別の価格推移グラフ
// 商品ページの構成を変更する場合はここを編集します。

// 出典URL: http(s) と、同一サイト内の相対パス（muse-info.html 等）はリンクにする。
// スキーム付きの想定外URL（javascript: 等）はリンクにしない。
const linkableUrl = u => /^https?:\/\//i.test(u) || (!/:/.test(u) && !u.startsWith('//'));

// 詳細の価格サマリー。総額が未確定のものを確定したように見せない。
function summaryHTML(p) {
  let head, main, sub;
  if (p.subscription) {
    head = p.billing + '料金';
    main = p.priceKnown ? money(p.base) : '<span class="tiny">価格は出典で確認</span>';
    sub = p.billing + 'プランです。税や条件は出典で確認してください。';
  } else if (p.totalKnown) {
    head = '送料込みの総額';
    main = money(p.totalVal);
    sub = p.ship != null ? '本体 ' + yen(p.base) + ' ＋ 送料 ' + yen(p.ship) : '内訳は出典で確認してください。';
  } else if (p.priceKnown) {
    head = '本体価格（送料別）';
    main = money(p.base);
    sub = '送料は未確定です。総額は出典で確認してください。';
  } else {
    head = '価格';
    main = '<span class="tiny">価格は出典で確認</span>';
    sub = '円価格が確認できていないため、このページでは数字を表示しません。';
  }
  return '<div class="summary"><b class="secondary">' + head + '</b>' + main + '<p class="secondary">' + sub +
    '</p><div class="flex"><button id="compareOne" class="btn primary" data-act="toggle" data-id="' + p.id + '"></button></div></div>';
}

function renderProduct() {
  const p = active;
  document.title = p.name + '｜KuraBee 試験版';
  const alternatives = products.filter(x => x.cat === p.cat && x !== p);
  if (order === 'asc' || order === 'desc') alternatives.sort((a, b) => (order === 'asc' ? 1 : -1) * (sortPrice(a) - sortPrice(b)));
  // image（公式の商品画像URL）がある商品だけ、詳細ではカテゴリ絵の代わりに実物の画像を出す。
  // 出典は下の「販売条件と出典」欄に併記される。読み込みに失敗したらカテゴリ絵に倒す。
  const hero = p.image
    ? '<img class="art photo" src="' + esc(p.image) + '" alt="' + esc(p.name) +
      '"><span class="photocredit">商品画像は出典ページの公式画像です</span>'
    : art(p);
  $('detail').innerHTML = '<div class="crumb"><button data-act="back">価格リスト</button>' +
    icon('next') + '<button data-act="group" data-id="' + p.cat + '">' + cats[p.cat] +
    '</button>' + icon('next') + '<span>' + esc(p.name) + '</span></div>' + '<section class="overview"><div class="bigimage' +
    (p.image ? ' hasphoto' : '') + '">' + hero + '</div><div class="desc"><div class="flex"><span class="chip">' + cats[p.cat] +
    '</span><span class="chip">' + esc(p.kind) + '</span></div><h1>' +
    esc(p.name) + '</h1><p class="secondary">' + esc(p.feature) + '</p></div>' + summaryHTML(p) + '</section>' + '<div class="layout"><section class="panel"><div class="flex chartTitle"><h2>価格推移</h2><div class="period" id="periods" ' +
    (p.records.length > 1 ? '' : 'hidden') + '></div></div><div class="legend secondary">' + (p.subscription ? p.billing + '料金' : '小売価格・送料込み') +
    '（円）</div><div id="graph"></div></section>' + '<aside class="panel"><h2>購入前のチェック</h2><ul class="checklist">' +
    catalogById[p.cat].checks.concat(p.name.includes('整備済') ? '整備内容と保証期間を確認したか' : p.cat === 'ai' ? '税込の請求額と利用上限を確認したか' : '送料・在庫・保証条件を確認したか').map(s => '<li>' +
    icon('ok') + s + '</li>').join('') + '</ul><h2>販売条件と出典</h2><dl class="facts"><div><dt>価格の区分</dt><dd>' +
    esc(p.kind) + '</dd></div><div><dt>出典</dt><dd>' + esc(p.store) + (p.url ? (linkableUrl(p.url) ?
    '<a class="urlline" href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer">' + esc(p.url) + '</a>' :
    '<span class="urlline">' + esc(p.url) + '</span>') : '') + '</dd></div><div><dt>確認日</dt><dd>' + age(p) + '</dd></div></dl>' +
    (p.note ? '<h2>編集部メモ</h2><p class="secondary">' + esc(p.note) + '</p>' : '') +
    '<p class="tiny">出典のリンクは新しいタブで開きます。価格と在庫は開いた先で再確認してください。</p></aside></div>' +
    (alternatives.length ? '<section class="related"><h2>同じカテゴリの商品</h2>' + rowsHTML(alternatives) +
    '</section>' : '');
  // 公式画像の読み込みに失敗したら、壊れた画像を残さずカテゴリ絵に差し替える。
  const heroImg = $('detail').querySelector('.bigimage img.photo');
  if (heroImg) {
    const toArt = () => {
      const box = heroImg.closest('.bigimage');
      if (box) {
        box.classList.remove('hasphoto');
        box.innerHTML = art(p);
      }
    };
    heroImg.addEventListener('error', toArt, { once: true });
    if (heroImg.complete && heroImg.naturalWidth === 0) toArt();
  }
  sync();
  drawChart();
}
let resizeFrame = 0;
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => {
    if (active) drawChart();
  });
});

// 履歴（records）は確認した総額の実測だけ。無ければ「履歴なし」を明示する。
function drawChart() {
  const p = active,
    a = p.records.slice(-28),
    last = a.length - 1;
  $('periods').innerHTML = [7, 30, 90].map(n => '<button data-act="period" aria-pressed="' +
    (period === n) + '" data-id="' + n + '">' + n + '日</button>').join('');
  if (!a.length) {
    $('graph').innerHTML = '<div class="emptychart"><p>価格の履歴はまだありません。確認した総額の記録が貯まると、ここに推移が表示されます。</p></div>';
    return;
  }
  const lo = Math.min(...a),
    hi = Math.max(...a),
    now = a[last],
    mid = Math.round(a.reduce((x, y) => x + y, 0) / a.length);
  if (last === 0) {
    $('graph').innerHTML = '<div class="emptychart">' + money(now) + '<p>初回の記録です。記録が増えると、ここに推移が表示されます。</p></div>';
    return;
  }
  const note = lo === hi ? '記録した価格は変わっていません。' : now === lo ? '現在の総額は、この期間の最安値です。' : '現在の総額は、この期間の最安値より ' +
    yen(now - lo) + ' 高くなっています。';
  $('graph').innerHTML = '<div class="plot" id="plot" role="slider" aria-label="価格推移の記録を調べる" aria-valuemin="1" aria-valuemax="' +
    a.length + '" tabindex="0"></div>' + '<dl class="stats">' + [['最安値', lo], ['平均値', mid], ['最高値', hi]].map(([k, n]) => '<div><dt class="secondary">' +
    k + '</dt><dd>' + money(n) + '</dd></div>').join('') + '</dl><p class="note">' +
    note + '</p><p class="tiny">確認した総額を直近28回まで記録順に表示しています。ヤフオクの成約価格は含みません。平均値は整数に丸めています。</p>';
  const plot = $('plot'),
    w = plot.clientWidth || 580,
    h = plot.clientHeight || 220,
    x0 = 43,
    x1 = w - 21,
    top = 20,
    bottom = h - 35,
    range = x1 - x0;
  const step = Math.max(1, Math.ceil((hi - lo + 2) / 4)),
    minY = Math.max(0, Math.floor((hi + lo) / 2) - step * 2),
    maxY = minY + 4 * step;
  const times = a.map((_, i) => last - i);
  const coords = a.map((v, i) => [x1 - range * times[i] / times[0], top + (maxY - v) * (bottom - top) / (4 * step)]);
  const label = i => i + 1 + p.records.length - a.length + '回目';
  let svg = '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' +
    h + '" aria-hidden="true"><defs><linearGradient id="shade" x2="0" y2="1"><stop stop-color="#2286ff" stop-opacity=".22"/><stop offset="1" stop-color="#358dff" stop-opacity=".025"/></linearGradient></defs>';
  for (let j = 0; j <= 4; j++) {
    const y = top + (bottom - top) * j / 4;
    svg += '<path d="M' + x0 + ' ' + y + 'H' + x1 + '" stroke="#d6e2f0" stroke-dasharray="4 4"/><text x="' +
      (x0 - 9) + '" y="' + (y + 4) + '" text-anchor="end">' + (maxY - step * j) + '</text>';
  }
  const path = 'M' + coords.map(pt => pt.join(',')).join('L');
  svg += '<path d="' + path + ' V' + bottom + ' H' + x0 + 'Z" fill="url(#shade)"/><path d="' +
    path + '" stroke="#1062e6" stroke-width="3" fill="none" stroke-linejoin="round"/>';
  const labelN = Math.min(last, w < 276 ? 2 : w < 425 ? 3 : w < 535 ? 4 : 5);
  const labelIndices = Array.from({
    length: labelN + 1
  }, (_, i) => {
    const t = x0 + i * range / labelN;
    return coords.reduce((b, v, j) => Math.abs(v[0] - t) < Math.abs(coords[b][0] - t) ? j : b, 0);
  });
  coords.forEach(([x, y], i) => {
    if (labelIndices.includes(i)) svg += '<text x="' + (i === last ? w - 1 : x) +
      '" y="' + (h - 8) + '" text-anchor="' + (i === last ? 'end' : 'middle') + '">' +
      label(i) + '</text>';
    svg += '<circle cx="' + x + '" cy="' + y + '" r="' + (i === last ? 5.4 : a.length > 14 ? 2.5 : 3.7) +
      '" fill="#1164ec" stroke="white" stroke-width="1.6"/>';
  });
  plot.innerHTML = svg + '<g id="marker" visibility="hidden"><path id="guide" stroke="#0d58cc" stroke-dasharray="4 4"/><circle id="dot" r="5" fill="#fff" stroke="#1062e6" stroke-width="3"/></g></svg><div class="tip" id="tip" hidden></div>';
  let idx = last;
  function cursor(i, on = true) {
    idx = i;
    const [x, y] = coords[i],
      tip = $('tip'),
      text = label(i) + '　' + yen(a[i]);
    plot.setAttribute('aria-valuenow', i + 1);
    plot.setAttribute('aria-valuetext', text);
    tip.hidden = !on;
    $('marker').setAttribute('visibility', on ? 'visible' : 'hidden');
    if (!on) return;
    $('guide').setAttribute('d', 'M' + x + ' ' + top + 'V' + bottom);
    $('dot').setAttribute('cx', x);
    $('dot').setAttribute('cy', y);
    tip.textContent = text;
    tip.style.left = Math.min(w - tip.clientWidth, Math.max(0, x - tip.clientWidth / 2)) + 'px';
    tip.style.top = Math.max(-8, y - 46) + 'px';
  }
  function hover(e) {
    const x = e.clientX - plot.getBoundingClientRect().left;
    cursor(coords.reduce((b, c, i) => Math.abs(x - c[0]) < Math.abs(x - coords[b][0]) ? i : b, 0));
  }
  cursor(idx, false);
  plot.onpointermove = plot.onpointerdown = hover;
  plot.onpointerleave = e => {
    if (e.pointerType === 'mouse') cursor(idx, false);
  };
  plot.onblur = () => cursor(idx, false);
  plot.onfocus = () => cursor(idx);
  plot.onkeydown = e => {
    const next = {
      ArrowLeft: idx - 1,
      ArrowRight: idx + 1,
      ArrowUp: idx + 1,
      ArrowDown: idx - 1,
      Home: 0,
      End: last
    }[e.key];
    if (next !== undefined) {
      e.preventDefault();
      cursor(Math.max(0, Math.min(last, next)));
    }
  };
}
