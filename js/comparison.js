'use strict';

// 比較リスト、選択中の表示、ダイアログや通知の共通処理
let timeout;

function toast(s) {
  $('toast').textContent = s;
  $('toast').hidden = false;
  clearTimeout(timeout);
  timeout = setTimeout(() => $('toast').hidden = true, 3000);
}

function sync() {
  saveSelected();
  const n = selected.length;
  $('count').textContent = n;
  $('count').classList.toggle('has', n > 0);
  document.querySelectorAll('[data-toggle]').forEach(el => {
    el.checked = selected.includes(el.dataset.toggle);
    el.closest('.item').classList.toggle('selected', el.checked);
  });
  if (active && $('compareOne')) {
    $('compareOne').innerHTML = selected.includes(active.id) ? icon('tick') + '比較から外す' : icon('compare') + '比較に追加';
    $('compareOne').setAttribute('aria-pressed', selected.includes(active.id));
  }
  $('tray').hidden = !n;
  document.body.classList.toggle('picked', !!n);
  $('tray').innerHTML = '<span class="flex" id="traynote">' + icon('compare') + n +
    ' / 4件 選択中</span><button class="btn plain" data-act="deselect">全解除</button><button class="btn primary" data-act="' +
    (n === 1 ? 'more' : 'compare') + '">' + (n === 1 ? '商品を追加' : '比較する') + '</button>';
}

function toggle(id) {
  if (selected.includes(id)) selected = selected.filter(s => s !== id);else if (selected.length < 4) selected.push(id);else toast('比較できるのは4件までです。');
  sync();
}
const modal = $('modal');

function popup(title, html, cls = '') {
  modal.className = cls;
  modal.innerHTML = '<div class="modalhead"><h2 id="modalTitle">' + title + '</h2><button data-act="close" class="iconbtn" aria-label="閉じる">' +
    icon('close') + '</button></div><div class="inner">' + html + '</div>';
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
modal.addEventListener('click', e => {
  if (e.target === modal) {
    const r = modal.getBoundingClientRect();
    if (e.clientX < r.left || e.clientY < r.top || e.clientX > r.right || e.clientY > r.bottom) modal.close();
  }
});

function comparison() {
  const rows = selected.map(get);
  if (!rows.length) {
    popup('比較リスト', '<div class="empty">' + icon('compare') + '<b>比較したい商品を選んでください</b><p class="secondary">価格リストの「比較」にチェックを入れると、最大4件まで並べられます。</p><button class="btn primary" data-act="more">商品を選ぶ</button></div>');
    return;
  }
  const same = rows.every(p => p.cat === rows[0].cat && p.condition === rows[0].condition);
  // 最安の判定は「送料込総額が確定した買い切り」同士でだけ行う（総額未確定・月額は計算に入れない）。
  const canRank = rows.length > 1 && rows.every(p => p.rankable) && rows.every(p => p.cat === rows[0].cat);
  const low = canRank ? Math.min(...rows.map(p => p.totalVal)) : null;
  const fields = [['価格', priceHTML], ['内訳', p => p.subscription ? p.billing + '料金' : p.totalKnown ?
    '本体 ' + yen(p.base) + '<br>送料 ' + (p.ship != null ? yen(p.ship) : '出典で確認') : p.priceKnown ?
    '本体 ' + yen(p.base) + '<br>送料は未確定' : '価格は出典で確認'], ['特徴', p => esc(p.feature)], ['区分', p => cats[p.cat] +
    '<br>' + esc(p.condition)], ['価格推移', spark], ['出典', p => esc(p.store) +
    (p.url ? '<span class="urlline">' + esc(p.url) + '</span>' : '')], ['確認日', age]];
  popup('比較リスト（' + rows.length + '件）', '<p class="secondary">価格は本番データ（search-index.json）に基づきます。' + (rows.length === 1 ? 'もう1件追加すると違いを確認できます。' : canRank && same ? '青色の欄は選んだ商品の中で最も安い総額です。' : '総額が未確定の商品や月額プランは、最安の判定には含めていません。購入条件の違いをご確認ください。') +
    '</p><div class="ctable"><table><thead><tr><th scope="row">商品名</th>' + rows.map(p => '<th scope="col"><div class="thumb">' +
    art(p) + '</div><button class="blue name wrapline" data-act="detail" data-id="' +
    p.id + '">' + esc(p.name) + '</button><br><button class="remove" data-act="remove" data-id="' +
    p.id + '">' + icon('close') + '外す</button></th>').join('') + '</tr></thead><tbody>' +
    fields.map(([label, fn], i) => '<tr><th scope="row">' + label + '</th>' + rows.map(p => '<td class="' +
    (!i && canRank && p.totalVal === low ? 'low' : '') + '">' + fn(p) +
    '</td>').join('') + '</tr>').join('') + '</tbody></table></div><div class="actions flex"><button class="btn plain" data-act="deselect">全解除</button>' +
    (rows.length < 4 ? '<button class="btn outline" data-act="more">商品を追加</button>' : '') +
    '<button class="btn primary" data-act="close">閉じる</button></div>', 'compdlg');
}
