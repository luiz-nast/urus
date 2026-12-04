# Sessions restructure — spec

Owner request (2026-12-03): restructure the features of the Sessions area so it is "the automated portrait" of the most efficient way to work with Claude today.

Input: `docs/research/2026-12-03-efficient-claude-workflow.md` (five angles plus a skeptic). No source measures efficiency for one Vim-using vibe coder on a Max plan; what follows is the set of practices with the strongest agreement across sources, filtered by the skeptic for that profile.

## The loop Urus automates

1. **Capture** intent as a task. Fuzzy idea: Claude interviews first (one multiple-choice question at a time).
2. **Plan** read-only, about one screen: plain-language summary, risks, steps. The owner approves. This is the one gate before code. Tiny changes skip it.
3. **Define done** before work: every step has a pass/fail check (a command).
4. **Isolate**: the task works on its own branch in its own git worktree, never in the owner's checkout.
5. **Execute** one small step at a time, fresh context per step, check in the loop, commit per step.
6. **Verify with evidence**: Urus itself runs the check and attaches command plus output. The worker cannot mark itself done. Optional independent reviewer (fresh context, read-only, against the plan, skip style).
7. **Human gate**: the owner reviews what changed and why, the diff and the evidence; Accept merges, Send back carries a reason.
8. **Learn and reset**: a send-back offers one line for `CLAUDE.md`; after two failed corrections the step restarts with a fresh context and a rewritten brief.

## What changes (today → new)

| Today | New |
|---|---|
| Core objects: chats, and cards the brain proposes | Core object: **task**. A task owns its brain thread, its plan, its steps (today's cards), its branch and worktree |
| Sub-tabs Chat · Agents · Kanban | Sub-tabs **Tasks** · **Studio** · **Memory** (+ **Ask**, a free chat that can become a task) |
| Kanban board is the main control | A status list is the spine (Shaping, Ready, Running, Needs you, Review, Done, Parked); the board is a second view of the same list |
| Needs you spread over tray, column, chat, strip | One **Needs you** queue at the top (permission, plan to approve, review, failure, merge conflict), answered in place |
| Evidence is whatever the worker reports | A **check** per step, run by Urus after the worker stops; no check → flagged "you are the test suite" |
| Workers edit the owner's checkout, sequentially | Worktree + branch `urus/<task>` per task; the runner refuses nothing because the owner's tree is never touched; one task runs at a time by default (setting: up to 3) |
| Accept = card goes to Done | Accept step = commit on the task branch. Accept task = merge into the project branch, remove the worktree. Conflict → Needs you |
| No review help | Review shows "what changed and why" in plain words, diff summary, evidence, and optional reviewer findings |
| Send back = note | Send back = reason + offered `CLAUDE.md` line ("so this does not happen again") |
| Spend pill per chat | Cost per task, plus the project's own loop numbers: send-back rate, time to accept, cost per accepted task |
| Permission mode select per chat | **Autonomy** per project: Ask before changes · Edits allowed inside the worktree · hard denies always (push, deleting outside the worktree) |

## Task intake (size-aware)

One composer: "What do you want done?" with three ways in, picked by the owner or suggested by the brain:
- **Quick**: one step, no plan gate. Needs a check (auto-filled). For one-line fixes.
- **Plan** (default): the brain explores read-only and returns the plan card: summary, risks, steps with checks, cost estimate. Approve N steps / Edit / Discard.
- **Interview**: the brain asks one multiple-choice question at a time (rendered as chips, keys `1`-`4`), then writes the plan.

## Screens

- **Tasks**: Needs-you queue on top; the task list grouped by stage (row: title, stage, agent avatar, live one-liner, step progress `2/5`, check state, cost); WIP hint when more than 2 tasks wait for review; `b` toggles the board view.
- **Task view** (opening a task): a vertical timeline, one section per stage, the current one open: Brief (thread with the brain) → Plan → Steps (each: agent, live one-liner, check, evidence, Peek, Stop) → Review (what changed and why, files, diff stat, evidence, reviewer findings, Accept / Send back) → Learned.
- **Studio**: the cast (brain and molds) with presence, the autonomy setting, reviewer policy (off · risky or large tasks · always), parallel tasks (1-3).
- **Memory**: `CLAUDE.md` with the lines learned from send-backs marked, pending suggestions to accept or drop, and the detected check commands (test, typecheck, lint, build).
- **Ask**: free chat for questions about the code; "Make this a task" turns the conversation into a brief.

## Data and runtime

- `board.json` v2: `tasks: Task[]` (`id T-n`, `title`, `brief`, `mode quick|plan|interview`, `stage`, `sessionId` of its brain thread, `branch`, `worktree`, `summary`, `risks`, `learned[]`, timestamps); a card gains `taskId` and `check` (`command`, last `output`, `ok`, `at`). v1 boards migrate on load: every card without a task goes under one task "Earlier work".
- Checks: detect scripts from `package.json` (`test`, `typecheck`, `lint`, `build`), `pyproject.toml`/`pytest`, `Cargo.toml`, `go.mod`; the brain may set a step's check; the owner can edit it. The runner runs it in the worktree with a timeout after the worker stops; fail → the worker gets the output once more (max 2 rounds), then the step goes to Review marked "Check failed".
- Worktrees: `git worktree add <projects-root>/.urus/worktrees/<slug>/<task> -b urus/<task>`; folders listed in `.worktreeinclude` or, by default, `node_modules`, are linked by junction. A project without git commits gets an initial commit first (asked once). Accept task: `git merge --no-ff` into the branch that was current when the task started; conflict → Needs you with "Open in editor" and "Abort merge". Discard task: remove worktree and branch after confirmation.
- Reviewer: one read-only query (tools Read, Grep, Glob; model from the `reviewer` mold or sonnet) with the plan, the diff and the evidence; returns findings `{file, line, summary, severity}`; shown in Review; "Send selected back" passes them to the worker.
- Explain: when a step reaches Review the worker's last message must include "What changed" and "Why" (prompted); shown first in Review.
- Learn: on Send back, the brain proposes one line for `CLAUDE.md`; accept appends under `## Learned in Urus`.
- Reset: the second Send back of the same step starts a fresh worker session with the brief, the plan step and both reasons.
- Notifications: Windows notification only for a new Needs-you item, when the window is not focused.
- Loop numbers: computed from task and card history (no new storage).

## Not in this version

Scheduled automations, cross-project quota view, mobile mirror, agent teams, merge queue, inline diff comments (the diff opens in the Urus editor instead).

## Phases

- **S1 model and runtime**: board v2 + migration, tasks, checks run by Urus, worktree per task, accept/merge/discard, reviewer, explain, learn, reset, IPC. Unit tests for every pure piece; runner tests with a fake query and a temp git repo.
- **S2 interface**: Tasks, Task view, Studio, Memory, Ask, on the round-3 visual language (design round for Sessions first).
- **S3 live acceptance** with real Claude (Haiku): quick task, planned task with 2 steps, check failing then passing, send back with a learned line, accept and merge, conflict path.
