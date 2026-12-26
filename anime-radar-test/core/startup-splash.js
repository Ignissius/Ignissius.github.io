// Initial page only: one short mascot loop, then yield to the real catalog.
// No percentage is fabricated, and no catalog/API requests originate here.
export const SPLASH_MIN_MS=1280;
export const SPLASH_FADE_MS=220;
const STILL='./assets/cat-biscuits-still.webp';
const ANIMATED='./assets/cat-biscuits.webp';

export function createStartupSplash({overlay,image,regions=[],systemMotion,reducedMotion=()=>false,
 now=()=>performance.now(),setTimer=setTimeout,clearTimer=clearTimeout}){
 let phase='loading',preferencesReady=false,contentReady=false,timer=null,shownAt=now();
 // Static HTML is visible before modules execute. The stored motion setting is
 // not known until storage is read, so use the still image until that point.
 overlay.dataset.started='true';overlay.dataset.phase='loading';
 overlay.hidden=false;
 for(const region of regions)if(region)region.inert=true;
 const reduce=()=>!!(systemMotion?.matches||reducedMotion());
 function unlock(){for(const region of regions)if(region)region.inert=false;}
 function hide(){
  clearTimer(timer);timer=null;
  phase='done';overlay.hidden=true;overlay.dataset.phase='done';
  unlock();
  image.removeAttribute?.('src');
  delete image.dataset.src;
 }
 function chooseImage(){
  if(phase!=='loading')return;
  const src=preferencesReady&&!reduce()?ANIMATED:STILL;
  if(image.dataset.src!==src){
   image.dataset.src=src;image.hidden=false;image.src=src;
  }
 }
 function closeWhenReady(){
  clearTimer(timer);timer=null;
  if(phase==='done'||!contentReady)return;
  if(reduce()){hide();return;}
  if(phase==='leaving')return;
  const remaining=Math.max(0,SPLASH_MIN_MS-(now()-shownAt));
  if(remaining>0){timer=setTimer(closeWhenReady,Math.ceil(remaining));return;}
  phase='leaving';overlay.dataset.phase='leaving';
  // Release input as soon as the real page can be shown, not after the fade.
  unlock();
  timer=setTimer(hide,SPLASH_FADE_MS);
 }
 function refresh(){
  chooseImage();
  if(contentReady){
   if(phase==='leaving'){if(reduce())hide();}
   else closeWhenReady();
  }
 }
 image.addEventListener('error',()=>{image.hidden=true;});
 systemMotion?.addEventListener?.('change',refresh);
 chooseImage();
 return {
  preferencesLoaded(){preferencesReady=true;chooseImage();},
  refresh,
  finish(){if(phase!=='loading'||contentReady)return;contentReady=true;closeWhenReady();},
  abort:hide
 };
}
