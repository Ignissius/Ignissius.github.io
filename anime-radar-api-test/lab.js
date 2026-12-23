import {createTVmazeClient} from './tvmaze.js';
const $=s=>document.querySelector(s);
const el=(tag,content='',cls='')=>{const x=document.createElement(tag);x.textContent=content;if(cls)x.className=cls;return x;};
const link=(url,label)=>{const a=el('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
const button=(label,cls)=>{const b=el('button',label,cls);b.type='button';b.disabled=busy;b.setAttribute('aria-pressed','false');return b;};
const viewDate=s=>s??'unbekannt';
let requestCount=0, busy=false, searched=[], selected=null, selectedSeason=null;
const client=createTVmazeClient({onRequest:()=>{$('#request-count').textContent=++requestCount+' API-Anfragen';}});
const connection=(state,label)=>{$('#connection-dot').dataset.state=state;$('#connection-text').textContent=label;};
const status=(message,error=false)=>{$('#status').textContent=message;$('#status').classList.toggle('error',error);};
function lock(value){
  busy=value;
  for(const b of document.querySelectorAll('#search-button,.suggestions button,.hit,.season-choice'))b.disabled=value;
  $('#query').disabled=value;
  $('.lab-workspace').setAttribute('aria-busy',String(value));
}
async function run(message,fn){
  if(busy)return;
  lock(true);connection('busy','Wird abgefragt …');status(message);
  try{await fn();connection('ok','Antwort erhalten');return true;}
  catch(e){connection('error','Abfrage fehlgeschlagen');status(e.message||'Unbekannter Fehler.',true);return false;}
  finally{lock(false);}
}
function renderMatches(){
  const target=$('#matches');target.replaceChildren();$('#hit-count').textContent=searched.length+' Treffer';
  if(!searched.length){target.append(el('p','Keine Treffer. Versuche einen anderen Namen oder Alternativtitel.','placeholder'));return;}
  if(searched.length>20)target.append(el('p','Erste 20 Treffer angezeigt. Bei Bedarf genauer suchen.','meta'));
  for(const show of searched.slice(0,20)){
    const b=button('','hit');
    b.setAttribute('aria-pressed',String(selected?.id===show.id));
    b.append(el('strong',show.title),el('span',[show.type??'Format unbekannt',show.language??'Sprache unbekannt',show.premiered?.slice(0,4)??'Jahr unbekannt',show.country??'Land unbekannt'].join(' · '),'meta'),
      el('span',show.animeCandidate?'Anime-Kandidat':'Format/Herkunft nicht als Anime bestätigt',show.animeCandidate?'candidate':'other'),
      el('small',show.id));
    b.addEventListener('click',()=>selectShow(show));target.append(b);
  }
}
function search(query){
  return run('Suche bei TVmaze …',async()=>{
    searched=[];selected=null;selectedSeason=null;$('#hit-count').textContent='—';$('#matches').replaceChildren(el('p','Suche läuft …','placeholder'));
    $('#detail').replaceChildren(el('p','Wähle nach der Suche einen Treffer aus.','placeholder'));
    $('#episodes').replaceChildren();
    searched=await client.search(query);
    renderMatches();status(searched.length?'Treffer erhalten. Prüfe Format und Jahr, bevor du eine Serie auswählst.':'Keine Titel gefunden.');
  }).then(ok=>{if(ok===false)$('#matches').replaceChildren(el('p','Keine Suchdaten geladen. Die Abfrage kann erneut versucht werden.','placeholder'));});
}
function renderShow(show,aliases,seasonList){
  const target=$('#detail');target.replaceChildren(el('h3',show.title),el('p',[show.type??'Format unbekannt',show.language??'Sprache unbekannt',show.premiered??'Start unbekannt',show.status??'Status unbekannt'].join(' · '),'meta'),el('p',show.id,'meta'),link(show.url,'Serienseite bei TVmaze ↗'));
  target.append(el('h4','Alternativtitel'));
  if(aliases.length){
    const ul=el('ul','','alias-list');for(const a of aliases.slice(0,40))ul.append(el('li',a.name+(a.country?' · '+a.country:' · Originalmarkt')));
    target.append(ul);
    if(aliases.length>40)target.append(el('small','Erste 40 von '+aliases.length+' Alternativtiteln.'));
  }else target.append(el('p','Keine Alternativtitel in dieser Quelle.','meta'));
  target.append(el('h4','Staffeln laut TVmaze ('+seasonList.length+')'));
  if(!seasonList.length){target.append(el('p','Keine Staffeldaten vorhanden.','meta'));return;}
  target.append(el('p','Staffelnummern können Ausstrahlungsjahren entsprechen. Bitte nicht mit Plattform-Staffeln gleichsetzen.','meta'));
  const grid=el('div','','season-grid');
  for(const s of seasonList){
    const b=button('','season-choice');b.dataset.season=s.id;
    b.setAttribute('aria-pressed',String(selectedSeason?.id===s.id));
    b.append(el('strong','Staffel '+s.number+(s.name?' · '+s.name:'')),el('span','Gesamt: '+(s.total??'?')+' · '+(s.premiered??'Start unbekannt'),'meta'),el('small',s.id));
    b.addEventListener('click',()=>selectSeason(s));grid.append(b);
  }
  target.append(grid);
}
function selectShow(show){
  return run('Staffeln und Alternativtitel werden geladen …',async()=>{
    selected=null;selectedSeason=null;renderMatches();
    $('#episodes').replaceChildren();$('#detail').replaceChildren(el('p','Daten werden abgefragt …','placeholder'));
    // Two small endpoints; episode queries occur only on selecting a season.
    const aliases=await client.aliases(show), seasonList=await client.seasons(show);
    selected=show;renderMatches();renderShow(show,aliases,seasonList);
    status('Seriendaten erhalten. Öffne eine Staffel, um ihre Episoden zu prüfen.');
  }).then(()=>{if(!selected&&!busy)$('#detail').replaceChildren(el('p','Keine Seriendetails geladen. Wähle den Treffer erneut.','placeholder'));});
}
const timingLabel={elapsed:'Termin vorbei','date-past':'Datum vorbei',scheduled:'Geplant',unknown:'Unklar'};
function renderEpisodes(s,info){
  const target=$('#episodes');target.replaceChildren(el('h3','Staffel '+s.number+(s.name?' · '+s.name:'')),el('p',s.id+' · '+s.showId,'meta'),link(s.url,'Staffelseite bei TVmaze ↗'));
  const metrics=el('div','','episode-metrics');
  for(const [label,value] of [['Gesamt laut Quelle',s.total??'?'],['Regulär gelistet',info.counts.listed],['Termin vergangen',info.counts.elapsed],['Nur Datum vergangen',info.counts['date-past']],['Geplant',info.counts.scheduled],['Unklarer Termin',info.counts.unknown]]){
    const m=el('div','','metric');m.append(el('b',String(value)),el('small',label));metrics.append(m);
  }
  target.append(metrics,el('p','Staffelstart: '+viewDate(s.premiered)+' · Enddatum laut Quelle: '+viewDate(s.ended),'meta'),
    el('p','Vergangene Termine sind keine verifizierten Veröffentlichungen. Datumsangaben ohne Uhrzeit werden nach UTC-Kalendertagen ausgewertet. JP/GER/ENG und Anbieter bleiben unbekannt.','meta'),
    el('p','Specials: '+info.specials.length+' · Nicht zugeordnet/unklar: '+info.unassigned.length+' (nicht in der regulären Episodenzahl).','meta'));
  for(const w of info.warnings)target.append(el('p',w,'warning'));
  if(info.regular.length||info.specials.length||info.unassigned.length){
    target.append(el('h4','Episoden laut Quelle'));
    const list=el('div','','episode-list');
    for(const ep of [...info.regular,...info.specials,...info.unassigned].slice(0,200)){
      const row=el('div','','episode-row'), left=el('div'), label=ep.kind==='special'?'Special':ep.kind==='unknown'||ep.sourceSeason!==s.number?'Unklar':'Folge '+(ep.number??'?');
      left.append(link(ep.url,label+' · '+(ep.title??'Titel unbekannt')),el('small',ep.id));
      row.append(left,el('span',(ep.airdate??'Kein Datum')+' · '+timingLabel[ep.timing]));list.append(row);
    }
    target.append(list);
    if(info.regular.length+info.specials.length+info.unassigned.length>200)target.append(el('small','Erste 200 Episodeneinträge angezeigt; Kennzahlen berücksichtigen alle.'));
  }else target.append(el('p','Keine Episodeneinträge vorhanden.','meta'));
  target.append(el('small','Ausgewertet: '+new Date(info.asOf).toLocaleString('de-DE')+' · Sitzungs-Cache bis 5 Minuten. Keine Live-Garantie.'));
}
function selectSeason(s){
  return run('Episoden dieser Staffel werden geladen …',async()=>{
    selectedSeason=null;
    for(const b of document.querySelectorAll('.season-choice'))b.setAttribute('aria-pressed','false');
    $('#episodes').replaceChildren(el('p','Episodendaten werden abgefragt …','placeholder'));
    const info=await client.episodes(s);selectedSeason=s;
    for(const b of document.querySelectorAll('.season-choice'))b.setAttribute('aria-pressed',String(b.dataset.season===s.id));
    renderEpisodes(s,info);status('Staffeldaten erhalten. Keine persönliche Liste wurde geändert.');
  }).then(()=>{if(!selectedSeason&&!busy)$('#episodes').replaceChildren(el('p','Keine Episoden geladen. Wähle die Staffel erneut.','placeholder'));});
}
$('#search-form').addEventListener('submit',e=>{e.preventDefault();search($('#query').value);});
for(const b of document.querySelectorAll('[data-query]'))b.addEventListener('click',()=>{$('#query').value=b.dataset.query;search(b.dataset.query);});
