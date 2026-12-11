/* Events page: one card per series. Afterglow florals and Pet Portraits are one class with a theme switch.
   Dates come from data/events.json (built at deploy time). No API key is loaded here.
   Book opens Luma checkout; when a ticket type id is known, it is preselected via data-luma-ticket-type. */
(function(){
  const root=document.getElementById('up');
  if(!root) return;
  const TZ='America/Vancouver';
  const PILL_CAP=4;
  const filtersEl=document.querySelector('#workshops .up-filters')||root.querySelector('.up-filters');
  const cardsEl=root.querySelector('.up-cards');
  const statusEl=root.querySelector('.up-status');
  const fallback=document.getElementById('cal-fallback');

  const fmt=(o,d)=>new Intl.DateTimeFormat('en-US',{timeZone:TZ,...o}).format(d);
  const fmtPrice=p=>p?('$'+(p.cents/100).toFixed(p.cents%100?2:0)+' '+p.currency):'';
  const money=(p, list)=>{
    if(!p && !(list&&list.length)) return '';
    const prices=(list||[]).map(x=>x&&x.price).filter(Boolean);
    const keys=[...new Set(prices.map(x=>x.cents+'|'+x.currency))];
    return (keys.length>1?'From ':'')+fmtPrice(p||prices[0]);
  };
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const IMG_SIZE={
    'img/events/luma-5c66cdfd.webp':[800,800],
    'img/events/luma-917b7cf0.webp':[800,800],
    'img/events/luma-bcf67c38.webp':[800,800],
    'img/room.webp':[1440,1920],
    'img/poster-wine-cheese.webp':[1200,1200],
    'img/event-group.webp':[1870,1288],
    'img/afterglow-floral-poster.webp':[720,720],
    'img/afterglow-pet-poster.webp':[720,720],
    'img/afterglow-city-poster.webp':[720,720],
    'img/wine-tasting-poster.webp':[720,720],
    'img/popup-poster.webp':[720,720],
    'img/events/luma-cfac2143.webp':[450,800]
  };
  const imgSize=(src, sess)=>{
    if(sess&&sess.imageWidth&&sess.imageHeight) return [sess.imageWidth,sess.imageHeight];
    return IMG_SIZE[src]||(src&&src.startsWith('img/events/luma-')?[800,800]:[800,800]);
  };
  const hasTag=(e,name)=>{
    if(!name) return false;
    const want=String(name).toLowerCase();
    return (e.tags||[]).some(t=>String(t).toLowerCase()===want);
  };
  const cardTags=g=>g.tags||(g.tag?[g.tag]:[]);
  const matchesCard=(e,g)=>cardTags(g).some(t=>hasTag(e,t));
  const pillLabel=d=>{
    const day=fmt({weekday:'short',month:'short',day:'numeric'},d);
    let t=fmt({hour:'numeric',minute:'2-digit'},d);
    t=t.replace(':00','').replace(' AM','am').replace(' PM','pm');
    return day+' · '+t;
  };

  const CATALOG=[
    {
      series:'Afterglow', category:'Workshop', id:'afterglow',
      themes:[
        {id:'florals',label:'Florals',alt:'Painting florals in an Afterglow class',blurb:'Custom Lumé branded elegant florals.',anchor:'afterglow-florals',
          video:{mp4:'img/afterglow-floral.mp4',webm:'img/afterglow-floral.webm',poster:'img/afterglow-floral-poster.webp'}},
        {id:'pet',label:'Pet Portraits',alt:'Painting a pet portrait in an Afterglow class',blurb:'Your fur baby, favourite cat meme or just something super cute? Send us a photo and we’ll optimize it for our lightboxes.',anchor:'pet-portraits',
          video:{mp4:'img/afterglow-pet.mp4',webm:'img/afterglow-pet.webm',poster:'img/afterglow-pet-poster.webp'}}
      ],
      theme:'florals',
      tag:'Afterglow'
    },
    {
      series:'Art & Wine Tasting', category:'Tasting', id:'wine',
      image:'img/events/luma-cfac2143.webp', alt:'Guests at an Art & Wine Tasting at Lumé',
      soon:'Dates coming soon',
      tags:['Wine & Art Tasting','Around the studio'],
      video:{mp4:'img/wine-tasting.mp4',webm:'img/wine-tasting.webm',poster:'img/wine-tasting-poster.webp'}
    },
    {
      series:'Afterglow City', category:'Workshop', id:'afterglow-city',
      image:'img/afterglow-city-poster.webp', alt:'Painting a city scene in an Afterglow City class',
      blurb:'Pick from a range of cityscapes and iconic landmarks, each hand-drawn by our Lumé Artists, and build a world of endless possibilities.',
      soon:'Dates coming soon',
      tag:'Afterglow City',
      video:{mp4:'img/afterglow-city.mp4',webm:'img/afterglow-city.webm',poster:'img/afterglow-city-poster.webp'}
    },
    {
      series:'Pop Up', category:'Pop-up', chip:'Pop Up', id:'popup',
      image:'img/popup-poster.webp', alt:'A brand pop-up at Lumé',
      blurb:'Brands and creatives host pop-ups and collabs in our Howe St studio.',
      tba:'Next pop-up TBA. Want to host yours at Lumé?',
      tags:['Pop up','Pop-up','Popup'],
      collab:{label:'Collab with us',href:'mailto:lumeyvr@gmail.com?subject=Pop-up%20collab%20with%20Lum%C3%A9'},
      video:{mp4:'img/popup.mp4',webm:'img/popup.webm',poster:'img/popup-poster.webp'}
    },
    {
      series:'Corporate & Private Bookings', category:'Corporate', chip:'Corporate / Private booking', id:'corporate',
      image:'img/event-group.webp', alt:'A group at Lumé',
      soon:null,
      enquire:{label:'Enquire',href:'#',placeholder:true}
    }
  ];

  function ticketId(session, theme){
    const list=session&&session.tickets||[];
    const pet=list.find(t=>/pet/i.test(t.name));
    const floral=list.find(t=>/bloom|floral|standard/i.test(t.name)&&!/pet/i.test(t.name));
    if(theme==='pet') return pet&&pet.id;
    return (floral&&floral.id)||null;
  }

  function bookAttrs(s, theme){
    if(!s||!s.url) return '';
    const label=s.soldOut?'Join waitlist':s.approval?'Request to join':'Book';
    const tt=ticketId(s, theme);
    const luma=s.id?` data-luma-action="checkout" data-luma-event-id="${esc(s.id)}"`:'';
    const typ=tt?` data-luma-ticket-type="${esc(tt)}"`:'';
    const href=esc(s.url)+(tt?'?tt='+esc(tt):'');
    return `<a class="btn"${luma}${typ} href="${href}" target="_blank" rel="noopener">${label}</a>`;
  }


  const reduceMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

  function renderMedia(theme, fallback, alt, session, cardVideo){
    const v=(theme&&theme.video)||cardVideo;
    const still=(v&&v.poster)||(theme&&theme.image)||fallback||'';
    const [w,h]=imgSize(still||'', session&&!v?session:null);
    if(v && !reduceMotion()){
      const tid=(theme&&theme.id)||'';
      return `<div class="up-media"><video class="up-clip" muted loop playsinline autoplay poster="${esc(v.poster)}" width="720" height="720" data-theme="${esc(tid)}">
        <source src="${esc(v.mp4)}" type="video/mp4">
        <source src="${esc(v.webm)}" type="video/webm">
      </video></div>`;
    }
    return `<div class="up-media"><img src="${esc(still)}" alt="${esc(alt||'')}" width="${w}" height="${h}"></div>`;
  }

  function playClips(){
    if(reduceMotion()) return;
    root.querySelectorAll('.up-clip').forEach(v=>{ v.muted=true; const p=v.play(); if(p&&p.catch) p.catch(()=>{}); });
  }


  function updateSelection(card, g){
    if(!g.sessions||!g.sessions.length) return;
    const sel=g.sessions[g.sel]||g.sessions[0];
    card.querySelectorAll('.up-pill,.up-tile').forEach(el=>{
      const on=+el.dataset.i===g.sel;
      el.classList.toggle('is-on', on);
      el.setAttribute('aria-pressed', String(on));
    });
    const price=card.querySelector('.up-price');
    if(price) price.textContent=sel.price?money(sel.price,g.sessions):'';
    const book=card.querySelector('.up-book');
    if(book){
      book.innerHTML=bookAttrs(sel, g.theme);
      if(window.luma&&window.luma.initCheckout) window.luma.initCheckout();
    }
    const hasClip=(g.themes||[]).some(t=>t.video)||!!g.video;
    const img=card.querySelector('.up-media img');
    if(!hasClip && img && sel.image){
      const [w,h]=imgSize(sel.image, sel);
      img.src=sel.image;
      img.width=w; img.height=h;
    }
  }

  let cards=[], filter='All';

  function renderCard(g){
    const theme=(g.themes||[]).find(t=>t.id===g.theme)||(g.themes||[])[0];
    const alt=(theme&&theme.alt)||g.alt||'';
    const blurb=theme?theme.blurb:g.blurb||'';
    const selCover=(g.sessions&&(g.sessions[g.sel]||g.sessions[0]))||null;
    // Theme clips (Afterglow) stay on the theme; other cards use the selected session's Luma cover.
    const fallback=(theme&&theme.video)?g.image:((selCover&&selCover.image)||g.image);
    const media=renderMedia(theme, fallback, alt, selCover, g.video);
    const title=g.series;
    const themes=g.themes?`<div class="up-themes" role="group" aria-label="Afterglow theme">${g.themes.map(t=>`<button type="button" class="up-theme${t.id===g.theme?' is-on':''}" data-theme="${t.id}" aria-pressed="${t.id===g.theme}">${esc(t.label)}</button>`).join('')}</div>`:'';
    let dates='';
    if(g.sessions&&g.sessions.length){
      const shown=g.sessions.slice(0,g.expanded?Infinity:PILL_CAP);
      const more=g.sessions.length-shown.length;
      const sel=g.sessions[g.sel]||g.sessions[0];
      const pills=shown.map(s=>{
        const on=s===sel;
        const sold=s.soldOut?' · sold out':'';
        return `<button type="button" class="up-pill${on?' is-on':''}" data-i="${g.sessions.indexOf(s)}" aria-pressed="${on}">${esc(pillLabel(s.d)+sold)}</button>`;
      }).join('');
      const moreBtn=more?`<button type="button" class="up-more" data-more="1">+${more} more</button>`:'';
      dates=`<p class="up-price">${sel.price?esc(money(sel.price,g.sessions)):''}</p>
        <div class="up-pills" role="group" aria-label="Dates for ${esc(g.series)}">${pills}${moreBtn}</div>
        <p class="up-book${g.collab?' up-book-row':''}">${bookAttrs(sel, g.theme)}${g.collab?`<a class="btn btn-outline" href="${esc(g.collab.href)}">${esc(g.collab.label)}</a>`:''}</p>`;
    }else if(g.collab){
      dates=`${g.tba?`<p class="up-tba">${esc(g.tba)}</p>`:''}
        <p class="up-book"><a class="btn" href="${esc(g.collab.href)}">${esc(g.collab.label)}</a></p>`;
    }else if(g.enquire){
      if(window.LumeEnquiry){ dates=window.LumeEnquiry.html; }
      else{ dates=`<p class="up-book"><a class="btn" href="mailto:lumeyvr@gmail.com?subject=Private%20event%20enquiry">${esc(g.enquire.label)}</a></p>`; }
    }else if(g.soon){
      dates=`<p class="up-soon">${esc(g.soon)}</p>`;
    }
    const anchors=(g.themes||[]).map(t=>t.anchor?`<span id="${esc(t.anchor)}" hidden></span>`:'').join('');
    return `<article class="up-card" data-series="${esc(g.series)}" ${g.id?`id="${esc(g.id)}"`:''}>
      ${anchors}
      ${media}
      <div class="up-body">
        <h2>${esc(title)}</h2>
        ${themes}
        ${blurb?`<p class="up-blurb">${esc(blurb)}</p>`:''}
        ${dates}
      </div>
    </article>`;
  }

  function visible(){
    return filter==='All'?cards:cards.filter(g=>g.category===filter);
  }

  function render(){
    const order=['Workshop','Tasting','Pop-up','Corporate','Event'];
    const cats=[...new Set(cards.map(g=>g.category))].sort((a,b)=>(order.indexOf(a)+1||99)-(order.indexOf(b)+1||99));
    if(cats.length>=2){
      filtersEl.hidden=false;
      const all=['All',...cats];
      const label=c=>(cards.find(g=>g.category===c&&g.chip)||{chip:c}).chip||c;
      filtersEl.innerHTML=all.map(c=>`<button type="button" class="up-filter${c===filter?' is-on':''}" data-cat="${esc(c)}" role="tab" aria-selected="${c===filter}">${esc(c==='All'?'All':label(c))}</button>`).join('');
    }else{ filtersEl.hidden=true; filtersEl.innerHTML=''; }
    cardsEl.innerHTML=visible().map(renderCard).join('')||'<p class="up-empty">No events in this category.</p>';
    if(window.luma&&window.luma.initCheckout) window.luma.initCheckout();
    playClips();
    if(window.LumeEnquiry) window.LumeEnquiry.mount(cardsEl);
  }

  filtersEl.addEventListener('click',ev=>{
    const b=ev.target.closest('[data-cat]'); if(!b) return;
    filter=b.dataset.cat; render();
  });
  cardsEl.addEventListener('click',ev=>{
    const card=ev.target.closest('.up-card'); if(!card) return;
    const g=cards.find(x=>x.series===card.dataset.series); if(!g) return;
    const themeBtn=ev.target.closest('[data-theme]');
    if(themeBtn){ g.theme=themeBtn.dataset.theme; render(); return; }
    if(ev.target.closest('[data-more]')){ g.expanded=true; render(); return; }
    const pick=ev.target.closest('.up-pill,.up-tile');
    if(pick){ g.sel=+pick.dataset.i; updateSelection(card, g); }
  });

  const hash=location.hash.replace('#','');
  if(hash==='pet-portraits') CATALOG[0].theme='pet';

  function mount(events, generatedAt){
    const cutoff=Date.now();
    const live=(events||[]).map(e=>({...e,d:new Date(e.start),e:new Date(e.end)})).filter(e=>e.e>cutoff);
    cards=CATALOG.map(base=>{
      const sessions=(cardTags(base).length?live.filter(e=>matchesCard(e,base)):[]).sort((a,b)=>a.d-b.d);
      return {...base,sessions,sel:0,expanded:false};
    });
    if(generatedAt){
      const when=fmt({month:'short',day:'numeric',hour:'numeric',minute:'2-digit'},new Date(generatedAt));
      statusEl.textContent='Times are Vancouver time (PT).';
    }
    root.classList.add('is-ready');
    const page=document.getElementById('workshops');
    if(page) page.classList.add('is-ready');
    render();
    /* Cards render after load, so the browser can't jump to #afterglow / #pet-portraits itself. */
    if(hash&&hash!=='enquire'&&hash!=='workshops'){
      let t=document.getElementById(hash);
      if(t&&t.hidden) t=t.closest('.up-card');
      if(t) requestAnimationFrame(()=>t.scrollIntoView({block:'start'}));
    }
    const s=document.createElement('script'); s.id='luma-checkout'; s.src='https://embed.lu.ma/checkout-button.js'; s.async=true;
    s.onload=()=>window.luma&&window.luma.initCheckout&&window.luma.initCheckout();
    document.body.appendChild(s);
  }

  fetch('data/events.json',{cache:'no-cache'}).then(r=>{if(!r.ok) throw 0; return r.json()}).then(j=>{
    mount(j.events, j.generated_at);
  }).catch(()=>{
    mount([], null);
    if(fallback) fallback.hidden=false;
  });
})();
