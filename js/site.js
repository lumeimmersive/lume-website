/* Shared site behaviour: mobile menu, stats count-up, community painting. */
(function(){
  const body=document.body;
  const toggle=document.querySelector('.nav-toggle');
  const menu=document.querySelector('#site-menu');
  const setOpen=open=>{
    body.classList.toggle('menu-open',open);
    if(toggle) toggle.setAttribute('aria-expanded',open?'true':'false');
  };
  toggle?.addEventListener('click',()=>setOpen(!body.classList.contains('menu-open')));
  menu?.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>setOpen(false)));
  document.addEventListener('keydown',e=>{ if(e.key==='Escape') setOpen(false); });
  window.addEventListener('resize',()=>{ if(window.innerWidth>=820) setOpen(false); });

  /* Community painting: same tile-then-flower animation as the Meet Lumé deck (#community in deck-src/main.js).
     Deck pins and scrubs it over 230% of the viewport; here it plays once when #since enters view, which is smoother on a scrolling site and on mobile. */
  const grid=document.querySelector('#since .cm-grid');
  const art=document.querySelector('#since .cm-art');
  const flower=document.querySelector('#since .cm-flower');
  const copy=document.querySelector('#since .cm-copy');
  let paintingTl=null;
  if(grid&&art){
    for(let r=0;r<12;r++)for(let c=0;c<12;c++){
      const i=document.createElement('i');
      i.style.backgroundPosition=`${c/11*100}% ${r/11*100}%`;
      grid.appendChild(i);
    }
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const showFinal=()=>{
      grid.querySelectorAll('i').forEach(el=>{el.style.transform='scale(1)';el.style.opacity='1';el.style.willChange='auto'});
      if(flower) flower.style.setProperty('--r','110%');
      if(copy){copy.style.opacity='1';copy.style.transform='none'}
      art.classList.add('is-ready');
      art.classList.remove('is-animating');
    };
    if(reduce||typeof gsap==='undefined'){
      showFinal();
    }else{
      const cells=gsap.utils.shuffle([...grid.querySelectorAll('i')]);
      gsap.set(copy,{opacity:0,x:-30});
      const play=()=>{
        if(paintingTl) return;
        art.classList.add('is-animating');
        paintingTl=gsap.timeline({
          onComplete:()=>{
            art.classList.remove('is-animating');
            art.classList.add('is-ready');
            cells.forEach(el=>el.style.willChange='auto');
          }
        });
        paintingTl
          .to(copy,{opacity:1,x:0,duration:.4},0)
          .to(cells,{scale:1,opacity:1,duration:.25,ease:'back.out(2.2)',stagger:{each:.012},force3D:true},0)
          .fromTo(flower,{'--r':'0%'},{'--r':'110%',duration:1.1,ease:'power1.inOut'},'>-.1');
      };
      // Expose for screenshots / debug
      art._playPainting=play;
      art._showFinal=showFinal;
      const getTl=()=>paintingTl;
      art._getPaintingTl=getTl;
      const hold=new URLSearchParams(location.search).has('paint-hold')||window.__PAINTING_HOLD;
      if(hold){ /* screenshots seek the timeline manually */ }
      else if(!('IntersectionObserver' in window)) play();
      else{
        const io=new IntersectionObserver((entries)=>{
          if(!entries.some(e=>e.isIntersecting)) return;
          io.disconnect();
          play();
        },{threshold:0.25});
        io.observe(document.querySelector('#since')||art);
      }
    }
  }


  /* Also at Lumé: desktop prev/next scrolls one card */
  const row=document.querySelector('.posters-row');
  const prevBtn=document.querySelector('.soon-prev');
  const nextBtn=document.querySelector('.soon-next');
  if(row&&prevBtn&&nextBtn){
    const step=()=>{
      const card=row.querySelector('.poster');
      if(!card) return 0;
      const gap=parseFloat(getComputedStyle(row).columnGap||getComputedStyle(row).gap)||0;
      return card.getBoundingClientRect().width+gap;
    };
    const sync=()=>{
      const max=Math.max(0,row.scrollWidth-row.clientWidth-2);
      prevBtn.disabled=row.scrollLeft<=2;
      nextBtn.disabled=row.scrollLeft>=max;
    };
    prevBtn.addEventListener('click',()=>row.scrollBy({left:-step(),behavior:'smooth'}));
    nextBtn.addEventListener('click',()=>row.scrollBy({left:step(),behavior:'smooth'}));
    row.addEventListener('scroll',sync,{passive:true});
    window.addEventListener('resize',sync);
    sync();
  }

  const nums=[...document.querySelectorAll('.stat .num')];
  if(!nums.length) return;
  const DUR=2800; // was 1100ms; ~2.5x slower, gentle cubic ease-out
  const STAGGER=200;
  let run=0, timers=[];
  const animate=(el,id)=>{
    const to=parseFloat(el.getAttribute('data-to')||'0');
    const suf=el.getAttribute('data-suf')||'';
    const start=performance.now();
    const step=now=>{
      if(id!==run) return;
      const t=Math.min(1,(now-start)/DUR);
      const eased=1-Math.pow(1-t,3);
      el.textContent=Math.round(to*eased)+suf;
      if(t<1) requestAnimationFrame(step);
      else el.textContent=Math.round(to)+suf;
    };
    el.textContent='0'+suf;
    requestAnimationFrame(step);
  };
  const reset=()=>{
    run++; timers.forEach(clearTimeout); timers=[];
    nums.forEach(n=>{ n.textContent='0'+(n.getAttribute('data-suf')||''); });
  };
  const startAll=()=>{
    reset(); const id=run;
    nums.forEach((n,i)=>timers.push(setTimeout(()=>animate(n,id), i*STAGGER)));
  };
  if(!('IntersectionObserver' in window)){ startAll(); return; }
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // Replays every time the stats row scrolls into view (from above or below); resets once fully out of view.
  const target=nums[0].closest('.stats')||nums[0].parentElement.parentElement||nums[0];
  let visible=false;
  const io=new IntersectionObserver((entries)=>{
    const e=entries[entries.length-1];
    if(e.isIntersecting&&e.intersectionRatio>=0.3){ if(!visible){ visible=true; startAll(); } }
    else if(!e.isIntersecting){ visible=false; reset(); }
  },{threshold:[0,0.3]});
  io.observe(target);
})();


