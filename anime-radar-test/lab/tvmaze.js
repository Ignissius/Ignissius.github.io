// Isolated discovery adapter. No personal state, no automatic merge, no images.
// TVmaze data: CC BY-SA; https://www.tvmaze.com/api#licensing
const BASE = 'https://api.tvmaze.com';
const idOK = n => Number.isSafeInteger(n) && n > 0;
const text = s => typeof s === 'string' && s.trim() ? s.trim().slice(0, 1000) : null;
const date = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s ? s : null;
const instant = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(s) && Number.isFinite(Date.parse(s)) ? Date.parse(s) : null;
const sourceURL = (s, kind, id) => {
  try {
    const u = new URL(s);
    if (u.protocol === 'https:' && u.hostname === 'www.tvmaze.com' && !u.username && !u.password && !u.port && u.pathname.startsWith('/'+kind+'/'+id+'/')) return u.href;
  } catch {}
  return 'https://www.tvmaze.com/'+kind+'/'+id;
};
const identity = (kind,id) => {
  if (!idOK(id)) throw new Error('TVmaze lieferte eine ungültige ID.');
  return 'tvmaze:'+kind+':'+id;
};
function array(value) {
  if (!Array.isArray(value)) throw new Error('Unerwartetes TVmaze-Datenformat.');
  return value;
}
function unique(records) {
  const values = new Map();
  for (const r of records) {
    if (values.has(r.id) && JSON.stringify(values.get(r.id)) !== JSON.stringify(r)) throw new Error('Widersprüchliche Daten zur selben Quellen-ID.');
    values.set(r.id,r);
  }
  return [...values.values()];
}
export function normalizeShow(raw) {
  const title=text(raw?.name);
  if (!title) throw new Error('Fehlender Titel in den TVmaze-Daten.');
  const country=text(raw.network?.country?.code ?? raw.webChannel?.country?.code);
  const type=text(raw.type), language=text(raw.language);
  return {id:identity('show',raw.id), sourceId:raw.id, title, type, language, country, premiered:date(raw.premiered), ended:date(raw.ended), status:text(raw.status), url:sourceURL(raw.url,'shows',raw.id),
    animeCandidate:type==='Animation' && (language==='Japanese'||country==='JP')};
}
export function normalizeSearch(raw) {
  return unique(array(raw).map(hit=>normalizeShow(hit?.show)));
}
export function normalizeSeasons(raw,showId) {
  identity('show',showId);
  return unique(array(raw).map(s=>{
    if (!Number.isSafeInteger(s?.number)||s.number<0) throw new Error('Ungültige Staffelnummer.');
    return {id:identity('season',s.id),showId:identity('show',showId),sourceId:s.id,number:s.number,name:text(s.name),total:idOK(s.episodeOrder)?s.episodeOrder:null,
      premiered:date(s.premiereDate),ended:date(s.endDate),url:sourceURL(s.url,'seasons',s.id)};
  })).sort((a,b)=>a.number-b.number||a.sourceId-b.sourceId);
}
export function normalizeAliases(raw) {
  const seen=new Set(), result=[];
  for(const a of array(raw)){
    const name=text(a?.name); if(!name)continue;
    const country=text(a.country?.code), key=JSON.stringify([name,country]);
    if(!seen.has(key)){seen.add(key);result.push({name,country});}
  }
  return result;
}
// All timing labels are schedule observations, not proof of actual availability.
export function classifyTime(raw, now) {
  const ts=instant(raw.airstamp), day=date(raw.airdate);
  if (ts!==null) return ts<=now?'elapsed':'scheduled';
  if (!day) return 'unknown';
  const utcDay=new Date(now).toISOString().slice(0,10);
  if(day<utcDay) return 'date-past';
  if(day>utcDay) return 'scheduled';
  return 'unknown';
}
export function normalizeEpisodes(raw,season,now=Date.now()) {
  const records=unique(array(raw).map(e=>{
    const kind=e?.type==='regular'?'regular':typeof e?.type==='string'&&e.type.endsWith('_special')?'special':'unknown';
    return {id:identity('episode',e?.id),sourceId:e.id,seasonId:season.id,sourceSeason:Number.isSafeInteger(e.season)?e.season:null,
      number:idOK(e.number)?e.number:null,title:text(e.name),kind,airdate:date(e.airdate),airstamp:instant(e.airstamp)===null?null:e.airstamp,
      timing:classifyTime(e,now),url:sourceURL(e.url,'episodes',e.id)};
  }));
  const regular=records.filter(e=>e.kind==='regular'&&e.sourceSeason===season.number);
  const specials=records.filter(e=>e.kind==='special');
  const unassigned=records.filter(e=>e.kind==='unknown'||e.sourceSeason!==season.number&&e.kind==='regular');
  const counts={listed:regular.length,elapsed:0,'date-past':0,scheduled:0,unknown:0};
  for (const e of regular) counts[e.timing]++;
  const numbers=regular.map(e=>e.number).filter(n=>n!==null);
  const warnings=[];
  if(new Set(numbers).size!==numbers.length)warnings.push('Mehrere reguläre Folgen haben dieselbe Nummer. Keine automatische Zuordnung.');
  if(regular.some(e=>e.number===null))warnings.push('Mindestens eine reguläre Folge hat keine Nummer.');
  if(season.total!==null&&regular.length>season.total)warnings.push('Mehr reguläre Einträge als die angegebene Staffel-Gesamtzahl.');
  if(unassigned.length)warnings.push('Einträge mit unbekanntem Typ oder abweichender Staffelnummer sind nicht mitgezählt.');
  return {seasonId:season.id,regular,specials,unassigned,counts,warnings,asOf:new Date(now).toISOString()};
}
export class TVmazeError extends Error {
  constructor(message,status=null){super(message);this.name='TVmazeError';this.status=status;}
}
export function createTVmazeClient({fetchImpl=globalThis.fetch,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms)),interval=650,cacheTTL=300000,timeout=12000,onRequest=()=>{}}={}) {
  let queue=Promise.resolve(), nextAllowed=0, cooldown=0;
  const cache=new Map();
  async function get(path) {
    // All paths are assembled internally, never taken from an API response.
    const run=async()=>{
      const cached=cache.get(path);
      if(cached&&now()-cached.time<cacheTTL)return cached.data;
      if(now()<cooldown)throw new TVmazeError('TVmaze hat die Anfragen begrenzt. Bitte warte einen Moment und versuche es erneut.',429);
      const delay=Math.max(0,nextAllowed-now());if(delay)await sleep(delay);
      nextAllowed=now()+interval;
      const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),timeout);
      try {
        onRequest(path);
        const res=await fetchImpl(BASE+path,{signal:controller.signal,headers:{Accept:'application/json'},credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
        if(res.status===429){
          const retry=res.headers?.get('Retry-After'), seconds=retry!==null&&retry!==undefined&&/^\d+$/.test(retry)?Number(retry):0;
          const until=retry&&!seconds?Date.parse(retry):NaN;
          cooldown=now()+Math.max(15000,seconds*1000,Number.isFinite(until)?until-now():0);
          throw new TVmazeError('Zu viele Anfragen (HTTP 429). Bitte später erneut versuchen.',429);
        }
        if(!res.ok)throw new TVmazeError('TVmaze antwortete mit HTTP '+res.status+'.',res.status);
        let data;
        try{data=await res.json();}catch(e){if(controller.signal.aborted)throw e;throw new TVmazeError('Die Antwort war kein gültiges JSON.');}
        cache.set(path,{time:now(),data});
        if(cache.size>24)cache.delete(cache.keys().next().value);
        return data;
      }catch(e){
        if(e instanceof TVmazeError)throw e;
        if(controller.signal.aborted)throw new TVmazeError('TVmaze antwortete nicht innerhalb des Zeitlimits.');
        throw new TVmazeError('Verbindung zu TVmaze nicht möglich (Netzwerk, CORS oder Zugriffssperre).');
      }finally{clearTimeout(timer);}
    };
    const pending=queue.then(run,run);queue=pending.catch(()=>{});return pending;
  }
  const checkId=id=>{if(!idOK(id))throw new Error('Ungültige TVmaze-ID.');return id;};
  return {
    async search(query){
      const q=typeof query==='string'?query.trim().normalize('NFC'):'';
      if(q.length<2||q.length>120)throw new Error('Bitte gib einen Titel mit 2 bis 120 Zeichen ein.');
      return normalizeSearch(await get('/search/shows?q='+encodeURIComponent(q)));
    },
    async show(sourceId){return normalizeShow(await get('/shows/'+checkId(sourceId)));},
    async seasons(show){return normalizeSeasons(await get('/shows/'+checkId(show.sourceId)+'/seasons'),show.sourceId);},
    async aliases(show){return normalizeAliases(await get('/shows/'+checkId(show.sourceId)+'/akas'));},
    async episodes(season){return normalizeEpisodes(await get('/seasons/'+checkId(season.sourceId)+'/episodes'),season,now());},
    resetCache(){cache.clear();}
  };
}
