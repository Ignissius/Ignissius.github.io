// Static-host policy: only this separately licensed TVmaze catalog may be
// staged. Restricted streaming evidence is deliberately NOT a static dataset.
import {compileCatalog} from './catalog.js';
import {projectLiveCatalog} from './catalog-view.js';
import {trustedPoster} from './tvmaze-refresh.js';

const ensure=(ok,msg)=>{if(!ok)throw Error('Static catalog: '+msg);};
const keys=(value,required,optional=[])=>value&&typeof value==='object'&&!Array.isArray(value)&&
  required.every(k=>Object.hasOwn(value,k))&&Object.keys(value).every(k=>required.includes(k)||optional.includes(k));
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&
  Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const sourcePaths={show:'shows',season:'seasons',episode:'episodes'};
const sourceEntity={show:'work',season:'unit',episode:'episode'};

export function validateStaticTVmazeCatalog(c){
 ensure(keys(c,['schema','works','units','episodes','mappings','offers','languageProofs','provenance']),'unexpected root fields');
 ensure(Array.isArray(c.offers)&&!c.offers.length&&Array.isArray(c.languageProofs)&&!c.languageProofs.length,
  'streaming offers and language proofs are not approved for static publication');
 const p=c.provenance;
 ensure(keys(p,['source','license','attribution','licenseUrl','origin','checkedOn','previewOnly'])&&
  p.source==='tvmaze'&&p.license==='CC BY-SA'&&p.attribution==='TVmaze'&&
  p.licenseUrl==='https://www.tvmaze.com/api#licensing'&&p.origin==='api'&&p.previewOnly===true&&date(p.checkedOn),
  'licence or provenance mismatch');
 const shape=(rows,required,optional,label)=>{
  ensure(Array.isArray(rows),'missing '+label);
  for(const row of rows)ensure(keys(row,required,optional),'unexpected '+label+' fields');
 };
 shape(c.works,['id','title','aliases','kind','year','related'],['poster'],'work');
 shape(c.units,['id','workId','title','aliases','format','total','release','checkedOn'],['sourceNumber','premiereDate','poster'],'unit');
 shape(c.episodes,['id','unitId','number','kind','airDate'],[],'episode');
 shape(c.mappings,['source','resource','externalId','entity','targetId','identity','evidence','checkedOn'],[],'mapping');
 for(const record of [...c.works,...c.units])ensure(record.poster==null||trustedPoster(record.poster)===record.poster,'unapproved poster');
 for(const m of c.mappings){
  ensure(m.source==='tvmaze'&&Object.hasOwn(sourcePaths,m.resource)&&m.entity===sourceEntity[m.resource]&&
   typeof m.externalId==='string'&&/^[1-9]\d*$/.test(m.externalId)&&m.identity==='source-id'&&date(m.checkedOn)&&m.checkedOn<=p.checkedOn,
   'unapproved mapping');
  const url='https://www.tvmaze.com/'+sourcePaths[m.resource]+'/'+m.externalId;
  ensure([url+' (api)',url+' (manual-web-observation)'].includes(m.evidence),'unapproved evidence link');
 }
 const compiled=compileCatalog(c);
 // Every entity has exactly one canonical TVmaze mapping, no orphan payloads.
 const mapped=new Set();
 for(const m of c.mappings){
  ensure(!mapped.has(m.targetId),'duplicate mapped entity');
  mapped.add(m.targetId);
 }
 for(const kind of ['work','unit','episode'])for(const id of compiled.idx[kind].keys())
  ensure(mapped.has(id),'unmapped entity');
 projectLiveCatalog(c);
 return {works:c.works.length,units:c.units.length,episodes:c.episodes.length,checkedOn:p.checkedOn};
}
