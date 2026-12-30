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
// practice units (key finder, pitch map, guitar, bass) are for learning: their drones and example songs stay out of takes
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
      ${role==='off'?'':meterHtml}</div>`}).join('');
  // nothing picked for a job means auto: a USB mic if one's plugged in, otherwise the computer's own
  const v=R.micFor('voice'),i=Object.keys(cfg.roles).find(k=>cfg.roles[k].role==='instrument');
  $('mxinNote').innerHTML=`each mic does one job. <b>voice</b>: mic channel, pitch map, vocoder. <b>instr</b>: instruments, key finder, guitar, bass.`+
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

// while the drawer is open, every mic in use gets a meter, so you can tell which is which: tap it, see it move.
// a mic set to off isn't opened at all
async function startInputMeters(){
  stopInputMeters();
  mctx=new AudioContext();
  const roles=R.config().roles;
  for(const d of mics.filter(d=>roles[d.deviceId])){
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
R.onUnit(m=>{if(m.live){if(!live.has(m.unit))live.set(m.unit,newMeter())}else live.delete(m.unit);renderUnits();if(recording)hook()});
R.onMeter(m=>{if(!live.has(m.unit)){live.set(m.unit,newMeter());renderUnits()}live.get(m.unit).inst=toDb(m.peak)});
// units send their peak ten times a second; the meters glide between those
{let last=performance.now();const tick=now=>{const dt=Math.min(.1,(now-last)/1000);last=now;
  if(open)for(const [u,s] of live){ballistics(s,s.inst,now,dt);drawMeter(document.querySelector(`#mxunits .ch[data-unit="${u}"] .mtr`),s)}
  requestAnimationFrame(tick)};requestAnimationFrame(tick)}
// a unit that sends your mic out has its own mute (the one in the unit, and the rack's mute mics button):
// its mixer button is that same mute, so all three always agree. other units use the mixer's own mute
const micUnit=u=>!!R.mics()[u]?.live;
const mutedOf=u=>micUnit(u)?!!R.mics()[u].muted:!!R.config().units[u]?.mute;
function syncMutes(){document.querySelectorAll('#mxunits .ch').forEach(ch=>{if(micUnit(ch.dataset.unit)&&R.config().units[ch.dataset.unit]?.mute)R.update(c=>{c.units[ch.dataset.unit]={...c.units[ch.dataset.unit],mute:false}});const b=ch.querySelector('[data-mute]'),m=mutedOf(ch.dataset.unit);b.classList.toggle('on',m);b.textContent=m?'muted':'mute';b.setAttribute('aria-pressed',m)})}
R.onMics(()=>syncMutes());
function renderUnits(){
  if(!open)return;
  const cfg=R.config(),box=$('mxunits'),units=[...live.keys()];
  $('mxnoUnits').hidden=units.length>0;
  const have=[...box.children].map(c=>c.dataset.unit).join();
  if(have===units.join())return;   // only rebuild when the list changes, so a fader being dragged isn't replaced
  box.innerHTML=units.map(u=>{const s=cfg.units[u]||{},g=Math.round((s.gain??1)*100),m=mutedOf(u);
    return `<div class="ch" data-unit="${u}"><span class="cn">${nameOf(u)}${recorded(u)?'':'<small>not recorded</small>'}</span><span class="seg"><button data-mute class="${m?'on':''}" aria-pressed="${m}">${m?'muted':'mute'}</button></span>
      <div class="lv"><input type="range" min="0" max="150" step="1" value="${g}" aria-label="${nameOf(u)} level"><span class="val">${g}%</span></div>${meterHtml}</div>`}).join('');
}
$('mxunits').addEventListener('input',e=>{
  if(e.target.type!=='range')return;const ch=e.target.closest('.ch'),u=ch.dataset.unit,v=+e.target.value;
  ch.querySelector('.val').textContent=v+'%';R.update(c=>{c.units[u]={...(c.units[u]||{}),gain:v/100}});
});
$('mxunits').addEventListener('click',e=>{
  const b=e.target.closest('[data-mute]');if(!b)return;const u=b.closest('.ch').dataset.unit;
  const m=!mutedOf(u);
  // a mic unit mutes itself; any old mixer-only mute on it is cleared so it can't stay silent unseen
  if(micUnit(u)){if(R.config().units[u]?.mute)R.update(c=>{c.units[u]={...c.units[u],mute:false}});R.setUnitMuted(u,m)}
  else{R.update(c=>{c.units[u]={...(c.units[u]||{}),mute:m}});syncMutes()}
});
R.ask();

