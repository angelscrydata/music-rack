// tab practice: the engine behind the guitar and bass units.
// - a tab scrolls right to left past a play line, in time with a click or a drum beat, after a count-in
// - drills come in three levels, and go on forever (endless) or repeat four bars (loop)
// - "hear it" plays the notes so you know how they should sound; "listen" uses the instrument mic to check
//   whether you played each note, and in time
// The page sets window.TAB_INST to 'guitar' or 'bass' before loading this.
(()=>{
const INST=window.TAB_INST==='bass'?'bass':'guitar';
const $=id=>document.getElementById(id);
const PREFS_KEY='tab-practice-'+INST;
const R=window.rackMic;

/* ---------- the instrument ---------- */
// strings from lowest to highest, as midi notes
const TUNING=INST==='bass'?[28,33,38,43]:[40,45,50,55,59,64];
const NAMES=INST==='bass'?['E','A','D','G']:['E','A','D','G','B','e'];
const NS=TUNING.length;
const PC=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];

/* ---------- building blocks for drills ---------- */
// a bar is 4 beats of events: {t: beat in the bar, d: length in beats, kind, notes:[{s,f}], label, dir}
// kind: note (one note), chord (a shape, strummed once), strum (a strum, arrow above), dead (muted x), rest
const note=(t,d,s,f)=>({t,d,kind:'note',notes:[{s,f}]});
const rhythm=n=>[...Array(n)].map((_,i)=>({t:i*4/n,d:4/n}));   // n even notes in a bar
// every note of a scale in a window of frets, lowest to highest. a note that's in reach on two strings goes on
// the higher string, the way it's played in position
function scaleNotes(root,ints,lo,hi){
  const out=[];
  for(let s=0;s<NS;s++)for(let f=Math.max(0,lo);f<=hi;f++){const m=TUNING[s]+f;if(ints.includes(((m-root)%12+12)%12))out.push({s,f,m})}
  out.sort((a,b)=>a.m-b.m||b.s-a.s);
  return out.filter((n,i)=>i===0||n.m!==out[i-1].m);
}
// where to play a pitch: on a low string (for roots), near a fret
function rootAt(pc,near,strings=[0,1]){
  let best=null;
  for(const s of strings)for(let f=0;f<=14;f++)if((TUNING[s]+f)%12===pc){const c=Math.abs(f-near)+(s*.1);if(!best||c<best.c)best={s,f,c}}
  return best;
}
function placeMidi(m,near){
  let best=null;
  for(let s=0;s<NS;s++){const f=m-TUNING[s];if(f<0||f>15)continue;const c=Math.abs(f-near);if(!best||c<best.c)best={s,f,c}}
  return best||{s:0,f:Math.max(0,m-TUNING[0])};
}
// a drill that's a stream of single notes, cut into bars of n notes
function streamBars(st,next,n){
  return ()=>({events:rhythm(n).map(r=>{const p=next(st);return p?{...note(r.t,r.d,p.s,p.f)}:{t:r.t,d:r.d,kind:'rest',notes:[]}})});
}
const upDown=list=>[...list,...list.slice(1,-1).reverse()];
// frets for a major scale with its root at fret r on a low string: one fret behind to three ahead, or 0 to 4 in open position
const majorWin=r=>r>=1?[r-1,r+3]:[0,4];
const MINOR_PENT=[0,3,5,7,10],MAJOR=[0,2,4,5,7,9,11],MAJ_PENT=[0,2,4,7,9];

/* ---------- guitar ---------- */
const CHORDS={
  G:[3,2,0,0,0,3],C:[-1,3,2,0,1,0],D:[-1,-1,0,2,3,2],Em:[0,2,2,0,0,0],Am:[-1,0,2,2,1,0],
  E:[0,2,2,1,0,0],A:[-1,0,2,2,2,0],Dm:[-1,-1,0,2,3,1],F:[1,3,3,2,1,1],Bm:[-1,2,4,4,3,2],B7:[-1,2,1,2,0,2],
};
const pcOf=n=>PC.indexOf(n);
// any major or minor chord: the open shape if there is one, otherwise a barre chord, E shape (root on the low
// string) or A shape (root on the A string), whichever sits lower on the neck
function chordFrets(name){
  if(CHORDS[name])return CHORDS[name];
  const [,root,m]=name.match(/^([A-G][#b]?)(m?)$/),pc=pcOf(root),minor=!!m;
  const r=(pc-4+12)%12||12,a=(pc-9+12)%12||12;
  if(r<=a)return minor?[r,r+2,r+2,r,r,r]:[r,r+2,r+2,r+1,r,r];
  return minor?[-1,a,a+2,a+2,a+1,a]:[-1,a,a+2,a+2,a+2,a];
}
const shape=n=>chordFrets(n).map((f,s)=>f<0?null:{s,f}).filter(Boolean);
// keys a scale can sit in, by where the root is on the low string (used when no key is picked)
const KEYS={easy:[['A',5]],medium:[['A',5],['E',0],['G',3]],hard:[['A',5],['E',0],['G',3],['C',8],['D',10]]};

// a picked key: {pc, minor}. its chords, in order: major I ii iii IV V vi; minor i III iv V VI VII
// (the V of a minor key is major, the way most songs play it: E in A minor)
function keyChords(K){
  const steps=K.minor?[[0,1],[3,0],[5,1],[7,0],[8,0],[10,0]]:[[0,0],[2,1],[4,1],[5,0],[7,0],[9,1]];
  return steps.map(([st,m])=>PC[(K.pc+st)%12]+(m?'m':''));
}
const keyName=K=>PC[K.pc]+(K.minor?' minor':' major');
// where the key sits on the neck: its root on the low E string, or on the A string (5 frets lower) when the
// low E root would be up past fret 9, so nothing goes too high up the neck
const rootFret=K=>{const r=(K.pc-4+12)%12;return r>9?r-5:r};
// the scales for a key: its pentatonic (one box) and its full scale, rooted on the low E string
function keyScale(K,full){
  const r=rootFret(K);
  if(full)return scaleNotes(K.pc,K.minor?[0,2,3,5,7,8,10]:MAJOR,...majorWin(r));
  return K.minor?scaleNotes(K.pc,MINOR_PENT,r,r+3):scaleNotes(K.pc,MAJ_PENT,Math.max(0,r-1),r+2);
}
// pairs and progressions as positions in keyChords (0 is the home chord)
const KEY_PAIRS={easy:[[0,3],[0,4],[0,5],[3,4]],medium:[[0,3],[0,4],[0,5],[3,4],[1,4],[5,3],[0,2],[2,5],[1,3]],
  hard:[[0,1],[0,2],[1,4],[2,5],[3,5],[1,2],[4,5],[0,3],[3,4]]};
const KEY_PROGS={easy:[[0,3,0,4],[0,4,0,3],[0,5,0,5]],medium:[[0,3,4,0],[0,4,5,3],[5,3,0,4],[0,5,3,4]],hard:[[0,5,3,4],[1,4,0,0],[0,2,3,4],[5,3,0,4],[0,4,5,2]]};

const GUITAR={
  changes:{name:'chord changes',what:'switch between two chords, in time',
    make(L,K){
      const kc=K&&keyChords(K);
      const pools=K?KEY_PAIRS[L].map(([a,b])=>[kc[a],kc[b]]):{easy:[['Em','Am'],['G','C'],['D','G'],['Em','G'],['C','Am'],['A','D']],
        medium:[['G','D'],['C','G'],['Am','E'],['D','A'],['Em','C'],['Dm','Am'],['E','A'],['G','Em']],
        hard:[['C','F'],['F','G'],['Bm','G'],['D','Bm'],['Am','F'],['E','B7'],['F','Dm']]}[L];
      let i=0,k=0;
      return ()=>{
        const pair=pools[Math.floor(k/4)%pools.length];k++;
        const per=L==='easy'?1:L==='medium'?2:4,ev=[];   // strums per bar: one, two, or four
        for(let j=0;j<per;j++){const c=L==='hard'?pair[j<2?0:1]:pair[i%2];ev.push({t:j*4/per,d:4/per,kind:'chord',notes:shape(c),label:j===0||L==='hard'&&j===2?c:''})}
        i++;return {events:ev};
      };
    }},
  spider:{name:'spider',what:'1 2 3 4, one finger per fret, across every string',keyWhat:'every fret, so it steps outside the key: it starts at the key\'s root',
    make(L,K){
      const order=L==='hard'?[0,2,1,3]:[0,1,2,3],r=K?rootFret(K):5,home=r===0?7:r>7?r-5:r;let pos=home;const st={q:[]};   // open E goes up to the E on the A string; high roots move to the A string
      const fill=()=>{
        for(let s=0;s<NS;s++)for(const o of order)st.q.push({s,f:pos+o});
        for(let s=NS-1;s>=0;s--)for(const o of [...order].reverse())st.q.push({s,f:pos+o});
        if(L!=='easy')pos=pos>=home+4?home:pos+1;
      };
      return streamBars(st,s=>{if(!s.q.length)fill();return s.q.shift()},L==='easy'?4:8);
    }},
  scales:{name:'scales',what:'pentatonic and major, up and down',keyWhat:'the key\'s pentatonic, then its full scale on medium and hard',
    make(L,K){
      const st={q:[],k:0};
      const fill=()=>{
        let ns,full;
        if(K){full=L!=='easy'&&st.k%2===1;ns=keyScale(K,full)}
        else{const [n,r]=KEYS[L][st.k%KEYS[L].length];full=L==='hard'&&st.k%2===1;ns=full?scaleNotes(pcOf(n),MAJOR,...majorWin(r)):scaleNotes(pcOf(n),MINOR_PENT,r,r+3)}
        st.k++;
        let seq=upDown(ns);
        if(L==='hard'&&!full){seq=[];for(let i=0;i+3<ns.length;i++)seq.push(...ns.slice(i,i+4));for(let i=ns.length-1;i-3>=0;i--)seq.push(...ns.slice(i-3,i+1).reverse())}
        st.q.push(...seq);
      };
      return streamBars(st,s=>{if(!s.q.length)fill();return s.q.shift()},L==='easy'?4:8);
    }},
  skipping:{name:'string skipping',what:'jump over a string without hitting it',keyWhat:'jump over a string, on the key\'s pentatonic',
    make(L,K){
      const st={q:[],k:0};
      const fill=()=>{
        let ns;
        if(K)ns=keyScale(K,false);
        else{const [n,r]=KEYS[L==='easy'?'easy':'medium'][st.k++%(L==='easy'?1:3)];ns=scaleNotes(pcOf(n),MINOR_PENT,r,r+3)}
        const by=s=>ns.filter(x=>x.s===s),gap=L==='hard'?3:2,up=[];
        for(let s=0;s+gap<NS;s++)up.push(...by(s),...by(s+gap));
        st.q.push(...up,...[...up].reverse());
      };
      return streamBars(st,s=>{if(!s.q.length)fill();return s.q.shift()},L==='easy'?4:8);
    }},
  strumming:{name:'strumming',what:'down and up strums in a pattern',keyWhat:'down and up strums, over the key\'s chords',
    make(L,K){
      // patterns on an eighth-note grid: D down, U up, . a miss (keep your hand moving)
      const pats={easy:['D.D.D.D.','D...D...','D.D.D.D.'],medium:['D.DU.UDU','D.D.DUDU','DUDUDUDU','D.DUD.DU'],hard:['D.DU.UDU','DUDU.UDU','D.DU.U.U','.UDU.UDU']}[L];
      const kc=K&&keyChords(K);
      const progs=[['G','C','D','G'],['Em','C','G','D'],['Am','F','C','G'],['C','G','Am','F'],['D','A','Bm','G']];
      const pool=K?KEY_PROGS[L].map(p=>p.map(i=>kc[i])):L==='easy'?[['G','C','G','D'],['Em','Am','Em','Am'],['A','D','A','D']]:progs;
      let k=0;
      return ()=>{
        const prog=pool[Math.floor(k/4)%pool.length],c=prog[k%4],p=pats[Math.floor(k/4)%pats.length];k++;
        const ev=[];
        for(let i=0;i<8;i++){if(p[i]==='.')continue;ev.push({t:i/2,d:.5,kind:'strum',dir:p[i],notes:shape(c),label:ev.length?'':c})}
        return {events:ev};
      };
    }},
};

/* ---------- bass ---------- */
// progressions as scale degrees (semitones above the key) and chord quality
const PROGS={easy:[[0,5,7,0]],medium:[[0,5,7,0],[0,9,5,7]],hard:[[0,9,5,7],[0,5,9,7],[0,7,9,5]]};
const BKEYS={easy:[['A',5]],medium:[['A',5],['G',3],['C',8]],hard:[['A',5],['G',3],['C',8],['E',0],['D',5]]};
// in a picked key: a chord's root and whether it's minor, from its name
const chordInfo=n=>({pc:pcOf(n.replace(/m$/,'')),minor:/m$/.test(n)});
const keyPcs=K=>(K.minor?[0,2,3,5,7,8,10]:MAJOR).map(i=>(K.pc+i)%12);
// chord tones by stacking the key's scale in thirds, from scale degree deg (0 = the key's root): the notes stay in key
function stackThirds(K,deg,n,near){
  const sc=keyPcs(K),root=rootAt(sc[deg],near),rm=TUNING[root.s]+root.f,out=[];
  for(let k=0;k<n;k++)out.push(rm+((sc[(deg+2*k)%7]-sc[deg]+12)%12));
  // keep each note above the one before
  for(let k=1;k<out.length;k++)while(out[k]<=out[k-1])out[k]+=12;
  return {root,ms:out};
}
const BLUES_IDX=[0,0,0,0,3,3,0,0,4,3,0,4];   // the 12-bar form, as positions in keyChords: I, IV and V
const BASS={
  rfo:{name:'root fifth octave',what:'the root, the fifth above it, the root an octave up',keyWhat:'root, fifth, octave, over the key\'s chords',
    make(L,K){
      let k=0;const kc=K&&keyChords(K);
      return ()=>{
        let pc,label,r;
        if(K){const prog=KEY_PROGS[L][Math.floor(k/4)%KEY_PROGS[L].length],c=kc[prog[k%4]];pc=chordInfo(c).pc;label=c;r=rootAt(pc,rootFret(K))}
        else{const key=BKEYS[L][Math.floor(k/8)%BKEYS[L].length],prog=PROGS[L][Math.floor(k/4)%PROGS[L].length],deg=prog[k%4];pc=(pcOf(key[0])+deg)%12;label=PC[pc]+(deg===9?'m':'');r=rootAt(pc,key[1])}
        k++;
        const R0={s:r.s,f:r.f},F5={s:r.s+1,f:r.f+2},O8={s:r.s+2,f:r.f+2};
        const seq=L==='easy'?[R0,F5]:L==='medium'?[R0,F5,O8,F5]:[R0,R0,F5,F5,O8,O8,F5,F5];
        const ev=rhythm(seq.length).map((x,i)=>note(x.t,x.d,seq[i].s,seq[i].f));
        ev[0].label=label;
        return {events:ev};
      };
    }},
  walking:{name:'walking lines',what:'a 12-bar blues, one note per beat',keyWhat:'a 12-bar form on the key\'s I, IV and V, one note per beat, every note in the key',
    make(L,K){
      const BLUES=[0,0,0,0,5,5,0,0,7,5,0,7];let k=0;
      const keys=L==='easy'?[['A',5]]:[['A',5],['E',0],['G',3]];
      const kc=K&&keyChords(K),sc=K&&keyPcs(K);
      return ()=>{
        let rm,nm,third,label,near;
        if(K){
          const bar=k%12,c=kc[BLUES_IDX[bar]],nc=kc[BLUES_IDX[(bar+1)%12]],ci=chordInfo(c);near=rootFret(K);
          const root=rootAt(ci.pc,near),nr=rootAt(chordInfo(nc).pc,near);
          rm=TUNING[root.s]+root.f;nm=TUNING[nr.s]+nr.f;third=ci.minor?3:4;label=c;near=root.f;
        }else{
          const key=keys[Math.floor(k/12)%keys.length],kp=pcOf(key[0]),bar=k%12,deg=BLUES[bar],nextDeg=BLUES[(bar+1)%12];
          const root=rootAt((kp+deg)%12,key[1]),nr=rootAt((kp+nextDeg)%12,key[1]);
          rm=TUNING[root.s]+root.f;nm=TUNING[nr.s]+nr.f;third=4;label=PC[(kp+deg)%12]+'7';near=root.f;
        }
        k++;
        let ms;
        if(K){
          // in a key: root, third, fifth, then the octave (easy), back down (medium, every other bar), or a step
          // of the scale next to the coming root (hard), all in the key
          if(L==='easy')ms=[rm,rm+third,rm+7,rm+12];
          else if(L==='medium')ms=k%2?[rm,rm+third,rm+7,rm+12]:[rm+12,rm+7,rm+third,rm];
          else{const inKey=m=>sc.includes(((m%12)+12)%12);let below=nm-1,above=nm+1;while(!inKey(below))below--;while(!inKey(above))above++;
            const lead=Math.abs(below-(rm+7))<=Math.abs(above-(rm+7))?below:above;ms=[rm,rm+third,rm+7,lead]}
        }else{
          const ints=L==='easy'?[0,4,7,9]:L==='medium'?(k%2?[0,4,7,9]:[12,9,7,4]):[0,4,7,null];
          ms=ints.map(i=>i===null?(nm>rm+7?nm-1:nm+1):rm+i);   // hard: the last beat leans into the next root
        }
        const ev=ms.map((m,i)=>{const p=placeMidi(m,near+1);return note(i,1,p.s,p.f)});
        ev[0].label=label;
        return {events:ev};
      };
    }},
  scales:{name:'scales',what:'major and pentatonic, up and down',keyWhat:'the key\'s pentatonic, then its full scale on medium and hard',
    make(L,K){
      const st={q:[],k:0};
      const fill=()=>{
        let ns,full,root;
        if(K){full=L!=='easy'&&st.k%2===1;ns=keyScale(K,full);root=K.pc}
        else{const [n,r]=BKEYS[L][st.k%BKEYS[L].length];const ints=L==='easy'?MINOR_PENT:(st.k+1)%2?MAJOR:(L==='hard'?MAJ_PENT:MINOR_PENT);
          full=ints===MAJOR;ns=full?scaleNotes(pcOf(n),MAJOR,...majorWin(r)):scaleNotes(pcOf(n),ints,r,r+3);root=pcOf(n)}
        st.k++;
        // a full scale: one octave from the root; a pentatonic: the whole box
        const from=full?Math.max(0,ns.findIndex(x=>(x.m-root)%12===0)):0;
        st.q.push(...upDown(full?ns.slice(from,from+8):ns));
      };
      return streamBars(st,s=>{if(!s.q.length)fill();return s.q.shift()},L==='hard'?8:4);
    }},
  crossing:{name:'string crossing',what:'move cleanly between strings',keyWhat:'arpeggios of the key\'s chords, across the strings',
    make(L,K){
      const st={q:[],p:5,k:0};
      const fill=()=>{
        if(K){
          // the key's chords as arpeggios: the home chord (easy), I IV V I (medium), I vi IV V with sevenths (hard)
          const degs=L==='easy'?[0]:L==='medium'?[0,3,4,0]:[0,5,3,4],deg=degs[st.k++%degs.length];
          const {ms,root}=stackThirds(K,deg,L==='hard'?4:3,rootFret(K)),top=ms[0]+12,up=[...ms,top];
          for(const m of upDown(up))st.q.push(placeMidi(m,root.f+1));
          return;
        }
        const p=st.p;
        if(L==='easy')for(const s of [0,1,2,3,2,1])st.q.push({s,f:p});
        else if(L==='medium')for(const [s,o] of [[0,0],[2,2],[1,0],[3,2],[1,0],[3,2],[0,0],[2,2]])st.q.push({s,f:p+o});
        else{const rm=TUNING[0]+p;for(const i of [0,3,7,10,12,10,7,3])st.q.push(placeMidi(rm+i,p+1))}   // a minor 7 arpeggio up and down
        if(L!=='easy')st.p=st.p>=7?3:st.p+2;
      };
      return streamBars(st,s=>{if(!s.q.length)fill();return s.q.shift()},L==='easy'?4:8);
    }},
  muting:{name:'muting',what:'stop the string between notes, and dead x notes',keyWhat:'stop the string between notes, on the key\'s I IV V I',
    make(L,K){
      const pats={easy:['R.R.','R.R.'],medium:['RxRxRxRx','R.RxR.Rx'],hard:['R.xR.Rx.','RRx.RxR.','.RxR.xRR']}[L];
      let k=0;const key=['A',5],prog=[0,5,7,0],kc=K&&keyChords(K);
      return ()=>{
        let pc,label,r;
        if(K){const c=kc[[0,3,4,0][k%4]];pc=chordInfo(c).pc;label=c;r=rootAt(pc,rootFret(K))}
        else{const deg=prog[k%4];pc=(pcOf(key[0])+deg)%12;label=PC[pc];r=rootAt(pc,key[1])}
        const p=pats[Math.floor(k/2)%pats.length];k++;
        const n=p.length,ev=[];
        for(let i=0;i<n;i++){const t=i*4/n,d=4/n;
          if(p[i]==='R')ev.push(note(t,d*.5,r.s,r.f));          // short: let go after half the note
          else if(p[i]==='x')ev.push({t,d,kind:'dead',notes:[{s:r.s,f:'x'}]});
          else ev.push({t,d,kind:'rest',notes:[]});}
        const first=ev.find(e=>e.kind==='note');if(first)first.label=label;
        return {events:ev};
      };
    }},
};
const DRILLS=INST==='bass'?BASS:GUITAR;
const LEVELS={easy:60,medium:80,hard:100};   // starting tempo for each level

/* ---------- state ---------- */
let prefs={drill:Object.keys(DRILLS)[0],level:'easy',bpm:60,beat:'click',countIn:true,hear:true,listen:false,endless:true,key:'',minor:false};
// stay in one key; key '' means any key
const KEYED=true;
const curKey=()=>KEYED&&prefs.key&&PC.includes(prefs.key)?{pc:pcOf(prefs.key),minor:!!prefs.minor}:null;
try{Object.assign(prefs,JSON.parse(localStorage.getItem(PREFS_KEY)||'{}'))}catch(e){}
if(!DRILLS[prefs.drill])prefs.drill=Object.keys(DRILLS)[0];
if(prefs.hear&&prefs.listen)prefs.listen=false;   // from before they took turns
const save=()=>{try{localStorage.setItem(PREFS_KEY,JSON.stringify(prefs))}catch(e){}};

let bars=[],gen=null;          // bars[i] = {events}, made on demand
const results=new Map();       // "bar:event" -> 'hit' | 'miss'
function reset(){
  gen=DRILLS[prefs.drill].make(prefs.level,curKey());bars=[];results.clear();
  if(!prefs.endless)for(let i=0;i<4;i++)bars.push(gen());
}
const barAt=i=>{if(i<0)return null;if(!prefs.endless)return bars[i%4];while(bars.length<=i)bars.push(gen());return bars[i]};

/* ---------- audio ---------- */
let fadeT=0,ctx=null,out=null,noise=null,playing=false,t0=0,b0=0,bpm=prefs.bpm,schedBeat=0,schedBar=0,schedEv=0,timer=0,firstBeat=0,cueAt=0;   // cueAt: the beat the playing starts from (after a count-in), 0 or where a double-click jumped to
const spb=()=>60/bpm;
const beatNow=()=>playing?b0+(ctx.currentTime-t0)/spb():-1.5;   // stopped: the first notes wait just past the line
const timeOf=b=>t0+(b-b0)*spb();
function audio(){
  if(ctx)return;
  ctx=new AudioContext({latencyHint:'interactive'});
  out=ctx.createGain();out.gain.value=.9;out.connect(R?R.out(ctx):ctx.destination);
  noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
}
const midiOf=(s,f)=>TUNING[s]+f;
function pluck(m,t,dur,vol=.16){
  const hz=440*2**((m-69)/12),o=ctx.createOscillator(),o2=ctx.createOscillator(),g=ctx.createGain(),lp=ctx.createBiquadFilter();
  o.type='sawtooth';o.frequency.value=hz;o2.type=INST==='bass'?'sine':'triangle';o2.frequency.value=INST==='bass'?hz:hz*2;
  lp.type='lowpass';lp.frequency.setValueAtTime(Math.min(9000,hz*(INST==='bass'?5:8)),t);lp.frequency.exponentialRampToValueAtTime(hz*1.5,t+dur);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.005);g.gain.exponentialRampToValueAtTime(.0005,t+dur);
  o.connect(lp);o2.connect(lp);lp.connect(g).connect(out);o.start(t);o2.start(t);o.stop(t+dur+.05);o2.stop(t+dur+.05);
}
function burst(t,len,type,freq,vol,q=1){
  const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;f.type=type;f.frequency.value=freq;f.Q.value=q;
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0005,t+len);s.connect(f).connect(g).connect(out);s.start(t,Math.random()*.5);s.stop(t+len+.02);
}
function tone(t,from,to,len,vol,type='sine'){
  const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+len);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0005,t+len);o.connect(g).connect(out);o.start(t);o.stop(t+len+.02);
}
// when our own click or drums sound, so the mic check doesn't take them for a dead note
const beatHits=[];const mark=t=>{beatHits.push(t);while(beatHits.length>64)beatHits.shift()};
const click=(t,accent)=>mark(t)??tone(t,accent?2000:1400,accent?1900:1300,.04,accent?.22:.13,'square');
function drums(t,half){
  // half-beat steps: kick on 1 and 3, snare on 2 and 4, hats on every eighth
  const step=((half%8)+8)%8;
  mark(t);burst(t,.04,'highpass',7500,step%2?.05:.08);
  if(step===0||step===4){mark(t);tone(t,130,45,.16,.7)}
  if(step===2||step===6){mark(t);burst(t,.16,'bandpass',1900,.32,.8);tone(t,190,160,.08,.18,'triangle')}
}
function playEvent(e,t){
  const len=Math.max(.15,e.d*spb()*(e.kind==='note'?1.1:1.6));
  if(e.kind==='note')pluck(midiOf(e.notes[0].s,e.notes[0].f),t,Math.min(2,len));
  else if(e.kind==='chord'||e.kind==='strum'){
    const ns=[...e.notes].sort((a,b)=>a.s-b.s);if(e.dir==='U')ns.reverse();
    ns.forEach((n,i)=>pluck(midiOf(n.s,n.f),t+i*.018,Math.min(2.2,len),.11));
  }else if(e.kind==='dead')burst(t,.05,'bandpass',INST==='bass'?400:900,.25,1.5);
}
function schedule(){
  if(!playing)return;
  const horizon=ctx.currentTime+.15;
  // the beat: count-in clicks, then the click or the drums, in half-beat steps
  while(timeOf(schedBeat)<horizon){
    const t=timeOf(schedBeat),whole=Number.isInteger(schedBeat);
    if(schedBeat<cueAt){if(whole&&prefs.countIn)click(t,schedBeat===firstBeat)}   // no count-in: one quiet beat to get ready
    else if(prefs.beat==='click'){if(whole)click(t,schedBeat%4===0)}
    else if(prefs.beat==='drums')drums(t,Math.round(schedBeat*2));
    schedBeat+=.5;
  }
  // the notes, if hear it is on (not while listening: the mic would hear them and count them as yours)
  for(;;){
    const bar=barAt(schedBar);if(!bar)break;
    if(schedEv>=bar.events.length){schedBar++;schedEv=0;continue}
    const e=bar.events[schedEv],B=schedBar*4+e.t;if(timeOf(B)>=horizon)break;
    if(prefs.hear&&timeOf(B)>ctx.currentTime-.02)playEvent(e,Math.max(timeOf(B),ctx.currentTime));
    schedEv++;
  }
}
async function start(){
  audio();await ctx.resume();
  // stop fades the sound out; starting again right away (switching drill or level mid-play) must bring it back
  clearTimeout(fadeT);out.gain.cancelScheduledValues(ctx.currentTime);out.gain.setValueAtTime(.9,ctx.currentTime);
  reset();bpm=prefs.bpm;
  cueAt=0;firstBeat=prefs.countIn?-4:-1;b0=firstBeat;t0=ctx.currentTime+.12;schedBeat=firstBeat;schedBar=0;schedEv=0;
  playing=true;timer=setInterval(schedule,25);schedule();
  say(prefs.countIn?'count in: 4 3 2 1, then play from the line.':'play from the line.');
  if(prefs.listen)await startListening();
  ui();
}
function stop(){
  playing=false;clearInterval(timer);
  if(ctx){const t=ctx.currentTime;out.gain.setTargetAtTime(0,t,.02);fadeT=setTimeout(()=>{if(!playing&&out){out.gain.cancelScheduledValues(ctx.currentTime);out.gain.value=.9}},200)}
  stopListening();firstBeat=prefs.countIn?-4:-1;ui();
  const total=hits+misses;say(total?`stopped. ${hits} of ${total} notes hit`+(best>=3?`, best run ${best} in a row.`:'.'):'stopped.');
}
// double-click the tab to go back (or ahead) to the start of that bar: a count-in, then play it again.
// notes from there on are cleared so they can be hit again
async function seekBar(bar){
  bar=Math.max(0,bar);
  if(!playing){hits=misses=streak=best=0;flashes.length=0;poofs.length=0;hitAt.clear();await start();loop()}
  cueAt=bar*4;firstBeat=cueAt-(prefs.countIn?4:1);b0=firstBeat;t0=ctx.currentTime+.2;schedBeat=firstBeat;schedBar=bar;schedEv=0;
  // silence anything already scheduled past now, then bring the sound back
  out.gain.cancelScheduledValues(ctx.currentTime);out.gain.setValueAtTime(0,ctx.currentTime);out.gain.setValueAtTime(.9,ctx.currentTime+.17);   // past what was already queued (.15 s ahead)
  for(const k of [...results.keys()])if(+k.split(':')[0]>=bar){results.delete(k);hitAt.delete(k)}
  for(let i=poofs.length-1;i>=0;i--)if(poofs[i].B>=cueAt)poofs.splice(i,1);
  streak=0;heard=[];
  say(`back to bar ${bar+1}`+(prefs.countIn?': count in 4 3 2 1.':'.'));
}
// tempo changes mid-play keep your place
function setTempo(v){
  if(playing){const b=beatNow();b0=b;t0=ctx.currentTime;}
  bpm=prefs.bpm=v;save();
  if(playing){schedBeat=Math.ceil(beatNow()*2)/2}
  $('bpm').textContent=v+' bpm';
}

