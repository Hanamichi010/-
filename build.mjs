// スプレッドシート（全部のタブ）と Google ドライブの画像フォルダを読んで、公開するページを dist/ に作る。
// 使い方: node build.mjs   （Node 20 以上。ほかに入れる物は無い）
//
// 決まり（この形を守れば、見た目は自由に作り直してよい）
//   - 見た目のファイルは site/ に置く（index.html が入口）。中身は丸ごと dist/ にコピーされる
//   - 表の中身は、index.html の </head> の直前に window.SITE_DATA として入る
//       SITE_DATA = { title, updated, tabs: { "タブの名前": [ { "見出し": "値", ... }, ... ] }, images: ["a.png", ...] }
//   - 表は、各タブの「いちばん上の、何か書いてある行」が見出し。その下の行が1行ずつ1件になる（空の行は飛ばす）
//   - 画像はドライブのフォルダから dist/images/ に取り込む。ページでは "images/" + ファイル名 で表示する
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const DIST = path.join(ROOT, 'dist');
const config = JSON.parse(await fs.readFile(path.join(ROOT, 'site.config.json'), 'utf8'));
const warnings = [];
// ドライブから取り込むファイルの種類（画像と、短い動画）
const MEDIA = /\.(jpe?g|png|webp|gif|svg|mp4|webm)$/i;

// 表のリンク・フォルダのリンクから ID を取り出す（ID をそのまま書いてもよい）
const sheetId = (config.sheet || '').match(/\/d\/([\w-]{20,})/)?.[1] || (config.sheet || '').trim();
const folderId = (config.images || '').match(/folders\/([\w-]{20,})/)?.[1] || (config.images || '').match(/[?&]id=([\w-]{20,})/)?.[1] || (config.images || '').trim();
if (!/^[\w-]{20,}$/.test(sheetId)) throw new Error('site.config.json の "sheet" に、スプレッドシートのリンクを貼ってください');

async function get(url, as = 'text', tries = 3) {
  let res;
  try { res = await fetch(url, { redirect: 'follow' }); }
  catch (e) { if (tries > 1) { await new Promise(r => setTimeout(r, 1500)); return get(url, as, tries - 1); } throw e; }
  if (res.status >= 500 && tries > 1) { await new Promise(r => setTimeout(r, 1500)); return get(url, as, tries - 1); }
  if (!res.ok) { const e = new Error(`${res.status}`); e.status = res.status; throw e; }
  return as === 'buffer' ? Buffer.from(await res.arrayBuffer()) : res.text();
}

function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

