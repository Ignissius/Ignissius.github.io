// Central, additive catalogue refresh. Source identities are never inferred from names.
// TVmaze API data CC BY-SA: https://www.tvmaze.com/api#licensing
import {compileCatalog,resolveSource} from './catalog.js';
import {normalize} from '../model.js';

const positive=n=>Number.isSafeInteger(n)&&n>0;
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s?s:null;
const text=s=>typeof s==='string'&&s.trim()&&s.length<=1000?s.trim():null;
const unique=a=>[...new Set(a.filter(Boolean))];
const titleKey=s=>normalize(s).replace(/\s/g,'');
const sourceURL=(kind,id)=>'https://www.tvmaze.com/'+({show:'shows',season:'seasons',episode:'episodes'})[kind]+'/'+id;
const fail=message=>{throw Error(message);};
export function isModernAnime(show){
 const premiere=date(show?.premiered),country=show?.network?.country?.code??show?.webChannel?.country?.code;
 return positive(show?.id)&&!!text(show.name)&&show.type==='Animation'&&Array.isArray(show.genres)&&show.genres.includes('Anime')&&
   (show.language==='Japanese'||country==='JP')&&!!premiere&&premiere>='2018-01-01';
}
export function trustedPoster(raw){
 try{const u=new URL(raw);return u.protocol==='https:'&&u.hostname==='static.tvmaze.com'&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash&&
 /^\/uploads\/images\/medium_portrait\/\d+\/\d+\.(jpg|jpeg|png|webp)$/i.test(u.pathname)?u.href:null;}catch{return null;}
}
function recordsById(rows,label){
 if(!Array.isArray(rows))fail('missing-'+label);
 const ids=new Map();
 for(const r of rows){if(!positive(r?.id)||ids.has(r.id))fail('duplicate-or-invalid-'+label);ids.set(r.id,r);}
 return ids;
}
const matchesArchive=(archive,names)=>archive.filter(a=>[a.title,a.original,...a.aliases].map(titleKey).some(k=>k&&names.has(k))).map(a=>a.id);
export function releaseFromDates(season,episodes,show,on){
 const order=positive(season.episodeOrder)?season.episodeOrder:null;
 const allDated=episodes.length>0&&episodes.every(e=>date(e.airdate));
 const past=episodes.filter(e=>date(e.airdate)&&e.airdate<on);
 const upcoming=episodes.some(e=>date(e.airdate)&&e.airdate>=on);
 const numbered=episodes.every((e,i)=>e.number===i+1);
 if(order&&episodes.length===order&&numbered&&allDated&&past.length===order)return 'complete';
 if(!past.length&&(upcoming||(date(season.premiereDate)&&season.premiereDate>=on)))return 'upcoming';
 const recentPast=past.some(e=>Date.parse(on)-Date.parse(e.airdate)<=30*86400000);
 if(past.length&&(upcoming||(date(season.endDate)&&season.endDate>=on)||(recentPast&&!date(season.endDate)&&show.status==='Running')))return 'airing';
 return 'unknown';
}
function addMap(c,kind,id,entity,targetId,on){
 c.mappings.push({source:'tvmaze',resource:kind,externalId:String(id),entity,targetId,identity:'source-id',
 evidence:sourceURL(kind,id)+' (api)',checkedOn:on});
}
/** Preserve every existing work/unit/episode mapping. Quarantine entire conflicting show.
 *  Bundle = verified API show, seasons, regular episode list, AKAs; names only flag collisions.
 */
