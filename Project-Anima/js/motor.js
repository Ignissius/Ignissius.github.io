/* Time-based motor commands, independent blink/reflex layer and optional idle motion. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./rig.js'):root.AnimaRig);if(typeof module==='object'&&module.exports)module.exports=api;else root.AnimaMotor=api;})(globalThis,function(R){
'use strict';
const clamp=R.clamp,smooth=t=>t*t*t*(t*(t*6-15)+10);
const legacy={
 gazeX:v=>({eyeXLeft:v,eyeXRight:v}),gazeY:v=>({eyeYLeft:v,eyeYRight:v}),
 lidLeft:v=>({lidCloseRight:100-v}),lidRight:v=>({lidCloseLeft:100-v}),
 browLeft:v=>({browInnerRight:v,browOuterRight:v}),browRight:v=>({browInnerLeft:v,browOuterLeft:v}),
 jaw:v=>({jawOpen:v}),smile:v=>({mouthCornerLeft:v,mouthCornerRight:v}),
 round:v=>({lipPucker:v}),tilt:v=>({headRoll:v}),yaw:v=>({headYaw:v}),pitch:v=>({headPitch:v})
};
function validate(raw){
 if(!Array.isArray(raw)||raw.length<1||raw.length>40)throw Error('Erwartet: Liste mit 1–40 Schritten.');
 return raw.map((step,i)=>{
  if(!step||typeof step!=='object'||Array.isArray(step))throw Error('Schritt '+(i+1)+': Objekt erwartet.');
  if(Object.keys(step).some(k=>!['set','blink','ms','text'].includes(k)))throw Error('Unbekanntes Feld in Schritt '+(i+1)+'.');
  const ms=step.ms??350;if(!Number.isFinite(ms)||ms<50||ms>8000)throw Error('Dauer: 50–8000 ms, Schritt '+(i+1)+'.');
  if('blink'in step&&step.blink!==true)throw Error('blink muss true sein.');
  if(step.blink&&step.set)throw Error('Blinzeln und set getrennt angeben.');
  if(step.blink&&ms<100)throw Error('Blinzeln mindestens 100 ms.');
  if('text'in step&&typeof step.text!=='string')throw Error('text muss eine Zeichenkette sein.');
  const set={};
  if('set'in step){
   if(!step.set||typeof step.set!=='object'||Array.isArray(step.set))throw Error('set muss ein Objekt sein.');
   for(const [k,v] of Object.entries(step.set)){
    if(!Number.isFinite(v))throw Error('Ungültiger Wert: '+k);
    const old=Object.hasOwn(legacy,k)?legacy[k]:null;
    if(old&&((k.startsWith('lid')||k==='round'||k==='jaw')?v<0||v>100:k==='tilt'?v< -16||v>16:v< -100||v>100))throw Error('Ungültiger Altwert: '+k);
    const values=old?old(v):{[k]:v};
    for(const [id,val] of Object.entries(values)){
     const d=Object.hasOwn(R.specs,id)?R.specs[id]:null;
     if(!d||val<d.min||val>d.max)throw Error('Ungültiger Parameter oder Wert: '+k);
     if(Object.hasOwn(set,id))throw Error('Doppelt gesetzter Zielkanal: '+id);
     set[id]=val;
    }
   }
  }
  if(!step.blink&&!Object.keys(set).length&&!('text'in step))throw Error('Leerer Schritt '+(i+1)+'.');
  return {set,ms,blink:step.blink===true,text:step.text?.slice(0,240)};
 });
}
function blinkEnvelope(t){if(t<=0||t>=1)return 0;return t<.44?smooth(t/.44):t<.56?1:1-smooth((t-.56)/.44);}
class Motor{
 constructor(random=Math.random){this.random=random;this.base={...R.neutral};this.queue=[];this.step=null;this.running=false;this.label='Bereit';this.dialogue='';this.lastBlink=null;this.wasClosed=false;this.reflex=false;this.idle=false;this.nextBlink=Infinity;this.localBlink=null;this.nextGaze=Infinity;this.idleGaze={x:0,y:0,fromX:0,fromY:0,targetX:0,targetY:0,start:0};this.lastPose={...this.base};}
 setReflex(on,now){this.reflex=!!on;if(on)this.nextBlink=now+1800+this.random()*2200;else{this.nextBlink=Infinity;this.localBlink=null;}}
 setIdle(on,now){this.idle=!!on;this.nextGaze=on?now+1500:Infinity;if(!on)this.idleGaze={x:0,y:0,fromX:0,fromY:0,targetX:0,targetY:0,start:now};}
 cancel(){this.queue=[];this.step=null;this.running=false;this.label='Bereit';}
 manual(values){this.cancel();this.base=R.sanitize({...this.base,...values});}
 run(raw,label,now){const steps=validate(raw);this.cancel();this.queue=steps;this.running=true;this.label=label;this.advance(now);return steps.length;}
 advance(now){const step=this.queue.shift();if(!step){this.step=null;this.running=false;this.label='Bereit';return;}
  if(step.text!==undefined)this.dialogue=step.text;
  this.step={...step,start:now,from:{...this.base},to:{...this.base,...step.set}};
 }
 tick(now){
  // Catch up across completed steps without frame-rate dependent duration drift.
  let explicitBlink=0;while(this.step){
   const s=this.step,t=clamp((now-s.start)/s.ms,0,1);
   if(s.blink)explicitBlink=blinkEnvelope(t);else for(const id of Object.keys(this.base))this.base[id]=s.from[id]+(s.to[id]-s.from[id])*smooth(t);
   if(t<1)break;
   if(s.blink)this.lastBlink=s.start+s.ms*.5;
   this.advance(s.start+s.ms);explicitBlink=0;
  }
  // Reflex is layered on the commanded lids; it never interrupts mouth/head sequences.
  if(this.reflex&&now>=this.nextBlink&&!this.localBlink&&!(this.step&&this.step.blink)){
   this.localBlink={start:now,duration:165+this.random()*55};this.nextBlink=now+2700+this.random()*3200;
  }
  let reflexBlink=0;if(this.localBlink){const b=this.localBlink,t=(now-b.start)/b.duration;if(t>=1){this.lastBlink=b.start+b.duration*.5;this.localBlink=null;}else reflexBlink=blinkEnvelope(t);}
  const pose={...this.base};const closure=Math.max(explicitBlink,reflexBlink)*100;
  for(const s of ['Left','Right'])pose['lidClose'+s]=Math.max(pose['lidClose'+s],closure);
  const closed=pose.lidCloseLeft>94&&pose.lidCloseRight>94;if(closed&&!this.wasClosed)this.lastBlink=now;this.wasClosed=closed;
  if(this.idle&&!this.running){
   const g=this.idleGaze,t=clamp((now-g.start)/360,0,1);g.x=g.fromX+(g.targetX-g.fromX)*smooth(t);g.y=g.fromY+(g.targetY-g.fromY)*smooth(t);
   if(now>=this.nextGaze){g.fromX=g.x;g.fromY=g.y;g.targetX=(this.random()-.5)*8;g.targetY=(this.random()-.5)*5;g.start=now;this.nextGaze=now+1800+this.random()*2500;}
   for(const s of ['Left','Right']){pose['eyeX'+s]+=g.x;pose['eyeY'+s]+=g.y;}
   pose.headRoll+=Math.sin(now/2450)*.24;pose.headPitch+=Math.sin(now/2000)*.9;
  }
  this.lastPose=R.sanitize(pose);return this.lastPose;
 }
 snapshot(now){return{version:'0.2.1',pose:{...this.base},renderedPose:{...this.lastPose},lastBlinkSeconds:this.lastBlink===null?null:Math.max(0,(now-this.lastBlink)/1000),running:this.running,reflex:this.reflex,idle:this.idle};}
}
return {Motor,validate,blinkEnvelope};
});
