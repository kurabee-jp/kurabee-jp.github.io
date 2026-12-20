'use strict';

// 絞り込み、試作版の説明（商品の登録・編集UIは本番には含めない）

function selector(label, key, options, value, wide = false) {
  const option = ([v, title]) => '<option value="' + esc(v) + '"' +
    (v === value ? ' selected' : '') + '>' + esc(title) + '</option>';
  const items = key === 'cat' ? (Object.hasOwn(options, 'all') ? option(['all', options.all]) : '') +
    categoryGroups.map(g => '<optgroup label="' + esc(g.label) + '">' +
      g.ids.map(id => option([id, options[id]])).join('') + '</optgroup>').join('') :
    Object.entries(options).map(option).join('');
  return '<label class="' + (wide ? 'wide' : '') + '">' + label + '<span class="inlinepick"><select class="field" name="' +
    key + '">' + items + '</select>' + icon('drop') + '</span></label>';
}
function filters() {
  const opt = {
    '': 'すべて',
    ...Object.fromEntries([...new Set(products.map(p => p.store))].map(s => [s, s]))
  };
  const condOpt = {
    '': 'すべて',
    ...Object.fromEntries([...new Set(products.map(p => p.condition))].map(s => [s, s]))
  };
  popup('商品の絞り込み', '<form id="filterform"><div class="formgrid">' + selector('カテゴリ', 'cat', cats, cat, true) +
    selector('価格の区分', 'condition', condOpt, condition, true) + selector('出典', 'source', opt, source, true) + '<label class="wide">送料込み総額の上限（円）<input name="ceiling" class="field" type="number" step="1" min="0" inputmode="numeric" placeholder="上限なし" value="' +
    ceiling + '"></label></div><div class="actions flex"><button class="btn plain" data-act="unfilter" type="button">条件を解除</button><button class="btn primary" type="submit">絞り込む</button></div></form>');
  $('filterform').onsubmit = e => {
    e.preventDefault();
    const data = new FormData(e.target);
    cat = data.get('cat');
    source = data.get('source');
    condition = data.get('condition');
    ceiling = data.get('ceiling');
    modal.close();
    categories();
    list();
    showSheet();
  };
}

function about() {
  popup('KuraBee 試験版（パイロット）について', '<div class="how"><p class="note">試作UIに本番データを流し込んだ試験版です。正式なサービス仕様は未定です。</p><h3>データについて</h3><p>商品と価格は本番データ（search-index.json）に基づきます。出典と確認日は各商品に表示します。確認できていない数字は表示しません。</p><h3>価格の比較</h3><p>小売りで買える価格だけを載せます。送料込総額が確定している商品は総額を表示します。送料が未確定の商品は本体価格に「送料別」と添え、総額は出典で確認してください。円価格が確認できていない商品は「価格は出典で確認」と表示します。AIサブスクは月額・年額を分けて表示し、買い切りと価格順を混ぜません。価格の履歴は、確認した総額の記録が貯まるまでは「履歴なし」と表示します。オークションの成約価格は含めません。</p><h3>記録と保存</h3><p>この試験版では商品の登録・編集はできません。比較リストの選択だけを、このブラウザ内に商品IDで保存します。</p></div><div class="flex actions"><button class="btn primary" data-act="close">閉じる</button></div>');
}
