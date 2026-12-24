// Fiktive, deutlich gekennzeichnete Datensätze. Keine echte Streamingverfügbarkeit.
const sample=(id,seriesId,title,season,aliases,type,total,release,progress,description,art)=>({id:`demo:${id}`,seriesId:`demo:${seriesId}`,title,season,aliases,type,total,release,progress:{jp:null,deSub:null,deDub:null,enSub:null,enDub:null,...progress},providers:[],source:'demo',description,art});
export const DEMO = [
 sample('moon1','moon','Die Chroniken des Mondlichts','Staffel 1',['Tsuki no Kiroku','Moonlight Chronicles'],'series',12,'airing',{jp:9,deSub:9,deDub:4,enDub:6},'Eine junge Magierin reist durch eine Welt vergessener Sternbilder.',0),
 sample('sky2','sky','Beyond the Silver Sky','Staffel 2',['Silberhimmel','Gin no Sora'],'series',24,'complete',{jp:24,deSub:24,deDub:24,enDub:24},'Ein Wiedersehen über den Wolken.',1),
 sample('lantern1','lantern','Das Laternen-Café','Staffel 1',['Lantern Café'],'series',12,'airing',{jp:6,deSub:5,deDub:0,enSub:6},'Kleine Wunder, große Freundschaften und sehr viel Kaffee.',2),
 sample('sky1','sky','Beyond the Silver Sky','Staffel 1',['Silberhimmel','Gin no Sora'],'series',12,'complete',{jp:12,deSub:12,deDub:12,enDub:12},'Der Beginn einer Reise über die Wolken.',1),
 sample('cat1','cat','Kuro & die Sterneninsel','Staffel 1',['Star Island'],'series',12,'upcoming',{jp:0},'Eine schwarze Katze findet eine geheimnisvolle Karte.',3),
 sample('aurora','aurora','Aurora – Der verlorene Stern','Film',['Aurora'],'movie',1,'complete',{jp:1,deSub:1,deDub:null},'Ein fantastischer Ausflug in die Polarlichter.',4),
 sample('lanternova','lantern','Das Laternen-Café','Winter-Special',['Lantern Café Special'],'ova',2,'complete',{jp:2,deSub:2},'Zwei ruhige Winterabende im Café.',2),
 sample('ember','ember','Ember Academy','Staffel 1',['Akademie der Glut'],'series',null,'airing',{jp:3,deSub:2},'Die Akademie für Feuer- und Sternenmagie.',5),
];
export const getCatalog=(state,live=[])=>[...live,...(state.settings.demo?DEMO:[]),...state.manual];
