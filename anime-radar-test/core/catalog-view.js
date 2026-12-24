// The regular website uses the reviewed snapshot, never the source-test API.
import {compileCatalog, airing} from './catalog.js';
import {LANGS,safeUrl} from '../model.js';

export function projectLiveCatalog(snapshot) {
  const c=compileCatalog(snapshot), provenance=c.data.provenance;
  if(provenance?.source!=='tvmaze'||provenance.license!=='CC BY-SA'||
    !/^\d{4}-\d{2}-\d{2}$/.test(provenance.checkedOn))throw Error('Katalogherkunft unbekannt.');
  const checkedOn=provenance.checkedOn;
  const recent=new Date(Date.parse(checkedOn)-30*86400000).toISOString().slice(0,10);
  return c.data.units.filter(u=>c.idx.work.get(u.workId).kind==='anime').map(u=>{
    const w=c.idx.work.get(u.workId),episodes=[...(c.episodesByUnit.get(u.id)??[])].sort((a,b)=>a.number-b.number);
    const mapping=c.data.mappings.find(m=>m.source==='tvmaze'&&m.entity==='unit'&&m.targetId===u.id);
    const sourceUrl=safeUrl(mapping?.evidence.split(' ')[0]);
    if(!sourceUrl||new URL(sourceUrl).hostname!=='www.tvmaze.com')throw Error('Quellenlink fehlt.');
    const past=airing(c,u.id,checkedOn).confirmed;
    return {id:u.id,seriesId:w.id,title:w.title,season:u.title,
      aliases:[...new Set([...w.aliases,...u.aliases])],type:u.format==='special'?'ova':u.format,
      total:u.total,release:u.release,progress:Object.fromEntries(LANGS.map(([k])=>[k,null])),
      providers:[],source:'catalog',description:'',episodes,listed:episodes.length||null,
      passedDates:past,sourceUrl,checkedOn,
      radarEligible:['upcoming','airing'].includes(u.release)||(u.release==='complete'&&episodes.some(e=>e.airDate>=recent&&e.airDate<=checkedOn))};
  });
}
export async function loadLiveCatalog(fetchImpl=globalThis.fetch) {
  const r=await fetchImpl(new URL('../data/tvmaze-live-catalog.json',import.meta.url),{cache:'no-cache'});
  if(!r.ok)throw Error('Katalog konnte nicht geladen werden (HTTP '+r.status+').');
  return projectLiveCatalog(await r.json());
}
