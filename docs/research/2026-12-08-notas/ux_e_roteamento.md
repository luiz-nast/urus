# Urus redesign: (A) ask-vs-act UX and calm agent dashboards; (B) cost-based model routing with fallback for cheap agents

Research date: 2026-12-08. Several fetched pages were stored copies; retrieval dates noted where given.

## A1. How do AI agent products decide when to ask clarifying questions vs. proceed with assumptions?

### Takeaway
Vendors split by task size. Anthropic says to plan and interview the user for big or ambiguous work and to skip the plan when "you could describe the diff in one sentence". OpenAI's agent prompting guide is biased toward acting: pick the most reasonable assumption, keep going, and document it at the end. How readily the agent stops to ask should depend on how risky the action is. Research (Ambig-SWE, ICLR 2026) finds that models almost never ask unless forced, that many models cannot reliably tell when a spec is underspecified, and that asking early, specific, codebase-informed questions improves success by up to 74% on underspecified tasks.

### Cited Findings
- Anthropic's Claude Code best practices say: "Separate research and planning from implementation to avoid solving the wrong problem". The phases are Explore → Plan → Implement → Commit. — [Anthropic, Claude Code best practices](https://www.anthropic.com/engineering/claude-code-best-practices)
- The same page says plan mode "adds overhead". Planning helps most when the approach is uncertain, the change spans several files, or the code is unfamiliar. Rule of thumb: "If you could describe the diff in one sentence, skip the plan." — [Anthropic](https://www.anthropic.com/engineering/claude-code-best-practices)
- For larger features, Anthropic suggests having Claude "Interview me in detail using the AskUserQuestion tool". It should "dig into the hard parts I might not have considered" and skip the obvious questions. The interview produces a spec, and a fresh session implements it. — [Anthropic](https://www.anthropic.com/engineering/claude-code-best-practices)
- Anthropic also advises correcting early ("Correct Claude as soon as you notice it going off track", Esc to interrupt). After two failed corrections on the same issue, `/clear` and write a better prompt. — [Anthropic](https://www.anthropic.com/engineering/claude-code-best-practices)
- OpenAI's GPT-5 prompting guide has a `<persistence>` block for high eagerness: "Never stop or hand back to the user when you encounter uncertainty". It also says: "Do not ask the human to confirm or clarify assumptions, as you can always adjust later". The model should pick the most reasonable assumption, proceed, and "document it for the user's reference after you finish acting." — [OpenAI GPT-5 prompting guide](https://developers.openai.com/cookbook/examples/gpt-5/gpt-5_prompting_guide)
- The same guide has a low-eagerness `<context_gathering>` pattern: "Get enough context fast. Parallelize discovery and stop as soon as you can act". One early-stop criterion is "You can name exact content to change". It suggests tool-call budgets (e.g., "an absolute maximum of 2 tool calls") and an escape hatch: proceed "even if it might not be fully correct". — [OpenAI](https://developers.openai.com/cookbook/examples/gpt-5/gpt-5_prompting_guide)
- The guide sets the handback threshold by risk: checkout and payment tools should have a low threshold for asking the user, search and file-search tools a very high one. It also recommends stating stop conditions explicitly and separating safe actions from unsafe ones. — [OpenAI](https://developers.openai.com/cookbook/examples/gpt-5/gpt-5_prompting_guide)
- Devin's docs give a sizing rule instead of an asking rule: if a task would take you about 3 hours, delegate it; break longer tasks into focused sessions (XS/S/M). Questions to evaluate a task include "Can I describe clear success criteria?" and "Tasks with test suites, CI checks, or verifiable outcomes yield the best results". The docs say to scope complex work with "Ask Devin" before starting. — [Devin docs, When to use Devin](https://docs.devin.ai/essential-guidelines/when-to-use-devin)
- oh-my-openagent puts heavy questioning behind an explicit opt-in command. `/ulw-plan` turns the main agent into a planner that "interviews you like a real engineer", using plan-consultant for gap analysis and plan-reviewer for review rounds, then writes a "decision-complete work plan". `/ulw-execute` runs that plan. — [oh-my-openagent overview](https://raw.githubusercontent.com/code-yeongyu/oh-my-openagent/dev/docs/guide/overview.md) (stored copy 2026-12-02)
- **Ambig-SWE** (arXiv 2502.13069, ICLR 2026 poster) studied agents on underspecified SWE tasks:
  - Interaction improves performance by up to 74% over non-interactive settings on underspecified inputs. — [arXiv abstract](https://arxiv.org/abs/2502.13069v3)
  - "Models almost never ask questions without explicit prompting". Qwen 3 Coder never asked (100% false negatives under every prompt), so it needed a mandatory clarification step. — [arXiv HTML v3](https://arxiv.org/html/2502.13069v3)
  - Accuracy at detecting underspecification was 0.89 for Claude Sonnet 4 with strong encouragement (0.74 neutral), 0.84 for Sonnet 3.5, 0.69 for Deepseek-v2, at best 0.63 for Haiku 3.5, at best 0.52 for Llama 3.1 70B, and 0.50 (chance) for Qwen 3 Coder. — [arXiv HTML v3](https://arxiv.org/html/2502.13069v3)
  - In the interactive setting, models recovered this share of their full-spec performance: about 89% for Claude Sonnet 4, up to about 80% for Sonnet 3.5 and Haiku 3.5, about 59% for Deepseek-v2, and about 54% for Llama 3.1 70B. — [arXiv HTML v3](https://arxiv.org/html/2502.13069v3)
  - Interaction improved effectiveness but not efficiency: Sonnet 4 went from about 65 to about 75 steps. — [arXiv HTML v3](https://arxiv.org/html/2502.13069v3)
  - The paper's recommendations: ask specific, actionable, task-level questions; explore the codebase first and ask only what can't be discovered; focus on behavior and failure modes the user would realistically know; ask early (within the first ~3 turns), because models rarely recover later. — [arXiv HTML v3](https://arxiv.org/html/2502.13069v3)
- A 2026 follow-up, "Asking What Matters: Reward-Driven Clarification for Software Engineering Tasks", also exists. Not read in detail. — [arXiv 2604.14624](https://arxiv.org/pdf/2604.14624)

### Inferences
- A good default policy for Urus: (1) the agent explores the repo first; (2) it asks only for things it cannot discover and that change behavior; (3) it asks them up front, in one short batch; (4) everything else becomes a recorded assumption. This combines OpenAI's "document assumptions" with Ambig-SWE's "explore first, ask early, ask specific".
- Cheap or small models detect ambiguity at near-chance levels (Qwen 3 Coder 0.50, Llama 70B 0.52, Haiku 3.5 0.63). They should not decide whether to ask. A stronger "planner" pass (or the user) should resolve ambiguity before a cheap "dumb" agent gets the task. That fits Urus's split: a planner interviews, cheap workers execute well-specified tickets.
- Gate the interview by task size, following Anthropic's "one-sentence diff → skip plan" rule. A small task goes straight to execution with an assumptions list. A larger task triggers a short interview. An epic triggers a full `/ulw-plan`-style plan, opt-in only.
- Match the friction of asking to the risk of the action (OpenAI). Ask before destructive or irreversible actions (push, delete, deploy, spend). Never ask before reading or searching.

### Gaps
- I found no official Cursor documentation on its ask-vs-act policy.
- I did not find Codex-specific (as opposed to GPT-5 prompting guide) official guidance on clarifying questions.
- I found no user studies measuring how *users* experience interview length (abandonment, frustration) in coding agents. The evidence is about agent task success, not user trapping.

## A2. UX patterns: assume defaults and flag them, ask only when blocked, progressive disclosure, editable assumptions, defaults-then-refine, one-question interviews

### Takeaway
The evidence supports defaults-plus-visible-assumptions for small tasks and a short, front-loaded, specific interview for larger ones. The "editable assumptions list" pattern follows directly from OpenAI's "document assumptions after acting" guidance and Anthropic's "correct early". Progressive disclosure (NN/g) is well evidenced for keeping secondary detail out of the main view, but it breaks down beyond two levels and when steps depend on each other, which argues against long wizard-style interviews.

### Cited Findings
- OpenAI says to assume, proceed, and document the assumption after acting, because "you can always adjust later". — [OpenAI GPT-5 prompting guide](https://developers.openai.com/cookbook/examples/gpt-5/gpt-5_prompting_guide)
- NN/g describes progressive disclosure as follows: "Initially, show users only a few of the most important options". Secondary options appear on request. It improves learnability, efficiency and error rate, and research suggests it doesn't limit users' understanding of the system. — [NN/g, Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/)
- NN/g says designs with more than 2 disclosure levels "typically have low usability because users often get lost". Staged disclosure (wizards) works only "when you can divide a task into distinct steps that have little interaction" and fails when the steps are interdependent. — [NN/g](https://www.nngroup.com/articles/progressive-disclosure/)
- Anthropic's interview pattern asks for the "hard parts I might not have considered" rather than obvious questions, then turns the answers into a spec. — [Anthropic](https://www.anthropic.com/engineering/claude-code-best-practices)
- Ambig-SWE found that vague questions, or questions about details recoverable from the codebase, add little value. — [arXiv HTML v3](https://arxiv.org/html/2502.13069v3)

### Inferences
Trade-offs of each pattern for Urus:
- **Assume and flag (default for small tasks):** the fastest option, with no trap. The risk is silent wrong assumptions. Mitigate by showing an "Assumptions (3)" chip on each task card, where each assumption is editable. Editing one re-queues the task.
- **Ask only when blocked:** low friction. But cheap models rarely recognize that they are blocked (Ambig-SWE false negatives), so the trigger should come from failed checks, a missing credential, or an irreversible action, not from the model's self-report.
- **One question at a time:** feels conversational, but every round trip costs latency, and long chains reproduce the wizard failure NN/g describes (interdependent steps). Better: one batch of at most 3 high-value questions, each with a pre-filled default, and a "Go with defaults" button.
- **Defaults then refine:** start immediately with defaults and let the user refine with follow-up tasks. This pairs well with worktrees, since a wrong default just means discarding the branch.
- **Progressive disclosure:** the kanban card shows status, one line of progress and an assumptions count. Logs, diffs and agent conversations sit one click deeper, never more than two levels.
- A concrete pattern that avoids trapping users in planning: put a hard cap and an escape hatch on the interview. The user can always say "start now", and unanswered questions become assumptions.

### Gaps
- I found no controlled study comparing "assume and flag" with "ask first" for coding agents from the user's side (satisfaction, time-to-done).
- Not verified: any vendor that ships an editable assumptions panel as a named feature.

## A3. Calm interfaces applied to dashboards of agents; evidence on information overload

### Takeaway
Calm-technology principles (Amber Case) and NN/g progressive disclosure give a strong design basis: minimal attention, the periphery for status, interruptions only when needed, graceful failure. I found no rigorous published evidence specifically on information overload in multi-agent dashboards.

### Cited Findings
- Amber Case's eight principles of calm technology: (1) require the smallest possible amount of attention; (2) inform and create calm; (3) make use of the periphery; (4) amplify the best of technology and humanity; (5) communicate without necessarily speaking; (6) fail gracefully, defaulting to a usable state; (7) use the minimum necessary technology and keep the feature set slim; (8) respect social norms and introduce features slowly. — [calmtech.com](https://calmtech.com/)
- Showing something up front signals that it's important; frequently needed features belong on the initial display. — [NN/g](https://www.nngroup.com/articles/progressive-disclosure/)

### Inferences
Applied to Urus:
- **Periphery:** agent status shown as small dots or pixel-art sprites at the edge.
- **Center of attention:** only items needing the user, e.g. "needs decision", "checks failed twice", "ready to review".
- **Quiet:** everything else stays quiet, with no toasts for routine progress.
- **Fail gracefully:** when a free model's quota runs out, fall back silently and show a small badge rather than an error modal.
- **Slim feature set:** one primary board view, with the "office"/rooms view as a secondary, opt-in view.
- A "what's been done" view (a gap the user named) fits calm design as a chronological digest: merged/approved tasks with a one-line summary, rather than live logs.

### Gaps
- No primary-source study found on cognitive load in multi-agent orchestration dashboards. Not searched in depth: HCI venues such as CHI 2026 and agent-dashboard user studies. Linear's design principles were not fetched.

## B1. How do oh-my-openagent, LiteLLM, OpenRouter, RouteLLM, Not Diamond and Martian route by difficulty and cost?

### Takeaway
There are two families:
- **Static, rule-based routing with fallback chains:** oh-my-openagent categories, LiteLLM Router, OpenRouter `models` array. These are simple and predictable, and fit Urus.
- **Learned routers:** RouteLLM, Not Diamond, Martian. These predict whether the weak model is good enough. RouteLLM reports more than 85% cost reduction at 95% of GPT-4 quality on MT Bench, but much smaller savings on MMLU (45%) and GSM8K (35%).

### Cited Findings
- **oh-my-openagent:** the main agent delegates implementation work through categories (`architect`, `visual-engineering`, `ultrabrain`, `deep`, `artistry`, `quick`, `unspecified-low`, `unspecified-high`, `writing`). The category maps to a model automatically, and each call starts a fresh worker session with that category's model and skills. Read-only curated agents are `explore`, `librarian`, `plan-consultant` and `plan-reviewer`. — [oh-my-openagent overview](https://raw.githubusercontent.com/code-yeongyu/oh-my-openagent/dev/docs/guide/overview.md)
- oh-my-openagent fallback: each category and agent has a provider priority chain that "tries rungs in order until it finds a model your connected providers can serve"; "Work continues even when your preferred provider is down." A profile (e.g., `{"model_profile": "capable"}`) prints which model it picked and which rungs it skipped. Mid-session failures follow the host's retry chains. Per-agent override example: `"plan-reviewer": { "model": "openai/gpt-6.2-astra", "reasoning": "xhigh" }`. — [oh-my-openagent overview](https://raw.githubusercontent.com/code-yeongyu/oh-my-openagent/dev/docs/guide/overview.md). Note: the doc names the main harness "Senpi" and no longer mentions the Sisyphus/Prometheus/Oracle agent names. Naming in this project changes often.
- **LiteLLM Router:**
  - Routing strategies: `simple-shuffle` (default, recommended for production), `least-busy`, `latency-based-routing`, `cost-based-routing` (picks the lowest-cost deployment by `input_cost_per_token`/`output_cost_per_token`), and `usage-based-routing(-v2)`. — [LiteLLM routing docs](https://docs.litellm.ai/docs/routing)
  - Retries and cooldowns: `RetryPolicy` sets retries per error type, e.g. `RateLimitErrorRetries=3, AuthenticationErrorRetries=0`. Cooldowns are configured with `allowed_fails` and `cooldown_time` (default 5s). By default a 429 triggers an immediate cooldown, as do 401/404/408 and more than 50% failures in a minute. Once all deployments are exhausted, the router falls through to configured fallbacks, with separate `context_window_fallbacks` and content-policy fallbacks. `max_fallbacks` defaults to 5. — [LiteLLM](https://docs.litellm.ai/docs/routing)
  - Per-deployment limits: `rpm`/`tpm`, plus daily `rpd`/`tpd` with `daily_reset_time` (UTC) enforced via `enforce_model_rate_limits`. Requests over the cap get an immediate 429 with no queue. — [LiteLLM](https://docs.litellm.ai/docs/routing)
- **OpenRouter fallbacks:** provide an "array of model IDs in priority order". Fallback triggers on context-length errors, moderation flags, rate limiting and downtime. "Requests are priced using the model that was ultimately used." A `:free` model that falls back to a paid one bills the paid price, so to stay free, list only `:free` models. — [OpenRouter model fallbacks](https://openrouter.ai/docs/guides/routing/model-fallbacks)
- **RouteLLM (LMSYS/Berkeley, arXiv 2406.18665):**
  - Four routers: similarity-weighted ranking, matrix factorization, BERT classifier and causal-LLM classifier, trained on Chatbot Arena preference data. — [LMSYS blog](https://lmsys.org/blog/2024-07-01-routellm/)
  - Cost reductions versus GPT-4-only at 95% of GPT-4 performance: more than 85% on MT Bench, 45% on MMLU, 35% on GSM8K. The main pair was GPT-4 Turbo (strong) and Mixtral 8x7B (weak). — [LMSYS blog](https://lmsys.org/blog/2024-07-01-routellm/)
  - On MT Bench, the matrix-factorization router reached 95% of GPT-4 with 26% GPT-4 calls on Arena data only, and 14% with LLM-judge augmentation (about 75% cheaper than random). Without retraining, it generalized to a Claude 3 Opus / Llama 3 8B pair. RouteLLM matched Martian and Unify AI on MT Bench "while being over 40% cheaper". — [LMSYS blog](https://lmsys.org/blog/2024-07-01-routellm/); [repo](https://github.com/lm-sys/RouteLLM)

### Inferences
- Urus doesn't need a learned router. Its tasks already come with a category (from the planner). A static map such as category → [free model → cheap model → Codex → Claude], plus per-rung daily caps (LiteLLM-style `rpd`) and cooldown on 429, covers "use Google until the quota runs out, then Codex".
- RouteLLM's numbers come from chat and QA benchmarks (2024 models), not agentic coding. The savings vary widely by domain (35–85%), so treat them as indicative only.

### Gaps
- Not Diamond's and Martian's current (2026) routing mechanics and pricing were not fetched. The only data point is RouteLLM's 2024 comparison with Martian.
- OpenRouter Auto Router (`openrouter/auto`) details and current `:free` daily limits were not on the fetched page.
- LiteLLM budget routing (provider budgets) was not described on the fetched page.

## B2. Free and cheap options as of late 2026, and how to call them headlessly

### Takeaway
**Major change:** on 2026-06-18 Google replaced Gemini CLI with **Antigravity CLI (`agy`)** for free (Gemini Code Assist for individuals), Google One, and AI Pro/Ultra users. Gemini CLI now works only with paid API keys and enterprise licenses. The old "Google login, 1000 requests/day" free path in Gemini CLI is no longer available.
- **Antigravity CLI:** headless use is `agy -p`. Whether a third-party orchestrator may call it on a personal account is unresolved; users keep asking and found no policy answer.
- **OpenCode:** offers many $0 models in its console, with mixed data terms; `opencode run "<prompt>"` is the headless entry point.
- **Codex:** `codex exec` is headless. It is read-only by default, and `--full-auto` has been removed. It works with ChatGPT-plan sign-in, though OpenAI docs recommend API keys for automation.

### Cited Findings
- **Gemini CLI → Antigravity CLI:**
  - Announced 2026-05-19. On 2026-06-18, Gemini CLI and Gemini Code Assist IDE extensions "will stop serving requests for Google AI Pro and Ultra" and for users "using it free of charge using Gemini Code Assist for individuals". — [Google Developers Blog](https://developers.googleblog.com/en/an-important-update-transitioning-gemini-cli-to-antigravity-cli/)
  - "Gemini CLI will remain accessible via paid Gemini and Gemini Enterprise Agent Platform API keys". Code Assist Standard/Enterprise access is unchanged. "Antigravity CLI is available to everyone", but with no 1:1 feature parity at launch. — [Google Developers Blog](https://developers.googleblog.com/en/an-important-update-transitioning-gemini-cli-to-antigravity-cli/)
  - The Gemini CLI quota page (last updated 2026-06-18) still lists the old free quotas: 1,000 requests/user/day with Google login, and 250/day on an unpaid API key, Flash models only. It also carries a banner that Gemini CLI "was replaced by Antigravity CLI on June 18th, 2026" for unpaid and Google One users. — [geminicli.com quota and pricing](https://geminicli.com/docs/resources/quota-and-pricing/)
  - Gemini CLI headless docs (for paid API-key users): `-p/--prompt` (headless also triggers automatically in a non-TTY) and `--output-format` (JSON or streaming JSON). JSON output contains `response`, `stats` and `error`. Exit codes: 0 ok, 1 error/API failure, 42 input error, 53 turn limit exceeded. Stream events: `init`, `message`, `tool_use`, `tool_result`, `error`, `result`. — [geminicli.com headless](https://geminicli.com/docs/cli/headless/)
- **Antigravity CLI (`agy`) headless:**
  - Flags:
    - `-p/--print/--prompt`
    - `--output-format text|json|stream-json`
    - `--input-format`
    - `--json-schema`
    - `--model <slug>` (list with `agy models`)
    - `--effort low…max`
    - `--agent`
    - `-c/--continue`, `--conversation <id>`
    - `--dangerously-skip-permissions` ("approves all tool calls, including file writes and command execution")
    - `--print-timeout` (default `0s`, no limit)
    - `--sandbox`
  - Auth: "Headless mode uses your cached credentials. Authenticate once with an interactive `agy` session first". An unauthenticated non-interactive run exits with `authentication required` rather than hanging. A successful run exits 0, and an unknown model exits 1. — [Antigravity headless docs](https://antigravity.google/docs/cli/headless)
  - A GitHub issue reports that `agy -p` silently drops stdout in a non-TTY (pipe/subprocess). This matters for Electron `child_process` spawning; check whether it has been fixed. — [antigravity-cli issue #76](https://github.com/google-antigravity/antigravity-cli/issues/76)
  - Free quota numbers for Antigravity CLI were not on the headless page, which links "Plans and pricing" and "CLI AI credits". — [Antigravity headless docs](https://antigravity.google/docs/cli/headless)
- **OpenCode:**
  - Free ($0) models listed in the OpenCode console: Big Pickle, Tinsel Alpha Free (some regions), Tidepool/Seaglass Alpha Free, Iceman Free, DeepSeek V4.1 Flash Free, Flint 40B Free, Hy4 flash Free, MiMo-V2.6-Flash Free, Nemotron 3.5 Lightning/Super VL Free, SubQ Savant 1.4 Free (daily cap), and Jev 1.13 Free. Most are free "for a limited time". Free chat models require the OpenCode client, and `OPENCODE_DISABLE_FREE_MODELS=1` hides them. Select one with `"model": "opencode/<model-id>"` in `opencode.jsonc`. — [opencode.ai docs](https://opencode.ai/docs/zen/) (fetched 2026-12-08; the page now presents it as "Console" rather than "Zen")
  - The CLI docs describe `opencode run "Explain this repository"` as the non-interactive command "designed for scripts, CI jobs". The fetched page did not list `run` flags; check them with `opencode run --help`. — [opencode CLI docs](https://opencode.ai/docs/cli/)
- **Codex CLI:**
  - Headless behavior of `codex exec`:
    - "By default, `codex exec` runs in a read-only sandbox."
    - "`--full-auto` is no longer supported"; use `--sandbox workspace-write` or `--approve-for-me` instead.
    - `--json` gives a JSONL stream on stdout; `-o/--output-last-message <path>` writes the final message to a file; `--output-schema <file>` gives structured output.
    - `--skip-git-repo-check`; `--trust`; `codex exec resume --last|<SESSION_ID>`.
    — [OpenAI Codex non-interactive mode](https://learn.chatgpt.com/docs/non-interactive-mode)
  - Auth: `codex exec` "reuses saved CLI authentication by default". "API keys are the right default for automation". Set `CODEX_API_KEY` only for the invocation that needs it. ChatGPT-managed auth in automation is described as an advanced path for trusted runners: "Do not use this workflow for public or open-source repositories." — [OpenAI Codex non-interactive mode](https://learn.chatgpt.com/docs/non-interactive-mode)
  - Plans and limits: Codex is included across ChatGPT plans, including Free and Go (Codex Cloud requires Plus or higher). Usage runs on 5-hour and weekly windows; check yours with `/status`. When a limit is hit mid-turn, Codex can finish that turn. After that the options are buying credits (Plus/Pro), applying a reset, upgrading, or waiting. Starting a new chat does not reset limits. Since 2026-08-31, ChatGPT-signed-in Codex uses GPT-5.6 Terra/Luna instead of GPT-5.4/mini. — [OpenAI Help, Using Codex with your ChatGPT plan](https://help.openai.com/articles/11369540)

### Inferences
- The user's stored idea ("cheap Google model, then Codex when quota ends") needs updating. With a Google login, the free Google path is now `agy` (Antigravity CLI), not `gemini`. Plain Gemini CLI needs a paid API key, or a free Gemini API key whose limits must be verified.
- Practical call shapes for Urus, run from a git worktree. Each needs its flags confirmed with `--help` on the installed version:
  - `agy -p "<task>" --output-format json --sandbox`
  - `opencode run "<task>"` with the model set in config
  - `codex exec --json --sandbox workspace-write -o last.txt "<task>"`
- Parse the exit code and JSON. A non-zero exit, a quota/429 message, or an auth error is the signal to move to the next rung.

### Gaps
- Current Antigravity CLI free-tier quota numbers were not found.
- Current Gemini API free-tier limits (late 2026) were not verified; the only figure found is 250/day, Flash only, from the June 2026 Gemini CLI quota page.
- Exact `opencode run` flags (`--model`, `--format json`) were not verified from official docs.
- Exact ChatGPT-plan Codex message limits are only on chatgpt.com/pricing, which was not fetched.

## B3. Escalation on failure (cascades): FrugalGPT, escalate when checks fail; weak-model success on small vs. large tasks

### Takeaway
Cascades (try cheap, accept if good, otherwise escalate) can match top-model quality at much lower cost (FrugalGPT reports up to 98% cost reduction). For coding, the natural acceptance check is objective: tests, lint and build. Model success falls steeply with task length (METR: near 100% under about 4 minutes, under 10% over about 4 hours). This supports giving "dumb" agents only tiny, well-specified tickets with verifiable checks.

### Cited Findings
- FrugalGPT is "a simple yet flexible instantiation of LLM cascade". It "can match the performance of the best individual LLM (e.g. GPT-4) with up to 98% cost reduction or improve the accuracy". — [FrugalGPT, arXiv 2305.05176](https://arxiv.org/abs/2305.05176)
- METR (2025-03-19) found "current models have almost 100% success rate on tasks taking humans less than 4 minutes" and under 10% success on tasks over about 4 hours. The 50% time horizon was about 1 hour for Claude 3.7 Sonnet and has doubled roughly every 7 months, with under 3 months on SWE-bench Verified. These are 2025 figures; METR has later TH 1.1 estimates. — [METR](https://metr.org/blog/2025-03-19-measuring-ai-ability-to-complete-long-tasks/)
- Devin's docs say tasks with "test suites, lint checks, or compilation steps yield better results". If a task repeatedly hits usage limits, it "might be too complex", so split it. — [Devin docs](https://docs.devin.ai/essential-guidelines/when-to-use-devin)
- Anthropic: after two failed corrections, reset context and re-prompt rather than keep pushing. — [Anthropic](https://www.anthropic.com/engineering/claude-code-best-practices)

### Inferences
Suggested cascade for Urus:
1. The planner (strong model) writes the ticket: files, acceptance checks, max diff size.
2. Rung 1 (free model) attempts it in a worktree.
3. Urus runs the checks.
4. If the checks pass, the task goes to the review queue.
5. If they fail, retry once with the error output, then escalate to the next rung with a fresh context.
6. After N rungs, mark the task "needs human" (this is the only interruption).

Also escalate immediately on quota or auth errors, which are not counted as quality failures. The FrugalGPT result relies on a learned scorer; Urus can use tests as the scorer, which is cheaper and more reliable for code.

### Gaps
- I found no source giving success rates of specific 2026 free models (OpenCode free models, Antigravity default model) on small coding tasks.
- I did not fetch the FrugalGPT paper's scorer details beyond the abstract.

## B4. Risks (data/training terms, quality, safety), mitigations, and terms of service for subscriptions in third-party harnesses

### Takeaway
- **Free-model data terms:** these vary per model. Several OpenCode free models may retain your data and use it for training, so private or work code (e.g., from the INAS job) should not go to them.
- **Anthropic:** explicitly prohibits using Claude Free/Pro/Max OAuth tokens in any third-party tool, including the Agent SDK. Urus must invoke the official `claude` CLI or use API keys, and must not reuse subscription tokens in its own harness.
- **OpenAI:** publicly endorses Codex subscriptions in third-party harnesses, but its docs steer automation toward API keys.
- **Google:** whether a local orchestrator may script `agy -p` on a personal account is unanswered in public forums.

### Cited Findings
- **Free-model data terms (OpenCode console):**
  - DeepSeek V4.1 Flash Free and Hy4 flash Free: zero retention, no training.
  - Tinsel Alpha Free: no training, 30-day retention.
  - SubQ Savant: retained and may be reviewed for misuse.
  - Big Pickle, Tidepool, Seaglass and Iceman: data may be used to improve the model during the free period.
  - Flint 40B: may be used for improvement, 30-day retention.
  - Nemotron free models: trial only, "don't submit personal or confidential data", logged for NVIDIA product improvement.
  — [opencode.ai docs](https://opencode.ai/docs/zen/)
- **Anthropic:**
  - The Consumer Terms Section 3.7 (unchanged since at least Feb 2024) allows access "via an Anthropic API Key or where we otherwise explicitly permit it". The February 2026 legal-compliance language prohibits "Using OAuth tokens obtained through Claude Free, Pro, or Max accounts in any other product, tool, or service", explicitly including the Agent SDK. Subscription OAuth is meant only for Claude Code and Claude.ai. — [The Register, 2026-02-20](https://www.theregister.com/2026/02/20/anthropic_clarifies_ban_third_party_claude_access)
  - Anthropic engineer Thariq Shihipar (January 2026): "Third-party harnesses using Claude subscriptions create problems for users and are prohibited by our Terms of Service". Anthropic took steps against tools "spoofing the Claude Code harness". OpenCode pushed a commit removing Claude Pro/Max account and Claude API key support, citing "anthropic legal requests". — [The Register](https://www.theregister.com/2026/02/20/anthropic_clarifies_ban_third_party_claude_access)
  - Further coverage of the crackdown (OpenClaw access cut, credits offered) exists. — [VentureBeat](https://venturebeat.com/technology/anthropic-cracks-down-on-unauthorized-claude-usage-by-third-party-harnesses); [Computerworld](https://www.computerworld.com/article/4154440/anthropic-cuts-openclaw-access-from-claude-subscriptions-offers-credits-to-ease-transition-2.html)
- **OpenAI:** OpenAI's Thibault Sottiaux publicly endorsed using Codex subscriptions in third-party harnesses. — [The Register](https://www.theregister.com/2026/02/20/anthropic_clarifies_ban_third_party_claude_access). OpenAI's Codex docs still say ChatGPT-managed auth in automation is for trusted runners: "Do not use this workflow for public or open-source repositories." — [OpenAI](https://learn.chatgpt.com/docs/non-interactive-mode)
- **Google:** a user asked on 2026-08-20 whether a personal single-user local orchestrator may invoke `agy.exe -p` and parse its JSON, unattended or scheduled. Staff replied only with a technical-support request and gave no policy answer. Several similar threads (Oct 2026) exist. — [Google AI forum thread](https://discuss.ai.google.dev/t/is-a-local-single-user-orchestrator-allowed-to-invoke-the-official-agy-p-cli/179013)
- **Safety defaults:** `codex exec` is read-only by default and needs an explicit `--sandbox workspace-write`. `agy` has `--sandbox`, and `--dangerously-skip-permissions` approves all writes and commands. — [OpenAI](https://learn.chatgpt.com/docs/non-interactive-mode); [Antigravity](https://antigravity.google/docs/cli/headless)

### Inferences
Mitigations for Urus:
- Run each cheap agent in its own git worktree or branch.
- Never give agents push credentials; Urus or the user merges after checks.
- Run with the CLI's sandbox flag.
- Keep an allowlist of models with zero retention and no training for private repos; block "may train" free models for work code.
- Run tests and lint as a gate.
- Cap diff size and runtime (`--print-timeout`, turn limits).

The ToS-safe pattern for Urus:
- Spawn the vendor's official CLI (`claude`, `codex`, `agy`, `opencode`) as a subprocess under the user's own login.
- Never extract or reuse their OAuth tokens. For Claude especially, extracting the subscription OAuth token into another tool is explicitly banned.
- Even official-CLI scripting under a subscription has gray areas: for Google it is unanswered, and OpenAI recommends API keys for automation.

### Gaps
- No official Anthropic statement found on whether a local app *spawning the official `claude` CLI* (as opposed to reusing its OAuth token) is allowed under a Max subscription. The fetched material covers token reuse only.
- No Google policy answer on orchestrating `agy` from personal accounts.
- The Antigravity CLI and Gemini API free-tier data-use/training terms were not fetched.
