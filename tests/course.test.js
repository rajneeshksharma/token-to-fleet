const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { build } = require('../build.js');
const { simulate, DEFAULT_CFG } = require('../src/engine.js');
const read = f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8');
const { CONCEPTS, QUIZ } = new Function(read('data_concepts_core.js') + read('data_concepts.js') + read('data_quiz.js') + ';return {CONCEPTS,QUIZ}')();

test('index.html matches the source files', () => {
  assert.strictEqual(fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8'), build(), 'Run "node build.js" and commit index.html');
});
test('40 complete concepts, five per level', () => {
  assert.strictEqual(CONCEPTS.length, 40);
  CONCEPTS.forEach((c, i) => {
    assert.strictEqual(c.id, i + 1);
    assert.strictEqual(c.level, Math.floor(i / 5) + 1);
    for (const k of ['title', 'easyMeaning', 'meaning', 'analogy', 'improves', 'getsWorse', 'unit', 'mathInternals', 'knob', 'watch', 'mistake', 'practice']) assert.ok(c[k], `${c.title}: ${k}`);
  });
});
test('every scenario has four explained options and every concept has a scenario', () => {
  QUIZ.forEach(q => { assert.strictEqual(q.a.length, 4); q.a.forEach(a => assert.ok(a[0] && a[1])); });
  const covered = new Set(QUIZ.flatMap(q => q.c));
  CONCEPTS.forEach(c => assert.ok(covered.has(c.id), c.title));
});
test('the correct answer is not given away by its length', () => {
  const longest = QUIZ.filter(q => q.a[0][0].length > Math.max(...q.a.slice(1).map(a => a[0].length))).length;
  assert.ok(longest < QUIZ.length / 3, `${longest} of ${QUIZ.length}`);
});
test('the simulator behaves like a server', () => {
  const run = o => simulate({ ...DEFAULT_CFG, ...o });
  assert.ok(run({ rate: 40 }).good < run({ rate: 4 }).good, 'overload hurts');
  assert.ok(run({ prec: 'fp16' }).tpot50 > run({ prec: 'fp8' }).tpot50, 'heavier weights stream slower');
  assert.ok(run({ prompt: 6144, rate: 2, chunked: false }).gap99 > run({ prompt: 6144, rate: 2 }).gap99, 'chunking shortens pauses');
  assert.ok(run({ tp: 1, prec: 'fp16' }).oom, '70B at FP16 does not fit one H100');
});
test('the first-page demonstration tells the truth', () => {
  const run = o => simulate({ ...DEFAULT_CFG, prompt: 12288, out: 256, rate: 2, share: 70, tp: 4, maxSeqs: 64, sla: 3, ...o });
  const before = run({ cache: false, prec: 'fp16' }), after = run({ cache: true, prec: 'fp8' });
  assert.ok(before.good < 0.05 && Math.round(before.ttft50) >= 45 && after.good > 0.95 && after.ttft50 < 0.25 && after.costM < before.costM * 0.55);
});
test('search pages on disk match the source files', () => {
  const { pages, SITE } = require('../build.js'), out = pages();
  for (const f in out) assert.strictEqual(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), out[f], `Run "node build.js" and commit ${f}`);
  const concept = Object.keys(out).filter(f => /^learn\/.+\.html$/.test(f) && f !== 'learn/index.html');
  assert.strictEqual(concept.length, 40, 'one page per concept, no slug clashes');
  concept.forEach(f => {
    const url = SITE + f;
    assert.ok(out[f].includes(`<link rel="canonical" href="${url}">`), f);
    assert.ok(out['sitemap.xml'].includes(`<loc>${url}</loc>`), f);
    assert.ok(out['learn/index.html'].includes(`href="${f.slice(6)}"`), f);
    assert.match(out[f], /<meta name="description" content="[^"<>]{50,260}">/, f);
  });
});
test('the course page describes itself to search engines', () => {
  const { SITE } = require('../build.js'), html = build();
  assert.ok(html.includes(`<link rel="canonical" href="${SITE}">`));
  assert.strictEqual(JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@type'], 'Course');
});
test('every field guide symptom has a question page', () => {
  const { pages, SITE } = require('../build.js'), out = pages();
  const { TRIAGE } = new Function(read('data_quiz.js') + ';return {TRIAGE}')();
  const qs = Object.keys(out).filter(f => /^questions\/.+\.html$/.test(f) && f !== 'questions/index.html');
  assert.strictEqual(qs.length, TRIAGE.length, 'one page per symptom, no slug clashes');
  TRIAGE.forEach(r => assert.match(r[4], /^(Why|How) .+\?$/, r[0]));
  qs.forEach(f => {
    assert.ok(out[f].includes(`<link rel="canonical" href="${SITE}${f}">`), f);
    assert.ok(out['sitemap.xml'].includes(`<loc>${SITE}${f}</loc>`), f);
    assert.ok(out['questions/index.html'].includes(`href="${f.slice(10)}"`), f);
    assert.match(out[f], /<meta name="description" content="[^"<>`]{50,260}">/, f);
    assert.match(out[f], /href="\.\.\/learn\/[a-z0-9-]+\.html"/, f);
  });
});
test('every concept page is titled with the question it answers', () => {
  const out = require('../build.js').pages();
  CONCEPTS.forEach(c => {
    assert.match(c.ask || '', /^(What|How) [^<>&"']+\?$/, c.title);
    const hit = Object.keys(out).filter(f => out[f].includes(`<title>${c.ask} | Token to Fleet</title>`) && out[f].includes(`<h1>${c.ask}</h1>`));
    assert.strictEqual(hit.length, 1, c.title);
  });
});
test('one of anything is singular, and the next lesson is the first one not mastered', () => {
  const { count, nextUp } = new Function(read('data_concepts_core.js') + read('data_concepts.js') + read('ui.js') + read('home.js') + ';return {count,nextUp}')();
  assert.strictEqual(count(1, 'GPU'), '1 GPU');
  assert.strictEqual(count(4, 'GPU'), '4 GPUs');
  assert.strictEqual(count(1200, 'token'), '1,200 tokens');
  assert.strictEqual(nextUp([]).id, 1);
  assert.strictEqual(nextUp([1, 33]).id, 2, 'opening or mastering a later lesson does not move the path');
  assert.strictEqual(nextUp(CONCEPTS.map(c => c.id)), undefined);
});
test('search finds ideas, labs, incidents and symptoms', () => {
  const { searchAll } = new Function(['data_concepts_core.js', 'data_concepts.js', 'data_quiz.js', 'ui.js', 'engine.js', 'labs.js', 'play.js', 'search.js'].map(read).join('\n') + ';return {searchAll}')();
  const hrefs = q => searchAll(q).map(r => r.href);
  assert.strictEqual(hrefs('prefix caching')[0], '#/learn/13', 'a title match comes first');
  assert.ok(hrefs('--max-num-seqs').some(h => h.startsWith('#/learn/')), 'engine flags are searchable');
  assert.ok(hrefs('CFO').includes('#/play/cfo'));
  assert.ok(hrefs('roofline').includes('#/labs/roofline'));
  assert.ok(hrefs('broken json').includes('#/guide'), 'every word must match, in any order');
  assert.ok(hrefs('kafka').includes('#/guide') && hrefs('AWS').includes('#/guide'), 'backend equivalents are searchable');
  assert.deepStrictEqual(searchAll('zzzz'), []);
  assert.deepStrictEqual(searchAll('  '), []);
});
test('every idea names its sources, and its server commands are real commands', () => {
  const { SOURCES } = new Function(read('data_quiz.js') + ';return {SOURCES}')();
  const out = require('../build.js').pages();
  SOURCES.forEach(s => assert.match(s[1], /^https:\/\/\S+$/, s[0]));
  CONCEPTS.forEach(c => {
    assert.ok(Array.isArray(c.src) && c.src.length >= 2, `${c.title}: at least two sources`);
    c.src.forEach(i => assert.ok(SOURCES[i], `${c.title}: source ${i}`));
    if (c.cfg) assert.match(c.cfg, /^(#.*\n)*(vllm (serve|bench serve) |curl -s localhost:8000\/metrics )/, c.title);
    const page = Object.values(out).find(h => h.includes(`<h1>${c.ask}</h1>`));
    assert.ok(page.includes(`href="${SOURCES[c.src[0]][1]}"`), `${c.title}: page links its source`);
    assert.strictEqual(page.includes('data-copy>Copy command</button>') && page.includes("closest('[data-copy]')"), !!c.cfg, `${c.title}: a copy button exactly when there is a command`);
  });
  assert.ok(CONCEPTS.filter(c => c.cfg).length >= 30, 'most ideas show a command');
});
test('every copyable flag is one found on the vLLM reference, and none is cut short', () => {
  // Read on https://docs.vllm.ai/en/latest/cli/serve/ and /cli/bench/serve/ on 23 December 2026. Add a flag here only after finding it there.
  const KNOWN = new Set(['--dtype', '--max-num-seqs', '--max-model-len', '--max-num-batched-tokens', '--gpu-memory-utilization', '--kv-cache-dtype', '--enable-prefix-caching', '--disable-prefix-caching', '--enable-chunked-prefill', '--disable-chunked-prefill', '--long-prefill-token-threshold', '--tensor-parallel-size', '--pipeline-parallel-size', '--data-parallel-size', '--enable-expert-parallel', '--enable-eplb', '--spec-method', '--spec-model', '--spec-tokens', '--enable-mfu-metrics', '--kv-offloading-size', '--kv-offloading-backend', '--scheduling-policy', '--max-num-queued-reqs', '--enable-sleep-mode', '--structured-outputs-config', '--enable-lora', '--max-loras', '--max-cpu-loras', '--max-lora-rank', '--lora-modules', '--kv-cache-metrics', '--limit-mm-per-prompt', '--mm-processor-cache-gb', '--backend', '--model', '--endpoint', '--dataset-name', '--dataset-path', '--num-prompts', '--request-rate', '--burstiness']);
  const { command, INC } = new Function(['data_concepts_core.js', 'data_concepts.js', 'data_quiz.js', 'ui.js', 'engine.js', 'play.js'].map(read).join('\n') + ';return {command,INC}')();
  const on = { ...DEFAULT_CFG, kv8: true, spec: true, disagg: true, replicas: 2 };
  const all = [...CONCEPTS.filter(c => c.cfg).map(c => [c.title, c.cfg]), ...INC.map(i => [i.name, command({ ...DEFAULT_CFG, ...i.cfg })]), ['every switch on', command(on)], ['every switch off', command({ ...DEFAULT_CFG, chunked: false, cache: false })]];
  all.forEach(([name, cmd]) => {
    (cmd.replace(/^#.*$/gm, '').match(/--[a-z][a-z0-9-]*/g) || []).forEach(f => assert.ok(KNOWN.has(f), `${name}: ${f} is not on the checked list`));
    for (const m of cmd.matchAll(/--(max-num-batched-tokens|max-model-len) (\d+)/g)) assert.strictEqual(+m[2] % 256, 0, `${name}: ${m[0]} is not a whole number of 256 tokens`);
  });
  assert.match(command(DEFAULT_CFG), /--enable-chunked-prefill/, 'the command says so when chunked prefill is on');
  assert.match(command({ ...DEFAULT_CFG, chunked: false }), /--disable-chunked-prefill/);
});
test('the stuttering incident explains why slicing alone is not enough', () => {
  const { INC } = new Function(['data_concepts_core.js', 'data_concepts.js', 'data_quiz.js', 'ui.js', 'engine.js', 'play.js'].map(read).join('\n') + ';return {INC}')();
  const inc = INC.find(i => i.id === 'stutter'), solved = r => inc.goals.every(g => g[1](r)), run = o => { const c = { ...DEFAULT_CFG, ...inc.cfg, ...o }; return [c, simulate(c)]; };
  assert.strictEqual(inc.hint(...run({})), '', 'no hint before the obvious fix is tried');
  const [c, r] = run({ chunked: true });
  assert.ok(!solved(r), 'chunked prefill alone leaves the pause too long');
  assert.match(inc.hint(c, r), /Lower the token budget/);
  const [c2, r2] = run({ chunked: true, budget: c.budget / 2 });
  assert.ok(solved(r2), 'following the hint solves it');
  assert.strictEqual(inc.hint(c2, r2), '');
});
test('recall asks only about mastered ideas unless a diagnostic is chosen', () => {
  const { quizPool } = new Function(['data_concepts_core.js', 'data_concepts.js', 'data_quiz.js', 'recall.js'].map(read).join('\n') + ';return {quizPool}')();
  assert.deepStrictEqual(quizPool([], 0, false), []);
  const two = quizPool([1, 2], 0, false), half = CONCEPTS.slice(0, 20).map(c => c.id);
  two.forEach(i => assert.ok(QUIZ[i].c.every(id => id <= 2)));
  assert.ok(quizPool(half, 0, false).length > 5);
  quizPool(half, 0, false).forEach(i => assert.ok(QUIZ[i].c.every(id => half.includes(id)), QUIZ[i].q));
  assert.strictEqual(quizPool([], 0, true).length, QUIZ.length, 'a diagnostic covers everything');
  assert.strictEqual(quizPool(CONCEPTS.map(c => c.id), 0, false).length, QUIZ.length);
  quizPool([], 5, true).forEach(i => assert.ok(QUIZ[i].c.some(id => CONCEPTS[id - 1].level === 5)));
});
test('static pages follow the theme chosen in the course', () => {
  const { pages, KEY } = require('../build.js'), out = pages();
  assert.ok(read('app.js').includes(`const KEY='${KEY}'`));
  const html = Object.keys(out).filter(f => f.endsWith('.html'));
  html.forEach(f => { assert.ok(out[f].includes(`dataset.theme=JSON.parse(localStorage.getItem('${KEY}')).theme`), f); assert.ok(out[f].includes('aria-label="Switch between light and dark theme"'), f); });
  assert.ok(fs.readFileSync(path.join(__dirname, '../how-to-run.html'), 'utf8').includes(`localStorage.getItem('${KEY}')`));
});
test('the first-page chart zooms in once every reply fits a shorter span', () => {
  const { demoSpan, DEMO_SPAN } = new Function(read('data_concepts_core.js') + read('data_concepts.js') + read('ui.js') + read('home.js') + ';return {demoSpan,DEMO_SPAN}')();
  assert.strictEqual(demoSpan([3, Infinity]), DEMO_SPAN, 'someone is still waiting');
  assert.strictEqual(demoSpan([90, 100]), DEMO_SPAN);
  assert.strictEqual(demoSpan([1, 3.5]), 4);
  assert.strictEqual(demoSpan([1, 11]), 12);
});
test('field guide metrics carry the vllm: prefix, and backend equivalents point at real ideas', () => {
  const { TRIAGE, BRIDGE } = new Function(read('data_quiz.js') + ';return {TRIAGE,BRIDGE}')();
  [...TRIAGE.flatMap(r => [r[1], r[2]]), ...BRIDGE.map(r => r[1])].forEach(s => (s.match(/`[^`]+`/g) || []).forEach(m => assert.match(m, /^`(vllm:[a-z_]+|--[a-z-]+)`$/, `${m} is neither a vllm: metric nor a flag`)));
  BRIDGE.forEach(r => { assert.ok(r[0] && r[1] && r[2].length, r[0]); r[2].forEach(i => assert.ok(CONCEPTS[i - 1], `${r[0]}: idea ${i}`)); });
});
test('text keeps a contrast of at least 4.5 to 1 in both themes', () => {
  const css = read('style.css'), vars = block => Object.fromEntries([...block.matchAll(/--([a-z0-9]+):#([0-9a-f]{6}|[0-9a-f]{3})\b/g)].map(m => [m[1], '#' + (m[2].length === 3 ? m[2].replace(/./g, '$&$&') : m[2])]));
  const dark = vars(css.slice(css.indexOf(':root{'), css.indexOf(':root[data-theme=light]'))), light = { ...dark, ...vars(css.slice(css.indexOf(':root[data-theme=light]'), css.indexOf('*{box-sizing'))) };
  const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  const pairs = [...['ink', 'ink2', 'ink3', 'good', 'bad'].flatMap(f => ['bg', 'surf', 'rise'].map(b => [f, b])), ...['wt', 'kv', 'pre', 'dec'].map(b => ['onfill', b]), ['bg', 'ink'], ['ink', 'line2']];
  for (const [name, t] of [['dark', dark], ['light', light]]) for (const [f, b] of pairs) assert.ok(ratio(t[f], t[b]) >= 4.5, `${name}: --${f} on --${b} is ${ratio(t[f], t[b]).toFixed(2)} to 1`);
});
test('routing lab: spreading the big customer hides thrash behind the overall hit rate', () => {
  const { routeSim } = new Function(['data_concepts_core.js', 'data_concepts.js', 'ui.js', 'engine.js', 'labs.js'].map(read).join('\n') + ';return {routeSim}')();
  const eager = routeSim('kv', 0, 60, 80), middle = routeSim('kv', 1, 60, 80), pinned = routeSim('kv', 6, 60, 80);
  assert.ok(eager.hit > 0.6 && eager.other < 0.25, `overall ${eager.hit}, other customers ${eager.other}`);
  assert.ok(middle.other > eager.other + 0.3, 'a middle weight keeps the other customers warm');
  assert.ok(pinned.other > middle.other && pinned.busy > 0.6, 'pinning keeps caches and makes a hotspot');
});
test('routing lab: a miss penalty scaled by prompt length helps at weight 1, and a high flat weight can still beat it', () => {
  const { routeSim, routeMeanP95 } = new Function(['data_concepts_core.js', 'data_concepts.js', 'ui.js', 'engine.js', 'labs.js'].map(read).join('\n') + ';return {routeSim,routeMeanP95}')();
  assert.deepStrictEqual(routeSim('kv', 1, 60, 80, undefined, 11), routeSim('kv', 1, 60, 80), 'equal prompts and seed 11 stay the default');
  assert.ok(routeMeanP95(1, 40, 70, 'len').all < routeMeanP95(1, 40, 70, 'flat').all - 0.1, 'at weight 1 the router that knows each length is faster');
  const known = routeMeanP95(3, 20, 90, 'len'), assumed = routeMeanP95(3, 20, 90, 'flat');
  assert.ok(known.all > assumed.all, 'at weight 3 the flat guess wins overall');
  assert.ok(known.short < assumed.short - 0.1, 'short prompts are still faster when the router knows their length');
  assert.ok(known.long > assumed.long + 0.1, 'long prompts pay for it');
  assert.ok(Number.isNaN(routeSim('kv', 1, 100, 80).p95Short), 'no short prompts, no P95 for them');
});
test('sitemap: lastmod moves only when the page changes', () => {
  const { pages, lastmod, SITE } = require('../build.js'), map = pages()['sitemap.xml'], today = new Date().toISOString().slice(0, 10);
  assert.strictEqual(lastmod('<p>same</p>', '<p>same</p>', '2026-12-01', today), '2026-12-01', 'an unchanged page keeps its date');
  assert.strictEqual(lastmod('<p>new</p>', '<p>old</p>', '2026-12-01', today), today, 'a changed page gets today');
  assert.strictEqual(lastmod('<p>new</p>', null, undefined, today), today, 'a new page gets today');
  const dated = [...map.matchAll(/<url><loc>([^<]+)<\/loc><lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod><\/url>/g)];
  assert.strictEqual(dated.length, map.match(/<loc>/g).length - 1, 'every generated page has a date; how-to-run.html is written by hand and has none');
  dated.forEach(([, url, date]) => assert.ok(date <= today, `${url} is dated in the future: ${date}`));
  assert.ok(map.includes(`<url><loc>${SITE}how-to-run.html</loc></url>`));
});