/* ---------- listening: did you play it? ---------- */
// pitch from the instrument mic (autocorrelation), and note starts (a jump in loudness). each note on the tab
// gets a short window around its time: a matching pitch in it is a hit; when the window closes without one, a miss
let lat=0,mic=null,an=null,buf=null,heard=[],lastRms=0,hits=0,misses=0,streak=0,best=0;
// the last few verdicts, flashed at the play line: {at (ms), ok, word}
const flashes=[];
const verdicts=[];   // every verdict word, for the test hooks
const flash=(ok,word)=>{verdicts.push(word);flashes.push({at:performance.now(),ok,word});if(flashes.length>4)flashes.shift()};
async function startListening(){
  if(mic)return;
  try{
    const want=R?.micFor('instrument')||'';
    const stream=await navigator.mediaDevices.getUserMedia({audio:{...(want?{deviceId:{exact:want}}:{}),echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
    audio();const src=R?R.micIn(ctx,stream):ctx.createMediaStreamSource(stream);
    an=ctx.createAnalyser();an.fftSize=4096;an.smoothingTimeConstant=0;src.connect(an);buf=new Float32Array(an.fftSize);mic=stream;
    // the click reaches your ears late (the speakers' delay) and your strum reaches us late (the mic's), so a strum that's
    // right on the beat is heard this much after it
    lat=Math.min(.25,(ctx.outputLatency||0)+(ctx.baseLatency||0)+(stream.getAudioTracks()[0]?.getSettings?.().latency||.01));
    const label=(stream.getAudioTracks()[0]?.label||'mic').replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)/i,'');
    say(`listening on ${label}${prefs.countIn?' after the count in':''}.`);
  }catch(e){prefs.listen=false;save();ui();say("couldn't open the mic. allow it in the browser, then try listen again.")}
}
function stopListening(){if(mic){mic.getTracks().forEach(t=>t.stop());mic=null;an=null}heard=[]}
// every animation frame: how loud, an onset if it just got much louder, a pitch if there is a clear one, and a
// chroma (how much energy sits on each of the 12 note names), which is what checks chords
let fbuf=null;const rmsHist=[];
function detect(){
  if(!an)return;
  an.getFloatTimeDomainData(buf);
  let rms=0;for(const v of buf.subarray(buf.length-1024))rms+=v*v;rms=Math.sqrt(rms/1024);
  const now=ctx.currentTime;
  // an attack: clearly louder than a moment ago. a strum over a chord still ringing only jumps a little, so the bar is
  // low; clicks and drums that get past it are thrown out by the checks after (they don't ring on)
  // compared with how loud it was about a tenth of a second ago, since a strum takes most of that to sweep the strings
  rmsHist.push({t:now,rms});while(rmsHist.length&&rmsHist[0].t<now-.2)rmsHist.shift();
  const ago=rmsHist.filter(h=>h.t<=now-.07&&h.t>=now-.14),was=ago.length?Math.min(...ago.map(h=>h.rms)):0;
  const lastOn=heard.findLast?.(h=>h.onset);
  if(rms>.01&&rms>was*1.4&&!(lastOn&&now-lastOn.t<.12))heard.push({t:now,onset:true,rms});
  lastRms=rms;
  while(heard.length&&heard[0].t<now-4)heard.shift();
  if(rms<.004)return;
  const fr={t:now,rms};
  // chroma from the spectrum, 90 Hz to 2 kHz
  if(!fbuf)fbuf=new Float32Array(an.frequencyBinCount);
  an.getFloatFrequencyData(fbuf);
  const sr=ctx.sampleRate,bw=sr/an.fftSize,ch=new Float32Array(12);
  // only the peaks count (the strings' notes and their overtones), not the room's hiss between them
  const k0=Math.ceil(90/bw),k1=Math.min(fbuf.length-1,Math.floor(2000/bw));let top=-1e9;for(let k=k0;k<k1;k++)top=Math.max(top,fbuf[k]);
  for(let k=k0;k<k1;k++)if(fbuf[k]>top-45&&fbuf[k]>=fbuf[k-1]&&fbuf[k]>=fbuf[k+1]){const pw=10**(fbuf[k]/10);ch[((Math.round(12*Math.log2(k*bw/440)+69)%12)+12)%12]+=pw}
  fr.ch=ch;
  // pitch by autocorrelation, from the lowest note this instrument has to about 1.2 kHz
  const minLag=Math.floor(sr/1200),maxLag=Math.min(buf.length/2,Math.ceil(sr/(440*2**((TUNING[0]-2-69)/12))));
  const n=buf.length-maxLag;let best=0,bestLag=0,e0=0;
  for(let i=0;i<n;i++)e0+=buf[i]*buf[i];
  const c=new Float32Array(maxLag+1);
  for(let lag=minLag;lag<=maxLag;lag++){let s=0,e1=0;for(let i=0;i<n;i+=2){s+=buf[i]*buf[i+lag];e1+=buf[i+lag]*buf[i+lag]}c[lag]=s/Math.sqrt(e0*e1/2+1e-12)*2}
  // a low note is still alike to itself a few samples on, so start looking only after the match first dips
  let from=minLag;while(from<maxLag&&c[from]>.3)from++;
  for(let lag=from;lag<=maxLag;lag++)if(c[lag]>best){best=c[lag];bestLag=lag}
  if(best>=.7){
    // the first real peak close to the best one: avoids picking an octave too low
    for(let lag=from+1;lag<bestLag;lag++)if(c[lag]>best*.9&&c[lag]>c[lag-1]&&c[lag]>=c[lag+1]){bestLag=lag;break}
    fr.m=69+12*Math.log2(sr/bestLag/440);
  }
  heard.push(fr);
}
// the energy on some note names, summed over frames, and its share of all the energy
const chromaOf=fr=>{const a=new Float32Array(12);for(const f of fr)if(f.ch)for(let i=0;i<12;i++)a[i]+=f.ch[i];return a};
const share=(a,pcs)=>{let on=0,all=0;for(let i=0;i<12;i++){all+=a[i];if(pcs.includes(i))on+=a[i]}return all?on/all:0};
const onPcs=(a,pcs)=>pcs.reduce((x,i)=>x+a[i],0);
// what a chord sounds like as note-name energy: each string and its overtones (2nd, 3rd, ... each weaker), the way
// the mic's chroma sees it, for comparing a strum with chords as they're really played
function voicingChroma(ms){
  const a=new Float32Array(12);
  for(const m of ms)for(let h=1;h<=8;h++){const hz=440*2**((m-69)/12)*h;if(hz<90||hz>2000)continue;a[((Math.round(m+12*Math.log2(h))%12)+12)%12]+=1/(h*h)}
  return a;
}
const cosine=(x,y)=>{let d=0,a=0,b=0;for(let i=0;i<12;i++){d+=x[i]*y[i];a+=x[i]*x[i];b+=y[i]*y[i]}return a&&b?d/Math.sqrt(a*b):0};
const likeness=(obs,ms)=>cosine(obs,voicingChroma(ms));
// the chords a strum is compared with: every major and minor chord, in the shape a guitar plays it
const RIVALS=PC.flatMap(n=>[n,n+'m']);
const rivalCache={};
const rivalVoicing=nm=>{if(INST!=='guitar')return null;if(!rivalCache[nm])rivalCache[nm]=chordFrets(nm).map((f,s)=>f<0?null:TUNING[s]+f).filter(x=>x!==null);return rivalCache[nm]};
// how one played thing is checked. it needs a fresh attack (an onset) near its time, and then, in the frames
// just after that attack (past the first 40 ms, where our own click or drum would be):
//   a note: the right pitch (or an octave off) in most of the pitched frames
//   a chord or strum: most of the energy on the chord's notes, and more of it than just before the attack, so a
//     chord still ringing from before, or the click landing on it, doesn't count
//   a dead note: the attack is enough
// returns 'hit', 'wrong' (played, clearly not the right notes), 'unsure' (something played, can't tell: not scored),
// or null (nothing new heard yet: a miss once the window closes)
function check(e,t,now){
  const end=t+Math.max(LATE,Math.min(.45,e.d*spb()));
  // attacks from a little early to a little late, but not into the next note's turn, so its attack isn't taken for this one
  const oEnd=Math.min(end,t+Math.max(.1,e.d*spb()-EARLY));
  const onsets=heard.filter(h=>h.onset&&h.t>=t-EARLY&&h.t<=oEnd);
  let wrong=false,unsure=false;
  for(const o of onsets){
    if(e.kind==='dead'){
      // an attack on top of our own click or drum can't be told from it: leave it unscored instead of guessing
      if(beatHits.some(b=>o.t>=b+lat-.02&&o.t<=b+lat+.15)){wrong='unsure';continue}
      return 'hit';
    }
    const post=heard.filter(h=>!h.onset&&h.t>=o.t+.04&&h.t<=o.t+.22);
    if(now<o.t+(e.d*spb()>=.4?.34:.2))continue;   // let the frames after this attack come in first (judge waits for them)
    // it has to keep sounding: a drum hit or a click dies away in a moment, a played string rings on. the moments
    // just after our own drum or click are left out of this, so one landing near the attack isn't taken for the string
    const long=e.d*spb()>=.4,clean=h=>!h.onset&&!beatHits.some(b=>h.t>=b+lat-.01&&h.t<=b+lat+.14);
    const early=heard.filter(h=>h.t>=o.t+.04&&h.t<=o.t+.2&&clean(h)),late=heard.filter(h=>h.t>=o.t+.24&&h.t<=o.t+.42&&clean(h));
    if(long&&now<o.t+.42)continue;
    const avg=x=>x.reduce((u,f)=>u+f.rms,0)/Math.max(1,x.length);
    if(long&&e.kind!=='dead'){
      // (not for quick notes, which may be stopped on purpose, as in muting: those still need their pitch held a moment)
      if(!early.length||!late.length||avg(late)<.35*avg(early))continue;
      // and something of yours has to be there at all, louder than just before, not only the room
      const pr=heard.filter(h=>h.t>=o.t-.16&&h.t<=o.t-.02&&clean(h));
      if(avg(early)<.006||avg(early)<1.1*avg(pr))continue;
    }
    if(!post.length)continue;
    // something of yours was played here (it rang on, so not our click or drum): if it's neither clearly right nor
    // clearly wrong, it isn't scored at all rather than guessed at
    unsure=true;
    const pre=heard.filter(h=>!h.onset&&h.t>=o.t-.16&&h.t<=o.t-.02);
    if(e.kind==='note'){
      const want=midiOf(e.notes[0].s,e.notes[0].f),ps=post.filter(h=>h.m!==undefined);
      const gs=ps.filter(h=>Math.abs(h.m-want)<.6||Math.abs(Math.abs(h.m-want)-12)<.6),good=gs.length>=2&&gs[gs.length-1].t-gs[0].t>=(e.d*spb()>=.4?.08:.03)?gs.length:0;   // the right pitch, held (briefly, for a quick note)
      const pc=((want%12)+12)%12,rise=onPcs(chromaOf(post),[pc])/post.length>1.3*(pre.length?onPcs(chromaOf(pre),[pc])/pre.length:0);
      if(good>=2&&good>=ps.length*.5&&rise)return 'hit';
      // wrong note only for a new note: a steady pitch after the attack whose energy grew, not one still ringing
      const ms=ps.map(h=>h.m).sort((x,y)=>x-y),mid=ms[ms.length>>1],steady=ps.filter(h=>Math.abs(h.m-mid)<.5);
      if(steady.length>=3&&steady[steady.length-1].t-steady[0].t>=.08){const mpc=((Math.round(mid)%12)+12)%12;
        if(onPcs(chromaOf(post),[mpc])/post.length>1.5*(pre.length?onPcs(chromaOf(pre),[mpc])/pre.length:0))wrong=true}
    }else{
      // which notes: from 120 ms after the attack, once a drum or click on the same beat has died away (a snare's
      // hiss would otherwise read as notes), up to the next attack
      // our own click or drum landing just after an early strum isn't the next strum
      const nextOn=heard.find(h=>h.onset&&h.t>o.t+.05&&!beatHits.some(b=>h.t>=b+lat-.02&&h.t<=b+lat+.14));
      // a strum a little early has our own drum or click landing just after it: read the chord once that has died away too
      let cStart=o.t+.12;for(const b of beatHits)if(b+lat>=o.t-.05&&b+lat<=o.t+.2)cStart=Math.max(cStart,b+lat+.16);
      const cEnd=Math.min(Math.max(o.t+.32,cStart+.15),nextOn?nextOn.t:1e9);
      if(now<cEnd)continue;   // not all in yet
      let cpost=heard.filter(h=>!h.onset&&h.t>=cStart&&h.t<=cEnd);if(cpost.length<2)cpost=heard.filter(h=>!h.onset&&h.t>=cStart&&h.t<=cStart+.15);
      const pcs=[...new Set(e.notes.map(n=>((midiOf(n.s,n.f)%12)+12)%12))],a=chromaOf(cpost.length?cpost:post);
      // the same chord strummed again is already ringing, so ask only that the strum made it louder overall
      const sh=share(a,pcs),need=Math.min(.55,pcs.length/12+.15);
      const rise=avg(post)>1.0*(pre.length?avg(pre):0);   // a ring left alone only fades
      // and it has to sound more like this chord than like any other major or minor chord, each as it's really
      // played: Em and Am share an E, and an A chord is mostly E, so counting notes isn't enough; comparing with
      // each shape's strings and their overtones is
      const mine=likeness(a,e.notes.map(n=>midiOf(n.s,n.f)));
      let rival=-1,rivalNm='';
      for(const nm of RIVALS){const v=rivalVoicing(nm);if(!v)continue;const ps=[...new Set(v.map(m=>m%12))];if(ps.length===pcs.length&&ps.every(x=>pcs.includes(x)))continue;const l=likeness(a,v);if(l>rival){rival=l;rivalNm=nm}}
      // a real guitar through a mic never matches the model exactly, so only a chord that fits clearly better beats it
      const beaten=rival>mine+.06;
      if(sh>=need&&rise&&!beaten)return 'hit';
      // wrong chord only when it's sure: a clear strum, well above the room's own noise and louder than just before,
      // that sounds like a real chord, and a different chord clearly wins. noise, talking or a bump is just missed
      const room=heard.filter(h=>!h.onset&&h.t>=o.t-2&&h.t<=o.t-.02).map(h=>h.rms).sort((x,y)=>x-y),floor=room.length?room[Math.floor(room.length*.2)]:0;
      const loud=avg(cpost.length?cpost:post),clear=loud>.02&&loud>4*floor&&avg(post)>2*(pre.length?avg(pre):0);
      if(clear&&rival>.85&&rival>mine+.12&&sh<need)wrong=true;   // and too little of it on this chord's notes
      why.set(e,{label:e.label,sh:+sh.toFixed(2),need:+need.toFixed(2),rise:+(avg(post)/(pre.length?avg(pre):1e-6)).toFixed(2),mine:+mine.toFixed(2),rival:+rival.toFixed(2),rivalNm,loud:+loud.toFixed(3),floor:+floor.toFixed(3)});
    }
  }
  return wrong===true?'wrong':wrong==='unsure'||unsure?'unsure':null;
}
// why each attempt came out as it did, kept for tuning (window.__tab.attempts)
const why=new Map(),attempts=[];
// with when it was (seconds since start) and the attacks heard near it (seconds from the note's time: minus is early)
const logAttempt=(e,v,t)=>{attempts.push({v,kind:e.kind,at:+(t-t0).toFixed(1),ons:heard.filter(h=>h.onset&&Math.abs(h.t-t)<.6).map(h=>+(h.t-t).toFixed(2)),...(why.get(e)||{})});why.delete(e);if(attempts.length>200)attempts.shift()};
const LATE=.25,EARLY=.12;   // seconds either side of a note that still count
function judge(){
  if(!an||!playing)return;
  const now=ctx.currentTime,nb=beatNow(),from=Math.max(0,Math.floor(nb/4)-2),to=Math.floor(nb/4);
  for(let bi=from;bi<=to;bi++){
    const bar=barAt(bi);if(!bar)continue;
    bar.events.forEach((e,ei)=>{
      if(e.kind==='rest')return;
      const key=bi+':'+ei;if(results.has(key)||bi*4+e.t<cueAt)return;   // notes before a jump back aren't scored
      const t=timeOf(bi*4+e.t)+lat;if(now<t-EARLY)return;
      const got=check(e,t,now),end=t+Math.max(LATE,Math.min(.45,e.d*spb()));
      if(got==='hit'){results.set(key,'hit');hitAt.set(key,performance.now());poofs.push({at:performance.now(),B:bi*4+e.t,ss:e.notes.map(n=>n.s),seed:Math.random()*6.28});hits++;streak++;best=Math.max(best,streak);logAttempt(e,'hit',t);flash(true,streak>=5?streak+' in a row':'hit')}
      // a late attack still has its sound coming in: wait for it before settling on anything but a hit
      else if(heard.some(h=>h.onset&&h.t>=t-EARLY&&h.t<=end&&now<h.t+.8))return;
      else if(now>end+.25&&got==='unsure'){results.set(key,'skip');streak=0;logAttempt(e,'skip',t)}   // not scored, but the run of hits is over
      else if(now>end+.25){
        results.set(key,'miss');misses++;streak=0;logAttempt(e,got==='wrong'?'wrong':'miss',t);
        // a pitch was heard but it wasn't this one: say so, it's a different fix from not playing at all
        flash(false,got==='wrong'?(e.kind==='note'?'wrong note':e.kind==='dead'?'missed':'wrong chord'):'missed');
      }
    });
  }
  $('score').textContent=hits+misses?`${hits}/${hits+misses}`+(streak>=3?` · ${streak} in a row`:''):'--';
}

/* ---------- drawing ---------- */
// a hit note pops: it swells and fades in a moment, and a bubble bursts where it was
const hitAt=new Map(),poofs=[],POP=220,POOF=650;
function drawPoofs(T,xOf,y){
  for(let i=poofs.length-1;i>=0;i--){
    const q=poofs[i],age=T-q.at;if(age>POOF){poofs.splice(i,1);continue}
    if(q.x===undefined)q.x=xOf(q.B);   // it bursts where the note was, and stays there while the tab moves on
    const p=age/POOF,ease=1-(1-p)*(1-p);
    for(const s of q.ss){
      const cx=q.x,cy=y(s);
      // the bubble: a ring that swells, with a little shine on it
      g.globalAlpha=(1-p)*.9;g.strokeStyle=HIT;g.lineWidth=Math.max(.5,2.5*(1-p));
      g.beginPath();g.arc(cx,cy,9+26*ease,0,6.283);g.stroke();
      g.globalAlpha=(1-p)*.7;g.fillStyle='#eafff2';g.beginPath();g.arc(cx-(4+9*ease),cy-(4+9*ease),1.5+1.5*(1-p),0,6.283);g.fill();
      // droplets flung out from it
      g.fillStyle=HIT;
      for(let k=0;k<7;k++){const a=q.seed+k*.898,d=10+34*ease;g.globalAlpha=1-p;g.beginPath();g.arc(cx+Math.cos(a)*d,cy+Math.sin(a)*d-8*p,2.6*(1-p)+.4,0,6.283);g.fill()}
    }
  }
  g.globalAlpha=1;
}
const HIT='#5dff9e',MISS='#ff4d6a';   // green and red, so a hit and a miss can't be mistaken; misses also get a slash
const cv=$('tab'),g=cv.getContext('2d');
let W=0,H=0,dpr=1;
function size(){dpr=devicePixelRatio||1;const r=cv.getBoundingClientRect();W=r.width;H=r.height;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)}
new ResizeObserver(()=>{size();if(!playing)draw()}).observe(cv);
cv.addEventListener('dblclick',e=>{
  const r=cv.getBoundingClientRect(),x=e.clientX-r.left,ppb=Math.max(64,Math.min(130,W/9)),playX=Math.max(70,W*.2);
  // before the count-in ends the line sits before bar 1; anything left of it goes to bar 1
  seekBar(Math.floor(Math.max(0,beatNow()+(x-playX)/ppb)/4));
});
function draw(){
  if(!W)size();
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
  const T=performance.now();
  // room above the strings for chord names and strum arrows; less of it when the screen is short
  const tight=H<230,top=tight?46:58,bot=H-(tight?14:22),gap=(bot-top)/(NS-1),y=s=>top+(NS-1-s)*gap,labelY=tight?13:18,arrowY=tight?31:38;
  const ppb=Math.max(64,Math.min(130,W/9)),playX=Math.max(70,W*.2),nb=beatNow();
  const xOf=b=>playX+(b-nb)*ppb;
  // beats and bars
  const firstB=Math.floor(nb-playX/ppb)-1,lastB=Math.ceil(nb+(W-playX)/ppb)+1;
  for(let b=firstB;b<=lastB;b++){
    const x=xOf(b);if(b<0)continue;
    g.fillStyle=b%4===0?'#4a3450':'#251a29';g.fillRect(Math.round(x),top,1,bot-top);   // bar lines a touch brighter than beats, string to string
  }
  // strings
  for(let s=0;s<NS;s++){g.fillStyle=s<(INST==='bass'?2:3)?'#5f4a66':'#4a3a52';g.fillRect(0,Math.round(y(s)),W,s<2?2:1)}
  // the notes
  g.textAlign='center';g.textBaseline='middle';
  const fb=Math.floor(Math.max(0,firstB)/4),lb=Math.floor(lastB/4);
  for(let bi=fb;bi<=lb;bi++){
    const bar=barAt(bi);if(!bar)continue;
    bar.events.forEach((e,ei)=>{
      if(e.kind==='rest')return;
      const B=bi*4+e.t,x=xOf(B);if(x<-40||x>W+40)return;
      const res=results.get(bi+':'+ei),past=B<nb-.05,now=Math.abs(B-nb)<.25||(nb>=B&&nb<B+e.d);
      const col=res==='hit'?HIT:res==='miss'?MISS:now?'#ff8fd8':past?'#6d5a75':'#ffe3f6';
      if(e.label){g.font='600 16px "Chakra Petch", sans-serif';g.fillStyle=past?'#6d5a75':'#d6b3ff';g.fillText(e.label,x,labelY)}
      if(e.kind==='strum'){g.font='22px VT323, monospace';g.fillStyle=col;g.fillText(e.dir==='D'?'↓':'↑',x,arrowY)}
      const showNums=!(e.kind==='strum'&&!e.label);
      // a hit note pops: it swells and fades, then it's gone
      const popAge=res==='hit'?T-(hitAt.get(bi+':'+ei)??-1e9):0;
      if(popAge>POP)return;
      const pp=res==='hit'?popAge/POP:0;
      for(const n of e.notes){
        const yy=y(n.s),txt=String(n.f);
        if(pp){g.save();g.translate(x,yy);g.scale(1+pp*.8,1+pp*.8);g.translate(-x,-yy);g.globalAlpha=1-pp}
        if(!showNums){g.fillStyle=col;g.fillRect(x-(res?2:1),yy-5,res?4:2,10);if(pp)g.restore();continue}
        const fs=Math.round(Math.max(16,Math.min(NS>4?22:24,gap*.95)));g.font=fs+'px VT323, monospace';
        const w=Math.max(14,g.measureText(txt).width+8);
        // a hit fills the box green with dark numbers; a miss is a red outline with a slash through it
        g.fillStyle=res==='hit'?HIT:'#120716';g.fillRect(x-w/2,yy-fs/2,w,fs);
        if(res==='miss'){g.strokeStyle=MISS;g.lineWidth=2;g.strokeRect(x-w/2+1,yy-fs/2+1,w-2,fs-2)}
        if(now&&!res){g.shadowColor='#ff3fb8';g.shadowBlur=10}
        g.fillStyle=res==='hit'?'#06210f':col;g.fillText(txt,x,yy+1);g.shadowBlur=0;
        if(res==='miss'){g.beginPath();g.moveTo(x-w/2+3,yy+fs/2-3);g.lineTo(x+w/2-3,yy-fs/2+3);g.stroke()}
        if(pp)g.restore();
      }
    });
  }
  drawPoofs(T,xOf,y);
  // the play line: it flashes green on a hit and red on a miss
  const nowMs=performance.now(),last=flashes[flashes.length-1],fl=last&&nowMs-last.at<260?last:null;
  g.fillStyle=fl?(fl.ok?HIT:MISS):'#ff8fd8';g.shadowColor=fl?(fl.ok?HIT:MISS):'#ff3fb8';g.shadowBlur=fl?18:8;g.fillRect(playX-(fl?2:1),top-14,fl?4:2,bot-top+28);g.shadowBlur=0;
  // the verdict, in the space left of the play line where notes have already gone by, fading over most of a second
  if(last&&nowMs-last.at<800&&playX>90){
    const a=1-(nowMs-last.at)/800,cx=(30+playX)/2,fs=Math.round(Math.min(26,Math.max(18,gap*1.1)));
    g.globalAlpha=a;g.font=`700 ${fs}px "Chakra Petch", sans-serif`;g.fillStyle=last.ok?HIT:MISS;g.textAlign='center';
    g.shadowColor=last.ok?HIT:MISS;g.shadowBlur=10;g.fillText(last.word,cx,(top+bot)/2-(1-a)*10);g.shadowBlur=0;g.globalAlpha=1;
  }
  // string names, over a strip so notes slide under them
  g.fillStyle='#120716';g.fillRect(0,top-14,30,bot-top+28);
  g.font='18px VT323, monospace';g.fillStyle='#8a6f85';g.textAlign='center';
  for(let s=0;s<NS;s++)g.fillText(NAMES[s],15,y(s)+1);
  // count-in
  if(playing&&nb<cueAt&&prefs.countIn||playing&&nb<0){g.font='700 64px "Chakra Petch", sans-serif';g.fillStyle='#ffe3f6';g.shadowColor='#ff3fb8';g.shadowBlur=18;g.fillText(String(Math.ceil(cueAt-nb)),W/2,H/2);g.shadowBlur=0}
  $('barN').textContent=nb<0?'--':String(Math.floor(nb/4)+1);
}
function loop(){if(!playing){draw();return}detect();judge();draw();requestAnimationFrame(loop)}

