'use strict';

// 共通の表示、ブラウザ内の保存状態、集計、小さな推移グラフ
const $ = id => document.getElementById(id),
  icon = name => '<svg class="i" aria-hidden="true"><use href="#' + name + '"/></svg>';
const escapeMap = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};
const esc = str => String(str).replace(/[&<>"']/g, c => escapeMap[c]);
// 商品画像はカテゴリごとのSVG。対応するカテゴリでは「ホワイト」を含む特徴で白モデルに切り替わります。

function art(p) {
  const category = catalogById[p.cat]?.visual || 'ai';
  const white = ['gpu', 'ssd', 'psu', 'battery'].includes(category) && p.feature.includes('ホワイト');
  const file = category + (white ? '-white' : '') + '.svg';
  return '<img class="art" src="assets/products/' + file + '" alt="">';
}
// パイロット版: 商品データは js/data.js が search-index.json から読み込む（localStorage には保存しない）。
// ブラウザに残すのは比較リストの商品IDだけ。
const cmpKey = 'kurabee.pilot.compare.v1';
let products = [],
  selected = [],
  active = null,
  period = 30,
  query = '',
  cat = 'all',
  condition = '',
  source = '',
  ceiling = '',
  order = 'latest',
  onlyListed = false,
  showEmptyCats = false,
  listY = 0;
try {
  const saved = JSON.parse(localStorage.getItem(cmpKey));
  if (Array.isArray(saved)) selected = saved.filter(x => typeof x === 'string');
} catch {}

function saveSelected() {
  try {
    localStorage.setItem(cmpKey, JSON.stringify(selected));
  } catch {}
}
const get = id => products.find(p => p.id === id),
  // 確認済みの送料込総額。未確定なら null（0 扱いしない）。
  total = p => p.totalVal;
const yen = n => '¥' + n.toLocaleString('ja-JP');
const money = n => '<span class="num money">' + yen(n) + '</span>';
// 確認日は絶対日付で表示する（相対表現は作らない）。
const age = p => {
  const [y, m, d] = p.date.split('-');
  return y + '年' + +m + '月' + +d + '日';
};
// 一覧・詳細・比較で共用する価格表示。総額が未確定のものを安く見せない。
// 金額のそばには必ず種別ラベル（.pricetag）を付け、詳細画面の表記と文言を揃える。
function priceHTML(p) {
  const tag = t => '<span class="pricetag">' + t + '</span>';
  if (p.subscription) {
    return p.priceKnown ? money(p.base) + tag(p.billing) :
      '<span class="tiny">価格は出典で確認</span>';
  }
  if (p.totalKnown) return money(p.totalVal) + tag('送料込');
  if (p.priceKnown) return money(p.base) + tag('送料別（総額未確認）');
  return '<span class="tiny">価格は出典で確認</span>';
}
// 価格順の比較に使う値。総額→本体価格の順で、どちらも無ければ最後尾。
const sortPrice = p => p.totalVal != null ? p.totalVal : p.base != null ? p.base : Number.MAX_SAFE_INTEGER;
const delta = v => v.at(-1) - v[0];
const timeWindow = (p, n) => p.records.slice(-n);
const diff = p => p.records.length > 1 ? delta(timeWindow(p, 30)) : 0;
const curve = (a, w, h, left, top) => {
  const lo = Math.min(...a),
    hi = Math.max(...a),
    r = hi - lo;
  return a.map((v, i) => [+(left + i * w / (a.length - 1)).toFixed(2), +(top + (r ? (hi - v) / r : .5) * h).toFixed(2)]);
};
let seq = 0;

// 価格リストと比較表で共用する小さなグラフ。履歴が無い商品は「履歴なし」と明示する。
function spark(p) {
  const vals = timeWindow(p, 30);
  if (!vals.length) return '<div class="tiny">履歴なし</div>';
  if (vals.length === 1) return '<div class="tiny">初回記録</div>';
  const n = diff(p),
    pts = curve(vals, 96, Math.abs(n) > 1 ? 26 : 12, 2, Math.abs(n) > 1 ? 6 : 13),
    id = 'spark' + ++seq,
    path = 'M' + pts.map(x => x.join(',')).join('L');
  return '<div class="step flex ' + (n > 0 ? 'up' : n < 0 ? 'down' : 'steady') +
    '"><svg viewBox="0 0 100 40" aria-hidden="true"><defs><linearGradient id="' + id +
    '" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".17"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path d="' +
    path + 'V40H2Z" fill="url(#' + id + ')"/><path d="' + path + '" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.2"/><circle r="2.8" cx="98" cy="' +
    pts.at(-1)[1] + '" fill="currentColor"/></svg><span class="delta" aria-label="価格の変化 ' +
    yen(n) + '">' + (n > 0 ? '+' : n < 0 ? '−' : '±') + yen(Math.abs(n)) + '</span></div>';
}