/* ---------- record ---------- */
// Each take keeps one track per mixing unit (mic channel, vocoder, instruments), lined up from the same start, so
// you can set their levels afterwards and save them mixed, or save the tracks for another app.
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
const savedUrl=(file,unit=UNIT)=>`/saved/${unit}/${encodeURIComponent(file)}`;
// a take's tracks: older takes are one mixed file, which counts as a single track
const tracksOf=t=>t.tracks?.length?t.tracks:[{unit:'mix',name:'mix',file:t.file,blob:t.blob,type:t.type,peaks:t.peaks}];
const trackUrl=tr=>tr.blob?(tr._url||(tr._url=URL.createObjectURL(tr.blob))):savedUrl(tr.file);
const metaOf=t=>({id:t.id,n:t.n,name:t.name||'',started:t.started,seconds:t.seconds,peaks:t.peaks||[],levels:t.levels||{},fileBase:fileBaseOf(t)});
async function post(meta,blob){
  const r=await fetch(`/api/takes/${UNIT}?meta=${encodeURIComponent(JSON.stringify(meta))}`,{method:'POST',body:blob,headers:{'Content-Type':blob.type||'audio/webm'}});
  if(!r.ok)throw new Error('upload failed');return r.json();
}
// a server started before takes had tracks saves each track as a loose file. check first, and if it's that old,
// keep the take in this browser and say to restart it: the take moves to the folder once it has
let serverOk$=null;
const serverOk=()=>serverOk$||(serverOk$=fetch('/api/info').then(r=>r.ok?r.json():{}).then(j=>!!j.tracks).catch(()=>false));
async function upload(t){
  try{
    if(!await serverOk()){$('mxrecNote').textContent='your local server is running old code: restart it (stop npm start and run it again). takes stay in this browser till then.';return null}
    if(!t.tracks?.length)return await post(metaOf(t),t.blob);       // an old single-file take
    let saved=null;for(const tr of t.tracks)saved=await post({...metaOf(t),track:{unit:tr.unit,name:tr.name,peaks:tr.peaks}},tr.blob);
    return saved;
  }catch(e){return null}
}
async function moveOldTakes(list){
  // the mic channel used to record its own takes: bring them here
  if(LOCAL){
    let old=[];try{old=await (await fetch('/api/takes/mic-channel')).json()}catch(e){}
    for(const t of old){
      if(list.some(x=>x.id===t.id))continue;
      try{const blob=await (await fetch(savedUrl(t.file,'mic-channel'))).blob();const s=await upload({...t,blob});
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
      try{list=await (await fetch(`/api/takes/${UNIT}`)).json()}catch(e){}
      for(const t of (await idb.list())||[]){const done=list.some(x=>x.id===t.id)||await upload(t).then(x=>x&&list.push(x));if(done)await idb.del(t.id);else list.push(t)}
    }
    await moveOldTakes(list);
    return list;
  },
  async add(t){if(LOCAL){const s=await upload(t);if(s)return s}await idb.put(t);return t},
  async rename(t){
    if(!LOCAL||t.blob||t.tracks?.some(x=>x.blob)){await idb.put(t);return t}
    try{const r=await fetch(`/api/takes/${UNIT}/${encodeURIComponent(t.id)}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:t.name||'',fileBase:fileBaseOf(t)})});if(r.ok)return await r.json()}catch(e){}
    return t;
  },
  async levels(t){
    if(!LOCAL||t.blob||t.tracks?.some(x=>x.blob)){await idb.put(t);return}
    try{await fetch(`/api/takes/${UNIT}/${encodeURIComponent(t.id)}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({levels:t.levels||{}})})}catch(e){}
  },
  async remove(t){if(LOCAL&&t.file&&!t.blob){try{await fetch(`/api/takes/${UNIT}/${encodeURIComponent(t.id)}`,{method:'DELETE'})}catch(e){}}else await idb.del(t.id)},
};

