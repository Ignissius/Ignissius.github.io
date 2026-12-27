// Display-only local assets; only the season in use is requested.
import {seasonForMonth} from './header-themes.js?v=0.5.0';
export const FOOTER_ASSETS=Object.freeze({
 spring:'assets/footer-spring.webp',summer:'assets/footer-summer.webp',
 autumn:'assets/footer-autumn.webp',winter:'assets/footer-winter.webp'
});
export function footerProgress(scrollY,workspaceTop,height,calm=false){
 if(![scrollY,workspaceTop,height].every(Number.isFinite)||scrollY<=0||height<720)return 0;
 const distance=workspaceTop-80,range=Math.min(360,height*.45);
 // Scroll offsets may be rounded to integral CSS pixels while layout
 // coordinates retain fractions. Snap at the sticky rail within one pixel.
 if(distance<=1)return 1;
 if(calm)return 0;
 return Math.max(0,Math.min(1,1-distance/range));
}
export function attachSeasonDecor({win,doc,workspace,element,art,reducedMotion=()=>false,now=()=>new Date()}){
 if(!win?.requestAnimationFrame||!workspace?.getBoundingClientRect||!element?.style||!art)return {refresh(){}};
 const motion=win.matchMedia?.('(prefers-reduced-motion: reduce)');
 let active=false,queued=false,selected=null,loaded=null,failed=null;
 const update=()=>{
  queued=false;
  if(doc.hidden)return;
  const fits=win.innerWidth>=1100&&win.innerHeight>=720;
  const progress=fits?footerProgress(win.scrollY,workspace.getBoundingClientRect().top,win.innerHeight,reducedMotion()||motion?.matches):0;
  if(progress>0){
   const season=seasonForMonth(now().getMonth()+1);
   if(selected!==season){
    selected=season;loaded=null;failed=null;
    art.src='./'+FOOTER_ASSETS[season];
    element.dataset.season=season;
   }
  }
  const visible=progress>0&&loaded===selected&&selected!==null&&failed!==selected;
  element.hidden=!visible;
  element.style.setProperty('--decor-progress',String(progress));
  doc.documentElement.classList.toggle('season-decor-active',visible);
 };
 const refresh=()=>{
  if(!active||queued)return;
  queued=true;win.requestAnimationFrame(update);
 };
 art.addEventListener('load',()=>{loaded=selected;refresh();});
 art.addEventListener('error',()=>{failed=selected;refresh();});
 win.addEventListener('scroll',refresh,{passive:true});
 win.addEventListener('resize',refresh,{passive:true});
 motion?.addEventListener?.('change',refresh);
 doc.addEventListener('visibilitychange',refresh);
 return {refresh(){active=true;refresh();}};
}
