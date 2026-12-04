# Sessions, team A "Timeline first": UX spec

Source of truth for structure: `docs/superpowers/specs/2026-12-03-sessions-restructure.md` (fixed). Visual language: round-3 team A (tokens, kit, `av()` faces, `lamp()`, studio floor, shell). Every size below is for the 1440 x 900 frame; every colour, radius, type size and duration is a round-3 token by name. Items flagged **New pattern** need a token or kit part that round 3 does not have yet.

## 0. Direction and how it shows

The list is quiet. The story is the hero. A task is a vertical story you scroll: **Brief, Plan, Steps, Review, Learned**. Each chapter has the agent who did it (brain, builder, reviewer, brain) as a face on a spine, a one-line summary and a timestamp. Only the current chapter is open; the others fold to one line. The owner (a Vim user who does not read every line) can read the story top to bottom in plain words, or jump to the chapter that needs him.

Rules that carry across all screens:
1. **Nouns in the list, verbs in the queue.** Tasks has a Needs-you queue (things to do) above a status list (things that exist). A task waiting for the owner appears in both: in the queue as an action, in the list as a quiet row.
2. **One action home per Task view.** All decisions for a task live in one sticky ask bar at the bottom of the story column (64 px). Chapters show evidence and words, never buttons (except Peek, Show output, Add a check). The bar changes with the moment: Approve plan, nothing, Accept task, Send back.
3. **Exactly one filled primary (apricot-to-rose gradient) per view, chosen by data.** Tasks: the oldest queue item. Intake: the submit button. Task view: the ask bar action, or none while running. Studio: none. Memory: the first pending suggestion's Add line. Ask: Make this a task, replaced by Send while the composer has text. First-run: Start your first task. Interview: none (the focused chip is the action).
4. **Evidence is honest.** Every check shows command, result, time and number of attempts. A failed-then-passed check shows both attempts. Review always has a "Not covered" line. A step with no check wears "You are the test suite".
5. **Plain language first.** "What changed" and "Why" come before the diff. Names are file names only (`orders.ts`), never paths. Branches show as `urus/t-12`. The worktree is "its own workspace". No raw paths anywhere.
6. **Faces never carry colour alone.** Every face has ring, lamp, expression, motion and a text label (round-3 state table: idle, starting, working, waiting, done, failed, off). `capMotion()`: at most 2 animated faces per screen.
7. **Presence is said once per screen.** The top-bar company chip is the only global presence fact; Tasks rows carry the agent face of the task; the Studio floor is the only large cast. No presence strip on Tasks, Memory or Ask (fixes round-3 repetition).

Laws leaned on: Hick (3 intake modes, 4 chips), Miller (4 sub-tabs, 5 chapters, 6 list groups), Von Restorff (one primary), Zeigarnik and Goal-gradient (step pips, chapter progress), Peak-End (accept moment, hop on done), Tesler (checks detected, mode suggested, learned line drafted), Working memory (every chapter folds to a one-line summary), Postel (intake accepts rough input, the brain restructures), Flow (send back is a sheet, not a dialog).

## 1. Shell (all screens)

| Region | Size | Content |
|---|---|---|
| Top bar | 52 px | Urus mark; Home `Alt H`; project chip "Atlas API" with cast faces (24 px) and the Needs-you count; mode tabs Sessions, Editor, Databases; search or run `Ctrl K`; settings; theme |
| Frame | inset 12, `--r-lg`, `--s1` | Sub-tab row, then content |
| Sub-tab row | 52 px | Tasks (with Needs-you count), Studio, Memory, Ask. Right: "Spent $1.42 today" with meter, "Branch main" |
| Content | 1416 x 756, padding 24 (usable 1368 x 708) | Per screen |
| Status bar | 40 px | Left: one live line of the latest agent ("builder working T-13, step 2 of 3, 2:14, $0.31"). Middle: key hints of the focused region (which-key). Right: spend, login, Shortcuts |

