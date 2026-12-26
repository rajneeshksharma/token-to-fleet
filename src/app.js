const KEY='rks_serving_v3'; // unchanged, so progress from earlier copies still loads
const blank=()=>({v:3,mastered:[],labs:{},quiz:{},cards:{},inc:{},streak:0,best:0,theme:null,keys:true});
function clean(d){ // accept only the shape we wrote
  if(!d||typeof d!=='object'||d.v!==3) return null; const s=blank(),ids=x=>Number.isInteger(+x)&&+x>=1&&+x<=40;
  s.mastered=(Array.isArray(d.mastered)?d.mastered:[]).map(Number).filter(ids);
  for(const l in d.labs||{}) if(LABS[l]){ s.labs[l]={}; LABS[l].goals.forEach(g=>{ if(d.labs[l][g[0]]) s.labs[l][g[0]]=1; }); }
  for(const k in d.quiz||{}){ const q=d.quiz[k]; if(QUIZ[+k]&&q){ const c={}; for(const x of 'stg') if(q.c&&Array.isArray(q.c[x])) c[x]=[+q.c[x][0]||0,+q.c[x][1]||0]; s.quiz[+k]={n:+q.n||0,ok:+q.ok||0,last:q.last===null?null:!!q.last,at:+q.at||0,c}; } }
  for(const k in d.cards||{}) if(ids(k)&&d.cards[k]) s.cards[+k]={box:clamp(Math.round(+d.cards[k].box)||0,0,6),due:+d.cards[k].due||0};
  for(const i of INC) if(d.inc&&d.inc[i.id]) s.inc[i.id]=1; s.streak=+d.streak||0; s.best=+d.best||0; s.theme=['light','dark'].includes(d.theme)?d.theme:null; s.keys=d.keys!==false; return s; }
let S=blank();
function load(){ try{ const r=clean(JSON.parse(localStorage.getItem(KEY)||'null')); if(r) S=r; else { const k=Object.keys(localStorage).find(x=>x.endsWith('_mastered_v1')),o=k?JSON.parse(localStorage.getItem(k)):null; if(Array.isArray(o)) S.mastered=o.filter(x=>Number.isInteger(x)&&x>=1&&x<=20); } }catch(e){} }
function save(){ try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){} }
function proof(id){ const c=CONCEPTS[id-1],lab=c.lab?Object.keys(S.labs[c.lab]||{}).length>0:null,qs=QUIZ.map((q,i)=>i).filter(i=>QUIZ[i].c.includes(id)&&S.quiz[i]),quiz=qs.length?qs.every(i=>S.quiz[i].last):null,card=S.cards[id]?S.cards[id].box>=1:null; const n=c.lab?3:2; return {lab,quiz,card,score:((lab?1:0)+(quiz?1:0)+(card?1:0))/n}; }

function labHTML(l,h){ const h3=h==='h1'?'h2':'h3'; return `<div class="lab" data-lab="${l.id}">${l.kicker?`<p class="small muted">${l.kicker}</p>`:''}<${h}>${l.title}</${h}><p class="ask">${l.ask}</p>${l.lede||''}<div class="mt"></div>${l.pitch?`<div class="guide">${l.pitch.map(([t,p])=>`<div><${h3}>${t}</${h3}><p>${p}</p></div>`).join('')}</div>`:''}<div class="guide"><div><${h3}>What you are looking at</${h3}><p>${l.see}</p></div><div><${h3}>Try this, in order</${h3}><ol>${l.steps.map(s=>`<li>${s}</li>`).join('')}</ol></div><div><${h3}>Goals</${h3}><ul class="goals"></ul></div></div><p class="small muted" style="margin-top:20px"><b style="color:var(--ink)">On a real server.</b> ${l.prod}</p></div>`; }
function mountLab(l,root){ const gs=$('.goals',root),done=()=>S.labs[l.id]||(S.labs[l.id]={}); const paint=()=>gs.innerHTML=l.goals.map(g=>`<li class="${done()[g[0]]?'ok':''}"><span>${g[1]}<span class="hint">${done()[g[0]]?'Done':g[2]}</span></span></li>`).join('');
  paint(); let ready=false; l.mount($('.mt',root),id=>{ if(!ready||done()[id]) return; done()[id]=1; save(); paint(); const n=Object.keys(done()).length; toast(n===l.goals.length?'All goals in this lab are done':'Goal reached: '+l.goals.find(g=>g[0]===id)[1]); }); ready=true; }

