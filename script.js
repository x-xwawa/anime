'use strict';
const $=id=>document.getElementById(id), cats=['すべて','漫画','アニメ','映画','ゲーム','その他'], groups={あ:'あいうえおぁぃぅぇぉ',か:'かきくけこがぎぐげご',さ:'さしすせそざじずぜぞ',た:'たちつてとだぢづでどっ',な:'なにぬねの',は:'はひふへほばびぶべぼぱぴぷぺぽ',ま:'まみむめも',や:'やゆよゃゅょ',ら:'らりるれろ',わ:'わをんゔ'}, statuses=['planned','doing','done','hold','dropped'];
let works=[], category='すべて', initial='', page=1, opened=new Set(), exactPeriod='', exactSeries='', failed=false;const size=20;
// スマホだけ20件ずつ表示。CSSと同じ境界幅を使用。
const mobileMode=window.matchMedia("(max-width: 767px)");
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
function btn(text,fn,cls=''){const b=el('button',cls,text);b.type='button';b.onclick=fn;return b}
function link(url,cls,text,label){try{const u=new URL(url,location.href);if(!['http:','https:'].includes(u.protocol))return null;const a=el('a',cls,text);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';a.title=label;a.setAttribute('aria-label',label);return a}catch{return null}}
function period(w){const m=/^(\d{4})(?:-(\d{2}))?/.exec(w.releaseDate||'');return m?m[1]+'年'+(m[2]&&+m[2]>=1&&+m[2]<=12?['冬','春','夏','秋'][Math.floor((+m[2]-1)/3)]:''):''}
const categoryStatusLabels = {
  'アニメ': ['見たい','視聴中','視聴済','保留','途中'],
  '映画': ['見たい','視聴中','視聴済','保留','途中'],
  '漫画': ['読みたい','読書中','読了','積読','途中'],
  'ゲーム': ['やりたい','プレイ中','プレイ済','保留','途中'],
  'その他': ['気になる','進行中','済','保留','途中'],
  'すべて': ['見たい・読みたい等','視聴中・読書中等','視聴済・読了等','保留・積読','途中']
};
function categoryStatusLabel(category, status) {
  return (categoryStatusLabels[category] || categoryStatusLabels['その他'])[['planned','doing','done','hold','dropped'].indexOf(status)] || '';
}
function statusLabel(w){return categoryStatusLabel(w.category,w.status)}
function syncStatusOptions(){for(const o of $('status').options)if(o.value)o.textContent=categoryStatusLabel(category,o.value);}
function change(){page=1;opened.clear();render();$('list').scrollTop=0;}
function selectSeries(value){
  exactSeries=String(value).trim();
  category='すべて'; initial=''; exactPeriod='';
  for(const id of ['search','year','season','status','tag']) $(id).value='';
  $('favorite').checked=false;
  change();
  if(mobileMode.matches) $('filters').scrollIntoView({block:'nearest'});
}
function compareDate(a,b,key,dir){return !a[key]&&!b[key]?0:!a[key]?1:!b[key]?-1:dir*a[key].localeCompare(b[key])}
function filtered(){const q=norm($('search').value.trim());return works.filter(w=>{const p=period(w), head=norm(w.indexKey||(/^[a-z0-9]/i.test(w.title)?w.title:w.reading||w.title))[0]||'';return (category==='すべて'||w.category===category)&&(!initial||(groups[initial]?groups[initial].includes(head):initial==='0-9'?/\d/.test(head):initial===head))&&(!exactSeries||String(w.series||'').trim()===exactSeries)&&(!exactPeriod||p===exactPeriod)&&(!$('year').value||p.startsWith($('year').value+'年'))&&(!$('season').value||p.endsWith($('season').value))&&(!$('status').value||w.status===$('status').value)&&(!$('favorite').checked||w.favorite)&&(!$('tag').value||(w.tags||[]).includes($('tag').value))&&norm([w.title,w.reading,...(w.aliases||[]),w.staff,w.studio,...(w.tags||[])].join(' ')).includes(q)}).sort((a,b)=>{const kana=()=>norm(a.reading||a.title).localeCompare(norm(b.reading||b.title),'ja');switch($('sort').value){case 'series':return (a.series||a.title).localeCompare(b.series||b.title,'ja')||(a.seriesOrder||0)-(b.seriesOrder||0)||kana();case 'old':return compareDate(a,b,'releaseDate',1)||kana();case 'new':return compareDate(a,b,'releaseDate',-1)||kana();case 'watchOld':return compareDate(a,b,'completedAt',1)||kana();case 'watchNew':return compareDate(a,b,'completedAt',-1)||kana();default:return kana()}})}
function makeRow(w){const entry=el('article','entry'),row=el('div','line');entry.append(row);const heart=el('span');if(w.favorite){const b=btn('♥',()=>{$('favorite').checked=!$('favorite').checked;change()},'heart');b.setAttribute('aria-label','お気に入り作品を絞り込む');heart.append(b)}row.append(heart,btn(statusLabel(w),()=>{$('status').value=$('status').value===w.status?'':w.status;change()},'status '+w.status));const title=el('div','worktitle'),name=btn(w.title,()=>{if(opened.has(w.id))opened.delete(w.id);else opened.add(w.id);detail.hidden=!opened.has(w.id);name.setAttribute('aria-expanded',String(!detail.hidden));},'name');name.setAttribute('aria-expanded',String(opened.has(w.id)));title.append(name);if(period(w))title.append(btn('('+period(w)+')',()=>{exactPeriod=exactPeriod===period(w)?'':period(w);$('year').value='';$('season').value='';change()},'period'));if(w.officialUrl){const a=link(w.officialUrl,'official','','公式サイト（別タブ）');if(a){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 16 16');svg.setAttribute('aria-hidden','true');const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d','M9 2h5v5 M14 2L7 9 M7 3H3a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V9');path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.5');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');svg.append(path);a.append(svg);title.append(a)}}row.append(title,el('span','kind',w.category));const clip=el('span','clip-slot');if(w.illustrationUrl){const a=link(w.illustrationUrl,'clip','✎','関連イラスト');if(a)clip.append(a)}row.append(clip,el('span','date',(w.completedAt||'').replaceAll('-','.')));const detail=el('div','detail');detail.hidden=!opened.has(w.id);for(const [label,value] of [['読み',w.reading],['公開日',w.releaseDate],['監督・作者',w.staff],['制作',w.studio],['話数・巻数',w.total],['進捗',w.progress],['開始日',w.startedAt],['完了日',w.completedAt],['再視聴',w.rewatchCount],['シリーズ',w.series],['メモ',w.publicMemo]])if(value){if(label==='シリーズ'&&String(value).trim()){const p=el('p','series-detail','シリーズ：');const b=btn(String(value).trim(),()=>selectSeries(value),'series-link');b.title='同じシリーズの作品を表示';p.append(b);detail.append(p)}else detail.append(el('p','',label+'：'+value));}const tags=el('div','tags');for(const t of w.tags||[])tags.append(btn(t,()=>{$('tag').value=t;change()}));detail.append(tags);entry.append(detail);return entry}
function render(){syncStatusOptions();const all=filtered(), max=Math.max(1,Math.ceil(all.length/size));page=Math.min(page,max);$('count').textContent=all.length+' / '+works.length+' works';const mobile=mobileMode.matches;const visible=mobile?all.slice((page-1)*size,page*size):all;const fragment=document.createDocumentFragment();for(const w of visible)fragment.append(makeRow(w));$('list').replaceChildren(fragment);if(!all.length)$('list').append(el('p','empty',failed?'作品データを読み込めませんでした。通信状況をご確認のうえ、ページを再読み込みしてください。':works.length?'該当する作品がありません。':'まだ作品が登録されていません。'));$('categories').querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.textContent===category));$('initials').querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.textContent===initial));const filters=$('filters');filters.replaceChildren();const add=(label,clear)=>filters.append(btn(label+' ×',()=>{clear();change()}));if(exactSeries)add('シリーズ：'+exactSeries,()=>exactSeries='');if(exactPeriod)add(exactPeriod,()=>exactPeriod='');if(initial)add(initial,()=>initial='');for(const [id,label] of [['year','年'],['season',''],['status',''],['tag','']])if($(id).value)add($(id).selectedOptions[0].textContent+(id==='year'?'年':''),()=>$(id).value='');if($('favorite').checked)add('♥',()=>$('favorite').checked=false);const nav=$('pages');nav.replaceChildren();nav.hidden=!mobile;if(!mobile)return;function go(n){page=n;opened.clear();render();$('list').scrollTop=0;if(innerWidth<=767)$('list').scrollIntoView({block:'start'})}const prev=btn('◀',()=>go(page-1));prev.disabled=page===1;nav.append(prev);let last=0;for(let n=1;n<=max;n++){if(n!==1&&n!==max&&Math.abs(n-page)>1&&!(page===1&&n===3)&&!(page===max&&n===max-2))continue;if(last&&n-last>1)nav.append(el('span','','…'));const b=btn(String(n),()=>go(n),n===page?'active':'');if(n===page)b.setAttribute('aria-current','page');nav.append(b);last=n}const next=btn('▶',()=>go(page+1));next.disabled=page===max;nav.append(next)}
for(const c of cats)$('categories').append(btn(c,()=>{category=c;if(c==='すべて')exactSeries='';change()}));for(const h of [...Object.keys(groups),...'abcdefghijklmnopqrstuvwxyz','0-9'])$('initials').append(btn(h,()=>{initial=initial===h?'':h;change()}));for(const id of ['search','sort','year','season','status','favorite','tag'])$(id).addEventListener(id==='search'?'input':'change',()=>{if(id==='year'||id==='season')exactPeriod='';change()});$('advanced').onclick=()=>{$('extra').hidden=!$('extra').hidden;$('advanced').setAttribute('aria-expanded',String(!$('extra').hidden))};$('random').onclick=()=>{const a=filtered();if(!a.length)return;const i=Math.floor(Math.random()*a.length);page=Math.floor(i/size)+1;opened=new Set([a[i].id]);render();$('list').children[mobileMode.matches?i%size:i]?.scrollIntoView({block:'nearest'})};
// 画面幅がPC・スマホの境界をまたいだら一覧を再構築。
function onModeChange(){page=1;render();$('list').scrollTop=0;}
if(mobileMode.addEventListener)mobileMode.addEventListener('change',onModeChange);else mobileMode.addListener(onModeChange);
let cancelled=false;function enter(){$('loading').hidden=true;$('main').inert=false;document.body.style.overflow='';}function cancel(){cancelled=true;enter()}$('cancel').onclick=cancel;$('close').onclick=cancel;document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('loading').hidden)cancel()});document.body.style.overflow='hidden';
// 公開テーブルだけを匿名APIで取得。管理者セッションは使用しない。
const publicColumns='id,title,reading,category,release_date,status,favorite,aliases,tags,official_url,illustration_url,series,series_order,staff,studio,index_key,completed_at,public_memo';
function mapPublicWork(w){return {id:w.id,title:w.title,reading:w.reading||'',category:w.category,releaseDate:w.release_date||'',status:w.status,favorite:!!w.favorite,aliases:w.aliases||[],tags:w.tags||[],officialUrl:w.official_url||'',illustrationUrl:w.illustration_url||'',series:w.series||'',seriesOrder:w.series_order||0,staff:w.staff||'',studio:w.studio||'',indexKey:w.index_key||'',completedAt:w.completed_at||'',publicMemo:w.public_memo||''}}
async function loadPublicWorks(){
  const c=window.XXMEMO_CONFIG;
  if(!c?.url||!c?.key)throw Error('Supabase configuration missing');
  const result=[];let offset=0;
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),30000);
  try{
    while(true){
      const params=new URLSearchParams({select:publicColumns,order:'id.asc',limit:'500',offset:String(offset)});
      const response=await fetch(c.url+'/rest/v1/works?'+params,{headers:{apikey:c.key},cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
      if(!response.ok)throw Error('HTTP '+response.status);
      const rows=await response.json();
      if(!Array.isArray(rows))throw Error('Invalid works response');
      if(!rows.length)break;
      result.push(...rows.map(mapPublicWork));offset+=rows.length;
    }
    return result;
  }finally{clearTimeout(timer)}
}
(async()=>{const start=performance.now();try{works=await loadPublicWorks()}catch(e){failed=true;console.error(e)}for(const [id,values] of [['year',[...new Set(works.map(w=>period(w).slice(0,4)).filter(Boolean))].sort().reverse()],['tag',[...new Set(works.flatMap(w=>w.tags||[]))].sort()]]){$(id).append(new Option('すべて',''),...values.map(v=>new Option(v,v)))}render();if(!cancelled)setTimeout(enter,Math.max(0,1800-(performance.now()-start)))})();
