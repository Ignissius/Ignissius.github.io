/* Model coordinates are independent of the camera viewport.
   Head pivots near the neck joint; the torso remains in model/world coordinates. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AnimaScene=api;})(globalThis,function(){
'use strict';
const VIEWPORT={width:600,height:700};
const BODY_BOTTOM=1140;
const HEAD_PIVOT=Object.freeze([300,438]);
function headMatrix(p){
 const yaw=p.headYaw||0,pitch=p.headPitch||0,roll=(p.headRoll||0)*Math.PI/180;
 const cos=Math.cos(roll),sin=Math.sin(roll),sx=1-Math.abs(yaw)*.075,[px,py]=HEAD_PIVOT;
 const a=cos*sx,b=sin*sx,c=-sin,d=cos;
 return [a,b,c,d,px+yaw*12-a*px-c*py,py+pitch*9-b*px-d*py];
}
function mapPoint(m,xy){const [x,y]=xy,[a,b,c,d,e,f]=m;return[a*x+c*y+e,b*x+d*y+f];}
function framing(mode){
 const scale=mode==='upper'?.70:1, x=VIEWPORT.width*(1-scale)/2,y=mode==='upper'?4:0;
 return {matrix:[scale,0,0,scale,x,y],scale,visibleBottom:(VIEWPORT.height-y)/scale};
}
return {VIEWPORT,BODY_BOTTOM,HEAD_PIVOT,headMatrix,mapPoint,framing};
});