function ladder(){ return `<div class="ladder" role="group" aria-label="Your progress by level">${LEVELS.map((L,i)=>`<div class="rung" style="margin-bottom:${i*14}px"><div class="cells">${CONCEPTS.filter(c=>c.level===L.n).map(c=>{ const m=S.mastered.includes(c.id),p=proof(c.id).score; return `<a class="cell ${m?'done':''}" href="#/learn/${c.id}" data-t="${esc(c.title)}${m?', mastered':p?`, ${Math.round(p*100)}% proven`:''}">${!m&&p?`<i style="height:${p*100}%"></i>`:''}<span>${c.id}<span class="vh">. ${esc(c.title)}${m?', mastered':''}</span>${m?'<span aria-hidden="true"> ✓</span>':p?`<small> ${Math.round(p*100)}%<span class="vh"> proven</span></small>`:''}</span></a>`; }).join('')}</div><b><small>Level ${L.n}</small>${L.name}</b></div>`).join('')}</div>`; }
const levelsHTML=()=>`<div class="levels">${LEVELS.map(L=>`<section><h2>Level ${L.n}: ${L.name}<small>${L.aim}</small></h2><ol>${CONCEPTS.filter(c=>c.level===L.n).map(c=>`<li><a href="#/learn/${c.id}"><span>${c.id}</span>${c.title}${S.mastered.includes(c.id)?'<em>✓</em>':''}</a></li>`).join('')}</ol></section>`).join('')}</div>`;
function viewHome(host){ const m=S.mastered.length,d=dueCards().length;
  host.innerHTML=`<div class="hero"><div><h1>Eight levels, forty ideas.</h1><p>Start at the beginning, or jump to what you need today. Each idea has a plain meaning, an experiment, and a way to check yourself.</p><div class="row">${nextLink()}${d?`<a class="btn" href="#/recall/cards">Review ${d} due card${d>1?'s':''}</a>`:'<a class="btn" href="#/play">Open the playground</a>'}</div></div><div>${ladder()}<p class="small muted" style="margin-top:14px">${m} of 40 mastered. Point at a square, or tab to it, to see its title. A square fills and shows a percentage as you complete its lab, answer its scenarios and remember its card. It turns solid with a ✓ when you answer its scenario correctly and say you are sure, or mark it yourself.</p></div></div>
  <div class="key"><div><i class="sw c-wt"></i><b>Weights</b>The model itself. Fixed.</div><div><i class="sw c-kv"></i><b>KV cache</b>Notes on each chat. Grows.</div><div><i class="sw c-pre"></i><b>Prefill</b>Reading the prompt.</div><div><i class="sw c-dec"></i><b>Decode</b>Writing the reply.</div><div><i class="sw c-waste"></i><b>Waste</b>Idle, blocked or late.</div></div>
  ${levelsHTML()}`; }
