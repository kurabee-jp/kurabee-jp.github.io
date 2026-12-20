'use strict';

// Google Analytics 4（測定ID G-9DH0MGH26K）。本番トップから移植した計測まわり。
// gtag.js 本体は index.html の head で async 読み込みする。ここはスタブと検索計測。
window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }
gtag('js', new Date());
gtag('config', 'G-9DH0MGH26K');

// 検索計測（本番トップの trackSearch と同じ意味）。
// 800ms デバウンスし、検索語が空なら送らない。0件なら search_no_result も送る。
let searchTrackTimer = null, pendingSearch = null;
function flushSearchTrack() {
  if (!pendingSearch) return;
  const p = pendingSearch;
  pendingSearch = null;
  if (typeof gtag === 'function') {
    gtag('event', 'search', { search_term: p.term });
    if (p.count === 0) gtag('event', 'search_no_result', { search_term: p.term });
  }
}
function trackSearch(term, count) {
  term = (term || '').trim();
  if (searchTrackTimer) { clearTimeout(searchTrackTimer); searchTrackTimer = null; }
  if (!term) { pendingSearch = null; return; }
  pendingSearch = { term, count };
  searchTrackTimer = setTimeout(flushSearchTrack, 800);
}
