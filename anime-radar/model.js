export const VERSION = 1;
export const LANGS = [['jp','JP Original'],['deSub','GER SUB'],['deDub','GER DUB'],['enSub','ENG SUB'],['enDub','ENG DUB']];
export const STATES = ['watch','seen','ignored'];
export const TYPES = {series:'Serie',movie:'Film',ova:'OVA'};
export const RELEASE = {airing:'Laufend',complete:'Abgeschlossen',upcoming:'Angekündigt',unknown:'Unbekannt'};
export const emptyState = () => ({version:VERSION, personal:{}, ignoredSeries:[], manual:[], settings:{demo:true, country:'DE', language:'deDub', reducedMotion:false, layout:'list'}});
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
 if(!input||input.version!==VERSION||!input.personal||typeof input.personal!=='object'||Array.isArray(input.personal)||!Array.isArray(input.manual)||!Array.isArray(input.ignoredSeries))throw Error('Diese Datei ist keine kompatible Radar-Sicherung.');
 const manual=input.manual.map(validateTitle), ids=new Set();
 for(const a of manual){if(!a.id.startsWith('local:')||ids.has(a.id))throw Error('Doppelte oder ungültige lokale ID.');ids.add(a.id);}
 const personal={};for(const [id,p] of Object.entries(input.personal)){if(!idOk(id)||!p||!STATES.includes(p.status)||!Array.isArray(p.watched)||p.watched.some(n=>!nonneg(n)||n===0))throw Error('Ungültiger persönlicher Eintrag.');personal[id]={status:p.status,watched:cleanEpisodes(p.watched,manual.find(a=>a.id===id)?.total??null)};}
 if(input.ignoredSeries.some(id=>!idOk(id)))throw Error('Ungültige Serien-ID.');
 const s=input.settings??{},defaults=emptyState().settings;
 return {version:VERSION,personal,manual,ignoredSeries:[...new Set(input.ignoredSeries)],settings:{demo:typeof s.demo==='boolean'?s.demo:defaults.demo,country:s.country==='AT'?'AT':'DE',language:LANGS.some(([k])=>k===s.language)?s.language:defaults.language,reducedMotion:!!s.reducedMotion,layout:s.layout==='grid'?'grid':'list'}};
}
export const personalFor = (state,id) => state.personal[id]??{status:null,watched:[]};
export const effectiveStatus=(state,title)=>state.ignoredSeries.includes(title.seriesId)?'ignored':personalFor(state,title.id).status;
export function changeStatus(state,title,status){
 if(status===null){delete state.personal[title.id];return;}
 if(!STATES.includes(status))throw Error('Unbekannter Status');
 const previous=personalFor(state,title.id);
 const watched=status==='seen'&&title.total!==null?Array.from({length:title.total},(_,i)=>i+1):cleanEpisodes(previous.watched,title.total);
 state.personal[title.id]={status,watched};
}
export function setWatched(state,title,episodes){const watched=cleanEpisodes(episodes,title.total);state.personal[title.id]={status:title.total!==null&&watched.length===title.total?'seen':'watch',watched};}
export function watchPhase(state,title){const p=personalFor(state,title.id);if(p.watched.length)return 'watching';const available=title.progress?.[state.settings.language];return title.total!==null&&available!==null&&available!==undefined&&available>=title.total?'ready':title.release==='complete'&&available===null?'unknown':'waiting';}
export function titleMatches(a,q){const words=normalize(q).split(' ').filter(Boolean);const hay=normalize([a.title,a.season,...a.aliases].join(' '));return words.every(w=>hay.includes(w));}
export function visibleTitles(catalog,state,view,q='',type='all',release='all'){
 return catalog.filter(a=>{const s=effectiveStatus(state,a);return (view==='catalog'||(view==='radar'?!s&&['airing','upcoming','complete'].includes(a.release):s===({watchlist:'watch',seen:'seen',ignored:'ignored'})[view]))&&titleMatches(a,q)&&(type==='all'||a.type===type)&&(release==='all'||a.release===release);});
}
export function seriesToggle(state,seriesId){if(state.ignoredSeries.includes(seriesId))state.ignoredSeries=state.ignoredSeries.filter(x=>x!==seriesId);else state.ignoredSeries.push(seriesId);}
