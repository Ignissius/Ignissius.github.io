import {createTVmazeClient} from './tvmaze.js';
import {collectTVmazeObservation} from '../core/tvmaze-collect.js';
import {previewTVmazeImport} from '../core/tvmaze-import.js';
const $=s=>document.querySelector(s);
const el=(tag,content='',cls='')=>{const x=document.createElement(tag);x.textContent=content;if(cls)x.className=cls;return x;};
const link=(resource,id)=>{const a=el('a',String(id)+' ↗');a.href='https://www.tvmaze.com/'+({show:'shows',season:'seasons',episode:'episodes'})[resource]+'/'+id;a.target='_blank';a.rel='noopener noreferrer';return a;};
let requests=0,busy=false,lastReport=null,review=null,previous=null;
const client=createTVmazeClient({interval:850,cacheTTL:0,onRequest:()=>{$('#request-count').textContent=++requests+' API-Anfragen';}});
const connection=(state,label)=>{$('#connection-dot').dataset.state=state;$('#connection-text').textContent=label;};
const status=(text,error=false)=>{$('#status').textContent=text;$('#status').classList.toggle('error',error);};
const issueLabels={
  'unapproved-show':'Serienformat/ID nicht freigegeben',
  'changed-title':'Titel geändert',
  'changed-year':'Startjahr geändert',
  'unapproved-or-renumbered-season':'Neue oder anders nummerierte Staffel',
  'changed-total':'Gesamtzahl abweichend',
  'unassigned-episode':'Folge/Special nicht eindeutig zuordenbar',
  'changed-episode':'Episodendaten abweichend',
  'conflicting-episode-number':'Mehrere Quellen-IDs für dieselbe reguläre Nummer',
  'missing-reviewed-show':'Geprüfte Serie fehlt',
  'previously-known-not-observed':'Bekannte ID fehlt in der Antwort'
};
async function readLocal(path){
  const res=await fetch(new URL(path,import.meta.url),{cache:'no-store',credentials:'same-origin'});
  if(!res.ok)throw Error('Lokale Testdatei fehlt (HTTP '+res.status+'). Bitte das vollständige Repository entpacken.');
  return res.json();
}
function render(report){
  const {observation,result}=report, target=$('#report-body');
  target.replaceChildren();
  const metrics=el('div','','import-metrics');
  const seasons=observation.shows.flatMap(s=>s.seasons), fetched=seasons.filter(s=>s.fetched);
  const listed=fetched.reduce((sum,s)=>sum+s.episodes.filter(e=>e.kind==='regular'&&e.sourceSeason===s.number).length,0);
  for(const [label,value] of [['Serien abgefragt',observation.shows.length],['Staffeln abgefragt',fetched.length],['Reguläre Folgen gelistet',listed],['Prüfhinweise',result.issues.length]]){
    const metric=el('div','','metric');metric.append(el('b',String(value)),el('small',label));metrics.append(metric);
  }
  target.append(metrics,el('p','Neu in der Vorschau: '+result.imported.works+' Serien · '+result.imported.units+' Staffeln · '+result.imported.episodes+' Episoden. Bereits bekannte IDs werden wiederverwendet.','import-note'));
  for(const show of observation.shows){
    const block=el('div','','import-show'),h=el('h3',show.title+' · ');h.append(link('show',show.sourceId));block.append(h);
    const header=el('div','','import-row header');header.append(el('span','Staffel / Quellen-ID'),el('span','Gesamt laut API'),el('span','Regulär gelistet'));block.append(header);
    for(const s of show.seasons){
      const row=el('div','','import-row'), first=el('div','Staffel '+s.number+(s.name?' · '+s.name:''));
      const id=el('small');id.append(link('season',s.sourceId));first.append(id);
      const n=s.episodes.filter(e=>e.kind==='regular'&&e.sourceSeason===s.number).length;
      row.append(first,el('span',s.total===null?'?':String(s.total)),el('span',s.fetched?String(n):'Nicht abgefragt'));block.append(row);
    }
    target.append(block);
  }
  if(result.issues.length){
    const details=el('details','','import-issues'),list=el('ul');
    details.append(el('summary',result.issues.length+(result.issues.length===1?' Prüfhinweis anzeigen':' Prüfhinweise anzeigen')));
    for(const i of result.issues.slice(0,100)){
      const row=el('li',(issueLabels[i.kind]??i.kind)+' · ');row.append(link(i.resource,i.sourceId));
      if(i.kind==='changed-total')row.append(el('span',' (bisher '+(i.previous??'?')+', aktuell '+(i.observed??'?')+')'));
      list.append(row);
    }
    details.append(list);
    if(result.issues.length>100)details.append(el('p','Weitere Hinweise sind vollständig im JSON-Bericht enthalten.'));
    target.append(details);
  }else target.append(el('p','Keine Konflikte bei diesem Abgleich.','import-note'));
  target.append(el('p','Abgerufen: '+new Date(report.completedAt).toLocaleString('de-DE')+' · '+report.requests+' API-Anfragen. Fehlende Daten bleiben unbekannt. Die geprüften Ausgangsdaten und neue IDs bilden nur eine Vorschau; nichts wird eingespielt.','import-note'));
}
async function run(){
  if(busy)return;
  busy=true;requests=0;$('#request-count').textContent='0 API-Anfragen';
  $('#run-import').disabled=true;$('#download').disabled=true;$('#report').setAttribute('aria-busy','true');
  connection('busy','Wird abgefragt …');status('Lokaler Prüfbestand wird geladen …');
  try{
    if(!review||!previous){
      const [input,base]=await Promise.all([readLocal('../data/tvmaze-sample.json'),readLocal('../data/tvmaze-preview.json')]);
      review=input.review;previous=base;
    }
    const observation=await collectTVmazeObservation(client,review,{onProgress:message=>status(message)});
    const result=previewTVmazeImport(observation,review,previous);
    const report={format:'anime-radar-tvmaze-live-report',version:1,completedAt:new Date().toISOString(),requests,observation,result};
    render(report);lastReport=report;previous=result.catalog;
    connection('ok','Antworten erhalten');
    status(result.issues.length?'Live-Import abgeschlossen. Prüfhinweise bitte nicht automatisch übernehmen.':'Live-Import abgeschlossen. Du kannst den JSON-Bericht speichern.');
  }catch(e){
    connection('error','Abfrage fehlgeschlagen');
    status((e.message||'Unbekannter Fehler.')+(lastReport?' Der letzte erfolgreiche Bericht bleibt sichtbar.':' Kein Bericht erzeugt; bitte später erneut versuchen.'),true);
  }finally{
    busy=false;$('#run-import').disabled=false;$('#download').disabled=!lastReport;$('#report').setAttribute('aria-busy','false');
  }
}
function download(){
  if(!lastReport||busy)return;
  const blob=new Blob([JSON.stringify(lastReport,null,2)+'\n'],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=el('a');
  a.href=url;a.download='Anime_Radar_TVmaze_Livebericht_'+lastReport.completedAt.slice(0,10)+'.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('#run-import').addEventListener('click',run);
$('#download').addEventListener('click',download);
