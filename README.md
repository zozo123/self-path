# SelfPath — Engineer Your Future Self

**Decide who you want to become. Then create the circumstances that make becoming that person necessary.**

Live: https://zozo123.github.io/self-path/

SelfPath is not another career recommendation platform. It is an interactive system that helps students discover who they want to become, reverse-engineer that identity, and design the circumstances — environment, commitments, relationships, responsibilities — that make developing into that person the natural consequence of meaningful work.

```
Traditional:  Education → Skills → Degree → Job search → Career
SelfPath:     Desired identity → Industry → Valuable problems → Circumstances
              → Responsibility → Required capabilities → Learning → Demonstrated identity
```

**Tagline: Don't predict your future. Engineer the circumstances that create it.**

## The journey (12 stages)

1. **Discover yourself** — one meaningful question at a time; every answer changes what follows.
2. **Discover the future** — 15 sectors read as market signals (Y Combinator, Sequoia, Accel, a16z, Khosla, Bessemer, Lightspeed), with unsolved problems, enablers, companies, investors, barriers.
3. **Choose your playing field** — scored comparison matrix, three candidate industries with reasons, experiments for the uncertain, primary + alternative, explicitly reversible.
4. **Map the industry** — interactive ecosystem graph: companies, startups, investors, labs, open source, communities, conferences, customers.
5. **Choose your future identity** — eight professional identities per sector; a precise identity statement.
6. **Invert the problem** — capability dependency graph across five layers; existing vs missing, prerequisites, mastery tests. Completing a course ≠ acquiring a capability.
7. **Engineer the circumstances** — the heart: for each missing capability, a real-world circumstance that makes developing it necessary, with a healthy-accountability check (achievable, ethical, reversible).
8. **Personal go-to-market** — four routes: open source (verified repositories), flagship product, research direction, ecosystem integration.
9. **Your curriculum** — five layers, derived from necessity, each item tied to a responsibility.
10. **Execution roadmap** — 30 days / 90 days / first year / until graduation, scaled to your protected hours; every milestone has evidence and a fallback.
11. **Challenge the plan** — stress test: slow sector, AI automation, dead projects, no internship, wrong fit, artificial pressure, demand check.
12. **Your SelfPath document** — a 23-section personalized PDF (plus a one-page action plan), generated on-device from your actual answers.

After the plan: a **personal career operating system** — commitments, evidence log (achievements, GitHub contributions, research, product, relationships), monthly reflections, quarterly reviews, plan snapshots for alternative paths, PDF regeneration.

Operating loop: **Learn → Build → Contribute → Publish → Receive feedback → Adapt.**

**The achievement engine:** circumstances decide what becomes necessary; habits
decide whether you show up daily until it compounds. Stage 7 and the operating
system wire in the mechanism from James Clear's *Atomic Habits* (identity-based
habits, the four laws, habit stacking, implementation intentions, the
two-minute rule, environment design, never miss twice), Duhigg's keystone
habits, and Fogg's tiny-habit anchoring — three keystone habits per plan,
identity votes tracked daily, 1% compounding made visible. See
[docs/ACHIEVEMENT.md](docs/ACHIEVEMENT.md).

## Design

Black canvas, lime signal, giant Instrument Sans/Serif type, pill buttons, and a
**next → next → next** consumer-app flow: one screen, one decision, one giant
button. Lessons taken product-by-product from the Bending Spoons portfolio
(Remini's before→after, WeTransfer's one-job screens, komoot's route, Evernote's
capture, Issuu's editorial finish) — and where SelfPath deliberately goes
further — are documented in [docs/DESIGN.md](docs/DESIGN.md).

## Design principles

- Identity first; courses last.
- Circumstances over willpower.
- Demonstrated achievements over activity.
- Honest engine: a deterministic, rule-based recommender. It is not an LLM and does not pretend to be one. Same answers → same plan; different answers → genuinely different sectors, identities, circumstances, and roadmaps (tested).
- No fabricated data: company/investor names are representative ecosystem examples, not funding claims. Every open-source repository was verified against the GitHub API (see [docs/DATA.md](docs/DATA.md)). No invented job openings, statistics, or contribution opportunities.
- Privacy by architecture: no backend, no account, no analytics, no API keys. Answers live in your browser's local storage; export/import/delete anytime.

## Architecture

Static, dependency-free, GitHub-Pages-native. (The original spec suggested React/TypeScript/Vite; this implementation deliberately uses zero-build ES modules so the site can never rot from toolchain drift — the module boundaries follow the spec's architecture.)

| Module | Responsibility |
|---|---|
| `src/data.js` | Versioned knowledge base: 15 sectors, 8 roles, capabilities, verified OSS catalog, dated sources |
| `src/engine.js` | Deterministic adaptive engine: scoring, identity, capability gap, curriculum, roadmap, risks (pure, unit-tested) |
| `src/app.js` | UI: 12-stage journey, SVG visualizations, operating system, PDF generation via print engine, export/import |
| `styles.css` | Minimalist design system + print stylesheet (selectable text, clickable refs) |
| `tests/engine.test.mjs` | Persona journeys: robotics undergrad, AI-infra CS, biology→scientific AI, undecided first-year, limited-time career changer, mid-journey sector switch |
| `tests/e2e.py` | Playwright end-to-end: back-navigation without data loss, all 12 stages, commitments, persistence, mobile, PDF document |

Sample output: [docs/sample-selfpath.pdf](docs/sample-selfpath.pdf) · [docs/sample-one-page-plan.pdf](docs/sample-one-page-plan.pdf) (worked example: robotics research engineer).

## Run locally

```bash
npm run serve        # http://localhost:8000
npm test             # engine unit tests (node --test)
uv run --with playwright python tests/e2e.py   # e2e (needs the server on :8765)
```

## Deployment

GitHub Pages serves `main` directly (no build step; relative paths throughout, so the Pages base path just works). A test-then-deploy GitHub Actions workflow is ready at `docs/github-pages-workflow.yml` — move it to `.github/workflows/pages.yml` once the pushing token has `workflow` scope (`gh auth refresh -s workflow`) to switch deployment to Actions.

## Updating the knowledge base

See [docs/DATA.md](docs/DATA.md): schema, verification procedure (GitHub API for repositories, official pages for investors/companies), dating rules, and what must never be fabricated.

## Contributing

Issues and PRs welcome. Ground rules: every factual claim needs a source and a verification date; recommendations must be labeled as recommendations; no personal profiles or credentials in the repo, ever.

## License

MIT