let recording=null,recTimer=0,hookTimer=0,nextN=1;
const fmt=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
const recMime=()=>['audio/mp4;codecs=mp4a.40.2','audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/webm'].find(t=>MediaRecorder.isTypeSupported?.(t))||'';
const isAac=t=>/mp4/.test(t)&&!/opus/.test(t);
const mixingUnits=()=>[...document.querySelectorAll('.unit[data-group="mixing"]')].map(b=>b.dataset.id);
// every mixing unit's output, from every frame in the rack (they keep running hidden), into its own track
function hook(){
  const R0=recording;if(!R0)return;
  document.querySelectorAll('#stage iframe').forEach(f=>{
    let list=[];try{list=f.contentWindow.rackMic?.streams()||[]}catch(e){}
    for(const {unit,stream} of list){
      const tr=R0.tracks[unit];if(!tr||R0.hooked.has(stream.id))continue;R0.hooked.add(stream.id);
      try{R0.ctx.createMediaStreamSource(stream).connect(tr.dest);tr.joined=true}catch(e){console.warn('could not record a unit',e)}
    }
  });
}
async function startRecording(){
  if(recording||typeof MediaRecorder==='undefined')return;
  const ctx=new AudioContext();await ctx.resume();
  const mimeType=recMime(),started=Date.now(),tracks={};
  // one recorder per mixing unit, all started together, so the tracks line up; a unit that joins mid-take
  // has silence before it starts
  for(const u of mixingUnits()){
    const dest=ctx.createMediaStreamDestination(),chunks=[];
    // a silent source keeps every track running from the start: with nothing plugged in, a recorder gets no
    // sound at all and the track starts when its unit joins, out of step with the others
    const hold=ctx.createConstantSource();hold.offset.value=0;hold.connect(dest);hold.start();
    const rec=new MediaRecorder(dest.stream,mimeType?{mimeType}:undefined);
    rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    tracks[u]={dest,rec,chunks,joined:false,done:new Promise(r=>rec.onstop=r)};
  }
  recording={ctx,started,tracks,hooked:new Set()};
  Object.values(tracks).forEach(t=>t.rec.start(1000));
  hook();hookTimer=setInterval(hook,1000);   // a unit started mid-take joins in
  $('mxrec').classList.add('on');$('mxrec').textContent='stop';btn.classList.add('rec');
  $('mxrecNote').textContent=Object.values(tracks).some(t=>t.joined)?'recording the mixing units, each on its own track':'recording. turn on a mixing unit and it joins in';
  const tick=()=>{const t=fmt((Date.now()-started)/1000);$('mxtime').textContent=t;btn.textContent='mixer '+t};
  tick();recTimer=setInterval(tick,250);
}
async function stopRecording(){
  const R0=recording;if(!R0)return;recording=null;
  clearInterval(recTimer);clearInterval(hookTimer);
  Object.values(R0.tracks).forEach(t=>t.rec.stop());
  $('mxrec').classList.remove('on');$('mxrec').textContent='rec';btn.classList.remove('rec');btn.textContent='mixer';$('mxtime').textContent='';
  const used=Object.entries(R0.tracks).filter(([,t])=>t.joined);
  $('mxrecNote').textContent=used.length?'saving…':'nothing to record: no mixing unit was on';
  await Promise.all(Object.values(R0.tracks).map(t=>t.done));
  setTimeout(()=>R0.ctx.close(),100);
  if(used.length)await finishTake(used.map(([u,t])=>({unit:u,name:nameOf(u),blob:new Blob(t.chunks,{type:t.rec.mimeType||'audio/webm'})})),R0.started);
  if(!/old code/.test($('mxrecNote').textContent))$('mxrecNote').textContent='records the mixing units: mic channel, vocoder, instruments';
}
$('mxrec').onclick=()=>recording?stopRecording():startRecording();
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
function peaksOf(buf,n=400,seconds){
  // peaks across the take's full length, so every track's waveform lines up with the others
  const d=buf.getChannelData(0),total=Math.round((seconds||buf.duration)*buf.sampleRate),step=Math.max(1,Math.floor(total/n)),out=[];
  for(let i=0;i<n;i++){let m=0;for(let j=i*step;j<Math.min(d.length,(i+1)*step);j++)m=Math.max(m,Math.abs(d[j]));out.push(+m.toFixed(3))}
  return out;
}
async function finishTake(raw,started){
  const bufs=await Promise.all(raw.map(r=>decode(r.blob).catch(e=>{console.warn('could not read a track',e);return null})));
  const seconds=Math.max(0,...bufs.map(b=>b?b.duration:0))||(Date.now()-started)/1000;
  const tracks=raw.map((r,i)=>{const b=bufs[i];return {unit:r.unit,name:r.name,blob:b&&!isAac(r.blob.type)?toWav(b):r.blob,type:r.blob.type,peaks:b?peaksOf(b,400,seconds):[]}});
  const levels=Object.fromEntries(tracks.map(t=>[t.unit,1]));
  const take={id:started+'-'+Math.random().toString(36).slice(2,7),n:nextN++,started,seconds,tracks,levels,peaks:mixPeaks(tracks,levels)};
  addTake(await takesStore.add(take),true);
}
const mixPeaks=(tracks,levels)=>{const n=Math.max(0,...tracks.map(t=>t.peaks?.length||0)),out=new Array(n).fill(0);
  tracks.forEach(t=>(t.peaks||[]).forEach((p,i)=>out[i]+=p*(levels?.[t.unit]??1)));return out};

