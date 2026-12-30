import {captureCatalogUpdates,reconcileCatalogUpdates,catalogUpdateReasons,acknowledgeCatalogUpdates} from './core/catalog-updates.js';
import {emptyState,LANGS,TYPES,RELEASE,normalize,personalFor,effectiveStatus,changeStatus,setWatched,watchPhase,groupWatchlist,groupWatchlistSeries,searchTitles,toggleFilterSelection,groupCatalogSeries,seriesSeenCandidates,markSeriesSeen,seriesToggle,seriesIgnored,restoreTitle,validateTitle,validateBackup} from './model.js?v=0.5.7';
import {getCatalog} from './catalog.js?v=0.4.0';
import {loadLatestCatalog} from './core/remote-catalog.js';
import {createRemoteCatalogCache} from './core/remote-catalog-cache.js';
import {loadArchiveCatalog} from './core/madb-catalog.js?v=0.5.5';
import {cumulativeBatch} from './core/pagination.js';
import {attachSeasonDecor} from './core/season-decor.js';
import {attachSeasonalAudio} from './core/seasonal-audio.js?v=0.5.7';
import {availabilityFor, provedCountLabel, OFFER_LABELS} from './core/availability-view.js';
import {matchesProviderFilter,scopeLabel,reviewedEpisodeCounts,PROVIDER_NAMES} from './core/provider-hints.js?v=0.5.3';
import {read,save,exportBackup,updateCatalogUpdates} from './storage.js?v=0.5.7';
import {HEADER_MODES,HEADER_THEMES,DEFAULT_THEME,chooseHeader,normalizeHeaderMode} from './core/header-themes.js?v=0.5.0';
import {attachScrollMascot} from './core/scroll-mascot.js?v=0.4.4';
import {createStartupSplash} from './core/startup-splash.js?v=0.5.1';
const $=s=>document.querySelector(s), esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const VIEWS={catalog:['Katalog','Entdecke Titel, Staffeln, Filme und OVAs.'],radar:['Radar','Neue, laufende und abgeschlossene Veröffentlichungen.'],watchlist:['Watchlist','Beobachten, warten oder direkt weiterschauen.'],seen:['Gesehen','Deine abgeschlossenen Titel und Staffeln.'],ignored:['Ignoriert','Ausgeblendete Titel und Serien – jederzeit reaktivierbar.']};
// Locally drawn line icons; the visible labels remain the accessible names.
const NAV_ICONS={
 catalog:'<path d="m3 7 9-4 9 4-9 4-9-4Z"/><path d="m3 12 9 4 9-4M3 17l9 4 9-4"/>',
 radar:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 6.4-6.4"/><circle cx="12" cy="12" r="1"/>',
 watchlist:'<path d="M6 3.5h12v17l-6-4-6 4v-17Z"/>',
 seen:'<circle cx="12" cy="12" r="9"/><path d="m8 12 2.7 2.7 5.3-5.3"/>',
 ignored:'<path d="m3 3 18 18M10 5.6c.6-.1 1.3-.1 2-.1 5 0 8.6 4.5 9.5 6.5a15 15 0 0 1-3.1 3.9M6.3 7.5A16 16 0 0 0 2.5 12c.9 2 4.5 6.5 9.5 6.5 1.2 0 2.3-.3 3.3-.7M9.8 9.8a3.1 3.1 0 0 0 4.4 4.4"/>'
};
const navIcon=v=>`<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${NAV_ICONS[v]}</svg>`;

const PHASE={waiting:'Warte auf Abschluss',ready:'Bereit zum Schauen',watching:'Schaue gerade',unknown:'Verfügbarkeit ungeklärt'};
let state=emptyState(),view='catalog',liveCatalog=[],archiveCatalog=[],catalogError='',archiveError='',page=0,ready=false,storageFailed=false,toastTimer,modalId=null;
const modal=$('#modal');
const heroArt=$('#hero-art'),heroAmbient=$('#hero-ambient');
let selectedTheme=null;
let liveStatus=null;
let newsSnapshot=new Map(),newsLimit=6,newsShown=false,newsBusy=false;
let groupContext='',groupOpen=new Map();
const bulkSeenGroups=new Map();
let watchOrder='anime';
const FILTERS={
 type:[['series','Serien & Spin-offs'],['movie','Filme'],['ova','OVA']],
 status:Object.entries(RELEASE),
 provider:PROVIDER_NAMES.map(name=>[name,name]),
 language:[['deDub','Hinweis: GER DUB'],['deSub','Hinweis: GER SUB'],['enDub','Hinweis: ENG DUB'],['enSub','Hinweis: ENG SUB'],['jp','Hinweis: JP-Ton']]
};
const filterKeys=Object.keys(FILTERS);
const selection=Object.fromEntries(filterKeys.map(key=>[key,[]]));
const filterInput=(key,index)=>$('#'+key+'-filter-option-'+index);
function closeFilters(except=null){
 for(const key of filterKeys)if(key!==except)$('#'+key+'-filter').open=false;
}
function renderFilter(key){
 const chosen=selection[key],options=FILTERS[key],all=chosen.length===0,labels=options.filter(([v])=>chosen.includes(v)).map(([,label])=>label);
 filterInput(key,0).checked=all;
 options.forEach(([value],i)=>{filterInput(key,i+1).checked=chosen.includes(value);});
 const label=$('#'+key+'-filter-value');
 label.textContent=all?'Alle':labels.length===1?labels[0]:labels.length+' ausgewählt';
 label.title=all?'Alle':labels.join(', ');
 $('#'+key+'-filter-summary').setAttribute('aria-label',$('#'+key+'-filter-label').textContent+': '+label.title);
}
function initFilters(){
 for(const key of filterKeys){
  const options=[['all','Alle'],...FILTERS[key]],details=$('#'+key+'-filter');
  $('#'+key+'-filter-options').innerHTML=options.map(([value,label],i)=>`<label class="filter-option"><input id="${key}-filter-option-${i}" type="checkbox" value="${esc(value)}">${esc(label)}</label>`).join('');
  renderFilter(key);
  details.addEventListener('change',e=>{
   const value=e.target?.value;
   if(!options.some(([v])=>v===value))return;
   selection[key]=toggleFilterSelection(selection[key],value,e.target.checked,FILTERS[key].map(([v])=>v));
   renderFilter(key);page=0;render();
  });
  details.addEventListener('toggle',()=>{if(details.open)closeFilters(key);});
  details.addEventListener('keydown',e=>{if(e.key==='Escape'&&details.open){e.preventDefault();details.open=false;$('#'+key+'-filter-summary').focus?.();}});
 }
 document.addEventListener('click',e=>{if(!e.target.closest?.('.multi-filter'))closeFilters();});
}
function resetFilters(){
 for(const key of filterKeys){selection[key]=[];renderFilter(key);}
 closeFilters();
}

