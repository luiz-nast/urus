# Efficient Claude workflow: research digest (2026-12-03)

Raw digest of five research angles (Anthropic guidance, practitioners, tools, evidence, specs) plus a skeptic pass. Numbers are vendor or self-reported unless marked measured. The decisions taken from it are in `docs/superpowers/specs/2026-12-03-sessions-restructure.md`.


=========== research:anthropic
LOOP:
1. CAPTURE INTENT: write a specific prompt (name files, symptom, what "fixed" looks like). If vague, let Claude interview you and write SPEC.md (docs: best-practices, "Brainstorm with Claude first"). Fresh session builds from it.
2. EXPLORE + PLAN read-only: plan mode (Shift+Tab) or the Plan/Explore subagents; nothing touches disk until the owner approves the plan (common-workflows "Plan before editing").
3. DEFINE DONE before work: pass/fail check (tests, typecheck, build exit code, screenshot) or a /goal condition; for harness runs, a per-unit "sprint contract" of done plus how it is verified (Anthropic harness post, Mar 2026).
4. ISOLATE: each parallel unit in its own git worktree/branch; one writer per file set; cap turns/budget (best-practices "Run sessions in parallel", "Let Claude run without you" 5 questions).
5. EXECUTE one small unit at a time with the check in the loop (Claude edits, runs check, reads failure, fixes). Auto mode / allowlists so routine steps do not prompt; interrupt only for risky asks. Commit per unit; progress notes on disk (Nov 2025 harness post).
6. VERIFY WITH EVIDENCE, by someone who did not write it: ask for command+output or screenshot; run /verify (app actually run); fresh-context reviewer (read-only tools) judges against SPEC.md, "skip style" (best-practices; Mar 2026 generator/evaluator post).
7. HUMAN GATE: owner reviews diff/evidence, inline comments, Accept or send back; person approves merge. Optional auto-fix of failing CI/review comments after PR.
8. RESET AND LEARN: /clear between unrelated tasks; after two failed corrections clear and rewrite the prompt; rewind/checkpoint to try bold approaches; promote repeated corrections to CLAUDE.md (short), skills, or hooks; re-trim harness scaffolding when models improve.

PRACTICES:

## Plan first, approve, then execute (plan mode / spec)
Read-only exploration and a written plan or SPEC.md precede any edit; owner approves the plan. When requirements are fuzzy, Claude interviews the owner with multiple-choice questions and writes the spec, then a fresh session builds from it.
WHY: Plan errors are cheapest to fix before code exists; a clean context plus a written definition of done keeps the build on target and gives the reviewer a reference. Anthropic frames it as telling Claude what it cannot see in the repo.
EVIDENCE: Anthropic docs guidance (opinion/recommendation, not a measured benchmark). Harness posts report planner step cost only about $0.46 of a $124.70 run (measured, single case, Mar 2026).
CLAUDE TODAY: Permission mode `plan` (Shift+Tab / `--permission-mode plan`, desktop mode selector); built-in Plan and Explore subagents; interview prompt writing SPEC.md; `/clear` then build from SPEC.md; Agent SDK permissionMode 'plan' + ExitPlanMode tool.
AUTOMATE: Make 'Brief' the default first step of a Sessions card: brain runs an interview (multiple-choice questions UI) and emits SPEC.md + proposed cards with a checkable 'done' line each; owner approval button is the only thing that starts workers. Each card is built in a fresh context seeded only by SPEC.md plus its card text.
SRC: https://code.claude.com/docs/en/best-practices https://code.claude.com/docs/en/common-workflows https://www.anthropic.com/engineering/harness-design-long-running-apps

## Give every unit a pass/fail check and demand evidence
Claude stops when work 'looks done'; without a runnable check you become the test suite. Give a command that returns pass/fail (tests, typecheck, build, linter, screenshot vs mockup), put the exact command in CLAUDE.md, and require Claude to show the command and its output.
WHY: Closes the loop so Claude self-corrects before handing back; evidence is faster for a human to read than rerunning, and is the only signal for unattended runs. Anthropic's harness work found agents mark features complete without end-to-end testing unless told to drive the app like a user.
EVIDENCE: Docs prescriptive guidance (opinion). Nov 2025 harness post: browser-automation testing substantially improved bug detection (qualitative). Mar 2026 post: out-of-box Claude QA approved flawed work until the evaluator prompt was tuned (qualitative, single author).
CLAUDE TODAY: CLAUDE.md test/typecheck/lint commands; prompt 'run X until it passes'; `/goal <measurable condition>`; `Stop` hook exit code 2; `/verify`; Browser pane auto-verify in desktop; Playwright/Puppeteer MCP.
AUTOMATE: Card has a mandatory 'Done check' field auto-filled from detected scripts (package.json test/typecheck/lint). Urus runs the check itself after the worker finishes (deterministic, like a Stop hook) and attaches stdout/exit code and a preview screenshot as the evidence block on the review card; no check = card flagged 'unverifiable'. Worker cannot mark itself done.
SRC: https://code.claude.com/docs/en/best-practices https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents https://code.claude.com/docs/en/goal

## Independent reviewer with fresh context (generator/evaluator split)
Have a different agent, with no memory of how the code was written and read-only tools, judge the diff against SPEC.md. Tell it to report correctness gaps and skip style, or it will invent findings.
WHY: A separate evaluator is easier to tune toward skepticism than a generator toward self-criticism; self-review gets talked into approving. Fresh context avoids being swayed by the author's reasoning.
EVIDENCE: Mar 24 2026 Anthropic post (measured on their own apps): full planner/generator/evaluator harness took 6h/$200 vs 20min/$9 solo, with the solo core game broken (single anecdote, 20x cost). Docs: a reviewer asked to find problems will always find something.
CLAUDE TODAY: `/code-review` (forked subagent, effort levels, --fix, ReportFindings list); custom `.claude/agents/reviewer.md` with `tools: Read, Grep, Glob`; second session reviewing `@file`; `/code-review ultra` in cloud.
AUTOMATE: Auto-spawn a read-only reviewer on every card entering Review, prompted with SPEC/card text, 'skip style'; show its findings as a typed list (file, one-line summary, category) beside the evidence; 'Apply fixes' sends only chosen findings back to the worker. Make reviewer model/effort independent of the worker.
SRC: https://www.anthropic.com/engineering/harness-design-long-running-apps https://code.claude.com/docs/en/code-review-local https://code.claude.com/docs/en/best-practices

## Parallel work in isolated git worktrees, one owner per file set
Each concurrent session/card gets its own worktree and branch so edits cannot collide; gitignored files copied via .worktreeinclude; deps installed per checkout. Teams doc: two agents on one file overwrite each other; split by file ownership.
WHY: Removes the collision problem that forces sequential runs, and makes each unit independently reviewable, revertable and PR-able. Background sessions are told to commit and push rather than leave work uncommitted.
EVIDENCE: Docs recommendation (opinion). Multi-agent research post (Jun 2025, measured): parallelism cut research time up to 90%, but coding tasks are named as poorly parallelizable when dependencies are heavy.
CLAUDE TODAY: `claude --worktree/-w`, desktop 'Worktree' toggle with branch prefix, subagent `isolation: worktree`, `.worktreeinclude`, `worktree.symlinkDirectories`, `claude --bg`, `/batch` for mechanical migrations (5-30 units, plan shown first, a PR each).
AUTOMATE: Replace Urus's 'sequential, no worktrees' runner with worktree-per-card by default; scheduler runs independent cards in parallel (dependency-free ones) and keeps dependent cards queued; auto-copy .worktreeinclude; auto-clean on accept/archive; warn before archiving with uncommitted changes.
SRC: https://code.claude.com/docs/en/best-practices https://code.claude.com/docs/en/common-workflows https://code.claude.com/docs/en/agent-view https://code.claude.com/docs/en/desktop

## Triage board over transcripts: interrupt only when a session needs you
Agent view groups background sessions by state (Needs input, Working, Ready for review, Completed), shows a one-line summary or the exact question, lets you peek and reply without attaching, and flags PR status. Dispatch is one input line, each prompt a new parallel session.
WHY: Scanning state beats reading streams; the human is a scarce resource spent only on blocked or finished items. Reduces approval fatigue because blocked asks surface as a queue.
EVIDENCE: Docs describe the UI (research preview); rationale is inferred, not stated by Anthropic.
CLAUDE TODAY: `claude agents` (agent view), `claude --bg`, `/bg`, `claude agents --json` (states working/blocked/done/failed/stopped), desktop sidebar with OS notifications on finish.
AUTOMATE: Make the Sessions home a board with those exact lanes; blocked rows show the literal permission/question with inline Allow/Deny/answer; Haiku-class one-line summaries refreshed ~15s; notification only on Needs-you and Ready-for-review transitions; pin and group-by-project.
SRC: https://code.claude.com/docs/en/agent-view https://code.claude.com/docs/en/desktop

## Autonomy dial: auto mode, allowlists, deny rules and hooks for hard rules
Default to auto mode (classifier blocks risky actions) instead of per-edit prompts; use deny rules/hooks for never-events since CLAUDE.md is advisory. Both extremes cost: manual causes blind approving, bypass only in disposable sandboxes. `/fewer-permission-prompts` builds allowlists from history.
WHY: Approval fatigue makes manual mode unsafe in practice; deterministic enforcement guarantees the zero-exception rules while the model keeps judgment elsewhere. Keep the enforced set small.
EVIDENCE: Docs guidance; auto-mode pauses after 3 consecutive or 20 total blocks (documented behavior).
CLAUDE TODAY: Permission modes manual/acceptEdits/plan/auto/bypass; `permissions.allow/ask/deny`; `autoMode.environment/allow`; PreToolUse/PostToolUse/Stop hooks; `/sandbox`; `dontAsk` for headless.
AUTOMATE: Per-project 'Autonomy' control with 3 presets (Ask / Auto / Hands-off) plus a generated deny list (.env, secrets, migrations) proposed from repo scan; learn allowlist from repeated approvals and offer 'always allow this' with scope; read-only worker tools by default for exploration cards; hooks (format, typecheck) toggled as checkboxes.
SRC: https://code.claude.com/docs/en/best-practices https://code.claude.com/docs/en/desktop

## Keep context clean: clear between tasks, short CLAUDE.md, rewind instead of arguing
/clear between unrelated tasks (cost and focus); after two failed corrections clear and rewrite the prompt; Esc early, /rewind to roll code and/or conversation back; CLAUDE.md only holds what Claude cannot find (commands, gotchas, decisions), under ~200 lines; scope rules with paths; procedures in skills.
WHY: A long context re-bills every turn and accumulates failed attempts; checkpoints make bold attempts cheap. Docs note aggressive manual context management is now less necessary (1M windows, auto-compaction) but /clear is still worthwhile.
EVIDENCE: Docs guidance (opinion); Sep 2025 context-engineering post recommends just-in-time retrieval, compaction, note-taking, sub-agent summaries of roughly 1-2k tokens (recommendation).
CLAUDE TODAY: `/clear`, `/rename`, `--resume/--continue`, `/rewind` (Esc Esc), `/compact <focus>`, `/btw`, `/init`, `/doctor prompt-audit`, `.claude/rules/` with paths, skills with `disable-model-invocation`.
AUTOMATE: Each card = fresh session by default; chat 'New task' offers clear instead of continuing; after 2 send-backs auto-suggest 'restart this card with a rewritten brief' pre-filled with what failed; per-turn Rewind button (code, chat, or both) shown on every worker message; CLAUDE.md linter that flags derivable lines and suggests promoting repeated corrections to hooks/skills.
SRC: https://code.claude.com/docs/en/best-practices https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents https://code.claude.com/docs/en/common-workflows

## Durable external state for long runs: feature list, progress file, git, session log
Initializer sets up init.sh, a progress log, an initial commit and a JSON feature list (all initially failing); each later session does one feature, commits, updates notes, and starts by reading git log + progress + running a smoke test. JSON chosen because models overwrite it less than Markdown. Managed Agents separates session (append-only event log), harness, and sandbox so a crashed harness resumes from the log.
WHY: Fresh contexts have no memory; files and git carry state, prevent early 'project done' declarations, and make recovery and revert trivial. Raw log kept outside context makes compaction less risky.
EVIDENCE: Nov 26 2025 and Apr 8 2026 Anthropic posts (engineering design reports, qualitative; Managed Agents reports p50 time-to-first-token down about 60% from on-demand containers).
CLAUDE TODAY: CLAUDE.md/progress notes, git commits per unit, `--resume`, `/goal`, task list (TaskCreate), subagent persistent `memory`, Agent SDK sessions (transcript JSONL).
AUTOMATE: Urus board file (cards.json with status/passes fields workers may only flip via a tool, never edit text) plus per-card progress.md and commit per card; on app restart or crash replay the event log to rebuild board state; worker kickoff prompt auto-includes 'read git log, progress, run smoke check'.
SRC: https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents https://www.anthropic.com/engineering/managed-agents https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents

