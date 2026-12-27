// MADB TV archive, deliberately separate from TVmaze and streaming proofs.
import {emptyProgress} from './availability-view.js';
import {archivePoster} from './archive-covers.js?v=0.5.5';
import {archiveCoverLinks} from '../data/madb-cover-links.js?v=0.5.5';
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const nonempty=s=>typeof s==='string'&&s.trim().length>0&&s.length<=1000;
const releaseId=s=>typeof s==='string'&&/^C\d+$/.test(s);
const positive=n=>Number.isSafeInteger(n)&&n>0&&n<=100000;
const error=()=>Error('MADB-Katalog unvollständig oder ungültig.');
const terms='https://github.com/mediaarts-db/dataset#12-データセットの権利';
export function projectArchiveCatalog(manifest,parts,coverLinks=archiveCoverLinks){
 if(manifest?.schema!==1||manifest.source!=='madb'||manifest.terms!==terms||
    !/^\d+\.\d+\.\d+$/.test(manifest.version)||!validDate(manifest.releaseDate)||
    manifest.releaseUrl!=='https://github.com/mediaarts-db/dataset/releases/tag/'+manifest.version||
    !Array.isArray(manifest.parts)||manifest.parts.length!==4||!Array.isArray(parts)||parts.length!==4)throw error();
 const ids=new Set(),episodeIds=new Set(),rows=[];
 for(let i=0;i<4;i++){
  const p=manifest.parts[i],records=parts[i];
  if(p?.file!=='madb-tv-'+i+'.json'||!Array.isArray(records)||p.entries!==records.length)throw error();
  let episodeCount=0;
  for(const r of records){
   if(!releaseId(r?.id)||Number(r.id.slice(1))%4!==i||ids.has(r.id)||!releaseId(r.group)||
    !nonempty(r.title)||!nonempty(r.original)||!nonempty(r.label)||!Array.isArray(r.aliases)||!r.aliases.every(nonempty)||
    !validDate(r.start)||!validDate(r.end)||r.start>r.end||r.end>manifest.releaseDate||
    !positive(r.total)||!Array.isArray(r.episodes)||r.total!==r.episodes.length)throw error();
   ids.add(r.id);episodeCount+=r.total;
   const episodes=r.episodes.map((e,j)=>{
    if(!Array.isArray(e)||e.length!==3||!/^M\d+$/.test(e[0])||episodeIds.has(e[0])||e[1]!==j+1||!validDate(e[2])||e[2]<r.start||e[2]>r.end)throw error();
    episodeIds.add(e[0]);return {id:'madb:episode:'+e[0],number:e[1],airDate:e[2]};
   });
   rows.push({id:'madb:unit:'+r.id,seriesId:'madb:series:'+r.group,title:r.title,season:r.label,aliases:r.aliases,
     originalTitle:r.original,year:Number(r.start.slice(0,4)),type:'series',total:r.total,release:'complete',
     progress:emptyProgress(),providers:[],streamingOffers:[],poster:archivePoster(r,coverLinks[r.id]),quickLinks:[],notices:[],
     source:'catalog',catalogSource:'madb',description:'',episodes,listed:episodes.length,passedDates:episodes.length,
     sourceUrl:'https://mediaarts-db.artmuseums.go.jp/id/'+r.id,checkedOn:manifest.releaseDate,
     sourceVersion:manifest.version,sourceTerms:terms,sourceReleaseUrl:manifest.releaseUrl,radarEligible:false});
  }
  if(p.episodes!==episodeCount)throw error();
 }
 if(rows.length!==manifest.stats?.accepted||episodeIds.size!==manifest.stats?.episodes||
  rows.some(r=>!ids.has(r.seriesId.split(':').pop())))throw error();
 return rows.sort((a,b)=>b.year-a.year||a.title.localeCompare(b.title)||a.id.localeCompare(b.id));
}
export async function loadArchiveCatalog(fetchImpl=globalThis.fetch){
 const read=async file=>{const response=await fetchImpl(new URL('../data/madb/'+file,import.meta.url),{cache:'no-cache'});if(!response.ok)throw error();return response.json();};
 const manifest=await read('madb-tv-manifest.json');
 // Fixed filenames, no untrusted URL from a manifest.
 return projectArchiveCatalog(manifest,await Promise.all([0,1,2,3].map(i=>read('madb-tv-'+i+'.json'))));
}