/* ---------- controls ---------- */
function say(t){$('msg').textContent=t}
function ui(){
  $('go').classList.toggle('on',playing);$('go').textContent=playing?'stop':'start';
  document.querySelectorAll('#drills button').forEach(b=>{b.classList.toggle('on',b.dataset.d===prefs.drill);b.setAttribute('aria-pressed',b.dataset.d===prefs.drill)});
  document.querySelectorAll('#levels button').forEach(b=>{b.classList.toggle('on',b.dataset.l===prefs.level);b.setAttribute('aria-pressed',b.dataset.l===prefs.level)});
  document.querySelectorAll('#beat button').forEach(b=>{b.classList.toggle('on',b.dataset.b===prefs.beat);b.setAttribute('aria-pressed',b.dataset.b===prefs.beat)});
  for(const k of ['countIn','hear','listen','endless']){const b=$(k);b.classList.toggle('on',!!prefs[k]);b.setAttribute('aria-pressed',!!prefs[k])}
  const K=curKey(),d=DRILLS[prefs.drill];
  $('what').textContent=K?`${keyName(K)}: ${d.keyWhat||d.what}`:d.what;
  if($('key')){$('key').value=prefs.key||'';$('mode').hidden=!K;document.querySelectorAll('#mode button').forEach(b=>{const on=(b.dataset.m==='minor')===!!prefs.minor;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)})}
  $('tempo').value=prefs.bpm;$('bpm').textContent=prefs.bpm+' bpm';
}
$('drills').innerHTML=Object.entries(DRILLS).map(([k,d])=>`<button type="button" data-d="${k}">${d.name}</button>`).join('');
function restart(){const was=playing;if(was)stop();hits=misses=streak=best=0;flashes.length=0;poofs.length=0;hitAt.clear();reset();firstBeat=prefs.countIn?-4:-1;if(was)start();else draw();ui()}
$('drills').onclick=e=>{const b=e.target.closest('button');if(!b)return;prefs.drill=b.dataset.d;save();restart()};
$('levels').onclick=e=>{const b=e.target.closest('button');if(!b)return;prefs.level=b.dataset.l;setTempo(LEVELS[prefs.level]);save();restart()};
if($('key')){
  $('key').innerHTML='<option value="">any key</option>'+PC.map(n=>`<option value="${n}">${n}</option>`).join('');
  $('key').onchange=e=>{prefs.key=e.target.value;save();restart()};
  $('mode').onclick=e=>{const b=e.target.closest('button');if(!b)return;prefs.minor=b.dataset.m==='minor';save();restart()};
}
$('beat').onclick=e=>{const b=e.target.closest('button');if(!b)return;prefs.beat=b.dataset.b;save();ui()};
$('tempo').oninput=e=>setTempo(+e.target.value);
for(const k of ['countIn','endless'])$(k).onclick=()=>{prefs[k]=!prefs[k];save();ui();if(k==='endless')restart()};
// hear it and listen take turns: the mic would hear the notes being played and count them as yours
$('hear').onclick=()=>{prefs.hear=!prefs.hear;if(prefs.hear&&prefs.listen){prefs.listen=false;stopListening();say('hear it is on, so listen is off: the mic would hear the notes too.')}save();ui()};
$('listen').onclick=async()=>{prefs.listen=!prefs.listen;if(prefs.listen&&prefs.hear){prefs.hear=false}save();ui();if(prefs.listen){if(playing)await startListening();else say('listen is on (hear it is off, so the mic only hears you). press start.')}else{stopListening();say('listen is off.')}};
$('go').onclick=()=>{if(playing)stop();else{hits=misses=streak=best=0;flashes.length=0;poofs.length=0;hitAt.clear();start().then(loop)}};
addEventListener('keydown',e=>{if(e.target.closest('input,select,textarea'))return;if(e.code==='Space'){e.preventDefault();$('go').click()}});
// leaving the unit stops it, so nothing keeps clicking in the background
addEventListener('pagehide',()=>{if(playing)stop()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){stop();say('stopped: the page was hidden. press start to go again.')}});
if(!navigator.mediaDevices?.getUserMedia)$('listen').hidden=true;

reset();ui();draw();
document.fonts?.ready.then(()=>draw());
window.__tab={verdicts,get bpm(){return bpm},listenTo(node){node=node||out;an=ctx.createAnalyser();an.fftSize=4096;an.smoothingTimeConstant=0;node.connect(an);buf=new Float32Array(an.fftSize);heard=[];return an},get ctx(){return ctx},pluck:(m,t,d,v)=>pluck(m,t,d,v),click:(t,a)=>click(t,a),get heard(){return heard},flash,hitAt,poofs,get playing(){return playing},beatNow,barAt,results,get hits(){return hits},get misses(){return misses},DRILLS,attempts};
})();
