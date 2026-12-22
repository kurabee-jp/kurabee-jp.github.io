'use strict';

// トップ画面、カテゴリ、検索、並べ替え、一覧と画面移動

function categories() {
  // 掲載数はJSONから数える。掲載ありを先に、空カテゴリは「未掲載（0件）」と分かる表示で後ろに置く。
  // 未掲載の隠し方は2段構え: 「掲載ありだけ」切替（onlyListed・全幅で非表示）と、
  // スマホ幅での自動折りたたみ（showEmptyCats で展開。広い画面では常時表示）。
  const counts = {};
  for (const p of products) counts[p.cat] = (counts[p.cat] || 0) + 1;
  const entries = Object.entries(cats);
  const ordered = entries.filter(([id]) => id === 'all')
    .concat(entries.filter(([id]) => id !== 'all' && counts[id] > 0))
    .concat(entries.filter(([id]) => id !== 'all' && !counts[id]));
  const emptyCount = entries.filter(([id]) => id !== 'all' && !counts[id]).length;
  const nav = $('categories');
  nav.classList.toggle('cats-expanded', showEmptyCats);
  nav.innerHTML = ordered.map(([id, label]) => {
    const n = id === 'all' ? products.length : counts[id] || 0;
    const isEmpty = id !== 'all' && n === 0;
    const sub = isEmpty ? '<span class="tiny">未掲載（0件）</span>' : '<span class="tiny">' + n + '件</span>';
    return '<button class="category' + (isEmpty ? ' empty-cat' : '') + (isEmpty && onlyListed ? ' cat-hidden' : '') + '" data-act="category" data-id="' +
      id + '" aria-pressed="' + (id === cat) + '"><svg class="catpic" aria-hidden="true"><use href="#cat-' +
      (catalogById[id]?.visual || 'all') + '"/></svg><span>' + esc(label) + '</span>' + sub + '</button>';
  }).join('') + (!onlyListed && emptyCount ? '<button class="more-cats" data-act="morecats" aria-expanded="' +
    showEmptyCats + '">' + (showEmptyCats ? '未掲載のカテゴリを隠す' : '未掲載のカテゴリも表示（' + emptyCount + '件）') + '</button>' : '');
  const cc = $('catcount');
  if (cc) cc.textContent = '全' + (entries.length - 1) + 'カテゴリ中 ' + (entries.length - 1 - emptyCount) + 'カテゴリに掲載あり';
}
const norm = s => s.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();
// 入力と一覧の文字を正規化し、検索語をすべて含むものを抽出します。
function results() {
  const terms = norm(query).split(' ');
  const rows = products.filter(p => {
    const key = norm([p.name, p.feature, p.condition, p.store, cats[p.cat], p.cat, catalogById[p.cat]?.aliases].join(' '));
    // 総額の上限で絞れるのは、総額が確定している商品だけ（未確定を上限内と偽らない）。
    return (!source || p.store === source) && (!condition || p.condition === condition) && (cat === 'all' || cat === p.cat) && (ceiling === '' || (p.totalVal != null && p.totalVal <= +ceiling)) && terms.every(word => key.includes(word));
  });
  // 価格順は条件の揃ったグループの中だけで比べる（買い切りの総額・本体価格・月額・年額・価格なしを混ぜない）。
  const group = p => p.rankable ? 0 : p.subscription ? (p.billing === '月額' ? 2 : 3) : p.priceKnown ? 1 : 4;
  const compare = {
    asc: (a, b) => group(a) - group(b) || sortPrice(a) - sortPrice(b),
    desc: (a, b) => group(a) - group(b) || sortPrice(b) - sortPrice(a),
    drop: (a, b) => (b.records.length > 1) - (a.records.length > 1) || diff(a) - diff(b),
    name: (a, b) => a.name.localeCompare(b.name, 'ja'),
    latest: (a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0
  };
  return rows.sort(compare[order] || compare.latest);
}

// トップと商品詳細下の関連商品で共用します。
function rowsHTML(rows) {
  if (!rows.length) return '<div class="empty sheet">' + icon('search') + '<b>条件に合う商品がありません</b>' +
    (query ? '<button class="btn primary" data-act="clear" data-id="query">検索語「' + esc(query) + '」だけ解除</button>' : '') +
    '<button class="btn outline" data-act="clear">検索条件をクリア</button></div>';
  return '<div class="sheet"><div class="row thead"><div>商品名・特徴</div><div><button data-act="price">価格' +
    icon('both') + '</button></div><div>価格推移</div><div>出典・確認日</div><div class="cell">比較</div></div>' +
    rows.map(p => '<article class="row item ' + (selected.includes(p.id) ? 'selected' : '') +
    '" data-row="' + p.id + '"><div class="job"><div class="thumb">' + art(p) + '</div><div class="producttext"><button class="name" data-act="detail" data-id="' +
    p.id + '">' + esc(p.name) + '</button><div class="feature">' + esc(p.feature) + '</div></div></div><div class="amt"><span class="mobile">価格</span>' +
    priceHTML(p) + '</div>' + spark(p) + '<div class="provenance"><div class="source">' +
    esc(p.store) + '</div><div class="stamp">' + age(p) + 'に確認</div></div><div class="cell chk"><label class="comp"><input type="checkbox" aria-label="' +
    esc(p.name) + 'を比較" data-toggle="' + p.id + '" ' + (selected.includes(p.id) ? 'checked' : '') +
    '><span class="mobile">比較</span></label></div></article>').join('') + '</div>';
}

function list() {
  const rows = results();
  if (typeof trackSearch === 'function') trackSearch(query, rows.length);
  $('sortby').value = order;
  $('tally').textContent = rows.length + '件';
  $('listtitle').textContent = query ? '検索結果' : '価格リスト';
  const flags = {
    query: query ? '「' + query + '」' : '',
    cat: cat === 'all' ? '' : cats[cat],
    condition,
    source,
    ceiling: ceiling !== '' ? yen(+ceiling) + '以下' : ''
  };
  const tags = Object.entries(flags).filter(x => x[1]);
  $('tags').hidden = !tags.length;
  $('tags').innerHTML = tags.map(([k, v]) => '<button class="wrapline' + (k === 'query' ? ' querytag' : '') + '" data-act="clear" data-id="' +
    k + '">' + (k === 'query' ? '検索語' + esc(v) + 'だけ解除' : esc(v)) + icon('close') + '</button>').join('') + '<button class="clr" data-act="clear">すべて解除</button>';
  $('filterbtn').classList.toggle('outline', !!(source || condition || ceiling !== ''));
  // 「カテゴリ自体が未掲載」と「絞り込みで一致なし」は区別して表示する。
  if (!rows.length && cat !== 'all' && !products.some(p => p.cat === cat)) {
    $('list').innerHTML = '<div class="empty sheet">' + icon('search') + '<b>' + esc(cats[cat]) + ' は未掲載です（0件）</b><p class="secondary">このカテゴリの商品はまだ確認・掲載されていません。</p><button class="btn outline" data-act="clear">検索条件をクリア</button></div>';
  } else {
    $('list').innerHTML = rowsHTML(rows);
  }
}

function clearFilters(k) {
  if (!k || k === 'cat') cat = 'all';
  if (!k || k === 'condition') condition = '';
  if (!k || k === 'source') source = '';
  if (!k || k === 'ceiling') ceiling = '';
  if (!k || k === 'query') query = $('query').value = '';
}

function homePage(y = 0) {
  active = null;
  $('home').hidden = false;
  $('detail').hidden = true;
  $('detail').innerHTML = '';
  $('navhome').classList.add('active');
  document.title = 'KuraBee｜小売りで買える価格だけを比べる場所';
  categories();
  list();
  sync();
  window.scrollTo(0, y);
}

function showSheet() {
  const b = $('inventory').getBoundingClientRect();
  if (b.top > innerHeight * .36 || b.top < 0) window.scrollBy(0, b.top - 10);
}

// ハッシュで商品を識別し、検索とスクロールの状態を保持します。
function navigate(p, record = true) {
  if (record && location.hash !== '#item-' + p.id) {
    try {
      history.pushState(null, '', '#item-' + p.id);
    } catch {}
  }
  if (!active) listY = window.scrollY;
  active = p;
  period = 30;
  $('home').hidden = true;
  $('detail').hidden = false;
  $('navhome').classList.remove('active');
  document.title = p.name + '｜KuraBee';
  renderProduct();
  window.scrollTo(0, 0);
}

function backHome(y = 0) {
  try {
    if (location.hash) history.replaceState(null, '', location.href.split('#')[0]);
  } catch {}
  homePage(y);
}
window.addEventListener('popstate', () => {
  if ($('modal').open) $('modal').close();
  const item = get(location.hash.slice(6));
  item ? navigate(item, false) : homePage(listY);
});
try {
  history.scrollRestoration = 'manual';
} catch {}
