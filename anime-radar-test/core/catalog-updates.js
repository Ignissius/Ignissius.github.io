// Local, account-free comparison of reviewed catalogue snapshots, never an API client.
const COUNTRIES=['DE','AT'];
const LANGUAGES={deDub:'GER DUB',deSub:'GER SUB',enDub:'ENG DUB',enSub:'ENG SUB'};
const idOk=s=>typeof s==='string'&&/^[a-zA-Z0-9:_-]{1,160}$/.test(s)&&!['__proto__','constructor','prototype'].includes(s);
const dateOk=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const countOk=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000;
const count=n=>countOk(n)?n:null;
const own=(o,k)=>Object.hasOwn(o,k)?o[k]:null;
const regionShape=(fn)=>Object.fromEntries(COUNTRIES.map(country=>[country,Object.fromEntries(Object.keys(LANGUAGES).map(lang=>[lang,fn(country,lang)]))]));
export function normalizeCatalogUpdates(value){
 if(!value||value.schema!==1||!value.units||typeof value.units!=='object'||Array.isArray(value.units))return null;
 const entries=Object.entries(value.units);
 if(entries.length>20000)return null;
 const units={};
 for(const [id,r] of entries){
  if(!idOk(id)||!r||!idOk(r.seriesId)||!dateOk(r.checkedOn))continue;
  units[id]={seriesId:r.seriesId,checkedOn:r.checkedOn,past:count(r.past),total:count(r.total),complete:r.complete===true,
   newKind:['title','season'].includes(r.newKind)?r.newKind:null,
   regions:regionShape((c,l)=>{const p=r.regions?.[c]?.[l];return p&&countOk(p.n)&&p.n>0&&dateOk(p.date)?{n:p.n,date:p.date,full:p.full===true}:null;})};
 }
 return Object.keys(units).length?{schema:1,units}:null;
}
export function captureCatalogUpdates(titles,availabilityFor){
 const current=new Map();
 for(const a of titles){
  if(a.source!=='catalog'||a.catalogSource!=='tvmaze'||!idOk(a.id)||!idOk(a.seriesId)||!dateOk(a.checkedOn))continue;
  const dated=(a.episodes??[]).filter(e=>dateOk(e.airDate)&&e.airDate<a.checkedOn);
  const total=count(a.total),past=count(a.passedDates),available=Object.fromEntries(COUNTRIES.map(c=>[c,availabilityFor(a,c)]));
  const complete=a.release==='complete'&&total>0&&dated.length===total&&past===total&&
   new Set(dated.map(e=>e.number)).size===total&&dated.every(e=>Number.isSafeInteger(e.number)&&e.number>=1&&e.number<=total)&&!a.reviewConflict;
  const row={seriesId:a.seriesId,checkedOn:a.checkedOn,past,total,complete,newKind:null,
   regions:regionShape((c,l)=>{
    const best=available[c].best?.[l],n=available[c].progress?.[l];
    return best?.country===c&&['subscription','channel','free'].includes(best.type)&&best.progress?.[l]===n&&countOk(n)&&n>0&&dateOk(best.checkedOn)
     ? {n,date:best.checkedOn,full:total>0&&n===total}:null;
   })};
  current.set(a.id,{row,dates:dated.map(e=>e.airDate),stale:!!a.stale,eligible:!a.stale&&!!a.radarEligible});
 }
 return current;
}
function reasons(before,now,country){
 const out=[],row=now.row;
 if(before.newKind)out.push({kind:'new',label:before.newKind==='season'?'Neue Staffel im Katalog':'Neuer Anime im Katalog'});
 if(!now.stale&&row.checkedOn>=before.checkedOn){
  const delta=Math.min(Math.max(0,(row.past??0)-(before.past??0)),now.dates.filter(d=>d>=before.checkedOn&&d<row.checkedOn).length);
  if(delta>0)out.push({kind:'episode',label:`+${delta} JP-Sendetermin${delta===1?"":"e"} vergangen · ${row.past}/${row.total??'?'}`});
  if(row.complete&&!before.complete)out.push({kind:'complete',label:'JP-Staffelende im Katalog belegt'});
 }
 for(const [lang,label] of Object.entries(LANGUAGES)){
  const old=before.regions[country][lang],next=row.regions[country][lang];
  if(!next||(old&&next.date<old.date))continue;
  if(next.full&&!old?.full)out.push({kind:'language',label:label+' vollständig belegt',date:next.date});
  else if(!old||next.n>old.n)out.push({kind:'language',label:`${label}: mindestens ${next.n} Folge${next.n===1?"":"n"} belegt`,date:next.date});
 }
 return out;
}
function advance(before,now,countries=COUNTRIES){
 const row=now.row;
 const next=!now.stale&&row.checkedOn>=before.checkedOn?{...row}: {...before};
 next.newKind=null;
 next.regions=regionShape((c,l)=>{
  const old=before.regions[c][l],value=row.regions[c][l];
  return countries.includes(c)&&value&&(!old||value.date>=old.date)?value:old;
 });
 return next;
}
// In the first visit all current units become the quiet baseline. Later, only
// new radar-relevant records or evidenced changes stay unread; historical
// imports and unchanged rows quietly advance. Missing rows never erase a baseline.
export function reconcileCatalogUpdates(previous,current){
 const before=normalizeCatalogUpdates(previous);
 if(!current.size)return before;
 if(!before)return {schema:1,units:Object.fromEntries([...current].map(([id,x])=>[id,x.row]))};
 const units={...before.units};
 const knownWorks=new Set(Object.values(units).map(r=>r.seriesId));
 for(const [id,now] of current){
  const old=own(units,id);
  if(!old){
   units[id]={...now.row,newKind:now.eligible?(knownWorks.has(now.row.seriesId)?'season':'title'):null};
   knownWorks.add(now.row.seriesId);
  }else if(!COUNTRIES.some(c=>reasons(old,now,c).length))units[id]=advance(old,now);
 }
 return {schema:1,units};
}
export function catalogUpdateReasons(baseline,current,id,country){
 const old=baseline?.units&&own(baseline.units,id),now=current.get(id);
 return old&&now&&COUNTRIES.includes(country)?reasons(old,now,country):[];
}
export function acknowledgeCatalogUpdates(baseline,current,ids,country){
 const next=reconcileCatalogUpdates(baseline,current);
 if(!next||!COUNTRIES.includes(country))return next;
 for(const id of ids){
  const old=own(next.units,id),now=current.get(id);
  if(old&&now&&reasons(old,now,country).length)next.units[id]=advance(old,now,[country]);
 }
 return next;
}
