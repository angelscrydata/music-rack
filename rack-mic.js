// The rack's shared mic: one choice of mic (and speakers) for every unit, and word of whether the mic channel is live.
//
// Every unit that uses the mic loads this. Picking a mic in any unit picks it for all of them: it's kept under
// one key (music-rack-mic), and the other open units hear about it straight away. The mic channel keeps running
// when you switch units, so it says when it goes live, stops or mutes, and the others adjust: the vocoder stops
// sending your plain voice (it's already coming out of the mic channel, with your effects), and the rack's rail
// shows a mute for it. Works the same opened on its own, outside the rack.
(()=>{
  const KEY='music-rack-mic';
  const bc=typeof BroadcastChannel==='function'?new BroadcastChannel('music-rack'):null;
  const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){return {}}};
  const micFns=[],mcFns=[];
  let mc={live:false,muted:false},announcer=null;
  const tellMic=v=>micFns.forEach(f=>{try{f(v)}catch(e){console.warn(e)}});
  const tellMc=()=>mcFns.forEach(f=>{try{f({...mc})}catch(e){console.warn(e)}});
  bc&&bc.addEventListener('message',e=>{
    const m=e.data||{};
    if(m.type==='mic')tellMic(m.mic);
    else if(m.type==='mc'){mc={live:!!m.live,muted:!!m.muted};tellMc()}
    else if(m.type==='ask'&&announcer)bc.postMessage({type:'mc',...announcer.state()});
    else if(m.type==='mc-mute'&&announcer)announcer.toggleMute();
  });
  // another tab or window of the rack
  addEventListener('storage',e=>{if(e.key===KEY)tellMic(read())});
  window.rackMic={
    // {input, inputLabel, output}: '' means auto (a USB mic if one's plugged in) or the default speakers
    get:read,
    set(patch){const v={...read(),...patch};try{localStorage.setItem(KEY,JSON.stringify(v))}catch(e){}bc&&bc.postMessage({type:'mic',mic:v});return v},
    onChange(fn){micFns.push(fn)},
    // the mic channel's state, for everyone else
    get micChannel(){return {...mc}},
    onMicChannel(fn){mcFns.push(fn);bc&&bc.postMessage({type:'ask'})},
    toggleMicChannelMute(){bc&&bc.postMessage({type:'mc-mute'})},
    // used by the mic channel itself: state() returns {live, muted}; toggleMute() flips its mute
    announcer(a){announcer=a;this.announce()},
    announce(){if(announcer&&bc)bc.postMessage({type:'mc',...announcer.state()})},
  };
  // a mic channel closing (the rack only does that on reload) shouldn't leave the others thinking it's live
  addEventListener('pagehide',()=>{if(announcer&&bc)bc.postMessage({type:'mc',live:false,muted:false})});
})();
