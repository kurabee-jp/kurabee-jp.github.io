'use strict';

// 本番データ search-index.json の読込・検証・変換（パイロット版）。
// 設計: ~/workspace/muse-info-commons/KuraBee_ChatGPT回答_2026-12-20_データ差し替え.md
// - 数字の補完・推測は一切しない。null は null のまま保持する（0 扱いしない）。
// - 変換レポートは window.KURABEE_DATA_REPORT と console に残す。
// - 商品IDは本番JSON側の固定 id（kb-XXXX）を優先し、無い場合だけ item + url から
//   決定的に生成する（配列順・表示順の変更で壊れない）。

function stableId(item, url) {
  // FNV-1a 32bit ハッシュ
  const s = String(item) + '\n' + (url == null ? '' : String(url));
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return 'kb' + (h >>> 0).toString(36);
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// 1件の検証。必須項目の有無・型・日付形式・数値の妥当性だけを見る（値は直さない）。
function validateEntry(e) {
  const errs = [];
  if (!e || typeof e !== 'object' || Array.isArray(e)) return ['object ではありません'];
  for (const k of ['item', 'cat', 'kind', 'source']) {
    if (typeof e[k] !== 'string' || !e[k]) errs.push(k + ' が無い/文字列でない');
  }
  if (typeof e.date !== 'string' || !DATE_RE.test(e.date)) errs.push('date が YYYY-MM-DD 形式でない');
  if (e.id != null && (typeof e.id !== 'string' || !/^kb-\d{4}$/.test(e.id))) errs.push('id が kb-XXXX 形式でない');
  if (e.note != null && typeof e.note !== 'string') errs.push('note が文字列でない');
  if (e.url != null && typeof e.url !== 'string') errs.push('url が文字列でない');
  for (const k of ['price', 'shipping', 'total']) {
    if (e[k] != null && (typeof e[k] !== 'number' || !Number.isFinite(e[k]) || e[k] < 0)) {
      errs.push(k + ' が null でも非負の数値でもない');
    }
  }
  return errs;
}

// 整合性の警告（変換は止めない。数字は直さない）。
function consistencyWarnings(e) {
  const warns = [];
  if (e.total != null && e.price == null) warns.push('total があるのに price が null');
  if (e.total != null && e.price != null && e.total < e.price) warns.push('total < price');
  if (e.total != null && e.price != null && e.shipping != null && e.price + e.shipping !== e.total) {
    warns.push('price + shipping != total');
  }
  return warns;
}

// 一覧の特徴欄用に、note の最初の文だけを取り出す（表示整形のみ。全文は詳細で表示する）。
function firstSentence(note) {
  if (!note) return '';
  const s = String(note);
  const i = s.indexOf('。');
  if (i >= 0 && i < 90) return s.slice(0, i + 1);
  return s.length > 90 ? s.slice(0, 90) + '…' : s;
}

function daysAgo(dateStr) {
  const d = new Date(dateStr + 'T00:00:00+09:00');
  return Math.max(0, Math.round((Date.now() - d.getTime()) / 86400000));
}

// 本番1件 → 試作UIの内部形式。欠けている数字は欠けたままにする。
function convertEntry(e) {
  const subscription = e.cat === 'AIサブスク価格';
  // 課金周期は商品名の表記から判定するだけ（推測で作らない）。
  // 「月換算」の価格は月額グループで扱う（年払いでも月換算額そのものは月額と比較可能ため）。
  let billing = null;
  if (subscription) {
    billing = e.item.includes('月換算') ? '月額'
      : (e.item.includes('年額') || e.item.includes('年払い')) ? '年額' : '月額';
  }
  // 履歴は retailHistory がある場合だけ使う。無い場合は「履歴なし」（records: []）。
  const history = Array.isArray(e.retailHistory)
    ? e.retailHistory.filter(r => r && typeof r.total === 'number').map(r => r.total)
    : [];
  return {
    // 固定 id（kb-XXXX）があればそれを使い、無い時だけハッシュ生成に倒す。
    id: (typeof e.id === 'string' && e.id) ? e.id : stableId(e.item, e.url),
    cat: Object.hasOwn(legacyCatMap, e.cat) ? legacyCatMap[e.cat] : null,
    rawCat: e.cat,
    name: e.item,
    feature: firstSentence(e.note),
    note: e.note || '',
    kind: e.kind,
    condition: e.kind,
    base: e.price != null ? e.price : null,
    ship: e.shipping != null ? e.shipping : null,
    totalVal: e.total != null ? e.total : null,
    store: e.source,
    url: e.url != null ? e.url : '',
    // 任意項目 image: 公式の商品画像URL（http/https の文字列）だけを引き継ぐ。
    // 欠落・空・それ以外は「なし」（null）。検証エラーにはしない（設計: KuraBee_image項目_設計_2026-12-20）。
    image: typeof e.image === 'string' && /^https?:\/\//i.test(e.image) ? e.image : null,
    date: e.date,
    ago: daysAgo(e.date),
    records: history,
    seeded: false,
    subscription,
    billing,
    priceKnown: e.price != null,
    totalKnown: e.total != null,
    // 価格順ランキング・比較計算の対象は「送料込総額が確定した買い切り」だけ。
    rankable: !subscription && e.total != null
  };
}

function convertAll(raw) {
  const report = {
    input: raw.length, converted: 0, excluded: [], invalid: [], warnings: [],
    unknownCats: {}, totalNull: 0, priceNull: 0, monthly: 0, yearly: 0,
    subscriptions: 0, rankable: 0, dupIds: 0, withImage: 0
  };
  const out = [];
  const ids = new Set();
  raw.forEach((e, i) => {
    const errs = validateEntry(e);
    if (errs.length) {
      report.invalid.push({ index: i, item: e && e.item, errors: errs });
      return;
    }
    // kind: 数字 は価格商品ではない（例: 掲示板の登録数）。商品としては掲載しない。
    if (e.kind === '数字') {
      report.excluded.push({ index: i, item: e.item, cat: e.cat, reason: 'kind=数字（価格商品ではない）' });
      return;
    }
    const warns = consistencyWarnings(e);
    if (warns.length) report.warnings.push({ index: i, item: e.item, warnings: warns });
    const p = convertEntry(e);
    if (p.cat == null) report.unknownCats[e.cat] = (report.unknownCats[e.cat] || 0) + 1;
    if (ids.has(p.id)) report.dupIds++;
    ids.add(p.id);
    if (p.totalVal == null) report.totalNull++;
    if (p.base == null) report.priceNull++;
    if (p.subscription) {
      report.subscriptions++;
      if (p.billing === '月額') report.monthly++; else report.yearly++;
    }
    if (p.rankable) report.rankable++;
    if (p.image) report.withImage++;
    out.push(p);
  });
  // 確認日の新しい順（同日は元の順序を維持する安定ソート）
  out.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
  report.converted = out.length;
  return { products: out, report };
}

async function loadData() {
  const res = await fetch('./search-index.json', { cache: 'no-store' });
  if (!res.ok) throw new Error('search-index.json の取得に失敗しました（HTTP ' + res.status + '）');
  const raw = await res.json();
  if (!Array.isArray(raw)) throw new Error('search-index.json の形式が想定と違います（配列ではありません）');
  const { products: converted, report } = convertAll(raw);
  if (typeof window !== 'undefined') window.KURABEE_DATA_REPORT = report;
  console.info('[KuraBee pilot] data report', report);
  return converted;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { stableId, validateEntry, consistencyWarnings, convertEntry, convertAll, firstSentence };
}
