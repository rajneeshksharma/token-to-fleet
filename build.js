// Joins everything in src/ into one self-contained index.html. No dependencies: node build.js
const fs = require('fs'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const font = (name, file, weights) => `@font-face{font-family:"${name}";font-weight:${weights};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(__dirname, 'src/fonts', file)).toString('base64')}) format("woff2")}`;
const SITE = 'https://rajneeshksharma.github.io/token-to-fleet/';
const ORDER = ['data_concepts_core.js', 'data_concepts.js', 'data_quiz.js', 'ui.js', 'engine.js', 'labs.js', 'play.js', 'recall.js', 'home.js', 'app.js'];

function build() {
  const js = ORDER.map(src).join('\n').replace(/^if\(typeof module.*$/gm, '').replace(/<\/script/gi, '<\\/script');
  const fonts = [font('Red Hat Text', 'red-hat-text.woff2', '300 700'), font('Red Hat Display', 'red-hat-display.woff2', '300 900'), font('Red Hat Mono', 'red-hat-mono.woff2', '300 700')].join('\n');
  return src('shell.html').replaceAll('%SITE%', SITE).replace('/*FONTS*/', () => fonts).replace('/*CSS*/', () => src('style.css')).replace('/*JS*/', () => js);
}

// Search engines cannot index the #/learn/7 addresses inside index.html, so every concept also gets a plain page of its own.
const slug = c => c.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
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
</head>
<body>
<header class="top"><div class="wrap"><a class="brand" href="../">Token to Fleet<span>by Rajneesh Sharma</span></a><div class="tools" style="margin-left:auto"><a class="btn sm" href="./">All 40 ideas</a><a class="btn sm" href="../">Open the course</a></div></div></header>
<main><div class="wrap">${body}</div></main>
<footer><div class="wrap"><span>Token to Fleet. Made by <b>Rajneesh Sharma</b>.</span><span>A free, hands-on course in serving large language models.</span></div></footer>
</body>
</html>
`;
}
function pages() {
  const { CONCEPTS, LEVELS, esc, md } = new Function(['data_concepts_core.js', 'data_concepts.js', 'ui.js'].map(src).join('\n') + ';return {CONCEPTS,LEVELS,esc,md}')();
  const level = c => LEVELS[c.level - 1].name, file = c => `learn/${slug(c)}.html`, out = {};
  CONCEPTS.forEach((c, i) => {
    const p = CONCEPTS[i - 1], n = CONCEPTS[i + 1];
    out[file(c)] = page(file(c), `${c.title} explained: LLM inference in plain words`, c.easyMeaning, `<article style="max-width:860px">
<div class="chead"><div><p class="muted"><a href="./">LLM serving concepts</a> / Level ${c.level}: ${level(c)}</p><h1>${esc(c.title)}</h1></div></div>
<p class="lead">${esc(c.easyMeaning)}</p>
<div class="pair"><div><h2>Picture it</h2><p>${esc(c.analogy)}</p></div><div><h2>What the system does</h2><p>${esc(c.meaning)}</p></div></div>
<div class="pair trade"><div><h2>You gain</h2><p>${esc(c.improves)}</p></div><div><h2>You pay</h2><p>${esc(c.getsWorse)}</p></div></div>
<div class="fact"><b>In numbers</b><span>${esc(c.unit)}</span></div>
<p><a class="btn main" href="../#/learn/${c.id}">Try ${esc(c.title)} in the interactive course</a></p>
<section class="master"><h2>How to master it</h2><dl><dt>Turn this</dt><dd>${md(c.knob)}</dd><dt>Watch this</dt><dd>${md(c.watch)}</dd><dt>Common mistake</dt><dd>${md(c.mistake)}</dd><dt>Practise</dt><dd>${md(c.practice)}</dd></dl></section>
<h2>The mathematics and internals</h2><p class="muted" style="margin-top:8px">${md(c.mathInternals)}</p>
<div class="pn">${p ? `<a class="btn" href="${slug(p)}.html">Back: ${esc(p.title)}</a>` : '<span></span>'}${n ? `<a class="btn main" href="${slug(n)}.html">Next: ${esc(n.title)}</a>` : '<a class="btn main" href="../#/play">Finish in the playground</a>'}</div>
</article>`, esc);
  });
  out['learn/index.html'] = page('learn/', 'LLM inference and serving concepts: 40 ideas in 8 levels', 'Forty ideas about serving large language models, from tokens and KV cache to batching, quantization, autoscaling and fleet design, each explained in plain words.', `<h1 class="page">LLM serving concepts</h1><p class="intro">Forty ideas in eight levels, each explained in plain words. Every page links to the interactive course, where you can break and fix a simulated server.</p>
<div class="levels" style="margin-top:36px">${LEVELS.map(L => `<section><h2>Level ${L.n}: ${L.name}<small>${L.aim}</small></h2><ol>${CONCEPTS.filter(c => c.level === L.n).map(c => `<li><a href="${slug(c)}.html"><span>${c.id}</span>${esc(c.title)}</a></li>`).join('')}</ol></section>`).join('')}</div>`, esc);
  out['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['', 'learn/', ...CONCEPTS.map(file), 'how-to-run.html'].map(u => `<url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`;
  out['robots.txt'] = `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`;
  return out;
}
if (require.main === module) {
  const out = { 'index.html': build(), ...pages() };
  fs.mkdirSync(path.join(__dirname, 'learn'), { recursive: true });
  for (const f in out) fs.writeFileSync(path.join(__dirname, f), out[f]);
  console.log(`index.html written, ${(out['index.html'].length / 1024).toFixed(0)} KB, plus ${Object.keys(out).length - 1} search files`);
}
module.exports = { build, pages, ORDER, SITE };
