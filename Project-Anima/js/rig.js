/* Anima Facial Rig v1 – neutral coordinates, muscle influence fields, topology.
   Anatomical L is the avatar's left (screen right). No rendering dependency. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AnimaRig=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const definitions=[];
const add=(id,label,group,min=0,max=100,side=null)=>definitions.push({id,label,group,min,max,neutral:0,side});
const paired=[
 ['browInner','Innere Braue','Brauen',-100,100],
 ['browOuter','Äußere Braue','Brauen',-100,100],
 ['browPinch','Brauen zusammenziehen','Brauen',0,100],
 ['lidClose','Oberlid schließen','Augenlider',0,100],
 ['lidWide','Oberlid weiten','Augenlider',0,100],
 ['lowerLid','Unterlid anheben','Augenlider',0,100],
 ['cheekLift','Wange heben','Wangen & Nase',0,100],
 ['cheekPuff','Wange füllen / einziehen','Wangen & Nase',-100,100],
 ['noseScrunch','Nase rümpfen','Wangen & Nase',0,100],
 ['noseFlare','Nasenflügel weiten','Wangen & Nase',0,100],
 ['mouthCorner','Mundwinkel heben / senken','Lippen & Kiefer',-100,100],
 ['mouthStretch','Mundwinkel seitlich ziehen','Lippen & Kiefer',0,100],
 ['upperLip','Oberlippe heben','Lippen & Kiefer',0,100],
 ['lowerLip','Unterlippe senken','Lippen & Kiefer',0,100],
 ['eyeX','Blick horizontal','Blick',-100,100],
 ['eyeY','Blick vertikal','Blick',-100,100]
];
for(const [id,label,group,min,max] of paired)for(const side of ['Left','Right'])add(id+side,label,group,min,max,side);
add('jawOpen','Kiefer öffnen','Lippen & Kiefer');add('jawSide','Kiefer seitlich','Lippen & Kiefer',-100,100);
add('lipPucker','Lippen spitzen','Lippen & Kiefer');add('lipFunnel','Lippen formen (O)','Lippen & Kiefer');add('lipPress','Lippen zusammenpressen','Lippen & Kiefer');
add('headYaw','Kopfdrehung (2.5D)','Kopf',-100,100);add('headPitch','Kopf heben / senken','Kopf',-100,100);add('headRoll','Kopfneigung','Kopf',-18,18);
const specs=Object.fromEntries(definitions.map(d=>[d.id,d])),neutral=Object.freeze(Object.fromEntries(definitions.map(d=>[d.id,0])));
const sides=[{id:'Right',s:-1},{id:'Left',s:1}];
function sanitize(input){const p={...neutral};for(const d of definitions){const v=input?.[d.id];if(Number.isFinite(v))p[d.id]=clamp(v,d.min,d.max);}return p;}
function effective(input){
 const p=sanitize(input);for(const d of definitions)if(d.id!=='headRoll')p[d.id]/=100;
 for(const {id} of sides){p['lidWide'+id]*=1-p['lidClose'+id];}
 // A hard jaw opening prevents a full lip seal. Pucker and funnel are compatible,
 // but their combined narrowing is bounded by the renderer.
 p.lipPress*=1-p.jawOpen*.85;
 return p;
}
// Elliptical compact-support falloff: C1-continuous on the edge, with finite regions.
function field(x,y,cx,cy,rx,ry){const r=((x-cx)/rx)**2+((y-cy)/ry)**2;return r>=1?0:(1-r)**2;}
const muscles=[];
function muscle(id,cx,cy,rx,ry,dx,dy){muscles.push({id,cx,cy,rx,ry,dx,dy});}
for(const {id,s} of sides){
 const x=n=>300+s*n;
 muscle('browInner'+id,x(27),232,57,51,s*1,-10);
 muscle('browOuter'+id,x(105),229,62,54,s*2,-10);
 muscle('browPinch'+id,x(38),244,50,53,-s*8,6);
 muscle('lidClose'+id,x(70),259,55,43,0,9);
 muscle('lidWide'+id,x(69),259,56,39,0,-5);
 muscle('lowerLid'+id,x(69),293,60,43,0,-6);
 muscle('cheekLift'+id,x(90),329,77,65,s*2,-12);
 muscle('cheekPuff'+id,x(106),347,66,79,s*10,-2);
 muscle('noseScrunch'+id,x(18),317,42,50,0,-6);
 muscle('noseFlare'+id,x(17),332,34,32,s*4,1);
 muscle('mouthCorner'+id,x(32),377,42,58,s*5,-11);
 muscle('mouthStretch'+id,x(36),378,62,50,s*9,0);
 muscle('upperLip'+id,x(16),370,54,38,0,-5);
 muscle('lowerLip'+id,x(16),393,56,40,0,6);
}
muscle('jawOpen',300,450,154,124,0,27);muscle('jawSide',300,435,150,99,18,0);
muscle('lipPucker',271,377,49,46,9,0);muscle('lipPucker',329,377,49,46,-9,0);
muscle('lipFunnel',273,379,45,43,5,0);muscle('lipFunnel',327,379,45,43,-5,0);
muscle('lipPress',300,374,52,29,0,3);muscle('lipPress',300,393,52,30,0,-3);
function displacement(x,y,p){
 let dx=0,dy=0;for(const m of muscles){const a=p[m.id];if(!a)continue;const w=field(x,y,m.cx,m.cy,m.rx,m.ry)*a;dx+=m.dx*w;dy+=m.dy*w;}
 // A modest head-turn perspective warp, not a 3D head rotation.
 const yaw=p.headYaw;
 dx+=yaw*10*(1-Math.min(1,Math.abs(x-300)/150))*field(x,y,300,285,178,235);
 dy+=p.headPitch*5*field(x,y,300,285,155,205);
 return [dx,dy];
}
// Tapered row topology follows the neutral face outline. Caps are singleton
// vertices (no zero-area triangles); alternating diagonals avoid directional bias.
const profiles=[[85,0],[94,47],[110,83],[129,107],[150,124],[172,130],[194,133],[216,138],[238,141],[260,143],[282,141],[304,137],[326,132],[346,124],[365,112],[383,99],[400,83],[417,63],[432,43],[445,22],[455,0]];
const cols=16, vertices=[], rows=[], triangles=[];
for(let row=0;row<profiles.length;row++){
 const [y,w]=profiles[row],n=w===0?1:cols+1,indices=[];
 for(let i=0;i<n;i++){indices.push(vertices.length/2);vertices.push(300+(n===1?0:(i/cols*2-1)*w),y);}rows.push(indices);
}
for(let r=0;r<rows.length-1;r++){
 const a=rows[r],b=rows[r+1];
 if(a.length===1){for(let j=0;j<cols;j++)triangles.push(a[0],b[j],b[j+1]);}
 else if(b.length===1){for(let j=0;j<cols;j++)triangles.push(a[j],b[0],a[j+1]);}
 else for(let j=0;j<cols;j++){
   if((r+j)%2)triangles.push(a[j],b[j],a[j+1],a[j+1],b[j],b[j+1]);
   else triangles.push(a[j],b[j],b[j+1],a[j],b[j+1],a[j+1]);
 }
}
const boundary=[rows[0][0],...rows.slice(1,-1).map(r=>r[r.length-1]),rows.at(-1)[0],...rows.slice(1,-1).reverse().map(r=>r[0])];
function area(a,b,c,v){const ax=v[2*a],ay=v[2*a+1];return (v[2*b]-ax)*(v[2*c+1]-ay)-(v[2*b+1]-ay)*(v[2*c]-ax);}
const areas=[];for(let i=0;i<triangles.length;i+=3)areas.push(area(triangles[i],triangles[i+1],triangles[i+2],vertices));
function minAreaRatio(v){let ratio=Infinity;for(let i=0;i<triangles.length;i+=3)ratio=Math.min(ratio,area(triangles[i],triangles[i+1],triangles[i+2],v)/areas[i/3]);return ratio;}
function evaluate(input){
 const p=effective(input), delta=new Float32Array(vertices.length),deformed=new Float32Array(vertices.length);
 for(let i=0;i<vertices.length;i+=2){const [dx,dy]=displacement(vertices[i],vertices[i+1],p);delta[i]=dx;delta[i+1]=dy;}
 function fill(gain){for(let i=0;i<vertices.length;i++)deformed[i]=vertices[i]+delta[i]*gain;return minAreaRatio(deformed);}
 let gain=1,ratio=fill(1);
 if(ratio<.20){let lo=0,hi=1;for(let i=0;i<13;i++){const m=(lo+hi)/2;if(fill(m)>=.20)lo=m;else hi=m;}gain=lo;ratio=fill(gain);}
 function point(x,y){const [dx,dy]=displacement(x,y,p);return [x+gain*dx,y+gain*dy];}
 return {p,vertices:deformed,gain,minAreaRatio:ratio,point};
}
const topology={vertices:new Float32Array(vertices),indices:new Uint16Array(triangles),boundary};
return {definitions,specs,neutral,sides,muscles,topology,clamp,sanitize,effective,evaluate,minAreaRatio};
});
