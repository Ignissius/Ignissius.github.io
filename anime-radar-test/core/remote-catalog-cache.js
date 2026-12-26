// Isolated database, no personal-store migration or backup changes.
import {assertRemoteSuccessor,validateRemoteSnapshot} from './remote-catalog.js';
const DB='iggys-anime-radar-catalog-cache',STORE='snapshots',KEY='tvmaze-v1';
const TIMEOUT=2000;
const bounded=(register)=>new Promise((resolve,reject)=>{
 let finished=false;const finish=(error,value)=>{if(finished)return false;finished=true;clearTimeout(timer);error?reject(error):resolve(value);return true;};
 const timer=setTimeout(()=>finish(Error('Katalogspeicher Zeitlimit')),TIMEOUT);
 try{register(finish,()=>finished);}catch(e){finish(e);}
});
function open(idb){
 return bounded((finish,done)=>{
  const req=idb.open(DB,1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE);};
  req.onerror=()=>finish(req.error??Error('Katalogspeicher nicht verfügbar'));
  req.onblocked=()=>finish(Error('Katalogspeicher blockiert'));
  req.onsuccess=()=>{if(done())req.result.close();else finish(null,req.result);};
 });
}
export function chooseCacheRecord(previous,incoming,{baseline,now}){
 validateRemoteSnapshot(incoming.snapshot,now);
 assertRemoteSuccessor(baseline,incoming.snapshot,now);
 if(previous?.snapshot){
  let valid=true;
  try{validateRemoteSnapshot(previous.snapshot,now);assertRemoteSuccessor(baseline,previous.snapshot,now);}catch{valid=false;}
  if(valid&&previous.snapshot.provenance.checkedOn>incoming.snapshot.provenance.checkedOn){
   assertRemoteSuccessor(incoming.snapshot,previous.snapshot,now);return previous;
  }
  if(valid)assertRemoteSuccessor(previous.snapshot,incoming.snapshot,now);
 }
 return {snapshot:incoming.snapshot,checkedAt:incoming.checkedAt};
}
export function createRemoteCatalogCache(idb=globalThis.indexedDB){
 return {
  async read(){
   const db=await open(idb);
   try{return await bounded(finish=>{
    const tx=db.transaction(STORE,'readonly'),rq=tx.objectStore(STORE).get(KEY);
    rq.onsuccess=()=>finish(null,rq.result??null);rq.onerror=()=>finish(rq.error??Error('Katalogspeicher Lesefehler'));
    tx.onabort=()=>finish(tx.error??Error('Katalogspeicher abgebrochen'));
   });}finally{db.close();}
  },
  async saveIfNewer(incoming,options){
   const db=await open(idb);
   try{return await bounded((finish,done)=>{
    const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE),req=store.get(KEY);
    let winner;
    req.onsuccess=()=>{
     if(done()){tx.abort();return;}
     try{winner=chooseCacheRecord(req.result,incoming,options);store.put(winner,KEY);}
     catch(e){finish(e);tx.abort();}
    };
    req.onerror=()=>finish(req.error??Error('Katalogspeicher Lesefehler'));
    tx.oncomplete=()=>finish(null,winner);
    tx.onerror=()=>finish(tx.error??Error('Katalogspeicher Schreibfehler'));
    tx.onabort=()=>finish(tx.error??Error('Katalogspeicher abgebrochen'));
   });}finally{db.close();}
  }
 };
}
