// The regular website uses the reviewed snapshot, never the source-test API.
import {compileCatalog} from './catalog.js';
import {LANGS,safeUrl} from '../model.js';
import {projectOffers} from './availability-view.js';
import {covers} from '../data/tvmaze-covers.js';
import {trustedPoster} from './tvmaze-refresh.js';
import {releaseNotices} from '../data/provider-links.js';
import {projectProviderPages} from './provider-hints.js';
import {seasonFacts} from '../data/reviewed-season-facts.js';

export function projectLiveCatalog(snapshot) {
  const c=compileCatalog(snapshot), provenance=c.data.provenance;
  if(provenance?.source!=='tvmaze'||provenance.license!=='CC BY-SA'||
    !/^\d{4}-\d{2}-\d{2}$/.test(provenance.checkedOn))throw Error('Katalogherkunft unbekannt.');
  const snapshotDate=provenance.checkedOn;
  const recent=new Date(Date.parse(snapshotDate)-30*86400000).toISOString().slice(0,10);
  const links=new Map(c.data.mappings.filter(m=>m.source==='tvmaze').map(m=>[m.resource+':'+m.targetId,m]));
  return c.data.units.filter(u=>c.idx.work.get(u.workId).kind==='anime').map(u=>{
    const w=c.idx.work.get(u.workId),episodes=[...(c.episodesByUnit.get(u.id)??[])].sort((a,b)=>a.number-b.number);
    const mapping=links.get('season:'+u.id);
    const workMapping=links.get('show:'+w.id);
    const checkedOn=u.checkedOn??snapshotDate;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(checkedOn)||checkedOn>snapshotDate)throw Error('Ungültiger Staffel-Datenstand.');
    const unitPoster=trustedPoster(u.poster),workPoster=trustedPoster(w.poster);
    const poster=covers['season:'+mapping?.externalId]??(unitPoster?{url:unitPoster,sourceUrl:'https://www.tvmaze.com/seasons/'+mapping.externalId,scope:'unit'}:null)??covers['show:'+workMapping?.externalId]??(workPoster?{url:workPoster,sourceUrl:'https://www.tvmaze.com/shows/'+workMapping.externalId,scope:'work'}:null);
    const sourceUrl=safeUrl(mapping?.evidence.split(' ')[0]);
    if(!sourceUrl||new URL(sourceUrl).hostname!=='www.tvmaze.com')throw Error('Quellenlink fehlt.');
    const past=episodes.filter(e=>e.airDate&&e.airDate<checkedOn).length||null;
    const premiere=u.premiereDate??episodes[0]?.airDate??null;
    const nextDate=episodes.filter(e=>e.airDate&&e.airDate>=checkedOn).map(e=>e.airDate).sort()[0]??null;
    const newSeason=!!premiere&&premiere>=new Date(Date.parse(snapshotDate)-7*86400000).toISOString().slice(0,10)&&premiere<=snapshotDate;
    const stale=Date.parse(snapshotDate)-Date.parse(checkedOn)>14*86400000;
    const factCandidate=seasonFacts[mapping?.externalId];
    const fact=factCandidate?.showId===workMapping?.externalId?factCandidate:null;
    let total=u.total,release=u.release,reviewConflict=false;
    // The independently confirmed total may only complete a season if the API
    // has exactly the matching numbered episodes (and dates in the past).
    if(fact?.total){
      if((total!==null&&total!==fact.total)||episodes.some(e=>e.number>fact.total)){
        total=null;release='unknown';reviewConflict=true;
      }else if(total===null){
        total=fact.total;
        if(episodes.length===total&&episodes.every((e,i)=>e.number===i+1&&e.airDate&&e.airDate<checkedOn))release='complete';
      }
    }
    const announcedPeriod=fact?.period&&episodes.length===0&&fact.period>=snapshotDate.slice(0,7)?fact.period:null;
    if(announcedPeriod&&release==='unknown')release='upcoming';
    const pages=projectProviderPages(c,u,workMapping?.externalId,mapping?.externalId);
    const recentEpisode=episodes.some(e=>e.airDate>=recent&&e.airDate<checkedOn);
    return {id:u.id,seriesId:w.id,title:w.title,season:u.title,
      aliases:[...new Set([...w.aliases,...u.aliases])],type:u.format==='special'?'ova':u.format,
      total,release,progress:Object.fromEntries(LANGS.map(([k])=>[k,null])),
      providers:[],streamingOffers:projectOffers(c,u),poster,providerPages:pages,quickLinks:pages.filter(p=>p.scope!=='episode').sort((a,b)=>Number(b.scope==='unit')-Number(a.scope==='unit')).filter((p,i,all)=>all.findIndex(q=>q.name===p.name&&q.url===p.url)===i),
      notices:releaseNotices[mapping?.externalId]??[],source:'catalog',catalogSource:'tvmaze',description:'',episodes,listed:episodes.length||null,
      passedDates:past,sourceUrl,checkedOn,year:w.year,premiere,nextDate,newSeason,stale,announcedPeriod,reviewConflict,seasonFacts:fact?.sources??[],
      radarEligible:!stale&&(['upcoming','airing'].includes(release)||recentEpisode)};
  });
}
export async function loadLiveCatalog(fetchImpl=globalThis.fetch) {
  const r=await fetchImpl(new URL('../data/tvmaze-live-catalog.json',import.meta.url),{cache:'no-cache'});
  if(!r.ok)throw Error('Katalog konnte nicht geladen werden (HTTP '+r.status+').');
  return projectLiveCatalog(await r.json());
}
