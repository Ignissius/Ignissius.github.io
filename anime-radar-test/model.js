import {normalizeCatalogUpdates} from './core/catalog-updates.js';
import {normalizeHeaderMode} from './core/header-themes.js';
export const VERSION = 2;
export const emptyCatalogPersonal=()=>({schema:1,units:{},ignoredWorks:[]});
export const LANGS = [['jp','JP Original'],['deSub','GER SUB'],['deDub','GER DUB'],['enSub','ENG SUB'],['enDub','ENG DUB']];
export const STATES = ['watch','seen','ignored'];
export const TYPES = {series:'Serie',movie:'Film',ova:'OVA'};
export const RELEASE = {airing:'Laufend',complete:'Abgeschlossen',upcoming:'Angekündigt',unknown:'Unbekannt'};
export const emptyState = () => ({version:VERSION, catalogUpdates:null, personal:{}, catalogPersonal:emptyCatalogPersonal(), ignoredSeries:[], manual:[], settings:{demo:false, country:'DE', language:'deDub', reducedMotion:false, layout:'list', headerMode:'calendar', hideSeen:false, hideIgnored:true}});
export const normalize = s => String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/ß/g,'ss').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const nonneg = x => Number.isSafeInteger(x)&&x>=0&&x<=100000;
export const validTotal = x => x===null||(nonneg(x)&&x>0);
export function cleanEpisodes(e,total){return [...new Set((Array.isArray(e)?e:[]).filter(n=>Number.isSafeInteger(n)&&n>=1&&(total===null?n<=100000:n<=total)))].sort((a,b)=>a-b);}
export function safeUrl(s){try{const u=new URL(s);return ['http:','https:'].includes(u.protocol)?u.href:null;}catch{return null;}}
const idOk=s=>typeof s==='string'&&/^[a-zA-Z0-9:_-]{1,160}$/.test(s)&&!['__proto__','constructor','prototype'].includes(s);
const str=(s,max=250)=>typeof s==='string'?s.trim().slice(0,max):'';
export function validateTitle(x){
 if(!x||!idOk(x.id)||!idOk(x.seriesId)||!str(x.title)||!str(x.season)||!TYPES[x.type]||!Object.hasOwn(TYPES,x.type)||!Object.hasOwn(RELEASE,x.release)||!validTotal(x.total))throw Error('Ungültiger Titel in der Sicherung.');
 const progress=Object.fromEntries(LANGS.map(([k])=>[k,x.progress?.[k]===null||x.progress?.[k]===undefined?null:nonneg(x.progress[k])&&(x.total===null||x.progress[k]<=x.total)?x.progress[k]:(()=>{throw Error('Ungültige Episodenzahl.');})()]));
 return {id:x.id,seriesId:x.seriesId,title:str(x.title),season:str(x.season),aliases:(Array.isArray(x.aliases)?x.aliases:[]).map(a=>str(a)).filter(Boolean).slice(0,40),type:x.type,total:x.total,release:x.release,progress,providers:(Array.isArray(x.providers)?x.providers:[]).map(p=>({name:str(p?.name,80),url:safeUrl(p?.url),country:p?.country==='AT'?'AT':'DE'})).filter(p=>p.name&&p.url).slice(0,20),source:'manual',description:str(x.description,500)};
}
export function validateBackup(input){
 if(!input||![1,VERSION].includes(input.version)||!input.personal||typeof input.personal!=='object'||Array.isArray(input.personal)||!Array.isArray(input.manual)||!Array.isArray(input.ignoredSeries))throw Error('Diese Datei ist keine kompatible Radar-Sicherung.');
 const manual=input.manual.map(validateTitle), ids=new Set();
 for(const a of manual){if(!a.id.startsWith('local:')||ids.has(a.id))throw Error('Doppelte oder ungültige lokale ID.');ids.add(a.id);}
 const personal={};for(const [id,p] of Object.entries(input.personal)){if(!idOk(id)||!p||!STATES.includes(p.status)||!Array.isArray(p.watched)||p.watched.some(n=>!nonneg(n)||n===0))throw Error('Ungültiger persönlicher Eintrag.');personal[id]={status:p.status,watched:cleanEpisodes(p.watched,manual.find(a=>a.id===id)?.total??null)};}
 if(input.ignoredSeries.some(id=>!idOk(id)))throw Error('Ungültige Serien-ID.');
 const catalogPersonal=emptyCatalogPersonal();
 if(input.version===VERSION){
  const c=input.catalogPersonal;
  if(!c||c.schema!==1||!c.units||typeof c.units!=='object'||Array.isArray(c.units)||!Array.isArray(c.ignoredWorks)||c.ignoredWorks.some(id=>!idOk(id)))throw Error('Ungültige Katalog-Sicherung.');
  catalogPersonal.ignoredWorks=[...new Set(c.ignoredWorks)];
  for(const [id,p] of Object.entries(c.units)){
   if(!idOk(id)||!p||![null,...STATES].includes(p.status)||!Array.isArray(p.watched)||p.watched.some(e=>!idOk(e)))throw Error('Ungültiger Katalog-Sehstand.');
   catalogPersonal.units[id]={status:p.status,watched:[...new Set(p.watched)]};
  }
 }
 const s=input.settings??{},defaults=emptyState().settings;
 return {version:VERSION,catalogUpdates:normalizeCatalogUpdates(input.catalogUpdates),personal,catalogPersonal,manual,ignoredSeries:[...new Set(input.ignoredSeries)],settings:{demo:typeof s.demo==='boolean'?s.demo:defaults.demo,country:s.country==='AT'?'AT':'DE',language:LANGS.some(([k])=>k===s.language)?s.language:defaults.language,reducedMotion:!!s.reducedMotion,layout:s.layout==='grid'?'grid':'list',headerMode:normalizeHeaderMode(s.headerMode),hideSeen:s.hideSeen===true,hideIgnored:typeof s.hideIgnored==='boolean'?s.hideIgnored:defaults.hideIgnored}};
}
const isCatalog=title=>title?.source==='catalog';
const savedCatalog=(state,id)=>Object.hasOwn(state.catalogPersonal.units,id)?state.catalogPersonal.units[id]:{status:null,watched:[]};
export function personalFor(state,title){
 if(isCatalog(title)){
  const p=savedCatalog(state,title.id);if(!p.watched.length)return {status:p.status,watched:[],unmapped:0};const ids=new Set(p.watched);
  return {status:p.status,watched:title.episodes.filter(e=>ids.has(e.id)).map(e=>e.number),unmapped:p.watched.filter(id=>!title.episodes.some(e=>e.id===id)).length};
 }
 const id=typeof title==='string'?title:title?.id;
 return Object.hasOwn(state.personal,id)?state.personal[id]:{status:null,watched:[]};
}
export const seriesIgnored=(state,title)=>(isCatalog(title)?state.catalogPersonal.ignoredWorks:state.ignoredSeries).includes(title.seriesId);
export const effectiveStatus=(state,title)=>seriesIgnored(state,title)?'ignored':personalFor(state,title).status;
export function changeStatus(state,title,status){
 if(status!==null&&!STATES.includes(status))throw Error('Unbekannter Status');
 if(isCatalog(title)){
  if(status===null){delete state.catalogPersonal.units[title.id];return;}
  const previous=savedCatalog(state,title.id);
  const watched=status==='seen'?[...new Set([...previous.watched,...title.episodes.map(e=>e.id)])]:previous.watched;
  state.catalogPersonal.units[title.id]={status,watched};return;
 }
 if(status===null){delete state.personal[title.id];return;}
 const previous=personalFor(state,title);
 const watched=status==='seen'&&title.total!==null?Array.from({length:title.total},(_,i)=>i+1):cleanEpisodes(previous.watched,title.total);
 state.personal[title.id]={status,watched};
}
export function setWatched(state,title,episodes){
 const watched=cleanEpisodes(episodes,title.total);
 if(isCatalog(title)){
  const known=new Set(title.episodes.map(e=>e.id)),selected=new Set(watched);
  const ids=[...savedCatalog(state,title.id).watched.filter(id=>!known.has(id)),...title.episodes.filter(e=>selected.has(e.number)).map(e=>e.id)];
  const complete=title.total!==null&&title.episodes.length===title.total&&title.episodes.every(e=>selected.has(e.number));
  state.catalogPersonal.units[title.id]={status:complete?'seen':'watch',watched:ids};return;
 }
 state.personal[title.id]={status:title.total!==null&&watched.length===title.total?'seen':'watch',watched};
}
export function restoreTitle(state,title){
 if(isCatalog(title)){
  const p=savedCatalog(state,title.id);
  const complete=title.total!==null&&title.episodes.length===title.total&&title.episodes.every(e=>p.watched.includes(e.id));
  state.catalogPersonal.units[title.id]={status:complete?'seen':p.watched.length?'watch':null,watched:p.watched};return;
 }
 const p=personalFor(state,title);
 if(p.watched.length)setWatched(state,title,p.watched);else changeStatus(state,title,null);
}
export const WATCH_PHASES=['ready','watching','waiting','unknown'];
export function watchPhase(state,title){
 const p=personalFor(state,title);
 if(p.watched.length||p.unmapped>0)return 'watching';
 const lang=state.settings.language,available=title.progress?.[lang],best=title.best?.[lang];
 // Catalogue counts are lower bounds from regional, episode-specific proofs.
 const full=Number.isSafeInteger(title.total)&&title.total>0&&Number.isSafeInteger(available)&&available>=title.total;
 const regionalProof=!isCatalog(title)||(best?.country===state.settings.country&&['subscription','channel','free'].includes(best.type)&&best.progress?.[lang]===available);
 if(full&&regionalProof)return 'ready';
 if(title.stale||title.release==='unknown')return 'unknown';
 if(title.release==='airing'||title.release==='upcoming')return 'waiting';
 // A completed JP season with partial/absent streaming proof may already be available.
 // Never present missing evidence as proof that a dubbed/subbed season is still airing.
 if(isCatalog(title)||!Number.isSafeInteger(available)||!Number.isSafeInteger(title.total))return 'unknown';
 return 'waiting';
}
export function groupWatchlist(state,items){
 const groups=WATCH_PHASES.map(phase=>({phase,items:[]})),byPhase=new Map(groups.map(g=>[g.phase,g]));
 for(const a of items){
  if(effectiveStatus(state,a)==='watch')byPhase.get(watchPhase(state,a)).items.push(a);
 }
 return groups.filter(g=>g.items.length);
}
export function titleMatches(a,q){const words=normalize(q).split(' ').filter(Boolean);const hay=normalize([a.title,a.season,a.year,...a.aliases].join(' '));return words.every(w=>hay.includes(w));}
// Empty selection is "Alle"; explicit selections use OR within one filter.
export const filterIsAll=selection=>selection==='all'||(Array.isArray(selection)&&selection.length===0);
export const filterMatches=(selection,value)=>filterIsAll(selection)||(Array.isArray(selection)?selection.includes(value):selection===value);
export function toggleFilterSelection(selected,value,checked,options){
 const clean=options.filter(key=>selected.includes(key));
 if(value==='all')return [];
 if(!options.includes(value))return clean;
 const next=new Set(clean);
 if(checked)next.add(value);else next.delete(value);
 return options.filter(key=>next.has(key));
}
export function visibleTitles(catalog,state,view,q='',type='all',release='all'){
 const eligible=catalog.filter(a=>{const s=effectiveStatus(state,a);return (view==='catalog'?((!state.settings.hideSeen||s!=='seen')&&(state.settings.hideIgnored===false||s!=='ignored')):(view==='radar'?!s&&(isCatalog(a)?a.radarEligible:['airing','upcoming','complete'].includes(a.release)):s===({watchlist:'watch',seen:'seen',ignored:'ignored'})[view]))&&filterMatches(type,a.type)&&filterMatches(release,a.release);});
 const query=normalize(q),exact=a=>[a.title,a.season,...a.aliases].some(x=>normalize(x)===query);
 const realExact=query&&catalog.some(a=>isCatalog(a)&&exact(a));
 const baseTitle=query&&catalog.some(a=>isCatalog(a)&&normalize(a.title)===query);
 return eligible.filter(a=>isCatalog(a)&&realExact&&!baseTitle?exact(a):titleMatches(a,q));
}
// Suggestions are read-only; never use approximate title matching as an identity mapping.
const searchGeneric=new Set(['staffel','season','serie','series','movie','film','ova','part','teil','episode']);
const searchDigits=s=>s.match(/\p{N}+/gu)?.join('|')??'';
function editDistance(a,b,limit){
 const x=Array.from(a),y=Array.from(b);
 if(Math.abs(x.length-y.length)>limit)return limit+1;
 let older=[],prev=Array.from({length:y.length+1},(_,i)=>i);
 for(let i=1;i<=x.length;i++){
  const row=[i];
  for(let j=1;j<=y.length;j++){
   row[j]=Math.min(prev[j]+1,row[j-1]+1,prev[j-1]+(x[i-1]===y[j-1]?0:1));
   if(i>1&&j>1&&x[i-1]===y[j-2]&&x[i-2]===y[j-1])row[j]=Math.min(row[j],older[j-2]+1);
  }
  older=prev;prev=row;
 }
 return prev[y.length];
}
export function searchTitles(catalog,state,view,q='',type='all',release='all',allows=()=>true){
 const items=visibleTitles(catalog,state,view,q,type,release).filter(allows);
 const query=normalize(q),compact=query.replace(/ /g,''),words=query.split(' '),len=Array.from(compact).length;
 // If an existing direct match is excluded by a filter, respect that filter.
 if(items.length||len<4||len>100||words.length>8||!/\p{L}/u.test(query)||catalog.some(a=>titleMatches(a,q)))return {items,suggested:false};
 const limit=len<8?1:2,digits=searchDigits(query),ranked=[];
 for(const a of visibleTitles(catalog,state,view,'',type,release).filter(allows)){
  let best=Infinity;
  const titles=[a.title,...a.aliases].map(normalize).filter(Boolean);
  for(const name of new Set(titles.flatMap(t=>[t,normalize(t+' '+a.season)]))){
   const tokens=name.split(' ');
   for(let size=Math.max(1,words.length-1);size<=words.length+1;size++){
    for(let i=0;i+size<=tokens.length;i++){
     const window=tokens.slice(i,i+size);
     if(!window.some(w=>/\p{L}/u.test(w)&&!searchGeneric.has(w)))continue;
     const candidate=window.join('');
     if(searchDigits(window.join(" "))!==digits||Math.abs(Array.from(candidate).length-len)>limit)continue;
     const distance=editDistance(compact,candidate,limit);
     if(distance<=limit)best=Math.min(best,distance*2+(i===0&&size===tokens.length?0:1));
    }
   }
  }
  if(best!==Infinity)ranked.push({a,best});
 }
 // Stable ordering for equally close matches; never manufacture or merge a catalogue entry.
 const suggestions=ranked.sort((a,b)=>a.best-b.best).slice(0,12).map(x=>x.a);
 return {items:suggestions,suggested:suggestions.length>0};
}
// Group only explicitly linked works; never infer identity from display titles.
const seasonCollator=new Intl.Collator('de',{numeric:true,sensitivity:'base'});
const catalogueWorkKey=a=>a.type==='series'&&a.source==='catalog'&&a.catalogSource&&a.seriesId
 ?JSON.stringify([a.catalogSource,a.seriesId]):null;
