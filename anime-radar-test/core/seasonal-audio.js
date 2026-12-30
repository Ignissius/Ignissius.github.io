// Optional local soundtrack. No URL is assigned before the visitor opts in.
// Preferences are deliberately separate from personal-list backups.
import {seasonForMonth} from './header-themes.js?v=0.5.0';
export const AUDIO_PREF_KEY='iggy-anime-radar:music:v1';
export const SEASON_TRACKS=Object.freeze({
 spring:Object.freeze({file:'assets/music/spring.mp3',title:'A New Adventure'}),
 summer:Object.freeze({file:'assets/music/summer.mp3',title:'Beyond the Horizon'}),
 autumn:Object.freeze({file:'assets/music/autumn.mp3',title:'Whispers of Amber'}),
 winter:Object.freeze({file:'assets/music/winter.mp3',title:'A Snow-kissed Tale'})
});
export const DEFAULT_VOLUME=15;
export function normalizeMusicPrefs(value){
 const volume=value?.volume;
 return {enabled:value?.enabled===true,volume:typeof volume==='number'&&Number.isFinite(volume)?Math.max(5,Math.min(100,Math.round(volume/5)*5)):DEFAULT_VOLUME};
}
export function attachSeasonalAudio({audio,button,storage,now=()=>new Date()}){
 let prefs=normalizeMusicPrefs(null);
 try{prefs=normalizeMusicPrefs(JSON.parse(storage?.getItem(AUDIO_PREF_KEY)??'null'));}catch{}
 let season=null,status='off',generation=0;
 const persist=()=>{try{storage?.setItem(AUDIO_PREF_KEY,JSON.stringify(prefs));}catch{}};
 const setMediaVolume=()=>{try{audio.volume=prefs.volume/100;}catch{}};
 const render=()=>{
  const active=status==='playing'||status==='starting';
  const label=status==='playing'?'Hintergrundmusik ausschalten':status==='starting'?'Musik laden – abbrechen':status==='blocked'?'Hintergrundmusik starten':status==='error'?'Musik erneut versuchen':'Hintergrundmusik einschalten';
  button.dataset.musicState=status;
  button.setAttribute('aria-pressed',String(active));
  button.setAttribute('aria-label',label);
  button.title=label+(status==='playing'&&season?' · '+SEASON_TRACKS[season].title:'');
 };
 const stop=()=>{
  generation++;prefs.enabled=false;status='off';audio.pause();persist();render();
 };
 const start=()=>{
  const next=seasonForMonth(now().getMonth()+1),attempt=++generation;
  const retry=status==='error';
  status='starting';
  if(season!==next||retry){
   audio.pause();
   season=next;
   audio.src='./'+SEASON_TRACKS[season].file;
   if(retry)audio.load?.();
  }
  audio.loop=true;setMediaVolume();render();
  // Call play synchronously in the click handler, before any await.
  const fail=err=>{
   if(attempt!==generation)return;
   status=err?.name==='NotAllowedError'?'blocked':'error';
   audio.pause();render();
  };
  try{
   return Promise.resolve(audio.play()).then(()=>{
    if(attempt!==generation)return;
    status=audio.paused?'blocked':'playing';render();
   },fail);
  }catch(err){fail(err);}
 };
 button.addEventListener('click',()=>{
  if(status==='playing'||status==='starting'){stop();return;}
  prefs.enabled=true;persist();start();
 });
 audio.addEventListener('error',()=>{
  if(!prefs.enabled||!audio.error||!season)return;
  generation++;status='error';audio.pause();render();
 });
 audio.addEventListener('pause',()=>{
  if(status==='playing'&&audio.paused){status='blocked';render();}
 });
 // Start once after preferences are read; thereafter only on a season change.
 // A browser refusing autoplay never causes retries on each catalogue render.
 function refresh(){
  if(prefs.enabled&&season!==seasonForMonth(now().getMonth()+1))return start();
 }
 render();
 return {
  refresh,
  get volume(){return prefs.volume;},
  setVolume(value){prefs=normalizeMusicPrefs({...prefs,volume:value});setMediaVolume();persist();}
 };
}
