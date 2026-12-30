// The mixer: the rack's right-hand drawer.
// - speakers: one choice for every unit
// - inputs: one strip per mic plugged in, each with a job (voice, instrument or off), a level and a meter
// - units: one strip per unit making sound, with a level, a mute and a meter
// - record: records everything you hear from the rack, and keeps the takes
// Settings go through rack-mic.js, so every unit follows them. The units still play straight to the speakers;
// the recorder takes a copy of each one, so recording adds no delay to what you hear.
(()=>{
const R=window.rackMic;if(!R)return;
const $=id=>document.getElementById(id);
const drawer=$('mixer'),btn=$('mixbtn');
const nameOf=u=>document.querySelector(`.unit[data-id="${u}"]`)?.getAttribute('aria-label')||u.replace(/-/g,' ');
// practice units (key finder, pitch map) are for learning: their drones and example songs stay out of takes
const recorded=u=>document.querySelector(`.unit[data-id="${u}"]`)?.dataset.group!=='practice';
const cleanLabel=l=>(l||'').replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)/i,'').replace(/[<>&]/g,'');
let open=false;

// Meters move like the mic channel's: 24 blocks that rise fast, glide down slowly (20 dB a second), a peak
// block that holds before it falls, and the screen only changes when a block actually moves. No strobing.
const CELLS=24,FLOOR=-48,toDb=p=>p>0?Math.max(-90,20*Math.log10(p)):-90,frac=d=>Math.max(0,Math.min(1,(d-FLOOR)/-FLOOR));
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const meterHtml=`<div class="mtr" aria-hidden="true">${'<i></i>'.repeat(CELLS)}</div>`;
function ballistics(s,inst,now,dt){
  const fall=reduce.matches?10:20;
  s.bar=inst>s.bar?s.bar+(inst-s.bar)*Math.min(1,dt/.05):Math.max(inst,s.bar-fall*dt);
  if(inst>=s.pk){s.pk=inst;s.pkT=now}else if(now-s.pkT>1500)s.pk=Math.max(s.bar,s.pk-12*dt);
}
function drawMeter(el,s){
  if(!el)return;
  const k=Math.round(frac(s.bar)*CELLS),h=Math.min(CELLS,Math.round(frac(s.pk)*CELLS)),key=k+'/'+h;
  if(el._key===key)return;el._key=key;
  [...el.children].forEach((c,i)=>{c.className=i<k?'l':(i===h-1&&h>k?'pk':'')});
}
const newMeter=()=>({bar:-90,pk:-90,pkT:0,inst:-90});

function setOpen(v){
  open=v;drawer.hidden=!v;btn.classList.toggle('on',v);btn.setAttribute('aria-expanded',v);
  document.querySelector('.rack').classList.toggle('mixing',v);
  try{localStorage.setItem('music-rack-mixer-open',v?'1':'')}catch(e){}
  if(v){renderOutputs();renderInputs();R.ask();renderUnits()}else stopInputMeters();
}
btn.onclick=()=>setOpen(!open);
$('mxclose').onclick=()=>setOpen(false);
// it stays open or closed the way you left it

