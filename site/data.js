// 表（スプレッドシート）の中身を、このサイトが使う形に並べ直す。
// 表の中身は、公開するときに window.SITE_DATA として自動で入る（build.mjs）。
// タブ：プロフィール／作品／紹介文／作品の画像／プレイ日記
const TABS = (window.SITE_DATA && window.SITE_DATA.tabs) || {};
const rows = name => TABS[name] || [];
const pic = v => !v ? '' : /^https?:\/\//.test(v) ? v : '/images/' + v;
const num = v => (v === '' || v == null || isNaN(Number(v))) ? null : Number(v);

const platforms = {console:'コンシューマー',pc:'PC',mobile:'スマートフォン',arcade:'アーケード'};
const platformKey = Object.fromEntries(Object.entries(platforms).map(([k,v])=>[v,k]));

// プロフィール：「項目」「内容」の2列
const P = Object.fromEntries(rows('プロフィール').map(r=>[r['項目'], r['内容'] || '']));
const SITE_NAME = P['サイトの名前'] || (window.SITE_DATA && window.SITE_DATA.title) || 'ゲーム履歴書';
const PERSON = P['名前'] || '';

// 作品の紹介文：「作品ID」「順番」「見出し」「本文」
const sectionsOf = id => rows('紹介文').filter(r=>r['作品ID']===id)
  .sort((a,b)=>(num(a['順番'])??0)-(num(b['順番'])??0)).map(r=>[r['見出し'], r['本文']]);

// 画像の出典（作品ページの「掲載画像の出典」）
const thumbnailSources = {};

// 作品：1行＝1作品
const works = rows('作品').map(r=>{
  const id = r['ID'];
  if (r['画像の出典']) thumbnailSources[id] = r['画像の出典'];
  const w = {
    id, title:r['作品名'], genre:r['ジャンル'],
    platform: platformKey[r['機種区分']] || r['機種区分'] || '', device:r['機種'] || '',
    grade:r['評価'] || '', recordTime:r['記録の時間'] || '', achievement:r['実績'] || '',
    sampleYear: num(r['年']), period:r['時期'] || '', time:r['プレイ時間'] || '',
    theme:r['テーマ'] || '', headline:r['見出し'] || '', intro:r['紹介'] || '',
    cover: pic(r['表紙の画像']), thumbnail: pic(r['サムネの画像']),
    sections: sectionsOf(id)
  };
  const rank = num(r['注目の順番']); if (rank) w.rank = rank;
  return w;
}).filter(w=>w.id && w.title);

// 作品の画像（作品ページの画像の切り替え）：「作品ID」「順番」「画像」「説明」「キャプション」「出典」
const gallery = rows('作品の画像').map(r=>({
  workId:r['作品ID'], order:num(r['順番'])??1, url:pic(r['画像']), alt:r['説明'] || '', caption:r['キャプション'] || '', source:r['出典'] || ''
})).filter(p=>p.workId && p.url);

// プレイ日記：1行＝1件
const diary = rows('プレイ日記').map((r,i)=>({
  id:r['ID'] || 'row'+(i+1), date:r['日付'], game:r['作品名'], minutes:num(r['分']) ?? '',
  note:r['ひとこと'] || '', image:pic(r['画像']), reflection:r['考察'] || '', sample:/^(はい|yes|true|1)$/i.test(r['サンプル'] || '')
})).filter(d=>d.date && d.game);

// 見出し・下の名前（表の「名前」「サイトの名前」）
document.addEventListener('DOMContentLoaded',()=>{
  document.querySelectorAll('.wordmark').forEach(a=>a.textContent=SITE_NAME);
  const foot=document.querySelector('.site-foot span'); if(foot) foot.textContent=PERSON;
});
