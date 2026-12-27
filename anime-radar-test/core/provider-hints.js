// Provider page declarations deliberately remain separate from regional offers.
// A language hint NEVER increases availability progress or enables watch readiness.
import {providerPages} from '../data/provider-links.js';
import {LANGS,filterIsAll,filterMatches} from '../model.js?v=0.5.3';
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
    if(p.scope==='work'&&p.seasonIds!==undefined&&(!Array.isArray(p.seasonIds)||!p.seasonIds.includes(seasonId)))return [];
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
  if(filterIsAll(provider)&&filterIsAll(language))return true;
  const nameMatches=p=>filterMatches(provider,p.name)||filterMatches(provider,p.host);
  const progressMatches=p=>filterIsAll(language)||LANGS.some(([key])=>filterMatches(language,key)&&p.progress?.[key]>0);
  const pageMatches=p=>filterIsAll(language)||(!p.caution&&p.languages?.some(key=>filterMatches(language,key)));
  // Regional evidence and page metadata are independent. No matching tracks
  // across different providers; cautionary pages cannot serve as language hits.
  return (title.providers??[]).some(p=>nameMatches(p)&&progressMatches(p))||
    (title.providerPages??[]).some(p=>nameMatches(p)&&pageMatches(p));
}
export const scopeLabel=p=>p.scope==='episode'?'Folge '+p.episodeNumber:p.scope==='unit'?'Staffel':'Serie';

// Count independently linked catalogue episodes, not playable episodes.
// Multiple checked language variants/URLs for one episode count once.
export function reviewedEpisodeCounts(title,language){
  const groups=new Map();
  for(const p of title.providerPages??[]){
    if(p.scope!=='episode'||!PROVIDER_NAMES.includes(p.name)||!Number.isInteger(p.episodeNumber)||p.episodeNumber<1||!p.url||!p.checkedOn)continue;
    const label=p.host?p.name+' ('+p.host+'-Zusatzkanal)':p.name;
    if(!groups.has(label))groups.set(label,{episodes:new Set(),languageEpisodes:new Set()});
    const group=groups.get(label);
    group.episodes.add(p.episodeNumber);
    if(language&&!p.caution&&declaredLanguages(p).includes(language))group.languageEpisodes.add(p.episodeNumber);
  }
  return [...groups].map(([name,g])=>({name,count:g.episodes.size,...(language?{languageCount:g.languageEpisodes.size}:{})}));
}

// Prefer season/series landing pages. If only episode evidence was reviewed,
// link directly to the earliest linked episode and label it as such.
export function providerQuickLinks(pages){
  const key=p=>JSON.stringify([p.name,p.host??null]);
  const links=pages.filter(p=>p.scope!=='episode').sort((a,b)=>Number(b.scope==='unit')-Number(a.scope==='unit'))
    .filter((p,i,all)=>all.findIndex(q=>q.name===p.name&&q.url===p.url)===i);
  const known=new Set(links.map(key));
  for(const p of pages.filter(p=>p.scope==='episode').sort((a,b)=>a.episodeNumber-b.episodeNumber)){
    if(!known.has(key(p))){links.push(p);known.add(key(p));}
  }
  return links;
}
