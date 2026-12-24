// Provider page declarations deliberately remain separate from regional offers.
// A language hint NEVER increases availability progress or enables watch readiness.
import {providerPages} from '../data/provider-links.js';
import {LANGS} from '../model.js';
export const PROVIDER_NAMES=['Crunchyroll','Netflix','Disney+','Prime Video','Aniverse','ADN'];
const has=(list,lang)=>Array.isArray(list)&&list.includes(lang);
export function declaredLanguages(p){
  const audio=p.audio,subs=p.subtitles;
  return LANGS.filter(([key])=>({
    jp:has(audio,'ja'),deDub:has(audio,'de'),enDub:has(audio,'en'),
    deSub:has(audio,'ja')&&has(subs,'de'),enSub:has(audio,'ja')&&has(subs,'en')
  })[key]).map(([key])=>key);
}
export function projectProviderPages(c,u,showId,seasonId,pages=providerPages){
  const eps=new Map(c.data.mappings.filter(m=>m.source==='tvmaze'&&m.resource==='episode')
    .map(m=>[m.externalId,c.idx.episode.get(m.targetId)]));
  return pages.flatMap(p=>{
    if(p.showId!==showId||!PROVIDER_NAMES.includes(p.name)||!(p.scope==='work'||p.seasonId===seasonId))return [];
    let episodeNumber=null;
    if(p.scope==='episode'){
      const e=eps.get(p.episodeId);
      if(!e||e.unitId!==u.id||e.kind!=='regular')return [];
      episodeNumber=e.number;
    }else if(!['unit','work'].includes(p.scope))return [];
    return [{...p,episodeNumber,languages:declaredLanguages(p)}];
  });
}
export function matchesProviderFilter(title,provider='all',language='all'){
  if(provider==='all'&&language==='all')return true;
  const nameMatches=p=>provider==='all'||p.name===provider||p.host===provider;
  // Regional evidence and page metadata are independent. No matching tracks
  // across different providers; cautionary pages cannot serve as language hits.
  return (title.providers??[]).some(p=>nameMatches(p)&&(language==='all'||p.progress?.[language]>0))||
    (title.providerPages??[]).some(p=>nameMatches(p)&&(language==='all'||(!p.caution&&p.languages?.includes(language))));
}
export const scopeLabel=p=>p.scope==='episode'?'Folge '+p.episodeNumber:p.scope==='unit'?'Staffel':'Serie';

// Count independently linked catalogue episodes, not playable episodes.
// Multiple checked language variants/URLs for one episode count once.
export function reviewedEpisodeCounts(title){
  const groups=new Map();
  for(const p of title.providerPages??[]){
    if(p.scope!=='episode'||!PROVIDER_NAMES.includes(p.name)||!Number.isInteger(p.episodeNumber)||p.episodeNumber<1||!p.url||!p.checkedOn)continue;
    const label=p.host?p.name+' ('+p.host+'-Zusatzkanal)':p.name;
    if(!groups.has(label))groups.set(label,new Set());
    groups.get(label).add(p.episodeNumber);
  }
  return [...groups].map(([name,numbers])=>({name,count:numbers.size}));
}