// playing a take: its tracks are decoded once, then played together through one level per track
let pctx=null;
const playCtx=()=>{if(!pctx||pctx.state==='closed')pctx=new AudioContext();const o=R.config().output;if(pctx.setSinkId&&pctx._sink!==o){pctx._sink=o;pctx.setSinkId(o||'').catch(()=>{})}return pctx};
const buffersOf=async take=>{
  if(take._bufs)return take._bufs;
  take._bufs=await Promise.all(tracksOf(take).map(async tr=>{const blob=tr.blob||await (await fetch(trackUrl(tr))).blob();return decode(blob)}));
  return take._bufs;
};
// saving: one file mixed at the take's levels, or every track on its own, all the same length, as WAV
async function renderMix(take){
  const bufs=await buffersOf(take),tr=tracksOf(take),sr=bufs[0].sampleRate,len=Math.max(...bufs.map(b=>b.length));
  const oc=new OfflineAudioContext(2,len,sr);
  bufs.forEach((b,i)=>{const s=oc.createBufferSource(),g=oc.createGain();s.buffer=b;g.gain.value=take.levels?.[tr[i].unit]??1;s.connect(g).connect(oc.destination);s.start()});
  return toWav(await oc.startRendering());
}
async function renderTrack(take,i){
  const bufs=await buffersOf(take),b=bufs[i],len=Math.max(...bufs.map(x=>x.length));
  const oc=new OfflineAudioContext(b.numberOfChannels,len,b.sampleRate),s=oc.createBufferSource();s.buffer=b;s.connect(oc.destination);s.start();
  return toWav(await oc.startRendering());
}
const download=(blob,name)=>{const a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)};