## Delegate with explicit briefs; scale effort to task; know the token cost
Orchestrator-worker: lead plans, saves plan, spawns workers with a brief (objective, output format, tools, boundaries); vague briefs caused duplicated work. Encode effort scaling (1 agent for simple, 2-4 for comparisons, more for broad research). Subagents are for parallelism, noisy output isolation and independent review, not for a smarter answer. Agent teams (experimental) help for research/review/competing-hypothesis debugging, not same-file edits; start with 3-5 and 5-6 tasks each.
WHY: Prevents over-spawning and duplicated effort; keeps cost proportionate. Multi-agent costs about 15x chat tokens; token use explained 80% of performance variance in their BrowseComp analysis.
EVIDENCE: Jun 13 2025 post (measured internally: lead Opus 4 + Sonnet 4 workers beat single agent by 90.2% on their research eval; 4x tokens for agents, 15x multi-agent). Docs (2026): subagent-for-better-answer advice is explicitly retired.
CLAUDE TODAY: Subagent definitions (`.claude/agents/`, `model: haiku`, `tools`, `isolation`), fork mode, `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS`, `/usage` per-subagent breakdown, `--max-turns`, `--max-budget-usd`.
AUTOMATE: Brain emits cards with a structured brief template (goal, files owned, done check, out-of-scope) and a suggested model/effort per card (Haiku/low for mechanical, high for risky bugs); card shows live token/cost with a per-card cap; warn when a plan has more parallel cards than the repo's file ownership allows.
SRC: https://www.anthropic.com/engineering/multi-agent-research-system https://code.claude.com/docs/en/sub-agents https://code.claude.com/docs/en/agent-teams https://code.claude.com/docs/en/best-practices

## Unattended-run checklist: five questions before leaving
Before an autonomous run: (1) does it know what done looks like, (2) can it check its own work, (3) what may it touch (permissions, sandbox, worktree, one branch), (4) what stops it (turn/spend caps), (5) where does the result go and who signs off (PR, human merge).
WHY: When no one is watching a wrong assumption compounds all night; these five controls bound blast radius and cost. Humans keep start, definition of done, and final approval.
EVIDENCE: Docs guidance (opinion). Multi-agent post (measured/observed): errors compound in long stateful runs, so checkpoints and resume-not-restart were added.
CLAUDE TODAY: `/goal` with 'or stop after N turns', `--max-turns`, `--max-budget-usd`, `--permission-mode dontAsk`, `--allowedTools`, `/loop`, `/schedule` cloud tasks, branch protection on main.
AUTOMATE: A pre-flight panel when approving a plan that fills the five answers from the cards (done check present? permissions preset? budget cap? target branch? reviewer assigned?) and blocks 'Run' until each is green or consciously waived; show budget burn bar and an auto-pause at 80%.
SRC: https://code.claude.com/docs/en/best-practices https://code.claude.com/docs/en/goal https://www.anthropic.com/engineering/multi-agent-research-system

## Diff-first human review with inline comments, PR and CI auto-fix
Review happens on the diff: click a line, comment, submit all at once, Claude applies and shows a new diff. After PR, show CI status; 'Auto-fix' addresses failing checks and review comments; 'merge when ready' via auto-merge; auto-archive on merge.
WHY: Keeps the human decision (accept/send back) fast and anchored to code, and offloads the mechanical review-fix-CI loop to the agent.
EVIDENCE: Desktop docs feature description (no measured outcome).
CLAUDE TODAY: Desktop Changes card, inline comments (Cmd/Ctrl+Enter), `/code-review` card with 'Walk through' and 'Apply fixes', `gh`-based PR monitor, `claude --from-pr`.
AUTOMATE: Review card is a diff with batched inline comments that become the 'Send back' payload; evidence block above the diff; one-click 'Open PR' then CI status chips on the card and auto-fix toggle; card auto-moves to Done on merge.
SRC: https://code.claude.com/docs/en/desktop https://code.claude.com/docs/en/agent-view

## Strip the harness as models improve; use dedicated tools only for high-stakes actions
Every harness component encodes an assumption the model cannot do something; re-test periodically and delete scaffolding (e.g. context resets needed for Sonnet 4.5 were unnecessary on Opus 4.5; sprint construct dropped on Opus 4.6). Lean on general tools (bash, editor), let Claude manage context, and promote only security/UX/observability-critical actions into typed tools with confirmation and staleness checks. Maximize prompt-cache hits (static first, no mid-session model switches).
WHY: Prevents over-engineered orchestration that costs more than it helps and keeps the product from calcifying around old model limits.
EVIDENCE: Mar 24 2026 and Apr 2 2026 Anthropic posts (author experience, not controlled studies). Docs 'What you can stop doing' table (2026) retires IMPORTANT/caps emphasis, 'think hard', 'keep going' prompts, subagents for context protection.
CLAUDE TODAY: Effort levels (`/effort`), `/doctor prompt-audit`, typed MCP tools for board actions, auto-caching.
AUTOMATE: Keep Urus's orchestration thin: feature-flag each stage (plan gate, sprint contract, reviewer, per-card fresh context) so it can be turned off per model; log which stages changed outcomes; avoid mid-session model changes (start a new card instead); keep board tools typed and confirmation-gated, everything else plain tools.
SRC: https://www.anthropic.com/engineering/harness-design-long-running-apps https://claude.com/blog/harnessing-claudes-intelligence https://code.claude.com/docs/en/best-practices