Sub-tab keys: `g t`, `g s`, `g m`, `g a` (which-key popover after `g`, 500 ms). Roving tabindex on sub-tabs: one tab stop, `h` `l` or arrows move, Enter opens.

Global keys (one command list drives keys, the `?` sheet and the palette): `n` new task, `b` list or board, `/` filter, `j` `k` move, `Enter` open, `Esc` back or close, `?` help, `Ctrl K` palette, `Alt Up` and `Alt Down` previous or next task inside Task view. Digits are scoped: `1` to `4` only answer a focused interview question; `1` to `3` pick an intake mode only when the composer is not focused. Nothing destructive has a bare key.

Common states for every screen:
- Loading: skeleton rows at final height (H29). Queue skeleton: 3 rows of 56 px. Story skeleton: spine plus 3 folded chapter bars.
- Error: "Could not read the board. The file may be open in another program." with Try again and Open in editor.
- Claude signed out: 40 px banner "Claude is not signed in, so agents cannot work. Sign in". Lists stay readable.

## 2. Tasks (list view)

Question: **What needs me right now, and what is everything else doing?**

Layout (usable 1368 x 708):
- Header line 32 px, text-xl: "3 things need you. 1 task is running. You spent $1.42 today." Live counts. Zero case: "Nothing needs you. 2 tasks are running."
- Right of the header: segmented "List | Board" (`b`).
- **Needs-you queue**: section label "Needs you" with count chip (28 px), then 3 visible rows, then a "2 more" row (32 px). Rows 56 px, `--s-warm`, 3 px apricot left spine, `--r-md`, gap 4. Anatomy: kind chip (icon plus word), task id mono, title (truncate), one-sentence reason in text-2, age "waiting 11 min" in text-3 mono, agent face 24 px (waiting), actions right. Sorted oldest first. The oldest row's first action is the filled primary; all others are secondary.
- **Intake bar**, 56 px, between queue and list: input "What do you want done?", mode segmented Quick, Plan (selected), Interview, hint chip `n`. Typing moves to the Intake pane (3).
- **Status list** fills the rest (about 300 px, scrolls inside, sticky group headers 32 px). Groups in order: Running, Review, Ready, Shaping, Parked, Done. Done is folded to one row "Done, 6 in the last 7 days". Needs you is not a group (it is the queue).
- Row 48 px: stage chip (icon plus word) 112 px; id; title (flex); agent face 24; live one-liner 260 px (text-3, truncates, tooltip); step pips "2/5" (5 pips 6 px); check chip (Passed, Failed, Running, None, You are the test suite); cost mono; age. Quiet: text-2 everywhere except the title; no fills.
- **WIP hint** when 3 or more tasks wait for review: 36 px strip "3 tasks wait for review. Finish those before starting more." with "Go to first review". Never blocks the intake bar.

Seed data (Atlas API): queue = T-8 Merge conflict (2 h), T-9 Check failed (38 min), T-14 Plan to approve (11 min), "2 more" (T-12 Review 6 min, T-13 Permission 3 min). List: Running T-13 "Rename cursor param" 2/3, check running; Review T-12, T-9; Ready T-10 "Update OpenAPI docs", T-11 "Add rate limit headers" (waits because parallel is 1); Shaping T-15 "Maybe move to Postgres 16" (interview, question 2 of 4); Parked T-6 "Spike: queue library"; Done 6.

Stage chip colours (**New pattern**: `--st-*` aliases on existing tokens): Shaping `--lilac`, Ready `--sky`, Running `--ag-builder`, Review `--rose`, Needs you `--wait`, Done `--ok`, Parked `--text-3`; icons pencil, play outline, spinner, eye, bell, check, pause.

States:
- List row: default, hover (`--hover`), focus (2 px `--focus` ring, offset 2), pressed. Running row: face working (counts against `capMotion`).
- Queue row: default, focus, acting (button spinner, "Allowing..."), done (row collapses 240 ms, toast), failed (row stays, coral line "Could not allow. Try again").
- Empty queue: mint tick "Nothing waits for you." Region shrinks to 56 px.
- Empty list: first-run (9). Loading, error: shell.

