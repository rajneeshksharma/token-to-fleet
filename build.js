// Joins everything in src/ into one self-contained index.html. No dependencies: node build.js
const fs = require('fs'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const font = (name, file, weights) => `@font-face{font-family:"${name}";font-weight:${weights};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(__dirname, 'src/fonts', file)).toString('base64')}) format("woff2")}`;
const SITE = 'https://rajneeshksharma.github.io/token-to-fleet/';
// The static pages follow the theme chosen in the course, which is kept under this key in the reader's browser.
const KEY = src('app.js').match(/const KEY='([^']+)'/)[1];
const THEME = `<script>try{document.documentElement.dataset.theme=JSON.parse(localStorage.getItem('${KEY}')).theme||'dark'}catch(e){}</script>`;
const FLIP = `var d=document.documentElement,s;try{s=JSON.parse(localStorage.getItem('${KEY}'))}catch(e){}s=s&&s.v===3?s:{v:3};s.theme=d.dataset.theme=d.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem('${KEY}',JSON.stringify(s))}catch(e){}`;
const COPY = `<script>document.addEventListener('click',e=>{const b=e.target.closest('[data-copy]');if(b)navigator.clipboard.writeText(b.closest('section').querySelector('pre').textContent).then(()=>b.textContent='Copied',()=>b.textContent='Copy was blocked. Select the text by hand.')})</script>`;
const ORDER = ['data_concepts_core.js', 'data_concepts.js', 'data_quiz.js', 'ui.js', 'engine.js', 'labs.js', 'play.js', 'recall.js', 'home.js', 'search.js', 'app.js'];