UI PATTERNS:
- Claude Code agent view (`claude agents`, research preview): Rows grouped Pinned / Ready for review / Needs input / Working / Completed; state icon colors; PR badge (#N) colored by status; one-line Haiku summaries (about every 15s) or the literal blocked question; Space to peek and reply inline, Enter to attach, detach never stops; dispatch via single input where each prompt is a new session; group by directory toggle. https://code.claude.com/docs/en/agent-view
- Claude Code desktop: Sidebar of parallel sessions with archive, group/sort, split view and OS notification on finish; Worktree toggle at session start; Changes card with +/- counts opening diff view; inline line comments submitted as batch; /code-review findings card with Walk through and Apply fixes; PR chip with CI status, Auto-fix and Merge-when-ready; mode selector (Manual/Accept edits/Plan/Auto/Bypass) under prompt box; Browser pane auto-verify with screenshots. https://code.claude.com/docs/en/desktop
- Claude Code agent teams panel: Panel below the prompt lists teammates; arrows select, Enter opens transcript and messages directly, x stops; idle rows collapse into 'N idle agents'; Ctrl+T toggles shared task list with pending/in progress/completed/blocked; teammate permission prompts bubble up to the lead. https://code.claude.com/docs/en/agent-teams
- Claude Code findings report (ReportFindings): Typed findings list: file location, one-sentence summary, category tag; after fixes each finding re-marked fixed/skipped/no change needed. https://code.claude.com/docs/en/code-review-local
- Claude Code /goal: Persistent indicator showing goal active and elapsed time; status view with condition, turns evaluated, token spend, last evaluator reason; verdict (met / not yet / impossible) per turn. https://code.claude.com/docs/en/goal

ANTI:
- Vague one-line prompts ('fix the login bug') for unattended work; no named files, symptom or definition of done (best-practices).
- No runnable check: accepting 'all tests pass' as prose instead of command output; letting the author agent grade its own work (best-practices; Mar 2026 evaluator post).
- Reviewer prompted with no 'skip style' scope: it will always find something and you add needless abstractions and tests.
- Bloated CLAUDE.md, repeating what is derivable from code, shouting IMPORTANT; for no-exception rules use hooks or deny rules instead of prose.
- Third correction on a derailed session instead of /clear plus a better prompt; one session accumulating unrelated tasks (re-billed every turn).
- Two agents editing the same files, or parallel work without worktrees (agent-teams doc); too-small tasks (coordination overhead) or too-large tasks (long unchecked drift).
- Using subagents/teams for a 'smarter answer' or on sequential, interdependent coding work: costs about 4x (agent) to 15x (multi-agent) chat tokens (Jun 2025 measurement) with little gain.
- Manual-approve-everything (approval fatigue, blind approving) or bypassPermissions outside a sandbox; relying on a spoken 'don't push' that can be lost in compaction.
- Declaring the whole project done early or marking features passing without end-to-end test; editing/removing tests to go green (Nov 2025 harness post).
- Unattended runs with no turn/spend cap, no scoped permissions, and no human sign-off on merge; cloud tasks pushing to an unprotected main.
- Keeping obsolete scaffolding (context resets, sprint constructs, 'keep going' prompts) after the model no longer needs it (Mar-Apr 2026 posts; docs 'What you can stop doing').
- Adding too many hooks/deny rules (40+) that are really preferences; each occasionally misfires and needs maintenance.
- Stale or unverified UI claims: note agent view and agent teams are research preview/experimental, so shortcuts and behavior may change.


=========== research:tools
LOOP:
1. Capture intent as a task/issue (from GitHub/Linear issue, PR, branch, Slack, or free prompt) with specifics: symptom, files, outcome, constraints, validation command.
2. Plan first, with the user. Agent asks clarifying questions, produces a step plan (or several to compare); user approves before any code is written (Cursor Plan mode, VS Code Plan Mode, Factory /enter-mission).
3. Fan out in parallel, each task isolated: own worktree+branch (Conductor, Vibe Kanban, Codex, Cursor, Zed opt-in) or container/VM (Sculptor, Cursor cloud, Factory cloud). Keep tasks independent; partition files.
4. Supervise from ONE list of sessions with status (Running / Idle / Needs attention / Blocked / Done), not by watching a transcript. Push notifications/mailbox only for Request, Error, Complete.
5. Steer early: read reasoning logs, stop and restart with clearer direction rather than letting a misaligned run continue.
6. Agent self-verifies (tests, lint, build, launch app, click through, record screenshots/video) and attaches evidence; independent AI review (Bugbot, Devin Review, Copilot first-line review) runs before the human sees it.
7. Human reviews in a diff pane with inline line comments that go back to the agent, per-chunk stage/revert, plus checks tab (git status, CI, todos); batch similar reviews.
8. Ship or discard: nothing leaves local until explicit PR/merge; merge then archive workspace; failures investigated, not blindly rerun.
9. Recurring work (CI triage, issue triage) as scheduled automations whose results land in a review queue.
(Descriptions are vendor-reported; no source here measured efficiency gains.)

PRACTICES:

## Plan first, approve before execution
Agent interviews the user, writes a step plan (optionally several plans from parallel agents, written by one model and built by another), user approves, then build starts in foreground or background.
WHY: Cheapest place to fix a misread requirement is before code exists. Factory says the planning phase is where most value comes from (vendor opinion).
EVIDENCE: Vendor docs/changelogs; no measured study found. Cursor 2.0 (late 2025), GitHub VS Code Plan Mode (Oct 2025), Factory Missions (2026-02-26), Codex plan-mode toggle.
CLAUDE TODAY: Plan permission mode (permissionMode 'plan'), ExitPlanMode tool; Shift+Tab cycles modes in CLI; AskUserQuestion tool for clarifications; Agent SDK permissionMode:'plan'.
AUTOMATE: Make plan the default first state of every card/session: brain asks clarifying questions, renders plan as editable checklist with Approve / Edit / Replan; option 'compare 2 plans' spawns two plan-only runs.
SRC: https://cursor.com/changelog/2-0 https://blog.github.com/news-insights/company-news/welcome-home-agents/ https://factory.com/news/missions

## One task = one isolated workspace (worktree/branch/container)
Core object is a workspace: own git worktree and branch (Conductor, Vibe Kanban, Codex, Cursor up to 8 agents), or a container/VM (Sculptor, Cursor cloud agents, Factory cloud). Zed makes worktree isolation per-thread opt-in. Nothing is pushed until user creates PR.
WHY: Parallel agents cannot clobber each other or the user's checkout; discard is free.
EVIDENCE: Vendor docs. Conductor advises keeping tasks independent and avoiding overlapping large refactors; Zed docs advise a new worktree only if threads may edit the same files.
CLAUDE TODAY: claude --worktree / EnterWorktree; Agent SDK cwd per query; git worktree add; .claude/worktrees; setup script per workspace.
AUTOMATE: Urus auto-creates worktree+branch per approved card (it has none yet), runs a per-project setup script, assigns CONDUCTOR_PORT-style port env, copies gitignored files; falls back to sequential single checkout when tasks touch same files.
SRC: https://www.conductor.build/docs/guides/parallel-agents/run-multiple-claude-code-sessions https://www.vibekanban.com/docs/workspaces https://zed.dev/blog/parallel-agents https://cursor.com/changelog/2-0 https://docs.imbue.com/features/containers

## Single cross-session control surface with status
Left sidebar / panel lists all agent sessions grouped by project with title, agent, and status. Vibe Kanban: Running, Idle, Needs Attention (raised-hand). Warp: Working, Blocked, Failed, Success, Canceled, filterable by source/day/creator/status. Zed threads sidebar groups by project; GitHub Agents tab lists all sessions per repo.
WHY: Human attention is the bottleneck; a status list answers 'who needs me' without opening each transcript.
EVIDENCE: Vendor docs, 2025-2026.
CLAUDE TODAY: Agent SDK message stream (system init, result, permission requests via canUseTool); hooks Notification/Stop; session list via listSessions.
AUTOMATE: Home = 'Needs you' queue first (pending permission asks, plans to approve, reviews), then Running, then Done. Derive status from SDK events, sort by urgency not recency.
SRC: https://www.vibekanban.com/docs/workspaces https://docs.warp.dev/agents/using-agents/managing-agents https://zed.dev/blog/parallel-agents https://github.blog/changelog/2026-01-26-introducing-the-agents-tab-in-your-repository

## Kanban of phases over sessions
Each session is a card moving through phases. Nimbalyst: backlog, planning, implementing, validating, complete. Vibe Kanban board: To do, In Progress, In Review, Done. Factory: milestones -> features with validation per milestone.
WHY: Phase maps to who owns the next move (user for plan/review, agent for implement/validate).
EVIDENCE: Vendor-reported pages; Vibe Kanban is being sunset (README/homepage), so board-first UX may not have retained users - unconfirmed.
CLAUDE TODAY: TodoWrite/task lists; custom MCP tools to propose cards (Urus already does).
AUTOMATE: Columns driven by state machine, not drag: Planning (needs approval) -> Running -> Verifying -> In Review -> Done; drag only to reorder/queue. Column = who must act.
SRC: https://nimbalyst.com/kanban-for-claude-code/ https://www.vibekanban.com/docs/workspaces https://factory.com/news/missions

## Agent self-verifies and attaches evidence
Cursor cloud agents run in own VM, build and use the software, and attach videos, screenshots, logs to the PR (2026-02-24). Factory validators launch the app and click flows at each milestone end, plus test/lint/build. Conductor checks tab tracks git status, CI, deployments, todos.
WHY: Reviewer judges proof, not claims; failures surface before human time is spent.
EVIDENCE: Vendor posts; Cursor forum reports demo recordings unreliable and dependent on model, artifacts sometimes not posted to PRs.
CLAUDE TODAY: Prompt includes validation command; hooks (PostToolUse/Stop) running tests; Playwright MCP / Chrome; Stop hook blocks completion until tests pass.
AUTOMATE: Card has a 'Done when' command list auto-run at end (test/lint/typecheck, optional screenshot); result stored as evidence chips on the review card; card cannot enter Review with failing gate unless user overrides.
SRC: https://cursor.com/blog/agent-computer-use https://factory.com/news/missions https://www.conductor.build/docs/guides/parallel-agents/run-multiple-claude-code-sessions

## Independent AI review before human review
Copilot coding agent gets a first-line code review before user sees changes; Cursor Bugbot reviews PRs and Autofix proposes fixes (cloud agent tests them; Cursor claims over 35% merged); Devin Review with auto-review and a setting for auto-fixing findings.
WHY: Second model with fresh context catches errors the author missed; human reads fewer defects.
EVIDENCE: Vendor claims; the 35% merge figure is Cursor's own, not independent.
CLAUDE TODAY: /code-review, /security-review skills; reviewer subagent; claude-code-action on PRs.
AUTOMATE: On worker finish, auto-spawn a read-only reviewer subagent (fresh context) that writes findings; show them on the card; 'Fix findings' button sends back automatically, capped at N attempts (Bugbot caps at 3).
SRC: https://cursor.com/blog/bugbot-autofix https://blog.github.com/news-insights/company-news/welcome-home-agents/ https://docs.devin.ai/release-notes/2026

## Diff review with inline comments that return to the agent
Codex diff pane: inline comments for Codex to act on, stage or revert chunks/files, open in editor. Vibe Kanban Changes panel with line comments. Conductor Diff Viewer (Cmd+Shift+D), one workspace at a time. Cursor: all changes across files in one view.
WHY: Feedback is anchored and structured; 'Send back' becomes a precise instruction rather than a chat message.
EVIDENCE: Vendor docs.
CLAUDE TODAY: Send inline comments as a formatted user message to the resumed session; git diff; Edit tool outputs.
AUTOMATE: Review card = diff + evidence + reviewer findings; line comments collected into one 'Send back' batch message; per-file accept/revert; Accept merges/commits.
SRC: https://developers.openai.com/codex/app/features https://www.vibekanban.com/docs/workspaces https://www.conductor.build/docs/guides/parallel-agents/run-multiple-claude-code-sessions

## Steer early, read reasoning, stop and restart
GitHub's mission-control guide: watch for failing tests, unexpected files, scope creep, repeated failed approaches; intervene within minutes; restart with clearer direction; read logs for reasoning not just actions; ask the agent to critique itself.
WHY: Errors compound; early correction is cheaper than late review.
EVIDENCE: GitHub blog guidance (2025-12-01), opinion/best practice, not measured.
CLAUDE TODAY: Esc to interrupt, message queue, resume session, /rewind checkpoints.
AUTOMATE: Live drift flags on running cards: files touched outside declared scope, repeated failing command, budget burn; one-click 'Pause + add guidance' and 'Restart from plan'.
SRC: https://blog.github.com/ai-and-ml/github-copilot/how-to-orchestrate-agents-using-mission-control/

## Notify only when human is needed
Vibe Kanban Needs Attention icon when agent awaits approval/clarification. Warp mailbox (bell) with Complete, Request, Error events from parent and child agents. Omnara and Claude Remote Control push approvals to phone. Agents started from Slack/Linear reply in-thread.
WHY: Lets user leave the screen; interrupts reserved for decisions.
EVIDENCE: Vendor docs; Omnara has reportedly pivoted to a voice-first product, so verify status.
CLAUDE TODAY: Hooks Notification/Stop; canUseTool callback; Remote Control (claude.ai/code, mobile) per docs; PushNotification tool.
AUTOMATE: Desktop toast + taskbar badge on permission ask, plan ready, review ready, error; batch 'Complete' quietly; click toast deep-links to the exact card with Approve/Deny inline.
SRC: https://www.vibekanban.com/docs/workspaces https://docs.warp.dev/agent-platform/capabilities/agent-notifications.md https://github.com/omnara-ai/omnara https://code.claude.com/docs/en/remote-control

## Fresh context per feature, orchestrator on top
Factory Missions: orchestrator splits goal into milestones then features; each feature gets a fresh worker session with clean context; git is source of truth; follow-up work created if validation fails. Amp reportedly uses Handoff to move context to a new thread instead of compaction (single third-party review).
WHY: Avoids context rot; narrow worker prompts are more reliable.
EVIDENCE: Factory vendor post (2026-02-26); Amp claim weakly sourced.
CLAUDE TODAY: Subagents with own context; one query() per card; /compact; CLAUDE.md and progress files.
AUTOMATE: Urus already does worker-per-card; add structured handoff note (what done, decisions, open issues) passed to the next card instead of the full chat.
SRC: https://factory.com/news/missions https://www.secondtalent.com/resources/amp-ai-review/

## Scheduled automations land in a review queue
Codex automations run on a schedule in background worktrees and results go to a review queue (CI failure summaries, issue triage). Warp runs can be triggered from schedule/Slack/Linear/API.
WHY: Recurring chores need no prompting; user only triages outputs.
EVIDENCE: OpenAI features page and third-party summaries.
CLAUDE TODAY: Scheduled tasks / cron, claude -p headless, GitHub Actions with claude-code-action.
AUTOMATE: Project 'Routines' that spawn cards on a schedule or on git events (CI red, new issue) into Needs you inbox.
SRC: https://developers.openai.com/codex/app/features https://docs.warp.dev/agents/using-agents/managing-agents

## Task intake from where the work already lives
Conductor workspaces start from GitHub issue, Linear issue, PR, branch, or fresh task. Copilot mission control integrates Slack, Linear, Jira, Teams, Azure Boards. Cursor cloud agents start from Slack.
WHY: Removes re-typing; issue text becomes the spec and PR links back.
EVIDENCE: Vendor docs.
CLAUDE TODAY: gh CLI, Linear/Jira/GitHub MCP servers, @claude GitHub action.
AUTOMATE: 'New card from issue/PR URL' paste box; auto-link card to PR, post summary back.
SRC: https://www.conductor.build/docs/guides/parallel-agents/run-multiple-claude-code-sessions https://blog.github.com/news-insights/company-news/welcome-home-agents/

## Safety defaults: sandbox, no push, bounded attempts
Cursor shell runs sandboxed on macOS with workspace-only write and no internet unless allowlisted. Vibe Kanban agent cannot push or merge; user creates PR. Factory risk-classifies commands and logs all actions. Bugbot Autofix capped at 3 attempts. Conductor runs with user's permissions (caveat).
WHY: Autonomy is safe when blast radius is bounded and irreversible steps stay human.
EVIDENCE: Vendor docs; third-party guide claims Vibe Kanban defaults to permission-skipping flags (unverified).
CLAUDE TODAY: Permission modes, allow/deny rules, sandbox settings, hooks PreToolUse, additionalDirectories.
AUTOMATE: Per-card permission profile derived from plan (allowed paths, commands); safe reads auto-allowed, writes outside worktree and push always ask.
SRC: https://cursor.com/changelog/2-0 https://www.vibekanban.com/docs/workspaces https://factory.com/news/missions https://cursor.com/blog/bugbot-autofix

UI PATTERNS:
- Vibe Kanban: Workspace sidebar with Running/Idle and raised-hand Needs Attention indicator; Changes panel with line comments; built-in browser preview at desktop/mobile viewports; explicit Create PR. https://www.vibekanban.com/docs/workspaces
- Conductor: Workspace per task created via Cmd+Shift+N from issue/PR/branch; Diff Viewer (Cmd+Shift+D) reviewing one workspace at a time; Checks tab (git status, CI, deployments, comments, todos); merge then archive. https://www.conductor.build/docs/guides/parallel-agents/run-multiple-claude-code-sessions
- Nimbalyst / Crystal: Session kanban: backlog, planning, implementing, validating, complete; one-click opt-in worktree per session. https://nimbalyst.com/kanban-for-claude-code/
- Sculptor (Imbue): Agent per Docker container; Merge Review UI; Pairing Mode mirrors container branch into local IDE with Syncing / Fully Synced states, off restores checkout; Suggestions on by default (v0.2.35, 2025-12-01). https://imbue.com/sculptor/
- Cursor 2.0: Sidebar of agents and plans; up to 8 parallel agents per prompt in worktrees/remote; plan with one model build with another; multi-file aggregated code review; in-editor browser sending DOM elements to agent. https://cursor.com/changelog/2-0
- Cursor cloud agents: Merge-ready PR with video/screenshot/log artifacts; remote desktop control of agent VM; start from Slack and reply in thread. https://cursor.com/blog/agent-computer-use
- Cursor Bugbot: PR comments with Autofix: new branch or commit to existing branch, capped retries; trigger by commenting 'cursor review'. https://cursor.com/blog/bugbot-autofix
- OpenAI Codex app: Sidebar: search, New chat, Pinned/Projects/Recents; plan-mode toggle and Goal in add menu; diff pane with inline comments and stage/revert chunks; scheduled tasks to review queue; Local vs Worktree threads. https://developers.openai.com/codex/app/features
- GitHub Agent HQ / mission control: One place to assign, steer, track agents across GitHub, VS Code, mobile, CLI; repo Agents tab lists all sessions; steering costs one premium request per message; one-click merge conflict resolution; open session in Codespaces/VS Code/CLI. https://github.blog/changelog/2026-01-26-introducing-the-agents-tab-in-your-repository
- Zed: Threads Sidebar grouped by project with title, status, agent; per-thread worktree choice; terminal agents (claude, amp, codex) become managed threads; stop/archive/start quick actions. https://zed.dev/blog/parallel-agents
- Warp / Oz: Agent Management Panel and web Runs page with Personal/All tabs, Source/Status/Duration columns; Working/Blocked/Failed/Success statuses; child agents as pill bar above conversation; bell mailbox for Complete/Request/Error. https://docs.warp.dev/agents/using-agents/managing-agents
- Factory: Mission Control view: feature list, progress log, validation output; /enter-mission planning conversation; approve plan then monitor and unblock workers. https://factory.com/news/missions
- Omnara / Claude Remote Control: Mobile mirror of the session with push when agent needs input and one-tap approve. https://github.com/omnara-ai/omnara
- Devin: Devin Review for PR diffs with auto-review and optional auto-fix of findings; ACU usage limits per org with audit log. https://docs.devin.ai/release-notes/2026

ANTI:
- Watching one long transcript per agent instead of a status list; attention does not scale (Vibe Kanban, Warp, Zed all built status lists).
- Parallelizing tasks that edit the same files; Conductor and GitHub both warn of merge conflicts. Keep dependent/exploratory work sequential.
- Vague prompts without outcome and validation command (GitHub guide, Conductor guide).
- Letting a misaligned agent run to the end, then reviewing; GitHub advises early intervention.
- Blindly re-running the agent when checks fail instead of investigating a possibly misunderstood requirement (GitHub guide).
- Agents that push or merge on their own; sources keep push/PR as an explicit human act.
- Unbounded auto-fix loops; Bugbot caps retries at 3 per PR.
- Trusting agent claims without evidence; Cursor and Factory attach artifacts and run validators, though Cursor forum reports demo reliability is model-dependent.
- Skipping the plan for large work; Factory calls the planning conversation where most value comes from (vendor opinion).
- Running agents with permission-skipping flags by default (third-party claim about Vibe Kanban, unverified).
- Ignoring cost: each parallel agent burns its own tokens and can hit rate limits quickly on small plans (secondhand commentary on Conductor); GitHub charges one premium request per steering message.
- Board-first UI with drag-and-drop as the main control: Vibe Kanban, the most board-centric product found, is sunsetting (reason not confirmed). Treat as a caution, not proof.
- Source caveats: Claude Squad and Terragon found nothing; Crystal/Nimbalyst, Amp, Devin planning, Sculptor details are vendor or single third-party claims; Codex page fetch returned mostly nav. Almost nothing here is measured efficiency data.


=========== research:specs
LOOP:
1. Clarify: the agent interviews the owner (multiple-choice, flags [NEEDS CLARIFICATION]) until intent is pinned; output is a short spec or PRD with testable acceptance criteria and explicit out-of-scope.
2. Plan: read-only exploration (plan mode or subagent), then a plan that names files, interfaces and the verification command for each task. Owner reviews and approves here. This is the single human gate before code.
3. Slice: split the plan into a task list. Each task is the smallest unit with its own test or check that a reviewer could accept or reject. Machine-readable status per task (passes false/true), not prose.
4. Execute: a fresh context per task. The worker reads the progress file, git log and CLAUDE.md, runs a baseline check, does ONE task, tests as a user would, commits, and appends to the progress log.
5. Verify: an independent reviewer (fresh subagent, read-only tools) checks the diff against the spec and the evidence (command output, screenshot), not the worker's claim. Deterministic gates (tests, typecheck, Stop hook) enforce the check.
6. Hand back: the owner accepts or sends back. A send-back carries a reason into the next worker run. Durable learnings go to CLAUDE.md or rules, and spec/plan are updated if reality diverged.
7. Unattended runs are bounded: done-definition, self-check, allowed scope (worktree/permissions), budget or turn cap, and a human sign-off at the end.
Opinion vs measured: Anthropic's harness post and Claude Code docs are vendor guidance with a worked example, not controlled trials. Bockeler (Sept 2025) is hands-on observation of three tools, partly opinion. No source I read gives measured productivity numbers for spec-driven flows.

Gaps: Carson's repo page gave only part of the flow, and Agent OS and Tessl pages gave little on workflow, so those rest on secondary or thin sources. The BMAD sources are community forks, not one authoritative spec.

PRACTICES:

## Interview first, then write a short spec with testable done-criteria
For vague intent, the agent asks the owner multiple-choice questions until it can write a spec file, then the build starts in a fresh session from that file. Spec spells out requirements, edge cases and out-of-scope.
WHY: Claude's own docs name the common failure as building something different from what the user had in mind. A written definition of done also becomes the reviewer's checklist later.
EVIDENCE: Vendor guidance (Anthropic Claude Code best practices, accessed 2026-12). Spec Kit adds [NEEDS CLARIFICATION] markers and checklists requiring testable, measurable criteria. No measured outcome data.
CLAUDE TODAY: Prompt 'interview me until you could write the spec, then write it to SPEC.md'; AskUserQuestion tool; /clear or new session to build from SPEC.md. Spec Kit: /speckit.specify and /speckit.clarify.
AUTOMATE: New chat opens with an Intake mode: Claude asks structured questions as clickable option cards, writes spec.md (goal, acceptance criteria, out of scope) into the project, shows it as an editable card. Brain must not propose Kanban cards until spec has at least one checkable criterion per card.
SRC: https://code.claude.com/docs/en/best-practices https://github.com/github/spec-kit/blob/main/spec-driven.md

## Plan before edit, with one human approval gate
Claude reads and proposes a plan in a read-only mode; no edits touch disk until the owner approves. Review happens on the plan, where changes are cheap.
WHY: Cheapest place to catch wrong direction. Matches Urus's existing approve-the-plan step.
EVIDENCE: Vendor docs (Claude Code common workflows and permission modes). Kiro similarly has a Review button that sends inline comments on spec passages in one batch.
CLAUDE TODAY: permissionMode 'plan' in the Agent SDK, ExitPlanMode tool for the approval prompt, Shift+Tab in CLI.
AUTOMATE: Make the plan a first-class document in the Sessions UI: rendered plan with inline comment on any line, 'send all comments' as one revise turn, then one Approve button that turns it into Kanban cards. Never run workers before approval.
SRC: https://code.claude.com/docs/en/common-workflows https://kiro.dev/docs/specs/

## Tasks carry files, interfaces, acceptance check and exact verify command
Each plan task lists exact files to touch, what it consumes and produces from other tasks, and the command plus expected output that proves it done. Vague steps like 'handle edge cases' count as defects. Plan header copies global constraints verbatim and lists review-focus failure modes no task tests yet.
WHY: A fresh worker with no memory can execute without guessing; the reviewer has a concrete bar. Self-review checks spec coverage and flags plans several times longer than the spec.
EVIDENCE: Skill text from superpowers writing-plans (opinionated community skill, no measurements).
CLAUDE TODAY: superpowers:writing-plans skill; plan files under docs/.../plans; TodoWrite.
AUTOMATE: Card schema requires: files, acceptance criteria, verify command, depends-on. Brain tool rejects a card missing a verify command. The card detail shows the criteria as a checklist the reviewer ticks with evidence attached.
SRC: https://github.com/obra/superpowers/blob/main/skills/writing-plans/SKILL.md

## Right-size tasks: smallest unit with its own test cycle; keep ceremony proportional
A task is the smallest piece a reviewer could meaningfully accept or reject. Long harnesses use one feature per session. Heavy spec workflows on small changes are overkill.
WHY: Small cards keep context short and review cheap. Over-specifying small work costs more than it saves.
EVIDENCE: Anthropic harness post (2025-11-26): one feature per session, 200+ feature list in the worked example. Bockeler (2025-09, hands-on, partly opinion): Kiro turned a small bug into 4 stories and 16 criteria; spec-kit felt like overkill for a 3-5 point feature.
CLAUDE TODAY: Plan mode for multi-file changes; skip the plan for one-line diffs (Claude docs say plan mode is for changes you want to review first). Subagent per task.
AUTOMATE: Size triage at intake: tiny change goes straight to a single card with one check, no spec; medium gets a plan; large gets spec plus plan. Warn when a card touches many files or has more than a handful of criteria and offer to split.
SRC: https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents https://www.martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html

## Machine-readable task list where the worker may only flip its own pass flag
Initializer creates a JSON feature list, each item with passes=false. Later agents may change only that field. JSON chosen over Markdown because models overwrite it less.
WHY: Stops agents from declaring the whole project done early or rewriting scope. Status is queryable, so a UI can render it directly.
EVIDENCE: Anthropic harness post, 2025-11-26 (worked example, not a controlled study).
CLAUDE TODAY: feature_list.json by convention in the repo; Spec Kit tasks.md with [P] markers; Kiro tasks.md with live status.
AUTOMATE: Urus Kanban cards are already that structure: store criteria as JSON, let the worker mark criteria only through a tool, and let only the reviewer or owner set final pass. Rendering the list as a progress ring per goal gives a run-level view.
SRC: https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents https://github.com/github/spec-kit/blob/main/spec-driven.md

## Progress log plus git as cross-session memory; every worker starts by orienting
Each session starts by reading pwd, git log, progress file and task list, runs init script and a baseline end-to-end check, picks one item, commits, then appends to the progress file. init.sh removes 'how do I run this' guesswork.
WHY: Each context window has no memory of the last; this makes handoffs cheap and catches already-broken state before new work piles on.
EVIDENCE: Anthropic harness post, 2025-11-26. Fixes listed there: half-finished undocumented work, wasted time on startup.
CLAUDE TODAY: claude-progress.txt, init.sh, descriptive commits; CLAUDE.md with the exact run/test commands; /rename and --continue for multi-day work.
AUTOMATE: Urus writes a per-goal progress log automatically from card outcomes (what changed, evidence, open issues) and injects it as the worker's first context. Run a baseline check (project test command) before a card starts; if red, surface 'baseline is failing' to the owner instead of building on it. Store the run and test commands per project once.
SRC: https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents https://code.claude.com/docs/en/best-practices

## Fresh context per task, state in files, not in chat history
Build from the spec in a clean session; clear between unrelated tasks; after two failed corrections, restart with a better prompt rather than a third correction. BMAD and Spec Kit pass state through story/task files, not conversation.
WHY: Long history keeps paying cost and carries failed attempts the model re-reads. Files make handoff explicit and reviewable.
EVIDENCE: Vendor guidance (Claude Code best practices). BMAD flow from community write-ups (unofficial forks, varied versions).
CLAUDE TODAY: /clear, /rewind, one subagent per task, BMAD create-story then dev-story then code-review loop.
AUTOMATE: Each Kanban card starts a new SDK session seeded with spec excerpt, card, progress log and CLAUDE.md. Send-back creates a fresh run with the reviewer's notes, offering rewind to the pre-card checkpoint instead of piling on.
SRC: https://code.claude.com/docs/en/best-practices https://medium.com/accelerated-analyst/mastering-the-bmad-method-a-better-approach-to-agile-ai-driven-development-for-modern-software-a77a6808a9a0

## Independent reviewer checks the diff against the spec, with read-only tools and evidence
A separate fresh agent that never saw the worker's reasoning compares changed files to the spec: every requirement implemented, edge cases tested, report correctness gaps and skip style. Ask for evidence (command output, screenshot), not 'tests pass'.
WHY: The writer is biased by its own reasoning; a reviewer limited to Read/Grep/Glob cannot quietly fix and hide gaps.
EVIDENCE: Vendor guidance (Claude Code best practices). Harness post: end-to-end testing like a human user (browser automation) caught what unit tests and curl missed.
CLAUDE TODAY: /code-review (fresh subagent), custom subagent in .claude/agents with tools Read, Grep, Glob; /verify to run the app; Puppeteer or Playwright MCP.
AUTOMATE: Review step auto-spawns a read-only reviewer with the card's criteria. Evidence panel shows per-criterion verdict, command output and screenshot. Owner sees verdicts, not the transcript. Accept / Send back sits beside it.
SRC: https://code.claude.com/docs/en/best-practices https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents

## Deterministic gates for the rules that cannot have exceptions
Guidelines in CLAUDE.md are followed almost always; rules that must always hold become hooks, deny rules or CI. A Stop hook with exit code 2 sends Claude back to work until typecheck or tests pass.
WHY: Model decides whether to follow a prompt line; a hook is enforced by the harness. Done becomes a fact, not a claim.
EVIDENCE: Vendor docs (Claude Code best practices). Spec Kit also gates by test-first: tests must fail before implementation.
CLAUDE TODAY: Stop hook, PreToolUse hook, permissions deny, /goal condition checked by a separate model, CI.
AUTOMATE: Per-project 'definition of done' commands (test, typecheck, lint) configured once, run by Urus itself after each worker and shown as the proof pill; a red result auto-returns the card to the worker, up to a cap, before the owner is bothered.
SRC: https://code.claude.com/docs/en/best-practices https://github.com/github/spec-kit/blob/main/spec-driven.md

## Keep CLAUDE.md short; route learnings to the right durable place
CLAUDE.md holds only what Claude cannot infer: run/test commands, conventions, gotchas. Path-specific rules go in .claude/rules with a paths filter; workflows go in skills. Standards tools like Agent OS extract conventions from the codebase and inject only relevant ones.
WHY: Every line costs attention on every task; long files get ignored. Scoped loading keeps context relevant.
EVIDENCE: Vendor guidance (Claude Code best practices). Agent OS claim is from its README (extraction and injection of standards), mechanism not documented on that page.
CLAUDE TODAY: CLAUDE.md, CLAUDE.local.md, .claude/rules/*.md with paths, skills, /doctor to trim; Agent OS Discover and Inject commands.
AUTOMATE: After Accept or Send back, Urus proposes a one-line learning ('worker kept using X; project uses Y') as a diff to CLAUDE.md or a scoped rule; owner approves with one click. Never write silently.
SRC: https://code.claude.com/docs/en/best-practices https://github.com/buildermethods/agent-os

## Approve and review one task at a time, with the agent pausing for the owner
Carson's flow: PRD, then generated task list, then the owner points the agent at one sub-task, reviews, approves, and moves on. Kiro and Spec Kit mark independent tasks for parallel waves; sequential is the default safe mode.
WHY: Small review units keep the owner in control and make mistakes cheap to undo.
EVIDENCE: Carson repo page (partial: describes review and approve each change, one at a time; the process-task details I could not confirm). Kiro docs describe dependency waves.
CLAUDE TODAY: ai-dev-tasks create-prd.md, generate-tasks.md; Kiro run-all-tasks; Spec Kit [P] markers.
AUTOMATE: Per-run autonomy dial: Step (pause after every card), Batch (pause only on risk or red check), Autonomous (stop at the end). Default Step for new projects, with the choice remembered.
SRC: https://github.com/snarktank/ai-dev-tasks https://kiro.dev/docs/specs/ https://github.com/github/spec-kit/blob/main/spec-driven.md

## Bound unattended runs: done-definition, self-check, scope, budget, sign-off
Before leaving a run alone, answer five questions: what done looks like, how it checks itself, what it may touch, what stops it, who signs off at the end.
WHY: Nobody corrects wrong assumptions overnight; boundaries limit the damage and the cost.
EVIDENCE: Vendor checklist (Claude Code best practices).
CLAUDE TODAY: /goal, --max-turns, --max-budget-usd, worktrees, permission modes and sandbox, PR as the result.
AUTOMATE: A 'Run readiness' strip before Start: criteria present, verify command present, scope (folder/worktree) set, budget cap set, review required. Any missing item shows as a one-click fix; Start stays disabled until green. Worktrees per card are the natural next step for Urus.
SRC: https://code.claude.com/docs/en/best-practices https://code.claude.com/docs/en/common-workflows

## Choose spec rigor deliberately: spec-first usually, spec-anchored when it lives, spec-as-source only experimentally
Three levels: spec written first then discarded, kept and maintained alongside code, or code generated from spec. Spec Kit treats spec as living and feeds production findings back; Tessl pushes spec-as-source but reviewers call it unproven and non-deterministic.
WHY: Specs that are never updated rot; specs treated as sole source add non-determinism. A light, kept, reviewed spec is the pragmatic middle.
EVIDENCE: Bockeler 2025-09 observations (Tessl regeneration gave different results) plus a 2026 third-party Tessl review calling its regeneration engine closed beta and JS-only (opinion, search summary only, page not read).
CLAUDE TODAY: SPEC.md kept in repo; Spec Kit feedback phase; Tessl spec-driven-development tile with a pause for human review.
AUTOMATE: Keep spec as a living file linked to cards. When a worker diverges from it (new files, changed criteria), Urus flags 'spec drift' at review and offers to update the spec or send back. Do not regenerate code from spec.
SRC: https://www.martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html https://codemyspec.com/blog/tessl-review https://github.com/github/spec-kit/blob/main/spec-driven.md

UI PATTERNS:
- Kiro: Spec as three tabs (requirements, design, tasks) with live task status, and a Review button that batches inline comments on passages into one send. Run-all builds dependency waves. https://kiro.dev/docs/specs/
- GitHub Spec Kit: Phase commands (specify, plan, tasks) with [NEEDS CLARIFICATION] markers and checklist gates before moving to the next phase; tasks tagged [P] for parallel. https://github.com/github/spec-kit/blob/main/spec-driven.md
- Claude Code: Plan mode status indicator plus a plan approval prompt; rewind menu to roll back code, conversation, or both; session names for multi-day work. https://code.claude.com/docs/en/common-workflows
- Anthropic long-running harness: Feature list with passes flags plus progress file as the visible run state; screenshots as proof of end-to-end testing. https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents

ANTI:
- Heavy spec ceremony for small changes: Kiro turned a small bug into 4 stories and 16 criteria (Bockeler, 2025-09).
- Reviewing mountains of verbose generated markdown instead of code; spec files nobody reads (Bockeler, opinion).
- Agent ignores the spec or research notes and duplicates existing classes (observed with spec-kit, Bockeler).
- Declaring the project done too early or marking a feature passing without testing it (Anthropic harness post, 2025-11-26).
- Leaving half-finished, uncommitted, undocumented work between sessions (same post).
- Trusting 'all tests pass' without evidence; unit tests and curl alone missed end-to-end failures (harness post, Claude best practices).
- Same context correcting repeatedly: after two failed corrections, a third just adds to the history (Claude best practices); restart fresh.
- Long CLAUDE.md or shouting IMPORTANT for must-hold rules; those belong in hooks or deny rules (Claude best practices).
- Free-form Markdown status that the agent can rewrite; use structured fields only the right actor may change (harness post).
- Unbounded unattended runs with no budget, scope limit or final human sign-off (Claude best practices).
- Spec-as-source regeneration: same spec gave different code in Tessl tests; code marked do-not-edit hides drift (Bockeler, third-party Tessl review).
- Building plan and code in one long context so the reviewer shares the writer's blind spots; use a fresh read-only reviewer.


=========== research:evidence
LOOP:
1. Scope small and verifiable: break work into small batches/cards (minutes-to-an-hour of human-equivalent work), each with explicit acceptance criteria. Reliability falls steeply with task length (METR), and DORA names small batches as an AI capability.
2. Explore + plan first (read-only), human approves the plan: Anthropic best practices; engineers keep design/planning and delegate only what is easy to verify (Anthropic internal study, Dec 2025).
3. Give every card an executable pass/fail check (tests, typecheck, build, screenshot) before work starts; the agent loops against it on its own (Claude Code best practices).
4. Run in a clean, small context: one task per session, /clear between tasks, subagents for noisy exploration, notes/files for state (Chroma context rot; Anthropic context engineering).
5. Run mostly autonomously; the human watches the first minute, can interrupt, and rewinds (Esc, /rewind) instead of piling corrections. After two failed corrections: restart with a better prompt.
6. Stay single-agent per card by default. Parallelize only independent work, ideally in isolated worktrees. Multi-agent costs ~15x tokens (Anthropic) and fits coding poorly when tasks share context.
7. Verify with evidence, by a reviewer that did not write the code (fresh context, read-only, spec-based, skip style). The human reviews evidence (command + output, screenshot, diff), not the transcript. Review is the bottleneck (Faros: review time +91%), so reduce review load: small diffs, tests first, auto-checks before the human sees it.
8. Accept / send back with a precise reason; failures feed back into the next prompt, CLAUDE.md or a hook. Keep the human able to understand the code (Anthropic skill-formation RCT: 50% vs 67% quiz).

PRACTICES:

## Small batches / right-sized cards
Split work into small tasks that finish in minutes to about an hour of human-equivalent effort. Success rate drops steeply with task length.
WHY: METR (Mar 2025): near 100% success below ~4 min of human time, under 10% above ~4 h. METR warns the 50% horizon (Opus 5.5 ~39 h per the Nov 2026 update, very wide CI 12-1,253 h) is NOT how long you can delegate; 80% horizons are lower and 'not an independent estimate'. DORA 2025 lists 'working in small batches' as an AI capability that counters instability. Faros: AI-era PRs +154% in size, bugs +9%.
EVIDENCE: Measured (METR time-horizon method, human-time estimates mostly soft: only 9% from direct baselines; DORA = survey, correlational; Faros = telemetry, correlational).
CLAUDE TODAY: Plan mode / Explore-plan-implement; /batch splits into 5-30 units with a plan to approve; the Urus MCP card tool; custom subagents.
AUTOMATE: Brain proposes cards with an estimated size and a 'too big' warning (many files, many criteria) offering auto-split; cap card diff size; show 'size' badge on card. Reject plans whose cards lack a check.
SRC: https://metr.org/blog/2025-03-19-measuring-ai-ability-to-complete-long-tasks/ https://metr.org/notes/2026-01-22-time-horizon-limitations/ https://metr.org/blog/2026-11-20-q4-2026-capability-update/ https://dora.dev/capabilities/ https://www.faros.ai/blog/ai-productivity-paradox-report-2025

## Every card ships with an executable pass/fail check
Give the agent a test, build exit code, linter, fixture diff or screenshot comparison to run itself; ask for evidence (command + output), not 'all tests pass'.
WHY: Without a check 'looks done' is the only signal and the human becomes the test suite. Anthropic engineers delegate mainly what they can 'sniff-check'. Stack Overflow 2025: 66% cite 'almost right but not quite' as top frustration; 45.2% say debugging AI code takes longer.
EVIDENCE: Anthropic docs = vendor guidance (opinion with practitioner basis); Anthropic internal study = self-report n=132 + 53 interviews; SO survey = self-report.
CLAUDE TODAY: CLAUDE.md test command; prompt 'run X until it passes'; /goal condition checked by a separate model each turn; Stop hook exit code 2; /verify.
AUTOMATE: Card creation requires a 'done check' (auto-detected from package.json scripts: test/typecheck/lint/build). Runner executes it as a gate through a Stop hook or /goal equivalent; card cannot enter Review without the check output attached. Proof pill shows the command and exit code.
SRC: https://code.claude.com/docs/en/best-practices https://www.anthropic.com/research/how-ai-is-transforming-work-at-anthropic https://survey.stackoverflow.co/2025/ai

## Read-only explore and plan first, human approves the plan
Investigate and write a plan before editing; the owner approves scope and criteria; implementation follows the approved plan.
WHY: Humans keep design/planning and delegate verifiable implementation (Anthropic internal study). 'Claude built something different from what you had in mind' is the first listed failure mode in the official guide; fixing it at plan time is cheapest. Vague delegation caused duplicated work and gaps in Anthropic's multi-agent system.
EVIDENCE: Vendor guidance and self-report; no RCT isolating plan-first.
CLAUDE TODAY: Plan mode (permission mode), Explore subagent, brainstorm with Claude first, SPEC.md reviewed by a subagent.
AUTOMATE: Default new chat to plan mode; brain's proposed cards are the plan; approve step shows scope, files likely touched, checks, and budget. Persist plan as a spec file the reviewer later uses.
SRC: https://code.claude.com/docs/en/best-practices https://www.anthropic.com/research/how-ai-is-transforming-work-at-anthropic https://www.anthropic.com/engineering/multi-agent-research-system

## Fresh, focused context per task (context hygiene)
One task per session/worker; clear between unrelated tasks; summarize and hand off via files/notes; offload noisy output to subagents.
WHY: Chroma Context Rot (Jul 2025, 18 LLMs): performance gets less reliable as input grows even on simple tasks; on LongMemEval full prompts (~113k tokens) did worse than focused ones (~300 tokens) for all models, with the largest gap for Claude models, mostly from abstaining. Anthropic context engineering: smallest high-signal token set, just-in-time retrieval, compaction, notes. Official docs: after two failed corrections, /clear and rewrite the prompt.
EVIDENCE: Measured on synthetic/benchmark tasks (Chroma); real tasks likely harder per authors. Current docs note 1M windows and auto-compaction make running out rare, but focused context still helps and costs less (vendor claim).
CLAUDE TODAY: /clear, /compact with focus, subagents, /rename and --resume, CLAUDE.md kept short, notes files, Explore agent.
AUTOMATE: Worker per card starts a fresh session seeded only with the card brief, spec, check command and relevant file refs. Show a context meter on the chat and nudge 'start fresh with a summary' after repeated corrections or when the chat covers several topics. Auto-write a handoff note on card completion.
SRC: https://www.trychroma.com/research/context-rot https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents https://code.claude.com/docs/en/best-practices

## Independent reviewer in fresh context, read-only, against the spec
Review by a subagent or separate session that did not write the code, with read-only tools, checking spec requirements and edge-case tests, 'skip style'.
WHY: The author context carries the reasoning that produced the bugs; a fresh reviewer is not swayed by it. Official guide warns a reviewer asked to find problems will always find something, so scope it to correctness. METR 2026 notes AI judges overrate stronger-model outputs and judgment is weak without fast feedback, so keep a human on final accept.
EVIDENCE: Vendor guidance (opinion); METR Nov 2026 note on judgment = measured but on their benchmark.
CLAUDE TODAY: /code-review (fresh subagent), custom .claude/agents/reviewer.md with tools Read, Grep, Glob, prompt 'review diff against SPEC.md'.
AUTOMATE: Review step auto-spawns a read-only reviewer on the card's diff + spec + check output; human sees a short verdict list (requirement met / gap) with evidence links, then Accept or Send back.
SRC: https://code.claude.com/docs/en/best-practices https://metr.org/blog/2026-11-20-q4-2026-capability-update/

## Treat review as the bottleneck: shrink and pre-digest what the human reviews
AI raises output volume faster than humans can review it. Keep diffs small, run automated gates first, show evidence summaries, and limit work-in-progress waiting for review.
WHY: Faros 2025 (10,000+ devs, 1,255 teams): high-AI teams +21% tasks, +98% PRs merged, but review time +91%, PR size +154%, bugs/dev +9%, no significant company-level DORA improvement; authors cite Amdahl's Law. DORA 2025: AI now raises throughput but still hurts stability; amplifies strong and weak practices; teams with fast feedback and loose coupling gain. Anthropic engineers: one said 70%+ of work became review/revision.
EVIDENCE: Measured correlational telemetry (Faros, vendor with commercial interest) and survey (DORA, ~5,000 respondents); not causal.
CLAUDE TODAY: Small PRs, CI gates, /code-review, Stop hooks, worktrees with a PR per unit.
AUTOMATE: Board WIP limit for 'Needs review' (pause starting new cards when N are waiting); review queue ordered by risk/size; diff-size and check-status chips; one-click 'Send back' with templated reasons; batch-approve trivial cards whose checks passed and diff is small.
SRC: https://www.faros.ai/blog/ai-productivity-paradox-report-2025 https://cloud.google.com/blog/products/ai-machine-learning/announcing-the-2025-dora-report https://www.anthropic.com/research/how-ai-is-transforming-work-at-anthropic

## Default to a single agent per card; parallelize only independent work, in isolation
Multi-agent costs far more tokens and suits breadth-first, parallelizable work, not tightly coupled coding. Parallel sessions need separate checkouts.
WHY: Anthropic: agents ~4x tokens of chat, multi-agent ~15x; multi-agent beat single-agent by 90.2% on its research eval, with token usage explaining ~80% of BrowseComp variance; but domains with shared context or many dependencies, 'most coding tasks', are a poor fit. Official docs: subagents buy parallelism or fresh eyes, not a smarter answer, and can be slower than doing the task in place. Failure modes: 50 subagents for simple queries, duplicated work from vague delegation.
EVIDENCE: Measured on Anthropic's internal research eval (not coding); docs are vendor guidance.
CLAUDE TODAY: claude -w worktrees, desktop parallel sessions, subagents with model: haiku, /usage to see per-subagent cost, /batch (5-30 units each in a worktree).
AUTOMATE: Urus runs one worker per card now: keep sequential by default; later let the brain mark cards 'independent' (disjoint files) and run those in per-card worktrees with a concurrency cap and a token budget shown on the card. Show cost per card.
SRC: https://www.anthropic.com/engineering/multi-agent-research-system https://code.claude.com/docs/en/best-practices

## Permissions: run autonomously inside guardrails, watch the first minute
Let the agent run without per-step approval inside sandbox/permission rules; the human watches the start, interrupts early, rewinds rather than arguing.
WHY: Anthropic internal: consecutive tool calls per transcript 9.8 to 21.2 (+116%) and human turns 6.2 to 4.1 (-33%) over six months, so the trend is fewer interruptions. Official guide: watch the first minute, Esc on drift, rewind menu, restart after two failed corrections; new sessions default to auto mode, with deterministic rules (hooks, deny rules, sandbox) for what must never happen.
EVIDENCE: Internal usage telemetry from Anthropic engineers (not typical users; early-access); docs = vendor guidance.
CLAUDE TODAY: Auto mode, permission rules, sandbox, hooks, Esc, /rewind, checkpoints, claude -p for scripts.
AUTOMATE: Permission asks surface as a single 'Needs you' inbox; pre-approved rule suggestions ('always allow npm test') one click; first-minute live view of the card with a prominent Stop; rewind/checkpoint button; deny rules defined per project.
SRC: https://www.anthropic.com/research/how-ai-is-transforming-work-at-anthropic https://code.claude.com/docs/en/best-practices

## Deterministic enforcement over prompted promises
Rules that cannot have exceptions go in hooks, permission rules and the sandbox, not in the prompt; Stop hooks block 'done' until checks pass.
WHY: Prompt-level instructions are advisory; harness-level checks are enforced. Official guide: a Stop hook blocks ending the turn until the typecheck passes (cap of 8 blocked stops in a row), and /goal sends the agent back when it ends a long run with items still open. DORA: automated testing, version control and fast feedback are what keep higher volume from becoming instability.
EVIDENCE: Vendor guidance plus DORA correlational findings.
CLAUDE TODAY: Stop hook with exit code 2, /goal, PreToolUse hooks, deny rules, .claude/settings.json.
AUTOMATE: Urus injects a Stop-hook equivalent into every worker run using the card's check command; card shows 'gate passed/failed N times'. Project settings page lists enforced rules in plain language.
SRC: https://code.claude.com/docs/en/best-practices https://cloud.google.com/blog/products/ai-machine-learning/announcing-the-2025-dora-report

## Delegate what is easy to verify; keep the human understanding the code
Delegate tasks that are low-stakes, tedious or quickly checkable; keep design and hard judgment human; ask conceptual questions rather than handing over everything.
WHY: Anthropic internal: most staff can fully delegate only 0-20% of work; 27% of Claude-assisted work would not have been done otherwise (papercuts, nice-to-haves). Anthropic RCT (Jan 2026, 52 mostly junior engineers, new library): AI group scored 50% vs 67% on comprehension quiz, biggest gap on debugging; speed gain not significant; those who asked conceptual follow-ups retained more; full delegation patterns scored lowest.
EVIDENCE: RCT but small, junior, single library, immediate test only; internal study is self-report.
CLAUDE TODAY: Explanatory/learning output style, asking Claude to explain, /btw side questions, choosing what to delegate.
AUTOMATE: On Accept, optional 'explain this change' summary in plain words; flag cards touching areas the owner never reviewed; brain tags cards as 'papercut / feature / risky' to suggest auto-accept vs full review.
SRC: https://www.anthropic.com/research/AI-assistance-coding-skills https://www.anthropic.com/research/how-ai-is-transforming-work-at-anthropic

## Do not trust self-perceived speed; measure
Developers' sense of speedup is unreliable; track real cycle time, rework and send-back rates per card.
WHY: METR RCT (Jul 2025): 16 experienced OSS devs, 246 issues, mature repos (1M+ lines): AI-allowed tasks took 19% longer (95% CI +2% to +39%) while devs predicted -24% and afterwards believed -20%. Early-2025 tools (Cursor, Claude 3.5/3.7). Feb 2026 follow-up: 57 devs, 800+ tasks; -18% (CI -38% to +9%, returning devs) and -4% (CI -15% to +9%, new devs), but METR calls the data unreliable (30-50% withheld tasks they would not do without AI; concurrent agents hard to time) and says true speedup is likely larger.
EVIDENCE: Measured RCT, small sample and wide CIs; follow-up self-described as a poor proxy. Do not cite either number as the current uplift.
CLAUDE TODAY: /usage for cost; manual tracking.
AUTOMATE: Per-project dashboard: cards accepted first time vs sent back, time to accept, tokens per card, check failure counts. Surfaces which task types are worth delegating.
SRC: https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/ https://metr.org/blog/2026-02-24-uplift-update/

## Cost-aware model and effort routing
Use cheaper models for simple subagent work and reserve high effort for hard problems; budget per card.
WHY: Tokens drive both performance and cost: token usage explained ~80% of BrowseComp variance in Anthropic's multi-agent system, and agents cost ~4x chat tokens. Official docs: Haiku for simple subagents; /effort high or xhigh for easily overlooked cases; max tends to overthink on ordinary tasks; every request resends history, cache expires (about 1 h on subscription, 5 min on API key).
EVIDENCE: Vendor measurements and guidance.
CLAUDE TODAY: /model, /effort, subagent model: haiku, /usage, ultrathink for one prompt.
AUTOMATE: Brain suggests model/effort per card by type (rename = cheap; schema change = high), with a per-card token budget and a visible burn bar that already exists as budget in Urus.
SRC: https://www.anthropic.com/engineering/multi-agent-research-system https://code.claude.com/docs/en/best-practices

## Scale effort to task complexity with explicit rules
Simple tasks get one agent and few tool calls; complex ones get more. Put the scaling rule in the instructions, not left to the model.
WHY: Anthropic's multi-agent lessons: explicit scaling rules (1 agent, 3-10 calls for simple; 2-4 subagents for comparisons; 10+ for complex) prevented overinvestment, such as spawning 50 subagents for simple queries.
EVIDENCE: Vendor engineering report, research domain.
CLAUDE TODAY: Prompt rules, CLAUDE.md, subagent definitions.
AUTOMATE: Card templates by type (papercut, feature, refactor, investigation) with preset effort, check, reviewer and budget.
SRC: https://www.anthropic.com/engineering/multi-agent-research-system

UI PATTERNS:
- Claude Code plan mode / /batch (shows plan for approval, then one worktree per unit): Plan approval gate showing cards with size, checks and budget before any run https://code.claude.com/docs/en/best-practices
- Claude Code /verify and evidence guidance: Evidence-first review: show command + output or screenshot, not 'tests pass' https://code.claude.com/docs/en/best-practices
- claude agents (agent view, research preview) / desktop app parallel sessions: One screen for everything running in the background https://code.claude.com/docs/en/best-practices
- Claude Code /usage: Usage breakdown by subagent/skill/MCP with flags for long context and cache misses https://code.claude.com/docs/en/best-practices
- Claude Code /rewind: Rewind / checkpoint menu and prominent Esc interrupt in the first minute https://code.claude.com/docs/en/best-practices

ANTI:
- Giant, vague cards: METR horizon data show success near 100% under ~4 min of human work vs under 10% above ~4 h (early-2025 models; horizons have grown, 50% horizon is not a delegation limit).
- 'Done' with no executable check: the human becomes the test suite; 66% of SO 2025 respondents cite 'almost right but not quite' as top frustration, 45.2% say debugging AI code takes longer.
- Unbounded output with a fixed review capacity: Faros 2025 high-AI teams merged +98% PRs but review time rose +91%, PR size +154%, bugs/dev +9%, no significant org-level DORA gain.
- Throughput without stability controls: DORA 2025 still finds AI adoption negatively related to delivery stability; AI amplifies weak practices.
- Long polluted contexts and a third correction on a failing chat: Chroma shows ~113k-token full prompts underperform ~300-token focused ones; docs say after two failed corrections /clear and rewrite.
- Multi-agent by default for coding: ~15x tokens vs chat, and tightly coupled coding is a poor fit; fresh subagents may be slower than working in place and give no smarter answer.
- Reviewer prompted to 'find problems' with no scope: always finds something, causing needless abstraction and tests for impossible cases; scope to spec correctness, skip style.
- Trusting self-reported speedup: METR RCT devs believed +20% faster while measured 19% slower; follow-up data too biased to settle current uplift.
- Full delegation without comprehension: Anthropic RCT AI group 50% vs 67% quiz, worst for those who fully delegated; 'paradox of supervision' (reviewing needs the skills that atrophy).
- Prompt-only rules for must-never behavior (use hooks, deny rules, sandbox); and uniform max effort for ordinary tasks (overthinks, costs more).


=========== research:practitioners
LOOP:
1. Brainstorm/spec: talk the idea through (one question at a time), write a spec file. Human time goes here (Reed, Willison, Osmani, Every).
2. Research in fresh context, compact to a markdown doc (Horthy). Optional "scout" run to learn what is tricky (Willison).
3. Plan: plan mode, iterate until the plan is right; human reviews the plan, not every line (Cherny, Horthy, Every ~80% of time on plan+review).
4. Isolate: one git checkout/worktree per parallel session; a fresh session per task (Cherny, Superpowers, Anthropic docs).
5. Execute small steps, one item per run, auto-accept or pre-approved permissions; commits as save points (Osmani, Huntley).
6. Verify with a machine-checkable pass/fail loop (tests, typecheck, browser). Ask for evidence. Optionally a Stop hook or /goal (Cherny, Hashimoto, Anthropic docs).
7. Independent review by a fresh agent/subagent that did not write the code, against the spec, ranked P1/P2/P3; human triages findings (Every, Superpowers, Anthropic docs).
8. Human approves/merges; review is the bottleneck so limit concurrency to what you can review (Willison).
9. Compound: every mistake becomes a CLAUDE.md/AGENTS.md line, a script, a hook, a slash command or a solution doc (Cherny, Hashimoto, Every, Huntley).
10. Reset instead of arguing: after 2 failed corrections /clear and rewrite the prompt; /rewind to try bold approaches (Anthropic docs, Horthy). Run background agents during idle time and review reports later (Hashimoto).

PRACTICES:

## Plan first, human reviews the plan
Most sessions start in plan mode. Iterate with Claude until the plan is good, then switch to auto-accept and let it run, often in one pass. Review effort moves from code to plan/design docs.
WHY: Errors in a plan cost lines; errors in code cost hours. Reviewing a spec you wrote is cheaper than reviewing surprise code.
EVIDENCE: Cherny: opinion/anecdote (secondary summary of his Jan 2026 thread, not read directly). Horthy: opinion plus team anecdote (35k-line Rust claim is from a secondary blog). Every: time split 80% plan+review is publisher claim, unmeasured.
CLAUDE TODAY: Plan mode (Shift+Tab), ExitPlanMode, then acceptEdits permission mode. Horthy/Willison: write plan to a file (SPEC.md / plan.md).
AUTOMATE: Make 'Plan' the default first state of every session/card: chat produces a plan artifact, owner edits/approves it, only then does a worker start. Show plan as a diffable doc, not chat text. Urus already has plan approval; promote it from card-level to the default entry point and persist it as a file in the repo.
SRC: https://www.infoq.com/news/2026/01/claude-code-creator-workflow https://newsletter.pragmaticengineer.com/p/context-engineering-with-dex-horthy https://every.to/guides/compound-engineering

## Spec by interview, then plan, then checklist
Ask the model to interview you one question at a time, save spec.md, then a step-by-step prompt plan, then a todo.md the agent ticks off. Osmani calls it 'waterfall in 15 minutes'. Huntley writes one spec per file.
WHY: Externalizes state to files that survive session resets; every later fresh-context run reloads the same spec.
EVIDENCE: Opinion/practitioner reports (Reed Feb 2025; Osmani late 2025/2026; Huntley Jul 2025). Not measured.
CLAUDE TODAY: Superpowers brainstorming skill, Every /ce-brainstorm and /ce-plan, or a custom slash command that writes SPEC.md and TODO.md; Anthropic docs also recommend 'brainstorm with Claude first'.
AUTOMATE: Guided 'new work' flow: one-question-at-a-time interview UI that outputs spec + checklist; checklist items become Kanban cards automatically (Urus brain already proposes cards; add the spec file as the source of truth cards link back to).
SRC: https://harper.blog/2025/02/16/my-llm-codegen-workflow-atm/ https://addyosmani.com/blog/ai-coding-workflow/ https://ghuntley.com/ralph/ https://code.claude.com/docs/en/best-practices

## Research / plan / implement in separate fresh contexts with intentional compaction
One session reads code and emits a research doc; next turns it into a design; next an implementation plan. Compress noisy context into markdown and start fresh pointing to it. Keep the window out of the 'dumb zone' (roughly 300-400K tokens on a 1M model, ~100K on smaller). Restart when the model says 'You're completely right'.
WHY: Smaller, relevant context gives better output; exploration becomes a one-time cost.
EVIDENCE: Horthy: practitioner opinion with team anecdotes, thresholds are his tuned heuristics. Note Anthropic's 2026 docs say manual context management matters less with 1M windows and auto-compaction, but /clear between unrelated tasks still helps. Horthy himself says the RPI sequence may not last.
CLAUDE TODAY: /clear, /compact with focus text, /rename + claude --resume, auto-compaction; subagents for exploration; write research.md to repo.
AUTOMATE: Per-card 'handoff' artifact: when a card finishes a phase, auto-summarize into a markdown note and start the next phase in a fresh session seeded with only that note. Show a context-fill meter per chat with a 'compact to note and continue fresh' button.
SRC: https://newsletter.pragmaticengineer.com/p/context-engineering-with-dex-horthy https://code.claude.com/docs/en/best-practices

## Parallel sessions, each in its own checkout, bounded by review capacity
Cherny: about 5 local sessions plus 5-10 web sessions, each in its own checkout, 10-20% abandoned. Willison: runs several but can only review and land one significant change at a time, so other agents get low-cognitive-load tasks. Osmani usually one main agent plus a reviewer. Reed warned of messy merges in shared codebase (secondary report). Ronacher uses separate checkouts.
WHY: Compute is cheap, human attention is the bottleneck; isolation prevents collisions.
EVIDENCE: Self-reported numbers (Cherny via secondary summaries; Willison first-hand Oct 2025). Not measured. Concurrency varies widely, so cap should be user-set.
CLAUDE TODAY: claude -w <name> / git worktrees, desktop app parallel sessions, claude.ai/code cloud sessions, .worktreeinclude for .env, /batch (5-30 units, each its own worktree and PR).
AUTOMATE: Urus currently runs one worker per card sequentially with no worktrees. Add worktree-per-card, parallel workers with a concurrency cap, and a 'review queue depth' limit: stop starting new work when N cards wait for the owner. Support abandon/discard of a card with worktree cleanup.
SRC: https://www.infoq.com/news/2026/01/claude-code-creator-workflow https://simonwillison.net/2025/Oct/5/parallel-coding-agents/ https://code.claude.com/docs/en/best-practices https://lucumr.pocoo.org/2025/6/12/agentic-coding/ https://addyosmani.com/blog/ai-coding-workflow/

## Give the agent a pass/fail check and demand evidence
The single most cited habit. Cherny: verification loop (tests, bash, browser via Chrome extension) improves results 2-3x (his claim, relayed by InfoQ, unmeasured here). Hashimoto: give agents a way to verify their work. Anthropic: ask for the command and its output, not 'tests pass'.
WHY: Without a check, 'looks done' is the only signal and the human becomes the test suite.
EVIDENCE: Cherny 2-3x is an unverified self-report. Anthropic docs (2026) are vendor guidance. Strong cross-source consensus though.
CLAUDE TODAY: Test command in CLAUDE.md, Stop hook (exit code 2 sends Claude back), /goal condition checked by a separate model, /verify to run and look at the app, Claude in Chrome / screenshots.
AUTOMATE: Card has a required 'done check' field (command or goal) captured at plan approval; the worker cannot move to Review until it passes; the proof pill shows command + output + exit code. Urus already shows evidence; make the check a first-class, enforced gate (Stop-hook style) and detect projects' test/typecheck commands automatically.
SRC: https://code.claude.com/docs/en/best-practices https://www.infoq.com/news/2026/01/claude-code-creator-workflow https://mitchellh.com/writing/my-ai-adoption-journey

## Independent fresh-context review, then human triage
A reviewer that did not write the code reviews against the spec. Every runs 14+ specialized reviewers in parallel, ranks P1/P2/P3, and /triage lets the human approve/skip/adjust each finding. Superpowers reviews every task via subagent before the next starts. Anthropic: tell reviewer to 'skip style' or it invents work.
WHY: A reviewer without the author's reasoning is not swayed by it; triage keeps human on decisions.
EVIDENCE: Vendor/publisher guidance and practitioner reports; no measured defect-rate data found.
CLAUDE TODAY: /code-review (fresh subagent), review subagents, a second session reviewing @file, Every /ce-code-review, Superpowers subagent-driven-development.
AUTOMATE: On card completion auto-spawn a fresh reviewer session against the card's spec; present findings as a ranked checklist the owner ticks (fix / ignore / later); 'Send back' carries the ticked findings as the next prompt. Urus has Accept/Send back; add structured findings and reviewer-without-context by default.
SRC: https://every.to/guides/compound-engineering https://blog.fsck.com/2025/10/09/superpowers/ https://code.claude.com/docs/en/best-practices

## Turn every mistake into a rule, tool, hook or command (compounding)
Cherny: team CLAUDE.md (~2.5k tokens) in git, learnings added from PRs. Hashimoto: each bad behavior becomes an AGENTS.md line or a small script. Huntley: add 'signs' to the prompt per failure. Every: compound step writes docs/solutions/, CLAUDE.md updates, even new agents, and checks whether the system would catch it next time. Anthropic: keep CLAUDE.md short; rules that cannot bend become hooks.
WHY: Corrections persist across sessions instead of being re-explained; the system improves with use.
EVIDENCE: Practitioner reports; Every's 50/50 and 80/20 ratios are claims, not measured.
CLAUDE TODAY: /memory or editing CLAUDE.md, #-style memory add, .claude/rules scoped files, skills, hooks in settings.json, .claude/commands.
AUTOMATE: On 'Send back' or a rejected card, offer 'Teach this': propose a one-line CLAUDE.md rule (or hook/skill) from the correction, show a diff, owner accepts. Periodic prune suggestion when CLAUDE.md grows. This is the most direct 'portrait' of compounding engineering.
SRC: https://www.infoq.com/news/2026/01/claude-code-creator-workflow https://mitchellh.com/writing/my-ai-adoption-journey https://every.to/guides/compound-engineering https://ghuntley.com/ralph/ https://code.claude.com/docs/en/best-practices

## Slash commands and subagents for the inner loop
Cherny keeps checked-in commands in .claude/commands (e.g. /commit-push-pr, used dozens of times a day, with inline pre-computed git status) and subagents for commit, PR, simplify, verify; a PostToolUse hook auto-formats. Superpowers ships skills (brainstorm, plan, TDD, worktrees) that Claude must use when relevant. Every ships /plan /work /review /compound /lfg.
WHY: Repeated procedures become one-keystroke, deterministic and shareable via git.
EVIDENCE: Cherny details via InfoQ (secondary, Jan 2026, mentions Opus 4.5). Anthropic 2026 docs note subagent-for-better-answer is outdated advice; subagents still good for parallel work, noisy output and independent review, at extra token cost.
CLAUDE TODAY: .claude/commands and skills (SKILL.md), subagents (.claude/agents), hooks (PostToolUse formatter, Stop), plugins.
AUTOMATE: One-click 'Commit and open PR' on an accepted card; surface the project's installed skills/commands as buttons on the card; offer to convert a repeated prompt into a command after seen 3 times.
SRC: https://www.infoq.com/news/2026/01/claude-code-creator-workflow https://blog.fsck.com/2025/10/09/superpowers/ https://every.to/guides/compound-engineering https://code.claude.com/docs/en/best-practices

## One item per run, fresh context each time (Ralph loop), with backpressure
Huntley: a bash loop feeds the same prompt file to the agent; each iteration picks the single most important item from a plan file, uses minimal context, runs tests for the changed unit, and starts fresh. Primary agent acts as scheduler, subagents do expensive work; one subagent for build/test. When it fails, tune the prompt/specs, or git reset and restart. Best on greenfield; he warns against existing codebases and says supervision matters. Thoughtworks Radar lists it as a technique. Anthropic shipped a Stop-hook plugin version.
WHY: Stateless iterations reload ground truth from files, avoiding context rot; tests reject bad output.
EVIDENCE: Huntley's '~90% complete' is his estimate; The Register covers hype (Jan 2026). Ronacher (Jun 2026) argues unattended loops make code 'less understandable while appearing more robust' and prefers them only for throwaway or mechanically verifiable work (opinion).
CLAUDE TODAY: claude -p loops with --max-turns / --max-budget-usd / --permission-mode dontAsk, /goal, /loop, Stop hooks, ralph-loop plugin.
AUTOMATE: Urus runner already does one worker per card: make each card a fresh session fed from the plan+spec (not from chat history), with per-card turn/budget caps (budget exists) and a failure policy (retry with note / reset worktree / hand to owner).
SRC: https://ghuntley.com/ralph/ https://www.theregister.com/2026/01/27/ralph_wiggum_claude_loops/ https://lucumr.pocoo.org/2026/6/23/the-coming-loop/ https://code.claude.com/docs/en/best-practices

## Always have a background agent; use idle and end-of-day time
Hashimoto: ask 'is there something an agent could be doing now?' (10-20% of his day, still a goal). Last 30 minutes of day: start deep research, parallel exploration, issue triage; read reports next morning. Delegate 'slam dunks' one at a time. Turn off agent notifications to avoid context switching. Willison: 'scout' runs and research tasks whose output is not merged; some run from phone.
WHY: Converts waiting time into warm starts; keeps human on deep work.
EVIDENCE: First-hand practitioner account, Feb 2026; not measured. Hashimoto warns against running agents just to run them.
CLAUDE TODAY: Background sessions, /schedule cloud tasks, /loop, claude.ai/code, headless claude -p.
AUTOMATE: 'Overnight queue': owner marks cards 'research only / read-only'; Urus runs them when idle and presents a morning digest (what was found, what needs you). Quiet mode: batch notifications into a single 'Needs you' list rather than toasts.
SRC: https://mitchellh.com/writing/my-ai-adoption-journey https://simonwillison.net/2025/Oct/5/parallel-coding-agents/ https://code.claude.com/docs/en/best-practices

## Permissions: pre-approve the safe, sandbox the risky, cap and sign off
Cherny pre-approves safe commands via /permissions and uses skip-permissions only in a sandbox for long runs. Ronacher and Willison run YOLO mode locally but only where no untrusted instructions can enter, ideally Docker. Anthropic's 5 questions before unattended runs: what is done, how does it self-check, what can it touch, what stops it, who signs off.
WHY: Approval fatigue defeats the point; allowlists plus isolation keep speed and bound blast radius.
EVIDENCE: Practitioner and vendor guidance; risk assessments are opinion.
CLAUDE TODAY: auto mode, acceptEdits, dontAsk, allow/deny rules, sandbox, worktrees, --max-turns, --max-budget-usd.
AUTOMATE: Learn allowlist from the owner's repeated approvals ('always allow this command in this project?'); show a per-card 'can touch / stops at / signs off' summary at plan approval. Anthropic docs say new terminal sessions now default to auto mode, so approval prompts should be the exception, not the loop.
SRC: https://www.infoq.com/news/2026/01/claude-code-creator-workflow https://lucumr.pocoo.org/2025/6/12/agentic-coding/ https://simonwillison.net/2025/Oct/5/parallel-coding-agents/ https://code.claude.com/docs/en/best-practices

## Steer early, rewind cheaply, reset after two failed corrections
Watch the first minute, Esc on drift, /rewind to try the bolder approach, and after two failed corrections /clear and rewrite the prompt. Commits as save points; revert bad AI changes.
WHY: A context holding failed attempts keeps re-reading them; fresh prompt with learned constraints beats a third correction. Horthy's 'poisoned trajectory' is the same idea.
EVIDENCE: Anthropic docs (vendor guidance, 2026) and Horthy/Osmani opinion.
CLAUDE TODAY: Esc, /rewind (Esc Esc), /clear, checkpoints (do not cover Bash-only file changes), git commits.
AUTOMATE: After a second 'Send back' on the same card, suggest 'restart with a fresh session and a rewritten brief' pre-filled with what was learned; per-turn checkpoint list with one-click restore; auto-commit per accepted step.
SRC: https://code.claude.com/docs/en/best-practices https://newsletter.pragmaticengineer.com/p/context-engineering-with-dex-horthy https://addyosmani.com/blog/ai-coding-workflow/

## Make the environment agent-legible
Ronacher: treat logs, scripts and servers as tools; Makefile targets, pidfile guards with clear errors, logs to a file the agent can read, fast tools (hangs are worse than crashes). Hashimoto: programmed tools (screenshot, filtered test runner) documented in AGENTS.md. Huntley: AGENT.md with build/run learnings the agent updates itself.
WHY: Agents succeed where they can observe and act deterministically; clear errors let them recover.
EVIDENCE: Practitioner opinion (Ronacher Jun 2025).
CLAUDE TODAY: CLAUDE.md commands section, Makefile/scripts, MCP servers, skills for team procedures.
AUTOMATE: Project onboarding scan on 'add project': detect dev/test/lint commands and propose a CLAUDE.md 'Commands' block and a done-check; flag missing verification ability as a setup warning on the project.
SRC: https://lucumr.pocoo.org/2025/6/12/agentic-coding/ https://mitchellh.com/writing/my-ai-adoption-journey https://ghuntley.com/ralph/ https://code.claude.com/docs/en/best-practices

## Orchestrator with ephemeral workers, merge queue and a durable work ledger
Yegge's Gas Town: a coordinator ('Mayor') plans and dispatches, ephemeral worker agents produce merge requests, a merge-queue processor runs verification gates and merges, a persistent issue ledger (Beads) records tasks and notes; 20-30 parallel agents in tmux. This is the closest analogue to Urus's brain + cards + workers.
WHY: Separates planning, execution, integration and memory; failures are isolated and re-dispatched.
EVIDENCE: Secondary write-ups and project docs (v1.0 reported Apr 2026); extreme end of the spectrum, one practitioner's tooling, no controlled results. Several tools in this space are experimental.
CLAUDE TODAY: Not built in. Closest: /batch (worktree per unit, PR each), claude agents view (described as research preview in docs), subagents.
AUTOMATE: Add an integration step: completed cards land on an integration branch via a gate (run checks, rebase) instead of direct edits; cards persist as a durable ledger (Urus board already persists).
SRC: https://github.com/gastownhall/gastown https://heise.de/-11178824 https://code.claude.com/docs/en/best-practices

UI PATTERNS:
- Claude Code desktop app: Several sessions run side by side in separate worktrees; named sessions resumable via /rename and --resume. https://code.claude.com/docs/en/best-practices
- Claude Code /batch: Splits one big change into 5-30 units, shows the plan for approval, then one worktree and PR per unit. https://code.claude.com/docs/en/best-practices
- Claude Code rewind menu: Esc Esc opens a menu to roll back code, conversation or both to an earlier prompt, or summarize stale part. https://code.claude.com/docs/en/best-practices
- Every compound-engineering plugin: Fixed staged commands (brainstorm, plan, work, review, compound) plus /triage: approve/skip/adjust each ranked review finding before fixes run. https://every.to/guides/compound-engineering
- Gas Town: Coordinator role, worker role status monitor, merge-queue gate, and a persistent task ledger humans can audit (terminal/tmux based, not a polished GUI). https://github.com/gastownhall/gastown
- Claude Code Stop hook / /goal: Completion is a machine-checked condition, not the model's claim; blocked stop returns the failing output to the agent. https://code.claude.com/docs/en/best-practices

ANTI:
- Running agents just to run them, or more parallel sessions than you can review (Hashimoto, Willison): review is the bottleneck.
- No check to run: 'looks done' accepted without command output or evidence (Anthropic docs, Hashimoto).
- Third, fourth correction in the same context instead of /clear and a better prompt; trajectory poisoning (Anthropic docs, Horthy).
- Reading every line of AI code as the main control instead of reviewing plans and specs; Horthy calls it the slowest option (opinion), while Osmani and Ronacher still read code before merge, so keep human merge decision.
- Unattended hands-off loops on code that must last: Ronacher (Jun 2026) says they leave systems less understandable; Huntley himself says unsupervised runs give poor outcomes and recommends greenfield only.
- Bloated CLAUDE.md, ALL-CAPS emphasis, or unenforced must-never rules: keep it short and turn hard rules into hooks or deny rules (Anthropic docs).
- Reviewer prompts that just 'find problems': they always find something, producing extra abstraction and tests for impossible cases; scope review to the spec and say skip style (Anthropic docs).
- Parallel agents sharing one checkout and state (Reed secondary report, Ronacher): use separate checkouts/worktrees and isolate DB/ports.
- Delegating to subagents for a 'better answer' or to save context; outdated by 2026 docs. Use for parallelism, noisy output and independent review (note extra token cost).
- Starting a long run without done-definition, self-check, scope limit, stop cap and sign-off owner (Anthropic's five questions).
- Agent desktop notifications interrupting deep work (Hashimoto): batch into a single needs-you list.
- Caveat on evidence: most numbers (5+5-10 sessions, 2-3x, 80/20, 90%) are self-reported; Cherny details were read only via InfoQ/secondary summaries, not his original thread.


=========== CHALLENGE
OVERHYPED:
- Cherny's 2-3x from verification loops and the 5+5-10 sessions: self-reported, read only through InfoQ per the research notes. Use it as a design direction, not a benchmark. Practitioner claims in general (Every's 80% plan+review time and 50/50 ratios, Huntley's '~90% complete', Hashimoto's 10-20% agent time) are unmeasured anecdotes.
- Generator/evaluator and multi-agent harnesses (Mar 2026: 6h/$200 vs 20min/$9): this is one anecdote at 20x cost, from a vendor post. It tells you review by a separate agent can catch broken work. It does not tell you to build one by default. The 90.2% multi-agent gain (Jun 2025) was on a research eval, not coding, at 15x tokens. Neither fits a single dev on a Max plan with usage limits.
- Parallelism counts (Cherny 5+5-10 sessions, Gas Town 20-30 agents, Cursor 8 agents): mismatched to him. Willison and Hashimoto both say review capacity is the cap. With ~80% vibe coding and a few projects, the real limit is how many diffs he can judge, not how many agents run. The Faros telemetry (+98% PRs, +91% review time, +154% PR size) points the same way, but it is correlational data from a vendor with a commercial interest.
- Ralph loops and unattended hands-off runs: Huntley himself limits it to greenfield and says supervision matters; Ronacher (Jun 2026) says loops leave code less understandable. For a vibe coder who does not read every line this is the riskiest pattern, not a goal state.
- Kanban or board-first UI and 'Vibe Kanban sunsetting' as evidence: I checked. The official shutdown post (Apr 10, 2026) says the company bloop shut down and the project moves to community maintenance. It does not say users rejected boards. So the finding 'board-first UX failed' is unsupported in both directions. Use the status list as the spine; it is what Warp, Zed and GitHub converged on. Do not treat that convergence as measured either, it is vendor docs.
- 'Agent view' and agent teams as models for the UI: both are labeled research preview or experimental in the docs. Rationale for the triage board is inferred, not stated by Anthropic.
- Spec-heavy flows (BMAD, Spec Kit, Kiro, Tessl): Bockeler's own observation is that a small bug became 4 stories and 16 criteria. Full spec-first is wrong for a vibe coder doing small changes. Spec-as-source is unproven.
- Evidence section numbers need qualifiers. METR 19% slower (July 2025, n=16, early-2025 tools) is historical: METR's Feb 24 2026 update says the follow-up's central estimate is likely a bad proxy because of selection effects. So the 'do not trust self-perceived speed' point stands, but neither the old nor the new number should be cited as current uplift (the notes already say this). The METR task-length curve (~4 min vs ~4 h) is on early-2025 models with mostly soft human-time estimates, so use it only as direction: smaller cards are safer.
- Multiple vendor claims in the tools angle: Cursor Autofix '35% merged' is self-reported. Cursor demo videos were reported unreliable on the Cursor forum. Omnara reportedly pivoted. None is evidence of efficiency.
MISSING:
- Cost and quota as a design constraint on Max. Subscription limits (5-hour windows and weekly caps) are the real budget for him. The research talks dollars. The UI should show remaining quota per card, and the plan step should have a size budget. Parallel workers and reviewer agents burn the same pool, so a 'reviewer on every card' default would be self-defeating. Not researched here; needs a source check on current Max limits.
- Comprehension debt for a vibe coder. The Anthropic RCT (Shen and Tamkin, arXiv 2601.20245, Jan 2026, n=51) found the AI group scored about 50% vs 67% on a quiz (d=0.74, p=0.01), with similar speed. The gap was biggest on debugging, and full delegation scored worst. It is small, one library, a preprint, not a repo-sized study. Still, it argues Sessions should give an 'explain what changed and why' step and conceptual-question prompts in review, not only Accept. This is in the evidence angle but did not make it into the loop.
- Plan scale. No source says how long a plan should be, or when to skip it. A one-line fix does not need approval ceremony. Missing: a size-aware path (tiny change goes straight to run with a check, big change gets plan and cards). Also missing: how a non-reader approves a plan well. For a vibe coder, 'approve the plan' is only as good as the plan's plain-language summary and its risk list.
- Measure the user's own loop. All numbers are other people's. Urus holds the data to measure send-back rate, rework, time to accept, and cost per accepted card, per project. That is the only measured evidence that applies to him. Surface it, and let it tune defaults (for instance, turn the reviewer on for cards types with high send-back rates).
- Failure and recovery UX. Crash or timeout mid-card, a budget cap hit halfway, a permission ask nobody answers for hours, and a card sent back three times. The sources cover resume-from-log (Managed Agents) but nothing on what the owner sees. Urus already has atomic saves and a per-card budget, so this is mostly presentation.
- Safety outside the happy path: prompt injection through repo files and web content when workers run with allowlists. The runtime already treats cloned repos as untrusted, but none of the five research angles covered injection against auto-approved steps. The sources only say 'sandbox' and 'deny rules'.
- Conflict rule for the no-worktree world. Sequential workers share one checkout with the owner's own edits (he uses Vim in the same repo). Missing: dirty-tree detection before a card starts, a branch or commit per card, and a revert path from the review screen. Git commits as save points are cited, but no one specified who owns the working tree.
- Cross-project view. He runs a few projects, and all the research assumes one repo. A single needs-you list across projects (Zed, Warp, GitHub do this) is cited under tools, but quota sharing and project switching cost are not discussed.
- Source quality: none of the five angles has a controlled study of plan-first, independent review, or a triage UI. Say so in the product. Also the research is Claude-ecosystem heavy; Codex, Cursor and Factory evidence is all vendor docs.
VERDICT:
Ordered for one Vim-using, ~80% vibe coder on Max, running a few projects:

1. Short plan, human approves, and for fuzzy ideas Claude interviews you first. Keep it to about one screen of plan or spec, not a PRD.
2. Every card has a pass/fail check, and the card shows command plus output as evidence. Cards without a check get flagged as "you are the test suite". Add a "check once with the app actually running" step, since unit tests miss end-to-end failures.
3. Small cards, one worker, one fresh context per card, done-criteria written first. Reset after two failed corrections: clear and rewrite the prompt, with rewind and commits as save points. Most of what the sources cite for this is measured, though not on his setup.
4. One needs-you list, not a transcript per session. Notify only for asks, review, or error. Peek, and answer a question without opening the chat.
5. Review UI built for review capacity. Show the diff, the evidence, a short summary of what changed, and the send-back reason. Cap work waiting for review (WIP limit) at 1-2 per project, user-settable. Review is the bottleneck by the Faros telemetry, but that data is correlational and the vendor has a commercial interest.
6. Autonomy dial with caps: allowlists and auto mode for routine steps, hard denies for push and delete, plus turn and budget limits per card. For him the caps protect Max usage limits, not dollars. Keep the five questions before unattended runs, in compact form. Sign-off stays human.
7. Independent reviewer, but optional and opt-in per card. It runs read-only in fresh context against the spec, with "skip style". Default it to risky or large cards. Use a cheaper model for it. The measured basis is thin.
8. Compounding: when he sends a card back, offer a one-line addition to CLAUDE.md, or a hook or deny rule if the rule is hard. Keep the file short.

What to defer or drop for now:
- Worktrees come before real parallelism. Sequential workers are fine until he has several independent cards, so ship worktrees as the next step, not a prerequisite.
- Drag-and-drop board as the main control.
- Orchestrator-only features (merge queue, 20-agent fan-out).
- Agent teams.
- Progress-file ledgers beyond git plus the card record.

Flag every number as vendor, self-report, or measured, and show those labels in docs. Product copy should not claim "the most efficient way". It should say "the practices with the strongest agreement across sources". No source measures efficiency for his profile.