Copy: kind chips "Permission", "Plan to approve", "Review", "Check failed", "Merge conflict". Actions: "Allow once" and "Deny"; "Open plan"; "Review"; "See why"; "Open in editor" and "Abort merge". Reasons: "Builder wants to run: git rm -r src/routes/v0"; "4 steps, about $0.60. One step has no check."; "Passed after one retry. 3 files, +42 -9."; "Check failed twice on step 2. Builder stopped."; "main changed 2 of the same files." Toasts name the target: "Allowed once for T-13: git rm -r src/routes/v0". "Parked T-6." with Undo.

Keys and focus order: Tab stops = sub-tabs, queue (one, roving), intake input, view toggle, list (one, roving), WIP link. In queue and list `j` `k` or arrows move; `Enter` opens the task at the moment the row names (plan row opens Plan, review row opens Review); `y` and `n` act only on a focused Permission row (second press within 700 ms ignored, toast names target); `o` on a focused Merge conflict row opens the editor; `Space` folds a group header; `p` parks and unparks the focused list task (toast with Undo); `/` filters by title or id (real input, keeps queue); `Esc` clears the filter.

How the direction shows: the list is deliberately plain (no cards, no spines) so the Task view feels like a different, richer place; the only warm surface is the queue.

### 2b. Tasks, board view (`b`)

Question: **Where is everything in the flow, side by side?** Same data, same filter.
- Needs-you queue stays on top, shortened to 2 rows then "3 more", so the board never hides asks.
- Columns, each 1fr of 1368 minus gaps 12: Shaping, Ready, Running, Review, Done (last 7 days). Parked is a 48 px lane under the board with chips.
- Column header 36 px: stage icon, name, count, WIP number on Running and Review ("1 of 1").
- Card (a task, not a step) 96 px: id and face, title (2 lines), pips plus check chip, cost. Warm spine only when the task is in the queue. No drag between columns: stage is derived from work. The only manual move is Park and Unpark (`p`), also a card-menu button (H46). Column hint: "Stages move as work moves. Park to set one aside."
- Keys: `h` `l` column, `j` `k` card, `Enter` open, `p` park, `b` back to list. One tab stop (roving), focus remembered per column.
- States: empty column "Nothing shaping." (dim), hover, focus, running (face working).

## 3. Intake composer

Question: **How do I hand this to Claude, at the right size?**

Layout: left the quiet list at 400 px with the queue reduced to one row "3 need you" that returns to the full view; right the intake pane 968 px, padding 32, content max width 720.

Pane, top to bottom:
1. "New task" (text-xl). Under it, text-2: "Say what you want. Rough is fine."
2. Label "What do you want done?" (visible, above, H23), textarea min 160 px. Line under: "Paste an error or drop a file to add it."
3. Mode row: three chip-radios 220 x 72: name, one line, key. Quick: "One step. No plan to approve." Plan: "Claude reads first, then shows a plan." Interview: "Claude asks you questions first." Keys `1` `2` `3` outside the composer, `Alt 1` `Alt 2` `Alt 3` inside it.
4. Brain suggestion (brain face), never switches the mode itself: "Looks like a one-line fix. Quick?" with ghost "Use Quick", or "That sounds fuzzy. Interview first?".
5. Mode preview card (below).
6. Action row: filled primary right, "Cancel" ghost left. `Ctrl Enter` submits.

Mode previews:
- **Quick**: "What will happen": 1 step; Check `npm run typecheck` (chip "found in package.json", pencil to edit); "About $0.10"; "Runs in its own workspace. You review before it merges." Primary "Run it now". If no check is detected: input "How will we know it worked?"; primary disabled until filled or "No check" chosen (then the card wears "You are the test suite").
- **Plan** (default): mini timeline with faces: "Claude reads the code and writes a plan (about 1 minute, read only)", "You approve the plan", "Builder works one step at a time and Urus runs the checks". "Plans usually cost $0.05 to $0.20". Primary "Plan it".
- **Interview**: "Claude asks one question at a time. Each answer is a button, or say it your way. Then it writes the plan. Usually 3 to 5 questions." Primary "Start interview".

