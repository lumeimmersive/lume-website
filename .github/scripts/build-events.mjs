#!/usr/bin/env node
/* Builds data/events.json for the Events page calendar. Run before every deploy (Node 18+).
   Two paths, chosen automatically:
   - API path:    LUMA_API_KEY is set -> Luma public API  GET /v1/calendars/events/list  (needs Luma Plus + key).
                  Tags are copied from the API event when present, otherwise from the keyless calendar feed.
   - PUBLIC path: no key -> Luma's public calendar feed (the same JSON the luma.com calendar page loads)
                  at GET https://api.lu.ma/calendar/get?api_id=... plus each event's public page for ticket types.
   The API key is only read here, at build time. It is never written to events.json or sent to the browser.

   Cards on the site are matched by calendar tag names (see events-calendar.js `tag`), not by title. */
import {writeFileSync,readFileSync,mkdirSync,existsSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const CAL_ID='cal-80r5GxGivqPEMpH', CAL_URL='https://luma.com/lumevancouver';
// Previously hid lum-4kbs (the Dec 12 private wine dinner). Jennie asked to show every tagged event, so nothing is hidden.
const HIDE_SLUGS=[];
const OUT=resolve(dirname(fileURLToPath(import.meta.url)),'../../data/events.json');
const UA={'user-agent':'Mozilla/5.0 (lume-site-build)'};
const now=Date.now();
const get=async(u,h={})=>{const r=await fetch(u,{headers:{...UA,...h}});if(!r.ok)throw new Error(u.replace(/\?.*/,'')+' -> '+r.status);return r};
const nextData=html=>JSON.parse(html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s)[1]).props.pageProps.initialData.data;
const slugOf=u=>String(u||'').replace(/^https?:\/\/(?:lu\.ma|luma\.com)\//,'').replace(/[?#].*/,'');
const tagNames=list=>(list||[]).map(t=>typeof t==='string'?t:(t&&t.name)||'').filter(Boolean);

const COVER_DIR=resolve(dirname(fileURLToPath(import.meta.url)),'../../img/events');
async function localCover(url){
  if(!url) return {src:null,width:null,height:null};
  if(url.startsWith('img/')){
    const dims=readDims(resolve(dirname(fileURLToPath(import.meta.url)),'../..',url));
    return {src:url,...dims};
  }
  const id=(url.split('/').pop()||'cover').replace(/\.[^.]+$/,'').slice(0,8);
  const rel='img/events/luma-'+id+'.webp';
  const dest=resolve(dirname(fileURLToPath(import.meta.url)),'../..',rel);
  if(!existsSync(dest)){
    try{
      const buf=Buffer.from(await (await get(url)).arrayBuffer());
      mkdirSync(COVER_DIR,{recursive:true});
      const tmp='/tmp/luma-cover-'+id+'.src';
      writeFileSync(tmp,buf);
      const py=`from PIL import Image; im=Image.open(${JSON.stringify(tmp)}).convert('RGB'); im.thumbnail((800,800)); im.save(${JSON.stringify(dest)},'WEBP',quality=80,method=6)`;
      const r=spawnSync('python3',['-c',py],{encoding:'utf8'});
      if(r.status!==0){ console.warn('cover convert failed',id,r.stderr); return {src:url,width:null,height:null}; }
    }catch(err){ console.warn('cover download failed',url,err.message); return {src:url,width:null,height:null}; }
  }
  return {src:rel,...readDims(dest)};
}
function readDims(path){
  try{
    const r=spawnSync('python3',['-c',`from PIL import Image; im=Image.open(${JSON.stringify(path)}); print(im.size[0], im.size[1])`],{encoding:'utf8'});
    if(r.status===0){ const [w,h]=r.stdout.trim().split(/\s+/).map(Number); return {width:w,height:h}; }
  }catch{}
  return {width:null,height:null};
}

const shape=o=>({
  id:o.id,slug:o.slug,name:o.name,start:o.start,end:o.end,tz:o.tz||'America/Vancouver',
  url:'https://luma.com/'+o.slug,image:o.image||null,
  imageWidth:o.imageWidth||null,imageHeight:o.imageHeight||null,
  price:o.cents==null?null:{cents:o.cents,currency:(o.currency||'cad').toUpperCase()},
  free:!!o.free,spots:o.spots??null,soldOut:!!o.soldOut,approval:!!o.approval,
  location:o.location||'Lumé, 1325 Howe St, Vancouver',
  tickets:o.tickets||[],
  tags:o.tags||[]
});

async function calendarFeed(){
  const j=await (await get(`https://api.lu.ma/calendar/get?api_id=${CAL_ID}`)).json();
  const up=j.upcoming||{};
  if(up.has_more) console.warn('calendar/get has_more=true; only the first page of upcoming events was read');
  const entries=up.entries||[];
  return {
    tags:(j.tags||[]).map(t=>({name:t.name,upcoming:t.upcoming_event_count,id:t.api_id})),
    entries
  };
}

async function detailFor(slug, fallback={}){
  try{
    const d=nextData(await (await get('https://luma.com/'+slug)).text());
    const t=d.ticket_info||{}, ev=d.event||{};
    const tickets=(d.ticket_types||[]).filter(x=>!x.is_hidden&&!x.is_disabled).map(x=>({id:x.api_id,name:x.name}));
    return {
      id:d.api_id||ev.api_id,
      name:ev.name||fallback.name,
      start:ev.start_at||fallback.start,
      end:ev.end_at||fallback.end,
      tz:ev.timezone||fallback.tz,
      image:ev.cover_url||fallback.image,
      cents:t.price&&t.price.cents,
      currency:t.price&&t.price.currency,
      free:t.is_free,
      spots:t.spots_remaining,
      soldOut:t.is_sold_out||d.sold_out,
      approval:t.require_approval,
      location:ev.geo_address_info&&ev.geo_address_info.full_address,
      tickets,
      tags:fallback.tags||[]
    };
  }catch(err){
    console.warn('  no detail for',slug,err.message);
    return fallback;
  }
}

async function viaPublic(){
  const feed=await calendarFeed();
  const out=[];
  for(const row of feed.entries){
    const ev=row.event||{};
    const slug=slugOf(ev.url||row.url);
    if(!slug||HIDE_SLUGS.includes(slug)) continue;
    const end=ev.end_at||row.end_at;
    if(end&&Date.parse(end)<=now) continue;
    const tags=tagNames(row.tags||ev.tags);
    const t=row.ticket_info||{};
    const base={
      id:row.api_id||ev.api_id,slug,
      name:ev.name,start:ev.start_at||row.start_at,end:ev.end_at,tz:ev.timezone,
      image:ev.cover_url,cents:t.price&&t.price.cents,currency:t.price&&t.price.currency,
      free:t.is_free,spots:t.spots_remaining,soldOut:t.is_sold_out,approval:t.require_approval,
      location:ev.geo_address_info&&ev.geo_address_info.full_address,tags,tickets:[]
    };
    const detailed=await detailFor(slug, base);
    detailed.tags=tags; // calendar tags (event pages only expose global categories)
    detailed.slug=slug;
    out.push(shape(detailed));
  }
  out.sort((a,b)=>a.start.localeCompare(b.start));
  return {events:out, calendarTags:feed.tags};
}

async function viaApi(key){
  const out=[];let cursor='';
  do{
    const q=new URLSearchParams({after:new Date(now).toISOString(),pagination_limit:'100',sort_column:'start_at',sort_direction:'asc'});
    if(cursor)q.set('pagination_cursor',cursor);
    const j=await (await get('https://public-api.luma.com/v1/calendars/events/list?'+q,{'x-luma-api-key':key})).json();
    for(const x of j.entries||[]){
      const e=x.event||x; if(e.visibility&&e.visibility!=='public')continue;
      const slug=slugOf(e.url); if(!slug||HIDE_SLUGS.includes(slug))continue;
      const dp=e.display_price||{};
      const tags=tagNames(e.tags||x.tags);
      out.push(shape({id:e.api_id||e.id,slug,name:e.name,start:e.start_at,end:e.end_at,tz:e.timezone,image:e.cover_url,
        cents:dp.cents??null,currency:dp.currency,free:dp.is_free||dp.cents===0,spots:e.spots_remaining,soldOut:e.spots_remaining===0,approval:e.require_approval,
        location:e.geo_address_json&&(e.geo_address_json.full_address||e.geo_address_json.address),tags}));
    }
    cursor=j.has_more?j.next_cursor:'';
  }while(cursor);
  // Official API may omit calendar tags; fill them from the public calendar feed (no key).
  try{
    const feed=await calendarFeed();
    const bySlug=new Map();
    for(const row of feed.entries){
      const ev=row.event||{};
      bySlug.set(slugOf(ev.url||row.url), tagNames(row.tags||ev.tags));
    }
    for(const e of out){
      if(!(e.tags&&e.tags.length)&&bySlug.has(e.slug)) e.tags=bySlug.get(e.slug);
    }
  }catch(err){ console.warn('could not hydrate tags from public calendar feed', err.message); }
  // Ticket types still come from each public event page (needed to preselect Afterglow tickets).
  for(const e of out){
    const detailed=await detailFor(e.slug, {name:e.name,start:e.start,end:e.end,tz:e.tz,image:e.image,tags:e.tags,tickets:e.tickets});
    e.tickets=detailed.tickets||e.tickets||[];
    if(detailed.approval!=null) e.approval=!!detailed.approval;
    if(detailed.spots!=null) e.spots=detailed.spots;
    if(detailed.soldOut!=null) e.soldOut=!!detailed.soldOut;
    if(detailed.cents!=null) e.price={cents:detailed.cents,currency:(detailed.currency||'cad').toUpperCase()};
  }
  return {events:out, calendarTags:null};
}

const key=null; // public keyless path only (no secrets in the repo)
const {events, calendarTags}=key?await viaApi(key):await viaPublic();
for(const e of events){
  if(e.image){
    const cov=await localCover(e.image);
    e.image=cov.src;
    if(cov.width){ e.imageWidth=cov.width; e.imageHeight=cov.height; }
  }
}
if(calendarTags){
  console.log('Calendar tags:');
  for(const t of calendarTags) console.log(`  - ${t.name}: ${t.upcoming} upcoming`);
}
const byTag={};
for(const e of events){
  for(const t of e.tags||[]) (byTag[t]||(byTag[t]=[])).push(e.slug+' · '+e.name);
}
console.log('Events by tag:');
for(const [t,list] of Object.entries(byTag)) console.log(`  ${t}:\n    `+list.join('\n    '));
const untagged=events.filter(e=>!(e.tags||[]).length);
if(untagged.length) console.log('Untagged:', untagged.map(e=>e.slug+' · '+e.name).join('; '));
const popupNorm=s=>String(s).toLowerCase().replace(/[-_\s]+/g,'');
const popupEvents=events.filter(e=>(e.tags||[]).some(t=>popupNorm(t)==='popup'));
if(popupEvents.length) console.log('Pop-up tagged events:\n    '+popupEvents.map(e=>e.slug+' · '+e.name+' · '+(e.tags||[]).join(', ')).join('\n    '));
else console.log('Pop-up tagged events: none yet. In Luma, create a tag named "Pop up" (Pop-up or Popup also match) and apply it to those events.');

mkdirSync(dirname(OUT),{recursive:true});
writeFileSync(OUT,JSON.stringify({generated_at:new Date().toISOString(),source:key?'luma-api':'luma-public-feed',calendar:{id:CAL_ID,url:CAL_URL,tags:calendarTags||undefined},events},null,1)+'\n');
console.log(`${key?'API':'PUBLIC'} path: wrote ${events.length} events -> data/events.json`);

function nextUpText(list){
  const upcoming=list
    .filter(e=>e.start && Date.parse(e.start)>now)
    .sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
  if(!upcoming.length) return '';
  const ev=upcoming[0];
  const date=new Date(ev.start).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'America/Vancouver'}).toUpperCase();
  const name=String(ev.name||'').replace(/\s+/g,' ').trim().toUpperCase();
  return `NEXT UP · ${date} · ${name}`;
}
function writeHomeNextUp(list){
  const index=resolve(dirname(fileURLToPath(import.meta.url)),'../../index.html');
  if(!existsSync(index)) return;
  const html=readFileSync(index,'utf8');
  const line=nextUpText(list);
  const next=html.replace(/(<p class="soon-nextup"[^>]*>)([\s\S]*?)(<\/p>)/,(_,a,b,c)=>a+line+c);
  if(next===html){ console.warn('index.html: no .soon-nextup element to update'); return; }
  writeFileSync(index,next);
  console.log(line?`Home next-up: ${line}`:'Home next-up: hidden (no upcoming event)');
}
writeHomeNextUp(events);
