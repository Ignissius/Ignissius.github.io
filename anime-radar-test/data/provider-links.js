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
  // Additional reviewed public pages. Restrict series-level declarations to the
  // checked season when the page lists only that season; do not imply sequel coverage.
  work('53689','Crunchyroll',crunchy+'series/G3KHEVMN1/tokyo-revengers',{seasonIds:['120669'],audio:['ja','de','en'],subtitles:['de','en'],caution:'Eine andere öffentliche Ansicht meldet die Videos als nicht verfügbar. Region und Abspielbarkeit bitte prüfen.'}),
  work('53689','Disney+','https://www.disneyplus.com/de-de/browse/entity-d45b72d4-3c8d-4961-960a-c0c182890189',{caution:'Die Seite nennt drei Staffeln, TVmaze vier. Die Zuordnung zu einzelnen Staffeln ist nicht bestätigt.'}),
  work('55377','Crunchyroll',crunchy+'series/G24H1N334/the-detective-is-already-dead',{seasonIds:['124159'],audio:['ja','de','en'],subtitles:['de','en']}),
  work('63065','Crunchyroll',crunchy+'series/G5PHNMWWN/the-prince-of-tennis-ii-u-17-world-cup',{seasonIds:['140656'],audio:['ja','en'],subtitles:['de','en']}),
  work('69696','Crunchyroll',crunchy+'series/GEXH3W207/a-returners-magic-should-be-special',{seasonIds:['154270'],audio:['ja','en'],subtitles:['de','en']}),
  work('73598','Crunchyroll',crunchy+'series/G5PHNM935/sasaki-and-peeps',{seasonIds:['161954'],audio:['ja','en'],subtitles:['de','en'],caution:'Eine andere öffentliche Ansicht meldet die Videos als nicht verfügbar. Region und Abspielbarkeit bitte prüfen.'}),
  work('74619','Disney+','https://www.disneyplus.com/de-de/browse/entity-ac689bea-f955-4d95-8693-7b87b5a309cb'),
  work('90251','Netflix','https://www.netflix.com/de/title/82031882'),
  // Explicit episode pages, cross-checked against the TVmaze season/episode and
  // title/arc. No inference from series-level tracks or intervening episodes.
  episode('53689','120669','2035646','https://www.crunchyroll.com/watch/G7PU4WGJW/reborn',['ja','de','en'],['de','en']),
  episode('55377','124159','2108714',crunchy+'watch/G14U4MNN4/attention-passengers-is-there-a-detective-on-board--commence-adolescent-romantic-comedy',['ja','de','en'],[]),
  episode('55377','124159','2113629',crunchy+'watch/G4VUQ2N27/those-dizzying-three-years-i-spent-with-you',['ja','de','en'],[]),
  episode('55377','205154','3725608','https://www.crunchyroll.com/watch/GE00389819ENUS/to-see-you-once-more',['ja','en'],['de','en']),
  episode('61375','137143','2305695',crunchy+'watch/G50UZ7Z4Z/first-touch',['ja','de','en'],['de','en']),
  episode('61375','137143','2362893',crunchy+'watch/G8WUNZ3Z3/from-now',['ja','de','en'],['de','en']),
  episode('61375','198942','3781038',crunchy+'watch/GE00384110JAJP/a-thinking-reed',['ja','de','en'],['de','en']),
  episode('61375','198942','3781047','https://www.crunchyroll.com/watch/GE00384119JAJP/an-egoists-prospects',['ja'],['de','en']),
  episode('63065','176464','3035296',crunchy+'watch/GMKUE9578/bluebird',['ja','en'],['de','en']),
  // Crunchyroll groups the Final Member Selection Match as S5, TVmaze as S3.
  // Distinct arc title, episode title, ordinal and JP date match.
  episode('63065','206679','3777048','https://www.crunchyroll.com/watch/GE00385657JAJP/a-decision-named-doubles',['ja'],['de','en']),
  episode('63065','206679','3777052','https://www.crunchyroll.com/watch/GE00385661ENUS/unwavering-desire',['ja','en'],['de','en']),
  episode('69696','154270','2658032','https://www.crunchyroll.com/watch/G14U49DM9/destruction',['ja','en'],['en']),
  // Provider numbers the finale E24 continuously, TVmaze uses S2 E12.
  episode('69696','162278','3783382','https://www.crunchyroll.com/watch/GE00384072ENUS/imperial-sword-royal-guard',['ja','en'],['de','en']),
  episode('73598','161954','2719831',crunchy+'watch/GK9U3KGX9/real-life-and-fantasy',['ja','en'],['de','en']),
  episode('73598','161954','2734627',crunchy+'watch/GJWU20WV1/real-life-fantasy-and-the-fourth-world',['ja','en'],['de','en']),
  episode('73598','205815','3758182','https://www.crunchyroll.com/watch/GE00328088ENUS/mother-and-child',['ja','en'],['de','en']),
  episode('73598','205815','3783232','https://www.crunchyroll.com/watch/GE00328091ENUS/death-games-and-demons',['ja','en'],['de','en']),
  episode('73598','205815','3814120','https://www.crunchyroll.com/watch/GE00328118JAJP/keys-to-slaying-the-dragon',['ja'],['de','en']),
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
  '137143': [{label:'Start der deutschen Synchro: 12 Folgen gemeldet (05.03.2026)',url:crunchy+'news/announcements/2026/3/5/aoashi-deutsche-synchro-crunchyroll-stream',name:'Crunchyroll'}],
  '191260': [{label:'Deutsche Synchro gestartet (06.02.2026)',url:'https://www.crunchyroll.com/de/news/announcements/2026/2/6/frieren-staffel-2-deutsche-synchro-crunchyroll-stream',name:'Crunchyroll'}]
});