function syncAmbient(){
 // Reflect the same selected asset at its original scale, never independently
 // select or fetch another artwork. No background URL until it is needed.
 const wide=(document.documentElement.clientWidth||window.innerWidth)>1920;
 heroAmbient.hidden=!wide||heroArt.hidden;
 if(wide&&!heroArt.hidden&&heroAmbient.dataset.source!==heroArt.src){
  heroAmbient.style.setProperty('--hero-ambient-image','url("'+heroArt.src+'")');
  heroAmbient.dataset.source=heroArt.src;
 }
}
function refreshHeader(){
 seasonDecor.refresh();
 music.refresh();
 const theme=chooseHeader(new Date(),state.settings.headerMode);
 if(selectedTheme===theme){syncAmbient();return;}
 selectedTheme=theme;
 heroArt.dataset.theme=theme;
 heroArt.hidden=false;
 heroArt.src='./assets/'+HEADER_THEMES[theme].file;
 syncAmbient();
}
heroArt.addEventListener('error',()=>{
 // Failed seasonal asset: try the original banner once; then retain the graphite background.
 if(heroArt.dataset.theme!==DEFAULT_THEME){
  heroArt.dataset.theme=DEFAULT_THEME;
  heroArt.src='./assets/'+HEADER_THEMES[DEFAULT_THEME].file;
 }else heroArt.hidden=true;
 syncAmbient();
});
window.addEventListener('resize',syncAmbient,{passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshHeader();});
window.addEventListener('focus',refreshHeader);
// A continuously open tab also updates at local midnight (including DST changes).
let midnightTimer;
function scheduleHeaderMidnight(){
 if(!window.setTimeout)return;
 window.clearTimeout(midnightTimer);
 const now=new Date(),next=new Date(now);
 next.setHours(24,0,0,50);
 midnightTimer=window.setTimeout(()=>{refreshHeader();scheduleHeaderMidnight();},Math.max(1,next-now));
}

let musicStorage;
try{musicStorage=window.localStorage;}catch{}
const music=attachSeasonalAudio({audio:$('#background-music'),button:$('#music-toggle'),storage:musicStorage});
const seasonDecor=attachSeasonDecor({win:window,doc:document,workspace:$('.workspace'),element:$('#season-decor'),art:$('#season-art'),reducedMotion:()=>state.settings.reducedMotion});
const scrollMascot=attachScrollMascot({win:window,doc:document,watch:$('.watch-panel'),scene:$('#play-scene'),sprite:$('#play-cat'),reducedMotion:()=>state.settings.reducedMotion});
const splash=createStartupSplash({overlay:$('#catalog-loading'),image:$('#loading-cat'),
 regions:[$('.topbar'),$('.hero'),$('main.shell'),$('footer')],systemMotion:window.matchMedia?.('(prefers-reduced-motion: reduce)'),reducedMotion:()=>state.settings.reducedMotion});

