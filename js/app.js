'use strict';

// イベントの割り当てと起動処理。ほかのスクリプトの後に読み込みます。

function adaptHint() {
  const w = document.documentElement.clientWidth;
  $('query').placeholder = w < 366 ? '商品名・特徴で検索' : w < 500 ? '商品名・カテゴリ・特徴' : '商品名・カテゴリ・特徴で検索';
}
window.addEventListener('resize', adaptHint);
adaptHint();

function submitSearch() {
  query = $('query').value.trim();
  list();
  showSheet();
}
$('query').addEventListener('input', e => {
  if (!e.isComposing) {
    query = e.target.value.trim();
    list();
  }
});
$('query').addEventListener('compositionend', e => {
  query = e.target.value.trim();
  list();
});
$('searchform').onsubmit = e => {
  e.preventDefault();
  submitSearch();
};
$('sortby').onchange = e => {
  order = e.target.value;
  list();
};
$('onlylisted').addEventListener('change', e => {
  onlyListed = e.target.checked;
  categories();
});
document.addEventListener('change', e => {
  if (e.target.matches('[data-toggle]')) toggle(e.target.dataset.toggle);
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b) {
    const row = e.target.closest('[data-row]');
    if (row && !e.target.closest('label,button,input,.chk,.edit')) navigate(get(row.dataset.row));
    return;
  }
  const id = b.dataset.id;
  switch (b.dataset.act) {
    case 'reset':
      clearFilters();
      order = 'latest';
      backHome();
      break;
    case 'home':
      backHome();
      $('query').focus({
        preventScroll: true
      });
      break;
    case 'back':
      backHome(listY);
      break;
    case 'category':
      cat = cat === id ? 'all' : id;
      categories();
      list();
      $('categories').querySelector('[aria-pressed=true]').focus({
        preventScroll: true
      });
      if (cat !== 'all') showSheet();
      break;
    case 'group':
      clearFilters();
      cat = id;
      backHome();
      showSheet();
      break;
    case 'detail':
      if (modal.open) modal.close();
      navigate(get(id));
      break;
    case 'clear':
      clearFilters(id);
      categories();
      list();
      break;
    case 'morecats':
      showEmptyCats = !showEmptyCats;
      categories();
      break;
    case 'word':
      clearFilters();
      $('query').value = b.textContent;
      categories();
      submitSearch();
      break;
    case 'price':
      order = order === 'asc' ? 'desc' : 'asc';
      list();
      if (active) renderProduct();
      break;
    case 'filters':
      filters();
      break;
    case 'unfilter':
      cat = 'all';
      source = condition = ceiling = '';
      modal.close();
      categories();
      list();
      break;
    case 'close':
      modal.close();
      break;
    case 'about':
      about();
      break;
    case 'compare':
      comparison();
      break;
    case 'period':
      period = +id;
      drawChart();
      $('periods').querySelector('[aria-pressed=true]').focus({
        preventScroll: true
      });
      break;
    case 'toggle':
      toggle(id);
      break;
    case 'remove':
      toggle(id);
      comparison();
      break;
    case 'deselect':
      selected = [];
      sync();
      if (modal.open) modal.close();
      break;
    case 'more':
      if (modal.open) modal.close();
      clearFilters();
      if (selected.length && products.some(p => p.cat === get(selected[0]).cat && !selected.includes(p.id))) cat = get(selected[0]).cat;
      backHome();
      showSheet();
      break;
  }
});
// 本番データ（search-index.json）を読み込んでから初期表示します。
// 読込失敗は「掲載0件」と区別して表示し、ダミーには戻しません。
$('list').innerHTML = '<div class="empty sheet"><b>データを読み込んでいます…</b></div>';
const bootHash = location.hash.slice(6);
loadData().then(list => {
  products = list;
  // 保存済みの比較リストは、実在する商品IDだけを復元します。
  selected = selected.filter(id => get(id));
  saveSelected();
  const initial = get(bootHash);
  if (initial) navigate(initial, false);else homePage();
}).catch(err => {
  console.error(err);
  $('tally').textContent = '読込エラー';
  $('list').innerHTML = '<div class="empty sheet"><b>データを読み込めませんでした</b><p class="secondary">' +
    esc(err.message) + '</p><p class="secondary">通信環境を確認して、再読み込みしてください。</p></div>';
});