**Interview in progress** (task in Shaping; pane becomes a thread):
- Top: your brief folded to 2 lines with Edit.
- Answered questions fold to one line with a mint tick: "1. Retry style: Exponential backoff".
- Current question card (`--s-warm`, apricot ring, brain waiting): "Question 2 of about 4", 4 progress dots, "How long should Atlas keep retrying a failed webhook?". Chips (44 px, full-width stack, max 4): `1` "Up to 1 hour", `2` "Up to 24 hours", `3` "7 days, then stop", `4` "Not sure, you pick". Key shown as kbd chip at the left of each chip. Below: input "Or say it your way" (`i` focuses, Enter sends) and ghost "Skip to the plan".
- No filled primary: the focused chip (apricot ring) is the action. Documented so it is not read as a miss of rule 3.
- States: asking, thinking (chip stays selected, face working, skeleton line "Reading how retries work today..."), writing ("Writing the plan..." then the view moves to Task view, Plan), error ("Claude stopped. Your answers are saved. Try again").
- Keys: `1` to `4` pick, `i` own answer, `s` skip to plan, `Backspace` on an empty own-answer input re-opens the previous question, `Esc` leaves (task stays in Shaping).

Focus order: composer, mode chips (roving, one stop), suggestion button, preview pencil, Cancel, primary, then the list column.

## 4. Task view (the story)

Question: **What happened in this task, what is it doing now, and what do I decide?**

Layout (usable 1368 x 708):
- Header 72 px: breadcrumb "Tasks / T-12" (`Esc`), title (text-xl, `r` renames), stage chip, cost. Under it one plain sentence ("Builder finished. 2 checks passed, 1 failed first. Waiting for your review.").
- **Chapter index**, left 168 px, sticky: Brief, Plan, Steps, Review, Learned with state mark (done tick, current dot, apricot ring when it waits, locked dash).
- **Story**, centre 1fr, max 760 px, the only scroll on the screen. A 2 px spine (`--line-2`) at x=28 with a 36 px face at each chapter head. Chapter head: face, agent name, "did this at 14:02" or "now", one-line summary, fold chevron (24 px target). Folded = head only (56 px).
- **Facts panel**, right 320 px, sticky: Branch `urus/t-12`; Its own workspace "Ready" with Open in editor; Checks (4 detected with last result); Cost "$0.74 so far, estimate was $0.60"; Brain thread "Open the conversation" (Peek drawer). Repeats nothing from the ask bar.
- **Ask bar**, 64 px sticky at the bottom of the story column, `--s3`, `--e2`. Left plain sentence, right buttons. Scroll-padding-bottom 80 so focus is never obscured (H41).

Keys: `j` `k` and `[` `]` move chapter focus and scroll; `gg` `G` top and bottom; `Ctrl d` `Ctrl u` half page; `za` toggle fold, `zR` open all, `zM` fold all but current; `Alt Up` and `Alt Down` neighbour task. Focus order: breadcrumb, title, chapter index (roving), chapter heads, controls inside the open chapter, ask bar, facts panel.

Whole-view states: loading (skeleton spine), error ("This task could not be read. Its files are safe. Try again"), parked (40 px strip "Parked. Nothing runs. Unpark"), done (bar: "Merged into main on 3 Dec, 14:20. 3 commits." plus "Open branch history" in the editor; no undo merge is offered).

### 4a. Moment: plan waiting for approval (T-14 "Retry failed webhooks")

