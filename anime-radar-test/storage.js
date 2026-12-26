import {normalizeCatalogUpdates} from './core/catalog-updates.js';
import {emptyState,validateBackup} from './model.js?v=0.5.0';
const DB='iggys-anime-radar-web', STORE='state', KEY='personal-v1', UPDATES='catalog-updates-v1';
function open(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{r.result.createObjectStore(STORE);};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Datenbank wird von einem anderen Fenster blockiert.'));});}
const get=(store,key)=>new Promise((resolve,reject)=>{const r=store.get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
export async function read(){
 const db=await open();
 try{
  const store=db.transaction(STORE,'readonly').objectStore(STORE);
  const [personal,updates]=await Promise.all([get(store,KEY),get(store,UPDATES)]);
  const state=personal?validateBackup(personal):emptyState();
  state.catalogUpdates=normalizeCatalogUpdates(updates);
  return state;
 }finally{db.close();}
}
let queue=Promise.resolve();
function enqueue(fn){
 const operation=queue.catch(()=>{}).then(async()=>{const db=await open();try{return await fn(db);}finally{db.close();}});
 queue=operation;return operation;
}
export function save(state,{replaceUpdates=false}={}){
 const {catalogUpdates,...snapshot}=structuredClone(state);
 return enqueue(db=>new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE);
  store.put(snapshot,KEY);
  if(replaceUpdates)store.put(normalizeCatalogUpdates(catalogUpdates),UPDATES);
  tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error??Error('Speichern abgebrochen'));
 }));
}
// Merge/read in the same transaction, separately from personal lists. Merely
// opening a second tab must not overwrite somebody's newer personal status.
export function updateCatalogUpdates(transform){
 return enqueue(db=>new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE),r=store.get(UPDATES);
  let next;
  r.onsuccess=()=>{try{next=normalizeCatalogUpdates(transform(normalizeCatalogUpdates(r.result)));store.put(next,UPDATES);}catch(e){reject(e);tx.abort?.();}};
  r.onerror=()=>reject(r.error);
  tx.oncomplete=()=>resolve(next);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error??Error('Neuigkeiten konnten nicht gespeichert werden'));
 }));
}
export function exportBackup(state){const file=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=`Anime_Radar_Backup_${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
