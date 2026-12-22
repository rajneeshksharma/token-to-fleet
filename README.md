# Token to Fleet

**Learn what happens after you press send.** A free, hands-on course in serving large language models, where you break and fix a simulated server in your browser.

Made by **Rajneesh Sharma**.

**Live site: https://rajneeshksharma.github.io/token-to-fleet/**

[How to run it yourself](https://rajneeshksharma.github.io/token-to-fleet/how-to-run.html)

[![The first page: a simulated server before and after two fixes](docs/first-page.png)](https://rajneeshksharma.github.io/token-to-fleet/)

## Why this exists

Calling an AI model takes a few lines of code. Running one for thousands of people is a different skill. Memory, queues, hardware and money all pull against each other.

That knowledge is scattered across papers, engine manuals and the memory of people who have been on call. It is also hard to practise, because the practice ground is a room of expensive GPUs.

So this is a practice ground in a browser tab. In the first example, two settings take a service from 0% of people answered on time to 100%, on the same four GPUs, at half the cost. The course teaches you how to find those settings yourself.

## What is inside

| Part | What you do there |
|---|---|
| **Learn** | 40 ideas in 8 levels. Each has a plain meaning, an everyday picture, the trade-off, real numbers and a "How to master it" section |
| **Labs** | 12 experiments with goals that tick themselves |
| **Playground** | A simulated service. Change the model, GPUs and engine settings, or solve 6 incidents under a budget |
| **Recall** | 36 production scenarios, spaced flashcards and number drills |
| **Field guide** | Symptom-to-fix table, 8-week plan, key numbers, formulas and sources |

![The serving playground](docs/playground.png)

### The eight levels

1. Easy: tokens, weights, latency
2. Medium: KV cache, batching, quantization
3. Advanced: continuous batching, prefix caching, paged attention
4. Boss level: speculative decoding, disaggregated serving, goodput
5. Engine tuner: roofline model, chunked prefill, KV offloading
6. Production operator: tail latency, load testing, autoscaling, cost
7. Workload specialist: structured outputs, LoRA, agents, images, long prompts
8. Fleet architect: pipeline parallelism, FP4, wide expert parallelism, whole-stack design

## Run it

**Quickest:** download the repository and double-click `index.html`. There is nothing to install, and it works offline.

**As a local website:**

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

More options are on the [how to run it](https://rajneeshksharma.github.io/token-to-fleet/how-to-run.html) page.

## Publish it on GitHub Pages

1. Open **Settings**, then **Pages**.
2. Under **Source**, choose **Deploy from a branch**.
3. Choose `main` and `/ (root)`, then **Save**.
4. After a minute or two the site is live. This repository publishes to <https://rajneeshksharma.github.io/token-to-fleet/>. A fork publishes to `https://YOUR-USERNAME.github.io/token-to-fleet/`.

## Change it

Edit the files in `src/`, not `index.html`. You need Node.js 20 or newer and no packages.

```bash
node build.js   # rebuild index.html
npm test        # check the content and the simulator
```

| File | Holds |
|---|---|
| `src/data_concepts_core.js`, `src/data_concepts.js` | The 40 ideas |
| `src/data_quiz.js` | Scenarios, field guide tables and sources |
| `src/engine.js` | The serving simulator |
| `src/labs.js`, `src/play.js`, `src/recall.js` | Labs, playground and recall |
| `src/home.js`, `src/app.js` | First page, navigation and saved progress |
| `src/style.css`, `src/shell.html` | Design and page frame |

## How far to trust the numbers

The simulator is a teaching model, not a benchmark. It runs random arrivals through a step-by-step batching engine and assumes 65% of peak memory bandwidth and 55% of peak compute are usable. Directions and breaking points are reliable. Real results can differ by 30% or more.

vLLM settings and GPU prices are from December 2026. Run `vllm serve --help` to check them against your version. Sources are listed in the Field guide.

## Privacy

No account, no tracking, no server. Progress stays in your browser.

## Credits

Made by Rajneesh Sharma. The Red Hat fonts are used under the [SIL Open Font License](src/fonts/OFL.txt).# Token to Fleet

**Learn what happens after you press send.** A free, hands-on course in serving large language models, where you break and fix a simulated server in your browser.

Made by **Rajneesh Sharma**.

**Live site: https://rajneeshksharma.github.io/token-to-fleet/**

[How to run it yourself](https://rajneeshksharma.github.io/token-to-fleet/how-to-run.html)

[![The first page: a simulated server before and after two fixes](docs/first-page.png)](https://rajneeshksharma.github.io/token-to-fleet/)

## Why this exists

Calling an AI model takes a few lines of code. Running one for thousands of people is a different skill. Memory, queues, hardware and money all pull against each other.

That knowledge is scattered across papers, engine manuals and the memory of people who have been on call. It is also hard to practise, because the practice ground is a room of expensive GPUs.

So this is a practice ground in a browser tab. In the first example, two settings take a service from 0% of people answered on time to 100%, on the same four GPUs, at half the cost. The course teaches you how to find those settings yourself.

## What is inside

| Part | What you do there |
|---|---|
| **Learn** | 40 ideas in 8 levels. Each has a plain meaning, an everyday picture, the trade-off, real numbers and a "How to master it" section |
| **Labs** | 12 experiments with goals that tick themselves |
| **Playground** | A simulated service. Change the model, GPUs and engine settings, or solve 6 incidents under a budget |
| **Recall** | 36 production scenarios, spaced flashcards and number drills |
| **Field guide** | Symptom-to-fix table, 8-week plan, key numbers, formulas and sources |

![The serving playground](docs/playground.png)

### The eight levels

1. Easy: tokens, weights, latency
2. Medium: KV cache, batching, quantization
3. Advanced: continuous batching, prefix caching, paged attention
4. Boss level: speculative decoding, disaggregated serving, goodput
5. Engine tuner: roofline model, chunked prefill, KV offloading
6. Production operator: tail latency, load testing, autoscaling, cost
7. Workload specialist: structured outputs, LoRA, agents, images, long prompts
8. Fleet architect: pipeline parallelism, FP4, wide expert parallelism, whole-stack design

## Run it

**Quickest:** download the repository and double-click `index.html`. There is nothing to install, and it works offline.

**As a local website:**

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

More options are on the [how to run it](https://rajneeshksharma.github.io/token-to-fleet/how-to-run.html) page.

## Publish it on GitHub Pages

1. Open **Settings**, then **Pages**.
2. Under **Source**, choose **Deploy from a branch**.
3. Choose `main` and `/ (root)`, then **Save**.
4. After a minute or two the site is live. This repository publishes to <https://rajneeshksharma.github.io/token-to-fleet/>. A fork publishes to `https://YOUR-USERNAME.github.io/token-to-fleet/`.

## Change it

Edit the files in `src/`, not `index.html`. You need Node.js 20 or newer and no packages.

```bash
node build.js   # rebuild index.html
npm test        # check the content and the simulator
```

| File | Holds |
|---|---|
| `src/data_concepts_core.js`, `src/data_concepts.js` | The 40 ideas |
| `src/data_quiz.js` | Scenarios, field guide tables and sources |
| `src/engine.js` | The serving simulator |
| `src/labs.js`, `src/play.js`, `src/recall.js` | Labs, playground and recall |
| `src/home.js`, `src/app.js` | First page, navigation and saved progress |
| `src/style.css`, `src/shell.html` | Design and page frame |

## How far to trust the numbers

The simulator is a teaching model, not a benchmark. It runs random arrivals through a step-by-step batching engine and assumes 65% of peak memory bandwidth and 55% of peak compute are usable. Directions and breaking points are reliable. Real results can differ by 30% or more.

vLLM settings and GPU prices are from December 2026. Run `vllm serve --help` to check them against your version. Sources are listed in the Field guide.

## Privacy

No account, no tracking, no server. Progress stays in your browser.

## Credits

Made by Rajneesh Sharma. The Red Hat fonts are used under the [SIL Open Font License](src/fonts/OFL.txt).