// The rack's shared audio: which mic does what, how loud each mic and each unit is, and what the mixer records.
//
// Every unit loads this. The mixer (in the rack's right-hand drawer) sets it; the units follow it.
// - Mics have a role: voice (the mic channel, pitch map, the vocoder) or instrument (the instruments unit,
//   key finder, and the practice units to come). Picking a mic in a unit opened on its own sets the role too.
// - Each mic has a level, applied where the unit takes its mic in (micIn).
// - Each unit sends its sound through out(): its level and mute, a meter for the mixer, and a copy for the
//   mixer's recorder. The sound itself still goes straight to the speakers from the unit, so nothing is
//   added to the delay of your live voice.
// - The mic channel keeps running when you switch units, so it says when it's live or muted: the vocoder
//   then stops sending your plain voice, and the rail shows a mute for it.
// Settings live under one key (music-rack-mix); open units hear about changes straight away.
(()=>{
  const KEY='music-rack-mix',OLD='music-rack-mic';
  const bc=typeof BroadcastChannel==='function'?new BroadcastChannel('music-rack'):null;
  const post=m=>{try{bc&&bc.postMessage(m)}catch(e){}};
  // which role this page plays: key finder listens to instruments, the rest to your voice
  const ROLE=/key-finder|instruments|guitar|bass/.test(location.pathname)?'instrument':'voice';
  const UNIT=(location.pathname.match(/tools\/([a-z0-9-]+)/)||[])[1]||'rack';

  const read=()=>{
    let c={};try{c=JSON.parse(localStorage.getItem(KEY)||'null')||{}}catch(e){}
    if(!c.roles){ // the first version kept one shared mic: it becomes the voice mic
      c={roles:{},output:'',inGain:{},units:{}};
      try{const o=JSON.parse(localStorage.getItem(OLD)||'{}');if(o.input)c.roles[o.input]={role:'voice',label:o.inputLabel||''};c.output=o.output||''}catch(e){}
    }
    c.roles=c.roles||{};c.inGain=c.inGain||{};c.units=c.units||{};c.output=c.output||'';
    return c;
  };
  let cfg=read();
  const write=()=>{try{localStorage.setItem(KEY,JSON.stringify(cfg))}catch(e){}post({type:'cfg',cfg});changed()};
  const fns=[],mcFns=[],unitFns=[],meterFns=[],muteFns=[];
  const safe=(f,...a)=>{try{f(...a)}catch(e){console.warn(e)}};
  const micFor=role=>{
    const pick=r=>Object.keys(cfg.roles).find(id=>cfg.roles[id].role===r)||'';
    return pick(role)||(role==='instrument'?pick('voice'):'');   // no instrument mic picked: the voice mic, or auto
  };

  // ---------- what this page has open ----------
  const outs=[];   // {ctx,unit,g,an,rec,timer}
  const ins=[];    // {g,id}
  const applyUnit=o=>{const u=cfg.units[o.unit]||{};o.g.gain.setTargetAtTime(u.mute?0:(u.gain??1),o.ctx.currentTime,.02)};
  // every unit plays out of the speakers picked in the mixer
  const applySink=o=>{if(typeof o.ctx.setSinkId!=='function'||o.sink===cfg.output)return;o.sink=cfg.output;o.ctx.setSinkId(cfg.output||'').catch(()=>{o.sink=null})};
  const applyIn=i=>{i.g.gain.setTargetAtTime(cfg.inGain[i.id]??1,i.g.context.currentTime,.02)};
  function changed(){
    outs.forEach(o=>{applyUnit(o);applySink(o)});ins.forEach(applyIn);
    fns.forEach(f=>safe(f,api.get()));
  }

  let mc={live:false,muted:false},announcer=null;
  const mics={};   // unit -> {live, muted}: every unit sending your mic to the speakers (mic channel, vocoder, instruments)
  bc&&bc.addEventListener('message',e=>{
    const m=e.data||{};
    if(m.type==='cfg'){cfg=m.cfg;changed()}
    else if(m.type==='mc'){
      const u=m.unit||'mic-channel';mics[u]={live:!!m.live,muted:!!m.muted};
      if(u==='mic-channel'){mc={...mics[u]};mcFns.forEach(f=>safe(f,{...mc}))}
      muteFns.forEach(f=>safe(f,api.micsState()));
    }
    else if(m.type==='ask'){api.announce();liveOuts().forEach(u=>post({type:'unit',unit:u,live:true}))}
    else if(m.type==='mute-all'&&announcer)announcer.setMute(!!m.muted);
    else if(m.type==='mute-unit'&&announcer&&m.unit===UNIT)announcer.setMute(!!m.muted);
    else if(m.type==='unit')unitFns.forEach(f=>safe(f,m));
    else if(m.type==='meter')meterFns.forEach(f=>safe(f,m));
  });
  addEventListener('storage',e=>{if(e.key===KEY){cfg=read();changed()}});
  const liveOuts=()=>[...new Set(outs.filter(o=>o.ctx.state!=='closed').map(o=>o.unit))];

  const api={
    role:ROLE,unit:UNIT,embedded:window.self!==window.top,
    config:()=>JSON.parse(JSON.stringify(cfg)),
    update(fn){fn(cfg);write()},
    micFor,
    // give a mic a role; any other mic with that role goes off. '' means auto (a USB mic if one's plugged in)
    setMicFor(role,id,label){
      for(const k in cfg.roles)if(cfg.roles[k].role===role)delete cfg.roles[k];
      if(id)cfg.roles[id]={role,label:label||''};
      write();
    },
    // the shape units used before: {input, inputLabel, output} for this page's role
    get(){const id=micFor(ROLE);return {input:id,inputLabel:cfg.roles[id]?.label||'',output:cfg.output}},
    set(p){if('input' in p){for(const k in cfg.roles)if(cfg.roles[k].role===ROLE)delete cfg.roles[k];if(p.input)cfg.roles[p.input]={role:ROLE,label:p.inputLabel||''}}
      if('output' in p)cfg.output=p.output||'';write()},
    onChange(fn){fns.push(fn)},
    // the mic, at the level the mixer gives it. use in place of ctx.createMediaStreamSource(stream)
    micIn(ctx,stream){
      const src=ctx.createMediaStreamSource(stream),g=ctx.createGain(),id=stream.getAudioTracks()[0]?.getSettings?.().deviceId||'';
      const i={g,id:cfg.roles[id]?id:micFor(ROLE)||id};src.connect(g);ins.push(i);applyIn(i);
      stream.getAudioTracks()[0]?.addEventListener('ended',()=>{const k=ins.indexOf(i);if(k>=0)ins.splice(k,1)});
      return g;
    },
    // a unit's way out to the speakers. connect to this in place of ctx.destination
    out(ctx,unit=UNIT){
      let o=outs.find(x=>x.ctx===ctx&&x.unit===unit);if(o)return o.g;
      // the speakers are a branch of their own (spk), so a unit can go to the recorder and the mixer's meter with its speakers off
      const g=ctx.createGain(),spk=ctx.createGain(),an=ctx.createAnalyser();an.fftSize=512;g.connect(spk).connect(ctx.destination);g.connect(an);
      let rec=null;try{rec=ctx.createMediaStreamDestination();g.connect(rec)}catch(e){}
      o={ctx,unit,g,spk,an,rec,timer:0,sink:undefined};outs.push(o);applyUnit(o);if(cfg.output)applySink(o);
      const buf=new Float32Array(an.fftSize);let lastPk=-1;
      o.timer=setInterval(()=>{
        if(ctx.state==='closed')return gone();
        an.getFloatTimeDomainData(buf);let pk=0;for(const v of buf)pk=Math.max(pk,Math.abs(v));
        pk=+pk.toFixed(3);if(pk||lastPk)post({type:'meter',unit,peak:pk});lastPk=pk;
      },100);
      const gone=()=>{clearInterval(o.timer);const k=outs.indexOf(o);if(k>=0)outs.splice(k,1);if(!outs.some(x=>x.unit===unit))post({type:'unit',unit,live:false})};
      ctx.addEventListener?.('statechange',()=>{if(ctx.state==='closed')gone()});
      post({type:'unit',unit,live:true});
      return g;
    },
    // for the mixer's recorder (it lives in the rack, so it reaches in for these)
    // turn a unit's speakers on or off; it still records and shows on the mixer's meter
    speakers(ctx,on,unit=UNIT){const o=outs.find(x=>x.ctx===ctx&&x.unit===unit);if(o)o.spk.gain.setTargetAtTime(on?1:0,ctx.currentTime,.02)},
    streams(){return outs.filter(o=>o.rec&&o.ctx.state!=='closed').map(o=>({unit:o.unit,stream:o.rec.stream}))},
    // the mixer hears units come and go, and their meters
    onUnit(fn){unitFns.push(fn)},onMeter(fn){meterFns.push(fn)},
    ask(){post({type:'ask'})},
    // the mic channel's state, for everyone else
    get micChannel(){return {...mc}},
    onMicChannel(fn){mcFns.push(fn);post({type:'ask'})},
    // the rack's mute mics button: {live: any unit sending your mic out, muted: all of those muted}
    micsState(){const l=Object.values(mics).filter(x=>x.live);return {live:l.length>0,muted:l.length>0&&l.every(x=>x.muted)}},
    onMics(fn){muteFns.push(fn);post({type:'ask'})},
    setAllMuted(v){post({type:'mute-all',muted:!!v})},
    // each mic unit's own state, and muting one from outside it (the mixer's mute buttons)
    mics(){return JSON.parse(JSON.stringify(mics))},
    setUnitMuted(unit,v){post({type:'mute-unit',unit,muted:!!v})},
    // used by units that send your mic out: state() returns {live, muted}; setMute(on) mutes or unmutes it
    announcer(a){announcer=a;this.announce()},
    announce(){if(announcer)post({type:'mc',unit:UNIT,...announcer.state()})},
  };
  window.rackMic=api;
  addEventListener('pagehide',()=>{
    if(announcer)post({type:'mc',unit:UNIT,live:false,muted:false});
    liveOuts().forEach(u=>post({type:'unit',unit:u,live:false}));
  });
})();