// タブの名前と番号（gid）の一覧。リンクを知っている全員が見られる表なら、鍵なしで読める
async function listTabs() {
  let html;
  try { html = await get(`https://docs.google.com/spreadsheets/d/${sheetId}/htmlview`); }
  catch (e) { throw new Error(`スプレッドシートを読めません（${e.status ?? e.message}）→ 共有を「リンクを知っている全員・閲覧者」にしてください`); }
  const unesc = s => s.replace(/\\x([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\(.)/g, '$1');
  const tabs = [...html.matchAll(/items\.push\(\{name:\s*"((?:[^"\\]|\\.)*)"[^}]*?gid:\s*"(-?\d+)"/g)].map(m => ({ name: unesc(m[1]), gid: m[2] }));
  if (!tabs.length) throw new Error('スプレッドシートのタブが見つかりません → 共有を「リンクを知っている全員・閲覧者」にしてください');
  return tabs;
}

async function readTab(tab) {
  const rows = parseCsv(await get(`https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${tab.gid}`));
  const h = rows.findIndex(r => r.some(c => c.trim()));
  if (h < 0) return [];
  const head = rows[h].map(c => c.trim());
  return rows.slice(h + 1)
    .filter(r => r.some(c => c.trim()))
    .map(r => Object.fromEntries(head.map((k, i) => [k, (r[i] ?? '').replace(/\r\n?/g, '\n').trim()]).filter(([k]) => k)));
}

// ドライブのフォルダの画像を dist/images/ に取り込む
async function loadImages() {
  if (!folderId) return [];
  let html;
  try { html = await get(`https://drive.google.com/embeddedfolderview?id=${folderId}`); }
  catch (e) { warnings.push(`画像のフォルダを読めません（${e.status ?? e.message}）→ 共有を「リンクを知っている全員・閲覧者」にしてください`); return []; }
  const files = [...html.matchAll(/id="entry-([\w-]+)"[\s\S]*?class="flip-entry-title">([^<]+)</g)]
    .map(m => ({ id: m[1], name: m[2].replace(/&amp;/g, '&').trim() }))
    .filter(f => MEDIA.test(f.name));
  await fs.mkdir(path.join(DIST, 'images'), { recursive: true });
  const ok = [];
  await Promise.all(files.map(async f => {
    try { await fs.writeFile(path.join(DIST, 'images', f.name), await get(`https://drive.google.com/uc?export=download&id=${f.id}`, 'buffer')); ok.push(f.name); }
    catch (e) { warnings.push(`画像「${f.name}」を取り込めません（${e.status ?? e.message}）`); }
  }));
  return ok.sort();
}

async function copyDir(from, to) {
  await fs.mkdir(to, { recursive: true });
  for (const e of await fs.readdir(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) await copyDir(a, b); else await fs.copyFile(a, b);
  }
}

// ---------- 作る ----------
await fs.rm(DIST, { recursive: true, force: true });
await copyDir(path.join(ROOT, 'site'), DIST);
const tabList = await listTabs();
const tabs = {};
for (const t of tabList) tabs[t.name] = await readTab(t);
const images = await loadImages();

// 表に書いてあるのに、フォルダに無い画像の名前を知らせる
const imgSet = new Set(images);
// （「列の説明」タブは説明用。例に書いた画像の名前は調べない）
for (const [name, rows] of Object.entries(tabs)) if (name !== '列の説明') rows.forEach((r, i) => {
  for (const v of Object.values(r)) if (/^[^\s/]+\.\w+$/.test(v) && MEDIA.test(v) && !imgSet.has(v)) warnings.push(`タブ「${name}」の ${i + 2} 行目：画像「${v}」がフォルダにありません`);
});

const now = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
const data = { title: config.title || '', updated: now, tabs, images };
const json = JSON.stringify(data).replace(/</g, '\\u003c');
// 中身は、dist の中の全部の .html の </head> の直前に入れる（ページが何枚あってもよい）
// ブラウザのアイコン：画像フォルダに icon.png（または icon.jpg・icon.webp・icon.svg）があれば、タブ・お気に入り・スマホのホーム画面のアイコンにする
const iconFile = ['icon.png', 'icon.jpg', 'icon.jpeg', 'icon.webp', 'icon.svg'].find(n => imgSet.has(n));
const iconTag = iconFile ? `<link rel="icon" href="/images/${iconFile}"><link rel="apple-touch-icon" href="/images/${iconFile}">` : '';
const tag = `${iconTag}<script>window.SITE_DATA = ${json};</script>`;
async function injectAll(dir) {
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'images') await injectAll(p); continue; }
    if (!/\.html?$/i.test(e.name)) continue;
    const html = await fs.readFile(p, 'utf8');
    // </head> が無いページは <body の前へ（先頭に置くと <!doctype> より前になり、表示が崩れる）
    const out = html.includes('</head>') ? html.replace('</head>', `${tag}\n</head>`)
      : /<body/i.test(html) ? html.replace(/<body/i, `${tag}<body`) : tag + html;
    await fs.writeFile(p, out);
  }
}
await injectAll(DIST);
await fs.writeFile(path.join(DIST, 'data.json'), JSON.stringify(data, null, 2));

console.log(`できました：タブ ${tabList.length} 個（${tabList.map(t => `${t.name} ${tabs[t.name].length}件`).join('、')}）、画像 ${images.length} 枚`);
await fs.writeFile(path.join(ROOT, 'warnings.txt'), warnings.join('\n'));
if (warnings.length) console.log('\n要確認:\n- ' + warnings.join('\n- '));