/* ---------- speakers ---------- */
async function renderOutputs(){
  const sel=$('mxout'),cfg=R.config();let ds=[];
  try{ds=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audiooutput'&&d.deviceId!=='default'&&d.deviceId!=='communications')}catch(e){}
  sel.innerHTML='<option value="">default speakers</option>'+ds.map(d=>`<option value="${d.deviceId}">${cleanLabel(d.label)||'speakers'}</option>`).join('');
  sel.value=ds.some(d=>d.deviceId===cfg.output)?cfg.output:'';
  sel.closest('section').hidden=!('setSinkId' in AudioContext.prototype);
}
$('mxout').onchange=e=>R.update(c=>{c.output=e.target.value});

/* ---------- inputs ---------- */
let meters=[],mctx=null,raf=0,mics=[],showVirtual=false;
// apps like Zoom, Teams and BlackHole add pretend mics that carry other apps' sound, not a real mic. They're hidden
// unless you ask for them (or one already has a job)
const VIRTUAL=/virtual|zoomaudio|zoom audio|teams|blackhole|soundflower|loopback|krisp|aggregate|multi-output|obs |vb-audio|voicemeeter|camo/i;
async function renderInputs(){
  try{mics=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.deviceId&&d.deviceId!=='default'&&d.deviceId!=='communications')}catch(e){mics=[]}
  const named=mics.some(d=>d.label);
  $('mxallow').hidden=named;
  const cfg=R.config(),box=$('mxins');
  if(!named){box.innerHTML='';$('mxvirt').hidden=true;return}
  const virt=mics.filter(d=>VIRTUAL.test(d.label)&&!cfg.roles[d.deviceId]);
  $('mxvirt').hidden=!virt.length;
  $('mxvirt').textContent=showVirtual?'hide app mics':`show ${virt.length} app mic${virt.length>1?'s':''} (zoom and the like)`;
  if(!showVirtual)mics=mics.filter(d=>!virt.includes(d));
  box.innerHTML=mics.map(d=>{
    const role=cfg.roles[d.deviceId]?.role||'off',g=Math.round((cfg.inGain[d.deviceId]??1)*100);
    return `<div class="ch${role==='off'?' off':''}" data-id="${d.deviceId}">
      <span class="cn" title="${cleanLabel(d.label)}">${cleanLabel(d.label)}</span>
      <span class="seg" role="group" aria-label="what this mic is for">${[['voice','voice'],['instrument','instr'],['off','off']].map(([r,t])=>`<button data-role="${r}" class="${r===role?'on':''}" aria-pressed="${r===role}">${t}</button>`).join('')}</span>
      <div class="lv"><input type="range" min="0" max="200" step="1" value="${g}" aria-label="${cleanLabel(d.label)} level"><span class="val">${g}%</span></div>
      ${meterHtml}</div>`}).join('');
  // nothing picked for a job means auto: a USB mic if one's plugged in, otherwise the computer's own
  const v=R.micFor('voice'),i=Object.keys(cfg.roles).find(k=>cfg.roles[k].role==='instrument');
  $('mxinNote').innerHTML=`each mic does one job. <b>voice</b>: mic channel, pitch map, vocoder. <b>instr</b>: instruments, key finder.`+
    (!v?' no voice mic picked: units use a USB mic if one is plugged in.':'')+(!i?' no instrument mic: it uses the voice mic.':'');
  startInputMeters();
}
$('mxins').addEventListener('click',e=>{
  const b=e.target.closest('[data-role]');if(!b)return;
  const ch=b.closest('.ch'),id=ch.dataset.id,label=ch.querySelector('.cn').textContent,role=b.dataset.role;
  if(role==='off')R.update(c=>{delete c.roles[id]});else R.setMicFor(role,id,label);
  renderInputs();
});
$('mxins').addEventListener('input',e=>{
  if(e.target.type!=='range')return;const ch=e.target.closest('.ch'),v=+e.target.value;
  ch.querySelector('.val').textContent=v+'%';R.update(c=>{c.inGain[ch.dataset.id]=v/100});
});
$('mxvirt').onclick=()=>{showVirtual=!showVirtual;renderInputs()};
$('mxallow').onclick=async()=>{try{const s=await navigator.mediaDevices.getUserMedia({audio:true});s.getTracks().forEach(t=>t.stop())}catch(e){}renderInputs();renderOutputs()};
navigator.mediaDevices?.addEventListener?.('devicechange',()=>{if(open){renderInputs();renderOutputs()}});

