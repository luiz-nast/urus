# Agent teams for Urus: research report

Date: 2026-12-02
Scope: how Urus should add a Sessions area (multiple Claude chats per project), an Agents roster, and a Kanban "lobby" driven by an orchestrator, on top of the Claude Agent SDK.

---

## 0. Short answer

- Use `@anthropic-ai/claude-agent-sdk` **0.3.334** (published 2026-12-01; verified with `npm view` and by installing it into a temp folder and reading `sdk.d.ts`). It runs in Electron's main process (Node 24 is fine, `engines.node >= 18.14.0`). It does **not** need a separately installed `claude` CLI: it ships the Claude Code binary as a platform package (`@anthropic-ai/claude-agent-sdk-win32-x64/claude.exe`, about 400 MB).
- **Authentication:** the binary reads the same credentials as Claude Code, so it can technically run on the user's existing Claude Code login. Anthropic's terms say developers who build products on the Agent SDK should use an API key, and that third-party developers may not offer claude.ai login in their apps. For a single-user personal tool, the defensible setup is: the user signs in with Anthropic's own flow (`claude` then `/login`), Urus runs the unmodified binary, and Urus never reads, stores or relays the token. An API key with a spend cap is the zero-ambiguity option. Details in section 1.6.
- Claude Code **agent teams do not run inside the Agent SDK** (teammates need an interactive session). Urus must build its own kanban and lobby. The cleanest way is an in-process MCP server (`createSdkMcpServer`) that exposes kanban tools to the orchestrator, plus hooks (`SubagentStart`, `SubagentStop`, `PreToolUse`, `PostToolUse`) to keep the board in sync.
- Industry lesson for 2026: multi-agent setups cost several times more tokens and fail through context loss, file collisions and unverified "done". Keep the first version small: one orchestrator per session, a few roles, one card per unit of work, a verifier before "Done", and a visible spend meter.

---

## 1. Claude Agent SDK (TypeScript)

Docs: https://code.claude.com/docs/en/agent-sdk/overview. TypeScript reference: https://code.claude.com/docs/en/agent-sdk/typescript. Package: https://www.npmjs.com/package/@anthropic-ai/claude-agent-sdk.

### 1.1 What it is and how it runs