function groupSeriesBy(items,keyFor){
 const groups=[],byWork=new Map();
 for(const a of items){
  const key=keyFor(a);
  if(key&&byWork.has(key))byWork.get(key).items.push(a);
  else{
   const group={key:key??JSON.stringify(['unit',a.id]),items:[a]};
   groups.push(group);
   if(key)byWork.set(key,group);
  }
 }
 for(const g of groups){
  if(g.items.length>1)g.items.sort((a,b)=>seasonCollator.compare(a.season,b.season)||seasonCollator.compare(a.id,b.id));
 }
 return groups;
}
export function groupCatalogSeries(items){return groupSeriesBy(items,catalogueWorkKey);}
// A watchlist may link explicitly related manual seasons as well as catalogue seasons.
// Whole groups are sorted before pagination: S2 comes before S10, regardless of release status.
export function groupWatchlistSeries(state,items){
 const groups=groupSeriesBy(items.filter(a=>effectiveStatus(state,a)==='watch'),a=>
  catalogueWorkKey(a)??(a.type==='series'&&['manual','demo'].includes(a.source)&&a.seriesId?JSON.stringify([a.source,a.seriesId]):null));
 return groups.sort((a,b)=>seasonCollator.compare(a.items[0].title,b.items[0].title)||seasonCollator.compare(a.key,b.key));
}
// Bulk actions may only operate on a single explicitly linked, displayed work.
export function seriesSeenCandidates(state,items){
 if(!Array.isArray(items)||items.length<2)return [];
 const first=items[0];
 if(!first?.catalogSource||!first.seriesId||items.some(a=>!isCatalog(a)||a.type!=='series'||a.catalogSource!==first.catalogSource||a.seriesId!==first.seriesId||!idOk(a.id))||new Set(items.map(a=>a.id)).size!==items.length)return [];
 return items.filter(a=>{
  const status=effectiveStatus(state,a);
  if(status==='seen'||status==='ignored'||a.release!=='complete'||a.reviewConflict||!validTotal(a.total)||a.total===null||!Array.isArray(a.episodes)||a.episodes.length!==a.total)return false;
  const nums=new Set(a.episodes.map(e=>e.number)),ids=new Set(a.episodes.map(e=>e.id));
  return nums.size===a.total&&ids.size===a.total&&a.episodes.every(e=>idOk(e.id)&&Number.isSafeInteger(e.number)&&e.number>=1&&e.number<=a.total);
 });
}
export function markSeriesSeen(state,items){
 const candidates=seriesSeenCandidates(state,items);
 for(const a of candidates)changeStatus(state,a,'seen');
 return candidates.length;
}
export function seriesToggle(state,seriesId,canonical=false){
 const target=canonical?state.catalogPersonal:state,key=canonical?'ignoredWorks':'ignoredSeries';
 if(target[key].includes(seriesId))target[key]=target[key].filter(x=>x!==seriesId);else target[key].push(seriesId);
}
