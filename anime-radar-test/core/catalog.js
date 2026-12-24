// Phase 4: isolated data model; no network, UI or storage side effects.
// IDs are assigned once; source coordinates and labels are never identity.
import {normalize, safeUrl} from '../model.js';

export const SCHEMA = 1;
const idOk = x => typeof x === 'string' && /^[a-zA-Z0-9:_-]{1,160}$/.test(x) &&
  !['__proto__','constructor','prototype'].includes(x);
const hasText = x => typeof x === 'string' && !!x.trim();
const positive = x => Number.isSafeInteger(x) && x > 0;
const dateOk = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) &&
  Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0,10) === x;
const key = (...parts) => JSON.stringify(parts);
const check = (condition, message) => {if (!condition) throw new Error(message);};
const choices = (x, values) => values.includes(x);
function index(rows, name) {
  check(Array.isArray(rows), name + ': array required');
  const map = new Map();
  for (const row of rows) {
    check(row && idOk(row.id) && !map.has(row.id), name + ': duplicate or invalid ID');
    map.set(row.id, row);
  }
  return map;
}
const evidenceOk = row => hasText(row.evidence) && dateOk(row.checkedOn);
const catalogScope = (entity, id, idx) => idx[entity]?.get(id);
function workOf(entity, id, idx) {
  if (entity === 'work') return id;
  if (entity === 'unit') return idx.unit.get(id)?.workId;
  if (entity === 'episode') return idx.unit.get(idx.episode.get(id)?.unitId)?.workId;
}
function unitOf(entity, id, idx) {
  return entity === 'unit' ? id : entity === 'episode' ? idx.episode.get(id)?.unitId : undefined;
}
function contains(scope, scopeId, entity, id, idx) {
  if (scope === entity) return scopeId === id;
  if (scope === 'work') return workOf(entity,id,idx) === scopeId;
  return scope === 'unit' && entity === 'episode' && unitOf(entity,id,idx) === scopeId;
}
export function compileCatalog(snapshot) {
  check(snapshot?.schema === SCHEMA, 'Unsupported catalog schema');
  const data = structuredClone(snapshot);
  const idx = {
    work:index(data.works,'works'), unit:index(data.units,'units'),
    episode:index(data.episodes,'episodes'), offer:index(data.offers,'offers')
  };
  const allIds = new Set();
  for (const entity of ['work','unit','episode','offer']) for (const id of idx[entity].keys()) {
    check(!allIds.has(id), 'ID shared between entities'); allIds.add(id);
  }
  for (const w of idx.work.values()) {
    check(hasText(w.title) && choices(w.kind,['anime','live-action']) &&
      Array.isArray(w.aliases) && w.aliases.every(hasText), 'Invalid work');
    check(w.year === null || positive(w.year), 'Invalid work year');
    for (const related of w.related ?? []) check(related !== w.id && idx.work.has(related),'Invalid related work');
  }
  for (const u of idx.unit.values()) {
    check(idx.work.has(u.workId) && hasText(u.title) && Array.isArray(u.aliases) &&
      u.aliases.every(hasText) && choices(u.format,['series','movie','ova','special']) &&
      choices(u.release,['airing','complete','upcoming','unknown']) &&
      (u.total === null || positive(u.total)), 'Invalid unit');
  }
  const numbers = new Set(), episodesByUnit = new Map();
  for (const e of idx.episode.values()) {
    const u = idx.unit.get(e.unitId);
    check(u && choices(e.kind,['regular','special']) && positive(e.number) &&
      (e.airDate === null || dateOk(e.airDate)), 'Invalid episode');
    if (e.kind === 'regular') {
      const k = key(e.unitId,e.number);
      check(!numbers.has(k) && (u.total === null || e.number <= u.total), 'Invalid regular episode number');
      numbers.add(k);
      if (!episodesByUnit.has(e.unitId)) episodesByUnit.set(e.unitId,[]);
      episodesByUnit.get(e.unitId).push(e);
    }
  }
  const sourceMap = new Map();
  check(Array.isArray(data.mappings),'Mappings required');
  for (const m of data.mappings) {
    check(hasText(m.source) && hasText(m.resource) && hasText(m.externalId) &&
      choices(m.entity,['work','unit','episode']) && catalogScope(m.entity,m.targetId,idx) &&
      choices(m.identity,['source-id','scoped-numbering']) && evidenceOk(m),'Invalid source mapping');
    const k = key(m.source,m.resource,m.externalId);
    check(!sourceMap.has(k),'Duplicate source coordinate: needs review');
    sourceMap.set(k,m);
  }
  for (const o of idx.offer.values()) {
    check(choices(o.scope,['work','unit','episode']) && catalogScope(o.scope,o.scopeId,idx) &&
      /^[A-Z]{2}$/.test(o.country) && hasText(o.provider) &&
      choices(o.type,['subscription','channel','purchase','rental','free','unknown']) &&
      choices(o.available,[true,false,null]) && evidenceOk(o) &&
      (o.url === null || safeUrl(o.url)), 'Invalid offer');
  }
  const proofKeys = new Set();
  check(Array.isArray(data.languageProofs),'Language proofs required');
  for (const p of data.languageProofs) {
    const o = idx.offer.get(p.offerId);
    check(o && choices(p.scope,['work','unit','episode']) && catalogScope(p.scope,p.scopeId,idx) &&
      contains(o.scope,o.scopeId,p.scope,p.scopeId,idx) &&
      choices(p.track,['audio','subtitles']) && /^[a-z]{2,3}$/.test(p.language) &&
      choices(p.available,[true,false]) && evidenceOk(p),'Invalid language proof');
    const k = key(p.offerId,p.scope,p.scopeId,p.track,p.language);
    check(!proofKeys.has(k),'Conflicting/duplicate language proof: needs review');
    proofKeys.add(k);
  }
  return {data, idx, sourceMap, episodesByUnit};
}
export function resolveSource(catalog,source,resource,externalId) {
  return catalog.sourceMap.get(key(source,resource,externalId)) ?? null;
}
// Search yields candidates, never a mapping. A shared alias can return multiple works.
export function searchCandidates(catalog,query,{format='all',includeLiveAction=false}={}) {
  const q=normalize(query), tokens=q.split(' ').filter(Boolean);
  const eligible=catalog.data.units.filter(u=>{
    const w=catalog.idx.work.get(u.workId);
    return (includeLiveAction || w.kind==='anime') && (format==='all' || u.format===format);
  });
  // An exact reviewed title or alias is narrower than a substring hit
  // (e.g. Root A must not match every season merely because "Staffel" has an A).
  if(q){
    const exact=eligible.filter(u=>{
      const w=catalog.idx.work.get(u.workId);
      return [w.title,...w.aliases,u.title,...u.aliases].some(a=>normalize(a)===q);
    });
    if(exact.length)return exact;
  }
  return eligible.filter(u=>{
    const w=catalog.idx.work.get(u.workId);
    const hay=normalize([w.title,...w.aliases,u.title,...u.aliases].join(' '));
    return tokens.every(t=>hay.includes(t));
  });
}
export function airing(catalog,unitId,on) {
  check(dateOk(on),'Invalid date');
  const u=catalog.idx.unit.get(unitId); check(u,'Unknown unit');
  const regular=catalog.episodesByUnit.get(unitId)??[];
  const confirmed=regular.filter(e=>e.airDate!==null && e.airDate<=on).length;
  return {total:u.total,status:u.release,confirmed:confirmed || null,
    allConfirmed:u.total!==null && confirmed===u.total};
}
// Each offer is independently evaluated. Country, provider, audio vs subtitles,
// regular-episode scope and positive availability must match. Work/season proofs
// do not prove exact episode counts; no offer or no proof means unknown.
export function languageAvailability(catalog,unitId,{country,provider,track,language}) {
  const u=catalog.idx.unit.get(unitId); check(u,'Unknown unit');
  const ep=catalog.episodesByUnit.get(unitId)??[];
  const byOffer=[];
  for (const o of catalog.idx.offer.values()) {
    if (o.country!==country || o.provider!==provider ||
      !(contains(o.scope,o.scopeId,'unit',unitId,catalog.idx) ||
        (o.scope==='episode' && unitOf('episode',o.scopeId,catalog.idx)===unitId))) continue;
    const proofs=catalog.data.languageProofs.filter(p=>p.offerId===o.id && p.track===track &&
      p.language===language && (contains(p.scope,p.scopeId,'unit',unitId,catalog.idx) ||
      (p.scope==='episode' && unitOf('episode',p.scopeId,catalog.idx)===unitId)));
    const positiveIds=ep.filter(e=>o.available===true &&
      proofs.some(p=>p.scope==='episode' && p.scopeId===e.id && p.available) &&
      !proofs.some(p=>!p.available && contains(p.scope,p.scopeId,'episode',e.id,catalog.idx))
    ).map(e=>e.id);
    byOffer.push({offerId:o.id,available:o.available,
      declared:o.available===true && proofs.some(p=>p.available),
      confirmed:positiveIds.length || null,confirmedEpisodeIds:positiveIds,
      allConfirmed:u.total!==null && positiveIds.length===u.total});
  }
  return {total:u.total,offers:byOffer,confirmed:byOffer.reduce((n,o)=>Math.max(n,o.confirmed??0),0)||null,
    allConfirmed:byOffer.some(o=>o.allConfirmed)};
}

