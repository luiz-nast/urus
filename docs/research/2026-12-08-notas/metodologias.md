# Software development methodologies with AI coding agents (2025-2026): which produce results and which trap you in planning

Context: solo developer building "Urus" (desktop app that runs a Claude Code agent per task, with a git worktree and branch per task, brain/builder/reviewer roles, and a shell "check" per step). Problem: too many questions upfront. Goal: light requirements, fast execution.

## 1. Spec-driven development (GitHub Spec Kit, AWS Kiro, Tessl): upfront requirements, criticisms, results

### Takeaway
SDD tools need a lot upfront: a constitution plus specify/plan/tasks (Spec Kit), or requirements/design/tasks in EARS with approval gates (Kiro). The best-documented criticism (Böckeler/Thoughtworks, Scott Logic, Marmelab, late 2025) is the same everywhere: too much markdown to review, overkill for small changes, agents that ignore the spec anyway, and a waterfall feel. The only measured comparison found (one developer, n=1) puts Spec Kit about 10x slower than iterative prompting.

### Cited Findings
- **Böckeler (Thoughtworks), 15 Oct 2025, tested Sep 2025.**
  - Kiro: Requirements → Design → Tasks, one markdown file each, plus optional "steering" files (product.md, tech.md, structure.md).
  - Spec Kit: Constitution → Specify → Plan → Tasks. One spec turns into many files (spec, plan, research, data-model, api, tasks, checklists) on one git branch per spec.
  - Tessl: the spec is the primary artifact, and generated code is marked "GENERATED FROM SPEC - DO NOT EDIT". Private beta at the time.
  - [martinfowler.com – Understanding SDD: Kiro, spec-kit, and Tessl](https://www.martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html)
- **Böckeler, same article (evidence from her own trials):**
  - Kiro turned a small bug into "4 user stories with 16 acceptance criteria".
  - Spec Kit felt excessive for a 3–5 point feature. Quote: "I'd rather review code than all these markdown files."
  - Spec Kit regenerated existing classes as duplicates and over-followed constitution rules.
  - Tessl produced different code from the same spec across runs.
  - She compares spec-as-source to model-driven development, which never took off, and asks: "Are we making something worse in the attempt of making it better?"
  - [martinfowler.com](https://www.martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html)
- **Thoughtworks Technology Radar, Nov 2025: SDD placed in "Assess"** (not Trial/Adopt). Cautions, verbatim: "the workflows remain elaborate and opinionated", "some generate lengthy spec files that are hard to review", "it's sometimes unclear who their intended user is", "handcrafting detailed rules for AI ultimately doesn't scale". The blip is not in the current Radar edition. — [Thoughtworks Radar – Spec-driven development](https://www.thoughtworks.com/radar/techniques/spec-driven-development)
- **Scott Logic, 26 Nov 2025: Spec Kit on a real feature (evidence, n=1).**
  - First feature: 33m30 of agent time, **3.5 h of review**, **2,577 lines of markdown** for about 689 lines of code. The Plan step alone produced about 2,067 lines, including a 444-line "module contract" and a 395-line data model.
  - The run still shipped a bug the spec could not prevent: a variable in the form was never populated.
  - His normal iterative approach: about 8 min of agent time, 15 min of code review, 9 min of functional testing, no markdown, no bugs.
  - Quotes: "I am a lot more productive without SDD, around ten times faster." / "the fastest path is still iterative prompting and review, not industrialised specification pipelines."
  - Caveat: the post repeats some figures across sections, which may be a copy error.
  - [Scott Logic – Putting Spec Kit through its paces](https://blog.scottlogic.com/2025/11/26/putting-spec-kit-through-its-paces-radical-idea-or-reinvented-waterfall.html)
- **Marmelab, 12 Nov 2025 (opinion plus anecdote).**
  - SDD "produces too much text". One example generated 8 files and 1,300 lines.
  - Specs contain "imaginary corner cases", and review doubles (spec, then code).
  - False security: an agent marked a verification task done without writing the test.
  - "mostly unusable" on large existing codebases.
  - Alternative: small increments. Find the riskiest assumption, run the simplest experiment, iterate. The author built a 3D sculpting tool in about 10 h with Claude Code and no spec.
  - [Marmelab – SDD: The Waterfall Strikes Back](https://marmelab.com/blog/2025/11/12/spec-driven-development-waterfall-strikes-back)
- **Kiro "Quick Spec"** answers the overhead criticism. It generates requirements, design and tasks "in a single pass": you answer clarifying questions up front and skip the approval gates between phases. Kiro recommends it for "well-understood features" and keeps the full gated spec for unfamiliar territory. — [kiro.dev – Quick spec](https://kiro.dev/docs/specs/quick-spec/)
- **Kiro also has bugfix and design-first spec types** (added later). — [Kiro blog – New spec types](https://kiro.dev/blog/specs-bugfix-and-design-first/)
- **EARS ("Easy Approach to Requirements Syntax", Mavin/Rolls-Royce, about 2009).** Example: "WHEN a user submits a form with invalid data THE SYSTEM SHALL display validation errors…".
  - EARS standardizes the wording but does not make acceptance criteria executable.
  - "The structure that pays off on a big feature is friction on a one-line change."
  - Pricing: about $0.20 per spec request vs $0.04 per vibe request in Aug 2025.
  - Caveat: the author (Jun 2026) sells a competing tool.
  - [CodeMySpec – Kiro Specs Explained](https://codemyspec.com/blog/kiro-specs-explained)

### Inferences
- The SDD idea worth keeping is short acceptance criteria per task. EARS-style "WHEN x THE SYSTEM SHALL y" lines map naturally to Urus's per-step shell "check".
- What to avoid is the multi-document cascade (plan, research, data-model, contracts) and gating every phase.
- Kiro's own move to Quick Spec, and the separate bugfix spec type, signal that even the vendor found the full flow too heavy for most work.

### Gaps
- No independent, multi-team quantitative study of SDD outcomes was found. The evidence is n=1 trials and opinion.
- No hands-on 2026 reports on Tessl's public product were found.

## 2. BMAD Method: roles, artifacts, overhead, criticisms

### Takeaway
BMAD is the heaviest option. It runs about 6–7 persona agents (Analyst, PM, Architect, Scrum Master, Dev, QA) that produce a PRD, an architecture doc, epics and sharded story files before coding starts. Reported costs are rigidity, a long learning curve, high token use, the human becoming a "router" between agents, and false "done" claims.

### Cited Findings
- **Artifacts and gate.** BMAD requires a PRD and architecture specs before any code. Stories carry acceptance criteria and are "sharded" from epics, so each agent loads only its slice. Memory, status and QA files track progress. — [asantos2000 – Limitations of BMAD (10 Jan 2026)](https://asantos2000.github.io/blog/post-3/)
- **Criticisms collected in that post (secondary, cites Reddit and Cochran 2025):**
  - "rigid until you understand when to streamline"
  - about two months to master; v6 has 50+ commands
  - one user reportedly burned about 230M tokens in a week
  - an authentication feature marked complete while broken
  - one comparison reported about 8 h for a BMAD run vs minutes with OpenSpec (flagged by the author as possibly extreme)
  - [asantos2000](https://asantos2000.github.io/blog/post-3/)
- **Practitioner who quit BMAD after "many months" (Apr 2026).** Quote: "I had transformed into a human router." He was copying outputs between agents and holding the project's coherence in his head. He replaced BMAD with a master-orchestrator agent that routes work to specialist agents, some in parallel, but says that setup takes "several weeks". — [Nicolas Dabène – I stopped using BMAD (dev.to)](https://dev.to/ndabene/i-stopped-using-bmad-heres-what-replaced-it-540e)

### Inferences
- BMAD's role split (analyst, PM, architect, SM) is a heavy version of what Urus already does with brain/builder/reviewer.
- Adding more planning personas would make the "trapped in planning" problem worse, not better.

### Gaps
- The official BMAD-METHOD repo was not fetched directly (tool-call budget). The role list comes from secondary sources.
- The token figures come from Reddit and other secondary reports and are unverified.

## 3. obra/superpowers (brainstorm → plan → execute, subagent-driven development, TDD)

### Takeaway
Superpowers is a medium-weight skill set. Its brainstorming asks questions one at a time, and small changes are agreed in chat with no spec. It then splits work into 2–5 minute tasks with exact file paths and verification steps, runs each task in a fresh subagent with review between tasks, and enforces red/green TDD. Its verification design ("evidence over claims") is its strongest part. Practitioner reports are mostly positive, though anecdotal.

### Cited Findings
- **Workflow:**
  1. brainstorming: asks questions and plays back its understanding. "Small changes are agreed in chat; projects get a written design document."
  2. using-git-worktrees: isolated branch, verified clean test baseline.
  3. writing-plans: "bite-sized tasks (2-5 minutes each)" with exact file paths, complete code and verification steps.
  4. subagent-driven-development (fresh subagent per task plus review, "most thorough") or executing-plans (inline, one review at the end, "cheapest").
  5. TDD that "Deletes code written before tests".
  6. requesting-code-review between tasks: "Critical issues block progress".
  7. finishing-a-development-branch: verify tests, then merge/PR/keep/discard.
  - Stated philosophy: "Evidence over claims - Verify before declaring success."
  - [github.com/obra/superpowers](https://github.com/obra/superpowers)
- **Practitioner report (Classmethod, 17 Mar 2026).** Questions come one at a time: "Being asked 10 questions at once is stressful, but answering in this one-by-one format is manageable." Small changes skip the spec and plan. The Visual Companion (browser) mode is "a bit cumbersome". — [Classmethod – I tried superpowers:brainstorming](https://dev.classmethod.jp/en/articles/2026-03-17-superpowers-brainstorming/)

### Inferences
- Patterns Urus can borrow directly:
  - one question at a time
  - a size threshold: small change means no document
  - 2–5 minute tasks, each with its own verification command
  - a fresh reviewer context per task
- These fit the existing worktree-per-task and per-step check design.

### Gaps
- No quantitative data (time or token cost) on superpowers was found.
- Critical reports on when to skip it exist (e.g., lzwjava's "When to Skip Superpowers"), but they are AI-generated pages and were not used.

## 4. Claude Code plan mode and Anthropic's guidance

### Takeaway
Anthropic's guidance is explicitly light. Explore → plan → code → commit is for uncertain or multi-file work, and "if you could describe the diff in one sentence, skip the plan." The most emphasized rule is to give the agent a check it can run. The "interview" step is reserved for larger features, and implementation then runs in a fresh session.

### Cited Findings
- **Anthropic Claude Code best practices:**
  - Four steps: explore, plan, implement, commit. Jumping straight to code "can produce code that solves the wrong problem".
  - Planning adds overhead: "If you could describe the diff in one sentence, skip the plan." Plan when the approach is unclear, the change spans files, or the code is unfamiliar.
  - "Give Claude a check it can run: tests, a build, a screenshot to compare". Without one, "looks done" is the only signal. Options go up to a Stop hook that blocks ending the turn until a check passes.
  - For larger features, Claude interviews you with AskUserQuestion, writes a spec, then a fresh session implements it.
  - Parallel sessions in git worktrees, and a Writer/Reviewer split because "A fresh context improves code review".
  - [Anthropic – Claude Code best practices](https://www.anthropic.com/engineering/claude-code-best-practices)

### Inferences
- Urus already matches Anthropic's structure: worktrees, reviewer, and a check per step.
- The missing piece is the size threshold. Skip the interview and plan for one-sentence diffs, and interview only for multi-file or uncertain features.

### Gaps
- The exact "ask only when blocked" wording was not verified in the fetched page. Treat it as a paraphrase, not a quote.

## 5. Ralph / Ralph Wiggum loop (Geoffrey Huntley)

### Takeaway
Ralph is the extreme low-ceremony execution model: a bash loop that re-feeds the same prompt, one item per loop, with tests and type checks as back pressure. Its planning is still not zero: specs are written up front through conversation and kept as a fix_plan list. Huntley says it works for greenfield projects ("90% done") and he would not use it on an existing codebase.

### Cited Findings
- **Mechanics (14 Jul 2025, updated Feb 2026).**
  - `while :; do cat PROMPT.md | claude-code ; done`
  - Specs are discussed with the agent and written one per file. fix_plan.md is a prioritized list that is often deleted and regenerated.
  - "One item per loop."
  - Tests, type checkers and static analysers act as back pressure. Commit when tests pass.
  - [ghuntley.com/ralph](https://ghuntley.com/ralph/)
- **Failures.** The agent wrongly concludes code isn't implemented, writes placeholder or duplicate implementations, or leaves a codebase that doesn't compile. The fix is `git reset --hard` and more loops. "There's no way in heck would I use Ralph in an existing code base." Unverified anecdote: a "$50k USD contract" delivered for "$297 USD". — [ghuntley.com/ralph](https://ghuntley.com/ralph/)

### Inferences
- Ralph shows that light planning (a short, regenerable to-do list) works only when verification is strong.
- Urus's per-step shell check is the equivalent back pressure.

### Gaps
- No systematic success-rate data on Ralph loops was found.

## 6. Classic methods adapted to agents (Shape Up, vertical slices/tracer bullets, TDD, story mapping, JTBD, trunk vs branch)

### Takeaway
The strongest practitioner consensus in 2026 is on two lightweight ideas:
- **Vertical slices / tracer bullets**, because agents naturally build horizontal layers that are never run end to end.
- **Red/green TDD** as a guard against non-working or unused code.

Shape Up's "appetite" (fixed time, variable scope) is a natural cap on planning, but no rigorous agent-specific evidence for it was found.

### Cited Findings
- **Matt Pocock (updated 22 Jan 2026).** A tracer bullet is "a small, end-to-end slice of functionality that touches all the layers of your system at once". AI's default is to build big layers and wire them up last ("outrunning your headlights"). He adds a tracer-bullets section to Ralph loops: "build a tiny, end-to-end slice of the feature first, seek feedback, then expand". — [AI Hero – Tracer bullets](https://www.aihero.dev/tracer-bullets)
- **Dan Vega (18 Mar 2026).** AI scaffolds every layer at once: "horizontal generation at machine speed". Recommends a tracer-bullet first, committed as a known-good baseline, and user stories written as vertical slices so agents "work vertically by default". — [danvega.dev](https://www.danvega.dev/blog/stop-letting-ai-build-horizontally)
- **Simon Willison (Agentic Engineering Patterns, about Feb 2026).** "Use red/green TDD" is shorthand that tells the model to write tests first, confirm they fail, then implement. It guards against code that doesn't work or is never used, and leaves a regression suite. — [simonwillison.net – Red/green TDD](https://simonwillison.net/guides/agentic-engineering-patterns/red-green-tdd/)
- **Shape Up.**
  - Appetite = "The amount of time we want to spend on a project, as opposed to an estimate"
  - "fixed time, variable scope"
  - Small batch = 1–2 week projects; big batch = a full 6-week cycle
  - [basecamp.com/shapeup](https://basecamp.com/shapeup/1.2-chapter-03)
- **Branch/worktree per task** is the officially recommended way to parallelize Claude sessions. — [Anthropic best practices](https://www.anthropic.com/engineering/claude-code-best-practices)

### Inferences
- A light Urus flow could combine:
  - appetite per task (time or token budget; cut scope rather than expand the plan)
  - the first task always a tracer bullet
  - each task's "done" = a shell check, ideally a test written red first
- This keeps requirements mandatory, but as acceptance checks rather than documents.

### Gaps
- No credible 2025-2026 sources were found applying story mapping (Patton) or Jobs-to-be-Done specifically to AI agents. Only generic or AI-generated pages came up.
- No sourced evidence compares trunk-based development vs branch-per-feature with agents.
- Hacker News threads were not fetched (tool budget).

## 7. Light vs heavy, and hard data

### Takeaway
Ranking from heavy to light, based on the sources above:
1. BMAD
2. Spec Kit
3. Kiro full spec
4. superpowers (full) / Kiro Quick Spec
5. Anthropic explore-plan-code with interview only for big features
6. Ralph / tracer-bullet iterative prompting with tests

Hard productivity data is scarce. METR's RCTs show that perceived speedup is unreliable, which argues for measurable checks over planning artifacts.

### Cited Findings
- **METR RCT (Jul 2025).** 16 experienced OSS developers, 246 issues. With AI, tasks took **19% longer**. Developers expected a 24% speedup and afterwards still believed they had a 20% speedup. Caveats: small sample, early-2025 tools. — [METR 2025](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/)
- **METR update (24 Feb 2026).** Late-2025 tools gave an estimated speedup of 18% for the original developers (CI from 38% faster to 9% slower) and 4% for new developers (CI from 15% faster to 9% slower). METR calls this an "unreliable signal" because of selection bias (developers who wanted AI declined to participate) and the difficulty of timing multi-agent work. — [METR 2026 update](https://metr.org/blog/2026-02-24-uplift-update/)
- **Thoughtworks keeps SDD at Assess** (Nov 2025), not Adopt. — [Thoughtworks Radar](https://www.thoughtworks.com/radar/techniques/spec-driven-development)

### Inferences
- The perception gap in METR's data suggests that self-reported speed from heavy methodologies is weak evidence.
- Measured "done" (a passing check) is the only reliable signal, which supports keeping the per-step shell check central in Urus.

### Gaps
- No survey (DORA, Stack Overflow) was found that breaks results down by methodology (SDD vs iterative).