export function refreshTVmaze(previous,bundles,archive,on){
 if(!date(on)||!Array.isArray(bundles)||!Array.isArray(archive))fail('invalid-refresh-input');
 let c=compileCatalog(previous).data;
 if(c.provenance?.source!=='tvmaze'||c.provenance.license!=='CC BY-SA'||!date(c.provenance.checkedOn)||on<c.provenance.checkedOn)fail('invalid-previous-provenance');
 const oldDate=c.provenance.checkedOn;
 for(const u of c.units)if(!u.checkedOn)u.checkedOn=oldDate;
 const results=[],seen=new Set();
 const accepted=[];
 for(const bundle of bundles){
  const show=bundle?.show,id=show?.id;
  if(seen.has(id))fail('duplicate-bundle');seen.add(id);
  try{
   if(!positive(id)||!text(show.name))fail('invalid-show');
   const compiled=compileCatalog(c);
   const mapped=resolveSource(compiled,'tvmaze','show',String(id));
   if(!mapped&&!isModernAnime(show))fail('not-confirmed-modern-japanese-anime');
   if(mapped&&(show.type!=='Animation'||show.language!=='Japanese'&&show.network?.country?.code!=='JP'&&show.webChannel?.country?.code!=='JP'))fail('existing-show-classification-changed');
   const seasons=recordsById(bundle.seasons,'season'),eps=recordsById(bundle.episodes,'episode');
   if(!Array.isArray(bundle.aliases))fail('missing-aliases');
   if(!seasons.size)fail('no-season-id');
   const aliases=unique(bundle.aliases.map(a=>text(a?.name)));
   const names=new Set([show.name,...aliases].map(titleKey).filter(Boolean));
   if(!mapped){
    const archived=matchesArchive(archive,names);
    if(archived.length)fail('archive-title-collision:'+archived.join(','));
    const conflicting=c.works.filter(w=>[w.title,...w.aliases].map(titleKey).some(k=>k&&names.has(k)));
    if(conflicting.length)fail('other-tvmaze-title-collision:'+conflicting.map(w=>w.id).join(','));
   }
   const next=structuredClone(c);
   const wId=mapped?.targetId??'tvmaze:work:'+id;
   const work=next.works.find(w=>w.id===wId);
   if(mapped&&!work)fail('missing-mapped-work');
   const year=date(show.premiered)?Number(show.premiered.slice(0,4)):null;
   if(work&&work.year!==null&&year!==null&&work.year!==year)fail('show-year-changed');
   if(!work){
    next.works.push({id:wId,title:text(show.name),aliases,kind:'anime',year,related:[],poster:trustedPoster(show.image?.medium)});
    addMap(next,'show',id,'work',wId,on);
   }else{
    // Do not widen known aliases (some refer to only one sequel), or relabel established identity.
    if(trustedPoster(show.image?.medium))work.poster=trustedPoster(show.image.medium);
   }
   const byNumber=new Map();
   for(const s of seasons.values()){
    if(!positive(s.number)||byNumber.has(s.number))fail('ambiguous-season-number');
    byNumber.set(s.number,s);
   }
   const regularBySeason=new Map();
   for(const e of eps.values()){
    if(e.type!=='regular'){
     if(typeof e.type!=='string'||!e.type.endsWith('_special'))fail('unknown-episode-type');
     continue;  // no OVAs/specials in ordinary TV episode progress
    }
    if(!positive(e.number)||!byNumber.has(e.season)||(e.airdate!==null&&e.airdate!==''&&!date(e.airdate)))fail('invalid-regular-episode');
    const group=regularBySeason.get(e.season)??[];
    group.push(e);regularBySeason.set(e.season,group);
   }
   const existingUnitIds=new Set(c.units.filter(u=>u.workId===wId).map(u=>u.id));
   for(const s of seasons.values()){
    const m=resolveSource(compiled,'tvmaze','season',String(s.id));
    const uId=m?.targetId??'tvmaze:unit:'+s.id;
    let u=next.units.find(u=>u.id===uId);
    if(u&&(u.workId!==wId||!m))fail('season-identity-conflict');
    if(u&&Number(u.sourceNumber??u.title.match(/^Staffel (\d+)/)?.[1])!==s.number)fail('season-renumbered');
    const seasonEpisodes=(regularBySeason.get(s.number)??[]).sort((a,b)=>a.number-b.number);
    if(new Set(seasonEpisodes.map(e=>e.number)).size!==seasonEpisodes.length)fail('duplicate-episode-number');
    const order=positive(s.episodeOrder)?s.episodeOrder:null;
    if(s.episodeOrder!==null&&s.episodeOrder!==undefined&&s.episodeOrder!==0&&!order)fail('invalid-episode-order');
    if(u&&u.total!==null&&order!==null&&u.total!==order)fail('known-total-changed');
    const total=u?.total??order;
    if(total!==null&&seasonEpisodes.some(e=>e.number>total))fail('episode-exceeds-total');
    const existingRegular=compiled.episodesByUnit.get(uId)??[];
    const refreshedRegular=new Set();
    for(const e of seasonEpisodes){
     const em=resolveSource(compiled,'tvmaze','episode',String(e.id));
     const epId=em?.targetId??'tvmaze:episode:'+e.id;
     const old=next.episodes.find(x=>x.id===epId);
     if(old&&(old.unitId!==uId||old.kind!=='regular'||old.number!==e.number||!em))fail('episode-identity-or-number-changed');
     if(!old&&existingRegular.some(x=>x.number===e.number))fail('replacement-episode-id');
     if(old){if(date(e.airdate))old.airDate=e.airdate; /* unknown new date must not erase known date */}
     else {next.episodes.push({id:epId,unitId:uId,number:e.number,kind:'regular',airDate:date(e.airdate)});addMap(next,'episode',e.id,'episode',epId,on);}
     refreshedRegular.add(epId);
    }
    if(existingRegular.some(e=>!refreshedRegular.has(e.id)))fail('previously-known-episode-missing');
    const calculatedRelease=releaseFromDates({...s,episodeOrder:total},seasonEpisodes,show,on);
    const release=u?.release==='upcoming'&&calculatedRelease==='unknown'&&!seasonEpisodes.some(e=>date(e.airdate)&&e.airdate<on)?'upcoming':calculatedRelease;
    if(!u){
     u={id:uId,workId:wId,title:'Staffel '+s.number+(text(s.name)?' – '+text(s.name):''),aliases:unique([text(s.name)]),format:'series',total,release,sourceNumber:s.number,checkedOn:on,premiereDate:date(s.premiereDate),poster:trustedPoster(s.image?.medium)};
     next.units.push(u);addMap(next,'season',s.id,'unit',uId,on);
    }else{
     u.total=total;u.release=release;u.checkedOn=on;u.sourceNumber=s.number;u.premiereDate=date(s.premiereDate)??u.premiereDate??null;
     if(trustedPoster(s.image?.medium))u.poster=trustedPoster(s.image.medium);
    }
    existingUnitIds.delete(uId);
   }
   if(existingUnitIds.size)fail('previously-known-season-missing');
   compileCatalog(next);
   results.push({id,title:show.name,status:'accepted',newUnits:next.units.length-c.units.length,newEpisodes:next.episodes.length-c.episodes.length});
   c=next;accepted.push(id);
  }catch(e){results.push({id,title:text(show?.name),status:'review',reason:String(e.message).slice(0,1000)});}
 }
 if(accepted.length)c.provenance={...c.provenance,origin:'api',checkedOn:on};
 compileCatalog(c);
 return {catalog:c,results,accepted};
}
