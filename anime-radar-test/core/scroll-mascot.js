// Display-only, local sprite playback. No animation clock or third-party requests.
export const PLAY_FRAMES=12,PLAY_COLS=4,PLAY_ROWS=3;
export const PLAY_DISTANCE=720;
export const PLAY_SIZE=210;
export function frameForScroll(y){
 const px=Number.isFinite(y)?Math.max(0,y):0;
 return Math.min(PLAY_FRAMES-1,Math.floor((px%PLAY_DISTANCE)/PLAY_DISTANCE*PLAY_FRAMES));
}
export function frameOffset(frame){
 const i=Number.isInteger(frame)?Math.max(0,Math.min(PLAY_FRAMES-1,frame)):0;
 return {left:-100*(i%PLAY_COLS)+'%',top:-100*Math.floor(i/PLAY_COLS)+'%'};
}
export function sceneFits(width,height,watchHeight){
 return Number.isFinite(width)&&Number.isFinite(height)&&Number.isFinite(watchHeight)&&watchHeight>=0&&
  width>=1100&&height>=720&&watchHeight+PLAY_SIZE+118<=height;
}
// Only measure the watchlist when its size (or the viewport) changes. Scroll
// handlers are passive, coalesced to at most one frame, and never render anime cards.
export function attachScrollMascot({win,doc,watch,scene,sprite,reducedMotion=()=>false}){
 if(!win?.requestAnimationFrame||!watch?.getBoundingClientRect||!scene?.getBoundingClientRect||!sprite?.style)return {refresh(){}};
 const motion=win.matchMedia?.('(prefers-reduced-motion: reduce)');
 let active=false,pending=false,remeasure=false,mode=null,lastFrame=-1,atlasFailed=false,stillFailed=false;
 function queued(measure=false){
  if(!active)return;
  remeasure||=measure;
  if(pending)return;
  pending=true;
  win.requestAnimationFrame(update);
 }
 function selectMode(next){
  if(mode===next)return;
  mode=next;
  lastFrame=-1;
  sprite.dataset.mode=next;
  sprite.dataset.loaded='false';
  sprite.dataset.frame='0';
  sprite.style.left='0%';
  sprite.style.top='0%';
  sprite.src=next==='atlas'?'./assets/cat-feather-atlas.webp':'./assets/cat-feather-still.webp';
 }
 function update(){
  pending=false;
  if(remeasure){
   remeasure=false;
   scene.hidden=stillFailed||!sceneFits(win.innerWidth,win.innerHeight,watch.getBoundingClientRect().height);
  }
  if(scene.hidden||doc.hidden)return;
  const rect=scene.getBoundingClientRect();
  if(rect.bottom<=0||rect.top>=win.innerHeight||rect.width<=0)return;
  const calm=!!reducedMotion()||!!motion?.matches||atlasFailed;
  selectMode(calm?'still':'atlas');
  if(calm)return;
  const frame=frameForScroll(win.scrollY);
  if(lastFrame===frame)return;
  lastFrame=frame;
  const offset=frameOffset(frame);
  sprite.style.left=offset.left;
  sprite.style.top=offset.top;
  sprite.dataset.frame=String(frame);
 }
 const refresh=()=>queued(true);
 sprite.addEventListener('load',()=>{sprite.dataset.loaded='true';});
 sprite.addEventListener('error',()=>{
  if(mode==='atlas'){atlasFailed=true;mode=null;queued();}
  else{stillFailed=true;scene.hidden=true;}
 });
 win.addEventListener('scroll',()=>{
  const desired=reducedMotion()||motion?.matches||atlasFailed?'still':'atlas';
  if(!scene.hidden&&!doc.hidden&&(desired==='atlas'||mode!==desired))queued();
 },{passive:true});
 // A static scene may become visible for the first time on scroll. No frame updates
 // are needed after it is loaded, but a source still needs to be selected once.
 win.addEventListener('resize',refresh,{passive:true});
 motion?.addEventListener?.('change',refresh);
 doc.addEventListener('visibilitychange',refresh);
 if(win.ResizeObserver)new win.ResizeObserver(refresh).observe(watch);
 return {refresh(){active=true;refresh();}};
}