- Brief folded ("You asked: Retry failed webhooks, with a way to see what failed"). **Plan open** (brain waiting). Steps, Review, Learned are locked folded heads, "Not started", text-3.
- Plan body (lines max 65 ch):
  - "In plain words": "Today, a webhook that fails is dropped. This adds a retry queue with growing waits, and a page that lists what failed. Nothing about orders or billing changes."
  - "Risks" (word label plus icon): "Medium: failed deliveries could pile up if a customer's server is down for days. The plan caps retries at 7 days." "Low: the new table needs a migration."
  - "Steps" 1 to 4: title, one sentence, Check chip with command (`npm test -- webhooks`), files estimate. Step 3 has no check: "You are the test suite" with ghost "Add a check" (inline input, detected commands as chips).
  - "Estimate": "4 steps, about $0.60, about 12 minutes."
  - Scout line: small scout face "Scout read 9 files for this plan" with Peek.
- Ask bar: "Approve this plan and builder starts step 1." **Approve 4 steps** (filled, `p`), "Edit" (`e`; steps and checks become editable; bar shows Save plan and Cancel), "Discard" (`d`; dialog "Discard T-14? The plan and its thread are removed. This cannot be undone." Cancel, Discard task).
- Toast: "Approved 4 steps for T-14. Builder starts step 1." Keys act only when that moment applies; second press within 700 ms ignored.
- States: approving (spinner, "Starting builder..."), approved (Plan folds with tick, Steps opens, face starting), cannot start ("Could not make the workspace. Atlas has no commits yet." with "Make the first commit"), editing, plan updating (skeleton on the changed step).

### 4b. Moment: running (T-13 "Rename cursor param", step 2 of 3)

- Brief and Plan folded with ticks. **Steps open.** Review and Learned locked.
- Each step is a beat on the spine: number, title, face 28 px, state.
  - Step 1 done: mint tick, "Committed a3f9c1e", check chip "typecheck passed, 6.2 s", folded evidence ("Show output").
  - Step 2 running: builder face working with lamp; live one-liner "Editing cursor.ts" (polite live region, at most one update per 2 s); timer "2:14"; cost "$0.31". After the worker stops, a second row "Urus is running npm test..." with spinner and "0:18 of 120 s" (the check running). Buttons: Peek (480 px drawer with the live transcript, `Esc` closes) and Stop (secondary, `x`; popover "Stop this step? Work so far stays in the workspace." Stop step, Keep going).
  - Step 3 waiting: dim, "Starts after step 2 passes."
- Ask bar has no action: "Builder is on step 2 of 3. Nothing needs you." with ghost "Stop task". No filled primary on this view.
- Check fails: step head turns coral "Check failed, round 1 of 2. Builder is trying again with the output." Nested attempt rows (round 1 failed with the first failing line quoted, round 2 running). After round 2 fails the step moves to Review marked "Check failed" and the task enters the queue.
- Permission during running: inline ask in the step (apricot ring), ask bar becomes "Allow once" (filled, `y`) and "Deny" (`n`), single focus as in round 3.
- States: starting (wide eyes), working, waiting, check running, check failed, check passed, stopped ("Stopped by you at 2:40. Work so far is kept." Resume `r`, Park), failed (coral, reason in words), between steps ("Preparing step 3...").

### 4c. Moment: review (T-12 "Fix pagination off by one")

- Brief, Plan, Steps folded with ticks and summaries ("3 steps, all committed, checks passed after one retry"). **Review open** (reviewer face, done). Learned locked, "Opens after you decide".
- Body order matches the decision:
  1. **What changed and why** ("Written by builder"): "What changed" 2 to 3 sentences, "Why" 1 to 2. Line: "These are the builder's own words. The evidence below is Urus's own."
  2. **Diff summary**: "3 files, +42, -9". Rows: file name, change bar (add and remove with signed numbers, never colour alone), one-line plain description ("Fixed the page cursor math"). "Open diff in editor" (secondary, `o`). No inline diff.
  3. **Evidence**, one row per check: command, result, time ("npm test, passed, 38 tests, 4.1 s"). The failed-then-passed check is expanded: "Attempt 1: failed. 2 tests failing: last page returns empty list, cursor at limit. Builder fixed it." then "Attempt 2: passed. 38 tests." "Show output" (last 20 lines mono, Copy). "npm run typecheck, passed, 6.2 s".
  4. **Not covered**: "No test looks at an empty table or a page size of 0." (text-2, info icon, not an error).
  5. **Reviewer findings** (reviewer face): "Reviewer read the plan, the diff and the evidence. It skipped style." Two rows: checkbox (24 px target), severity word (Important, Minor), `orders.ts:41`, one sentence. "Select all", count "1 selected". None: "Reviewer found nothing to flag." Not run: "Reviewer did not run (policy: risky or large tasks only)." with ghost "Run reviewer".
  6. **Risks recap**: each plan risk with "handled" or "still open".