// while the drawer is open, every mic gets a meter, so you can tell which is which: tap it, see it move
async function startInputMeters(){
  stopInputMeters();
  mctx=new AudioContext();
  for(const d of mics){
    try{
      const s=await navigator.mediaDevices.getUserMedia({audio:{deviceId:{exact:d.deviceId},echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
      if(!mctx){s.getTracks().forEach(t=>t.stop());return}
      const an=mctx.createAnalyser();an.fftSize=512;mctx.createMediaStreamSource(s).connect(an);
      meters.push({id:d.deviceId,s,an,buf:new Float32Array(512),m:newMeter()});
    }catch(e){}
  }
  let last=performance.now();
  const tick=now=>{
    const dt=Math.min(.1,(now-last)/1000);last=now;
    for(const m of meters){
      m.an.getFloatTimeDomainData(m.buf);let pk=0;for(const v of m.buf)pk=Math.max(pk,Math.abs(v));
      ballistics(m.m,toDb(pk*(R.config().inGain[m.id]??1)),now,dt);
      drawMeter(document.querySelector(`#mxins .ch[data-id="${CSS.escape(m.id)}"] .mtr`),m.m);
    }
    raf=requestAnimationFrame(tick);
  };
  raf=requestAnimationFrame(tick);
}
function stopInputMeters(){cancelAnimationFrame(raf);meters.forEach(m=>m.s.getTracks().forEach(t=>t.stop()));meters=[];if(mctx){mctx.close();mctx=null}}

/* ---------- units ---------- */
const live=new Map();   // unit -> meter state
R.onUnit(m=>{if(m.live){if(!live.has(m.unit))live.set(m.unit,newMeter())}else live.delete(m.unit);renderUnits();if(recorder)hook()});
R.onMeter(m=>{if(!live.has(m.unit)){live.set(m.unit,newMeter());renderUnits()}live.get(m.unit).inst=toDb(m.peak)});
// units send their peak ten times a second; the meters glide between those
{let last=performance.now();const tick=now=>{const dt=Math.min(.1,(now-last)/1000);last=now;
  if(open)for(const [u,s] of live){ballistics(s,s.inst,now,dt);drawMeter(document.querySelector(`#mxunits .ch[data-unit="${u}"] .mtr`),s)}
  requestAnimationFrame(tick)};requestAnimationFrame(tick)}
function renderUnits(){
  if(!open)return;
  const cfg=R.config(),box=$('mxunits'),units=[...live.keys()];
  $('mxnoUnits').hidden=units.length>0;
  const have=[...box.children].map(c=>c.dataset.unit).join();
  if(have===units.join())return;   // only rebuild when the list changes, so a fader being dragged isn't replaced
  box.innerHTML=units.map(u=>{const s=cfg.units[u]||{},g=Math.round((s.gain??1)*100);
    return `<div class="ch" data-unit="${u}"><span class="cn">${nameOf(u)}${recorded(u)?'':'<small>not recorded</small>'}</span><span class="seg"><button data-mute class="${s.mute?'on':''}" aria-pressed="${!!s.mute}">${s.mute?'muted':'mute'}</button></span>
      <div class="lv"><input type="range" min="0" max="150" step="1" value="${g}" aria-label="${nameOf(u)} level"><span class="val">${g}%</span></div>${meterHtml}</div>`}).join('');
}
$('mxunits').addEventListener('input',e=>{
  if(e.target.type!=='range')return;const ch=e.target.closest('.ch'),u=ch.dataset.unit,v=+e.target.value;
  ch.querySelector('.val').textContent=v+'%';R.update(c=>{c.units[u]={...(c.units[u]||{}),gain:v/100}});
});
$('mxunits').addEventListener('click',e=>{
  const b=e.target.closest('[data-mute]');if(!b)return;const u=b.closest('.ch').dataset.unit;
  R.update(c=>{const s=c.units[u]||{};c.units[u]={...s,mute:!s.mute}});
  const m=!!R.config().units[u].mute;b.classList.toggle('on',m);b.textContent=m?'muted':'mute';b.setAttribute('aria-pressed',m);
});
R.ask();

/* ---------- record ---------- */
// Where takes live: run on your own computer (npm start), they're audio files in the saved/mixer/ folder next to
// the code. On the hosted site there's no server, so they're kept in this browser (IndexedDB). Takes from the
// mic channel's old recorder move in here, once.
const LOCAL=!!window.musicRackLocal,UNIT='mixer';
const openDb=(name)=>new Promise(res=>{try{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>r.result.createObjectStore('takes',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>res(null)}catch(e){res(null)}});
const db$=openDb('music-rack-takes');
const store=async(db,mode,fn)=>{const d=await db;if(!d)return null;return new Promise(res=>{const tx=d.transaction('takes',mode);const q=fn(tx.objectStore('takes'));tx.oncomplete=()=>res(q&&q.result);tx.onerror=()=>res(null)})};
const idbOf=db=>({list:()=>store(db,'readonly',s=>s.getAll()),put:t=>store(db,'readwrite',s=>s.put(t)),del:id=>store(db,'readwrite',s=>s.delete(id))});
const idb=idbOf(db$);
const pad2=x=>String(x).padStart(2,'0');
const stampOf=t=>{const d=new Date(t.started);return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())} ${pad2(d.getHours())}.${pad2(d.getMinutes())}`};
const fileBaseOf=t=>`${(t.name||`take ${t.n}`).replace(/[\\/:*?"<>|]+/g,'').slice(0,60).trim()||`take ${t.n}`} - ${stampOf(t)}`;
const withUrl=(t,unit=UNIT)=>({...t,url:`/saved/${unit}/${encodeURIComponent(t.file)}`});
async function upload(t){
  try{
    const meta={id:t.id,n:t.n,name:t.name||'',started:t.started,seconds:t.seconds,peaks:t.peaks,fileBase:fileBaseOf(t)};
    const r=await fetch(`/api/takes/${UNIT}?meta=${encodeURIComponent(JSON.stringify(meta))}`,{method:'POST',body:t.blob,headers:{'Content-Type':t.blob.type||'audio/webm'}});
    return r.ok?withUrl(await r.json()):null;
  }catch(e){return null}
}
async function moveOldTakes(list){
  // the mic channel used to record its own takes: bring them here
  if(LOCAL){
    let old=[];try{old=await (await fetch('/api/takes/mic-channel')).json()}catch(e){}
    for(const t of old){
      if(list.some(x=>x.id===t.id))continue;
      try{const blob=await (await fetch(withUrl(t,'mic-channel').url)).blob();const s=await upload({...t,blob});
        if(s){list.push(s);await fetch(`/api/takes/mic-channel/${encodeURIComponent(t.id)}`,{method:'DELETE'})}}catch(e){}
    }
  }
  const oldDb=idbOf(openDb('mic-channel'));
  for(const t of (await oldDb.list())||[]){
    const s=LOCAL?await upload(t):(await idb.put(t),t);
    if(s){list.push(s);await oldDb.del(t.id)}
  }
}
const takesStore={
  async list(){
    let list=[];
    if(!LOCAL)list=(await idb.list())||[];
    else{
      try{list=(await (await fetch(`/api/takes/${UNIT}`)).json()).map(t=>withUrl(t))}catch(e){}
      for(const t of (await idb.list())||[]){const done=list.some(x=>x.id===t.id)||await upload(t).then(x=>x&&list.push(x));if(done)await idb.del(t.id);else list.push(t)}
    }
    await moveOldTakes(list);
    return list;
  },
  async add(t){if(LOCAL){const s=await upload(t);if(s)return s}await idb.put(t);return t},
  async rename(t){
    if(!(LOCAL&&t.file)){await idb.put(t);return t}
    try{const r=await fetch(`/api/takes/${UNIT}/${encodeURIComponent(t.id)}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:t.name||'',fileBase:fileBaseOf(t)})});if(r.ok)return withUrl({...t,...await r.json()})}catch(e){}
    return t;
  },
  async remove(t){if(LOCAL&&t.file){try{await fetch(`/api/takes/${UNIT}/${encodeURIComponent(t.id)}`,{method:'DELETE'})}catch(e){}}else await idb.del(t.id)},
};

let recorder=null,rctx=null,dest=null,hooked=new Set(),recTimer=0,hookTimer=0,nextN=1,recStarted=0;
const fmt=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
const recMime=()=>['audio/mp4;codecs=mp4a.40.2','audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/webm'].find(t=>MediaRecorder.isTypeSupported?.(t))||'';
const isAac=t=>/mp4/.test(t)&&!/opus/.test(t);
// every unit's output, from every frame in the rack (the mic channel keeps running hidden, so it's included)
function hook(){
  if(!dest)return;
  document.querySelectorAll('#stage iframe').forEach(f=>{
    let list=[];try{list=f.contentWindow.rackMic?.streams()||[]}catch(e){}
    for(const {unit,stream} of list){
      if(!recorded(unit)||hooked.has(stream.id))continue;hooked.add(stream.id);
      try{rctx.createMediaStreamSource(stream).connect(dest)}catch(e){console.warn('could not record a unit',e)}
    }
  });
}
async function startRecording(){
  if(recorder||typeof MediaRecorder==='undefined')return;
  rctx=new AudioContext();await rctx.resume();dest=rctx.createMediaStreamDestination();hooked=new Set();hook();
  const mimeType=recMime(),chunks=[],started=Date.now();recStarted=started;
  recorder=new MediaRecorder(dest.stream,mimeType?{mimeType}:undefined);
  recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  const type=recorder.mimeType||mimeType||'audio/webm';
  recorder.onstop=()=>finishTake(new Blob(chunks,{type}),started);
  recorder.start(1000);
  hookTimer=setInterval(hook,1000);   // a unit started mid-take joins in
  $('mxrec').classList.add('on');$('mxrec').textContent='stop';btn.classList.add('rec');
  $('mxrecNote').textContent=hooked.size?'recording the mixing units':'recording. turn on a mixing unit and it joins in';
  const tick=()=>{const t=fmt((Date.now()-started)/1000);$('mxtime').textContent=t;btn.textContent='mixer '+t};
  tick();recTimer=setInterval(tick,250);
}
function stopRecording(){
  if(!recorder)return;
  clearInterval(recTimer);clearInterval(hookTimer);
  const none=!hooked.size;recorder.onstop=none?null:recorder.onstop;   // nothing joined in: no empty take
  recorder.stop();recorder=null;
  setTimeout(()=>{rctx&&rctx.close();rctx=dest=null},300);
  $('mxrec').classList.remove('on');$('mxrec').textContent='rec';btn.classList.remove('rec');btn.textContent='mixer';$('mxtime').textContent='';
  $('mxrecNote').textContent=none?'nothing to record: no mixing unit was on':'records the mixing units: mic channel, vocoder, instruments';
}
$('mxrec').onclick=()=>recorder?stopRecording():startRecording();
if(typeof MediaRecorder==='undefined'){$('mxrec').disabled=true;$('mxrecNote').textContent="this browser can't record"}

async function decode(blob){return new OfflineAudioContext(1,1,48000).decodeAudioData(await blob.arrayBuffer())}
function toWav(buf){
  const n=buf.length,rate=buf.sampleRate,ch=buf.numberOfChannels,out=new DataView(new ArrayBuffer(44+n*2*ch));
  const str=(o,t)=>[...t].forEach((c,i)=>out.setUint8(o+i,c.charCodeAt(0)));
  str(0,'RIFF');out.setUint32(4,36+n*2*ch,true);str(8,'WAVE');str(12,'fmt ');
  out.setUint32(16,16,true);out.setUint16(20,1,true);out.setUint16(22,ch,true);
  out.setUint32(24,rate,true);out.setUint32(28,rate*2*ch,true);out.setUint16(32,2*ch,true);out.setUint16(34,16,true);
  str(36,'data');out.setUint32(40,n*2*ch,true);
  const data=[...Array(ch)].map((_,c)=>buf.getChannelData(c));
  for(let i=0,o=44;i<n;i++)for(let c=0;c<ch;c++,o+=2)out.setInt16(o,Math.max(-1,Math.min(1,data[c][i]))*0x7fff,true);
  return new Blob([out],{type:'audio/wav'});
}
function peaksOf(buf,n=400){
  const d=buf.getChannelData(0),step=Math.max(1,Math.floor(d.length/n)),out=[];
  for(let i=0;i<n;i++){let m=0;for(let j=i*step;j<Math.min(d.length,(i+1)*step);j++)m=Math.max(m,Math.abs(d[j]));out.push(+m.toFixed(3))}
  return out;
}
async function finishTake(blob,started){
  if(!blob.size)return;
  let peaks=[],seconds=(Date.now()-started)/1000;
  try{const buf=await decode(blob);seconds=buf.duration;peaks=peaksOf(buf);if(!isAac(blob.type))blob=toWav(buf)}catch(e){console.warn('could not read the take',e)}
  const take={id:started+'-'+Math.random().toString(36).slice(2,7),n:nextN++,started,seconds,peaks,blob};
  addTake(await takesStore.add(take),true);
}

const emptyUi=()=>{$('mxempty').hidden=!!$('takes').children.length};
function addTake(take,front){
  let url=take.url||URL.createObjectURL(take.blob);
  const d=new Date(take.started),when=`${d.toLocaleDateString(undefined,{month:'short',day:'numeric'})} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const type=take.type||take.blob?.type||'',ext=take.file?take.file.split('.').pop():isAac(type)?'m4a':type==='audio/wav'?'wav':'webm';
  const li=document.createElement('li');li.className='take';
  const audio=new Audio(url);li._audio=audio;
  const sink=()=>{const o=R.config().output;if(audio.setSinkId)audio.setSinkId(o||'').catch(()=>{})};sink();
  li.innerHTML=`<button type="button" aria-label="play take ${take.n}">▶</button>
    <span class="nm"><span class="tn" title="click to rename" tabindex="0" role="textbox" aria-label="take name"></span><small>${when}</small></span>
    <span class="len">${fmt(take.seconds)}</span><a class="btn" href="${url}">save</a><button type="button" aria-label="delete take ${take.n}">×</button>
    <canvas tabindex="0" aria-label="take ${take.n}: click to jump"></canvas>`;
  const [play,nmEl,,dl,del,cv]=li.children,tn=nmEl.querySelector('.tn');
  const fileName=()=>`${take.name?'':'music rack '}${fileBaseOf(take)}.${ext}`;
  tn.textContent=take.name||`take ${take.n}`;dl.download=fileName();
  tn.addEventListener('click',()=>{if(tn.isContentEditable)return;tn.contentEditable='plaintext-only';tn.focus();getSelection().selectAllChildren(tn)});
  tn.addEventListener('keydown',e=>{
    if(!tn.isContentEditable){if(e.key==='Enter'){e.preventDefault();tn.click()}return}
    e.stopPropagation();if(e.key==='Enter'){e.preventDefault();commit()}if(e.key==='Escape'){tn.textContent=take.name||`take ${take.n}`;commit()}
  });
  tn.addEventListener('blur',()=>commit());
  async function commit(){
    if(!tn.isContentEditable)return;tn.contentEditable='false';
    const v=tn.textContent.replace(/\s+/g,' ').trim().slice(0,60),was=take.name||'';
    take.name=v&&v!==`take ${take.n}`?v:'';tn.textContent=take.name||`take ${take.n}`;dl.download=fileName();tn.blur();
    if(take.name===was)return;
    const s=await takesStore.rename(take);
    if(s.url&&s.url!==url){take.file=s.file;url=s.url;dl.href=url;const swap=()=>{const t=audio.currentTime;audio.src=url;audio.currentTime=t};audio.paused?swap():audio.addEventListener('pause',swap,{once:true})}
  }
  // the take's real length, measured when it was saved. recorded files often don't store one, so the browser's
  // own guess grows while it plays, which made the playhead race ahead and clicks land in the wrong place
  const dur=()=>take.seconds||(isFinite(audio.duration)?audio.duration:1);
  const draw=()=>{
    const r=cv.getBoundingClientRect(),dpr=devicePixelRatio||1;if(!r.width)return;
    cv.width=Math.round(r.width*dpr);cv.height=Math.round(r.height*dpr);
    const g=cv.getContext('2d'),W=cv.width,H=cv.height,p=take.peaks?.length?take.peaks:[0];
    const prog=Math.min(1,audio.currentTime/dur());
    const bw=W/p.length,max=Math.max(.05,...p);
    for(let i=0;i<p.length;i++){const h=Math.max(dpr,(p[i]/max)*(H-4*dpr));g.fillStyle=i/p.length<prog?'#ff8fd8':'#5a4662';g.fillRect(i*bw,(H-h)/2,Math.max(dpr,bw-dpr*.5),h)}
    if(!audio.paused||prog>0){g.fillStyle='#fff';g.fillRect(Math.min(W-dpr,prog*W),0,dpr,H)}
  };
  li._draw=draw;let anim=0;
  const loop=()=>{draw();if(!audio.paused)anim=requestAnimationFrame(loop)};
  const show=()=>{play.textContent=audio.paused?'▶':'■';li.classList.toggle('playing',!audio.paused);cancelAnimationFrame(anim);loop()};
  const stopOthers=()=>document.querySelectorAll('.take').forEach(t=>t!==li&&t._audio&&!t._audio.paused&&t._audio.pause());
  play.addEventListener('click',()=>{if(audio.paused){stopOthers();sink();if(audio.ended)audio.currentTime=0;audio.play()}else{audio.pause();audio.currentTime=0;draw()}});
  cv.addEventListener('click',e=>{const r=cv.getBoundingClientRect(),fr=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));audio.currentTime=fr*dur();stopOthers();sink();audio.play()});
  cv.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();play.click()}});
  audio.addEventListener('play',show);audio.addEventListener('pause',show);audio.addEventListener('ended',()=>{show();audio.currentTime=0;draw()});
  // deleting takes two clicks, so a stray tap can't lose a take
  let armed=0;
  del.addEventListener('click',async()=>{
    if(!armed){del.textContent='delete?';del.classList.add('on');armed=setTimeout(()=>{armed=0;del.textContent='×';del.classList.remove('on')},3000);return}
    clearTimeout(armed);audio.pause();if(url.startsWith('blob:'))URL.revokeObjectURL(url);li.remove();emptyUi();await takesStore.remove(take);
  });
  front?$('takes').prepend(li):$('takes').append(li);
  emptyUi();requestAnimationFrame(draw);
}
new ResizeObserver(()=>document.querySelectorAll('.take').forEach(li=>li._draw&&li._draw())).observe($('takes'));
(async()=>{
  const all=await takesStore.list();
  all.sort((a,b)=>b.started-a.started).forEach(t=>addTake(t,false));
  nextN=1+Math.max(0,...all.map(t=>t.n||0));
  $('mxwhere').hidden=!LOCAL;emptyUi();
})();
// a take's waveform needs the drawer open to have a size
const mo=new MutationObserver(()=>{if(open)document.querySelectorAll('.take').forEach(li=>li._draw&&li._draw())});mo.observe(drawer,{attributes:true,attributeFilter:['hidden']});
try{if(localStorage.getItem('music-rack-mixer-open'))setOpen(true)}catch(e){}
window.__mixer={start:startRecording,stop:stopRecording,get recording(){return !!recorder}};
})();