const emptyUi=()=>{$('mxempty').hidden=!!$('takes').children.length};
function addTake(take,front){
  const tracks=tracksOf(take),multi=tracks.length>1||tracks[0].unit!=='mix';
  take.levels=take.levels||{};
  const d=new Date(take.started),when=`${d.toLocaleDateString(undefined,{month:'short',day:'numeric'})} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const li=document.createElement('li');li.className='take';
  li.innerHTML=`<button type="button" aria-label="play take ${take.n}">▶</button>
    <span class="nm"><span class="tn" title="click to rename" tabindex="0" role="textbox" aria-label="take name"></span><small>${when}</small></span>
    <span class="len">${fmt(Math.round(take.seconds))}</span><button type="button" class="dl">save</button><button type="button" aria-label="delete take ${take.n}">×</button>
    <canvas tabindex="0" aria-label="take ${take.n}: click to jump"></canvas>
    <div class="trk"></div>`;
  const [play,nmEl,,dl,del,cv,trk]=li.children,tn=nmEl.querySelector('.tn');
  tn.textContent=take.name||`take ${take.n}`;
  // levels: one coarse slider per track, used when it plays and when it's saved mixed
  if(multi){
    trk.innerHTML=tracks.map(t=>{const v=Math.round((take.levels[t.unit]??1)*100);
      return `<label class="tl"><span>${t.name}</span><input type="range" min="0" max="150" step="10" value="${v}" data-unit="${t.unit}" aria-label="${t.name} level in this take"><b>${v}%</b></label>`}).join('')+
      `<div class="tx2"><button type="button" class="mixdl">save mixed</button><button type="button" class="trdl">save tracks</button></div>`;
  }else trk.remove();
  let saveT=0;
  trk.addEventListener?.('input',e=>{
    if(e.target.type!=='range')return;const u=e.target.dataset.unit,v=+e.target.value;
    e.target.nextElementSibling.textContent=v+'%';take.levels[u]=v/100;
    if(li._gains?.[u])li._gains[u].gain.setTargetAtTime(v/100,pctx.currentTime,.03);
    take.peaks=mixPeaks(tracks,take.levels);draw();
    clearTimeout(saveT);saveT=setTimeout(()=>takesStore.levels(take),500);
  });
  const busy=async(b,label,fn)=>{const was=b.textContent;b.disabled=true;b.textContent=label;try{await fn()}catch(e){console.warn(e);b.textContent='failed';await new Promise(r=>setTimeout(r,1500))}b.textContent=was;b.disabled=false};
  // save: an old single-file take saves its file; a take with tracks saves the mix at its levels
  dl.addEventListener('click',()=>multi?busy(dl,'…',async()=>download(await renderMix(take),`${fileBaseOf(take)}.wav`))
    :busy(dl,'…',async()=>{const tr=tracks[0],blob=tr.blob||await (await fetch(trackUrl(tr))).blob();download(blob,`${fileBaseOf(take)}.${tr.file?tr.file.split('.').pop():isAac(blob.type)?'m4a':'wav'}`)}));
  li.querySelector('.mixdl')?.addEventListener('click',e=>busy(e.target,'mixing…',async()=>download(await renderMix(take),`${fileBaseOf(take)}.wav`)));
  li.querySelector('.trdl')?.addEventListener('click',e=>busy(e.target,'saving…',async()=>{for(let i=0;i<tracks.length;i++){download(await renderTrack(take,i),`${fileBaseOf(take)} - ${tracks[i].name}.wav`);await new Promise(r=>setTimeout(r,400))}}));

  tn.addEventListener('click',()=>{if(tn.isContentEditable)return;tn.contentEditable='plaintext-only';tn.focus();getSelection().selectAllChildren(tn)});
  tn.addEventListener('keydown',e=>{
    if(!tn.isContentEditable){if(e.key==='Enter'){e.preventDefault();tn.click()}return}
    e.stopPropagation();if(e.key==='Enter'){e.preventDefault();commit()}if(e.key==='Escape'){tn.textContent=take.name||`take ${take.n}`;commit()}
  });
  tn.addEventListener('blur',()=>commit());
  async function commit(){
    if(!tn.isContentEditable)return;tn.contentEditable='false';
    const v=tn.textContent.replace(/\s+/g,' ').trim().slice(0,60),was=take.name||'';
    take.name=v&&v!==`take ${take.n}`?v:'';tn.textContent=take.name||`take ${take.n}`;tn.blur();
    if(take.name===was)return;
    const s=await takesStore.rename(take);
    if(s&&s!==take){take.file=s.file;if(s.tracks)take.tracks.forEach((t,i)=>{if(s.tracks[i])t.file=s.tracks[i].file})}
  }
  // the playhead runs off the take's real length (recorded files often don't store one)
  let srcs=null,startAt=0,offset=0;
  const playing=()=>!!srcs;
  const pos=()=>playing()?Math.min(take.seconds,pctx.currentTime-startAt+offset):offset;
  const draw=()=>{
    const r=cv.getBoundingClientRect(),dpr=devicePixelRatio||1;if(!r.width)return;
    cv.width=Math.round(r.width*dpr);cv.height=Math.round(r.height*dpr);
    const g=cv.getContext('2d'),W=cv.width,H=cv.height,p=take.peaks?.length?take.peaks:[0];
    const prog=Math.min(1,pos()/(take.seconds||1));
    const full=mixPeaks(tracks,{}),bw=W/p.length,max=Math.max(.05,...(full.length?full:p));
    for(let i=0;i<p.length;i++){const h=Math.max(dpr,Math.min(1,p[i]/max)*(H-4*dpr));g.fillStyle=i/p.length<prog?'#ff8fd8':'#5a4662';g.fillRect(i*bw,(H-h)/2,Math.max(dpr,bw-dpr*.5),h)}
    if(playing()||prog>0){g.fillStyle='#fff';g.fillRect(Math.min(W-dpr,prog*W),0,dpr,H)}
  };
  li._draw=draw;let anim=0;
  const loop=()=>{draw();if(playing()){if(pos()>=take.seconds-.02){stop(true);return}anim=requestAnimationFrame(loop)}};
  function stop(toStart){
    if(srcs){srcs.forEach(s=>{s.onended=null;try{s.stop()}catch(e){}});offset=pos();srcs=null;li._gains=null}
    if(toStart)offset=0;
    play.textContent='▶';li.classList.remove('playing');cancelAnimationFrame(anim);draw();
  }
  li._stop=stop;
  async function start(at){
    document.querySelectorAll('.take').forEach(t=>t!==li&&t._stop&&t._stop(false));
    stop(false);offset=Math.max(0,Math.min(take.seconds-.05,at));
    play.textContent='…';
    let bufs;try{bufs=await buffersOf(take)}catch(e){play.textContent='▶';console.warn('could not load the take',e);return}
    const c=playCtx();await c.resume();
    li._gains={};startAt=c.currentTime+.03;
    srcs=bufs.map((b,i)=>{const s=c.createBufferSource(),g=c.createGain(),u=tracks[i].unit;s.buffer=b;g.gain.value=take.levels[u]??1;li._gains[u]=g;s.connect(g).connect(c.destination);s.start(startAt,Math.min(offset,b.duration));return s});
    play.textContent='■';li.classList.add('playing');loop();
  }
  play.addEventListener('click',()=>playing()?stop(true):start(offset>=take.seconds-.05?0:offset));
  cv.addEventListener('click',e=>{const r=cv.getBoundingClientRect(),fr=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));start(fr*take.seconds)});
  cv.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();play.click()}});
  // deleting takes two clicks, so a stray tap can't lose a take
  let armed=0;
  del.addEventListener('click',async()=>{
    if(!armed){del.textContent='delete?';del.classList.add('on');armed=setTimeout(()=>{armed=0;del.textContent='×';del.classList.remove('on')},3000);return}
    clearTimeout(armed);stop(true);tracks.forEach(t=>t._url&&URL.revokeObjectURL(t._url));li.remove();emptyUi();await takesStore.remove(take);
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
window.__mixer={start:startRecording,stop:stopRecording,get recording(){return !!recording}};
})();