- Ask bar: "Accept merges 3 commits into main as one merge." **Accept task** (filled, `a`), "Send back" (`s`; reads "Send 1 finding back" when findings are ticked). If a step shows Check failed, Accept is replaced by "Accept anyway" in the Evidence block and the bar's primary becomes Send back.
- Peak: accept turns the bar mint "Merged into main.", one hop on builder and reviewer faces, toast "T-12 merged into main. 3 commits." with Open in editor; Learned opens ("Nothing to learn this time" or the lines).
- States: reviewing, accepting ("Merging..."), merge conflict (bar turns warm: "main changed 2 of the same files. Resolve it in the editor." Open in editor filled, Abort merge; task also in the queue), accepted, reviewer running (face working, skeleton findings), reviewer failed ("Reviewer could not run. Try again").

### 4d. Moment: send back with the offered CLAUDE.md line

`s` opens no dialog (Flow). Review stays; the ask bar rises into a sheet 280 px tall (240 ms out), Learned head turns apricot.
- Fields (single column, labels above):
  1. "What was wrong?" chip radios: "Wrong approach", "Missed a case", "Too big", "Broke something", "Other" (preselected "Missed a case" when findings are ticked).
  2. "Tell builder what to do instead" textarea, min 3 lines; error "Write a few words so builder knows what to change."
  3. Ticked findings as removable chips ("orders.ts:41 Page size of 0 loops forever").
  4. **Offered line** (brain face, lilac accent): "Add this to CLAUDE.md so it does not happen again", one editable line, e.g. "Pagination cursors are base64 strings, not numbers. Run npm test before saying pagination work is done." Switch "Add to CLAUDE.md" (on by default). Drafting: skeleton and "Brain is writing a line...". If it fails: empty field, "No line this time. Write one if you want."
  5. Second send back of the same step: note with refresh icon "Second time on step 3. Builder starts fresh with the brief, the plan step and both reasons, so old confusion is dropped."
- Buttons: **Send back** (filled, `Ctrl Enter`), Cancel (`Esc`, text kept for the session).
- After sending: step returns to Running (builder starting), Review folds, Learned shows the line with "Added to CLAUDE.md"; toast "Sent step 3 of T-12 back. Line added to CLAUDE.md." with Undo (8 s, removes the line).
- States: open, drafting, sending, sent, failed ("Could not start builder. Your reason is saved. Try again").

## 5. Merge conflict in Needs you

Question: **A merge broke. Is my work safe, and what do I do?** Tasks screen with T-8 expanded.
- Oldest row, first in the queue, expanded to 200 px: chip "Merge conflict" (coral, icon plus word), "T-8 Refresh sessions before expiry", "waiting 2 h". Body: "main changed `session.ts` and `auth.ts` since this task started, so Urus could not merge them. Nothing was lost: your task is untouched and main is unchanged." Two file rows, each with a "what clashes" line. Buttons: **Open in editor** (filled, oldest ask; opens the files with conflict markers in the Urus editor), "Abort merge" (warn; popover "Abort the merge? T-8 goes back to Review. You can merge again later." Abort merge, Keep going).
- List below stays; T-8 shows stage Review with a coral "Conflict" chip.
- States: conflict, resolving (after Open in editor: "Waiting for you to finish in the editor." with "I resolved it"), checking ("Checking the merge..."), resolved (row collapses, toast "T-8 merged into main."), still conflicted ("session.ts still has conflict markers. Finish it in the editor."), aborted (toast "Merge aborted. T-8 is back in Review." with "Merge again").
- Keys: `o` opens the editor, `Enter` expands or folds, Tab reaches the buttons. The same ask appears in T-8's ask bar.

