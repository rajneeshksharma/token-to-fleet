// One search over everything a visitor can open: ideas, labs, incidents and field guide symptoms.
function searchAll(q){ const words=q.toLowerCase().split(/\s+/).filter(Boolean); if(!words.length) return [];
  const items=[...CONCEPTS.map(c=>({kind:'Idea',href:`#/learn/${c.id}`,title:`${c.id}. ${c.title}`,text:c.easyMeaning,more:[c.meaning,c.knob,c.watch,c.mistake,c.unit]})),
    ...Object.values(LABS).map(l=>({kind:'Lab',href:`#/labs/${l.id}`,title:l.name,text:l.ask,more:[l.title,l.see,l.prod,...l.steps,...l.concepts.map(i=>CONCEPTS[i-1].title)]})),
    ...INC.filter(i=>i.story).map(i=>({kind:'Incident',href:`#/play/${i.id}`,title:i.name,text:i.story,more:[i.lesson]})),
    ...TRIAGE.map(r=>({kind:'Symptom',href:'#/guide',title:r[0],text:'First fix: '+md(r[2]),more:[r[1],r[2],r[4]]})),
    ...CHECKS.map(r=>({kind:'Field guide check',href:'#/guide',title:r[0],text:md(r[1]),more:[]})),
    ...BRIDGE.map(r=>({kind:'From AWS and Kafka',href:'#/guide',title:r[0],text:md(r[1]),more:['AWS Kafka',...r[2].map(i=>CONCEPTS[i-1].title)]}))];
  const has=(s,w)=>s.toLowerCase().includes(w), inTitle=x=>words.every(w=>has(x.title,w));
  return items.filter(x=>words.every(w=>has([x.title,x.text,...x.more].join(' '),w))).sort((a,b)=>inTitle(b)-inTitle(a)); }
function viewSearch(host,a){ let q=''; try{ q=decodeURIComponent(a||''); }catch(e){ q=''; }
  host.innerHTML=`<h1 class="page">Search</h1><p class="intro">Ideas, labs, incidents, field guide symptoms and checks, and AWS or Kafka equivalents. Engine flags and metric names work too.</p><input type="search" class="find" aria-label="Search the course" placeholder="Try kv cache, --max-num-seqs or stutter"><p class="small muted" style="margin-top:14px" aria-live="polite"></p><div class="lablist"></div>`;
  const inp=$('input',host),n=$('[aria-live]',host),out=$('.lablist',host);
  const paint=()=>{ const r=searchAll(inp.value); n.textContent=inp.value.trim()?(r.length?count(r.length,'result'):'Nothing matches that. Try a shorter word.'):''; out.innerHTML=r.map(x=>`<a href="${x.href}"><small>${x.kind}</small><h2>${x.title}</h2><p>${x.text}</p></a>`).join(''); };
  inp.value=q; inp.oninput=()=>{ history.replaceState(null,'','#/search/'+encodeURIComponent(inp.value)); paint(); }; paint(); inp.focus(); }
