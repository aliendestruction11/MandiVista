# MandiVista Instagram workflow
Start: read `SETUP-REPORT.md`. Drafts only; a human approves and posts. News: invoke `mandivista-news-production`, output to `news/<date>-<slug>/`, gate with `check_package.py`. `news/_sample-test-NOT-REAL/` is a tooling fixture, never publish it.
Upstream skills: `third_party/instagram-agent-skill` (MIT).