## 6. Studio

Question: **Who is on my team, are they busy, and how much freedom and parallelism do I allow?**

Layout (usable 1368 x 708, no scroll):
- **Floor**, 300 px: round-3 studio floor (night window with project dusk, brain's whiteboard "T-13 doing, T-14 waits, T-12 review", four desks with faces, lamps, mug, plant). Under each desk one 20 px line: mold name, model chip, state label. Free-desk slot "Room for more" (small secondary "New agent").
- **Settings row**, three cards 440 x 340, gap 24, `--s1`:
  1. **Autonomy** (this project): chip-radio stack. "Ask before changes" (default; "Builder asks before editing or running anything."), "Edits allowed inside the workspace" ("Builder edits freely in its own workspace and still asks for anything else."). Below, lock icon list: "Always blocked: pushing to a remote, deleting outside the workspace." Shown, not togglable.
  2. **Reviewer policy**: segmented "Off | Risky or large tasks | Always" (Risky or large selected). One sentence per option ("The reviewer reads the plan, the diff and the evidence in a fresh session. It skips style."). "Uses the reviewer mold (opus)" with Change.
  3. **Parallel tasks**: segmented "1 | 2 | 3" (1 default). "At 1, one task works at a time and the rest wait in Ready. At 2 or 3, tasks can touch the same files and may conflict. Each running task costs on its own."
- Footnote text-3: "Agents are files in .claude/agents." with Open in editor.
- No filled primary (settings save on change; toast "Reviewer policy: always").
- States: radio default, hover, focus, pressed, disabled; note "Applies from the next step" when a task is running; saved toast; save error row. Faces idle, working, waiting, done, failed, off per the state table; brain and scout computed from real asks; a waiting desk opens that task at that ask.
- Keys: `h` `l` across desks (roving), Enter peeks a desk's work, Tab to cards; cards are radiogroups (arrows move, Space selects); `n` new agent.

## 7. Memory

Question: **What does Claude know about this project, what did we teach it, and is the loop getting better?**

Layout: left 1fr (about 880), right 460, gap 24.
- **Left, CLAUDE.md** in a `--s1` card, scrolls inside, mono 13/20. Learned lines: 20 px brain face in the gutter, 3 px lilac spine, tag "from T-12, 3 Dec" at the line end (text-3 12 px). Header "CLAUDE.md", "Learned in Urus: 4 lines", Open in editor (secondary), chip "Show only learned". Urus edits only the `## Learned in Urus` block.
- **Right, Pending suggestions** (cards 96 px): proposed line, source "From a send-back on T-9", **Add line** (first card filled, others secondary), Drop, edit pencil. Empty: "No suggestions waiting. Send-backs and repeated corrections create them."
- **Right, Detected checks** (rows 44 px): Test, Typecheck, Lint, Build; command in mono; last result chip ("Passed, 4.1 s, 2 h ago", "None found" muted); pencil edits inline (Enter saves, empty rejected). Source "Found in package.json".
- **Right, The loop** (card 200 px): three numbers in text-xl tabular figures with 8-task sparklines and a sentence each: "Send-back rate 18%. Of 11 tasks, 2 came back." "Time to accept 14 min, median." "Cost per accepted task $0.74." Footer: "Based on 11 tasks. Trends under 10 tasks are guesses." Under 3 finished tasks: dashes and "Needs 3 finished tasks".
- States: loading (skeleton), CLAUDE.md missing ("No CLAUDE.md yet." primary "Create one with the detected checks"), read error, adding (spinner, then the new line highlights 2 s, toast "Added to CLAUDE.md"), dropped (toast with Undo).
- Keys: `j` `k` roving across suggestions then checks, `a` add, `d` drop, `e` edit, `o` open CLAUDE.md in editor, `/` filter document. Tab order: sub-tabs, Show only learned, document (labelled scroll region, one stop), suggestions, checks.

## 8. Ask

Question: **A quick question about the code, without starting any work.**

Layout: one 720 px centred column, full height, composer docked (96 px).
- Top line text-3: "Ask reads your code and never changes it."
- Transcript with the scout face on answers; code references as chips ("webhooks.ts:88") that open the editor. Streaming turns Send into Stop; Jump to latest; "Earlier: 12 messages".
- After an answer that proposes work: row with brain face "This looks like work, not a question." with **Make this a task** (filled at rest) and a preview chip "Brief: Retry failed webhooks with growing waits. Edit". It opens Intake (3) with the brief prefilled and a suggested mode; the task's Brief chapter links back ("Started from Ask").
- Composer: "Ask about the code"; Send filled only with text (Make this a task drops to secondary); `Ctrl Enter` sends.
- States: empty (starters `1` to `3`: "Where do we retry failed requests today?", "What does the orders endpoint return?", "Which tests cover billing?"), streaming, answered, error ("Claude stopped. Try again" with Retry), stopped ("Stopped. The answer so far is kept."), signed out banner.
- Keys: `i` composer, `Esc` leaves it (or stops a stream), `j` `k` between messages, `t` make this a task (only when the suggestion row exists), `Ctrl Enter` send.

## 9. Empty first-run (no tasks)

Question: **What do I do first?** Tasks for a new trusted project.
- Centre column 720, vertically centred: four sleeping faces on a short desk row (idle, lamps dim, 56 px) and "Your team is ready."; title "Hand your first task to Claude"; "Say what you want. Claude plans it, builds it in its own workspace, checks it, and you approve before anything reaches main."; the full intake composer with three modes.
- Setup list (Zeigarnik): "Trust this project" (tick), "Checks found: test, typecheck" (tick, Edit in Memory), "First commit" with warm row "This project has no commits. Urus makes one first so tasks can branch." and "Make the first commit" (secondary, asked once).
- Filled primary: **Start your first task** (focuses the composer, `n`); with text it becomes the mode's submit.
- Other tabs: Studio normal; Memory "No CLAUDE.md yet"; Ask starters.
- States: first commit pending (submit disabled with the reason beside it), making the commit (spinner), done (row ticks), error ("Could not make the commit. Git needs your name and email. Open settings").

## 10. Cross-checks

- Every control: default, hover, focus-visible (2 px `--focus`, 3:1), pressed, disabled, loading where async (H17, H18, H38). Targets 24 x 24 minimum, icon buttons 32.
- Contrast with round-3 measured tokens (text-3 on s1 5.64 dark, 6.0 light; apricot on tint 7.3 and 4.9). 12 px mono is never lighter than `--text-3`. Status is text plus icon plus colour (H16).
- Motion 120 to 320 ms with `--out`, `--in`, `--inout`; transform and opacity only; `capMotion()` keeps 2 faces moving; reduced motion keeps a static halo and cone and fades the sheet.
- One polite live region in the status bar, rate-limited; new asks announce "New: Plan to approve for T-14".
- Windows notification only for a new Needs-you item when the window is unfocused: "Atlas API needs you", body kind and task title.
- Undo where reversible (park, learned line, drop suggestion). Irreversible actions (discard task, abort merge, accept) have named buttons and a confirm.
- Palette lists only commands that apply ("Approve plan for T-14", "Accept T-12"); blocked rows say why ("Accept needs a finished review").

## 11. Data each screen reads

Tasks and board: `tasks[]` (id, title, stage, mode, sessionId, branch), cards by `taskId` (step, check, cost, live one-liner), pending asks with created time. Task view: task `summary`, `risks`, `learned[]`, the brain thread, cards with `check` (`command`, `output`, `ok`, `at`, attempts), reviewer findings, `git diff --stat` of the task branch, worktree state. Studio: molds, runner presence, board settings (autonomy, reviewer policy, parallel). Memory: CLAUDE.md text with `## Learned in Urus`, pending suggestions, detected checks, loop numbers from task and card history. Ask: a brain session without write tools.