function toast(msg,error=false){const t=$('#toast');t.textContent=msg;t.classList.toggle('toast-error',error);t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),4000);}
function commit(msg,replaceUpdates=false){if(storageFailed){toast('Lokaler Speicher nicht verfügbar. Änderungen nur in dieser Sitzung! Bitte exportieren.',true);render();return;}render();save(state,{replaceUpdates}).then(()=>{if(msg)toast(msg);}).catch(e=>{storageFailed=true;toast('Speicherfehler: Bitte exportiere deine Daten. '+e.message,true);});}
const cat=()=>getCatalog(state,[...liveCatalog,...archiveCatalog]).map(a=>a.source==='catalog'?{...a,...availabilityFor(a,state.settings.country)}:a),find=id=>cat().find(a=>a.id===id);
const badge=(s,label)=>`<span class="badge ${esc(s)}">${esc(label)}</span>`;
const bar=(label,n,total,color='',proved=false)=>{let width=n==null||!total?0:Math.min(100,n/total*100);const count=proved?provedCountLabel(n,total):n==null?'?':n;return `<div class="progress-row"><span>${esc(label)}</span><div class="bar ${color}${n==null?' unknown':''}" aria-hidden="true"><span style="width:${width}%"></span></div><span title="${n==null?'Unbekannt':proved&&count!==String(n)?'Mindestens '+n+' Folgen nachgewiesen':esc(n)}">${esc(count)}/${total??'?'}</span></div>`;};
const langBar=(a,key,label,color='blue')=>bar(label,a.progress[key],a.total,color,a.source==='catalog');
const sourceNote=(a,key)=>a.source==='catalog'&&a.best?.[key]?`<small class="proof-note">${esc(a.best[key].name)} · ${esc(OFFER_LABELS[a.best[key].type])} · ${esc(a.best[key].checkedOn)}</small>`:'';
const quickLink=p=>`<a class="provider-link quick-link" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer" title="Öffentliche Anbieterseite, regionale Verfügbarkeit ungeprüft">${esc(p.name)} (${esc(scopeLabel(p))}) ↗</a>`;
const trackText=p=>[p.audio?.length?'Ton: '+p.audio.map(x=>({ja:'JP',de:'DE',en:'EN'}[x]??x)).join(', '):'',p.subtitles?.length?'UT: '+p.subtitles.map(x=>x.toUpperCase()).join(', '):''].filter(Boolean).join(' · ');
const pageSummary=(p,total=null)=>[p.listed?'Folgen gelistet: '+p.listed+'/'+(total??'?'):'',trackText(p)].filter(Boolean).join(' · ');
const pageHints=a=>(a.providerPages??[]).filter(p=>p.scope!=='episode'&&(pageSummary(p,a.total)||p.caution)).map(p=>`<small class="page-hint">${esc(p.name)} · ${esc(scopeLabel(p))}: ${esc(pageSummary(p,a.total)||'Staffelzuordnung offen')} · Region offen${p.caution?' · ⚠ prüfen':''}</small>`).join('')+reviewedEpisodeCounts(a,state.settings.language).map(p=>`<small class="page-hint">${esc(p.name)} · ${p.count} ${p.count===1?'Folgenlink':'Folgenlinks'} geprüft${p.languageCount?' · '+esc(LANGS.find(([k])=>k===state.settings.language)[1])+' auf '+p.languageCount+' '+(p.languageCount===1?'Folgenseite':'Folgenseiten')+' genannt':''} · Region offen</small>`).join('');
const pageDetails=(p,total)=>`<div class="page-panel"><div class="offer-heading"><strong>${esc(p.name)}${p.host?' · '+esc(p.host)+'-Zusatzkanal':''}</strong>${badge('',scopeLabel(p))}${quickLink(p)}</div><p>${esc(pageSummary(p,total)||'Keine Sprachangaben auf der öffentlichen Seite.')}</p>${p.caution?`<p class="hint-warning">${esc(p.caution)}</p>`:''}<small>Quelle geprüft: ${esc(p.checkedOn)} · Region und Abspielbarkeit ungeprüft.</small></div>`;
const poster=a=>{const cls=a.source==='demo'?`art${a.art}`:'manual';return `<div class="poster ${cls}${a.poster?' has-cover':''}" aria-hidden="true"><b>${esc(a.title)}</b>${a.poster?`<img class="cover-image" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${esc(a.poster.url)}" alt="" width="210" height="295">`:''}</div>`;};
const offerDetails=(a,o)=>`<div class="offer-panel"><div class="offer-heading"><strong>${esc(o.name)}</strong>${badge('',OFFER_LABELS[o.type])}${o.url?`<a class="provider-link" target="_blank" rel="noopener noreferrer" href="${esc(o.url)}">Öffnen ↗</a>`:''}</div>${LANGS.map(([key,label])=>bar(key==='jp'?'JP Ton':label,o.progress[key],a.total,'blue',true)).join('')}<small>Geprüft: ${esc(o.checkedOn)} · ${esc(o.evidence)}</small></div>`;
const sourceLabel=a=>a.source==='catalog'?(a.catalogSource==='madb'?'MADB-Archiv':'TVmaze'):a.source==='demo'?'Beispiel':'Eigener Eintrag';
const releases=a=>a.source==='catalog'?bar('JP Termine',a.passedDates,a.total):bar('JP Original',a.progress.jp,a.total);
const sourceLink=a=>a.source==='catalog'?`<a class="provider-link" target="_blank" rel="noopener noreferrer" href="${esc(a.sourceUrl)}">${sourceLabel(a)} ↗</a>`:'';
const action=(name,label,id,style='secondary')=>`<button class="${style}" data-action="${name}" data-id="${esc(id)}">${esc(label)}</button>`;
function card(a){const p=personalFor(state,a),s=effectiveStatus(state,a),lang=LANGS.find(([k])=>k===state.settings.language)[1];const phase=s==='watch'?watchPhase(state,a):null;
 const actions=s==='ignored'?[action('restore','↶ Reaktivieren',a.id,'primary'),action('details','Details',a.id)]:s==='seen'?[action('details','Sehstand',a.id),action('clear','↶ Zurücksetzen',a.id)]:s==='watch'?[action('details','▶ Folgen abhaken',a.id,'primary'),action('seen','✓ Gesehen',a.id,'success'),action('ignore','Ignorieren',a.id)]:[action('watch','+ Watchlist',a.id,'primary'),action('seen','✓ Gesehen',a.id,'success'),action('ignore','Ignorieren',a.id),action('details','Details',a.id)];
 const tags=LANGS.filter(([key])=>key!=='jp'&&a.progress[key]>0).map(([,label])=>badge('',label)).join('');
 return `<article class="anime-card">${poster(a)}<div class="card-body"><div class="card-head"><div><div class="card-title"><button data-action="details" data-id="${esc(a.id)}">${esc(a.title)}</button></div><div class="meta">${esc(a.season)} · ${TYPES[a.type]} · ${sourceLabel(a)}${a.year?' · '+esc(a.year):''}</div></div>${badge(a.release,RELEASE[a.release])}</div><div class="tags">${a.newSeason?badge('airing','Neu'):''}${phase?badge(phase,PHASE[phase]):s==='seen'?badge('seen','Gesehen'):s==='ignored'?badge('','Ignoriert'):''}${tags||badge('',a.source==='catalog'?'Streaming-Sprachstand unbekannt':'Sprachen unbekannt')}</div>${releases(a)}${a.catalogSource==='tvmaze'?`<small class="proof-note">${a.nextDate?'Nächster gelisteter Termin: '+esc(a.nextDate)+' · ':a.announcedPeriod?'JP-Start angekündigt: '+esc(a.announcedPeriod)+' · ':''}Stand: ${esc(a.checkedOn)}${a.stale?' · veraltet':''}</small>`:''}${langBar(a,state.settings.language,state.settings.language==='jp'?'JP Ton':lang)}${sourceNote(a,state.settings.language)}${pageHints(a)}${p.watched.length||s==='seen'||s==='watch'?bar('Gesehen',p.watched.length,a.total,'green'):''}<div class="actions">${actions.join('')}${sourceLink(a)}${(a.quickLinks??[]).map(quickLink).join('')}</div></div></article>`;}
function seriesCard(group,searching,filtered){
 if(group.items.length===1)return card(group.items[0]);
 const rows=group.items,first=rows[0],cover=rows.find(a=>a.poster)?.poster;
 const counts=[['seen','gesehen'],['watch','Watchlist'],['ignored','ignoriert']].map(([status,label])=>[rows.filter(a=>effectiveStatus(state,a)===status).length,label]).filter(([n])=>n).map(([n,label])=>n+' '+label);
 const open=groupOpen.has(group.key)?groupOpen.get(group.key):searching;
 const candidates=seriesSeenCandidates(state,rows);
 const all=candidates.length+rows.filter(a=>effectiveStatus(state,a)==='seen').length===rows.length;
 const label='✓ '+(all?(filtered?'Alle angezeigten Staffeln':'Alle Staffeln'):(filtered?'Angezeigte abgeschlossene Staffeln':'Abgeschlossene Staffeln'))+' als gesehen ('+candidates.length+')';
 if(candidates.length)bulkSeenGroups.set(group.key,rows);
 const bulk=candidates.length?`<div class="series-bulk">${action('series-seen',label,group.key,'success')}</div>`:'';

 return `<details class="series-group" data-series-group="${esc(group.key)}"${open?' open':''}><summary class="series-summary"><span class="series-thumb" aria-hidden="true">▤${cover?`<img class="cover-image" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${esc(cover.url)}" alt="" width="210" height="295">`:''}</span><span class="series-summary-text"><strong>${esc(first.title)}</strong><small>${rows.length} ${filtered?'angezeigte ':''}Staffeln${counts.length?' · '+esc(counts.join(' · ')):''}</small></span><span class="series-chevron" aria-hidden="true">⌄</span></summary>${bulk}<div class="series-children">${rows.map(card).join('')}</div></details>`;
}
function rememberSeriesGroups(context){
 if(groupContext!==context){groupContext=context;groupOpen=new Map();return;}
 for(const el of $('#results').querySelectorAll?.('details[data-series-group]')??[]){
  groupOpen.set(el.dataset.seriesGroup,el.open);
 }
}
function watchSections(pageGroups,allGroups){
 const explanations={ready:'Alle Folgen in der Wunschsprache belegt oder selbst eingetragen.',watching:'Du hast bereits Folgen abgehakt.',waiting:'Veröffentlichung oder Sprachfassung noch nicht abgeschlossen.',unknown:'Daten zur vollständigen Verfügbarkeit fehlen oder sind veraltet.'};
 return allGroups.map(g=>{
  const groups=pageGroups.filter(item=>item.phase===g.phase);
  return groups.length?`<section class="watch-section" data-phase="${g.phase}" aria-labelledby="watch-section-${g.phase}"><div class="watch-section-heading"><h3 id="watch-section-${g.phase}">${esc(PHASE[g.phase])}</h3>${badge(g.phase,g.items.length)}</div><p class="watch-section-note">${esc(explanations[g.phase])}</p><div class="watch-section-cards">${groups.map(group=>seriesCard(group,true,true)).join('')}</div></section>`:'';
 }).join('');
}
function visibleNews(){
 const country=state.settings.country;
 return liveCatalog.filter(a=>effectiveStatus(state,a)!=='ignored'&&effectiveStatus(state,a)!=='seen')
  .map(a=>({a,reasons:catalogUpdateReasons(state.catalogUpdates,newsSnapshot,a.id,country)}))
  .filter(x=>x.reasons.length)
  .sort((a,b)=>Number(effectiveStatus(state,b.a)==='watch')-Number(effectiveStatus(state,a.a)==='watch')||b.a.checkedOn.localeCompare(a.a.checkedOn));
}
function renderNews(){
 const news=visibleNews(),panel=$('#catalog-news');
 panel.hidden=!news.length;
 $('#news-count').textContent=String(news.length);
 if(!news.length){$('#news-content').innerHTML='';return;}
 if(!newsShown){panel.open=true;newsShown=true;}
 const colors={new:'airing',episode:'watching',complete:'complete',language:'ready'};
 $('#news-content').innerHTML=news.slice(0,newsLimit).map(({a,reasons})=>`<article class="news-item"><div class="news-info"><button class="news-title" data-action="details" data-id="${esc(a.id)}">${esc(a.title)}</button><small>${esc(a.season)} · JP-Datenstand: ${esc(a.checkedOn)}${effectiveStatus(state,a)==='watch'?' · Watchlist':''}</small><div class="news-reasons">${reasons.map(r=>badge(colors[r.kind],r.date?r.label+' · Nachweis '+r.date:r.label)).join('')}</div></div><button class="secondary news-read" data-action="news-read" data-id="${esc(a.id)}" ${newsBusy?'disabled':''}>Gelesen</button></article>`).join('')+`<div class="news-actions">${news.length>newsLimit?`<button class="text-btn" data-action="news-more">Weitere ${news.length-newsLimit} anzeigen</button>`:''}<button class="secondary" data-action="news-read-all" ${newsBusy?'disabled':''}>Alle als gelesen</button></div>`;
}
async function rememberNews(transform){
 // A read-modify-write transaction touches only the dedicated local key.
 if(storageFailed){state.catalogUpdates=transform(state.catalogUpdates);return;}
 try{state.catalogUpdates=await updateCatalogUpdates(transform);}
 catch{state.catalogUpdates=transform(state.catalogUpdates);toast('Neuigkeiten konnten nicht dauerhaft gespeichert werden. Persönliche Listen bleiben unverändert.',true);}
}
async function readNews(ids){
 if(newsBusy||!ids.length)return;
 newsBusy=true;renderNews();
 const country=state.settings.country;
 await rememberNews(previous=>acknowledgeCatalogUpdates(previous??state.catalogUpdates,newsSnapshot,ids,country));
 newsBusy=false;render();
}
// Extend the list only on an explicit click or keyboard activation.
let currentResults=null;
const pager=$('#pager'),results=$('#results');
function renderBatch(append){
 const r=currentResults;if(!r)return;
 const {groups,list,suggested,watchGroups,grouped,searching,filtered}=r;
 const paged=cumulativeBatch(groups,page);page=paged.page;
 const format=item=>grouped?seriesCard(item,view==='watchlist'||searching,filtered):card(item);
 $('#result-count').textContent=suggested?`Ähnliche Treffer – Schreibweise prüfen (${list.length})`:list.length?groups.length===list.length?`${paged.last} von ${list.length.toLocaleString('de-DE')} Einträgen`:`${paged.last} von ${groups.length.toLocaleString('de-DE')} ${view==='watchlist'?'Anime-Gruppen':'Katalogkarten'} · ${list.length.toLocaleString('de-DE')} Einträge`:'0 Einträge';
 if(!list.length)results.innerHTML=`<div class="empty"><div class="empty-icon">✧</div><h3>Hier ist gerade nichts.</h3><p>${view==='catalog'||view==='radar'?'Ändere die Filter oder füge einen Titel hinzu.':'Im Katalog kannst du Staffeln zu deiner Liste hinzufügen.'}</p><button class="text-btn" data-go="catalog">Zum Katalog</button></div>`;
 else if(watchGroups){
  // The optional phase view spans multiple sections; preserve expanded groups.
  if(append)rememberSeriesGroups(groupContext);
  results.innerHTML=watchSections(paged.items,watchGroups);
 }else if(append){
  const html=paged.items.slice(r.rendered).map(format).join('');
  if(results.insertAdjacentHTML)results.insertAdjacentHTML('beforeend',html);
  else results.innerHTML+=html;
 }else results.innerHTML=paged.items.map(format).join('');
 r.rendered=paged.last;
 const previouslyFocused=document.activeElement?.dataset?.action==='more';
 pager.innerHTML=paged.hasMore?'<button class="secondary" data-action="more" aria-controls="results">Weitere laden</button>':'';
 // Keep the viewport at the last viewed results. Retain button focus if used.
 if(previouslyFocused&&paged.hasMore)pager.querySelector?.('button')?.focus?.({preventScroll:true});
 seasonDecor.refresh();
}
function loadMore(){
 if(!ready||!currentResults||modal.open)return;
 if(!cumulativeBatch(currentResults.groups,page).hasMore)return;
 page++;renderBatch(true);
}
function render(){if(!ready)return;refreshHeader();splash.refresh();renderNews();const catalog=cat();document.documentElement.classList.toggle('reduced',state.settings.reducedMotion);$('#nav').innerHTML=Object.entries(VIEWS).map(([v,[label]])=>`<button class="${view===v?'active':''}" data-go="${v}" ${view===v?'aria-current="page"':''}>${navIcon(v)}<span class="nav-label">${label}</span></button>`).join('');$('#view-title').textContent=VIEWS[view][0];$('#view-subtitle').textContent=view==='watchlist'?('Wunschsprache: '+LANGS.find(([k])=>k===state.settings.language)[1]+' · '+(state.settings.country==='AT'?'Österreich':'Deutschland')):VIEWS[view][1];$('#demo-toggle').textContent=state.settings.demo?'Beispiele ausblenden':'Beispiele einblenden';$('#demo-notice strong').textContent=`Katalog · ${(liveCatalog.length+archiveCatalog.length).toLocaleString('de-DE')} Veröffentlichungen`;
 $('#demo-notice small').textContent=[`${liveCatalog.length} TVmaze-Staffeln · ${archiveCatalog.length.toLocaleString('de-DE')} historische TV-Archiveinträge.${liveCatalog.length?' · TVmaze-Datenstand: '+liveStatus.checkedOn:''}`,catalogError?' TVmaze nicht geladen.':'',liveStatus?.status==='fallback'?' Letzter gültiger Datenstand – kein neuer Abruf bestätigt.':'',archiveError?' MADB-Archiv nicht geladen.':'',' JP-Sendetermine sind keine Streamingnachweise.'].join(' ');
 const counts=[['catalog','◈',catalog.length,'Im Katalog'],['watchlist','☆',catalog.filter(a=>effectiveStatus(state,a)==='watch').length,'Auf der Watchlist'],['seen','✓',catalog.filter(a=>effectiveStatus(state,a)==='seen').length,'Gesehen'],['ignored','⊘',catalog.filter(a=>effectiveStatus(state,a)==='ignored').length,'Ignoriert']];$('#stats').innerHTML=counts.map(([v,i,n,l])=>`<button class="stat" data-go="${v}" data-view="${v}"><span class="stat-icon">${i}</span><span><b class="stat-num">${n}</b><span class="stat-label">${l}</span></span></button>`).join('');
 $('#catalog-visibility-filters').hidden=view!=='catalog';$('#hide-seen').checked=state.settings.hideSeen;$('#hide-ignored').checked=state.settings.hideIgnored;
 $('#watch-sort-control').hidden=view!=='watchlist';$('#watch-sort').value=watchOrder;
 bulkSeenGroups.clear();
 const {items:list,suggested}=searchTitles(catalog,state,view,$('#search').value,selection.type,selection.status,a=>matchesProviderFilter(a,selection.provider,selection.language));const watchGroups=view==='watchlist'&&watchOrder==='phase'?groupWatchlist(state,list):null;$('#results').classList.toggle('grid',state.settings.layout==='grid');$('#layout').textContent=state.settings.layout==='grid'?'☰ Liste':'▦ Karten';const searching=!!normalize($('#search').value),filtered=searching||(view==='catalog'&&(state.settings.hideSeen||(state.settings.hideIgnored&&catalog.some(a=>effectiveStatus(state,a)==='ignored'))))||filterKeys.some(key=>selection[key].length>0);const grouped=view==='catalog'||view==='watchlist',groups=watchGroups?watchGroups.flatMap(g=>groupWatchlistSeries(state,g.items).map(group=>({...group,phase:g.phase,key:JSON.stringify([g.phase,group.key])}))):view==='watchlist'?groupWatchlistSeries(state,list):view==='catalog'?groupCatalogSeries(list):list;rememberSeriesGroups(JSON.stringify([view,$('#search').value,...filterKeys.map(key=>selection[key]),view==='catalog'&&state.settings.hideSeen,view==='catalog'&&state.settings.hideIgnored,view==='watchlist'&&watchOrder]));currentResults={groups,list,suggested,watchGroups,grouped,searching,filtered,rendered:0};renderBatch(false);
 const watch=groupWatchlistSeries(state,catalog).flatMap(g=>g.items);$('#watch-content').innerHTML=watch.length?watch.slice(0,8).map(a=>{const p=personalFor(state,a),phase=watchPhase(state,a);return `<article class="watch-item">${badge(phase,PHASE[phase])}<h3><button data-action="details" data-id="${esc(a.id)}">${esc(a.title)}</button></h3><span class="meta">${esc(a.season)}</span>${releases(a)}${langBar(a,'deSub','GER SUB')}${sourceNote(a,'deSub')}${langBar(a,'deDub','GER DUB','amber')}${sourceNote(a,'deDub')}${pageHints(a)}${bar('Gesehen',p.watched.length,a.total,'green')}</article>`;}).join('')+(watch.length>8?`<small>+ ${watch.length-8} weitere Titel</small>`:''):`<div class="empty"><span class="empty-icon">☆</span><h3>Noch keine Anime</h3><p>Füge eine Staffel über Radar oder Katalog hinzu.</p></div>`;scrollMascot.refresh();}
function go(v){if(!Object.hasOwn(VIEWS,v))return;view=v;page=0;$('#search').value='';resetFilters();if(location.hash!==`#${v}`)history.replaceState(null,'',`#${v}`);render();}
function showModal(markup){$('#modal-content').innerHTML=`<div class="modal-inner">${markup}</div>`;if(!modal.open)modal.showModal();}
const modalHead=(title,sub='')=>`<div class="modal-head"><div><h2>${esc(title)}</h2><p>${esc(sub)}</p></div><button class="icon-btn" data-action="close" aria-label="Schließen">×</button></div>`;
function details(a){
 modalId=a.id;
 const p=personalFor(state,a),s=effectiveStatus(state,a),seriesBlocked=seriesIgnored(state,a),watched=new Set(p.watched),real=a.source==='catalog';
 const episodes=a.total??Math.max(a.progress.jp??0,...p.watched,0);
 const numbers=real?a.episodes.map(e=>e.number):Array.from({length:Math.min(episodes,500)},(_,i)=>i+1);
 const related=cat().filter(t=>t.seriesId===a.seriesId),providers=a.providers.filter(x=>x.country===state.settings.country);
 const releaseInfo=a.catalogSource==='madb'?`<p>Japanischer Originaltitel: ${esc(a.originalTitle)}. ${a.total} reguläre Folgen, archivierte japanische Sendetermine.</p>${bar('Sendetermine vergangen',a.passedDates,a.total)}<p>Historischer Archivdatensatz; keine Aussage über Streaming oder Sprachfassungen. Lateinische Lesungen sind teilweise angenähert, keine offiziellen Übersetzungen.</p>${sourceLink(a)}<p>Daten: Media Arts Database · <a href="${esc(a.sourceReleaseUrl)}" target="_blank" rel="noopener noreferrer">Version ${esc(a.sourceVersion)}</a> · <a href="${esc(a.sourceTerms)}" target="_blank" rel="noopener noreferrer">Nutzungsbedingungen</a> · Auswahl und Normalisierung durch Anime Radar.</p>`:real?`<p>${a.listed===null?'Keine regulären Folgen gelistet':a.listed+' reguläre Folgen gelistet'} · Gesamtzahl: ${a.total??'unbekannt'}.</p>${bar('Sendetermine vergangen',a.passedDates,a.total)}<p>Japanische Sendetermine laut Quelle, kein Nachweis einer Streaming-Veröffentlichung.</p>${sourceLink(a)}${(a.seasonFacts??[]).map(f=>`<p><a class="provider-link" href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(f.label)} ↗</a></p>`).join('')}${a.reviewConflict?'<p>Gesamtzahl aus den Quellen widersprüchlich; bitte prüfen.</p>':''}<p>Geprüfter Datenstand: ${esc(a.checkedOn)} · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a></p>`:bar('JP Original',a.progress.jp,a.total);
 const episodeButtons=numbers.length?`<div class="episode-grid">${numbers.map(n=>`<button class="${watched.has(n)?'checked':''}" data-action="episode" data-id="${esc(a.id)}" data-ep="${n}" aria-pressed="${watched.has(n)}" aria-label="Episode ${n}">${n}</button>`).join('')}</div>`:'<p>Noch keine regulären Episoden in der Quelle gelistet.</p>';
 const bulk=real?'':`<form id="watched-form" class="setting-row"><label>Gesehene Folgen bis einschließlich <input type="number" name="count" min="0" max="${a.total??100000}" value="${p.watched.length}" required style="width:90px"></label><button class="secondary" type="submit">Speichern</button></form>`;
 showModal(modalHead(a.title,`${a.season} · ${TYPES[a.type]} · ${sourceLabel(a)}`)+
 `<div class="tags">${badge(a.release,RELEASE[a.release])}${s?badge(s,{watch:'Watchlist',seen:'Gesehen',ignored:'Ignoriert'}[s]):''}</div>
 <section class="modal-section"><h3>Veröffentlichungen</h3>${releaseInfo}${a.poster?`<p>Cover: <a class="provider-link" href="${esc(a.poster.sourceUrl)}" target="_blank" rel="noopener noreferrer">TVmaze</a> · ${a.poster.scope==='unit'?'Staffelcover':'Serienmotiv'}.</p>`:''}${LANGS.filter(([key])=>key!=='jp'||real).map(([key,label])=>langBar(a,key,key==='jp'?'JP Ton':label)+sourceNote(a,key)).join('')}<p>? = unbekannt. ${real?'≥ = mindestens so viele Folgen nachgewiesen. Die Übersicht kombiniert keine unterschiedlichen Angebote. Kauf und Leihe erscheinen separat. ':''}Gesehene Folgen sind unabhängig davon.</p></section>
 <section class="modal-section"><h3>Mein Sehfortschritt · ${p.watched.length} / ${a.total??'?'}</h3>${p.unmapped?`<p>${p.unmapped} gespeicherte Episoden fehlen im aktuellen Katalog; sie bleiben in der Sicherung erhalten.</p>`:''}
 ${seriesBlocked?'<p>Die gesamte Serie wird ignoriert. Reaktiviere sie, um den Sehstand zu ändern.</p>':episodeButtons}
 ${!seriesBlocked?`${bulk}<div class="actions">${action('watch','+ Watchlist',a.id)}${action('seen','✓ Staffel gesehen',a.id,'success')}${action('ignore','Staffel ignorieren',a.id,'danger')}${s?action('clear','Status zurücksetzen',a.id):''}</div>`:''}</section>
 <section class="modal-section"><h3>Serie & weitere Staffeln</h3>${related.map(t=>`<div class="setting-row"><span>${esc(t.season)}</span><button class="text-btn" data-action="details" data-id="${esc(t.id)}">${t.id===a.id?'Aktuell':'Öffnen'} · ${esc(RELEASE[t.release])}</button></div>`).join('')}<button class="${seriesBlocked?'secondary':'danger'}" data-action="series" data-id="${esc(a.id)}">${seriesBlocked?'Gesamte Serie reaktivieren':'Gesamte Serie dauerhaft ignorieren'}</button><p>Gilt auch für weitere Staffeln derselben Serien-ID. Archivdatensätze ohne geprüfte Staffelzuordnung bleiben eigenständig. Vorherige Sehstände bleiben erhalten.</p></section>
 <section class="modal-section"><h3>Streaming in ${state.settings.country==='DE'?'Deutschland':'Österreich'}</h3>${real?(providers.length?providers.map(o=>offerDetails(a,o)).join(''):'<p>Keine verifizierten Anbieterinformationen auf Episodenebene vorhanden.</p>'):(providers.length?providers.map(p=>`<a class="provider-link" href="${esc(p.url)}" rel="noopener noreferrer" target="_blank">${esc(p.name)} ↗ (manuell)</a>`).join(''):'<p>Keine verifizierten Anbieterinformationen vorhanden.</p>')}
 ${a.providerPages?.length?`<h4>Anbieterangaben (nicht regional bestätigt)</h4><p>Ton- und Untertitelsprachen sind Listen der öffentlichen Seite. Gelistete Folgen und Sprachangaben zählen nicht als bestätigte Streaming-Folgen. Serienangaben gelten nicht automatisch für jede Staffel.</p>${a.providerPages.filter(p=>p.scope!=='work'||!a.providerPages.some(q=>q.scope==='unit'&&q.name===p.name&&q.url===p.url&&!p.audio?.length&&!p.subtitles?.length)).map(p=>pageDetails(p,a.total)).join('')}`:''}
 ${a.notices?.map(n=>`<p><a class="provider-link" href="${esc(n.url)}" rel="noopener noreferrer" target="_blank">${esc(n.label)} ↗</a> · ${esc(n.name)} (Ankündigung, kein aktueller Folgenstand)</p>`).join('')??''}</section>
 ${a.source==='manual'?`<section class="modal-section"><div class="actions">${action('edit','Titel bearbeiten',a.id)}${action('delete','Eigenen Titel löschen',a.id,'danger')}</div></section>`:''}`);
}
function titleForm(a=null){modalId=null;const series=[...new Map(cat().filter(t=>t.source==='manual').map(t=>[t.seriesId,t])).values()];const selected=a?.seriesId??'';const progress=LANGS.map(([k,label])=>`<label>${label}<input type="number" name="${k}" min="0" max="100000" value="${a?.progress[k]??''}" placeholder="Unbekannt"></label>`).join('');showModal(modalHead(a?'Titel bearbeiten':'Eigenen Titel hinzufügen','Manueller Eintrag. Keine automatische Verfügbarkeitsprüfung.')+`<form id="title-form" data-edit="${esc(a?.id??'')}"><div class="form-grid"><label class="full">Anime-Titel<input name="title" required maxlength="250" value="${esc(a?.title??'')}" placeholder="Name des Anime"></label><label>Staffel / Teil<input name="season" required maxlength="250" value="${esc(a?.season??'Staffel 1')}"></label><label>Format<select name="type">${Object.entries(TYPES).map(([k,v])=>`<option value="${k}" ${a?.type===k?'selected':''}>${v}</option>`).join('')}</select></label><label class="full">Zu welcher Serie gehört der Eintrag?<select name="seriesId"><option value="">Neue eigenständige Serie</option>${series.map(t=>`<option value="${esc(t.seriesId)}" ${t.seriesId===selected?'selected':''}>${esc(t.title)}</option>`).join('')}</select></label><label class="full">Alternativtitel (getrennt durch |)<input name="aliases" maxlength="1000" value="${esc(a?.aliases.join(' | ')??'')}"></label><label>Gesamtfolgen<input name="total" type="number" min="1" max="100000" value="${a?.total??''}" placeholder="Unbekannt"></label><label>Veröffentlichungsstatus<select name="release">${Object.entries(RELEASE).map(([k,v])=>`<option value="${k}" ${(a?.release??'unknown')===k?'selected':''}>${v}</option>`).join('')}</select></label></div><section class="modal-section"><h3>Veröffentlichte Folgen je Sprache</h3><p>Felder leer lassen, wenn der Stand unbekannt ist. 0 bedeutet bestätigt keine Folgen.</p><div class="form-grid">${progress}</div></section><div class="actions"><button class="primary" type="submit">Titel speichern</button><button type="button" class="secondary" data-action="close">Abbrechen</button></div></form>`);}
function settings(){modalId=null;showModal(modalHead('Einstellungen','Deine Daten bleiben auf diesem Gerät und in diesem Browser.')+`<section class="modal-section"><h3>Radar</h3><div class="setting-row"><label for="country">Land</label><select id="country" data-setting="country"><option value="DE" ${state.settings.country==='DE'?'selected':''}>Deutschland</option><option value="AT" ${state.settings.country==='AT'?'selected':''}>Österreich</option></select></div><div class="setting-row"><label for="language">Bevorzugte Sprachversion</label><select id="language" data-setting="language">${LANGS.map(([key,label])=>`<option value="${key}" ${state.settings.language===key?'selected':''}>${label}</option>`).join('')}</select></div><div class="setting-row"><label for="header-mode">Header-Motive</label><select id="header-mode" data-setting="headerMode">${HEADER_MODES.map(([key,label])=>`<option value="${key}" ${state.settings.headerMode===key?'selected':''}>${label}</option>`).join('')}</select></div><label class="setting-row">Animationen reduzieren<input type="checkbox" data-setting="reducedMotion" ${state.settings.reducedMotion?'checked':''}></label><label class="setting-row">Fiktive Beispiele einblenden<input type="checkbox" data-setting="demo" ${state.settings.demo?'checked':''}></label></section><section class="modal-section"><h3>Hintergrundmusik</h3><div class="setting-row"><label for="music-volume">Lautstärke</label><div class="music-volume-control"><input id="music-volume" type="range" min="5" max="100" step="5" value="${music.volume}"><output id="music-volume-value" for="music-volume">${music.volume} %</output></div></div></section><section class="modal-section"><h3>Persönliche Daten sichern</h3><p>Browserdaten können gelöscht werden. Exportiere regelmäßig eine JSON-Sicherung. Der Import ersetzt nach Bestätigung deine aktuellen Daten.</p><div class="actions"><button class="primary" data-action="export">Backup exportieren</button><button class="secondary" data-action="import">Backup importieren</button><input id="import-file" type="file" accept=".json,application/json" hidden></div><button class="secondary" data-action="persist">Dauerhaften Browserspeicher anfragen</button><p id="persistence-status"></p></section><section class="modal-section"><h3>Version 0.5.7</h3><p>TVmaze-Katalog und historisches MADB-TV-Archiv mit lokalen Sehständen. Beim Seitenstart wird der zentral geprüfte TVmaze-Stand abgerufen, nach erfolgreichem Abruf eine Stunde lokal zwischengespeichert. Bei Ausfall bleibt der letzte gültige Stand erhalten. Termine und Anbieterhinweise sind keine regionalen Streamingnachweise.</p><a class="provider-link" href="./lab/">API-Quellentest (Entwicklung) ↗</a></section>`);}
function handleAction(el){const action=el.dataset.action;if(action==='series-seen'){
 const rows=bulkSeenGroups.get(el.dataset.id);
 if(!rows)return;
 const candidates=seriesSeenCandidates(state,rows);
 if(!candidates.length||!confirm(`${rows[0].title}: ${candidates.length} angezeigte, vollständig erfasste und abgeschlossene Staffeln als gesehen markieren?\n\nIgnorierte, laufende, angekündigte und unklare Staffeln bleiben unverändert. Künftige Staffeln werden nicht automatisch markiert.`))return;
 const count=markSeriesSeen(state,rows);
 if(count)commit(count===1?'Staffel als gesehen markiert.':count+' Staffeln als gesehen markiert.');
 return;
 }if(action==='news-more'){newsLimit+=6;renderNews();return;}if(action==='news-read'){readNews([el.dataset.id]);return;}if(action==='news-read-all'){readNews(visibleNews().map(x=>x.a.id));return;}if(action==='more'){loadMore();return;}const a=el.dataset.id?find(el.dataset.id):null;if(action==='close'){modal.close();return;}if(action==='export'){exportBackup(state);toast('Sicherung wird heruntergeladen.');return;}if(action==='import'){$('#import-file').click();return;}if(action==='persist'){navigator.storage?.persist?.().then(ok=>{$('#persistence-status')&&($('#persistence-status').textContent=ok?'Dauerhafter Speicher wurde gewährt. Backups bleiben empfohlen.':'Browser hat keinen dauerhaften Speicher zugesichert.');}).catch(()=>toast('Speicheranfrage nicht möglich.',true));return;}if(!a)return;if(action==='details'){details(a);return;}if(action==='edit'){titleForm(a);return;}if(action==='delete'){if(a.source!=='manual'||!confirm('Diesen eigenen Eintrag und seinen Sehstand wirklich löschen?'))return;state.manual=state.manual.filter(x=>x.id!==a.id);delete state.personal[a.id];modal.close();commit('Eigener Titel gelöscht.');return;}
 if(action==='series'){if(!seriesIgnored(state,a)&&!confirm('Alle Staffeln dieser Serie ignorieren? Gespeicherte Sehstände bleiben erhalten.'))return;seriesToggle(state,a.seriesId,a.source==='catalog');commit(seriesIgnored(state,a)?'Gesamte Serie ignoriert.':'Gesamte Serie reaktiviert.');if(modal.open)details(a);return;}
 if(action==='restore'){if(seriesIgnored(state,a)){if(!confirm('Diese Serie wird vollständig ignoriert. Gesamte Serie reaktivieren?'))return;seriesToggle(state,a.seriesId,a.source==='catalog');}else{restoreTitle(state,a);}commit('Reaktiviert.');if(modal.open)details(a);return;}
 if(seriesIgnored(state,a)){toast('Reaktiviere zuerst die gesamte Serie.',true);return;}
 if(action==='episode'){const ep=Number(el.dataset.ep),p=personalFor(state,a),watched=new Set(p.watched);watched.has(ep)?watched.delete(ep):watched.add(ep);setWatched(state,a,[...watched]);commit();details(a);return;}
 if(['watch','seen','ignore','clear'].includes(action)){if(action==='clear'&&!confirm('Persönlichen Status und Sehstand für diese Staffel zurücksetzen?'))return;if(action==='seen'&&(a.total===null||(a.source==='catalog'&&a.episodes.length!==a.total))&&!confirm('Episodenbestand oder Gesamtzahl unvollständig. Diese Staffel trotzdem als gesehen markieren?'))return;changeStatus(state,a,({watch:'watch',seen:'seen',ignore:'ignored',clear:null})[action]);commit(({watch:'Zur Watchlist hinzugefügt.',seen:'Staffel als gesehen markiert.',ignore:'Staffel ignoriert.',clear:'Status zurückgesetzt.'})[action]);if(modal.open)details(a);}}

