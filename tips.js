// tips: every unit has a "tips" (or "how to read") button. Instead of a box that opens over the unit, it opens a
// section at the bottom of the page and scrolls down to it; "close" folds it away and goes back up.
// A page that fills its frame and can't scroll (guitar and bass, inside the rack) gets it as a panel that slides
// up from the bottom, with its own scroll.
(()=>{
function setup(){
  const d=document.querySelector('details.how'),sum=d&&d.querySelector('summary'),body=d&&d.querySelector('.tips');
  if(!sum||!body)return;
  const label=sum.textContent.trim();
  const st=document.createElement('style');
  st.textContent=`
.howsec{position:relative;display:grid;gap:12px;padding:16px 20px 18px;color:#efe6f3;background:linear-gradient(180deg,#1a151c,#0f0b11);border:1px solid #2e2632;box-shadow:inset 0 1px 0 #ffffff14,0 12px 30px #000a}
.howsec[hidden]{display:none!important}
.howsec .howhd{display:flex;align-items:center;justify-content:space-between;gap:12px}
.howsec h2{margin:0;font:600 20px/1.1 "Chakra Petch",sans-serif;color:#efe6f3}
.howsec .howclose{font:20px/1 VT323,monospace;color:#ff9ee0;min-height:32px;padding:0 12px;cursor:pointer;background:#1a0b1f;border:2px solid;border-color:#3a1d3f #000 #000 #3a1d3f}
.howsec .howclose:hover{background:#241029;color:#ffe3f6}
.howsec .howclose:focus-visible{outline:2px solid #ff8fd8;outline-offset:2px}
.howsec .howbody{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px 22px;position:static;inset:auto;width:auto;margin:0;padding:0;background:none;border:0;box-shadow:none;
  font:15px/1.5 "Chakra Petch",system-ui,sans-serif;color:#cbbfd2;text-shadow:none;letter-spacing:normal;text-transform:none}
.howsec .howbody p{margin:0}
.howsec .howbody b{display:block;margin:0 0 2px;font-weight:600;color:#ff9ee0}
.howsec.sheet{position:fixed;left:8px;right:8px;bottom:8px;max-height:min(70vh,560px);overflow:auto;z-index:50;box-shadow:0 -20px 60px #000c}`;
  document.head.appendChild(st);
  const sec=document.createElement('section');sec.className='howsec';sec.id='how';sec.hidden=true;sec.setAttribute('aria-label',label);
  sec.innerHTML=`<div class="howhd"><h2></h2><button type="button" class="howclose">close ↑</button></div>`;
  sec.querySelector('h2').textContent=label;
  body.className='howbody';sec.appendChild(body);
  // at the end of the page, just above the footer
  const foot=document.querySelector('footer');(foot?foot.parentNode:document.body).insertBefore(sec,foot||null);
  const canScroll=()=>getComputedStyle(document.body).overflowY!=='hidden'&&getComputedStyle(document.documentElement).overflowY!=='hidden';
  const to=y=>{try{(document.scrollingElement||document.documentElement).scrollTo({top:y,behavior:'smooth'})}catch(e){}};
  function open(){
    sec.classList.toggle('sheet',!canScroll());sec.hidden=false;sum.setAttribute('aria-expanded','true');
    if(!sec.classList.contains('sheet'))requestAnimationFrame(()=>to(sec.getBoundingClientRect().top+scrollY-12));
    sec.querySelector('.howclose').focus({preventScroll:true});
  }
  function close(){
    sec.hidden=true;sum.setAttribute('aria-expanded','false');
    const y=sum.getBoundingClientRect().top+scrollY-80;if(y<scrollY)to(Math.max(0,y));sum.focus({preventScroll:true});
  }
  sum.setAttribute('aria-controls','how');sum.setAttribute('aria-expanded','false');
  // the summary stays where it is, with the unit's own look, but never opens its old box
  sum.addEventListener('click',e=>{e.preventDefault();sec.hidden?open():close()});
  sec.querySelector('.howclose').onclick=close;
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!sec.hidden&&sec.classList.contains('sheet'))close()});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();
