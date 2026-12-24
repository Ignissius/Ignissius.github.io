// Display-only calendar. No network lookups; manifest contains only real local assets.
// The browser's local calendar day is used, not the UTC date of the current instant.
export const HEADER_MODES=[['calendar','Monats- & Feiertagsmotive'],['seasonal','Saisonale Zufallsmotive']];
export const DEFAULT_THEME='winter';
export const HEADER_THEMES={
 winter:{file:'header-winter.webp',season:'winter'},
 january:{file:'header-january.webp',season:'winter',month:1},
 christmas:{file:'header-christmas.webp',holiday:'christmas'},
 'new-year':{file:'header-new-year.webp',holiday:'new-year'},
};
export const normalizeHeaderMode=mode=>HEADER_MODES.some(([key])=>key===mode)?mode:'calendar';
export const seasonForMonth=m=>m===12||m<=2?'winter':m<=5?'spring':m<=8?'summer':'autumn';
const dayNumber=(y,m,d)=>Date.UTC(y,m-1,d)/86400000;
function easter(y){
 // Gregorian computus (Meeus/Jones/Butcher).
 const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,n=Math.floor((a+11*h+22*l)/451),v=h+l-7*n+114;
 return dayNumber(y,Math.floor(v/31),v%31+1);
}
export function holidaysForDate(date){
 if(!(date instanceof Date)||!Number.isFinite(date.getTime()))return [];
 const y=date.getFullYear(),m=date.getMonth()+1,d=date.getDate(),day=dayNumber(y,m,d),out=[];
 // Christmas and specific celebrations precede Advent if they coincide.
 if(m===12&&d>=24&&d<=26)out.push('christmas');
 if(m===12&&d===6)out.push('nikolaus');
 if(m===12&&d===31||m===1&&d===1)out.push('new-year');
 const distance=day-easter(y);
 if(distance===0||distance===1)out.push('easter');
 const christmasEve=dayNumber(y,12,24),fourth=christmasEve-new Date(christmasEve*86400000).getUTCDay();
 for(let i=1;i<=4;i++)if(day===fourth-(4-i)*7)out.push('advent-'+i);
 return out;
}
function dailyIndex(day,length){
 // Stable independent of clicks, refreshes and DST.
 let x=day|0;x=Math.imul(x^(x>>>16),0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);
 return ((x^(x>>>16))>>>0)%length;
}
export function chooseHeader(date=new Date(),mode='calendar',manifest=HEADER_THEMES){
 const fallback=manifest[DEFAULT_THEME]?DEFAULT_THEME:Object.keys(manifest).find(k=>!manifest[k].holiday);
 if(!(date instanceof Date)||!Number.isFinite(date.getTime()))return fallback;
 const entries=Object.entries(manifest),m=date.getMonth()+1;
 for(const holiday of holidaysForDate(date)){
  const found=entries.find(([,x])=>x.holiday===holiday);
  if(found)return found[0];
 }
 const season=seasonForMonth(m),pool=entries.filter(([,x])=>!x.holiday&&x.season===season);
 const monthly=pool.find(([,x])=>x.month===m);
 const eligible=pool.filter(([,x])=>!x.month||x.month>=1&&x.month<=12);
 if(normalizeHeaderMode(mode)==='seasonal'&&eligible.length){
  const sorted=eligible.map(([id])=>id).sort();
  return sorted[dailyIndex(dayNumber(date.getFullYear(),m,date.getDate()),sorted.length)];
 }
 return monthly?.[0]??pool.find(([,x])=>!x.month)?.[0]??pool[0]?.[0]??fallback;
}
