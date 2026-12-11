/* Halo page mock-up (halo-v2.html): same cobalt lightbox animation as js/halo.js, but with a shorter pinned scroll.
   Phones pin for 150% of a screen (was 320%), larger screens for 220%. Also highlights the style tag that matches the artwork on show. */
(function(){
  const $$=(s,c=document)=>[...c.querySelectorAll(s)];
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

  if(window.gsap&&window.ScrollTrigger&&document.querySelector('#halo .halo-svg')){
    gsap.registerPlugin(ScrollTrigger);
    const P={desk:'95,140 125,118 205,118 175,140',flat:'110,143 150,113 300,113 260,143',lift:'140,130 166,42 316,42 290,130'};
    const sts=$$('#halo .st');
    const setSt=i=>sts.forEach((s,j)=>s.classList.toggle('on',j===i));
    gsap.set('#halo .halo-svg .stool',{opacity:0,x:45,y:-35});
    gsap.set('#halo .halo-svg .cup,#halo .halo-svg .panel',{opacity:0});
    gsap.set('#halo .halo-svg .box,#halo .halo-svg .seam',{strokeDasharray:1400,strokeDashoffset:1400});
    const htl=gsap.timeline()
      .to('#halo .halo-svg .box',{strokeDashoffset:0,duration:.8,ease:'power2.inOut'})
      .to('#halo .halo-svg .seam',{strokeDashoffset:0,duration:.4},'-=.3')
      .addLabel('s1').to({}, {duration:.5})
      .to('#halo .halo-svg .seam',{opacity:0,duration:.3},'s1+=.5')
      .to('#halo .halo-svg .stool',{opacity:1,x:0,y:0,duration:.6,ease:'power3.out'},'<')
      .to('#halo .halo-svg .cup',{opacity:1,duration:.3},'<.2')
      .to('#halo .halo-svg .panel',{opacity:1,duration:.3},'<')
      .addLabel('s2').to({}, {duration:.5})
      .to('#halo .halo-svg .panel',{attr:{points:P.flat},fill:'rgba(215,35,34,1)',duration:.6,ease:'power2.inOut'},'s2+=.5')
      .to('#halo .halo-svg .panel-glow',{opacity:.95,duration:.6},'<.2')
      .to('#halo, #halo .stage',{backgroundColor:'#1a35a6',duration:.6},'<')
      .addLabel('s3').to({}, {duration:.5})
      .to('#halo .halo-svg .panel',{attr:{points:P.lift},duration:.7,ease:'power2.inOut'},'s3+=.5')
      .to('#halo .halo-svg .panel-glow',{attr:{points:P.lift},opacity:.7,duration:.7,ease:'power2.inOut'},'<')
      .to({}, {duration:.5});
    const stateAt=t=>t<htl.labels.s1+.5?0:t<htl.labels.s2+.5?1:t<htl.labels.s3+.5?2:3;
    if(reduce){
      htl.progress(1); setSt(3);          // no pin, no motion: show the finished lightbox
    }else{
      setSt(0);
      const mm=gsap.matchMedia();
      const make=end=>ScrollTrigger.create({
        trigger:'#halo',start:'top top',end:end,pin:true,scrub:.6,animation:htl,anticipatePin:1,
        onUpdate:self=>setSt(stateAt(htl.duration()*self.progress))
      });
      mm.add('(max-width: 900px)',()=>{const st=make('+=150%');return()=>st.kill()});
      mm.add('(min-width: 901px)',()=>{const st=make('+=220%');return()=>st.kill()});
      gsap.from('#halo .halo-text > *',{opacity:0,y:40,stagger:.12,duration:1,ease:'power3.out',scrollTrigger:{trigger:'#halo',start:'top 70%'}});
    }
  }

  /* Light-in-art carousel: light up the style tag that matches the slide on show. */
  const slides=$$('#light .teaser-slide');
  const tags=$$('#light .examples-styles li');
  if(slides.length&&tags.length){
    const sync=()=>{
      const on=slides.find(s=>s.classList.contains('is-on'));
      const style=on&&on.dataset.style;
      tags.forEach(t=>t.classList.toggle('is-on',!!style&&t.dataset.style===style));
      const cap=document.querySelector('#light .light-cap');
      if(cap&&on&&on.dataset.cap) cap.innerHTML=on.dataset.cap;
    };
    const mo=new MutationObserver(sync);
    slides.forEach(s=>mo.observe(s,{attributes:true,attributeFilter:['class']}));
    sync();
  }
})();
