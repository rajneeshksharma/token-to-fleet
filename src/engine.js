// ===== Serving simulator: Poisson arrivals into a step-by-step continuous-batching engine =====
const MODELS = {
  l8:  { name:'8B dense',  full:'Llama-3.1-8B class',  hf:'meta-llama/Llama-3.1-8B-Instruct',  P:8.0e9,  act:8.0e9,  shared:8.0e9,  L:32, d:4096, kvElems:2*32*8*128, attn:'GQA, 8 KV heads' },
  l70: { name:'70B dense', full:'Llama-3.3-70B class', hf:'meta-llama/Llama-3.3-70B-Instruct', P:70.6e9, act:70.6e9, shared:70.6e9, L:80, d:8192, kvElems:2*80*8*128, attn:'GQA, 8 KV heads' },
  moe: { name:'671B MoE',  full:'DeepSeek-V3 class',   hf:'deepseek-ai/DeepSeek-V3',           P:671e9,  act:37e9,   shared:16.7e9, L:61, d:7168, kvElems:61*576,     attn:'MLA latent cache', moe:true },
};
const GPUS = {
  h100: { name:'H100', mem:80,  bw:3.35e12, f16:989e12,  f8:1979e12, f4:null,    price:4.29 },
  h200: { name:'H200', mem:141, bw:4.8e12,  f16:989e12,  f8:1979e12, f4:null,    price:5.00 },
  b200: { name:'B200', mem:180, bw:8.0e12,  f16:2250e12, f8:4500e12, f4:9000e12, price:8.10 },
};
const PREC = { fp16:{name:'FP16',b:2}, fp8:{name:'FP8',b:1}, int4:{name:'4-bit',b:0.55} };
const EFF = { compute:0.55, bw:0.65, memUse:0.92, overheadGB:2.0, sched:0.0015 };
const SLAS = [
  { name:'Voice agent',     ttft:0.35, tpot:0.025 },
  { name:'Code completion', ttft:0.6,  tpot:0.030 },
  { name:'Chat',            ttft:1.0,  tpot:0.045 },
  { name:'Document Q&A',    ttft:2.5,  tpot:0.060 },
  { name:'Background job',  ttft:15,   tpot:0.150 },
];
const DEFAULT_CFG = { model:'l70', gpu:'h100', prec:'fp8', kv8:false, tp:4, replicas:1, rate:4, prompt:1024, out:256,
  maxSeqs:128, chunked:true, budget:2048, share:0, cache:true, route:false, spec:false, disagg:false, sla:2, price:4.29 };

function rng(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }

function hw(c){
  const m=MODELS[c.model], g=GPUS[c.gpu], p=PREC[c.prec];
  // On Hopper, 4-bit is weight-only: maths still runs at FP16 speed. Blackwell has native FP4.
  const f = c.prec==='fp16'?g.f16 : c.prec==='fp8'?g.f8 : (g.f4||g.f16);
  const F = f*EFF.compute*c.tp, B = g.bw*EFF.bw*c.tp;
  const sync = c.tp>1 ? m.L*2*Math.log2(c.tp)*6e-6 : 0;
  const weightsGB = m.P*p.b/1e9;
  const kvB = m.kvElems*(c.kv8?1:2);
  const poolGB = g.mem*c.tp;
  const kvRoomGB = poolGB*EFF.memUse - EFF.overheadGB*c.tp - weightsGB;
  return { m,g,p,F,B,sync,weightsGB,kvB,poolGB,kvRoomGB, kvCap:Math.max(0,kvRoomGB*1e9/kvB) };
}
function weightRead(h,tokens){ // bytes of weights touched in one step
  const {m,p}=h; if(!m.moe) return m.P*p.b;
  const frac=1-Math.pow(1-8/256,Math.max(1,tokens)); return (m.shared+(m.P-m.shared)*frac)*p.b;
}
function stepTime(h,decodeSeqs,ctxTokens,preTok,preCtx,specK){
  const tok=decodeSeqs*(1+(specK||0))+preTok;
  const mem=(weightRead(h,tok)+ctxTokens*h.kvB)/h.B;
  const comp=(2*h.m.act*tok + 4*h.m.L*h.m.d*preTok*preCtx/2 + 4*h.m.L*h.m.d*ctxTokens*(1+(specK||0)))/h.F;
  let t=Math.max(mem,comp); if(specK&&decodeSeqs) t*=1.12;
  return { t:t+h.sync+EFF.sched, mem, comp };
}
const SPEC_K=4, SPEC_A=0.6;
const specGain=(a,k)=>a>=1?k+1:(1-Math.pow(a,k+1))/(1-a);
function pct(arr,q){ if(!arr.length) return 0; const s=Float64Array.from(arr).sort(); return s[Math.min(s.length-1,Math.floor(q*s.length))]; }