/* Tracing clip: play the visible crop on view; poster only when motion is reduced. */
(function(){
  const clips=[...document.querySelectorAll('#tracing .trace-clip')];
  if(!clips.length) return;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){
    clips.forEach(v=>{ v.removeAttribute('autoplay'); v.pause(); });
    return;
  }
  const visible=()=>clips.filter(v=>getComputedStyle(v).display!=='none');
  const sync=play=>{
    clips.forEach(v=>{
      const on=getComputedStyle(v).display!=='none';
      if(on&&play){ v.preload='auto'; v.muted=true; const p=v.play(); if(p&&p.catch) p.catch(()=>{}); }
      else v.pause();
    });
  };
  const section=document.querySelector('#tracing');
  if(!('IntersectionObserver' in window)){ sync(true); return; }
  const io=new IntersectionObserver((ents)=>{
    sync(ents.some(e=>e.isIntersecting));
  },{threshold:0.2});
  io.observe(section||clips[0]);
  matchMedia('(min-width:821px)').addEventListener('change',()=>{
    if(section&&section.getBoundingClientRect().bottom>0&&section.getBoundingClientRect().top<innerHeight) sync(true);
  });
})();


/* Workshop card slideshows: 1s infinite crossfade, always auto-advances on screen. */
(function(){
  const INTERVAL=2000;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduce){
    document.documentElement.style.setProperty('--teaser-fade','0.4s');
  }
  document.querySelectorAll('.teaser-slides').forEach(root=>{
    const track=root.querySelector('.teaser-track');
    const slides=[...root.querySelectorAll('.teaser-slide')];
    if(!track||!slides.length) return;
    root.dataset.count=String(slides.length);
    slides.forEach((s,i)=>s.setAttribute('aria-hidden', i===0?'false':'true'));
    if(slides.length<2) return;

    const dots=document.createElement('div');
    dots.className='teaser-dots';
    dots.setAttribute('role','tablist');
    dots.setAttribute('aria-label','Slides');
    slides.forEach((_,i)=>{
      const b=document.createElement('button');
      b.type='button';
      b.className='teaser-dot'+(i===0?' is-on':'');
      b.setAttribute('role','tab');
      b.setAttribute('aria-label','Slide '+(i+1)+' of '+slides.length);
      b.addEventListener('click',e=>{ e.stopPropagation(); go(i); start(); });
      dots.appendChild(b);
    });
    root.appendChild(dots);
    const dotBtns=[...dots.querySelectorAll('.teaser-dot')];

    let i=0, timer=null, onScreen=false, pageVisible=document.visibilityState==='visible';
    const setI=n=>{
      i=((n%slides.length)+slides.length)%slides.length;
      slides.forEach((s,j)=>{
        s.classList.toggle('is-on', j===i);
        s.setAttribute('aria-hidden', j===i?'false':'true');
      });
      dotBtns.forEach((d,j)=>d.classList.toggle('is-on', j===i));
    };
    const go=n=>setI(n);
    const stop=()=>{ if(timer){ clearInterval(timer); timer=null; } };
    const start=()=>{
      stop();
      if(!onScreen||!pageVisible) return;
      timer=setInterval(()=>go(i+1), INTERVAL);
    };

    let sx=0, sy=0, tracking=false;
    const onDown=e=>{
      if(e.target.closest && e.target.closest('.teaser-dot')) return;
      const p=e.touches?e.touches[0]:e;
      sx=p.clientX; sy=p.clientY; tracking=true;
    };
    const onUp=e=>{
      if(!tracking) return;
      tracking=false;
      const p=e.changedTouches?e.changedTouches[0]:e;
      const dx=p.clientX-sx, dy=p.clientY-sy;
      if(Math.abs(dx)<36 || Math.abs(dx)<Math.abs(dy)) return;
      go(i+(dx<0?1:-1));
      start();
    };
    root.addEventListener('pointerdown', onDown);
    root.addEventListener('pointerup', onUp);
    root.addEventListener('pointercancel', ()=>{ tracking=false; });

    document.addEventListener('visibilitychange', ()=>{
      pageVisible=document.visibilityState==='visible';
      if(pageVisible) start(); else stop();
    });

    if('IntersectionObserver' in window){
      const io=new IntersectionObserver(ents=>{
        onScreen=ents.some(e=>e.isIntersecting);
        if(onScreen) start(); else stop();
      },{threshold:0.35});
      io.observe(root);
    } else { onScreen=true; start(); }
  });
  /* "Next up" line on the home page: first upcoming event in data/events.json (built at deploy time).
     Same format as the original copy: NEXT UP · DEC 11 · AFTERGLOW FRIDAY. Stays hidden (empty) if the data can't load, so a stale date never shows. */
  const nextUp=document.querySelector('.soon-nextup');
  if(nextUp){
    fetch('data/events.json',{cache:'no-cache'}).then(r=>r.ok?r.json():Promise.reject()).then(j=>{
      const now=Date.now();
      const e=(j.events||[]).filter(x=>new Date(x.end)>now).sort((a,b)=>new Date(a.start)-new Date(b.start))[0];
      if(!e){nextUp.textContent='';return}
      const d=new Date(e.start);
      const day=new Intl.DateTimeFormat('en-US',{timeZone:'America/Vancouver',month:'short',day:'numeric'}).format(d);
      nextUp.textContent=('NEXT UP · '+day+' · '+e.name).toUpperCase();
    }).catch(()=>{nextUp.textContent=''});
  }
})();
