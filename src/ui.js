const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const md=s=>esc(s).replace(/`([^`]+)`/g,'<code>$1</code>');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const n0=x=>Math.round(x).toLocaleString('en-US');
const count=(n,w)=>`${n0(n)} ${w}${n===1?'':'s'}`;
const sig=(x,d=1)=>x>=100?n0(x):x>=10?x.toFixed(Math.min(d,1)):x.toFixed(d);
const ms=s=>!isFinite(s)?'–':s>=100?n0(s)+' s':s>=1?s.toFixed(1)+' s':s>=0.1?Math.round(s*1000)+' ms':(s*1000).toFixed(s<0.01?1:0)+' ms';
const gb=x=>x>=1000?(x/1000).toFixed(2)+' TB':x>=100?Math.round(x)+' GB':x>=1?x.toFixed(1)+' GB':x>=0.001?Math.round(x*1000)+' MB':'0 GB';
const usd=x=>!isFinite(x)?'–':x>=100?'$'+n0(x):'$'+x.toFixed(2);
const kfmt=x=>x>=1e6?(x/1e6).toFixed(x%1e6?1:0)+'M':x>=1e4?Math.round(x/1000)+'K':n0(x);
// The text is removed as well as hidden, so screen readers and page readers do not find an old message on a later page.
let toastT; function hideToast(){ const t=$('#toast'); clearTimeout(toastT); t.classList.remove('show'); t.textContent=''; }
function toast(m){ const t=$('#toast'); t.textContent=m; t.classList.add('show'); clearTimeout(toastT); toastT=setTimeout(hideToast,2400); }
function copy(text,msg){ const fb=()=>{ const a=document.createElement('textarea'); a.value=text; a.style.position='fixed'; a.style.opacity=0; document.body.append(a); a.select(); let ok=false; try{ok=document.execCommand('copy')}catch(e){} a.remove(); toast(ok?msg:'Copy was blocked. Select the text by hand.'); };
  if(navigator.clipboard&&window.isSecureContext) navigator.clipboard.writeText(text).then(()=>toast(msg),fb); else fb(); }

// Declarative controls. spec items: {k,type:'range'|'steps'|'seg'|'tog',label,help,...}. v is mutated, cb(k) called.
let uid=0;
function controls(host,spec,v,cb,locked=[]){
  host.innerHTML=spec.map(s=>{ s.id='c'+(++uid); const lk=locked.includes(s.k)?' lock':''; const hp=s.help?`<div class="hp" id="${s.id}h">${s.help}</div>`:'';
    if(s.type==='head') return `<h2>${s.label}</h2>`;
    if(s.type==='seg') return `<div class="ctl${lk}" data-k="${s.k}"><div class="lb">${s.label}</div>${hp}<div class="seg${s.opts.length>2&&s.opts.map(o=>o[1]).join("").length>25?(s.opts.length===4?" g2":" g1"):""}" role="group" aria-label="${esc(s.label)}">${s.opts.map((o,i)=>`<button type="button" data-i="${i}">${o[1]}</button>`).join('')}</div></div>`;
    if(s.type==='tog') return `<div class="ctl${lk}" data-k="${s.k}"><label class="tog"><input type="checkbox" role="switch"><div><span>${s.label}</span>${hp}</div></label></div>`;
    const mn=s.type==='steps'?0:s.min, mx=s.type==='steps'?s.vals.length-1:s.max;
    return `<div class="ctl${lk}" data-k="${s.k}"><label for="${s.id}">${s.label}<output></output></label>${hp}<input id="${s.id}" type="range" min="${mn}" max="${mx}" step="${s.type==='steps'?1:s.step||1}"></div>`; }).join('');
  const parts=spec.filter(s=>s.type!=='head').map(s=>({s,el:$(`[data-k="${s.k}"]`,host)}));
  const fmt=(s,x)=>s.fmt?s.fmt(x):n0(x);
  function sync(){ for(const {s,el} of parts){ const x=v[s.k];
      if(s.type==='seg') $$('button',el).forEach(b=>b.setAttribute('aria-pressed',s.opts[b.dataset.i][0]===x));
      else if(s.type==='tog') $('input',el).checked=!!x;
      else { const inp=$('input',el); let i=x; if(s.type==='steps'){ i=s.vals.indexOf(x); if(i<0){ i=0; s.vals.forEach((q,j)=>{ if(Math.abs(q-x)<Math.abs(s.vals[i]-x)) i=j; }); } } inp.value=i; $('output',el).textContent=fmt(s,x); inp.setAttribute('aria-valuetext',fmt(s,x)); } } }
  for(const {s,el} of parts){ const off=locked.includes(s.k); if(off) $$('input,button',el).forEach(e=>e.disabled=true);
    if(s.type==='seg') $$('button',el).forEach(b=>b.onclick=()=>{ v[s.k]=s.opts[b.dataset.i][0]; sync(); cb(s.k); });
    else if(s.type==='tog') $('input',el).onchange=e=>{ v[s.k]=e.target.checked; cb(s.k); };
    else $('input',el).oninput=e=>{ v[s.k]=s.type==='steps'?s.vals[+e.target.value]:+e.target.value; sync(); cb(s.k); }; }
  sync(); return {sync};
}
const masterHTML=(c,more='')=>`<section class="master"><h2>How to master it</h2><dl><dt>Turn this</dt><dd>${md(c.knob)}</dd><dt>Watch this</dt><dd>${md(c.watch)}</dd><dt>Common mistake</dt><dd>${md(c.mistake)}</dd><dt>Practise</dt><dd>${md(c.practice)}</dd></dl>${more}</section>`;
function realHTML(c){ return `<section class="master real"><h2>${c.cfg?'On a real vLLM server':'Sources'}</h2>${c.cfg?`<pre>${esc(c.cfg)}</pre><div class="row" style="margin-bottom:10px"><button class="btn sm" data-copy>Copy command</button></div><p class="small muted">Flags and metric names were checked against the vLLM documentation on 22 December 2026. Run <code>vllm serve --help</code> to confirm them for your version.</p><h3>Sources</h3>`:'<p class="small muted">There is no single command to copy for this idea. The sources below show how it is done.</p>'}<ul>${c.src.map(i=>SOURCES[i]).map(s=>`<li><a href="${s[1]}" target="_blank" rel="noopener">${esc(s[0])}</a>: ${esc(s[2])}</li>`).join('')}</ul></section>`; }
const statsHTML=a=>`<div class="stats">${a.map(([l,b,s,c])=>`<div class="stat"><span>${l}</span><b class="${c||''}">${b}</b>${s?`<small>${s}</small>`:''}</div>`).join('')}</div>`;
const legendHTML=a=>`<div class="legend">${a.map(([c,l])=>`<span><i class="${c}"></i>${l}</span>`).join('')}</div>`;
function segBar(parts,total,label){ // parts: [class, value, name]
  return `<div class="bar" role="img" aria-label="${esc(label||parts.map(p=>p[2]+' '+gb(p[1])).join(', '))}">${parts.filter(p=>p[1]>0).map(p=>{ const w=p[1]/total*100; return `<div class="${p[0]}" style="width:${w}%" title="${esc(p[2]+': '+gb(p[1]))}">${w>13?gb(p[1]):''}</div>`; }).join('')}</div>`; }

function plot(host,o){
  const W=clamp(host.clientWidth||640,300,900),H=o.h||280,m={l:54,r:W<460?Math.min(o.r||96,74):o.r||96,t:32,b:42},iw=W-m.l-m.r,ih=H-m.t-m.b;
  const sc=(a,len,inv)=>{ const f=a.log?Math.log10:x=>x,lo=f(a.min),hi=f(a.max); return x=>{ const t=clamp((f(Math.max(x,a.log?1e-12:-1e99))-lo)/(hi-lo),0,1); return inv?len*(1-t):len*t; }; };
  const X=x=>m.l+sc(o.x,iw)(x), Y=y=>m.t+sc(o.y,ih,true)(y);
  let s='';
  for(const t of o.y.ticks) s+=`<line class="ax" x1="${m.l}" x2="${m.l+iw}" y1="${Y(t)}" y2="${Y(t)}"/><text x="${m.l-8}" y="${Y(t)+4}" text-anchor="end">${o.y.fmt(t)}</text>`;
  for(const t of o.x.ticks) s+=`<text x="${X(t)}" y="${m.t+ih+18}" text-anchor="middle">${o.x.fmt(t)}</text>`;
  s+=`<text x="${m.l+iw/2}" y="${H-3}" text-anchor="middle">${o.x.label}</text><text x="0" y="14">${o.y.label}</text>`;
  for(const r of o.refs||[]) s+=r.axis==='x'?`<line class="ref" x1="${X(r.v)}" x2="${X(r.v)}" y1="${m.t}" y2="${m.t+ih}"/><text x="${X(r.v)+5}" y="${m.t+11}">${r.label}</text>`:`<line class="ref" x1="${m.l}" x2="${m.l+iw}" y1="${Y(r.v)}" y2="${Y(r.v)}"/><text x="${m.l+iw-4}" text-anchor="end" y="${Y(r.v)+16}">${r.label}</text>`;
  const ends=[...o.lines].reverse().map(l=>({l,y:Y(l.pts[l.pts.length-1][1])})).sort((a,b)=>a.y-b.y); for(let i=1;i<ends.length;i++) if(ends[i].y-ends[i-1].y<15) ends[i].y=ends[i-1].y+15;
  for(const l of o.lines) s+=`<path d="M${l.pts.map(p=>X(p[0]).toFixed(1)+' '+Y(p[1]).toFixed(1)).join('L')}" fill="none" stroke="var(${l.c})" stroke-width="2" stroke-linejoin="round"/>`;
  for(const e of ends) s+=`<text x="${m.l+iw+7}" y="${e.y+4}" style="font-weight:700">${e.l.name}</text>`;
  s+=`<line class="xh" y1="${m.t}" y2="${m.t+ih}" stroke="var(--ink3)" visibility="hidden"/>`;
  for(const d of o.dots||[]) s+=`<circle cx="${X(d.x)}" cy="${Y(d.y)}" r="6.5" fill="var(${d.c})" stroke="var(--surf)" stroke-width="2"/>${d.label?`<text x="${X(d.x)+(d.left?-11:11)}" y="${Y(d.y)+(d.dy||-9)}" text-anchor="${d.left?'end':'start'}" style="font-weight:700;fill:var(--ink)">${d.label}</text>`:''}`;
  const xs=o.lines[0].pts.map(p=>p[0]);
  host.classList.add('plot');
  const open=$('details',host)&&$('details',host).open;
  host.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title)}">${s}</svg><div class="tip"></div><details ${open?'open':''}><summary>Show as table</summary><div class="scroll"><table><tr><th>${o.x.label}</th>${o.lines.map(l=>`<th class="r">${l.name}</th>`).join('')}</tr>${xs.map((x,i)=>`<tr><td>${o.x.fmt(x)}</td>${o.lines.map(l=>`<td class="r">${l.pts[i]?o.y.fmt(l.pts[i][1]):''}</td>`).join('')}</tr>`).join('')}</table></div></details>`;
  const svg=$('svg',host),tip=$('.tip',host),xh=$('.xh',host);
  svg.onpointermove=e=>{ const b=svg.getBoundingClientRect(),px=(e.clientX-b.left)/b.width*W; if(px<m.l-10||px>m.l+iw+10){ svg.onpointerleave(); return; } let bi=0; xs.forEach((x,i)=>{ if(Math.abs(X(x)-px)<Math.abs(X(xs[bi])-px)) bi=i; });
    xh.setAttribute('x1',X(xs[bi])); xh.setAttribute('x2',X(xs[bi])); xh.setAttribute('visibility','visible');
    tip.innerHTML=`<b>${o.x.fmt(xs[bi])}</b> ${o.x.unit||''}<br>`+o.lines.map(l=>`${l.name}: ${o.y.fmt(l.pts[bi][1])}`).join('<br>'); tip.style.display='block'; const tx=X(xs[bi])/W*b.width; tip.style.left=clamp(tx+12,0,b.width-tip.offsetWidth)+'px'; if(tx+12+tip.offsetWidth>b.width) tip.style.left=Math.max(0,tx-12-tip.offsetWidth)+'px'; tip.style.top='24px'; };
  svg.onpointerleave=()=>{ tip.style.display='none'; xh.setAttribute('visibility','hidden'); };
}
