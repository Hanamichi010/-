'use strict';
const main = document.querySelector('main');
const featured = works.filter(w=>w.rank).sort((a,b)=>a.rank-b.rank);
const storageKey = 'game-rirekisho-play-diary-v1';
const escape = value => String(value ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalize = value => String(value ?? '').normalize('NFKC').toLowerCase()
 .replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).replace(/[\s・･:：!！.-]/g,'');
const workHref = w => '/work/'+encodeURIComponent(w.id);
const safeImage = value => /^\/images\/[^"'<>\s]+$/i.test(value ?? '') || /^https:\/\//i.test(value ?? '') ? value : '';
const img = (url,alt,extra='') => '<img src="'+escape(safeImage(url))+'" alt="'+escape(alt)+'" '+extra+'>';
const readLocal = () => {
 try { const entries=JSON.parse(localStorage.getItem(storageKey) ?? '[]'); return Array.isArray(entries) ? entries : []; }
 catch { return []; }
};
let localDiary = readLocal();
const entries = () => [...diary,...localDiary].sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
const resolveWork = entry => works.find(w=>w.id===entry.workId) ?? works.find(w=>normalize(w.title)===normalize(entry.game));
const recordPeriod = w => w.sampleYear ? w.sampleYear+'年' : w.period || '時期未記載';
const recordTime = w => w.recordTime || w.time || '記録なし';
function tileImage(w, eager=false) {
 const url=w.thumbnail || w.cover;
 if(url)return `<span class="tile-picture">${img(url,'',eager?'':'loading="lazy"')}</span>`;
 return `<span class="tile-picture tile-placeholder" data-platform="${escape(w.platform)}" aria-hidden="true">
  <span>${escape(w.device||platforms[w.platform]||'画像未登録')}</span><small>画像未登録</small></span>`;
}
function home() {
 return `<section class="profile">
  <div class="profile-intro">
   <p class="profile-role">${escape(P['肩書き'])}</p>
   <h1>${escape(PERSON)}</h1><p class="profile-reading">${escape(P['読み'])}</p>
   <p class="profile-lead">${escape(P['ひとこと']).replace(/\n/g,'<br class="profile-break">')}</p>
   <p class="profile-note">${escape(P['紹介'])}</p>
  </div>
  <aside class="profile-focus" aria-label="${escape(P['関心の見出し'])}">
   <h2>${escape(P['関心の見出し'])}</h2>
   <dl>${[1,2,3,4,5].filter(n=>P['関心'+n]).map(n=>`<div><dt>${escape(P['関心'+n])}</dt><dd>${escape(P['関心'+n+'の説明'])}</dd></div>`).join('')}</dl>
   <a href="/timeline">${works.length}作品のプレイ年表 <span aria-hidden="true">↗</span></a>
  </aside>
 </section>
 <section class="selected-work" aria-labelledby="feature-title"><header><h2 id="feature-title">${escape(P['注目の見出し']||'自分に影響した作品')}</h2></header><div class="filmstrip">
 ${featured.map(w=>`<article><a href="${workHref(w)}">${tileImage(w,true)}<h3>${escape(w.title)}</h3><span>${escape(w.time)} ／ ${escape(w.theme)}</span></a></article>`).join('')}</div></section>`;
}

const timelineState = {query:'', genre:'', platform:'', year:'all'};
function optionList(items) {
 return items.map(([key,name])=>`<option value="${escape(key)}">${escape(name)}</option>`).join('');
}
function timeline() {
 const genres=[...new Set(works.map(w=>w.genre).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ja'));
 const years=[...new Set(works.map(w=>w.sampleYear).filter(Boolean))].sort((a,b)=>b-a);
 return `<div class="timeline"><header class="page-top timeline-title"><h1>プレイ年表</h1><p>${P['年表の説明']?escape(P['年表の説明'])+' ／ ':''}${works.length}作品</p></header>
 <div id="platform-tabs" class="platform-tabs" role="group" aria-label="機種区分">${[['','すべて'],...Object.entries(platforms)].map(([id,label])=>`<button type="button" data-platform="${id}" aria-pressed="false">${escape(label)}</button>`).join('')}</div>
 <div class="filter-bar"><label>作品名<input type="search" id="title-filter" placeholder="作品名で探す"></label>
 <label>年<select id="year-filter"><option value="all">すべての時期</option>${optionList(years.map(y=>[y,y+'年']))}<option value="unknown">年未記載</option></select></label>
 <label>ジャンル<select id="genre-filter"><option value="">すべて</option>${optionList(genres.map(g=>[g,g]))}</select></label>
 <button type="button" class="text-button" id="clear-filters" hidden>条件を解除</button></div>
 <header class="results-head"><h2 id="selection"></h2><p id="match-count" aria-live="polite"></p></header><div id="results"></div></div>`;
}

function timelineRecord(w,index) {
 return `<a class="record" href="${workHref(w)}">${tileImage(w,index<8)}
  <div class="record-copy"><strong>${escape(w.title)}</strong>
   <p>${escape(w.device||platforms[w.platform]||'機種未分類')} <span>／ ${escape(w.genre||'ジャンル未分類')}</span></p>
   <div class="record-meta"><span class="record-time">${escape(recordTime(w))}</span><span class="${w.sampleYear?'sample-year':''}">${escape(recordPeriod(w))}</span></div>
  </div>
 </a>`;
}
function bindTimeline() {
 const query=document.querySelector('#title-filter'), genre=document.querySelector('#genre-filter');
 const yearFilter=document.querySelector('#year-filter'), tabs=document.querySelector('#platform-tabs');
 const results=document.querySelector('#results'), clear=document.querySelector('#clear-filters');
 const ordered=[...works].sort((a,b)=>(b.sampleYear||0)-(a.sampleYear||0));
 query.value=timelineState.query;genre.value=timelineState.genre;yearFilter.value=timelineState.year;
 function update() {
  Object.assign(timelineState,{query:query.value,genre:genre.value,year:yearFilter.value});
  const {platform,year}=timelineState;
  const matched=ordered.filter(w=>normalize(w.title).includes(normalize(query.value))
   &&(!genre.value||w.genre===genre.value)&&(!platform||w.platform===platform)
   &&(year==='all'||(w.sampleYear?String(w.sampleYear):'unknown')===year));
  tabs.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.platform===platform)));
  clear.hidden=year==='all'&&!query.value&&!genre.value&&!platform;
  document.querySelector('#selection').textContent=yearFilter.selectedOptions[0].textContent;
  document.querySelector('#match-count').textContent=matched.length+'件 / '+works.length+'件';
  results.innerHTML=matched.length?`<div class="work-grid">${matched.map(timelineRecord).join('')}</div>`:'<p class="empty">条件に一致する作品がありません。</p>';
 }
 tabs.addEventListener('click',e=>{const button=e.target.closest('[data-platform]');if(button){timelineState.platform=button.dataset.platform;update();}});
 query.addEventListener('input',update);
 genre.addEventListener('change',update);
 yearFilter.addEventListener('change',update);
 clear.addEventListener('click',()=>{query.value='';genre.value='';yearFilter.value='all';timelineState.platform='';update();query.focus();});
 update();
}

