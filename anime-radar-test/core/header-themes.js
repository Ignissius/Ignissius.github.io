// Display-only calendar. No network lookups; manifest contains only real local assets.
// The browser's local calendar day is used, not the UTC date of the current instant.
export const HEADER_MODES=[['calendar','Monats- & Feiertagsmotive'],['seasonal','Saisonale Zufallsmotive']];
export const DEFAULT_THEME='winter';
export const HEADER_THEMES={
 winter:{file:'header-winter.webp',season:'winter'},
 january:{file:'header-january.webp',season:'winter',month:1},
 february:{file:'header-february.webp',season:'winter',month:2},
 march:{file:'header-march.webp',season:'spring',month:3},
 april:{file:'header-april.webp',season:'spring',month:4},
 may:{file:'header-may.webp',season:'spring',month:5},
 june:{file:'header-june.webp',season:'summer',month:6},
 july:{file:'header-july.webp',season:'summer',month:7},
 august:{file:'header-august.webp',season:'summer',month:8},
 september:{file:'header-september.webp',season:'autumn',month:9},
 october:{file:'header-october.webp',season:'autumn',month:10},
 november:{file:'header-november.webp',season:'autumn',month:11},
 december:{file:'header-december.webp',season:'winter',month:12},
 valentine:{file:'header-valentine.webp',holiday:'valentine'},
 carnival:{file:'header-carnival.webp',holiday:'carnival'},
 'st-patrick':{file:'header-st-patrick.webp',holiday:'st-patrick'},
 'spring-start':{file:'header-spring-start.webp',holiday:'spring-start'},
 'april-fools':{file:'header-april-fools.webp',holiday:'april-fools'},
 easter:{file:'header-easter.webp',holiday:'easter'},
 walpurgis:{file:'header-walpurgis.webp',holiday:'walpurgis'},
 'mothers-day':{file:'header-mothers-day.webp',holiday:'mothers-day'},
 'fathers-day':{file:'header-fathers-day.webp',holiday:'fathers-day'},
 pentecost:{file:'header-pentecost.webp',holiday:'pentecost'},
 'summer-start':{file:'header-summer-start.webp',holiday:'summer-start'},
 midsummer:{file:'header-midsummer.webp',holiday:'midsummer'},
 'cat-day':{file:'header-cat-day.webp',holiday:'cat-day'},
 'autumn-start':{file:'header-autumn-start.webp',holiday:'autumn-start'},
 oktoberfest:{file:'header-oktoberfest.webp',holiday:'oktoberfest'},
 harvest:{file:'header-harvest.webp',holiday:'harvest'},
 halloween:{file:'header-halloween.webp',holiday:'halloween'},
 'st-martin':{file:'header-st-martin.webp',holiday:'st-martin'},
 'black-friday':{file:'header-black-friday.webp',holiday:'black-friday'},
 'advent-1':{file:'header-advent-1.webp',holiday:'advent-1'},
 'advent-2':{file:'header-advent-2.webp',holiday:'advent-2'},
 nikolaus:{file:'header-nikolaus.webp',holiday:'nikolaus'},
 'advent-3':{file:'header-advent-3.webp',holiday:'advent-3'},
 'advent-4':{file:'header-advent-4.webp',holiday:'advent-4'},
 'winter-start':{file:'header-winter-start.webp',holiday:'winter-start'},
 christmas:{file:'header-christmas.webp',holiday:'christmas'},
 silvester:{file:'header-silvester.webp',holiday:'silvester'},
 'new-year-2027':{file:'header-new-year-2027.webp',holiday:'new-year',year:2027},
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
 if(m===12&&d===31)out.push('silvester');
 if(m===1&&d===1)out.push('new-year');
 // A single-day celebration overrides the multi-day carnival period.
 if(m===2&&d===14)out.push('valentine');
 const distance=day-easter(y);
 // German street carnival: Weiberfastnacht through Shrove Tuesday inclusive.
 if(distance>=-52&&distance<=-47)out.push('carnival');
 // Easter takes precedence over April Fools' Day when the dates coincide.
 if(distance===0||distance===1)out.push('easter');
 if(m===3&&d===17)out.push('st-patrick');
 // Agreed three-day visual celebration around the astronomical spring start.
 if(m===3&&d>=19&&d<=21)out.push('spring-start');
 if(m===4&&d===1)out.push('april-fools');
 if(m===4&&d===30)out.push('walpurgis');
 // German Mother's Day: the second Sunday of May (always May 8–14).
 if(m===5&&d>=8&&d<=14&&date.getDay()===0)out.push('mothers-day');
 // German Father's Day is Ascension Thursday, 39 days after Easter Sunday.
 if(distance===39)out.push('fathers-day');
 // Pentecost Sunday and Monday; Mother's Day wins a coinciding Sunday.
 if(distance===49||distance===50)out.push('pentecost');
 // Agreed three-day visual celebration around the astronomical summer start.
 if(m===6&&d>=20&&d<=22)out.push('summer-start');
 // Johannisnacht: a separate day after the agreed summer-start window.
 if(m===6&&d===23)out.push('midsummer');
 if(m===8&&d===8)out.push('cat-day');
 // Regular Oktoberfest opening: third Saturday of September.
 if(m===9&&d>=15&&d<=21&&date.getDay()===6)out.push('oktoberfest');
 // Agreed three-day visual celebration around the astronomical autumn start.
 if(m===9&&d>=22&&d<=24)out.push('autumn-start');
 // German recommended harvest thanksgiving: first Sunday of October.
 if(m===10&&d<=7&&date.getDay()===0)out.push('harvest');
 if(m===10&&d===31)out.push('halloween');
 if(m===11&&d===11)out.push('st-martin');
 // Day after Thanksgiving (fourth Thursday in November): Friday Nov 23–29.
 if(m===11&&d>=23&&d<=29&&date.getDay()===5)out.push('black-friday');
 const christmasEve=dayNumber(y,12,24),fourth=christmasEve-new Date(christmasEve*86400000).getUTCDay();
 for(let i=1;i<=4;i++)if(day===fourth-(4-i)*7)out.push('advent-'+i);
 // Two-day winter-start motif window. The fourth Advent has priority on
 // a coinciding Sunday; the other day still shows the seasonal celebration.
 if(m===12&&d>=21&&d<=22)out.push('winter-start');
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
  // Year-specific artwork is eligible only during its own calendar year.
  // A missing next-year illustration safely falls back to the normal selection.
  const found=entries.find(([,x])=>x.holiday===holiday&&(x.year==null||x.year===date.getFullYear()));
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
