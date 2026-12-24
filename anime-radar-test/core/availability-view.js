// Project validated, regional, episode-specific proofs to a presentation model.
// Do not use a count from a source-season or mix subscription/channel/purchase.
// No remote requests here; data provider / controlled cache stays outside UI.
import {LANGS} from '../model.js';

const intersects=(scope,scopeId,u,c)=>scope==='work'?scopeId===u.workId:
  scope==='unit'?scopeId===u.id:c.idx.episode.get(scopeId)?.unitId===u.id;
const coversEpisode=(scope,scopeId,e,u)=>scope==='work'?scopeId===u.workId:
  scope==='unit'?scopeId===u.id:scopeId===e.id;
const requirements={
  jp:[['audio','ja']],deDub:[['audio','de']],enDub:[['audio','en']],
  deSub:[['audio','ja'],['subtitles','de']],enSub:[['audio','ja'],['subtitles','en']]
};
const trackLang=x=>({jpn:'ja',deu:'de',ger:'de',eng:'en'}[x]??x);
export const emptyProgress=()=>Object.fromEntries(LANGS.map(([k])=>[k,null]));
export const WATCHABLE_TYPES=new Set(['subscription','channel','free']);
export const OFFER_LABELS=Object.freeze({subscription:'Abo',channel:'Zusatzkanal',free:'Kostenlos',purchase:'Kauf',rental:'Leihe',unknown:'Angebotsart unbekannt'});

export function projectOffers(c,u) {
  const regular=c.episodesByUnit.get(u.id)??[];
  return c.data.offers.filter(o=>o.available===true&&intersects(o.scope,o.scopeId,u,c)).map(o=>{
    const proofs=c.data.languageProofs.filter(p=>p.offerId===o.id&&intersects(p.scope,p.scopeId,u,c));
    const progress=emptyProgress(), confirmed={};
    for(const [key,needs] of Object.entries(requirements)){
      const positive=regular.filter(e=>coversEpisode(o.scope,o.scopeId,e,u)&&needs.every(([track,lang])=>{
        const same=proofs.filter(p=>p.track===track&&trackLang(p.language)===lang&&coversEpisode(p.scope,p.scopeId,e,u));
        return same.some(p=>p.scope==='episode'&&p.available)&&!same.some(p=>!p.available);
      }));
      progress[key]=positive.length||null;
      confirmed[key]=positive.map(e=>e.id);
    }
    return {id:o.id,name:o.provider,country:o.country,type:o.type,url:o.url,checkedOn:o.checkedOn,
      evidence:o.evidence,progress,confirmed};
  });
}
export function availabilityFor(title,country) {
  if(title.source!=='catalog') return {progress:title.progress,providers:title.providers.filter(p=>p.country===country),best:{}};
  const providers=(title.streamingOffers??[]).filter(o=>o.country===country);
  const preferred=providers.filter(o=>WATCHABLE_TYPES.has(o.type));
  const progress=emptyProgress(), best={};
  for(const [key] of LANGS){
    const choices=preferred.filter(o=>o.progress[key]!=null).sort((a,b)=>b.progress[key]-a.progress[key]||b.checkedOn.localeCompare(a.checkedOn));
    if(choices.length){progress[key]=choices[0].progress[key];best[key]=choices[0];}
  }
  return {progress,providers,best};
}
export function provedCountLabel(n,total){
  if(n==null)return '?';
  return total!=null&&n===total?String(n):'≥'+n;
}