function entryHTML(item,linked=false) {
 const w=resolveWork(item), url=safeImage(item.image);
 const date=item.date.replaceAll('-','.');
 return '<article class="diary-entry'+(url?' with-image':'')+'" id="'+escape(item.id)+'"><div><div class="meta"><time datetime="'+escape(item.date)+'">'+escape(date)+'</time>'+(item.sample?'<span>サンプル記録</span>':'')+'<span>'+escape(item.minutes)+'分</span></div>'+
 (!linked?'<h3>'+(w?'<a href="'+workHref(w)+'">'+escape(item.game)+'</a>':escape(item.game))+'</h3>':'')+'<p>'+escape(item.note)+'</p>'+
 (item.reflection?'<details><summary>考察を読む</summary><p>'+escape(item.reflection)+'</p></details>':'')+
 (linked?'<a class="more" href="/diary/'+encodeURIComponent(item.id)+'">プレイ日記で見る</a>':'')+'</div>'+
 (url?img(url,item.game+'の参考画像','loading="lazy"'):'')+'</article>';
}
function diaryIndex() {
 return entries().map((item,i)=>{
  const [year,month,day]=item.date.split('-');
  const work=resolveWork(item), image=safeImage(item.image);
  const destination=work?workHref(work)+'/diary/'+encodeURIComponent(item.id):'';
  const picture=image?img(image,item.game+'の参考画像',i===0?'':'loading="lazy"'):'';
  return `<article id="${escape(item.id)}" class="journal-entry diary-entry${image?' with-image':''}${i===0?' journal-latest':''}">
   <header class="journal-date"><time datetime="${escape(item.date)}"><small>${escape(year)}</small><b>${escape(month)}.${escape(day)}</b></time></header>
   <div class="journal-copy"><p class="journal-meta">${i===0?'<strong>最新の記録</strong>':''}${item.sample?'<span>サンプル記録</span>':''}<span>${escape(item.minutes)}分</span></p>
   <h2>${work?`<a href="${destination}">${escape(item.game)}</a>`:escape(item.game)}</h2>
   <p class="journal-note">${escape(item.note)}</p>
   ${item.reflection?`<details><summary>考察を読む</summary><p>${escape(item.reflection)}</p></details>`:''}</div>
   ${picture?(destination?`<a class="journal-image-link" href="${destination}" aria-label="${escape(item.game)}の作品詳細">${picture}</a>`:picture):''}
  </article>`;
 }).join('');
}
function diaryPage(target) {
 return '<div class="diary-page"><header class="diary-title"><div><h1>プレイ日記</h1><p>遊んだあとに残った、ひとつの気づき。</p></div><span>新着順</span></header><details class="entry-form"><summary>モックで記録を追加</summary><form id="diary-form"><div class="form-grid"><label>プレイ日<input name="date" type="date" required></label><label>作品名<select name="game" required><option value="">作品を選択</option>'+works.map(w=>'<option>'+escape(w.title)+'</option>').join('')+'</select></label><label>プレイ時間（分）<input name="minutes" type="number" min="1" step="1" required></label></div><label>ひとこと<textarea name="note" rows="2" required></textarea></label><label>画像URL（任意）<input name="image" type="url" placeholder="https://"></label><label>考察（任意）<textarea name="reflection" rows="2"></textarea></label><button class="solid">記録を追加</button><output aria-live="polite"></output></form></details><section id="entry-list" aria-label="新着順の記録">'+diaryIndex()+'</section></div>';
}
function bindDiary(target) {
 const form=document.querySelector('#diary-form'), list=document.querySelector('#entry-list');
 const selected=target&&document.getElementById(target);
 if(selected){selected.classList.add('selected');requestAnimationFrame(()=>selected.scrollIntoView({block:'center'}));}
 form.addEventListener('submit',e=>{
  e.preventDefault();
  const values=Object.fromEntries(new FormData(form));
  const report=form.querySelector('output');
  if(!values.note.trim()){report.textContent='ひとことを入力してください。';return;}
  if(values.image&&!safeImage(values.image)){report.textContent='画像URLは https:// で始まるものを入力してください。';return;}
  const item={...values,workId:resolveWork(values)?.id,id:'local-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),minutes:Number(values.minutes),sample:true};
  localDiary=[...localDiary,item];
  let persisted=true;
  try{localStorage.setItem(storageKey,JSON.stringify(localDiary));}catch{persisted=false;}
  list.innerHTML=diaryIndex();
  form.reset();
  report.textContent=persisted?'サンプル記録をこのブラウザーに保存しました。':'この画面に記録を追加しました。ブラウザーの保存領域は利用できません。';
 });
}
function galleryHTML(pictures){
 return '<figure id="gallery" tabindex="0" aria-label="作品画像ギャラリー。左右キーでも画像を切り替えられます"><div class="gallery-main"><button type="button" class="gallery-open" aria-label="画像を拡大"><img id="gallery-img" alt=""></button></div><div class="gallery-bar"><button type="button" class="plain prev">前の画像</button><div class="thumbs">'+pictures.map((p,i)=>'<button type="button" data-index="'+i+'" aria-label="'+(i+1)+'枚目 '+escape(p.alt)+'">'+img(p.url,'')+'</button>').join('')+'</div><button type="button" class="plain next">次の画像</button></div><figcaption class="gallery-caption"><span id="gallery-text" aria-live="polite"></span><a id="gallery-source" target="_blank" rel="noopener noreferrer"></a></figcaption></figure><dialog class="lightbox" aria-label="拡大画像"><img id="light-img" alt=""><div class="gallery-bar"><button type="button" class="plain prev">前の画像</button><button type="button" class="plain close">閉じる</button><button type="button" class="plain next">次の画像</button></div></dialog>';
}
function workPage(w,pictures,sourceEntry) {
 const linked=entries().filter(d=>resolveWork(d)?.id===w.id);
 const origin=linked.find(entry=>entry.id===sourceEntry);
 const archiveTime=recordTime(w);
 const source=thumbnailSources[w.id];
 const visual=pictures.length>1?galleryHTML(pictures):
  pictures.length?img(pictures[0].url,pictures[0].alt):
  safeImage(w.cover)?img(w.cover,w.title):
  source?'<div class="single-cover">'+tileImage(w,true)+'<a class="more" target="_blank" rel="noopener noreferrer" href="'+escape(source)+'">掲載画像の出典</a></div>':'';
 const story=(w.sections??[]).filter(([heading,content])=>heading&&content);
 const facts=[
  ['機種', [platforms[w.platform],w.device].filter(Boolean).join(' ／ ')||'未分類'],
  ['ジャンル',w.genre||'未分類'],['プレイ時期',w.period||recordPeriod(w)],['評価',w.grade||'記録なし']
 ];
 if(w.time&&archiveTime!==w.time)facts.push(['記録の時間',archiveTime]);
 return `<article class="work-page">
  <nav class="work-nav" aria-label="作品詳細の導線">
   <a href="${origin?'/diary/'+encodeURIComponent(origin.id):'/timeline'}">${origin?'日記の記録に戻る':'プレイ年表に戻る'}</a>
   ${linked.length?'<button type="button" class="text-button" id="read-work-diary">この作品の日記を見る</button>':''}
  </nav>
  <header class="work-heading">
   <div><p class="eyebrow">${escape(w.theme||w.genre)}</p><h1>${escape(w.title)}</h1></div>
   <p class="work-hours"><small>プレイ記録</small><strong>${escape(w.time||archiveTime)}</strong></p>
  </header>
  ${visual?`<div class="work-visual">${visual}</div>`:''}
  <dl class="work-facts">${facts.map(([label,value])=>`<div><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>
  ${w.achievement?`<section class="achievement-feature"><h2>実績</h2><p>${escape(w.achievement)}</p></section>`:''}
  <div class="work-reading${story.length?' with-story':''}${linked.length?' with-diary':''}">
   ${story.length?`<div class="work-story">${w.headline?`<p class="meaning">${escape(w.headline)}</p>`:''}
    ${story.map(([heading,content])=>`<section><h2>${escape(heading)}</h2><p>${escape(content)}</p></section>`).join('')}</div>`:''}
   ${linked.length?`<section class="linked-diary" id="work-diary" tabindex="-1"><h2>この作品のプレイ日記</h2>${linked.map(x=>entryHTML(x,true)).join('')}</section>`:''}
  </div>
 </article>`;
}
function bindGallery(pictures){
 const figure=document.querySelector('#gallery'), dialog=document.querySelector('.lightbox');
 let index=0;
 const open=figure.querySelector('.gallery-open');
 function update(next){
  index=(next+pictures.length)%pictures.length;
  const p=pictures[index];
  for(const image of [figure.querySelector('#gallery-img'),dialog.querySelector('#light-img')]){
   image.src=safeImage(p.url);
   image.alt=p.alt;
  }
  figure.querySelector('#gallery-text').textContent=(index+1)+' / '+pictures.length+'　'+p.caption;
  const source=figure.querySelector('#gallery-source');
  source.textContent=p.source?'公式画像の出典':'';
  if(p.source)source.href=p.source;else source.removeAttribute('href');
  figure.querySelectorAll('[data-index]').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
 }
 for(const el of [figure,dialog]){
  el.querySelector('.prev').onclick=()=>update(index-1);
  el.querySelector('.next').onclick=()=>update(index+1);
  el.addEventListener('keydown',e=>{
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();update(index+(e.key==='ArrowLeft'?-1:1));}
  });
 }
 figure.querySelectorAll('[data-index]').forEach(button=>button.onclick=()=>update(Number(button.dataset.index)));
 let suppressClickUntil=0;
 open.onclick=()=>{if(performance.now()>=suppressClickUntil)dialog.showModal();};
 dialog.querySelector('.close').onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{if(e.target===dialog) dialog.close();});
 dialog.addEventListener('close',()=>open.focus());
 let start=null;
 open.addEventListener('pointerdown',e=>{start=e.pointerType==='touch'?[e.clientX,e.clientY]:null;});
 open.addEventListener('pointercancel',()=>{start=null;});
 open.addEventListener('pointerup',e=>{
  if(!start)return;
  const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;
  if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)){
   update(index+(dx<0?1:-1));
   suppressClickUntil=performance.now()+450;
  }
 });
 update(0);
}
function render(){
 // URL の /timeline や /work/作品ID を読んで、出す画面を決める（# は使わない）
 const [path='',id='',sourcePage='',sourceEntry='']=location.pathname.replace(/^\/+|\/+$/g,'').split('/').map(decodeURIComponent);
 let route=path||'home', title='';
 const target=path==='diary'?id:'';
 if(path==='timeline'){main.innerHTML=timeline();bindTimeline();title='プレイ年表';}
 else if(path==='diary'){main.innerHTML=diaryPage(target);bindDiary(target);title='プレイ日記';}
 else if(path==='work'){
  const w=works.find(x=>x.id===id);
  route=sourcePage==='diary'?'diary':'timeline';
  if(w){
   const pictures=gallery.filter(p=>p.workId===w.id).sort((a,b)=>a.order-b.order);
   main.innerHTML=workPage(w,pictures,sourcePage==='diary'?sourceEntry:'');
   if(pictures.length>1)bindGallery(pictures);
   document.querySelector('#read-work-diary')?.addEventListener('click',()=>document.querySelector('#work-diary').focus());
   title=w.title;
  }else{main.innerHTML='<header class="page-top"><h1>作品が見つかりません</h1><a class="more" href="/timeline">プレイ年表に戻る</a></header>';}
 }else{main.innerHTML=home();route='home';}
 main.dataset.page=path||'home';
 document.title=(title?title+'｜':'')+SITE_NAME+(PERSON?'｜'+PERSON:'');
 document.querySelectorAll('[data-nav]').forEach(a=>{
  if(a.dataset.nav===route)a.setAttribute('aria-current',path==='work'?'location':'page');else a.removeAttribute('aria-current');
 });
 window.scrollTo(0,0);
}
// サイトの中のリンクは、ページを読み直さずに画面だけ切り替える（URL は /timeline などに変わる）
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href]');
 if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.target)return;
 const url=new URL(a.href,location.href);
 if(url.origin!==location.origin||url.pathname.startsWith('/images/'))return;
 if(url.hash&&url.pathname===location.pathname)return;
 e.preventDefault();
 if(url.pathname!==location.pathname)history.pushState(null,'',url.pathname);
 render();main.focus({preventScroll:true});
});
window.addEventListener('popstate',()=>{render();main.focus({preventScroll:true});});
window.addEventListener('hashchange',()=>{if(location.hash==='#content')main.focus({preventScroll:true});});
main.addEventListener('error',e=>{
 const image=e.target;
 if(image.tagName==='IMG'&&image.closest('.diary-entry')){image.closest('.diary-entry').classList.remove('with-image');(image.closest('.journal-image-link')||image).remove();}
 if(image.tagName==='IMG'&&image.closest('.thumb'))image.remove();
},true);
render();
