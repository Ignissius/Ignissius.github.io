// Reviewed, additive TVmaze import. No personal data, no title-only matching.
import {compileCatalog, resolveSource, SCHEMA} from './catalog.js';
const validId=n=>Number.isSafeInteger(n)&&n>0;
const validDate=s=>typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s;
const sourceURL=(resource,id)=>'https://www.tvmaze.com/'+({show:'shows',season:'seasons',episode:'episodes'})[resource]+'/'+id;
const SOURCE='tvmaze', LICENSE='CC BY-SA';
const fail=message=>{throw Error(message);};
export const emptyCatalog=()=>({schema:SCHEMA,works:[],units:[],episodes:[],mappings:[],offers:[],languageProofs:[]});
const unique=(rows,label)=>{
  if(!Array.isArray(rows))fail('Missing '+label);
  const seen=new Set();
  for(const item of rows){if(!validId(item?.sourceId)||seen.has(item.sourceId)) fail('Invalid or duplicate '+label+' source ID');seen.add(item.sourceId);}
  return rows;
};
const distinct=(items)=>[...new Set(items.filter(x=>typeof x==='string'&&x.trim()))];

// A reviewed plan assigns internal work and unit IDs once. Existing episodes
// reuse exact source mappings; genuinely new episodes get independent IDs.
// Changes to identity, numbering, counts or dates are review items, not writes.
export function previewTVmazeImport(observation,review,previous=emptyCatalog(),newId=()=> 'ep:'+crypto.randomUUID()){
  if(observation?.source!==SOURCE || !['api','manual-web-observation'].includes(observation.origin) ||
     !validDate(observation.checkedOn) || !Array.isArray(review?.shows))fail('Invalid TVmaze observation or review');
  const compiled=compileCatalog(previous), catalog=structuredClone(compiled.data);
  const issues=[], imported={works:0,units:0,episodes:0}, observed=new Set();
  const maps=new Map(catalog.mappings.filter(m=>m.source===SOURCE).map(m=>[m.resource+':'+m.externalId,m]));
  const rows={work:catalog.works,unit:catalog.units,episode:catalog.episodes};
  const knownIds=new Set([...catalog.works,...catalog.units,...catalog.episodes,...catalog.offers].map(r=>r.id));
  const pending=(kind,resource,sourceId,details={})=>issues.push({kind,resource,sourceId,...details});
  const add=(resource,sourceId,entity,targetId)=>{
    catalog.mappings.push({source:SOURCE,resource,externalId:String(sourceId),entity,targetId,identity:'source-id',
      evidence:sourceURL(resource,sourceId)+' ('+observation.origin+')',checkedOn:observation.checkedOn});
    maps.set(resource+':'+sourceId,catalog.mappings.at(-1));
  };
  const existing=(resource,sourceId,entity,id)=>{
    const m=maps.get(resource+':'+sourceId);
    if(m&&(m.entity!==entity || (id && m.targetId!==id)))fail('Conflicting reviewed mapping '+resource+':'+sourceId);
    return m?rows[entity].find(r=>r.id===m.targetId):null;
  };
  const insert=(entity,row)=>{
    if(knownIds.has(row.id))fail('Internal ID already assigned: '+row.id);
    knownIds.add(row.id);rows[entity].push(row);imported[entity+'s']++;
  };
  const seenPlan=unique(review.shows,'review show');
  for(const show of unique(observation.shows,'show')){
    const plan=seenPlan.find(x=>x.sourceId===show.sourceId);
    if(!plan || show.animeCandidate!==true){pending('unapproved-show','show',show.sourceId);continue;}
    observed.add('show:'+show.sourceId);
    // A provider's show-level AKA list may include names of just one sequel.
    // Once a reviewer supplies alias scopes, only approved work aliases are
    // admitted; unreviewed new aliases stay in the observation for review.
    const scoped=Array.isArray(plan.aliasScopes);
    const scopes=new Map((plan.aliasScopes??[]).map(a=>[a.alias,a.seasons]));
    const workAliases=distinct([...(show.aliases??[]).filter(a=>!scoped||(plan.workAliases??[]).includes(a)),...(plan.aliases??[])]);
    if(scoped)for(const alias of show.aliases??[]){
      if(!(plan.workAliases??[]).includes(alias)&&!scopes.has(alias))
        pending('unreviewed-alias','show',show.sourceId,{alias});
    }
    let work=existing('show',show.sourceId,'work',plan.workId);
    if(!work){
      work={id:plan.workId,title:show.title,aliases:workAliases,
        kind:'anime',year:show.year??null,related:[]};
      insert('work',work);add('show',show.sourceId,'work',work.id);
    }else{
      if(work.title!==show.title)pending('changed-title','show',show.sourceId,{previous:work.title,observed:show.title});
      if(work.year!==show.year && show.year!==null)pending('changed-year','show',show.sourceId);
      work.aliases=distinct([...work.aliases.filter(a=>!scopes.has(a)),...workAliases]);
    }
    const reviewedSeasons=unique(plan.seasons,'review season');
    for(const s of unique(show.seasons,'season')){
      const sp=reviewedSeasons.find(x=>x.sourceId===s.sourceId);
      if(!sp || sp.number!==s.number){pending('unapproved-or-renumbered-season','season',s.sourceId);continue;}
      observed.add('season:'+s.sourceId);
      let unit=existing('season',s.sourceId,'unit',sp.unitId);
      if(unit && unit.workId!==work.id)fail('Season moved to different work');
      const title='Staffel '+s.number+(s.name?' – '+s.name:'');
      const reviewedAliases=distinct([s.name,...(sp.aliases??[]),...[...scopes].filter(([,ids])=>ids.includes(s.sourceId)).map(([alias])=>alias)]);
      if(!unit){
        unit={id:sp.unitId,workId:work.id,title,aliases:reviewedAliases,
          format:'series',total:s.total,release:sp.release??'unknown'};
        insert('unit',unit);add('season',s.sourceId,'unit',unit.id);
      }else{
        if(unit.total!==s.total)pending('changed-total','season',s.sourceId,{previous:unit.total,observed:s.total});
        if(unit.title!==title)pending('changed-title','season',s.sourceId,{previous:unit.title,observed:title});
        if(scoped)unit.aliases=distinct([...unit.aliases,...reviewedAliases]);
      }
      for(const e of unique(s.episodes,'episode')){
        observed.add('episode:'+e.sourceId);
        if(e.sourceSeason!==s.number || !['regular','special'].includes(e.kind) || !validId(e.number) ||
           (e.airdate!==null && !validDate(e.airdate))){
          pending('unassigned-episode','episode',e.sourceId);continue;
        }
        let ep=existing('episode',e.sourceId,'episode');
        if(ep){
          if(ep.unitId!==unit.id || ep.number!==e.number || ep.kind!==e.kind || ep.airDate!==e.airdate)
            pending('changed-episode','episode',e.sourceId,{previous:ep,observed:e});
          continue;
        }
        if(e.kind==='regular' && ((unit.total!==null && e.number>unit.total) ||
          catalog.episodes.some(r=>r.unitId===unit.id && r.kind==='regular' && r.number===e.number))){
          pending('conflicting-episode-number','episode',e.sourceId);continue;
        }
        ep={id:newId(),unitId:unit.id,number:e.number,kind:e.kind,airDate:e.airdate};
        insert('episode',ep);add('episode',e.sourceId,'episode',ep.id);
      }
    }
  }
  for(const p of seenPlan)if(!observed.has('show:'+p.sourceId))pending('missing-reviewed-show','show',p.sourceId);
  // A partial response must not delete existing catalog entries or mappings.
  for(const m of compiled.data.mappings.filter(m=>m.source===SOURCE && ['show','season','episode'].includes(m.resource)))
    if(!observed.has(m.resource+':'+m.externalId))pending('previously-known-not-observed',m.resource,Number(m.externalId));
  catalog.provenance={source:SOURCE,license:LICENSE,attribution:'TVmaze',licenseUrl:'https://www.tvmaze.com/api#licensing',
    origin:observation.origin,checkedOn:observation.checkedOn,previewOnly:true};
  compileCatalog(catalog);
  return {catalog,issues,imported,applied:false};
}