document.addEventListener('error',e=>{if(e.target?.classList?.contains?.('cover-image'))e.target.remove();},true);
document.addEventListener('click',e=>{const el=e.target.closest('button[data-action],button[data-go]');if(!el||!ready)return;if(el.dataset.go){go(el.dataset.go);if(el.closest('.hero'))$('.workspace').scrollIntoView({behavior:state.settings.reducedMotion?'instant':'smooth'});}else handleAction(el);});
const filterChanged=()=>{page=0;render();};$('#watch-sort').addEventListener('change',()=>{if(!ready||view!=='watchlist')return;watchOrder=$('#watch-sort').value==='phase'?'phase':'anime';page=0;render();});$('#hide-seen').addEventListener('change',()=>{if(!ready||view!=='catalog')return;state.settings.hideSeen=$('#hide-seen').checked;page=0;commit();});$('#hide-ignored').addEventListener('change',()=>{if(!ready||view!=='catalog')return;state.settings.hideIgnored=$('#hide-ignored').checked;page=0;commit();});$('#search').addEventListener('input',filterChanged);initFilters();$('#settings').addEventListener('click',()=>ready&&settings());$('#add-title').addEventListener('click',()=>ready&&titleForm());$('#demo-toggle').addEventListener('click',()=>{if(!ready)return;state.settings.demo=!state.settings.demo;commit();});$('#layout').addEventListener('click',()=>{if(!ready)return;state.settings.layout=state.settings.layout==='list'?'grid':'list';commit();});$('#aside-toggle').addEventListener('click',e=>{const closed=$('.watch-panel').classList.toggle('collapsed');e.currentTarget.textContent=closed?'+':'−';e.currentTarget.setAttribute('aria-expanded',String(!closed));e.currentTarget.setAttribute('aria-label',closed?'Watchlist ausklappen':'Watchlist einklappen');scrollMascot.refresh();});
modal.addEventListener('close',()=>{modalId=null;});
modal.addEventListener('input',e=>{if(e.target.id==='music-volume'){music.setVolume(Number(e.target.value));$('#music-volume-value').textContent=music.volume+' %';}});
modal.addEventListener('change',async e=>{const el=e.target;if(el.dataset.setting){const k=el.dataset.setting;state.settings[k]=k==='headerMode'?normalizeHeaderMode(el.value):el.type==='checkbox'?el.checked:el.value;commit('Einstellung gespeichert.');}if(el.id==='import-file'&&el.files[0]){try{if(el.files[0].size>20*1024*1024)throw Error('Datei ist zu groß.');const next=validateBackup(JSON.parse(await el.files[0].text()));if(!confirm('Die Sicherung ersetzt alle aktuellen persönlichen Daten und eigenen Titel. Fortfahren?'))return;state=next;state.catalogUpdates=reconcileCatalogUpdates(state.catalogUpdates,newsSnapshot);newsShown=false;commit('Sicherung importiert.',true);settings();}catch(err){toast(err.message,true);}finally{el.value='';}}});
modal.addEventListener('submit',e=>{e.preventDefault();const f=e.target,d=new FormData(f);if(f.id==='watched-form'){const a=find(modalId);if(!a)return;const n=Number(d.get('count'));if(!Number.isInteger(n)||n<0||n>(a.total??100000))return;setWatched(state,a,Array.from({length:n},(_,i)=>i+1));commit('Sehstand gespeichert.');details(a);}if(f.id==='title-form'){try{const old=state.manual.find(a=>a.id===f.dataset.edit),existingSeries=d.get('seriesId'),id=old?.id??`local:${crypto.randomUUID()}`,seriesId=existingSeries||old?.seriesId||`series:${crypto.randomUUID()}`;const number=k=>d.get(k)===''?null:Number(d.get(k));const a=validateTitle({id,seriesId,title:d.get('title'),season:d.get('season'),aliases:String(d.get('aliases')).split('|'),type:d.get('type'),total:number('total'),release:d.get('release'),progress:Object.fromEntries(LANGS.map(([k])=>[k,number(k)])),providers:old?.providers??[]});const dupe=cat().filter(t=>t.source!=='demo').find(t=>t.id!==id&&normalize(t.title)===normalize(a.title)&&normalize(t.season)===normalize(a.season)&&t.type===a.type);if(dupe)throw Error('Dieser Titel und diese Staffel sind bereits angelegt.');if(old&&personalFor(state,id).watched.some(n=>a.total!==null&&n>a.total)&&!confirm('Die neue Gesamtzahl ist kleiner als dein Sehstand. Überzählige Episoden entfernen?'))return;if(old){state.manual=state.manual.map(t=>t.id===id?a:t);const p=personalFor(state,id);if(p.status==='seen')changeStatus(state,a,'seen');else if(p.status==='watch')setWatched(state,a,p.watched);}else state.manual.push(a);go('catalog');commit('Titel gespeichert.');details(a);}catch(err){toast(err.message,true);}}});
window.addEventListener('hashchange',()=>go(location.hash.slice(1)));
async function start(){
 try{state=await read();}catch(err){storageFailed=true;toast('Lokaler Speicher nicht verfügbar. Änderungen bitte exportieren.',true);}
 document.documentElement.classList.toggle('reduced',state.settings.reducedMotion);splash.preferencesLoaded();refreshHeader();scheduleHeaderMidnight();
 await Promise.all([loadLatestCatalog({cache:createRemoteCatalogCache()}).then(x=>{liveCatalog=x.catalog;liveStatus={checkedOn:x.checkedOn,status:x.status};}).catch(e=>catalogError=e.message),loadArchiveCatalog().then(x=>archiveCatalog=x).catch(e=>archiveError=e.message)]);
 if(catalogError||archiveError)toast('Ein Katalogteil konnte nicht geladen werden. Persönliche Daten bleiben erhalten.',true);
 if(!catalogError&&liveCatalog.length){newsSnapshot=captureCatalogUpdates(liveCatalog,availabilityFor);if(newsSnapshot.size)await rememberNews(previous=>reconcileCatalogUpdates(previous,newsSnapshot));}
 ready=true;view=Object.hasOwn(VIEWS,location.hash.slice(1))?location.hash.slice(1):'catalog';render();splash.finish();
}
start().catch(()=>{ready=false;splash.abort();$('#demo-notice strong').textContent='Start fehlgeschlagen – bitte Seite neu laden.';toast('Anime Radar konnte nicht gestartet werden. Deine gespeicherten Listen bleiben erhalten.',true);});