function build() {
  const js = ORDER.map(src).join('\n').replace(/^if\(typeof module.*$/gm, '').replace(/<\/script/gi, '<\\/script');
  const fonts = [font('Red Hat Text', 'red-hat-text.woff2', '300 700'), font('Red Hat Display', 'red-hat-display.woff2', '300 900'), font('Red Hat Mono', 'red-hat-mono.woff2', '300 700')].join('\n');
  return src('shell.html').replaceAll('%SITE%', SITE).replace('/*FONTS*/', () => fonts).replace('/*CSS*/', () => src('style.css')).replace('/*JS*/', () => js);
}

// Search engines cannot index the #/learn/7 addresses inside index.html, so every concept also gets a plain page of its own.
const slug = c => (c.title || c[4]).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function page(file, title, desc, body, esc) {
  return `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | Token to Fleet</title>
<meta name="description" content="${esc(desc)}">
<meta name="author" content="Rajneesh Sharma">
<link rel="canonical" href="${SITE}${file}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="article">
<meta property="og:url" content="${SITE}${file}">
<meta property="og:image" content="${SITE}docs/share-card.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<style>
@font-face{font-family:"Red Hat Text";font-weight:300 700;font-display:swap;src:url(../src/fonts/red-hat-text.woff2) format("woff2")}
@font-face{font-family:"Red Hat Display";font-weight:300 900;font-display:swap;src:url(../src/fonts/red-hat-display.woff2) format("woff2")}
@font-face{font-family:"Red Hat Mono";font-weight:300 700;font-display:swap;src:url(../src/fonts/red-hat-mono.woff2) format("woff2")}
</style>
<link rel="stylesheet" href="../src/style.css">
${THEME}
</head>
<body>
<header class="top"><div class="wrap"><a class="brand" href="../">Token to Fleet<span>by Rajneesh Sharma</span></a><div class="tools" style="margin-left:auto"><a class="btn sm" href="../learn/">All 40 ideas</a><a class="btn sm" href="../questions/">Common problems</a><a class="btn sm" href="../">Open the course</a><button class="btn sm" aria-label="Switch between light and dark theme" onclick="${FLIP}"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 3a7 7 0 0 1 0 14z" fill="currentColor"/></svg></button></div></div></header>
<main><div class="wrap">${body}</div></main>
<footer><div class="wrap"><span>Token to Fleet. Made by <b>Rajneesh Sharma</b>.</span><span>A free, hands-on course in serving large language models.</span></div></footer>
${body.includes('data-copy') ? COPY + '\n' : ''}</body>
</html>
`;
}
function pages() {
  const { CONCEPTS, LEVELS, TRIAGE, esc, md, realHTML } = new Function(['data_concepts_core.js', 'data_concepts.js', 'data_quiz.js', 'ui.js'].map(src).join('\n') + ';return {CONCEPTS,LEVELS,TRIAGE,esc,md,realHTML}')();
  const level = c => LEVELS[c.level - 1].name, file = c => `learn/${slug(c)}.html`, out = {};
  CONCEPTS.forEach((c, i) => {
    const p = CONCEPTS[i - 1], n = CONCEPTS[i + 1];
    out[file(c)] = page(file(c), c.ask, c.easyMeaning, `<article style="max-width:860px">
<div class="chead"><div><p class="muted"><a href="./">LLM serving concepts</a> / Level ${c.level}: ${level(c)} / ${esc(c.title)}</p><h1>${esc(c.ask)}</h1></div></div>
<p class="lead">${esc(c.easyMeaning)}</p>
<div class="pair"><div><h2>Picture it</h2><p>${esc(c.analogy)}</p></div><div><h2>What the system does</h2><p>${esc(c.meaning)}</p></div></div>
<div class="pair trade"><div><h2>You gain</h2><p>${esc(c.improves)}</p></div><div><h2>You pay</h2><p>${esc(c.getsWorse)}</p></div></div>
<div class="fact"><b>In numbers</b><span>${esc(c.unit)}</span></div>
<p><a class="btn main" href="../#/learn/${c.id}">Try ${esc(c.title)} in the interactive course</a></p>
<section class="master"><h2>How to master it</h2><dl><dt>Turn this</dt><dd>${md(c.knob)}</dd><dt>Watch this</dt><dd>${md(c.watch)}</dd><dt>Common mistake</dt><dd>${md(c.mistake)}</dd><dt>Practise</dt><dd>${md(c.practice)}</dd></dl></section>
${realHTML(c)}
<h2>The mathematics and internals</h2><p class="muted" style="margin-top:8px">${md(c.mathInternals)}</p>
<div class="pn">${p ? `<a class="btn" href="${slug(p)}.html">Back: ${esc(p.title)}</a>` : '<span></span>'}${n ? `<a class="btn main" href="${slug(n)}.html">Next: ${esc(n.title)}</a>` : '<a class="btn main" href="../#/play">Finish in the playground</a>'}</div>
</article>`, esc);
  });
  out['learn/index.html'] = page('learn/', 'LLM inference and serving concepts: 40 ideas in 8 levels', 'Forty ideas about serving large language models, from tokens and KV cache to batching, quantization, autoscaling and fleet design, each explained in plain words.', `<h1 class="page">LLM serving concepts</h1><p class="intro">Forty ideas in eight levels, each explained in plain words. Every page links to the interactive course, where you can break and fix a simulated server.</p>
<div class="levels" style="margin-top:36px">${LEVELS.map(L => `<section><h2>Level ${L.n}: ${L.name}<small>${L.aim}</small></h2><ol>${CONCEPTS.filter(c => c.level === L.n).map(c => `<li><a href="${slug(c)}.html"><span>${c.id}</span>${esc(c.title)}</a></li>`).join('')}</ol></section>`).join('')}</div>`, esc);
  const qfile = r => `questions/${slug(r)}.html`, plain = s => s.replace(/`/g, '');
  TRIAGE.forEach((r, i) => {
    const p = TRIAGE[i - 1], n = TRIAGE[i + 1];
    out[qfile(r)] = page(qfile(r), r[4], `${plain(r[0])}. First fix: ${plain(r[2])}. How to confirm the cause, and the LLM serving ideas behind the fix.`, `<article style="max-width:860px">
<div class="chead"><div><p class="muted"><a href="./">LLM serving problems</a></p><h1>${esc(r[4])}</h1></div></div>
<p class="lead">What people notice: ${esc(r[0].toLowerCase())}.</p>
<section class="master"><h2>Find the cause before you change anything</h2><dl><dt>Confirm it</dt><dd>${md(r[1])}</dd><dt>First fix</dt><dd>${md(r[2])}</dd></dl></section>
<h2>The ideas behind the fix</h2>
${r[3].map(id => CONCEPTS[id - 1]).map(c => `<section class="master"><h2><a href="../${file(c)}">${esc(c.title)}</a></h2><p class="muted">${esc(c.easyMeaning)}</p><dl><dt>Turn this</dt><dd>${md(c.knob)}</dd><dt>Watch this</dt><dd>${md(c.watch)}</dd><dt>Common mistake</dt><dd>${md(c.mistake)}</dd></dl></section>`).join('\n')}
<p class="row"><a class="btn main" href="../#/play">Practise on the simulated server</a><a class="btn" href="../#/guide">Open the full field guide</a></p>
<div class="pn">${p ? `<a class="btn" href="${slug(p)}.html">Back</a>` : '<span></span>'}${n ? `<a class="btn main" href="${slug(n)}.html">Next: ${esc(n[4])}</a>` : '<a class="btn main" href="./">All common problems</a>'}</div>
</article>`, esc);
  });
  out['questions/index.html'] = page('questions/', 'Common LLM serving problems and their first fix', 'Ten things that go wrong when you serve a large language model: slow first token, stuttering streams, out of memory, high cost, broken JSON. How to confirm each cause and what to fix first.', `<h1 class="page">Common LLM serving problems</h1><p class="intro">Ten things that go wrong on a real server. Each page says how to confirm the cause, what to fix first, and which ideas explain it.</p>
<div class="lablist" style="margin-top:32px">${TRIAGE.map(r => `<a href="${slug(r)}.html"><h2>${esc(r[4])}</h2><p>${esc(r[0])}.</p><small>First fix: ${md(r[2])}</small></a>`).join('')}</div>`, esc);
  const onDisk = f => fs.existsSync(path.join(__dirname, f)) ? fs.readFileSync(path.join(__dirname, f), 'utf8') : null, oldMap = onDisk('sitemap.xml') || '', today = new Date().toISOString().slice(0, 10);
  const dated = u => { const f = u === '' || u.endsWith('/') ? u + 'index.html' : u, made = f === 'index.html' ? build() : out[f]; if (made === undefined) return '';
    const old = oldMap.split(`<loc>${SITE}${u}</loc><lastmod>`)[1]; return `<lastmod>${lastmod(made, onDisk(f), old && old.slice(0, 10), today)}</lastmod>`; };
  out['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['', 'learn/', ...CONCEPTS.map(file), 'questions/', ...TRIAGE.map(qfile), 'how-to-run.html'].map(u => `<url><loc>${SITE}${u}</loc>${dated(u)}</url>`).join('\n')}\n</urlset>\n`;
  out['robots.txt'] = `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`;
  return out;
}
function lastmod(made, saved, previous, today) { return made === saved && previous ? previous : today; }
if (require.main === module) {
  const out = { 'index.html': build(), ...pages() };
  for (const f in out) { fs.mkdirSync(path.dirname(path.join(__dirname, f)), { recursive: true }); fs.writeFileSync(path.join(__dirname, f), out[f]); }
  console.log(`index.html written, ${(out['index.html'].length / 1024).toFixed(0)} KB, plus ${Object.keys(out).length - 1} search files`);
}
module.exports = { build, pages, lastmod, ORDER, SITE, KEY };
