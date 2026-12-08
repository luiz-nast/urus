# Visualizing a product while AI agents build it, and keeping a living map of its features (2024-2026)

Context from the brief: Urus is a Windows Electron desktop app. AI agents implement tasks in git worktrees and branches. The user says there is no standard way to see what was done and that a kanban has too many scenarios. Urus already has a Playwright/puppeteer harness that screenshots every screen. Context from the user's memory: he likes the Urus agents and the interview flow, finds the interface confusing, and misses a standard way to see what has been done.

## 1. Feature and story maps: how light can they be, and can they be generated automatically?

### Takeaway
A Patton-style story map is just a 2-D grid. Across the top is a "backbone" of user activities in order, under each are the stories for that activity, and horizontal lines mark releases. A one-page markdown table or a single screen holds it. Impact mapping sits one level higher (goal → actors → impacts → deliverables) and is about why a feature exists. It suits occasional strategy work, not day-to-day tracking. I found no reliable tool that generates a story map from code or commits.

### Cited Findings
- In Patton's story map, the users' main activities (e.g., "Create purchase order for vendor", "Sell items") are written on cards and laid out left to right in the order they happen. Patton calls this row "the backbone". — [InfoQ, "Story map" (2009)](https://www.infoq.com/news/2009/03/story-map)
- Under each activity, the related user stories are stacked by priority: "Now the backbone has grown ribs." — [InfoQ](https://www.infoq.com/news/2009/03/story-map)
- Releases are horizontal lines across the map: "several releases can be planned this way, dividing the map into horizontal 'swim lanes'." — [InfoQ](https://www.infoq.com/news/2009/03/story-map)
- "The product backlog is essentially one-dimensional", while "a story map is two-dimensional". It shows priority and also how stories relate to each other and to user goals. A story map "isn't necessarily a replacement for a product backlog." — [InfoQ](https://www.infoq.com/news/2009/03/story-map)
- Impact mapping is a strategic planning technique. It links deliverables to the impacts they should produce and makes assumptions visible: (1) a deliverable will change an actor's behaviour, and (2) that change will serve the objective. "An impact map clearly shows the impacts that technical deliverables are supposed to produce, from a business perspective." On speed, the only figure given is one client anecdote: "months... in just two days." — [impactmapping.org/about](https://www.impactmapping.org/about.html)
- Agent-skill packages for user story mapping already exist for Claude Code, so an agent can be prompted to draft or update a map. I saw these only as search hits and did not inspect their quality. — [skills.sh: melodic-software/claude-code-plugins user-story-mapping](https://skills.sh/melodic-software/claude-code-plugins/user-story-mapping); [tessl: deanpeters Product-Manager-Skills user-story-mapping-workshop](https://tessl.io/registry/skills/github/deanpeters/Product-Manager-Skills/user-story-mapping-workshop)

### Inferences
- Lowest-effort version for a solo developer (about 15 minutes, then 1 minute per task): a `FEATURES.md` or `story-map.md` in the repo. Columns are the backbone activities. For Urus these might be "Set up project → Interview → Plan → Agents build → Review → Ship". Cells list features with a status emoji and a link to the latest screenshot. The agent that finishes a task updates its cell as part of its definition of done. This gives the "living map" without a separate tool.
- A story map fixes the "kanban has too many scenarios" complaint. A kanban organizes by workflow state (todo, doing, done) and multiplies cards. A story map organizes by what the user does with the product, so it answers "what does the product do now?" rather than "what is every agent doing?".
- Use impact mapping only when deciding what to build next (for example, the Token Meter and accounts integration). It is not a tracking view.

### Gaps
- I found no tool that generates a Patton-style story map from a codebase or a commit history. This would have to be built, for example by having an agent cluster commits and PR titles into backbone activities. That is my inference, not a sourced capability.
- I could not open Jeff Patton's own site or book in this session. The story-map details above come from the InfoQ write-up.
- I did not open an original source on the "walking skeleton" concept.

## 2. Living documentation, specification by example, BDD/Gherkin, ADRs, changelogs

### Takeaway
"Living documentation" (Adzic, later Martraire) means documentation that stays true because it is checked against the code. BDD scenarios are the standard example: a failing test exposes a stale doc. Tools like Serenity BDD turn the scenario folder tree into a feature catalogue marked passing, failing or pending. That is the closest off-the-shelf answer to "which features exist, and which actually work". keepachangelog is the lowest-effort human-readable "what changed" record.

### Cited Findings
- Gojko Adzic introduced the term "living documentation" in *Specification by Example*. It means a reliable, accessible source of knowledge about the system, built from validated specifications. — [Peter Hilton, "Living documentation principles"](https://hilton.org.uk/blog/living-documentation-principles)
- Martraire's four principles:
  - **Collaborative**: input from business, development and testing roles.
  - **Insightful**: a precise structure that exposes uncertainty and complexity.
  - **Reliable**: automated checks and manual reconciliation keep it consistent with the implementation.
  - **Low-effort**: built on test scenarios, assuming the work of discussing concrete examples is already being done.

  Hilton adds a fifth, **feasible**: the value has to justify the cost. — [Hilton](https://hilton.org.uk/blog/living-documentation-principles)
- BDD (structured English scenarios run by automated test tools) is the canonical case. Fixing failing tests keeps the docs current. Hilton says BDD meets all four principles "by construction." — [Hilton](https://hilton.org.uk/blog/living-documentation-principles)
- Serenity BDD living documentation:
  - For Cucumber, "the requirements hierarchy is implemented as a nested directory structure", with feature files at the bottom.
  - Each requirement line has an icon showing the overall test result. Requirements with no implemented tests appear as pending.
  - It "describes what the application should do before a feature is implemented (in the form of pending scenarios)."
  - A "functional coverage" view breaks down results for each child requirement.

  — [Serenity BDD docs: Living Documentation](https://serenity-bdd.github.io/docs/reporting/living_documentation)
- Other living-doc generators for Gherkin: Pickles (for SpecFlow/.NET feature files), featurebook (npm), and SmartBear's Living Documentation plugin for Jira. I saw these as search hits only and did not evaluate them. — [Pickles on GitHub](https://github.com/picklesdoc/pickles); [featurebook on npm](https://www.npmjs.com/featurebook); [SmartBear](https://smartbear.com/living-documentation/)
- Keep a Changelog: "Changelogs are *for humans*, not machines". Each version gets an entry, latest first, with a date. Change types are Added, Changed, Deprecated, Removed, Fixed and Security. "Keep an `Unreleased` section at the top to track upcoming changes." — [keepachangelog.com 1.1.0](https://keepachangelog.com/en/1.1.0/)

### Inferences
- For Urus, a cheap hybrid: each agent task produces (a) one or two Gherkin-style sentences in plain Portuguese ("Dado... Quando... Então...") stored per feature folder, and (b) one line under `## [Unreleased] / Added` in `CHANGELOG.md`. The folder tree of feature files then doubles as the feature map, which mirrors Serenity's directory-based hierarchy. Executable step definitions can come later.
- Full BDD with executable Gherkin is medium-to-high effort for a solo developer. A middle path is "Gherkin as readable spec only, plus Playwright tests named after the scenarios". The pass/fail status still shows which features really work.
- A visual changelog is the natural extension: each `Added` line links to the screenshot your harness already captured.

### Gaps
- I did not fetch a primary ADR source (Michael Nygard's "Documenting Architecture Decisions" or adr.github.io). ADRs record why architecture decisions were made, so they are probably secondary for "see what the product does".
- I found no specific source on "visual changelog / release notes with screenshots" practices or tools.
- I did not open Adzic's book pages directly. The Adzic attribution comes via Hilton.

## 3. Visual verification: Storybook/Chromatic, visual regression, preview deployments, agent screenshots and videos

### Takeaway
By 2025-2026 the major coding agents had converged on "show, don't tell". Agents now attach screenshots, before/after pairs, browser recordings or short videos to their PRs or artifacts:
- GitHub Copilot coding agent (via Playwright MCP)
- OpenAI Codex (Capture plugin)
- Google Antigravity (walkthroughs and browser recordings)
- Devin (session recordings, annotated design mode)

For an Electron app, Vercel/Netlify previews do not apply directly. The equivalent is Playwright's Electron support (experimental) plus committed screenshot baselines per branch.

### Cited Findings
- **GitHub Copilot coding agent** (changelog dated 2025-07-02): "now has access to a web browser out of the box, powered by the Playwright MCP server... This allows Copilot to reproduce bugs and validate its work... Copilot can even share screenshots of what it has done in its pull request." — [GitHub changelog](https://github.blog/changelog/2025-07-02-copilot-coding-agent-now-has-its-own-web-browser/)
- **The "visual-pr" plugin** (awesome-copilot) lets an agent "Capture, annotate, and embed screenshots and animated GIF demos in pull request descriptions". It uses Playwright-based UI capture, PIL image annotations and screen recording with variable timing. — [awesome-copilot: visual-pr](https://awesome-copilot.github.com/plugin/visual-pr/)
- **OpenAI Codex "Capture" plugin**:
  - Records a single screenshot, a before-and-after pair for layout changes, or a short video of an interaction. You can ask for highlighted spacing or captions.
  - Codex may offer a capture after it opens a PR with a visible change.
  - In settings you can opt in to automatic recording for eligible changes.
  - The capture stays local for review (crop or mask sensitive data) before it is attached to the GitHub PR or GitLab MR.

  — [OpenAI Help: Capturing screenshots and videos in Codex](https://help.openai.com/en/articles/20001731-capturing-screenshots-and-videos-in-codex)

  Coverage around 2026-12-08: [AlphaSignal](https://alphasignal.ai/news/openai-s-capture-plugin-turns-codex-sessions-into-pull-request-videos); [Sulat](https://news.sulat.com/2026/12/08/codex-capture/). The help page gave no absolute date, only "updated 15 hours ago".
- **Google Antigravity**: agents produce "artifacts" (implementation plans, code diffs, architecture diagrams, images, browser recordings) instead of raw logs. You can "play back browser recordings of the agent's UI actions". Feedback is "a core mechanism of the artifact workflow": the agent pauses at milestones and you leave inline comments. The docs sidebar also lists "Walkthrough" and "Visual screenshots" pages, which I did not read. — [Antigravity docs: Artifacts](https://www.antigravity.google/docs/artifacts)
- **Devin** release notes, Oct-Dec 2026:
  - Session recordings open on the video by default (Oct 26).
  - Devin can build HTML artifacts (reports, dashboards, tables, charts) and embed them in its message (Oct 26).
  - Design Mode (Nov 11): select an element and annotate the page image with boxes or pencil marks to send feedback.
  - Video can be pasted into chat (Nov 20).

  The release notes did not show Devin automatically attaching its own test videos to PRs. — [Devin release notes](https://docs.devin.ai/release-notes/overview)
- **Chromatic UI Review**:
  - Opening a PR and running a Chromatic build in CI starts the review.
  - The changeset (feature branch vs. main) is shown side by side.
  - Comments are "attached to the specific snapshot represented by the change."
  - A "UI Review" status check can be required before merging.

  — [Chromatic docs: UI Review](https://www.chromatic.com/docs/review/)
- **Playwright visual comparisons**:
  - `toHaveScreenshot` writes reference screenshots on the first run into `<test>.spec.ts-snapshots`. These should be committed.
  - Filenames include browser and platform (e.g., `-chromium-darwin.png`).
  - `npx playwright test --update-snapshots` refreshes them.
  - `maxDiffPixels` and `threshold` (0 to 1, default 0.2) control tolerance.
  - Because rendering varies by OS, the docs advise running "in the same environment where the baseline screenshots were generated."

  — [Playwright docs: Visual comparisons](https://playwright.dev/docs/test-snapshots)
- **Playwright Electron**:
  - "Playwright has **experimental** support for Electron automation" (v21+).
  - `const { _electron: electron } = require('playwright'); const app = await electron.launch({ args: ['main.js'] }); const window = await app.firstWindow(); await window.screenshot({ path: 'intro.png' });`
  - `electron.launch()` accepts `recordVideo: { dir }`. Videos are saved when the context closes.

  — [Playwright docs: Electron class](https://playwright.dev/docs/api/class-electron)
- **Vercel preview deployments**:
  - A preview is created for every push to a non-production branch and for every PR. Each gets a URL that typically appears in the PR comments.
  - There are two URL types: a branch-specific URL (always the latest on that branch) and a commit-specific URL.
  - The docs explicitly cover AI agents testing previews (Vercel MCP, Playwright with a shareable link, protection-bypass header).

  — [Vercel docs: Environments / Preview](https://vercel.com/docs/deployments/preview-deployments)

### Inferences
- For Urus, the high-value, low-effort move is to treat the existing screenshot harness as the agents' "Capture" step. When a task finishes in its worktree:
  1. Launch that worktree's Electron build with Playwright `_electron`.
  2. Capture the affected screens, plus an optional short `recordVideo` of the flow.
  3. Save them next to the task, e.g. `docs/shots/<feature>/<date>-<branch>.png`.
  4. Diff them against `main`'s screenshots to get a before/after pair.

  This copies what Codex, Copilot and Antigravity do, but locally and for free. Effort: low to medium (a few hours), since the harness exists.
- The "per-branch preview" equivalent for an Electron app is not a URL but a gallery of screenshots per branch/worktree, or a "launch this worktree" button inside Urus. Vercel-style previews only apply if Urus's renderer could also run as a web build.
- Use Playwright's `toHaveScreenshot` baselines, run on the same Windows machine, as a cheap regression signal. Pixel diffs on Windows vs. Linux CI will be noisy (Playwright warns about OS rendering differences).
- Storybook/Chromatic is valuable for component libraries but adds setup and a hosted service. For a solo Electron app, whole-screen screenshots from the existing harness likely give more "see the product" value per hour.

### Gaps
- I did not fetch Storybook's own docs, Chromatic or Percy pricing, or Netlify Deploy Previews docs, so free-tier limits are unverified.
- I did not find how Cursor, Claude Code or Copilot present screenshots in PRs beyond the Copilot changelog line. I have no structured comparison of PR-summary formats across agents.
- I found no source on "demo-driven development" as a named practice.
- Antigravity's "Walkthrough" page content was not retrieved, so I can't say exactly what a walkthrough contains.

## 4. Progress visualization: hill charts, burn-up, feature-level vs. task-level status

### Takeaway
Shape Up's hill chart is the best-sourced answer to "how far along is this feature?". It tracks certainty per scope (figuring it out → knows what to do → done) instead of counting tasks, because task lists grow as work is discovered. For agent-built features this maps well: "uphill" means the agent or plan is still exploring, and "downhill" means the plan is approved and it's just execution.

### Cited Findings
- **Uphill**: "The uphill phase is full of uncertainty, unknowns, and problem solving." **Downhill**: "The downhill phase is marked by certainty, confidence, seeing everything, and knowing what to do." — [Shape Up ch. 13, "Show Progress"](https://basecamp.com/shapeup/3.4-chapter-13)
- Task counts mislead. Tasks are discovered during the work, so to-do lists grow as progress is made, and a short list may mean "done" or just "not discovered yet". Estimates mislead because the same number carries different certainty. — [Shape Up ch. 13](https://basecamp.com/shapeup/3.4-chapter-13)
- Each scope (an independently finishable part of a project) is a colored dot on the hill. People who do the work drag the dots. Updates are logged, so comparing snapshots over time shows movement. "A dot that doesn't move is effectively a raised hand." A stuck scope may be too broad and should be split. Push the riskiest uphill work first. — [Shape Up ch. 13](https://basecamp.com/shapeup/3.4-chapter-13)
- Hill-chart tooling outside Basecamp exists. I saw a Linear integration ("hill charts curious lab") and a free web hill chart tool only as search hits and did not verify them. — [Linear integrations](https://linear.app/integrations/hill-charts-curious-lab); [simon-frey.com/hillchart](https://simon-frey.com/hillchart)

### Inferences
- For Urus, show feature-level status, not task-level status. One dot per feature room or scope on a hill is far less noisy than a kanban with many columns and cards. Agents' task lists can stay hidden, as Shape Up suggests, with only the hill position surfaced.
- The dot position can be set semi-automatically from agent state:
  - Interview or plan in progress → left side of uphill.
  - Plan approved → top of the hill.
  - Code merged with screenshots → downhill.
  - Visual check passed → bottom right (done).

  A dot that stops moving becomes an automatic "stuck" alert. This also fits the pixel-art "rooms" idea (each room shows its dot).
- Burn-up charts are better for "how much of the release is done" over time but need countable units. They are useful later, not as the main "understand features" view.

### Gaps
- I did not fetch a primary source on burn-up vs. burn-down charts. Any comparison here is my own reasoning, not sourced.
- I found no empirical study comparing which progress chart communicates feature completeness best. The evidence is practitioner argument (Basecamp).

## 5. A single "what was built" view: feature catalog, before/after, timeline, gallery

### Takeaway
No standard product does "feature catalog plus before/after screenshots plus timeline" for agent-built apps. The pieces exist separately:
- Agent artifacts and recordings (Antigravity, Codex Capture, Devin)
- Snapshot changesets per PR (Chromatic)
- Requirements trees with pass/pending status (Serenity)
- Human-readable changelogs (keepachangelog)

A solo developer can combine them into one page fed by files the agents already produce.

### Cited Findings
- Chromatic's changeset view (side-by-side branch vs. main, comments pinned to snapshots) is a working model of a per-PR before/after gallery. — [Chromatic UI Review](https://www.chromatic.com/docs/review/)
- Serenity's requirements tree with pass/fail/pending icons and functional coverage per child requirement is a working model of a feature catalog with status. — [Serenity BDD](https://serenity-bdd.github.io/docs/reporting/living_documentation)
- Antigravity frames agent output as reviewable "artifacts" (plans, recordings, screenshots) rather than logs. That is a model for the per-task card. — [Antigravity docs](https://www.antigravity.google/docs/artifacts)
- Codex Capture's before-and-after pair for layout changes is the per-change unit. — [OpenAI Help](https://help.openai.com/en/articles/20001731-capturing-screenshots-and-videos-in-codex)
- keepachangelog's `Unreleased` section and grouped change types give the timeline text. — [keepachangelog](https://keepachangelog.com/en/1.1.0/)

### Inferences (suggested design for Urus, all low to medium effort)
- **"Vitrine" (gallery) page**: one card per feature. Each card has:
  - The latest screenshot, plus a before/after toggle against `main`.
  - A one-line Gherkin "what it does".
  - A hill position.
  - Links to the branch or PR and to the video.

  Cards are grouped by backbone activity (story-map columns) and sorted by date (timeline). The data source is a folder per feature (`features/<name>/{spec.md, shots/, status.json}`) that the agents write at the end of each task. Urus renders it, and the files stay in git, so the doc is "living".
- **Definition of done for every agent task**:
  1. Screenshots from the harness.
  2. One changelog line.
  3. Update the feature's `spec.md` and hill status.

  This is what makes the view self-maintaining instead of something the user has to curate.
- Per the user's stated preference, start with the smallest piece (screenshot per task, stored per feature) and add the hill or Gherkin later. Each step stands on its own.

### Gaps
- I found no existing open-source "feature gallery with before/after screenshots for AI-agent-built apps" to point to. This appears to be an unfilled niche, but my search was limited (about 19 tool calls), so absence is not proven.
- I found no practitioner write-up measuring whether screenshot galleries actually improve a solo developer's understanding of agent output. The value is inferred from the convergence of agent vendors on screenshots and recordings.
