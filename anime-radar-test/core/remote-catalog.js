// Cross-origin catalogue reader; verified transport, separate from personal state.
// No source API, credentials, data-dependent URL or user-state access.
import {validateStaticTVmazeCatalog} from './static-catalog-gate.js';
import {projectLiveCatalog} from './catalog-view.js';

export const PUBLIC_CATALOG_URL='https://raw.githubusercontent.com/Ignissius/iggys-anime-radar-data/main/tvmaze-live-catalog.json';
export const BUNDLED_CATALOG_URL=new URL('../data/tvmaze-live-catalog.json',import.meta.url);
export const MAX_CATALOG_BYTES=8*1024*1024;
export const REMOTE_INTERVAL_MS=60*60*1000;
const ensure=(ok,msg)=>{if(!ok)throw Error('Katalog: '+msg);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const day=now=>new Date(now).toISOString().slice(0,10);
const stamp=c=>c.provenance.checkedOn;

export function validateRemoteSnapshot(c,now=Date.now()){
 const stats=validateStaticTVmazeCatalog(c);
 ensure(c.works.every(w=>w.kind==='anime')&&c.units.every(u=>u.format==='series')&&
  c.episodes.every(e=>e.kind==='regular'),'unzulässiges Katalogformat');
 ensure(stats.checkedOn<=day(now),'Katalogdatum liegt in der Zukunft');
 return stats;
}
export function assertRemoteSuccessor(old,next,now=Date.now()){
 validateRemoteSnapshot(old,now);validateRemoteSnapshot(next,now);
 ensure(stamp(next)>=stamp(old),'älterer Katalogstand');
 if(stamp(next)===stamp(old)){
  ensure(same(old,next),'abweichender gleicher Katalogstand');return;
 }
 const specs=[
  ['works',['title','aliases','year','kind','related']],
  ['units',['workId','format','title','aliases']],
  ['episodes',['unitId','number','kind']]
 ];
 for(const [key,fields] of specs){
  const nextRows=new Map(next[key].map(r=>[r.id,r]));
  for(const oldRow of old[key]){
   const row=nextRows.get(oldRow.id);
   ensure(row&&fields.every(k=>same(oldRow[k],row[k])),'bekannte Katalog-ID verändert');
   if(key==='units'){
    ensure((oldRow.sourceNumber===undefined||row.sourceNumber===oldRow.sourceNumber)&&
     (oldRow.total===null||row.total===oldRow.total)&&row.checkedOn>=oldRow.checkedOn,'Staffelzuordnung geändert');
   }
   if(key==='episodes')ensure(oldRow.airDate===null||row.airDate!==null,'bekannter Termin entfernt');
  }
 }
 const mappings=new Map(next.mappings.map(m=>[JSON.stringify([m.source,m.resource,m.externalId]),m]));
 for(const oldMap of old.mappings)ensure(same(mappings.get(JSON.stringify([oldMap.source,oldMap.resource,oldMap.externalId])),oldMap),'Quellzuordnung geändert');
}
async function readJson(response,{remote=false}={}){
 ensure(response.ok,'HTTP '+response.status);
 if(remote){
  const mime=(response.headers.get('content-type')??'').split(';')[0].trim().toLowerCase();
  ensure(['application/json','text/plain'].includes(mime),'unerwarteter Antworttyp');
 }
 const length=response.headers.get('content-length');
 ensure(length===null||(/^\d+$/.test(length)&&Number(length)<=MAX_CATALOG_BYTES),'Datei zu groß');
 // Bound decoded response even when chunked or compressed; never parse HTML or execute JS.
 const reader=response.body?.getReader();
 ensure(reader,'Antwort ohne lesbaren Datenstrom');
 let bytes=0;const chunks=[];const decoder=new TextDecoder('utf-8',{fatal:true});
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;ensure(bytes<=MAX_CATALOG_BYTES,'Datei zu groß');chunks.push(decoder.decode(value,{stream:true}));}
  chunks.push(decoder.decode());
  ensure(bytes>0,'leere Antwort');return JSON.parse(chunks.join(''));
 }catch(e){try{void reader.cancel().catch(()=>{});}catch{}throw e;}finally{try{reader.releaseLock();}catch{}}
}
async function request(fetchImpl,url,{remote,timeoutMs}){
 const controller=new AbortController();let timer;
 try{
  const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('Katalogabruf zu langsam'));},timeoutMs);});
  const result=Promise.resolve().then(async()=>{
   const r=await fetchImpl(url,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
    mode:remote?'cors':'same-origin',cache:remote?'default':'no-cache',signal:controller.signal});
   if(remote)ensure(!r.redirected&&(!r.url||r.url===PUBLIC_CATALOG_URL),'unerlaubte Weiterleitung');
   return readJson(r,{remote});
  });
  return await Promise.race([result,deadline]);
 }finally{clearTimeout(timer);controller.abort();}
}
// Cache adapter is deliberately separate from personal IndexedDB. A remote
// update is not used until atomically committed; on a failed commit keep the
// last known-good snapshot. No cached personal or regional data is written.
export async function loadLatestCatalog({fetchImpl=globalThis.fetch,cache,now=Date.now(),
 timeoutMs=4000,intervalMs=REMOTE_INTERVAL_MS}={}){
 let bundled,stored,baseline,source,cacheUsable=true,checkedAt=0;
 const bundledJob=request(fetchImpl,BUNDLED_CATALOG_URL,{remote:false,timeoutMs})
  .then(c=>{validateRemoteSnapshot(c,now);return c;}).catch(()=>null);
 const cachedJob=Promise.resolve().then(()=>cache?.read()).catch(()=>{cacheUsable=false;return null;});
 [bundled,stored]=await Promise.all([bundledJob,cachedJob]);
 if(stored?.snapshot){
  try{
   validateRemoteSnapshot(stored.snapshot,now);
   if(bundled)assertRemoteSuccessor(bundled,stored.snapshot,now);
   baseline=stored.snapshot;source='cache';
   checkedAt=Number.isFinite(stored.checkedAt)&&stored.checkedAt>=0&&stored.checkedAt<=now?stored.checkedAt:0;
  }catch{stored=null;}
 }
 if(!baseline&&bundled){baseline=bundled;source='bundled';}
 ensure(baseline,'kein gültiger mitgelieferter oder gespeicherter Katalog');
 const result=(status)=>({catalog:projectLiveCatalog(baseline),snapshot:baseline,source,status,checkedOn:stamp(baseline)});
 if(!cacheUsable||!cache?.saveIfNewer)return result('fallback');
 if(checkedAt&&now-checkedAt<intervalMs)return result('cached');
 try{
  const next=await request(fetchImpl,PUBLIC_CATALOG_URL,{remote:true,timeoutMs});
  assertRemoteSuccessor(baseline,next,now);
  // A concurrent browser tab may already have saved a newer valid snapshot.
  // The adapter must return the actual winning record.
  const saved=await cache.saveIfNewer({snapshot:next,checkedAt:now},{baseline,now});
  assertRemoteSuccessor(next,saved.snapshot,now);
  baseline=saved.snapshot;source=same(baseline,next)?'remote':'cache';
  return result('fresh');
 }catch{return result('fallback');}
}
