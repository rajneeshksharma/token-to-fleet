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
const orderLab = () => new Function(['data_concepts_core.js', 'data_concepts.js', 'data_quiz.js', 'ui.js', 'engine.js', 'labs.js', 'play.js', 'recall.js', 'search.js'].map(read).join('\n') + ';return {orderSim,orderMove,orderSay,orderWon,ORDER_PRESETS,LABS,CHECKS,SOURCES,searchAll,lessonQuiz}')();
test('prompt-order lab: the three presets reuse 0%, 25% and 82% of the prompt', () => {
  const { orderSim, ORDER_PRESETS } = orderLab(), at = k => orderSim(ORDER_PRESETS[k], 1, 50000), pc = r => Math.round(r.rate * 100);
  assert.deepStrictEqual([at('first').hit, pc(at('first'))], [0, 0]);
  assert.deepStrictEqual([at('typical').hit, pc(at('typical'))], [800, 25]);
  assert.deepStrictEqual(at('typical').rows.map(b => b.hit), [true, false, false, false, false, false], 'stable blocks under the timestamp are read again');
  assert.deepStrictEqual(at('typical').rows.map(b => b.breaker), [false, true, false, false, false, false], 'only the timestamp is out of place');
  const best = at('stable');
  assert.deepStrictEqual([best.hit, best.total, best.max, pc(best)], [2600, 3170, 2600, 82]);
  assert.strictEqual(Math.round(best.ttft * 1000), 217, '2,600 tokens at 12,000 tokens per second');
  assert.strictEqual(best.cost.toFixed(2), '39.00', '2,600 tokens × 50,000 requests at $0.30 per million');
  assert.ok(best.rows.every(b => !b.breaker), 'with every stable block first, nothing reusable is lost');
});
test('prompt-order lab: the cache stops at the first block that changes, in every order of the six blocks', () => {
  // Tokens and stable blocks are typed here from the lab spec, so the lab's own table is checked against them.
  const TOK = { sys: 800, tools: 1200, shots: 600, time: 20, doc: 400, user: 150 }, STABLE = { 1: ['sys', 'tools', 'shots'], 2: ['sys', 'shots', 'doc'] };
  const perms = a => a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(p => [x, ...p]));
  const { orderSim } = orderLab();
  for (const round of [1, 2]) for (const order of perms(Object.keys(TOK))) {
    const fixed = id => STABLE[round].includes(id), cut = order.findIndex(id => !fixed(id)), want = order.slice(0, cut).reduce((s, id) => s + TOK[id], 0), r = orderSim(order, round, 50000), at = `round ${round}: ${order}`;
    assert.deepStrictEqual([r.hit, r.total, r.rows.map(b => b.id).join()], [want, 3170, order.join()], at);
    r.rows.forEach((b, i) => {
      assert.strictEqual(b.hit, i < cut, `${at}: block ${i + 1} is reused`);
      assert.strictEqual(b.breaker, !fixed(b.id) && order.slice(i + 1).some(fixed), `${at}: block ${i + 1} is marked as a cache breaker`);
    });
  }
});
test('prompt-order lab: requests per day change the cost and nothing else', () => {
  const { orderSim, ORDER_PRESETS } = orderLab(), few = orderSim(ORDER_PRESETS.stable, 1, 1000), many = orderSim(ORDER_PRESETS.stable, 1, 500000);
  assert.deepStrictEqual([few.cost.toFixed(2), many.cost.toFixed(2)], ['0.78', '390.00']);
  assert.deepStrictEqual([few.hit, few.rate, few.ttft], [2600, many.rate, many.ttft]);
});
test('prompt-order lab: round 1 is solved from the typical prompt within three presses, and one press is not enough', () => {
  const { orderSim, orderMove, ORDER_PRESETS } = orderLab();
  const reach = n => { let seen = [ORDER_PRESETS.typical]; for (let k = 0; k < n; k++) seen = seen.flatMap(o => o.flatMap((_, i) => [orderMove(o, i, -1), orderMove(o, i, 1)])); return seen.some(o => orderSim(o, 1, 50000).rate > 0.8); };
  assert.ok(reach(3), 'more than 80% within three presses');
  assert.ok(!reach(1), 'one press cannot carry the timestamp past two blocks');
  const start = ['a', 'b', 'c'];
  assert.deepStrictEqual(orderMove(start, 0, 1), ['b', 'a', 'c']);
  assert.deepStrictEqual(orderMove(start, 2, -1), ['a', 'c', 'b']);
  assert.deepStrictEqual(start, ['a', 'b', 'c'], 'a move returns a new order');
  assert.deepStrictEqual([orderMove(start, 0, -1), orderMove(start, 2, 1)], [start, start], 'the first block cannot go up and the last cannot go down');
});
test('prompt-order lab: in round 2 the tools change per tenant, so the old best order breaks at block two and 57% is the ceiling', () => {
  const { orderSim, ORDER_PRESETS } = orderLab(), old = orderSim(ORDER_PRESETS.stable, 2, 50000);
  assert.deepStrictEqual([old.hit, Math.round(old.rate * 100)], [800, 25]);
  assert.deepStrictEqual(old.rows.map(b => b.breaker), [false, true, false, true, false, false], 'the tools and the timestamp both sit above text that never changes');
  assert.deepStrictEqual([old.rows[1].name, old.rows[1].stable, old.rows[4].name, old.rows[4].stable], ['Tool definitions — per-tenant set', false, 'Shared policy doc', true]);
  assert.notStrictEqual(old.rows[4].sub, orderSim(ORDER_PRESETS.stable, 1, 50000).rows[4].sub, 'a shared document is no longer described as a different chunk per query');
  const best = orderSim(['sys', 'shots', 'doc', 'tools', 'time', 'user'], 2, 50000);
  assert.deepStrictEqual([best.hit, best.max, Math.round(best.rate * 100)], [1800, 1800, 57]);
  assert.ok(best.rows.every(b => !b.breaker));
});
test('prompt-order lab: the verdict follows the hit rate, and says "cleared" only when told the rule was met', () => {
  const { orderSim, orderSay, ORDER_PRESETS } = orderLab(), say = (order, round, fair) => orderSay(orderSim(order, round, 50000), round, fair);
  assert.match(say(ORDER_PRESETS.first, 1, true), /0% — one 20-token timestamp just invalidated 2,600 reusable tokens\./);
  assert.match(say(['doc', 'sys', 'tools', 'shots', 'time', 'user'], 1, true), /0% — one 400-token block just invalidated 2,600 reusable tokens\./);
  assert.match(say(ORDER_PRESETS.typical, 1, true), /^<b>Mostly recomputed\.<\/b> Find the first block that changes every request — everything below it misses\.$/);
  assert.match(say(['tools', 'shots', 'time', 'sys', 'doc', 'user'], 1, true), /Partial hit<\/b> — something volatile is still sitting above stable blocks\./);
  const won = say(ORDER_PRESETS.stable, 1, true), shortcut = say(ORDER_PRESETS.stable, 1, false);
  assert.match(won, /Challenge cleared: &gt;80% hit\.<\/b> Novel tokens are as late as they can be\. You moved the timestamp below 2,600 stable tokens\. That one move is the whole lab\./);
  assert.ok(!shortcut.includes('Challenge cleared') && shortcut.includes('Novel tokens are as late as they can be.') && shortcut.includes('Reset'), 'reaching 82% is not a cleared challenge unless the rule was met');
  assert.match(say(ORDER_PRESETS.stable, 2, false), /Mostly recomputed.*Yesterday’s stable block is today’s cache-breaker\./);
  assert.ok(!say(['time', 'sys', 'tools', 'shots', 'doc', 'user'], 2, false).includes('Yesterday’s'), 'here the timestamp broke the cache, not the tools');
  assert.match(say(['sys', 'shots', 'doc', 'tools', 'time', 'user'], 2, true), /Stability is a property of your traffic, not of the block\./);
});
test('prompt-order lab: round 1 is cleared within three moves, from an order that was not already solved', () => {
  const { orderSim, orderWon, ORDER_PRESETS } = orderLab(), solved = orderSim(ORDER_PRESETS.stable, 1, 50000), open = orderSim(ORDER_PRESETS.typical, 1, 50000);
  assert.strictEqual(orderWon(solved, 1, true, 3, false), true);
  assert.strictEqual(orderWon(solved, 1, true, 4, false), false, 'a fourth move is one too many');
  assert.strictEqual(orderWon(solved, 1, false, 2, false), false, 'starting from an order that is already solved does not count');
  assert.strictEqual(orderWon(open, 1, true, 2, false), false, 'every stable block must come first');
  assert.strictEqual(orderWon(orderSim(['sys', 'shots', 'doc', 'tools', 'time', 'user'], 2, 50000), 2, true, 1, false), false, 'round 2 has its own goal');
  assert.strictEqual(orderWon(solved, 1, true, 5, true), true, 'a round cleared at move 2 stays cleared at move 5');
  assert.strictEqual(orderWon(open, 1, true, 6, true), true, 'and while the learner tries other orders in the same run');
});
test('prompt-order lab: lesson 13 hosts it, the paged lab moves to lesson 14, and lesson 18 links to it', () => {
  const { LABS } = orderLab(), ids = Object.keys(LABS);
  assert.strictEqual(ids[ids.indexOf('paged') + 1], 'order', 'listed straight after the other lab about prefix caching');
  assert.deepStrictEqual(LABS.order.concepts, [13, 18]);
  assert.deepStrictEqual([CONCEPTS[12].lab, CONCEPTS[13].lab, LABS.paged.concepts[0]], ['order', 'paged', 14], 'lessons 13 and 14 each embed a lab whose main subject they are');
  assert.ok(LABS.routing.prod.includes('Routing only helps if there is a hit to route to — <a href="#/labs/order">try the ordering lab</a>.'));
});
test('prompt-order lab: search and the field guide lead to it', () => {
  const { searchAll, CHECKS, LABS } = orderLab();
  for (const q of ['novel tokens', 'reorder the prompt', 'timestamp', 'cache hit', 'prompt order', 'prefix', 'ttft']) assert.ok(searchAll(q).some(r => r.href === '#/labs/order'), `"${q}" finds the lab`);
  for (const q of ['timestamp', 'cache hit', 'prompt order', 'prefix', 'ttft']) assert.ok(searchAll(q).some(r => r.href === '#/guide' && r.title === 'Prompt ordering (prefix-cache hygiene)'), `"${q}" finds the field guide entry`);
  CHECKS.forEach(c => assert.ok(LABS[c[2]], `${c[0]}: its lab exists`));
  assert.strictEqual(CHECKS.find(c => c[0] === 'Prompt ordering (prefix-cache hygiene)')[2], 'order');
});
test('prompt-order lab: lesson 13 cites the book section the lab comes from', () => {
  const { SOURCES } = orderLab(), i = SOURCES.findIndex(s => s[0].startsWith('Kiely, Inference Engineering')), page = require('../build.js').pages()['learn/prefix-caching.html'];
  assert.ok(i > 0 && CONCEPTS[12].src.includes(i), 'lesson 13 lists the book among its sources');
  assert.ok(page.includes(`href="${SOURCES[i][1]}"`), 'and its page links to it');
});
test('prompt-order lab: its quiz question is the first one a new learner meets in lesson 13, and saved answers keep their place', () => {
  const { lessonQuiz } = orderLab(), mine = QUIZ.findIndex(q => q.q.startsWith('Your agent prompt is: timestamp, system prompt, tools, user message.'));
  assert.match(QUIZ[35].q, /^After separating prefill and decode pools/, 'answers are saved by position, so new scenarios go after the first 36');
  assert.ok(mine > 35);
  assert.strictEqual(lessonQuiz(13, () => 0)[0], mine);
  assert.strictEqual(lessonQuiz(13, i => i === mine ? 1 : 0)[0], 4, 'once it is answered, the least-attempted question comes next');
  assert.deepStrictEqual(lessonQuiz(18, () => 0), [4], 'other lessons keep their order');
  assert.deepStrictEqual(QUIZ.filter(q => /^(TTFT doubled after a deploy|Hit rate is 25%)/.test(q.q)).map(q => q.c), [[13, 9], [13]]);
});
test('the counts of labs and scenarios in typed copy match the data', () => {
  const { LABS } = orderLab(), labs = Object.keys(LABS).length, file = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  assert.ok(read('shell.html').includes(`title="${labs} small experiments">Labs<small>${labs} experiments</small>`), 'the Labs item in the header');
  assert.ok(file('README.md').includes(`| ${labs} experiments with goals`) && file('README.md').includes(`| ${QUIZ.length} production scenarios`), 'README.md');
  assert.ok(file('docs/share-card.html').includes(`<b>${labs}</b> labs`), 'the share card');
});