// Share of each prompt served from the prefix cache. Round-robin loses hits as replicas are added.
function hitRate(c){ if(!c.cache) return 0; return c.share*(c.replicas===1||c.route?0.97:0.35+0.62/c.replicas); }
function simulate(c0,opt={}){
  const c={...c0,hit:hitRate(c0)};
  const h=hw(c), sla=SLAS[c.sla];
  const need=c.prompt+c.out;
  const base={ h, sla, cfg:c, hit:c.hit, fits:h.kvRoomGB>0 && h.kvCap>=need*1.2, weightsGB:h.weightsGB, kvRoomGB:h.kvRoomGB, poolGB:h.poolGB, maxFit:Math.floor(h.kvCap/need) };
  const gpus=c.tp*c.replicas; base.gpus=gpus; base.costHr=gpus*c.price;
  if(!base.fits) return {...base, oom:true, good:0,tput:0,goodTok:0,ttft50:0,ttft95:0,ttft99:0,tpot50:0,gap99:0,kvPeakGB:0,inflight:0,reqs:[]};
  const disagg=c.disagg&&c.replicas>=2;
  let nP=0,nD=c.replicas;
  const h1=stepTime(h,0,0,c.prompt*(1-c.hit/100)||1,c.prompt,0).t;
  if(disagg){
    const b=Math.min(c.maxSeqs,64), st=stepTime(h,b,b*need*0.7,0,0,c.spec?SPEC_K:0).t/(c.spec?specGain(SPEC_A,SPEC_K):1);
    const dl=st*c.out/b; nP=Math.max(1,Math.min(c.replicas-1,Math.round(c.replicas*h1/(h1+dl)))); nD=c.replicas-nP;
  }
  base.nP=nP; base.nD=nD;
  const R=rng(opt.seed||7), T=opt.T||60;
  const n=Math.max(150,Math.min(1200,Math.round(c.rate/nD*T)));
  const lam=c.rate/nD, reqs=[]; let t=0;
  const ln=()=>{ const u=Math.sqrt(-2*Math.log(R()+1e-12))*Math.cos(6.2832*R()); return Math.max(0.3,Math.min(2.6,Math.exp(0.45*u-0.1))); };
  for(let i=0;i<n;i++){ t+=-Math.log(1-R())/lam; const pl=Math.max(16,Math.round(c.prompt*ln())), ol=Math.max(4,Math.round(c.out*ln()));
    reqs.push({ i,arr:t,p:pl,o:ol,left:Math.max(1,Math.round(pl*(1-c.hit/100))),gen:0,start:-1,first:-1,end:-1,ready:t }); }
  const lastArr=t;
  if(disagg){ // FCFS prefill pool, then KV shipped over 400 Gb/s
    const free=new Array(Math.max(1,Math.round(nP))).fill(0); const scale=nP/nD; // requests per decode replica share nP/nD prefill workers
    let clock=0;
    for(const r of reqs){ const s=Math.max(r.arr,clock); const d=stepTime(h,0,0,r.left,r.p,0).t/ Math.max(scale,0.0001);
      const real=stepTime(h,0,0,r.left,r.p,0).t; r.start=s; clock=s+d; r.first=s+real; r.ready=r.first+r.p*h.kvB/40e9+0.004; r.left=0; r.gen=1; }
    reqs.sort((a,b)=>a.ready-b.ready);
  }
  const K=c.spec?SPEC_K:0, G=c.spec?specGain(SPEC_A,SPEC_K):1;
  let clock=0,qi=0,kvUsed=0,kvPeak=0,tokens=0,steps=0,busy=0; const wait=[],pre=[],dec=[]; const gaps=[]; let gapW=0;
  let memBound=0,inflArea=0,ctxT=0; const hardStop=lastArr+T*1.5;
  while((qi<reqs.length||wait.length||pre.length||dec.length)&&clock<hardStop&&steps<60000){
    while(qi<reqs.length&&reqs[qi].ready<=clock) wait.push(reqs[qi++]);
    while(wait.length&&pre.length+dec.length<c.maxSeqs&&kvUsed+wait[0].p+wait[0].o<=h.kvCap){ const r=wait.shift(); kvUsed+=r.p+r.o; if(disagg){ dec.push(r); ctxT+=r.p; } else { r.start=clock; pre.push(r);} }
    if(!pre.length&&!dec.length){ if(qi<reqs.length){ clock=Math.max(clock,reqs[qi].ready); continue;} else if(wait.length){ break; } else break; }
    if(kvUsed>kvPeak) kvPeak=kvUsed;
    let preTok=0,preCtx=0,decN=dec.length; const done=[];
    if(pre.length){
      if(c.chunked){ let b=Math.max(64,c.budget-decN*(1+K)); while(b>0&&pre.length){ const r=pre[0],k=Math.min(b,r.left); r.left-=k; b-=k; preTok+=k; preCtx+=k*(r.p); if(r.left<=0) done.push(pre.shift()); else break; } }
      else { decN=0; let b=Math.max(c.budget,pre[0].left); while(pre.length&&pre[0].left<=b){ const r=pre.shift(); b-=r.left; preTok+=r.left; preCtx+=r.left*r.p; r.left=0; done.push(r);} }
      preCtx=preTok?preCtx/preTok:0;
    }
    const s=stepTime(h,decN,decN?ctxT:0,preTok,preCtx,K); clock+=s.t; steps++; busy+=s.t; if(s.mem>s.comp) memBound+=s.t;
    inflArea+=(pre.length+dec.length+done.length+wait.length)*s.t;
    if(decN){ for(let j=dec.length-1;j>=0;j--){ const r=dec[j]; const adv=Math.min(G,r.o-r.gen); r.gen+=adv; tokens+=adv; ctxT+=adv; r.pend=0;
        if(r.gen>=r.o-1e-6){ r.end=clock; kvUsed-=r.p+r.o; ctxT-=r.p+r.o-(disagg?1:1); dec[j]=dec[dec.length-1]; dec.pop(); } }
      if(ctxT<0) ctxT=0; gaps.push(s.t+gapW); gapW=0; }
    else if(dec.length) gapW+=s.t;
    for(const r of done){ r.first=clock; r.gen=1; tokens++; if(r.o<=1){r.end=clock;kvUsed-=r.p+r.o;} else {dec.push(r); ctxT+=r.p;} }
  }
  const warm=Math.floor(reqs.length*0.1), ttft=[],tpot=[]; let good=0,goodTok=0,cnt=0;
  reqs.sort((a,b)=>a.i-b.i);
  for(let i=warm;i<reqs.length;i++){ const r=reqs[i]; cnt++; r.ttft=r.first<0?hardStop-r.arr:r.first-r.arr; ttft.push(r.ttft);
    if(r.end>0){ r.tpot=(r.end-r.first)/Math.max(1,r.o-1); tpot.push(r.tpot);} else r.tpot=9;
    r.ok=r.end>0&&r.ttft<=sla.ttft&&r.tpot<=sla.tpot; if(r.ok){good++;goodTok+=r.o;} }
  for(let i=0;i<warm;i++){const r=reqs[i]; r.ttft=r.first-r.arr; r.tpot=r.end>0?(r.end-r.first)/Math.max(1,r.o-1):9; r.ok=r.end>0&&r.ttft<=sla.ttft&&r.tpot<=sla.tpot;}
  let allTok=0; for(let i=warm;i<reqs.length;i++) allTok+=Math.min(reqs[i].gen,reqs[i].o); const gfrac=allTok?Math.min(1,goodTok/allTok):0, tput=tokens/Math.max(clock,1e-3)*nD;
  return { ...base, oom:false, good:good/cnt, goodTok:tput*gfrac, tput, ttft50:pct(ttft,.5),ttft95:pct(ttft,.95),ttft99:pct(ttft,.99),
    tpot50:pct(tpot,.5),tpot95:pct(tpot,.95),gap99:pct(gaps,.99)/(1), kvPeakGB:kvPeak*h.kvB/1e9, inflight:inflArea/Math.max(clock,1e-3)*nD,
    memShare:busy?memBound/busy:0, util:busy/Math.max(clock,1e-3), reqs, prefillAlone:h1, costM: tput>0? base.costHr/(tput*3600/1e6):Infinity,
    queueEnd:wait.length };
}
if(typeof module!=='undefined') module.exports={MODELS,GPUS,PREC,EFF,SLAS,DEFAULT_CFG,rng,hw,stepTime,simulate,hitRate,specGain,pct,weightRead};
