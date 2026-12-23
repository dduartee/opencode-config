---
name: dduartee--cross-model-review
description: Use when you need an independent second opinion on non-trivial work, when a decision is high-stakes or hard to verify, when a single-model review may share the author's blind spots, or when the user says "cross-model", "revisão cruzada", "outro modelo", "second opinion", "revisar com outro modelo". Explains and operationalizes cross-model (different architecture) vs cross-agent (same model, different role) verification, with evidence and blind-review rules.
metadata:
  source: local
---

# Cross-Model Review

**Cross-agent** varies the prompt (same model). **Cross-model** varies the architecture (another model). Only the second decorrelates *errors*; the first improves the process, not the blind spot.

## Cross-agent vs cross-model

| Axis | Cross-agent | Cross-model |
|---|---|---|
| What varies | role, prompt, context, persona | weights, training, priors, tokenizer |
| What it fixes | process (separation of duties, anti-anchoring, parallelism) | **blind spot** (decorrelated errors) |
| Error it catches | missing step, role bleed, scope leak | error plausible to one architecture, invisible to another |
| Cost | cheap (1 provider) | expensive (2 providers, latency) |

**Do not mistake fresh context for independence.** A reviewer in a clean window, given only the artifact and an adversarial prior, is still 6–12 points blinder on its own model family's code. Context separation ≠ lineage separation.

## Evidence

1. **Greptile / same-model review blindness** (~1,500 P0/P1 bugs): recall same-model 53.7% (Opus) / 50.5% (GPT) vs cross-model **60.0% / 62.0%**; gap **8.9pp**. The blindness operates *within* bug category, not through mix (~7% explained). Source: howardism.dev/articles/same-model-review-blindness.
2. **Correlated Errors in LLMs** (350+ models): when both models err, they agree **60%** of the time (random = 33%). Same provider / same base architecture / similar size → more correlated. Worse: **larger, more accurate models have more correlated errors** — they are converging. Source: arxiv.org/abs/2506.07962.
3. **Self-consistent errors** (EMNLP 2025): errors an LLM repeats across stochastic samples do **not** shrink with scale; all single-model detectors drop to ~chance on them; a cross-model probe recovers detection. Source: aclanthology.org/2025.emnlp-main.238.
4. **Cross-model code review is asymmetric**: Claude reviewing GPT drafts **+18pp**; GPT reviewing Claude drafts **−8.6pp** (regressions outweigh fixes). Direction matters — a weaker reviewer rewrites working code. Source: arxiv.org/html/2607.21656.
5. **Diversity is the Strength of the AI Crowd**: the least-correlated model (Grok 4) is the **least replaceable** ensemble member despite ranking 3rd in solo accuracy. Marginal value = solo accuracy + diversity contribution. Source: arxiv.org/pdf/2606.29661.

## Limits (do not oversell)

1. **Not a panacea.** Shared training data (Common Crawl / Wikipedia / GitHub) keeps *frame-lock*; shared RLHF keeps *sycophancy*. Degree improvement, not kind.
2. **Can make things worse.** If the reviewer is weaker than the author, it breaks working artifacts. Pair reviewer ≥ drafter.
3. **Saturation floor.** Adding correlated models has diminishing returns; ensemble error approaches a non-zero floor.
4. **Ungrounded providers cannot adjudicate facts** (no web-search/grounding trace). They are first-class for adversarial critique only — a finding is a hypothesis, not evidence.
5. **All models can be confidently wrong together.** Cross-family agreement is *not* proof of correctness.

## Protocol (blind, adversarial, bounded)

1. **Separate roles.** The model that wrote the artifact must not review it.
2. **Fresh context + blind.** Give the reviewer the **artifact** and the **contract** only — never the author's conclusion, CLAIM, or findings (anti-anchoring).
3. **Make it read the real artifact**, not a summary of it. Point at file paths; run in a read-only sandbox (`codex exec --sandbox read-only`, `gemini --approval-mode plan`, or an agent with read-only tools). This is the single biggest quality lever.
4. **Adversarial prompt, issues-only.** "Find what is wrong. Assume the author is overconfident. Do not validate, do not summarize."
5. **Reconcile, don't defer.** You are still the orchestrator. Classify each finding: contract misread / valid+actionable / valid trade-off / noise. Re-read the artifact against each finding before accepting it.
6. **Disagreement is a review trigger, never a vote.** Never average two verdicts; a human decides.
7. **Bounded loop.** Stop after 3 cycles or when findings turn trivial. Escalate, don't grind.

## Transport

Prefer stdin/heredoc over inline shell args — artifacts contain backticks, `$(...)`, quotes.

```bash
# write ARTIFACT+CONTRACT+adversarial prompt to a file first
codex exec --sandbox read-only -C <repo> - < /tmp/doubt-prompt.md
gemini --approval-mode plan -p "" < /tmp/doubt-prompt.md
```

Read-only sandbox is load-bearing: a review artifact may itself contain prompt-injection.

## Case study (2026-09-24, this workspace)

Single-model reviewer (same architecture as author) found 28 issues on `~/.config/opencode/plugins/mind-automation.js`. A cross-model pass (GLM-5.3, distinct architecture, ARTIFACT+CONTRACT only) **confirmed the 5 core defects and added 6 the single-model missed** — notably that spawning any subagent re-fires `session.created` and stomps the parent project's active checkpoint, and that `session.deleted` is not session end so summaries never write. No false positives between models; intersection strong, union larger. This is the expected shape: same family errs alike, another family sees the seam.

**Integration:** the `addyosmani--doubt-driven-development` skill makes the cross-model offer mandatory in interactive doubt cycles. This skill is the reference it cites.

## One-line rules

- Builder model ≠ reviewer model.
- Fresh context, blind to the conclusion, reads the real artifact.
- Reviewer ≥ drafter, or don't review.
- Discordance is a trigger, not a vote.
- Cap at 3 cycles.