// Personal data is separate from the catalog. Unknown IDs survive refreshes.
export const emptyPersonal = () => ({schema:1,units:{},ignoredWorks:[]});
const personalFor=(state,id)=>Object.hasOwn(state.units,id)?state.units[id]:{status:null,watched:[]};
export function effectiveStatus(state,catalog,unitId) {
  return state.ignoredWorks.includes(catalog.idx.unit.get(unitId)?.workId)
    ? 'ignored' : personalFor(state,unitId).status;
}
export function setWorkIgnored(state,catalog,workId,ignored) {
  check(catalog.idx.work.has(workId),'Unknown work');
  const next=structuredClone(state);
  next.ignoredWorks=next.ignoredWorks.filter(id=>id!==workId);
  if (ignored) next.ignoredWorks.push(workId);
  return next;
}
export function setStatus(state,catalog,unitId,status) {
  check(catalog.idx.unit.has(unitId) && choices(status,[null,'watch','seen','ignored']),'Invalid status');
  const next=structuredClone(state);
  Object.defineProperty(next.units,unitId,{value:{...personalFor(state,unitId),status},enumerable:true,writable:true,configurable:true});
  return next;
}
export function setEpisodeWatched(state,catalog,episodeId,watched) {
  const e=catalog.idx.episode.get(episodeId); check(e,'Unknown episode');
  const previous=personalFor(state,e.unitId);
  const ids=new Set(previous.watched);
  if (watched) ids.add(episodeId); else ids.delete(episodeId);
  const regular=catalog.episodesByUnit.get(e.unitId)??[], total=catalog.idx.unit.get(e.unitId).total;
  const complete=total!==null && regular.length===total && regular.every(r=>ids.has(r.id));
  const status=previous.status==='ignored'?'ignored':
    complete || (previous.status==='seen' && (watched || e.kind==='special'))?'seen':'watch';
  const next=setStatus(state,catalog,e.unitId,status);
  next.units[e.unitId].watched=[...ids];
  return next;
}
export function inspectPersonal(state,catalog) {
  const issues=[];
  for (const [id,p] of Object.entries(state.units)) {
    if (!catalog.idx.unit.has(id)) issues.push({kind:'unknown-unit',id});
    for (const eid of p.watched) if (catalog.idx.episode.get(eid)?.unitId!==id)
      issues.push({kind:'unknown-or-moved-episode',unitId:id,id:eid});
  }
  for (const id of state.ignoredWorks) if (!catalog.idx.work.has(id)) issues.push({kind:'unknown-work',id});
  return issues;
}
// Read-only preview. Explicit decisions, including per-episode mapping, are
// required. The original backup is retained verbatim; nothing is written here.
export function previewLegacyMigration(legacy,catalog,{units={},episodes={},works={}}={}) {
  check(legacy?.version===1 && legacy.personal && Array.isArray(legacy.ignoredSeries),'Invalid legacy backup');
  let state=emptyPersonal(); const pending=[], destinations=new Set();
  const lookup=(map,id)=>Object.hasOwn(map,id)?map[id]:undefined;
  for (const [oldId,p] of Object.entries(legacy.personal)) {
    const target=lookup(units,oldId);
    if (!catalog.idx.unit.has(target) || destinations.has(target)) {
      pending.push({kind:'unit',oldId}); continue;
    }
    destinations.add(target);
    state=setStatus(state,catalog,target,p.status);
    const watched=[];
    for (const number of p.watched) {
      const eid=lookup(episodes,oldId+':'+number);
      if (catalog.idx.episode.get(eid)?.unitId===target && !watched.includes(eid)) watched.push(eid);
      else pending.push({kind:'episode',oldId,number});
    }
    state.units[target].watched=watched;
  }
  for (const oldId of legacy.ignoredSeries) {
    const target=lookup(works,oldId);
    if (!catalog.idx.work.has(target)) pending.push({kind:'work',oldId});
    else state=setWorkIgnored(state,catalog,target,true);
  }
  // Manual titles and unconverted settings require review before a real migration.
  for (const manual of legacy.manual??[]) pending.push({kind:'manual',oldId:manual.id});
  return {state,pending,original:structuredClone(legacy),applied:false};
}
