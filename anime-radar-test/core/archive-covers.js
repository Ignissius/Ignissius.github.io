// A cover reference is visual only, never a catalogue identity or streaming mapping.
import {trustedPoster} from './tvmaze-refresh.js';
const positive=n=>Number.isSafeInteger(n)&&n>0;
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const fields=['basis','checkedOn','end','scope','seasonId','showId','sourceUrl','start','title','total','url'];
export function archivePoster(record,entry){
 if(!entry||Object.keys(entry).sort().join(',')!==fields.join(',')||entry.title!==record.original||entry.start!==record.start||entry.end!==record.end||entry.total!==record.total||!positive(entry.showId)||!date(entry.checkedOn)||!trustedPoster(entry.url))return null;
 if(entry.scope==='work'){
  if(entry.seasonId!==null||!['reviewed-series','exact-release'].includes(entry.basis))return null;
 }else if(entry.scope==='unit'){
  if(!positive(entry.seasonId)||entry.basis!=='exact-release')return null;
 }else return null;
 const prefix=entry.scope==='unit'?'/seasons/'+entry.seasonId:'/shows/'+entry.showId;
 try{const u=new URL(entry.sourceUrl);if(u.origin!=='https://www.tvmaze.com'||u.username||u.password||u.search||u.hash||!(u.pathname===prefix||u.pathname.startsWith(prefix+'/')))return null;}catch{return null;}
 return {url:entry.url,sourceUrl:entry.sourceUrl,scope:entry.scope};
}
export function validateArchiveCovers(records,links){
 if(!links||typeof links!=='object'||Array.isArray(links))throw Error('Invalid archive covers');
 const index=new Map(records.map(r=>[r.id,r]));
 for(const [id,entry] of Object.entries(links))if(!index.has(id)||!archivePoster(index.get(id),entry))throw Error('Invalid archive cover: '+id);
 return Object.keys(links).length;
}