The SDK is "Claude Code as a library". The docs describe it as "a library that runs the Claude Code binary, with Claude Code's capabilities, such as built-in tools, permissions, sessions, and hooks" ([overview](https://code.claude.com/docs/en/agent-sdk/overview)).

Verified from the installed package (`package.json`, `README.md`, `sdk.d.ts`):

- ESM only (`"type": "module"`, entry `sdk.mjs`). Electron 45 main process can `import()` it. Urus uses electron-vite, so mark it external or let Vite bundle `sdk.mjs`.
- Exports `.`, `./core` (smaller bundle, expects your own `zod` ^4 and `@modelcontextprotocol/sdk` ^1.29), `./bridge`, `./browser`, `./extract`. Do not import both root and `/core` in one process (README).
- The CLI binary comes from an optional dependency per platform. On Windows: `@anthropic-ai/claude-agent-sdk-win32-x64/claude.exe` (399.7 MB on disk). No separate `claude` install is needed. The user's installed CLI is `2.1.212`, older than what this SDK bundles, so prefer the bundled binary.
- Packaging impact for Urus: the binary cannot run from inside `app.asar`. Add `node_modules/@anthropic-ai/claude-agent-sdk-win32-x64/**` to `build.asarUnpack` in `package.json`, or pass `options.pathToClaudeCodeExecutable` to a real path. The installer grows by about 400 MB. Alternative: point `pathToClaudeCodeExecutable` at the user's own `claude.exe` and keep the package slim (risk: version drift).
- `startup()` / `prewarm()` keep a spare process ready (about 230 to 260 MB idle, per the `.d.ts` comment). Each live session is a child process, so ten sessions mean ten processes. Budget memory.

### 1.2 `query()` and the options that matter

Signature (from `sdk.d.ts`):

```ts
export declare function query(_params: {
  prompt: string | AsyncIterable<SDKUserMessage>;
  options?: Options;
}): Query;
```

Pass an `AsyncIterable<SDKUserMessage>` (streaming input mode) for a chat that stays open: the user keeps typing and the same process keeps the context. Several control methods only work in streaming input mode.

Options Urus needs (all verified in `Options` in `sdk.d.ts`; reference: https://code.claude.com/docs/en/agent-sdk/typescript#options):

| Option | Use in Urus |
|---|---|
| `cwd` | The project folder, for example `~/urus-projects/<project>`. |
| `model`, `fallbackModel`, `effort`, `thinking` | Opus for the orchestrator, Sonnet or Haiku for workers. `effort` takes `'low' \| 'medium' \| 'high' \| 'xhigh' \| 'max'`. |
| `agents: Record<string, AgentDefinition>` | Programmatic subagents (the "molds"). |
| `agent` | Run a named agent as the main thread. |
| `settingSources: ('user' \| 'project' \| 'local')[]` | Which settings files load. Omitted = all (matches CLI). `[]` = isolation. Must include `'project'` to load `CLAUDE.md`. |
| `skills: string[] \| 'all'` | Which skills are enabled for the main session. |
| `allowedTools`, `disallowedTools`, `tools` | Pre-approve, deny, or remove tools. |
| `permissionMode` | `'default' \| 'acceptEdits' \| 'bypassPermissions' \| 'plan' \| 'dontAsk' \| 'auto'`. |
| `canUseTool` | Callback for approvals. This is where Urus shows its own approval dialog. |
| `hooks: Partial<Record<HookEvent, HookCallbackMatcher[]>>` | In-process hook callbacks. |
| `mcpServers` | Includes in-process servers from `createSdkMcpServer`. |
| `resume`, `continue`, `forkSession`, `sessionId`, `resumeSessionAt`, `persistSession`, `sessionStore` | Session lifecycle. |
| `maxTurns`, `maxBudgetUsd`, `taskBudget` | Hard limits. |
| `includePartialMessages`, `forwardSubagentText`, `agentProgressSummaries` | Streaming detail for the UI. |
| `abortController` | Cancel. |
| `env`, `pathToClaudeCodeExecutable`, `stderr`, `debug` | Process control. Note: in TypeScript `env` replaces the child environment, so spread `process.env` ([subagents doc](https://code.claude.com/docs/en/agent-sdk/subagents)). |
| `title` | Session title. |

The returned `Query` is an `AsyncGenerator<SDKMessage>` with control methods: `interrupt()`, `setPermissionMode()`, `setModel()`, `supportedAgents()`, `supportedModels()`, `supportedCommands()`, `mcpServerStatus()`, `getContextUsage()`, `accountInfo()`, `rewindFiles()`, `streamInput()`, `stopTask(taskId)`, `backgroundTasks()`, `close()`.

### 1.3 Subagents and `.claude/agents/*.md`

Doc: https://code.claude.com/docs/en/agent-sdk/subagents.

- Three sources: the `agents` option, markdown files in `.claude/agents/` (project) and `~/.claude/agents/` (user), and the built-in `general-purpose` agent. Programmatic definitions override files with the same name.
- `AgentDefinition` fields (verified): `description`, `prompt`, `tools`, `disallowedTools`, `model` (`'opus' | 'sonnet' | 'haiku' | 'fable' | 'inherit'` or full ID), `mcpServers`, `skills`, `initialPrompt`, `maxTurns`, `autoCompactWindow`, `background`, `omitClaudeMd`, `memory` (`'user' | 'project' | 'local'`, stored under `.claude/agent-memory/<agentType>/`), `effort`, `permissionMode`, `observer`, `observerMessage`.
- The orchestrator calls subagents through the `Agent` tool (older versions: `Task`; match both). Subagent messages carry `parent_tool_use_id` and, in TypeScript, `agent_id`.
- Subagents run in the background by default (`status: "async_launched"`).
- Caps: `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` (default 3), `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` (default at least 20), and `maxBudgetUsd` (counts subagent spend too). The doc warns that Opus 5 "delegates to subagents more readily than earlier models", so set these limits.
- Filesystem agents are watched and reloaded within seconds, but a brand-new `.claude/agents/` directory needs a session restart.
- Subagent transcripts: `~/.claude/projects/<dir>/<sessionId>/subagents/agent-<agentId>.jsonl` (`.d.ts` comment). Read them with `listSubagents()` and `getSubagentMessages()`.

### 1.4 Permissions, approvals, hooks

Doc: https://code.claude.com/docs/en/agent-sdk/permissions.

Evaluation order: hooks, deny rules, ask rules, permission mode, allow rules, then `canUseTool`. Important traps:

- A tool listed by bare name in `allowedTools` never reaches `canUseTool`. The SDK emits warning `CLAUDE_SDK_CAN_USE_TOOL_SHADOWED` when this happens.
- `allowedTools` does not limit `bypassPermissions`. Use `disallowedTools` or a `PreToolUse` hook.
- In `default` mode, a call that needs approval and matches no rule goes to `canUseTool`. Urus should use `default` (or `acceptEdits` inside a worktree) plus `canUseTool`, so the human sees each risky action.
- `setPermissionMode()` changes the mode mid-session (streaming input only).
- In-process MCP tools can set `permission_policy: "always_ask"` to force approval even when allowed (TypeScript only, SDK 0.3.301 or later) ([custom tools](https://code.claude.com/docs/en/agent-sdk/custom-tools)).

`HOOK_EVENTS` (verified list): `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `PostToolBatch`, `Notification`, `UserPromptSubmit`, `UserPromptExpansion`, `SessionStart`, `SessionEnd`, `Stop`, `StopFailure`, `SubagentStart`, `SubagentStop`, `PreCompact`, `PostCompact`, `PreModelSwitch`, `PostModelSwitch`, `PermissionRequest`, `PermissionDenied`, `Setup`, `TeammateIdle`, `TaskCreated`, `TaskCompleted`, `Elicitation`, `ElicitationResult`, `ConfigChange`, `WorktreeCreate`, `WorktreeRemove`, `InstructionsLoaded`, `CwdChanged`, `FileChanged`, `DirectoryAdded`, `MessageDisplay`, `PreSkillShellCommand`. Hook doc: https://code.claude.com/docs/en/agent-sdk/hooks.

For the kanban: `SubagentStart` / `SubagentStop` mark a card's agent as running or finished, `PostToolUse` on `Edit`/`Write` records touched files per card, and `Stop` can block "done" until a check passes (best practices: a `Stop` hook that exits with code 2 sends Claude back to work, https://code.claude.com/docs/en/best-practices).

### 1.5 Custom tools, sessions, streaming, cost

- **In-process MCP tools:** `tool(name, description, zodShape, handler, extras?)` and `createSdkMcpServer({ name, version, tools })`. Pass the server in `mcpServers`. Tool names become `mcp__<server>__<tool>`. Handlers return `{ content, structuredContent?, isError? }`. Annotations such as `readOnlyHint` let Claude call read-only tools in parallel. Tool search defers MCP tool schemas by default; `alwaysLoad: true` keeps them in the prompt. Doc: https://code.claude.com/docs/en/agent-sdk/custom-tools.
- **Sessions:** `continue: true` resumes the latest session in `cwd`; `resume: <id>` resumes a specific one; `resume + forkSession: true` branches. Transcripts live in `~/.claude/projects/<encoded-cwd>/<session-id>.jsonl` (or under `CLAUDE_CONFIG_DIR`). Helper functions: `listSessions()`, `getSessionMessages()`, `getSessionInfo()`, `renameSession()`, `tagSession()`, `archiveSession()`, `forkSession()`, `deleteSession()`. Sessions persist the conversation, not files; use `enableFileCheckpointing` + `rewindFiles()` for file undo. Doc: https://code.claude.com/docs/en/agent-sdk/sessions.
- **Streaming messages:** `SDKMessage` is a union. The ones Urus needs: `SDKSystemMessage` (subtype `init`, carries `session_id`, tools, model), `SDKAssistantMessage`, `SDKUserMessage`, `SDKPartialAssistantMessage` (with `includePartialMessages`), `SDKResultMessage` (`SDKResultSuccess | SDKResultError`), `SDKTaskStartedMessage`, `SDKTaskProgressMessage`, `SDKTaskUpdatedMessage`, `SDKTaskNotificationMessage` (background subagents), `SDKStatusMessage`, `SDKRateLimitEvent`, `SDKPermissionDeniedMessage`, `SDKToolProgressMessage`.
- **Interrupt / abort:** `query.interrupt()` stops the current turn; `abortController.abort()` ends the process; `stopTask(taskId)` stops one background subagent.
- **Cost:** every result message has `total_cost_usd`, `usage`, `modelUsage: Record<string, ModelUsage>`, `num_turns`, `duration_ms`. On a subscription, `SDKRateLimitEvent` reports plan limits. `maxBudgetUsd` stops the run with subtype `error_max_budget_usd`.

### 1.6 Authentication and terms (verified)

What the code does:

- `ApiKeySource` in `sdk.d.ts` lists `'ANTHROPIC_API_KEY' | 'apiKeyHelper' | '/login managed key' | 'none' ...`, and documents `'none'` as "no API key in use - e.g. claude.ai OAuth login". `AccountInfo` has `subscriptionType`, and the usage response documents `subscription_type` as `'pro' | 'max' | 'team' | 'enterprise'`. So the bundled binary accepts a stored claude.ai login, `ANTHROPIC_API_KEY`, or `CLAUDE_CODE_OAUTH_TOKEN`, and it reads `~/.claude` like the CLI. I did not run a paid query to prove it end to end.

What the terms say:

- SDK overview: "Unless previously approved, Anthropic does not allow third party developers to offer claude.ai login or rate limits for their products, including agents built on the Claude Agent SDK. Use the API key authentication methods described in the Quickstart instead." ([overview](https://code.claude.com/docs/en/agent-sdk/overview))
- Legal and compliance page ([link](https://code.claude.com/docs/en/legal-and-compliance)): OAuth "is intended exclusively for purchasers of Claude Free, Pro, Max, Ultra, Team, and Enterprise subscription plans and is designed to support ordinary use of Claude Code and other native Anthropic applications." Developers building products "should use API key authentication". Developers "may not collect, store, or intermediate Claude.ai credentials or session tokens". The same page also says plan limits "assume ordinary, individual usage of Claude Code and the Agent SDK", and the rules do not prevent "an end user from signing in to the unmodified Claude Code binary with their own Claude subscription".
- SDK use is governed by the Commercial Terms. Branding: do not call the product "Claude Code"; "Claude Agent" or "Powered by Claude" is allowed.

Reading for Urus (my interpretation, not legal advice): Urus is a personal tool with one user who is also the developer. The terms target apps that offer claude.ai login to other users or route their usage. Running the unmodified binary on your own login, signed in through Anthropic's own `/login` flow, for your own individual use, is the closest fit to "ordinary, individual usage". It is still a gray area, because the overview tells SDK developers to use API keys. Recommendation:

1. Never build a login screen, never read `~/.claude/.credentials.json`, never pass tokens around. Let the binary find its own credentials.
2. In Settings, offer "Use my Claude Code login (personal use only)" and "Use an API key" (stored with Electron `safeStorage`, passed as `env.ANTHROPIC_API_KEY`). Show which one is active using `accountInfo()` / the `apiKeySource` field of the `init` message.
3. If Urus is ever shared or distributed, switch to API key only. If in doubt, ask Anthropic sales, as the legal page suggests.

---

## 2. How people structure multi-agent teams in 2026

### 2.1 Orchestrator-worker is the default

Anthropic's research system uses a lead agent that plans and spawns parallel subagents, then synthesizes. Lessons: each subagent needs an objective, an output format, tool guidance and clear boundaries; vague delegation caused duplicated work; early versions spawned 50 subagents for simple queries. Multi-agent runs used about 15x the tokens of a chat ([Anthropic engineering, 2025](https://www.anthropic.com/engineering/multi-agent-research-system)).

Anthropic's June 2026 post on dynamic workflows names six patterns: classify-and-act, fan-out-and-synthesize, adversarial verification, generate-and-filter, tournament, loop until done. It names three single-context failure modes that subagents address: "agentic laziness" (stops at 35 of 50 items), self-preferential bias (grading its own work), and goal drift through repeated compaction. It recommends explicit token budgets and routing work to Sonnet or Opus by complexity ([claude.dev blog](https://claude.dev/blog/a-harness-for-every-task-dynamic-workflows-in-claude-code/)). The SDK exposes this as the `Workflow` tool (TypeScript SDK 0.3.149 or later).

### 2.2 Claude Code subagents vs agent teams

From https://code.claude.com/docs/en/agent-teams:

- Subagents report back to the caller; lower token cost.
- Agent teams: a lead plus teammates, a shared task list (states pending, in progress, completed; dependencies show as blocked; file locking for claiming), and mailboxes in `~/.claude/teams/{team}/inboxes/`. Tasks live in `~/.claude/tasks/{team}/`. Hooks `TeammateIdle`, `TaskCreated`, `TaskCompleted` act as quality gates.
- Advice: 3 to 5 teammates, 5 to 6 tasks per teammate, each teammate owns different files, start with research and review.
- **Critical for Urus:** "In non-interactive mode with the -p flag, including Agent SDK sessions, Claude doesn't spawn teammates." Agent teams are also experimental, one team per session, no nesting, no resume for in-process teammates. Urus should copy the ideas (task list, states, dependencies, idle notifications), not depend on the feature.

### 2.3 Role rosters and model tiering

Common roster: planner/architect, implementer, reviewer (read-only), tester/verifier, researcher, UX reviewer, docs writer. Best practice from Anthropic: a reviewer agent is "one short file" with `tools: Read, Grep, Glob`, so the limit is enforced by the harness, not by the prompt; use `model: haiku` for simple jobs like finding importers ([best practices](https://code.claude.com/docs/en/best-practices)). The same page warns: "Handing the same task to a subagent doesn't make the answer any better. A fresh reviewer does help."

Tiering that works: Opus plans and verifies, Sonnet implements, Haiku does lookups and summaries. Current prices per million tokens (input/output): Opus 5.5 $4/$20, Sonnet 5.5 $2/$10, Haiku 5.5 $0.10/$0.50 (Claude API pricing as of 2026-11). Before building a cascade, test one strong model at lower effort; caches are per model, so a cascade loses cache reuse.

### 2.4 Parallel worktrees

Each parallel writer gets its own git worktree. Claude Code supports `claude -w <name>`, `.worktreeinclude` to copy gitignored files, and auto-cleanup ([best practices](https://code.claude.com/docs/en/best-practices)). GitHub's mission-control guide lists "parallel tasks touching the same files" as a top pitfall ([GitHub blog, Dec 2025](https://blog.github.com/ai-and-ml/github-copilot/how-to-orchestrate-agents-using-mission-control/)).

### 2.5 Spec-driven development

GitHub Spec Kit made spec, plan, tasks, implement the common pipeline (`/specify`, `/plan`, `/tasks`, plus a `constitution.md`) and supports Claude Code ([Spec Kit](https://github.github.com/spec-kit/), [GitHub blog](https://github.blog/ai-and-ml/github-copilot/spec-driven-development-with-ai-get-started-with-a-new-open-source-toolkit/)). Urus already follows this shape in `docs/superpowers/specs` and `docs/superpowers/plans`. Anthropic's advice: review the diff against the spec with a fresh subagent, and say "skip style", because "a reviewer that's asked to find problems will always find something".

### 2.6 Skills vs agents vs commands vs CLAUDE.md vs hooks

| Thing | What it is | When |
|---|---|---|
| `CLAUDE.md` | Always-loaded notes | Only what Claude cannot learn from the code: test commands, traps, decisions. Keep it short. |
| Skill (`.claude/skills/<name>/SKILL.md`) | Procedure loaded on demand | Repeatable how-tos. `disable-model-invocation: true` for side-effect workflows run only by the human. |
| Command | A skill the human types as `/name` | Same as above. |
| Agent (`.claude/agents/<name>.md`) | A role with its own prompt, tools, model | A "mold" in Urus. |
| Hook / deny rule | Enforced by the harness | Rules that cannot have exceptions. |
| Agent memory (`memory:` field) | Per-agent notes under `.claude/agent-memory/` | Long-lived role knowledge. |

Anthropic's split: prompt, `CLAUDE.md` and skills are non-deterministic; hooks, deny rules and tests are deterministic. "If you keep adding emphasis to a CLAUDE.md line and Claude still misses it, that's a sign the line belongs in a hook" ([best practices](https://code.claude.com/docs/en/best-practices)).

### 2.7 What fails

- **Cost blow-ups.** Teams scale tokens linearly with teammates; runaway spawning loops. Fix: `maxBudgetUsd`, depth and concurrency env caps, a visible meter.
- **Context loss at hand-off.** Subagents get only the prompt string, not the parent history (subagents doc). Fix: hand-off documents (the card body, the spec path).
- **Agents stepping on each other.** Same-file edits overwrite each other. Fix: worktree per writer card, or file ownership per card.
- **Unverified "done".** Agent teams doc: "teammates sometimes fail to mark tasks as completed" and "the lead can stop early". Practitioner write-ups warn that partial results presented as complete are worse than "I didn't finish" ([dev.to postmortem](https://dev.to/dibi8/multi-agent-pipeline-postmortem-5-ways-subagent-orchestration-goes-wrong-2026-i0e)). Fix: a card reaches Done only with evidence (command plus output) and a separate verifier.
- **Is multi-agent worth it?** Secondary sources cite studies where multi-agent setups did worse on sequential tasks, and a preprint arguing single agents match them at equal token budgets ([summary](https://dev.to/crabtalk/why-multi-agent-workflows-fail-in-production-5d2a)). I did not verify these against the primary papers. Consistent advice: go multi-agent for parallel independent work or independent review, not by default.

---

## 3. Benchmarks: agent kanbans and lobbies

| Product | What it shows | How the human steers | Good | Avoid |
|---|---|---|---|---|
| **Claude Code agent view** (`claude agents`, research preview) [doc](https://code.claude.com/docs/en/agent-view) | One list of background sessions grouped Pinned / Ready for review / Needs input / Working / Completed. Row: state icon, name, one-line summary by a Haiku-class model, age, PR label. States: Working, Needs input, Idle, Completed, Failed, Stopped. | Dispatch from bottom input (`@repo`, `@agent`), peek (`Space`) and reply without attaching, attach (`Enter`), stop, pin, rename, group by folder. Notifications on needs-input, finish, fail. | "Needs input" as the top signal; peek-and-reply; summaries written by a cheap model. | Terminal only; not a board. |
| **Claude Code agent teams** [doc](https://code.claude.com/docs/en/agent-teams) | Agent panel under the prompt; `Ctrl+T` task list with pending / in progress / completed / blocked. | Talk to lead or any teammate; stop a teammate; hooks gate task creation and completion. | Task dependencies, file-locked claiming, idle notifications carry the final answer. | Experimental; not available in SDK sessions; task status can lag. |
| **Vibe Kanban** (BloopAI) [repo](https://github.com/BloopAI/vibe-kanban) | Kanban of issues; each card runs a coding agent (Claude Code, Codex, Gemini CLI, Amp) in its own workspace with branch, terminal and dev server; diff review in the same UI. Exposes an MCP server so agents can create and move cards. | Inline comments on the diff sent back to the agent; PR with AI description. | Board-first; card = isolated workspace; MCP board. | Company shut down 2026-04-10 (per [Nimbalyst survey](https://nimbalyst.com/blog/best-agent-management-tools-2026/)); README says "sunsetting". Community-maintained now. |
| **Nimbalyst** (formerly Crystal) [survey](https://nimbalyst.com/blog/best-agent-management-tools-2026/) | Kanban with workstreams, sessions linked to files, visual editors, diff review; optional worktree per session; Windows, macOS, Linux, iOS. | Review and resume from desktop or phone. | Closest to Urus's idea (files + sessions + board). | Vendor's own description; broad scope. |
| **Conductor** [site](https://www.conductor.build/docs) | Mac app: sidebar of workspaces, each a git worktree with chat, terminal, diff, checks, PR. Uses the user's Claude Code login. | Chat per workspace; review diff; create PR; archive. | Fast worktree setup; strong diff and PR flow. | Mac only; November 2026: joining Meta, cloud shutting down (per Nimbalyst survey). No board. |
| **Claude Squad** [README](https://raw.githubusercontent.com/smtg-ai/claude-squad/main/README.md) | tmux TUI listing agent sessions, each in a worktree. | Attach to a pane; agents keep running after you quit. | Simple, free (AGPL-3.0). | Needs tmux; weak on Windows; little overview. |
| **Sculptor** (Imbue) [site](https://imbue.com/sculptor/) | Desktop app, one container per agent; Pairing Mode; merge review. | Approve merges. | Strong isolation; merge only after approval. | Research preview; Mac/Linux only. |
| **GitHub Agent HQ / mission control** [blog](https://blog.github.com/ai-and-ml/github-copilot/how-to-orchestrate-agents-using-mission-control/) | Per task: status, rationale, real-time session logs, resulting PR; launch several agents from one prompt box. | Pause, refine, restart; steer early. Review order: session log, files changed, checks. | "Steer early" and a fixed review order. | Cloud/enterprise; tied to GitHub. |
| **Cursor Agents Window** (3.0, 2026-04-02) [help](https://cursor.com/help/ai-features/multi-agent) | Many agents across repos, local, worktree, cloud or SSH; "Build in Parallel" runs independent plan steps as async subagents. | Promote a branch to the foreground. | Plan steps become parallel work automatically. | Forum reports of crashes with 4 to 5 worktrees; review burden. |
| **Linear coding sessions** [doc](https://linear.app/docs/coding-sessions.md) | Delegate an issue; a Claude Code or Codex session drafts a PR and attaches the diff to the issue. | Teammates follow progress, add context, steer, review in the issue. | The issue is the unit of work; the agent lives on the card. | Paid, cloud, team-oriented. |
| **Factory Mission Control** [docs](https://docs.factory.ai/jp/web/missions) | Real-time view of multi-agent missions; token usage including subagents. | Pause the orchestrator, ask it to re-plan, resume. | Pause and re-plan button; cost on screen. | Commercial. |
| **Devin** [release notes](https://docs.devin.ai/release-notes/2026) | Sessions page with filters, subscribed sessions in sidebar, consumption dashboard. | Chat with a session; links in PRs. | Spend dashboard. | Cloud only. |

Patterns to copy: the card is the unit of work and owns its session; a "Needs you" lane at the top; one-line summaries by a cheap model; peek-and-reply without opening the full chat; diff plus evidence on the card; pause and re-plan; spend visible per card and per project.

Patterns to avoid: board columns nobody updates (task status lag); many parallel writers on one folder; "done" without evidence; a board that only the agent can move.

---

## 4. Project folder structure

Proposed layout for `~/urus-projects/<project>/` (one git repo per project):

```
<project>/
  CLAUDE.md                 # short: how to run, test, build; traps; decisions
  .claude/
    settings.json           # permissions allow/deny, hooks (Stop: run tests)
    agents/                 # project molds: planner.md, implementer.md, reviewer.md ...
    skills/                 # project procedures (release, deploy, seed-db)
    agent-memory/           # written by agents that set memory: project
  docs/
    brief.md                # what and why, in the owner's words
    specs/                  # YYYY-MM-DD-<topic>.md
    plans/                  # YYYY-MM-DD-<topic>.md (task list derived from spec)
    decisions/              # short ADR-style notes
  .urus/
    project.json            # shelf, color, pinned, last opened
    board.json              # kanban cards (or board.sqlite)
    sessions.json           # Urus session id -> SDK session id, title, card id
  .worktreeinclude          # gitignored files to copy into worktrees
  .gitignore                # includes .urus/sessions.json? (see below)
```

Notes:

- Keep the kanban in the repo (`.urus/board.json`) so the project's state travels with it and git history shows progress. Keep machine-specific data (SDK session IDs) in `.urus/` but gitignored, because transcripts live in `~/.claude/projects/` on this machine only.
- User-wide molds go in `~/.claude/agents/` (already loaded by the SDK when `settingSources` includes `'user'`). Project molds in `.claude/agents/` override them by name.
- One git repo per project; agents commit on branches or worktrees; the human merges.
- Human in the loop: `CLAUDE.md` lists the check command; a `Stop` hook runs it; the reviewer mold is read-only; merges and destructive commands always ask.

---

## 5. Recommendations for Urus

### 5.1 Information architecture

1. **Projects home.** Shelves (user-named groups such as "Active", "Paused", "Ideas"). Each card shows name, last activity, a one-line "where I left off" (generated by Haiku from the last session and board), counts of cards in Doing / Needs you, and spend this week. This answers "I lost track of my projects".
2. **Project window** (one Electron `BrowserWindow` per project, `cwd` = project folder). Tabs: Editor, Databases, Sessions.
3. **Sessions tab.** Left: list of chats (each is one SDK session; title, linked card, state badge). Center: chat. Sub-tabs:
   - **Agents**: the roster of molds. Reads `~/.claude/agents/*.md` and `.claude/agents/*.md` (and `query.supportedAgents()` to see what the SDK actually loaded). Each mold shows description, model, tools, and a toggle "orchestrator may use". "New mold" writes a markdown file with frontmatter. The orchestrator can propose a new mold; the human approves before the file is written.
   - **Kanban**: the lobby. Columns below.

### 5.2 Card states

`Inbox` (idea, not planned) -> `Ready` (has acceptance criteria) -> `Doing` (an agent is assigned and running) -> `Needs you` (question, permission, or plan to approve) -> `Review` (agent claims done; evidence attached; verifier ran) -> `Done` (human accepted). Plus `Blocked` (dependency) and `Failed`.

`Needs you` is the most important column; show its count in the window title and project card, like `claude agents` does.

### 5.3 How the orchestrator drives the board

Give the orchestrator session an in-process MCP server, for example `urus_board`, built with `createSdkMcpServer`:

- `board_list(filter?)` (readOnlyHint)
- `card_create({ title, goal, acceptance[], files?, dependsOn?, suggestedAgent, model })`
- `card_update({ id, status?, note?, evidence? })`
- `card_assign({ id, agent })`
- `card_request_review({ id, evidence: { command, output } })`
- `agent_propose({ name, description, tools, model, prompt })` with `permission_policy: "always_ask"`

Flow:

1. The user chats with the orchestrator (Opus, `effort: 'high'`, `permissionMode: 'plan'` at first). It reads the brief or spec and calls `card_create` for each unit of work. The human sees cards appear in `Inbox` and moves them to `Ready` (or clicks "approve plan").
2. For a `Ready` card, Urus (not the model) starts the work: either the orchestrator calls the `Agent` tool with the card's mold, or Urus opens a separate worker `query()` with `agent: <mold>`, `cwd` = a worktree for that card, `maxBudgetUsd` per card. Separate worker sessions are easier to show, stop, resume and cost-track per card. Recommended for v1: one worker session per card.
3. Hooks keep the board honest: `SubagentStart`/`SubagentStop` and `SDKTaskStartedMessage`/`SDKTaskNotificationMessage` update the card's live status; `PostToolUse` on `Edit|Write` appends touched files; `canUseTool` and `AskUserQuestion` move the card to `Needs you`; result messages add `total_cost_usd` to the card.
4. A card leaves `Doing` only through `card_request_review` with evidence. Urus then runs the read-only reviewer mold (Sonnet) against the card's acceptance criteria and diff, skipping style. Pass goes to `Review`; fail goes back to `Doing` with the findings.
5. The human opens `Review`, sees diff, evidence and reviewer notes, and clicks Accept (merge worktree branch) or Send back.

Linkage, stored in `.urus/board.json` and `.urus/sessions.json`:

```
card { id, title, goal, acceptance[], status, agent, model, sessionId?, worktree?, branch?,
       files[], evidence[], costUsd, createdBy: "human"|"orchestrator", history[] }
session { urusId, sdkSessionId, kind: "orchestrator"|"worker"|"chat", cardId?, title }
```

### 5.4 What the human sees and approves

- Approves: plan (cards created by the orchestrator), any new mold, any tool call outside the allow list (via `canUseTool`), merges, and spend above a per-project cap.
- Sees: Needs-you count, per-card live one-liner, per-card cost, per-project weekly cost, last evidence.
- Never hidden: which login is in use (subscription or API key).

### 5.5 Minimal first version (v1)

1. SDK wiring in main process: one `query()` per chat in streaming input mode; `cwd` = project; `settingSources: ['user','project','local']`; `canUseTool` -> renderer dialog; `interrupt()`; cost on each result. Resume with `resume`.
2. Sessions list per project (titles via `renameSession`).
3. Agents tab read-only: list molds from both folders; create a mold from a form (writes `.md`).
4. Kanban with five columns (Inbox, Doing, Needs you, Review, Done) stored in `.urus/board.json`; `urus_board` MCP tools for the orchestrator; manual drag for the human.
5. One worker per card, sequential (no parallel writers yet), same folder, `maxBudgetUsd` per card, depth cap 1.
6. Projects home with shelves and the "where I left off" line.

Later (v2+): worktree per card and parallel workers; reviewer gate automated; dependencies and `Blocked`; tournament or "best of N" for hard cards; agent memory; `Workflow` tool for large fan-outs; weekly digest per project; phone notifications.

### 5.6 Risks and open questions

- **Auth gray area** (section 1.6). Decide: default to subscription login for personal use, or API key only.
- **Package size and asar:** about 400 MB binary must be unpacked; or rely on the user's installed CLI and accept version drift.
- **Memory and processes:** each live session is a child process (about 250 MB). Cap concurrent sessions (for example 4) and close idle ones; resume on demand.
- **Cost:** Opus 5 delegates readily; set `maxBudgetUsd`, `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`, `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`. Subscription users hit plan limits instead; show `SDKRateLimitEvent`.
- **User skills and hooks in `~/.claude` load into Urus sessions** when `settingSources` includes `'user'`. This is what the owner wants, but a global hook (for example the ones that rewrite Bash commands) will also run inside Urus. Offer a per-project toggle.
- **Board drift:** model-updated status lags. Make Urus, not the model, own transitions driven by events (start, stop, permission, result); the model only proposes.
- **Windows specifics:** no tmux; worktrees on Windows need long-path support; the SDK's Bash tool uses Git Bash or PowerShell.
- **API churn:** the SDK is 0.x and changes weekly (0.3.334 on 2026-12-01). Pin the version and read the [changelog](https://github.com/anthropics/claude-agent-sdk-typescript/blob/main/CHANGELOG.md) before upgrading.
- **Open questions for the owner:** Should the kanban be per project only, or also a cross-project "all my Doing cards" view on the home screen? Should cards map to commits or branches? How much autonomy by default (plan mode first, or acceptEdits inside worktrees)?

---

## Sources

- Agent SDK overview: https://code.claude.com/docs/en/agent-sdk/overview
- TypeScript reference: https://code.claude.com/docs/en/agent-sdk/typescript
- Subagents in the SDK: https://code.claude.com/docs/en/agent-sdk/subagents
- Permissions: https://code.claude.com/docs/en/agent-sdk/permissions
- Custom tools: https://code.claude.com/docs/en/agent-sdk/custom-tools
- Sessions: https://code.claude.com/docs/en/agent-sdk/sessions
- Hooks: https://code.claude.com/docs/en/agent-sdk/hooks
- Legal and compliance: https://code.claude.com/docs/en/legal-and-compliance
- Agent teams: https://code.claude.com/docs/en/agent-teams
- Agent view: https://code.claude.com/docs/en/agent-view
- Best practices: https://code.claude.com/docs/en/best-practices
- npm package: https://www.npmjs.com/package/@anthropic-ai/claude-agent-sdk (verified 0.3.334 locally)
- Anthropic, multi-agent research system: https://www.anthropic.com/engineering/multi-agent-research-system
- Anthropic, dynamic workflows: https://claude.dev/blog/a-harness-for-every-task-dynamic-workflows-in-claude-code/
- GitHub mission control guide: https://blog.github.com/ai-and-ml/github-copilot/how-to-orchestrate-agents-using-mission-control/
- GitHub Spec Kit: https://github.github.com/spec-kit/
- Nimbalyst survey of agent managers (2026, vendor-written): https://nimbalyst.com/blog/best-agent-management-tools-2026/
- Vibe Kanban: https://github.com/BloopAI/vibe-kanban
- Conductor docs: https://www.conductor.build/docs
- Claude Squad: https://raw.githubusercontent.com/smtg-ai/claude-squad/main/README.md
- Sculptor: https://imbue.com/sculptor/
- Cursor multi-agent: https://cursor.com/help/ai-features/multi-agent
- Linear coding sessions: https://linear.app/docs/coding-sessions.md
- Factory missions: https://docs.factory.ai/jp/web/missions
- Devin release notes: https://docs.devin.ai/release-notes/2026
- Multi-agent failure write-ups: https://dev.to/dibi8/multi-agent-pipeline-postmortem-5-ways-subagent-orchestration-goes-wrong-2026-i0e , https://dev.to/crabtalk/why-multi-agent-workflows-fail-in-production-5d2a
