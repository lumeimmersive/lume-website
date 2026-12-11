/* Private-booking enquiry form, merged into the Corporate & Private Bookings card on events.html.
   Packages and quote logic come from the meetlume deck (landing/deck-src/main.js):
   Private Class $75/guest, 8-guest floor ($600 minimum), The Buyout $1,650 flat, 1-16 guests, under 6 -> regular class.
   Submits to the same lume-inquiries Netlify function as the deck, mapped onto its existing fields.
   No secrets here: the function holds the Telegram credentials server-side. */
(function(){
  'use strict';
  var ENDPOINT='https://lume-inquiries.netlify.app/api/inquiry';
  var FALLBACK_EMAIL='lumeyvr@gmail.com';
  var RATE=75, MIN_G=8, MIN_TOTAL=600, MIN=1, MAX=16, MIN_PRIVATE=6, BUYOUT=1650;

  function bind(root){
  var $=function(s,r){return (r||root).querySelector(s)};
  var $$=function(s,r){return Array.prototype.slice.call((r||root).querySelectorAll(s))};
  var openBtn=$('#enqOpen'), panel=$('#enq'), form=$('#enqForm');
  if(!openBtn||!panel||!form||openBtn.dataset.bound) return;
  openBtn.dataset.bound='1';
  var bookRow=$('#enqBookRow'), num=$('#enqNum'), unit=$('#enqUnit'), range=$('#enqRange'), nudge=$('#enqNudge');
  var small=$('#enqSmall'), main=$('#enqMain'), total=$('#enqTotal'), priceClass=$('#enqPriceClass');
  var steps=$$('.enq-step'), pkgs=$$('.enq-pkg'), errBox=$('#enqError'), send=$('#enqSend');
  var thanks=$('#enqThanks'), dateEl=$('#enqDate');
  var n=10;

  function money(v){return '$'+Math.round(v).toLocaleString('en-US')}
  function quote(guests){return guests<MIN_G?MIN_TOTAL:RATE*guests}
  function pkgValue(){var r=form.querySelector('input[name="package"]:checked');return r?r.value:'Private Class'}

  function render(){
    num.textContent=n;
    unit.textContent=n===1?'guest':'guests';
    if(+range.value!==n) range.value=n;
    steps.forEach(function(b){var d=+b.dataset.dir;b.disabled=(d<0&&n<=MIN)||(d>0&&n>=MAX)});
    var under=n<MIN_PRIVATE;
    small.hidden=!under; main.hidden=under;
    if(under){nudge.hidden=true;nudge.textContent='';return}
    priceClass.textContent=money(quote(n));
    total.textContent=money(pkgValue()==='The Buyout'?BUYOUT:quote(n));
    nudge.textContent=n===6?"You're paying for 8. Bring 2 more friends free.":n===7?"You're paying for 8. Bring 1 more friend free.":'';
    nudge.hidden=!nudge.textContent;
  }
  function setN(v){n=Math.min(MAX,Math.max(MIN,v));render()}
  steps.forEach(function(b){b.addEventListener('click',function(){setN(n+(+b.dataset.dir))})});
  range.addEventListener('input',function(){setN(+range.value)});
  form.addEventListener('change',function(e){
    if(e.target.name==='package') pkgs.forEach(function(p){p.classList.toggle('is-on',p.querySelector('input').checked)});
    if(e.target.name==='package') render();
    if(e.target.name==='occasion') clearErr(e.target.closest('.enq-occ'));
  });

  var t=new Date();
  dateEl.min=t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0');

  function openPanel(){
    panel.hidden=false; bookRow.hidden=true; openBtn.setAttribute('aria-expanded','true');
    render();
    var h=$('#enq .enq-label'); if(h&&h.scrollIntoView) h.scrollIntoView({block:'nearest',behavior:'smooth'});
    range.focus({preventScroll:true});
  }
  function closePanel(){
    panel.hidden=true; bookRow.hidden=false; openBtn.setAttribute('aria-expanded','false');
    openBtn.focus();
  }
  openBtn.addEventListener('click',openPanel);
  $('#enqCancel').addEventListener('click',closePanel);
  $('#enqDone').addEventListener('click',function(){
    form.reset(); n=10; pkgs.forEach(function(p,i){p.classList.toggle('is-on',i===0)});
    thanks.hidden=true; form.hidden=false; closePanel();
  });

  function field(el){return el.closest('.enq-field')||el.closest('.enq-occ')}
  function setErr(el,msg){
    var wrap=field(el), e=$('.enq-err',wrap);
    if(wrap.classList.contains('enq-occ')) wrap.classList.add('is-bad'); else el.setAttribute('aria-invalid','true');
    e.textContent=msg; e.hidden=false;
  }
  function clearErr(wrap){
    if(!wrap) return;
    var e=$('.enq-err',wrap); if(e){e.hidden=true;e.textContent=''}
    wrap.classList.remove('is-bad');
    var i=$('input[aria-invalid]',wrap); if(i) i.removeAttribute('aria-invalid');
  }
  form.addEventListener('input',function(e){if(e.target.closest('.enq-field')) clearErr(e.target.closest('.enq-field'))});

  function validate(){
    $$('.enq-field,.enq-occ',form).forEach(clearErr);
    var bad=null, f=form.elements;
    function fail(el,msg){setErr(el,msg); if(!bad) bad=el}
    if(!f.name.value.trim()) fail(f.name,'Please tell us your name.');
    var em=f.email.value.trim();
    if(!em) fail(f.email,'Please add your email so we can reply.');
    else if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) fail(f.email,'That email doesn’t look right.');
    if(!f.date.value) fail(f.date,'Pick the date you have in mind.');
    else if(f.date.min&&f.date.value<f.date.min) fail(f.date,'Please pick a future date.');
    if(!form.querySelector('input[name="occasion"]:checked')) fail(form.querySelector('input[name="occasion"]'),'Choose an occasion.');
    if(bad){bad.focus()}
    return !bad;
  }

  function mailtoHref(p){
    var body=['Name: '+p.name,'Email: '+p.email,'Preferred date: '+p.date,'Guests: '+p.guests,'Package: '+p.package,'Estimated total: '+total.textContent,'',p.questions].join('\n');
    return 'mailto:'+FALLBACK_EMAIL+'?subject='+encodeURIComponent('Private event enquiry')+'&body='+encodeURIComponent(body);
  }
  function showError(kind,p){
    var mail='<a href="'+mailtoHref(p).replace(/&/g,'&amp;')+'">Email '+FALLBACK_EMAIL+'</a>';
    errBox.innerHTML=(kind==='rate'?'Too many tries. Please wait a few minutes. ':'Couldn’t send. ')+mail+' and we’ll pick it up from there. Your details are filled in.';
    errBox.hidden=false;
  }

  form.addEventListener('submit',function(e){
    e.preventDefault();
    errBox.hidden=true;
    if(!validate()) return;
    var f=form.elements, note=f.note.value.trim();
    // Mapped onto the deck function's fields: occasion rides in "questions" (the function has no occasion field).
    var payload={
      name:f.name.value.trim(),
      email:f.email.value.trim(),
      date:f.date.value,
      time:'',
      guests:n,
      package:pkgValue(),
      questions:'Occasion: '+form.querySelector('input[name="occasion"]:checked').value+(note?'\n\n'+note:''),
      honey:f.honey.value
    };
    send.disabled=true; send.textContent='Sending…';
    fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(payload)})
      .then(function(res){
        return res.json().catch(function(){return {}}).then(function(d){
          if(res.status===429) throw new Error('rate');
          if(!res.ok||d.ok!==true) throw new Error('fail');
        });
      })
      .then(function(){
        $('#enqThanksEmail').textContent=payload.email;
        form.hidden=true; thanks.hidden=false; thanks.focus();
        if(thanks.scrollIntoView) thanks.scrollIntoView({block:'nearest',behavior:'smooth'});
      })
      .catch(function(err){
        showError(err&&err.message==='rate'?'rate':'fail',payload);
        send.disabled=false; send.textContent='Send enquiry';
      });
  });
  return {open:openPanel};
  }

  var HTML="<p class=\"up-book\" id=\"enqBookRow\"><button type=\"button\" class=\"btn\" id=\"enqOpen\" aria-expanded=\"false\" aria-controls=\"enq\">Enquire</button></p>\n\n          <div class=\"enq\" id=\"enq\" hidden>\n            <form id=\"enqForm\" novalidate>\n              <input type=\"text\" name=\"honey\" class=\"enq-honey\" tabindex=\"-1\" autocomplete=\"off\" aria-hidden=\"true\">\n\n              <fieldset class=\"enq-group\">\n                <legend class=\"enq-label\">How many guests?</legend>\n                <div class=\"enq-stepper\">\n                  <button type=\"button\" class=\"enq-step\" data-dir=\"-1\" aria-label=\"Fewer guests\">\u2212</button>\n                  <p class=\"enq-count\" aria-live=\"polite\"><b id=\"enqNum\">10</b> <span id=\"enqUnit\">guests</span></p>\n                  <button type=\"button\" class=\"enq-step\" data-dir=\"1\" aria-label=\"More guests\">+</button>\n                </div>\n                <input type=\"range\" class=\"enq-range\" id=\"enqRange\" min=\"1\" max=\"16\" step=\"1\" value=\"10\" aria-label=\"Number of guests\">\n                <p class=\"enq-nudge\" id=\"enqNudge\" aria-live=\"polite\" hidden></p>\n              </fieldset>\n\n              <div id=\"enqSmall\" class=\"enq-small\" hidden>\n                <p>Under 6? Join a regular class.</p>\n                <a class=\"btn\" href=\"https://luma.com/lumevancouver\" target=\"_blank\" rel=\"noopener\">See upcoming classes</a>\n              </div>\n\n              <div id=\"enqMain\">\n                <fieldset class=\"enq-group\">\n                  <legend class=\"enq-label\">Package</legend>\n                  <div class=\"enq-pkgs\">\n                    <label class=\"enq-pkg is-on\">\n                      <input type=\"radio\" name=\"package\" value=\"Private Class\" checked>\n                      <span class=\"enq-pkg-top\"><b>Private Class</b><span class=\"enq-pkg-price\" id=\"enqPriceClass\">$750</span></span>\n                      <span class=\"enq-pkg-line\">90-min class \u00b7 $75 a guest \u00b7 $600 minimum</span>\n                    </label>\n                    <label class=\"enq-pkg\">\n                      <input type=\"radio\" name=\"package\" value=\"The Buyout\">\n                      <span class=\"enq-pkg-top\"><b>The Buyout</b><span class=\"enq-pkg-price\">$1,650</span></span>\n                      <span class=\"enq-pkg-line\">Private class, an hour mixer, and drinks.</span>\n                    </label>\n                  </div>\n                  <p class=\"enq-total\" aria-live=\"polite\">Estimated total <b id=\"enqTotal\">$750</b> <span>before GST</span></p>\n                  <p class=\"enq-foot\">Extra hour +$300 \u00b7 Catering quoted separately \u00b7 Custom Halo design on request</p>\n                </fieldset>\n\n                <div class=\"enq-fields\">\n                  <label class=\"enq-field\"><span class=\"enq-label\">Name</span>\n                    <input type=\"text\" name=\"name\" autocomplete=\"name\" maxlength=\"120\" required>\n                    <em class=\"enq-err\" hidden></em></label>\n                  <label class=\"enq-field\"><span class=\"enq-label\">Email</span>\n                    <input type=\"email\" name=\"email\" autocomplete=\"email\" inputmode=\"email\" maxlength=\"200\" required>\n                    <em class=\"enq-err\" hidden></em></label>\n                  <label class=\"enq-field\"><span class=\"enq-label\">Preferred date</span>\n                    <input type=\"date\" name=\"date\" id=\"enqDate\" required>\n                    <em class=\"enq-err\" hidden></em></label>\n\n                  <fieldset class=\"enq-group enq-occ\">\n                    <legend class=\"enq-label\">Occasion</legend>\n                    <div class=\"up-pills\" role=\"radiogroup\" aria-label=\"Occasion\">\n                      <label class=\"enq-chip\"><input type=\"radio\" name=\"occasion\" value=\"Corporate\"><span>Corporate</span></label>\n                      <label class=\"enq-chip\"><input type=\"radio\" name=\"occasion\" value=\"Birthday\"><span>Birthday</span></label>\n                      <label class=\"enq-chip\"><input type=\"radio\" name=\"occasion\" value=\"Private party\"><span>Private party</span></label>\n                      <label class=\"enq-chip\"><input type=\"radio\" name=\"occasion\" value=\"Other\"><span>Other</span></label>\n                    </div>\n                    <em class=\"enq-err\" hidden></em>\n                  </fieldset>\n\n                  <label class=\"enq-field\"><span class=\"enq-label\">Note <i>(optional)</i></span>\n                    <textarea name=\"note\" rows=\"3\" maxlength=\"1500\" placeholder=\"Time of day, dietary needs, anything we should know\"></textarea></label>\n                </div>\n\n                <p class=\"enq-error\" id=\"enqError\" role=\"alert\" hidden></p>\n                <div class=\"enq-actions\">\n                  <button type=\"submit\" class=\"btn enq-send\" id=\"enqSend\">Send enquiry</button>\n                  <button type=\"button\" class=\"enq-cancel\" id=\"enqCancel\">Cancel</button>\n                </div>\n                <p class=\"enq-fine\">We'll confirm availability by email.</p>\n              </div>\n            </form>\n\n            <div class=\"enq-thanks\" id=\"enqThanks\" role=\"status\" tabindex=\"-1\" hidden>\n              <h3>Thank you.</h3>\n              <p>We've got your enquiry. We'll email <b id=\"enqThanksEmail\"></b> once we've checked the calendar.</p>\n              <button type=\"button\" class=\"enq-cancel\" id=\"enqDone\">Close</button>\n            </div>\n          </div>";
  window.LumeEnquiry={
    html:HTML,
    bind:bind,
    // Call after the card is in the DOM. Opens the form when the URL is #enquire.
    mount:function(scope){
      var card=(scope||document).querySelector('#corporate'); if(!card) return;
      var api=bind(card); if(!api) return;
      if(location.hash==='#enquire'&&!window.__enqHashDone){
        window.__enqHashDone=true; api.open();
      }
    }
  };
  // The Enquire button was a placeholder link: also handle a #enquire link from elsewhere on the page.
  window.addEventListener('hashchange',function(){
    if(location.hash!=='#enquire') return;
    var b=document.querySelector('#corporate #enqOpen'); if(b&&b.getAttribute('aria-expanded')!=='true') b.click();
  });
})();
