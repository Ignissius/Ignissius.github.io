// Shared browser/CLI collection: exact reviewed IDs, no discovery crawl.
// Network throttling, timeout and 429 handling belong to the TVmaze client.
export async function collectTVmazeObservation(client, review, {
  onProgress=()=>{}, now=()=>new Date()
}={}) {
  if(!Array.isArray(review?.shows)||!review.shows.length) throw Error('Keine geprüften Serien für den Import.');
  const shows=[];
  for(const plan of review.shows) {
    onProgress('Serie '+plan.sourceId+' wird geprüft …');
    const show=await client.show(plan.sourceId);
    if(show.sourceId!==plan.sourceId) throw Error('Die Quellen-ID der Antwort stimmt nicht mit der Anfrage überein.');
    const aliases=(await client.aliases(show)).map(a=>a.name);
    const seasons=[];
    for(const s of await client.seasons(show)){
      let episodes=[], fetched=false;
      if(show.animeCandidate && plan.seasons.some(x=>x.sourceId===s.sourceId&&x.number===s.number)){
        onProgress(show.title+' · Staffel '+s.number+' wird geladen …');
        const res=await client.episodes(s);
        if(res.seasonId!==s.id) throw Error('Die Episoden gehören nicht zur angefragten Staffel.');
        episodes=[...res.regular,...res.specials,...res.unassigned].map(({sourceId,sourceSeason,number,kind,airdate})=>({
          sourceId,sourceSeason,number,kind,airdate
        }));
        fetched=true;
      }
      seasons.push({sourceId:s.sourceId,number:s.number,name:s.name,total:s.total,episodes,fetched});
    }
    shows.push({sourceId:show.sourceId,title:show.title,year:show.premiered?Number(show.premiered.slice(0,4)):null,
      animeCandidate:show.animeCandidate,aliases,seasons});
  }
  return {source:'tvmaze',origin:'api',checkedOn:now().toISOString().slice(0,10),shows};
}