function sideHTML(cur,f=''){ f=f.toLowerCase().trim(); const hit=c=>!f||`${c.id} ${c.title} ${c.easyMeaning} ${c.meaning} ${c.knob} ${c.unit}`.toLowerCase().includes(f); const out=LEVELS.map(L=>{ const cs=CONCEPTS.filter(c=>c.level===L.n&&hit(c)); return cs.length?`<h3>${L.n}. ${L.name}</h3>${cs.map(c=>`<a href="#/learn/${c.id}" ${c.id===cur?'aria-current="page"':''}><span>${c.id}</span>${c.title}${S.mastered.includes(c.id)?'<em>✓</em>':''}</a>`).join('')}`:''; }).join(''); return out||'<p class="small muted">No concept mentions that. Try a shorter word.</p>'; }
function tutor(c){ return `Act as a senior LLM inference engineer and patient tutor. I am studying "${c.title}" (level ${c.level} of 8, ${LEVELS[c.level-1].name}).

What I have read so far:
- Meaning: ${c.meaning}
- Benefit: ${c.improves}
- Cost: ${c.getsWorse}
- Typical numbers: ${c.unit}
- Knob: ${c.knob}

Teach me in this order, one step at a time, and wait for my reply after each step:
1. Ask me to explain it in my own words. Point out exactly what is missing or wrong.
2. Give me one worked example with real numbers, then a similar one for me to solve.
3. Describe a production incident where this is the cause, without naming it. Let me diagnose it from metrics.
4. Ask when I should NOT use it.
5. Finish with this exercise and review my answer: ${c.practice}

Be direct about mistakes. If something depends on engine version or hardware, say so.`.replace(/`/g,''); }
function viewConcept(host,id){ const c=CONCEPTS[id-1],m=()=>S.mastered.includes(id); const l=c.lab&&LABS[c.lab]; const qs=lessonQuiz(id,i=>qStat(i).n); const p=CONCEPTS[id-2],n=CONCEPTS[id];
  host.innerHTML=`<div class="reader"><div><button class="btn sidebtn" aria-expanded="false">All 40 concepts</button><nav class="side" aria-label="Concepts"><input type="search" placeholder="Search concepts" aria-label="Search concepts"><div class="sl">${sideHTML(id)}</div></nav></div><article>
   <div class="chead"><div><p class="muted">Level ${c.level}: ${LEVELS[c.level-1].name}</p><h1>${c.id}. ${c.title}</h1></div><button class="btn mk"></button></div>
   <p class="lead">${c.easyMeaning}</p>
   <div class="pair"><div><h2>Picture it</h2><p>${c.analogy}</p></div><div><h2>What the system does</h2><p>${c.meaning}</p></div></div>
   <div class="pair trade"><div><h2>You gain</h2><p>${c.improves}</p></div><div><h2>You pay</h2><p>${c.getsWorse}</p></div></div>
   <div class="fact"><b>In numbers</b><span>${c.unit}</span></div>
   ${l?`<section class="sect"><h2>See it happen</h2>${l.concepts[0]!==id?`<p class="muted small" style="margin-bottom:14px">This experiment is shared. Its main subject is <a href="#/learn/${l.concepts[0]}">${l.concepts[0]}. ${CONCEPTS[l.concepts[0]-1].title}</a>.${c.labNote?' '+c.labNote:''}</p>`:''}${labHTML(l,'h2')}</section>`:''}
   ${masterHTML(c,'<div class="row" style="margin-top:18px"><button class="btn sm" id="tp">Copy a tutor prompt</button><span class="small muted">Paste it into any AI assistant to be coached on this concept.</span></div>')}
   ${realHTML(c)}
   <details class="deep"><summary>The mathematics and internals</summary><div>${md(c.mathInternals)}</div></details>
   <section class="sect"><h2>Check yourself</h2><p class="muted small" style="margin-bottom:14px">A correct answer with “I am sure” marks this idea as mastered. You can also mark it yourself with the button below.</p><div id="cq"></div><div class="row" style="margin-top:18px"><button class="btn mk"></button></div></section>
   <div class="pn">${p?`<a class="btn" href="#/learn/${p.id}">Back: ${p.title}</a>`:'<span></span>'}${n?`<a class="btn main" href="#/learn/${n.id}">Next: ${n.title}</a>`:'<a class="btn main" href="#/play">Finish in the playground</a>'}</div></article></div>`;
  const mks=$$('.mk',host),pm=()=>mks.forEach(mk=>{ mk.textContent=m()?'✓ Mastered':'Mark as mastered'; mk.classList.toggle('on',m()); mk.setAttribute('aria-pressed',m()); }); pm(); const mark=on=>{ S.mastered=on?[...S.mastered,id]:S.mastered.filter(x=>x!==id); save(); pm(); $('.sl',host).innerHTML=sideHTML(id,$('.side input',host).value); head(); }; mks.forEach(mk=>mk.onclick=()=>mark(!m()));
  $('.side input',host).oninput=e=>$('.sl',host).innerHTML=sideHTML(id,e.target.value);
  const sb=$('.sidebtn',host); sb.onclick=()=>{ const o=$('.side',host).classList.toggle('open'); sb.setAttribute('aria-expanded',o); };
  $('#tp',host).onclick=()=>copy(tutor(c),'Tutor prompt copied'); if(c.cfg) $('[data-copy]',host).onclick=()=>copy(c.cfg,'Command copied'); if(l) mountLab(l,$('.lab',host)); quizCard($('#cq',host),qs[0],{done:(ok,conf)=>{ if(ok&&conf==='s'&&!m()){ mark(true); toast(`Mastered: ${c.title}`); } }});
  const cur=$('.side [aria-current]',host); if(cur){ const s=$('.side',host); s.scrollTop=cur.offsetTop-s.clientHeight/2; } }
function viewLabs(host,id){ const l=LABS[id]; if(l){ const c=CONCEPTS[l.lesson-1]; host.innerHTML=`<p style="margin-bottom:16px"><a href="#/labs">All labs</a></p>${labHTML(l,'h1')}${c?masterHTML(c)+realHTML(c):''}<p class="small muted" style="margin-top:18px">Used in: ${l.concepts.map(x=>`<a href="#/learn/${x}">${CONCEPTS[x-1].title}</a>`).join(', ')}</p>`; mountLab(l,$('.lab',host)); if(c&&c.cfg) $('[data-copy]',host).onclick=()=>copy(c.cfg,'Command copied'); return; }
  host.innerHTML=`<h1 class="page">Labs</h1><p class="intro">${count(Object.keys(LABS).length,'small experiment')}. Each one asks a question, gives you controls, and sets three goals that tick themselves when you reach them.</p><div class="lablist">${Object.values(LABS).map(l=>{ const d=Object.keys(S.labs[l.id]||{}).length; return `<a href="#/labs/${l.id}"><h2>${l.name}</h2><p>${l.ask}</p><small>${d===l.goals.length?'✓ All goals done':`${d} of ${l.goals.length} goals`}</small></a>`; }).join('')}</div>`; }
function viewGuide(host){ const cl=a=>a.map(i=>`<a href="#/learn/${i}">${CONCEPTS[i-1].title}</a>`).join(', ');
  host.innerHTML=`<div class="fg"><h1 class="page">Field guide</h1><p class="intro">The parts you will want beside you when a real server misbehaves.</p>
  <h2>From symptom to first fix</h2><p>Start on the left. Confirm the cause before you change anything.</p><div class="scroll"><table><tr><th>What people notice</th><th>How to confirm it</th><th>First fix</th><th>Read</th></tr>${TRIAGE.map(r=>`<tr><td>${r[0]}</td><td>${md(r[1])}</td><td>${md(r[2])}</td><td>${cl(r[3])}</td></tr>`).join('')}</table></div>
  <h2>Check before you touch the server</h2><p>Some problems are in the request, not in the engine. Each check has a lab to practise in.</p><div class="scroll"><table><tr><th>Check</th><th>Why it matters</th><th>Practise in</th></tr>${CHECKS.map(r=>`<tr><td>${r[0]}</td><td>${md(r[1])}</td><td><a href="#/labs/${r[2]}">${LABS[r[2]].name}</a></td></tr>`).join('')}</table></div>
  <h2>Eight-week path</h2><p>About four hours a week. The last column is what turns knowledge into skill.</p><div class="scroll"><table><tr><th>When</th><th>Learn</th><th>Practise here</th><th>Do for real</th></tr>${PLAN.map(r=>`<tr><td style="white-space:nowrap">${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td>${md(r[3])}</td></tr>`).join('')}</table></div>
  <h2>If you know AWS and Kafka</h2><p>Rough equivalents, to connect this course to systems you already run. Each one breaks down somewhere, and the last column says where to read why.</p><div class="scroll"><table><tr><th>You already know</th><th>In LLM serving</th><th>Read</th></tr>${BRIDGE.map(r=>`<tr><td>${r[0]}</td><td>${md(r[1])}</td><td>${cl(r[2])}</td></tr>`).join('')}</table></div>
  <h2>Numbers to know by heart</h2><p>Enough to check any claim on the back of an envelope.</p><table>${NUMBERS.map(r=>`<tr><td style="width:34%">${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table>
  <h2>Formulas</h2><p>Most of these come back in the number drills.</p><table>${FORMULAS.map(r=>`<tr><td style="width:34%">${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table>
  <h2>Sources and further reading</h2><p>The engine flags, metrics, chip figures and default prices come mainly from these pages, read in December 2026. Flags change between versions, so run vllm serve --help and confirm them for yours.</p><table>${SOURCES.map(r=>`<tr><td style="width:44%"><a href="${r[1]}" target="_blank" rel="noopener">${r[0]}</a></td><td>${r[2]}</td></tr>`).join('')}</table></div>`; }
const VIEWS={home:viewStart,learn:(h,a)=>{ const i=+a; i>=1&&i<=40&&Number.isInteger(i)?viewConcept(h,i):viewHome(h); },labs:viewLabs,play:viewPlay,recall:viewRecall,guide:viewGuide,search:viewSearch};
function head(){ $('#mast').textContent=`${S.mastered.length} of 40`; }
const HOME_TITLE=document.title;
function route(keep){ const [,v,a]=location.hash.split('/'); const k=VIEWS[v]?v:'home'; const h=$('#view'); h.innerHTML=''; hideToast(); if(keep instanceof Event) h.focus({preventScroll:true}); delete h._key; VIEWS[k](h,a); $$('.nav a').forEach(x=>{ x.dataset.v===k?x.setAttribute('aria-current','page'):x.removeAttribute('aria-current'); }); head(); if(keep!==1) window.scrollTo(0,0); const t=$('h1',h)||$('h2',h); document.title=k==='home'?HOME_TITLE:(t?t.textContent+' | ':'')+'Token to Fleet'; }
function theme(t){ document.documentElement.dataset.theme=t; $('#th').setAttribute('aria-label',t==='dark'?'Switch to light theme':'Switch to dark theme'); if(PG.paint&&$('#pcv')) PG.paint(); }
load(); theme(S.theme||'dark'); showKeys();
$('#th').onclick=()=>{ S.theme=document.documentElement.dataset.theme==='dark'?'light':'dark'; save(); theme(S.theme); };
$('#rdlg').addEventListener('close',e=>{ if(e.target.returnValue==='yes'){ const t=S.theme; S=blank(); S.theme=t; save(); RC.ses=RC.flash=RC.drill=null; route(); toast('Progress reset'); } e.target.returnValue=''; });
window.addEventListener('storage',e=>{ if(e.key===KEY){ load(); theme(S.theme||'dark'); head(); } });
window.addEventListener('hashchange',route); let rz,lastW=innerWidth; window.addEventListener('resize',()=>{ clearTimeout(rz); rz=setTimeout(()=>{ if(innerWidth!==lastW){ lastW=innerWidth; const [,v,a]=location.hash.split('/'); if(v==='labs'&&LABS[a]&&!LABS[a].fluid||v==='play') return route(1); } if(PG.paint&&$('#pcv')) PG.paint(); },120); });
// Single-key shortcuts can be switched off, for people who use speech input or press keys by accident.
function keysHTML(){ return `<label class="small muted keys"><input type="checkbox" ${S.keys?'checked':''}> Keyboard shortcuts</label>`; }
function showKeys(){ document.documentElement.classList.toggle('nokeys',!S.keys); }
document.addEventListener('change',e=>{ if(e.target.matches('.keys input')){ S.keys=e.target.checked; save(); showKeys(); } });
window.addEventListener('keydown',e=>{ if(!S.keys||e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||$('#rdlg').open) return; const t=e.target.closest&&e.target.closest('button,a,summary'); const h=[$('#rb'),$('#qh'),$('#cq')].filter(x=>x&&x._key).pop(); if(!h) return; if(t&&(e.code==='Space'||e.key==='Enter')) return; h._key(e); });
route();
