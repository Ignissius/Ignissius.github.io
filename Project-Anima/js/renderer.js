/* Layered original anime illustration. Skin is textured triangle geometry.
   Lids, pupils, brows, nose and lips use the same deformation field as the skin. */
(function(root){
'use strict';
const R=root.AnimaRig,S=root.AnimaScene,W=S.VIEWPORT.width,H=S.VIEWPORT.height;
const clamp=R.clamp,mix=(a,b,t)=>a+(b-a)*t;
function path(ctx,d,fill,stroke,width=1){const p=typeof d==='string'?new Path2D(d):d;if(fill){ctx.fillStyle=fill;ctx.fill(p);}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke(p);}return p;}
function ellipse(ctx,x,y,rx,ry,fill,stroke,width=1){ctx.beginPath();ctx.ellipse(x,y,Math.max(.15,rx),Math.max(.15,ry),0,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}}
function linear(ctx,x1,y1,x2,y2,stops){const g=ctx.createLinearGradient(x1,y1,x2,y2);for(const [v,c] of stops)g.addColorStop(v,c);return g;}
function radial(ctx,x,y,r,stops){const g=ctx.createRadialGradient(x,y,0,x,y,r);for(const [v,c] of stops)g.addColorStop(v,c);return g;}
function curve(points,closed=false){
 const p=new Path2D();if(!points.length)return p;p.moveTo(...points[0]);const n=points.length;
 for(let i=0;i<(closed?n:n-1);i++){
  const a=points[closed?(i+n-1)%n:Math.max(0,i-1)],b=points[i],c=points[(i+1)%n],d=points[closed?(i+2)%n:Math.min(n-1,i+2)];
  p.bezierCurveTo(b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6,c[0]-(d[0]-b[0])/6,c[1]-(d[1]-b[1])/6,...c);
 }if(closed)p.closePath();return p;
}
function polygon(points){const p=new Path2D();p.moveTo(...points[0]);for(const pt of points.slice(1))p.lineTo(...pt);p.closePath();return p;}
function texture(){
 const c=document.createElement('canvas');c.width=W;c.height=H;const ctx=c.getContext('2d');
 ctx.fillStyle=linear(ctx,165,165,428,455,[[0,'#fff0dd'],[.46,'#f3d9ce'],[.76,'#eac6be'],[1,'#cfa4a8']]);ctx.fillRect(0,0,W,H);
 const glows=[
  [265,224,145,'#fff7e388'],[202,326,62,'#d7899770'],[398,326,60,'#d7899758'],
  [301,302,43,'#fff3db65'],[300,333,28,'#df9f9b33'],[300,401,42,'#e7a6ab44'],
  [299,428,46,'#f9dfcf55'],[161,245,65,'#bf87964d'],[437,251,68,'#b7839655'],
  [300,129,130,'#a0809c2a']
 ];
 for(const [x,y,r,c] of glows){ctx.fillStyle=radial(ctx,x,y,r,[[0,c],[1,'#ffffff00']]);ctx.fillRect(x-r,y-r,r*2,r*2);}
 return c;
}
class MeshSurface{
 constructor(){this.tex=texture();this.canvas=document.createElement('canvas');this.canvas.width=W;this.canvas.height=H;this.gl=null;try{this.initGL();}catch(e){this.gl=null;this.canvas=document.createElement('canvas');this.canvas.width=W;this.canvas.height=H;}if(!this.gl)this.fallback=this.canvas.getContext('2d');}
 initGL(){
  const gl=this.canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:true});if(!gl)throw Error('WebGL unavailable');
  const shader=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
  const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec2 pos; attribute vec2 uv; varying vec2 v; void main(){v=uv; gl_Position=vec4(pos.x/300.0-1.0,1.0-pos.y/350.0,0.0,1.0);}'));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision mediump float; varying vec2 v; uniform sampler2D tex; void main(){gl_FragColor=texture2D(tex,v);}'));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  this.pos=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.pos);gl.bufferData(gl.ARRAY_BUFFER,R.topology.vertices,gl.DYNAMIC_DRAW);
  const a=gl.getAttribLocation(program,'pos');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
  const uv=Float32Array.from(R.topology.vertices,(v,i)=>v/(i%2?H:W));gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,uv,gl.STATIC_DRAW);const b=gl.getAttribLocation(program,'uv');gl.enableVertexAttribArray(b);gl.vertexAttribPointer(b,2,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,R.topology.indices,gl.STATIC_DRAW);
  const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,this.tex);gl.uniform1i(gl.getUniformLocation(program,'tex'),0);
  gl.clearColor(0,0,0,0);gl.viewport(0,0,W,H);this.gl=gl;
  this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.gl=null;this.previous=null;this.canvas=document.createElement('canvas');this.canvas.width=W;this.canvas.height=H;this.fallback=this.canvas.getContext('2d');});
 }
 draw(v){if(this.previous&&v.every((value,i)=>Math.abs(value-this.previous[i])<.025))return this.canvas;this.previous=new Float32Array(v);if(this.gl){const gl=this.gl;gl.clear(gl.COLOR_BUFFER_BIT);gl.bindBuffer(gl.ARRAY_BUFFER,this.pos);gl.bufferSubData(gl.ARRAY_BUFFER,0,v);gl.drawElements(gl.TRIANGLES,R.topology.indices.length,gl.UNSIGNED_SHORT,0);}
 else this.draw2D(v);return this.canvas;}
 draw2D(v){
  const c=this.fallback;c.clearRect(0,0,W,H);const n=R.topology.vertices,idx=R.topology.indices;
  const outline=R.topology.boundary.map(i=>[v[i*2],v[i*2+1]]);
  c.save();c.clip(polygon(outline));c.drawImage(this.tex,0,0);
  for(let i=0;i<idx.length;i+=3){
   const ia=idx[i]*2,ib=idx[i+1]*2,ic=idx[i+2]*2;
   const x0=n[ia],y0=n[ia+1],x1=n[ib]-x0,y1=n[ib+1]-y0,x2=n[ic]-x0,y2=n[ic+1]-y0,det=x1*y2-x2*y1;
   const X0=v[ia],Y0=v[ia+1],X1=v[ib]-X0,Y1=v[ib+1]-Y0,X2=v[ic]-X0,Y2=v[ic+1]-Y0;
   const a=(X1*y2-X2*y1)/det,b=(Y1*y2-Y2*y1)/det,d=(X2*x1-X1*x2)/det,e=(Y2*x1-Y1*x2)/det;
   const pts=[[X0,Y0],[v[ib],v[ib+1]],[v[ic],v[ic+1]]],cx=(pts[0][0]+pts[1][0]+pts[2][0])/3,cy=(pts[0][1]+pts[1][1]+pts[2][1])/3;
   // Tiny shared-edge overlap prevents antialiasing pinholes; silhouette clips it.
   c.save();c.clip(polygon(pts.map(([x,y])=>{const len=Math.hypot(x-cx,y-cy)||1;return[x+(x-cx)*1.65/len,y+(y-cy)*1.65/len];})));c.setTransform(a,b,d,e,X0-a*x0-d*y0,Y0-b*x0-e*y0);const sx=Math.max(0,Math.floor(Math.min(n[ia],n[ib],n[ic])-4)),sy=Math.max(0,Math.floor(Math.min(n[ia+1],n[ib+1],n[ic+1])-4)),sw=Math.min(W-sx,Math.ceil(Math.max(n[ia],n[ib],n[ic])+4)-sx),sh=Math.min(H-sy,Math.ceil(Math.max(n[ia+1],n[ib+1],n[ic+1])+4)-sy);c.drawImage(this.tex,sx,sy,sw,sh,sx,sy,sw,sh);c.restore();
  }c.restore();
 }
}
class Renderer{
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d');this.surface=new MeshSurface();this.lastKey='';this.lastResult=null;}
 get backend(){return this.surface.gl?'WebGL':'Canvas 2D';}
 transformHead(p){this.ctx.transform(...S.headMatrix(p));}
 draw(input,options={}){
  const key=JSON.stringify([input,options.mesh,options.weights,options.glasses,options.selected,options.framing]);
  if(key===this.lastKey)return this.lastResult;
  this.lastKey=key;const g=R.evaluate(input),p=g.p,c=this.ctx;
  c.clearRect(0,0,W,H);
  c.fillStyle=linear(c,0,0,W,H,[[0,'#273b48'],[.5,'#182c37'],[1,'#111f2a']]);c.fillRect(0,0,W,H);
  c.fillStyle=radial(c,290,245,310,[[0,'#b0c9d125'],[.7,'#77a4b51a'],[1,'#92b4bd00']]);c.fillRect(0,0,W,H);
  // Camera crops a larger figure; head and stationary torso are separate transforms.
  c.save();c.transform(...S.framing(options.framing).matrix);
  c.save();this.transformHead(p);this.hairBack();c.restore();
  this.neck(g);this.body();
  c.save();this.transformHead(p);
  this.ears();c.drawImage(this.surface.draw(g.vertices),0,0);
  const boundary=R.topology.boundary.map(i=>[g.vertices[i*2],g.vertices[i*2+1]]);
  path(c,polygon(boundary),null,'#ad899566',1.45);
  this.cheeks(g);for(const s of R.sides){this.eye(g,s);this.brow(g,s);}
  this.nose(g);this.mouth(g);
  if(options.glasses)this.glasses();
  this.hairFront();
  if(options.mesh||options.weights)this.debug(g,options);
  c.restore();c.restore();this.lastResult={gain:g.gain,minAreaRatio:g.minAreaRatio,backend:this.backend,vertices:R.topology.vertices.length/2,triangles:R.topology.indices.length/3,pose:R.sanitize(input)};
  return this.lastResult;
 }
 hairBack(){const c=this.ctx;
  path(c,'M 117 296 Q 83 178 125 105 Q 181 13 298 26 Q 413 9 477 112 Q 521 205 477 330 Q 505 437 481 552 Q 454 595 375 582 L 300 492 L 218 582 Q 126 606 94 536 Q 83 454 117 296Z',linear(c,80,40,520,570,[[0,'#d9e7ea'],[.27,'#9bafc0'],[.67,'#627c96'],[1,'#3b4e68']]),'#5a738a',2);
  path(c,'M 137 279 Q 100 399 114 516 Q 129 555 161 563 Q 133 488 169 377Z','#7e94ab');
  path(c,'M 451 280 Q 491 410 461 532 Q 443 560 418 570 Q 460 459 410 348Z','#60768d');
  for(const d of ['M 116 220 Q 97 365 123 512','M 140 319 Q 115 436 144 552','M 471 279 Q 485 425 446 539'])path(c,d,null,'#b7c8d050',1.7);
 }
 neck(g){const c=this.ctx,m=S.headMatrix(g.p);
  const [lx,ly]=S.mapPoint(m,g.point(254,411)),[rx,ry]=S.mapPoint(m,g.point(346,411)),[mx,my]=S.mapPoint(m,g.point(300,437));
  const skin=linear(c,242,408,361,527,[[0,'#deb2ae'],[.47,'#f4d5c4'],[1,'#e9bdb8']]);
  // The head attachment follows the jaw; the collar attachment is fixed to the torso.
  path(c,'M '+lx+' '+ly+' C '+(lx-4)+' '+(ly+37)+' 249 475 248 495 Q 229 518 204 529 L 300 603 L 397 529 Q 361 508 352 493 C 351 470 '+(rx+4)+' '+(ry+33)+' '+rx+' '+ry+' Z',skin,'#bca0a6',1.5);
  path(c,'M '+lx+' '+(ly+10)+' Q '+mx+' '+(my+10)+' '+rx+' '+(ry+10)+' L '+(rx-1)+' '+(ry+43)+' Q 303 490 '+(lx+1)+' '+(ly+43)+' Z','#cd9e9b77');
 }
 body(){const c=this.ctx,bottom=S.BODY_BOTTOM;
  // Coat and shirt geometry deliberately continue well below the 700px portrait.
  path(c,'M -26 '+bottom+' Q -5 858 17 711 Q 25 599 77 553 Q 134 522 237 490 L 300 554 L 363 490 Q 456 522 520 553 Q 575 599 583 711 Q 605 858 626 '+bottom+' Z',linear(c,40,533,530,950,[[0,'#f5f3ed'],[.37,'#e6ebe7'],[.65,'#d5e0e0'],[1,'#94aab6']]),'#a0b1bc',2);
  path(c,'M 300 550 L 347 700 Q 350 868 363 '+bottom+' L 237 '+bottom+' Q 250 868 253 700Z',linear(c,214,520,380,1000,[[0,'#698d91'],[.65,'#365969'],[1,'#29414f']]));
  path(c,'M 232 491 L 175 522 L 216 583 L 177 602 L 258 700 L 300 552Z',linear(c,177,500,291,970,[[0,'#f8f6ef'],[1,'#d5e0e0']]),'#acbbc2',1.5);
  path(c,'M 366 491 L 426 521 L 387 582 L 426 601 L 344 700 L 300 552Z',linear(c,310,510,425,970,[[0,'#f4f3ef'],[1,'#c3d1d6']]),'#acbbc2',1.5);
  path(c,'M 209 511 Q 153 526 162 575 L 181 622 Q 192 638 207 625 L 224 599 M 391 511 Q 449 531 440 576 L 420 608',null,'#47636e',4.5);
  ellipse(c,419,617,12,12,'#71919d','#e3ebe9',3);path(c,'M 432 645 L 479 645 L 475 678 L 432 678Z','#d5e0df','#9fb3bb',1.2);
  path(c,'M 441 654 h29 M 441 661 h21 M 441 668 h25',null,'#90a4ae',1.6);
  path(c,'M 58 685 Q 69 627 104 608 M 536 685 Q 511 630 488 613',null,'#afbec766',2);
  path(c,'M 258 700 Q 251 868 237 '+bottom+' M 344 700 Q 349 868 363 '+bottom,null,'#acbbc2',1.5);
  // Sleeves and pocket seams are part of the virtual torso, even outside the portrait.
  path(c,'M 102 608 Q 104 754 88 901 Q 78 1009 74 1140 M 488 613 Q 496 754 512 901 Q 522 1009 526 1140',null,'#afbec7aa',2);
  path(c,'M 112 800 L 203 800 L 198 879 Q 160 890 120 879 Z M 397 800 L 488 800 L 480 879 Q 440 890 402 879 Z',null,'#acbbc29c',1.5);
  path(c,'M 111 802 L 203 802 M 397 802 L 488 802',null,'#f8f8f0b0',3);
 }
 ears(){const c=this.ctx;for(const s of [-1,1]){
  const x=300+s*139;ellipse(c,x,307,27,40,linear(c,x-20,273,x+15,340,[[0,'#f1d3c4'],[1,'#d9a8aa']]),'#bda0a5',1.5);
  path(c,'M '+(x+s*8)+' 291 Q '+(x-s*12)+' 278 '+(x-s*14)+' 314 Q '+(x-s*8)+' 329 '+x+' 328',null,'#c28f96',2);
  ellipse(c,x+s*3,341,3.8,4.2,'#d7e3de','#9aafb6',1);
 }}
 cheeks(g){const c=this.ctx;for(const {id,s} of R.sides){const [x,y]=g.point(300+s*92,330),amount=g.p['cheekLift'+id];if(amount<=0)continue;const glow=radial(c,x,y,44,[[0,'rgba(221,124,145,'+(amount*.17)+')'],[1,'#df889900']]);ellipse(c,x,y,43,32,glow);}}
 eye(g,{id,s}){
  const c=this.ctx,p=g.p,cx=300+s*70,cy=275,close=p['lidClose'+id],wide=p['lidWide'+id],lower=p['lowerLid'+id],cheek=p['cheekLift'+id];
  const upper=[],bottom=[];
  for(let i=0;i<=18;i++){
   const t=i/18,u=t*2-1,k=Math.sin(Math.PI*t)**.86,x=cx+u*50,base=cy+s*u*1.6,seam=base+k*3;
   const top=base-k*(27+wide*8-2*cheek),lo=base+k*Math.max(5,19-10*lower-7*cheek);
   upper.push(g.point(x,mix(top,seam,close)));bottom.push(g.point(x,mix(lo,seam,close)));
  }
  const silhouette=polygon([...upper,...bottom.slice().reverse()]);
  const [ix,iy]=g.point(cx+p['eyeX'+id]*15,cy+p['eyeY'+id]*13);
  if(close<.994){
   path(c,silhouette,linear(c,0,cy-24,0,cy+20,[[0,'#c9c4d2'],[.42,'#fff7f0'],[1,'#e9d8d2']]));
   c.save();c.clip(silhouette);
   ellipse(c,ix,iy,21.5,28,linear(c,ix,iy-27,ix+4,iy+27,[[0,'#2d405d'],[.32,'#476985'],[.65,'#76a8b7'],[.86,'#b0d1d4'],[1,'#577996']]),'#3a526e',1.7);
   // Subtle radial iris striations and shaded limbus, independent of eyelid aperture.
   for(let j=0;j<20;j++){const a=j*Math.PI/10,rx=Math.cos(a),ry=Math.sin(a);path(c,'M '+(ix+rx*12)+' '+(iy+ry*16)+' L '+(ix+rx*19)+' '+(iy+ry*25),null,j%2?'#b9dbe05a':'#253d5b55',.85);}
   ellipse(c,ix,iy+1,9.5,17,'#24364d');ellipse(c,ix-7,iy-12,7,9,'#fffdf7');ellipse(c,ix+8,iy+10,3.5,4,'#e4f4f3c9');
   path(c,curve(upper),null,'#65577136',7);c.restore();
   path(c,curve(bottom),null,'#926b795e',1.2);
  }
  path(c,curve(upper),null,'#414057',close>.95?2.45:3.05);
  // Upper lashes are anchored to the outer lid, follow the closure curve.
  const j=s>0?16:2,[ax,ay]=upper[j];path(c,'M '+ax+' '+ay+' Q '+(ax+s*5)+' '+(ay-1)+' '+(ax+s*10)+' '+(ay-6),null,'#46445b',2.2);
  const fold=upper.map(([x,y],i)=>[x,y-6*Math.sin(Math.PI*i/(upper.length-1))*(1-close*.6)]);
  path(c,curve(fold),null,'#996f8255',1.05);
 }
 brow(g,{id,s}){
  const c=this.ctx,p=g.p,pts=[],top=[],bottom=[];
  for(let i=0;i<=12;i++){
   const t=i/12,u=t*2-1,inner=(1-s*u)/2,x=300+s*70+u*44;
   const y=235-9*Math.sin(Math.PI*t)-4*(p['browInner'+id]*inner+p['browOuter'+id]*(1-inner))+p['browPinch'+id]*3*inner;
   const [px,py]=g.point(x,y),thick=1+3.1*Math.sin(Math.PI*t)**.6;
   pts.push([px,py]);top.push([px,py-thick*.62]);bottom.push([px,py+thick*.60]);
  }
  path(c,polygon([...top,...bottom.reverse()]),'#596c85db');path(c,curve(pts),null,'#71889b7a',.7);
 }
 nose(g){
  const c=this.ctx,p=g.p,map=g.point;const points=[[304,282],[303,300],[297,316],[291,325],[296,329],[307,327]];
  path(c,curve(points.map(a=>map(...a))),null,'#bd8e94a0',1.55);
  for(const {id,s} of R.sides){
   const [x,y]=map(300+s*8,331),f=p['noseFlare'+id];ellipse(c,x+s*f*1.2,y,2.4+f*1.4,1.05+f*.4,'#aa7e886b');
   const sc=p['noseScrunch'+id];if(sc>.2){const [a,b]=map(300+s*17,316);path(c,'M '+(a-s*7)+' '+(b+1)+' Q '+a+' '+(b-3)+' '+(a+s*6)+' '+(b-1),null,'rgba(164,104,121,'+(sc*.35)+')',1.2);}
  }
 }
 mouth(g){
  const c=this.ctx,p=g.p,map=g.point,upper=[],lower=[],outerTop=[],outerBottom=[],narrow=clamp(1-p.lipPucker*.45-p.lipFunnel*.30,.38,1),jaw=p.jawOpen,seal=1-p.lipPress*.82;
  for(let i=0;i<=26;i++){
   const t=i/26,u=t*2-1,k=Math.sin(Math.PI*t)**.9,id=u<0?'Right':'Left',side=u<0?-1:1;
   const x=300+u*(31*narrow+6*p['mouthStretch'+id]+7*Math.max(0,p['mouthCorner'+id]))+jaw*p.jawSide*2*k;
   const corner=-9*p['mouthCorner'+id]*Math.abs(u)**1.4;
   const center=377+corner+k*(1.6+3*p.lipPucker+3*jaw);
   const upperGap=k*seal*(.5+3*p.lipFunnel+4*p['upperLip'+id]+jaw*1.5);
   const lowerGap=k*seal*(.5+jaw*29+6*p.lipFunnel+4*p['lowerLip'+id]);
   const a=center-upperGap,b=center+lowerGap;
   upper.push(map(x,a));lower.push(map(x+jaw*p.jawSide*6*k,b));
   const cupid=1+.8*Math.cos(u*Math.PI*2);
   outerTop.push(map(x,a-k*(2.5+cupid+1.6*p.lipPucker)*(1-p.lipPress*.4)));
   outerBottom.push(map(x+jaw*p.jawSide*6*k,b+k*(3.3+2*p.lipPucker)*(1-p.lipPress*.5)));
  }
  const opening=polygon([...upper,...lower.slice().reverse()]);const gap=jaw*29+9*p.lipFunnel+4*(p.upperLipLeft+p.upperLipRight+p.lowerLipLeft+p.lowerLipRight)/2;
  path(c,polygon([...outerTop,...upper.slice().reverse()]),linear(c,270,367,315,383,[[0,'#dca5a5a0'],[1,'#bb7f8ba8']]));
  path(c,polygon([...lower,...outerBottom.slice().reverse()]),linear(c,300,378,300,414,[[0,'#d99ca7b5'],[1,'#f1c1b96e']]));
  if(gap*seal>1.3){path(c,opening,linear(c,300,369,300,425,[[0,'#603746'],[1,'#925362']]),'#a8737e',.9);
   c.save();c.clip(opening);
   const teeth=upper.map(([x,y],i)=>[x,y+(2+Math.min(5,jaw*14))*Math.sin(Math.PI*i/(upper.length-1))]);
   path(c,polygon([...upper,...teeth.reverse()]),'#f8e9dc');
   const [tx,ty]=map(300+jaw*p.jawSide*5,380+jaw*26+p.lipFunnel*7);ellipse(c,tx,ty,Math.max(7,22*narrow),3+jaw*5,'#c47c8d');c.restore();
  }
  path(c,curve(upper),null,'#965e6c',1.45);
  if(gap*seal>2)path(c,curve(lower),null,'#a66e7c99',.95);
  const highlight=outerBottom.slice(8,19).map(([x,y])=>[x,y-1.9]);path(c,curve(highlight),null,'#fff3e483',1.15);
 }
 glasses(){const c=this.ctx;c.globalAlpha=.68;path(c,'M 169 259 Q 195 240 233 241 Q 267 241 287 257 Q 289 301 265 310 Q 222 322 192 307 Q 173 293 169 259Z M 431 259 Q 405 240 367 241 Q 333 241 313 257 Q 311 301 335 310 Q 378 322 408 307 Q 427 293 431 259Z M 287 262 Q 300 255 313 262 M 169 260 L 151 253 M 431 260 L 449 253',null,'#8299a7',2.3);c.globalAlpha=1;}
 hairFront(){const c=this.ctx;
  const hair=linear(c,115,40,455,282,[[0,'#f0efea'],[.28,'#dae5e8'],[.61,'#a7bfd0'],[1,'#879eb6']]);
  path(c,'M 152 255 Q 104 212 128 133 Q 157 45 259 36 Q 317 21 385 56 Q 477 78 477 180 Q 473 229 439 253 Q 427 210 403 183 Q 388 204 365 211 Q 381 171 375 140 Q 351 185 315 205 Q 328 158 309 122 Q 287 172 230 213 Q 249 173 237 143 Q 212 202 172 236 Q 162 249 152 255Z',hair,'#8ba3b9',1.7);
  path(c,'M 135 174 Q 146 84 228 54 Q 186 90 184 151 Q 180 199 154 244 Q 117 333 159 406 Q 133 437 123 403 Q 101 325 135 174Z',linear(c,126,79,177,427,[[0,'#dce7e9'],[.56,'#9db5c9'],[1,'#6a859e']]),'#819ab2',1.5);
  path(c,'M 394 81 Q 470 111 469 193 Q 467 242 452 277 Q 446 350 443 421 Q 430 444 414 421 Q 429 359 414 294 Q 440 247 417 185 Q 409 132 394 81Z',linear(c,408,89,469,430,[[0,'#d7e4ea'],[.6,'#a1b9cc'],[1,'#6c86a0']]),'#8099b2',1.5);
  const shine=linear(c,158,70,417,220,[[0,'#fff8e75a'],[.5,'#f6fcfc82'],[1,'#d7e6ea18']]);
  path(c,'M 164 131 Q 201 78 263 64 Q 216 92 198 127 Q 185 138 164 131Z',shine);
  path(c,'M 259 77 Q 288 55 317 54 Q 305 68 293 90 Q 278 89 259 77Z',shine);
  path(c,'M 337 71 Q 374 71 397 100 Q 375 93 367 101 Q 349 88 337 71Z',shine);
  for(const d of ['M 174 124 Q 212 58 288 55 Q 247 88 228 129','M 280 51 Q 336 50 364 94 Q 364 125 348 151','M 317 53 Q 302 97 282 135 Q 267 155 250 169','M 410 105 Q 446 157 432 201','M 144 197 Q 115 289 143 363','M 443 285 Q 458 336 434 405','M 186 82 Q 116 175 161 214'])path(c,d,null,'#ebf3f4aa',1.8);
  for(const d of ['M 241 63 Q 204 114 201 165','M 301 62 Q 326 105 317 147','M 377 74 Q 393 119 380 160','M 129 307 Q 115 357 138 390'])path(c,d,null,'#6d879e55',1.05);
 }
 debug(g,options){
  const c=this.ctx,v=g.vertices,idx=R.topology.indices;
  if(options.weights&&options.selected){for(const m of R.muscles.filter(m=>m.id===options.selected)){
   const [x,y]=g.point(m.cx,m.cy);c.save();c.translate(x,y);c.scale(1,m.ry/m.rx);c.fillStyle=radial(c,0,0,m.rx,[[0,'#ffb05688'],[.7,'#ffb05633'],[1,'#ffb05600']]);ellipse(c,0,0,m.rx,m.rx,c.fillStyle);c.restore();ellipse(c,x,y,m.rx,m.ry,null,'#ffc980aa',1);ellipse(c,x,y,3,3,'#ffd397');}}
  if(options.mesh){c.beginPath();for(let i=0;i<idx.length;i+=3){const a=idx[i]*2,b=idx[i+1]*2,d=idx[i+2]*2;c.moveTo(v[a],v[a+1]);c.lineTo(v[b],v[b+1]);c.lineTo(v[d],v[d+1]);c.closePath();}c.strokeStyle='#69f2de8a';c.lineWidth=.68;c.stroke();c.fillStyle='#b9ffef';for(let i=0;i<v.length;i+=2){c.beginPath();c.arc(v[i],v[i+1],1.45,0,Math.PI*2);c.fill();}}
 }
}
root.AnimaRenderer=Renderer;
})(globalThis);
