'use strict';
// Wikimedia Action API: only the search query and public entity IDs are sent.
(() => {
 const el=id=>document.getElementById(id), endpoint='https://www.wikidata.org/w/api.php';
 const result=el('metaResults'), preview=el('metaPreview'), msg=el('metaMessage');
 let pending=null, last=0;
 const say=s=>{msg.textContent=s};
 let generation=0; const reset=()=>{generation++;pending=null;preview.hidden=true;preview.replaceChildren();result.replaceChildren();say('');};
 for(const id of ['new','logout']) el(id).addEventListener('click',reset);
 el('list').addEventListener('click',reset);
 async function wiki(params){
  const url=new URL(endpoint);url.search=new URLSearchParams({format:'json',origin:'*',maxlag:'5',...params});
  const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000),headers:{'Api-User-Agent':'xxmemo/0.3.5 (https://xxmemo.net/)'}});
  if(!r.ok)throw Error('Wikidata HTTP '+r.status);const d=await r.json();if(d.error)throw Error(d.error.info||'Wikidata API error');return d;
 }
 const values=(e,p)=>{const a=(e.claims?.[p]||[]).filter(x=>x.rank!=='deprecated'&&x.mainsnak?.snaktype==='value');const preferred=a.filter(x=>x.rank==='preferred');return (preferred.length?preferred:a).map(x=>x.mainsnak.datavalue?.value).filter(x=>x!=null)};
 const ids=(e,p)=>values(e,p).map(x=>x.id).filter(x=>/^Q\d+$/.test(x||''));
 const label=e=>e?.labels?.ja?.value||e?.labels?.en?.value||'';
 function dateValue(x){if(!x||!x.calendarmodel?.endsWith('/Q1985727')||x.precision<9)return '';const m=/^\+(\d{4})-(\d{2})-(\d{2})T/.exec(x.time||'');if(!m)return '';return m[1]+(x.precision>=10&&+m[2]>=1&&+m[2]<=12?'-'+m[2]+(x.precision>=11&&+m[3]>=1&&+m[3]<=31?'-'+m[3]:''):'')}
 function dates(e,category){const publication=e.claims?.P577||[];const start=['アニメ','その他'].includes(category)?(e.claims?.P580||[]):[];const list=[...publication,...start].filter(x=>x.rank!=='deprecated'&&x.mainsnak?.snaktype==='value').map(x=>({date:dateValue(x.mainsnak.datavalue?.value),jp:['P291','P3005','P17'].some(p=>(x.qualifiers?.[p]||[]).some(q=>q.datavalue?.value?.id==='Q17'))})).filter(x=>x.date);const j=list.filter(x=>x.jp);return {date:(j.length?j:list).map(x=>x.date).sort()[0]||'',jp:!!j.length};}
 function period(d){if(!d)return '';const [y,m]=d.split('-');return y+'年'+(m?['冬','春','夏','秋'][Math.floor((+m-1)/3)]||'':'');}
 const titleOf=e=>values(e,'P1476').find(x=>x.language==='ja')?.text||label(e);
 function classify(e,types){const t=ids(e,'P31');const names=t.map(i=>[types[i]?.labels?.ja?.value,types[i]?.labels?.en?.value].filter(Boolean).join(' ')).join(' ').toLowerCase();
 if(/一覧記事|曖昧さ回避|架空の兵器|架空のキャラクター|fictional character|fictional weapon|wikimedia list|disambiguation|human|人間|franchise|メディアフランチャイズ/.test(names))return '';
 if(t.includes('Q8274')||t.includes('Q7889')||/video game|computer game|コンピュータゲーム|ビデオゲーム|ゲームソフト/.test(names))return 'ゲーム';
 if(t.includes('Q21198342')||/manga|漫画作品|漫画シリーズ/.test(names))return '漫画';
 if(/anime|アニメ|original video animation/.test(names)||t.includes('Q1107'))return 'アニメ';
 if(t.includes('Q11424')||/film|映画/.test(names))return '映画';
 if(/television series|television program|テレビ番組|テレビドラマ|novel|小説|book|書籍|comic book|舞台作品|play \(theatre\)/.test(names))return 'その他';return '';}
 async function entities(items,props='labels|aliases|claims'){const out={};for(let i=0;i<items.length;i+=40){const a=await wiki({action:'wbgetentities',ids:items.slice(i,i+40).join('|'),props,languages:'ja|en'});Object.assign(out,a.entities||{});}return out;}
 function positive(e,p){const a=values(e,p).map(x=>Number(x.amount)).filter(x=>Number.isSafeInteger(x)&&x>0&&x<=2147483647);return a.length===1?String(a[0]):''}
 function safeUrl(x){try{const u=new URL(x);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}}
 function showError(e){say('取得できませんでした：'+e.message+'。時間をおいて再検索するか、手入力してください。');}
 async function search(){if(busy)return;const q=el('metaQuery').value.trim()||el('title').value.trim();if(!q){say('作品名を入力してください。');return}if(Date.now()-last<1000){say('少し間隔を空けて検索してください。');return}last=Date.now();reset();const token=generation,filter=el('metaCategory').value;say('作品候補を確認中…');await task(async()=>{try{const d=await wiki({action:'wbsearchentities',search:q,language:el('metaLang').value,uselang:'ja',type:'item',limit:'30'});const items=[...new Set((d.search||[]).map(x=>x.id).filter(x=>/^Q\d+$/.test(x)))];const es=await entities(items);const ts=await entities([...new Set(Object.values(es).flatMap(e=>ids(e,'P31')))],'labels');if(token!==generation)return;let count=0;for(const id of items){const e=es[id];if(!e)continue;const category=classify(e,ts),title=titleOf(e);if(!category||!title||(filter!=='all'&&category!==filter))continue;const b=document.createElement('button');b.type='button';const date=dates(e,category).date;b.textContent=title+(date?'（'+period(date)+'）':'');const kind=document.createElement('small');kind.textContent=category;b.append(kind);b.addEventListener('click',()=>detail(id,e,category));result.append(b);count++;}say(count?count+' 件の作品候補。公開時期は登録データによる候補です。':'該当する作品候補がありません。種別を「すべての作品」にするか、別名・英語・手入力をお試しください。')}catch(e){showError(e)}})}
 async function detail(id,e,category){if(busy||!/^Q\d+$/.test(id))return;preview.hidden=true;pending=null;say('情報取得中…');await task(async()=>{try{
  const title=titleOf(e);if(!title)throw Error('作品名が取得できません');
  const dateInfo=dates(e,category);
  const staffProps=[['P50','著者'],['P57','監督'],['P58','脚本'],['P86','音楽']];
  const linked=[...new Set([...ids(e,'P272'),...ids(e,'P178'),...ids(e,'P123'),...ids(e,'P179'),...staffProps.flatMap(([p])=>ids(e,p))])].slice(0,45);
  let names={};if(linked.length){try{const a=await wiki({action:'wbgetentities',ids:linked.join('|'),props:'labels',languages:'ja|en'});names=a.entities||{}}catch{/* optional metadata remains blank */}}
  const resolve=p=>ids(e,p).map(i=>label(names[i])).filter(Boolean);
  const unique=a=>[...new Set(a.filter(Boolean))];
  const aliases=unique([e.labels?.ja?.value,e.labels?.en?.value,...(e.aliases?.ja||[]).map(x=>x.value),...(e.aliases?.en||[]).map(x=>x.value)].filter(x=>x!==title)).join('、');
  const data={title,aliases,release_date:dateInfo.date,official_url:'',studio:unique([...resolve('P272'),...resolve('P178'),...resolve('P123')]).join('、'),staff:staffProps.map(([p,n])=>resolve(p).length?n+'：'+resolve(p).join('、'):'').filter(Boolean).join(' / '),series:resolve('P179').join('、'),total_episodes:category==='漫画'?positive(e,'P478'):['アニメ','映画'].includes(category)?positive(e,'P1113'):''};
  const official=values(e,'P856').map(safeUrl).find(u=>u&&!/(^|\.)(wikipedia\.org|wikidata\.org|fandom\.com|wikia\.com|wikimedia\.org|wikiwiki\.jp|atwiki\.jp|wikipedia\.com)$/i.test(new URL(u).hostname))||'';pending={data,category};preview.replaceChildren();preview.hidden=false;
  const head=document.createElement('p');head.textContent=title+(dateInfo.date?'（'+period(dateInfo.date)+'）':'');preview.append(head);
  const source=document.createElement('a');source.href='https://www.wikidata.org/wiki/'+id;source.target='_blank';source.rel='noopener noreferrer';source.textContent='取得元を確認 ↗';preview.append(source);
  const note=document.createElement('p');note.textContent='カテゴリー：'+category+'。'+(dateInfo.jp?'日本と明示された公開日を優先しています。':'日本公開日は未確認です。取得した日付は候補として確認してください。');preview.append(note);
  const dl=document.createElement('dl');for(const [k,n] of [['title','作品名'],['aliases','別名'],['release_date','公開日候補'],['studio','制作・出版社等'],['staff','スタッフ'],['series','シリーズ'],['total_episodes','全話数・巻数']]){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=n;dd.textContent=data[k]||'未取得';dl.append(dt,dd)}preview.append(dl);
  const linkBox=document.createElement('div');linkBox.className='official-review';const searchLink=document.createElement('a');searchLink.href='https://www.google.com/search?'+new URLSearchParams({q:title+' '+category+' 公式サイト'});searchLink.target='_blank';searchLink.rel='noopener noreferrer';searchLink.textContent='公式サイトを検索 ↗';linkBox.append(searchLink);
  const labelUrl=document.createElement('label');labelUrl.textContent='公式URL候補（任意・修正可能）';const urlInput=document.createElement('input');urlInput.type='url';urlInput.placeholder='https://...';urlInput.value=official;labelUrl.append(urlInput);linkBox.append(labelUrl);
  if(official){const a=document.createElement('a');a.href=official;a.target='_blank';a.rel='noopener noreferrer';a.textContent='取得したURL候補を開く ↗';linkBox.append(a)}
  const urlNotice=document.createElement('p');urlNotice.textContent=official?'公式URL候補を取得しました。リンク先を確認してから保存してください。':'公式URL未取得。公式サイトを検索して入力できます。';linkBox.append(urlNotice);preview.append(linkBox);

  const row=document.createElement('p');row.className='meta-public-preview';row.textContent=title+(dateInfo.date?'（'+period(dateInfo.date)+'）':'')+'　'+category;preview.append(row);const updatePreview=()=>{row.textContent=title+(dateInfo.date?'（'+period(dateInfo.date)+'）':'')+(safeUrl(urlInput.value.trim())?' ↗':'')+'　'+category;};urlInput.addEventListener('input',updatePreview);updatePreview();

  const apply=document.createElement('button');apply.type='button';apply.textContent='取得情報を入力欄に反映';apply.addEventListener('click',()=>{if(busy||!pending)return;const raw=urlInput.value.trim(),u=safeUrl(raw);if(raw&&(!u||/(^|\.)(wikipedia\.org|wikidata\.org|fandom\.com|wikia\.com|wikimedia\.org|wikiwiki\.jp|atwiki\.jp|wikipedia\.com)$/i.test(new URL(u).hostname))){say('公式URLを確認してください。');return}const entries=Object.entries({...pending.data,official_url:u,category:pending.category}).filter(([,v])=>v!=='');if(entries.some(([k,v])=>el(k).value&&el(k).value!==v)&&!confirm('取得できた項目について、現在の入力を上書きしますか？ 感想・進捗・状態は変更しません。'))return;for(const [k,v] of entries)el(k).value=v;el('category').dispatchEvent(new Event('change'));say('入力欄に反映しました。'+(u?'公式URL候補も反映しました。':'公式URLは未取得です。既存の入力は保持しました。')+' 内容を確認してから保存してください。');});preview.append(apply);say('候補情報を取得しました。');
 }catch(e){showError(e)}})}
 window.XXMEMO_METADATA = Object.freeze({period, async search(q,category,lang){
 const d=await wiki({action:'wbsearchentities',search:q,language:lang,uselang:'ja',type:'item',limit:'15'});
 const items=[...new Set((d.search||[]).map(x=>x.id).filter(x=>/^Q\d+$/.test(x)))];
 const es=await entities(items), ts=await entities([...new Set(Object.values(es).flatMap(e=>ids(e,'P31')))],'labels');
 return items.map(id=>{const e=es[id];if(!e||classify(e,ts)!==category)return null;const title=titleOf(e);if(!title)return null;
 const official_url=values(e,'P856').map(safeUrl).find(u=>u&&!/(^|\.)(wikipedia\.org|wikidata\.org|fandom\.com|wikia\.com|wikimedia\.org|wikiwiki\.jp|atwiki\.jp|wikipedia\.com)$/i.test(new URL(u).hostname))||'';
 const aliases=[...new Set([e.labels?.ja?.value,e.labels?.en?.value,...(e.aliases?.ja||[]).map(x=>x.value),...(e.aliases?.en||[]).map(x=>x.value)].filter(x=>x&&x!==title))];
 return {title,release_date:dates(e,category).date,official_url,aliases};}).filter(Boolean);
 }});
 el('metaCategory').addEventListener('change',reset);el('metaSearch').addEventListener('click',search);el('metaQuery').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();search()}});
})();
