// Reviewed, independently sourced facts from public end-user pages.
// No automated copying, playback tests, regional entitlement or MOTN data.
// Track lists are declarations at the recorded scope, NEVER availability proofs.
const day='2026-12-24';
const crunchy='https://www.crunchyroll.com/de/';
const disney='https://www.disneyplus.com/de-de/browse/entity-571475d5-8b1a-453f-a57f-26bb4dd13304';
const sword='https://www.primevideo.com/-/de/detail/0SPIFJPD3M9EP6FXZVS7ZJB9X5?tr=de';
const work=(showId,name,url,extra={})=>({showId,name,url,scope:'work',checkedOn:day,...extra});
const unit=(showId,seasonId,name,url,extra={})=>({showId,seasonId,name,url,scope:'unit',checkedOn:day,...extra});
// IDs refer to TVmaze's source identifiers. Episode links are explicitly reviewed.
const episode=(showId,seasonId,episodeId,url,audio,subtitles)=>({showId,seasonId,episodeId,name:'Crunchyroll',url,scope:'episode',checkedOn:day,audio,subtitles});
export const providerPages=Object.freeze([
  work('69956','Crunchyroll',crunchy+'series/GG5H5XQX4/frieren-beyond-journeys-end',{audio:['ja','de','en'],subtitles:['de','en']}),
  work('1440','Crunchyroll',crunchy+'series/G6NV7Z50Y/tokyo-ghoul',{audio:['ja','en'],subtitles:['en']}),
  work('59412','Crunchyroll',crunchy+'series/GQWH0M9N8/my-dress-up-darling',{audio:['ja','de','en'],subtitles:['de','en'],caution:'Öffentliche Seiten widersprechen sich zur Videoverfügbarkeit. Bitte beim Anbieter nachsehen.'}),
  work('70864','Crunchyroll',crunchy+'series/GG5H5XQMD/as-a-reincarnated-aristocrat-ill-use-my-appraisal-skill-to-rise-in-the-world',{audio:['ja','de'],subtitles:['de','en']}),
  work('79151','Netflix','https://www.netflix.com/de/title/81171925'),
  work('35565','Netflix','https://www.netflix.com/de/title/80198505',{audio:['ja','de','en'],subtitles:['de','en']}),
  // The regional title page enumerates four distinct seasons, not language tracks.
  work('80375','Disney+',disney),
  ...[['176460',13],['203712',13],['203713',14],['202637',10]].map(([id,listed])=>unit('80375',id,'Disney+',disney,{listed})),
  unit('63237','205153','Aniverse',sword,{host:'Prime Video',listed:12,caution:'Die deutschsprachige Seite meldet alle Folgen verfügbar; eine anderssprachige Ansicht meldet einzelne Videos nicht verfügbar. Land und Sprachfassungen bitte prüfen.'}),
  unit('63237','205153','ADN',sword,{host:'Prime Video',listed:12,caution:'Die deutschsprachige Seite meldet alle Folgen verfügbar; eine anderssprachige Ansicht meldet einzelne Videos nicht verfügbar. Land und Sprachfassungen bitte prüfen.'}),
  // Four independently checked episode pages for the otherwise unmapped Frieren S2.
  // Explicit language declarations only; no offer count or regional entitlement.
  episode('69956','191260','3449494',crunchy+'watch/GWDU7815J/shall-we-go-then',['ja','de','en'],['de','en']),
  episode('69956','191260','3526004','https://www.crunchyroll.com/watch/GG1UX283J/the-hero-of-the-south',['ja','de','en'],['de','en']),
  episode('69956','191260','3526005','https://www.crunchyroll.com/watch/GD9UEVK8N/somewhere-shed-like',['ja','de','en'],['de','en']),
  episode('69956','191260','3526006','https://www.crunchyroll.com/watch/GEVUWZ923/other-peoples-homes',['ja','de','en'],['de','en']),
  episode('1440','5638','129605',crunchy+'watch/GWDU89V5G/tragedy',['ja','en'],['en']),
  episode('1440','5638','129616',crunchy+'watch/GZ7UVX201/ghoul',['ja','en'],['en']),
  episode('1440','5639','129617',crunchy+'watch/GR9V4NN36/new-surge',['ja','en'],['en']),
  episode('70864','156483','2785048',crunchy+'watch/GWDU82V7P/reincarnation-and-appraisal',['ja','de','en'],['de','en'])
]);
export const releaseNotices = Object.freeze({
  '191260': [{label:'Deutsche Synchro gestartet (06.02.2026)',url:'https://www.crunchyroll.com/de/news/announcements/2026/2/6/frieren-staffel-2-deutsche-synchro-crunchyroll-stream',name:'Crunchyroll'}]
});
