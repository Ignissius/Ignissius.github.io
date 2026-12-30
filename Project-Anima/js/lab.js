(function(){
'use strict';
const R=globalThis.AnimaRig,M=globalThis.AnimaMotor;
const $=id=>document.getElementById(id),motor=new M.Motor(),renderer=new AnimaRenderer($('canvas'));
const groups=[...new Set(R.definitions.map(d=>d.group))];
let group=groups[0],selected='browInnerRight',controls=new Map(),lastRunning=false,lastUI=0,lastStatus=0;
function message(text,error=false){$('log').textContent=text;$('log').classList.toggle('error',error);}
function selectChannel(id){selected=id;for(const e of $('controls').querySelectorAll('.channel'))e.classList.toggle('selected',e.dataset.keys.split(',').includes(id));}
function range(d){
 const label=document.createElement('label');label.className='range-wrap';
 const head=document.createElement('span');head.className='range-head';
 const caption=document.createElement('span');caption.textContent=d.side?(d.side==='Right'?'R · Bild links':'L · Bild rechts'):'Wert';
 const out=document.createElement('output');out.textContent=Math.round(motor.base[d.id]);head.append(caption,out);
 const input=document.createElement('input');input.type='range';input.min=d.min;input.max=d.max;input.value=motor.base[d.id];input.step='1';
 input.id='param-'+d.id;input.setAttribute('aria-label',d.label+(d.side?' '+(d.side==='Right'?'rechts':'links'):''));
 label.append(head,input);controls.set(d.id,{input,out});
 const choose=()=>selectChannel(d.id);input.addEventListener('focus',choose);input.addEventListener('pointerdown',choose);
 input.addEventListener('input',()=>{
  const values={[d.id]:Number(input.value)};if($('linked').checked&&d.side){const other=d.id.replace(/Left$|Right$/,d.side==='Left'?'Right':'Left');if(R.specs[other])values[other]=values[d.id];}
  const wasRunning=motor.running;motor.manual(values);lastRunning=false;if(wasRunning)message('Manuelle Steuerung.');choose();syncControls();
 });return label;
}
function renderGroup(){
 controls=new Map();$('controls').replaceChildren();$('regionLabel').textContent=group;
 const list=R.definitions.filter(d=>d.group===group),done=new Set();
 for(const d of list){if(done.has(d.id))continue;const block=document.createElement('div');block.className='channel';
  const heading=document.createElement('span');heading.className='channel-title';heading.textContent=d.label;block.append(heading);
  const items=d.side?list.filter(k=>k.label===d.label).sort((a,b)=>a.side==='Right'?-1:1):[d],row=document.createElement('div');if(items.length>1)row.className='pair';
  for(const item of items){row.append(range(item));done.add(item.id);}block.dataset.keys=items.map(x=>x.id).join(',');block.append(row);$('controls').append(block);
 }
 for(const b of $('groups').children){const active=b.textContent===group;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));}
 if(!list.some(d=>d.id===selected))selected=list[0].id;selectChannel(selected);
}
for(const label of groups){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{group=label;renderGroup();};$('groups').append(b);}
function syncControls(){for(const [id,{input,out}] of controls){const val=Math.round(motor.base[id]);if(Number(input.value)!==val)input.value=val;if(out.textContent!==String(val))out.textContent=val;}}
function both(key,v){return {[key+'Right']:v,[key+'Left']:v};}
function pose(set,ms=550,text=''){return{set:{...R.neutral,...set},ms,text};}
const presets={
 blink:[{blink:true,ms:190}],
 wink:[pose({lidCloseRight:98,mouthCornerRight:42,cheekLiftRight:30,headRoll:-3},350,'') ,{set:{lidCloseRight:0},ms:190}],
 smile:[pose({...both('mouthCorner',65),...both('cheekLift',56),...both('lowerLid',23),...both('browOuter',10),jawOpen:8},620)],
 skeptical:[pose({browInnerLeft:30,browOuterLeft:75,browInnerRight:-28,browPinchRight:42,lidCloseRight:26,lowerLidRight:14,mouthCornerRight:-23,mouthCornerLeft:19,eyeXLeft:-12,eyeXRight:-12,headRoll:6},650)],
 surprised:[pose({...both('browInner',70),...both('browOuter',58),...both('lidWide',72),jawOpen:42,lipFunnel:38,headPitch:-16},460)],
 sad:[pose({...both('browInner',63),...both('browOuter',-30),...both('lidClose',19),...both('mouthCorner',-58),...both('lowerLid',14),headPitch:14},720)],
 asym:[pose({mouthCornerLeft:78,cheekLiftLeft:74,lowerLidLeft:25,browOuterLeft:28,headRoll:2},720)],
 speak:[pose({},220,'Stummer Artikulationstest: Hallo'),{set:{jawOpen:58,lipFunnel:0,lipPress:0},ms:240},{set:{jawOpen:27,lipPucker:10},ms:160},{set:{jawOpen:40,lipFunnel:78},ms:240},{set:{jawOpen:0,lipPucker:0,lipFunnel:0,...both('mouthCorner',21)},ms:220,text:''}],
 reset:[pose({},450,'')],
 demo:[pose({},360,''),
  {set:{...both('eyeX',-18),...both('eyeY',-5),headYaw:-14},ms:380},
  {blink:true,ms:185},
  pose({browOuterLeft:55,browInnerLeft:20,browInnerRight:-22,browPinchRight:30,lidCloseRight:20,mouthCornerLeft:22,headRoll:6,...both('eyeX',5)},650),
  {set:{},ms:100,text:'Moment …'},
  {set:{...both('eyeY',9),...both('eyeX',-16)},ms:450},
  {blink:true,ms:190},
  pose({...both('mouthCorner',63),...both('cheekLift',67),...both('lowerLid',24),jawOpen:11,headRoll:-3},800,''),
  {set:{mouthCornerLeft:74,cheekLiftLeft:78},ms:600},
  {set:{lidCloseLeft:97},ms:160},
  {set:{lidCloseLeft:0},ms:190},
  pose({...both('browInner',8),...both('mouthCorner',18),headRoll:1},700,''),
  pose({},1200,'')]
};
function start(steps,label){try{const count=motor.run(steps,label,performance.now());lastRunning=true;message(label+' · '+count+' Schritte');return true;}catch(e){message(e.message,true);return false;}}
// Pause-only steps carry optional text, not an empty set.
presets.demo[4]={text:'Moment …',ms:240};
for(const [id,label] of [['blink','Blinzeln'],['wink','Zwinkern'],['smile','Lächeln'],['skeptical','Skeptisch'],['surprised','Überrascht'],['sad','Traurig'],['asym','Halbes Lächeln'],['speak','Artikulation']]){
 const b=document.createElement('button');b.textContent=label;b.id='test-'+id;b.onclick=()=>start(presets[id],label);$('presets').append(b);
}
$('demo').onclick=()=>start(presets.demo,'Mimik-Demo');$('reset').onclick=()=>start(presets.reset,'Neutral');$('run').onclick=()=>{try{start(JSON.parse($('command').value),'JSON-Sequenz');}catch(e){message('JSON-Fehler: '+e.message,true);}};
$('stop').onclick=()=>{motor.cancel();lastRunning=false;message('Bewegung angehalten.');};
$('reflex').onchange=()=>motor.setReflex($('reflex').checked,performance.now());$('idle').onchange=()=>motor.setIdle($('idle').checked,performance.now());
$('export').onclick=async()=>{const data=JSON.stringify(motor.snapshot(performance.now()),null,2);try{await navigator.clipboard.writeText(data);message('Zustand kopiert.');}catch{$('command').value=JSON.stringify([{set:motor.base,ms:350}],null,2);message('Pose als JSON-Befehl eingesetzt.');}};
$('paramList').textContent=R.definitions.map(d=>d.id+' ('+d.min+' … '+d.max+')').join(' · ');
renderGroup();motor.setReflex($('reflex').checked,performance.now());
function frame(now){
 const rendered=renderer.draw(motor.tick(now),{mesh:$('mesh').checked,weights:$('weights').checked,glasses:$('glasses').checked,framing:$('framing').value,selected});
 if(now-lastUI>=42){syncControls();lastUI=now;}
 if(now-lastStatus>=90&&rendered){
  $('dialogue').textContent=motor.dialogue;$('mode').textContent=motor.label;$('blinkAge').textContent=motor.lastBlink===null?'—':Math.floor(Math.max(0,now-motor.lastBlink)/1000)+' s';
  $('backend').textContent=rendered.backend+' · textured mesh';
  $('meshStat').textContent=rendered.vertices+' P / '+rendered.triangles+' D';
  $('integrity').textContent=rendered.gain<.999?'Begrenzt '+Math.round(rendered.gain*100)+' %':'Stabil';
  $('integrity').classList.toggle('warn',rendered.gain<.999);lastStatus=now;
 }
 if(lastRunning&&!motor.running){message('Bewegung abgeschlossen.');lastRunning=false;}
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// Local inspection API for automated tests and future controller integration.
globalThis.animaLab=Object.freeze({
 run:(commands,label='Controller')=>start(commands,label),stop:()=>motor.cancel(),
 setPose:values=>{motor.manual(values);syncControls();},snapshot:()=>motor.snapshot(performance.now()),
 meshStats:()=>renderer.lastResult,definitions:R.definitions
});
})();
