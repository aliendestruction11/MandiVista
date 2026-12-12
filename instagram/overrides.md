# MandiVista overrides for the generic ig-* skills

Applies on top of any `ig-*` skill. Where this conflicts with the skill, this wins.

1. **Audience is B2B**: traders, processors, buyers, exporters, agri businesses in India. Not creators, not consumers.
2. **Voice**: follow `instagram/voice.md` and the `mandivista-brand-voice` skill. Read `instagram/voice.md` instead of `~/.claude/instagram/voice.md` if the latter is missing.
3. **Content pillars** (use in /ig-plan): Commodity news (40%), Market intelligence/impact (25%), Trade & policy explainers (15%), Commodity history (10%), Platform/education (10%).
4. **No** motivational, hustle, "mindset" or generic faceless-AI content. Every reel scene must carry information visually.
5. **Hooks**: still scored with `hookscore.py`, but a hook must be a verifiable fact or a sourced question, e.g. "India cut X duty on <date>. Here is what it does to landed cost." Reject hooks that need an unverified claim.
6. **News posts** must go through the `mandivista-news-production` workflow (research + fact-check) before ig-reel/ig-caption/ig-carousel/ig-story are used for packaging.
7. **Hashtags**: max 5, commodity + India relevant (upstream cap kept).
8. **Never publish, DM, comment, follow or change account settings.** Output drafts only. A human approves and posts.
9. **No invented proof**: leave `TODO(owner)` / `{{source needed}}` instead of making up a number.
10. Run final text through `ig-human` (it also strips AI fingerprints), then keep numerals and units exact.
