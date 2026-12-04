# Team B, "Control room": UX spec for Sessions (Tasks, Task view, Studio, Memory, Ask)

UX lead: design-better. Visual lead: Hallmark, on round 3 team A's tokens, kit and faces (`av()`, `lamp()`, studio floor, shell). No new colour, font or radius is invented here; missing pieces are listed under "New patterns" (section 14).

Dominant heuristics: hierarchy (H1, H2), states (H28 to H32), keyboard and focus (H37, H38, H41), cognitive load (H47, H48). Dominant laws: Hick (three intake modes, one question at a time), Miller (5 stage chips, rail cap 6), Zeigarnik and Goal-Gradient (step progress `2/5`, pipeline), Von Restorff (one filled primary), Fitts (the answer button sits in the row it answers), Peak-End (Accept success, first-run).

## 0. Direction: how "Control room" shows

One screen shows the whole loop. Three fixed regions inside the project frame on the Tasks tab:

1. Rail (left, 288 px): the Needs-you queue. Every ask, answered in place.
2. List (middle, 400 px): every task grouped by stage. Each row carries a 5-pip mini pipeline, so the loop is visible in the list itself.
3. Detail (right, fills, about 728 px): the open task as a stage tracker (a row of 5 chips) with the stage's detail under it and an action bar fixed at the bottom.

Nothing hides behind a menu. Every number (cost, step progress, check state, age of a wait) is printed, tabular, in the row. Everything is reachable by keys; the key is printed next to the action (`kbd` chip) and in the status bar.

Agents stay the hero without a second presence strip. One face per task row (the agent working it), one face per rail row (the agent asking), and a 4-face cast cluster in the sub bar (state by ring and lamp only, no text). The same presence fact is never printed twice on one screen: the rail says who asks, the row says who works, the cluster says who is awake.

## 1. Frame and shared regions (all Sessions screens, 1440 x 900)

Shell is team A's: `#app` grid rows 52 / 1fr / 32, 12 px side padding, so the project frame is 1416 x 808 and fills the viewport. Inside the frame:

- Sub bar, 48 px. Sub-tabs on the left: `Tasks`, `Studio`, `Memory`, `Ask` (a `kbd` chip shows on hover and focus: `g t`, `g s`, `g m`, `g a`). On the right: the cast cluster (4 faces, 24 px, overlapping), `New task` (secondary button, `c`), then the loop line `38 % sent back · 2 h 10 min to accept · $0.84 per task` in `text-2` 13 px (hidden under 1280 px; the same numbers live in Memory). The Tasks sub-tab carries the count chip `6` (apricot), once.
- Body, 760 px, region layout per screen below.
- Status bar, 32 px (team A's). Left: the keys that apply to the focused region (`j k` move · `Enter` open · `y` allow once). Centre: `Atlas · main`. Right: spend today and a polite live region. Hints change with focus (H48).

Page tab order: skip link, top bar, sub-tabs (one stop, roving), the screen's regions in the order given per screen, status bar. Each region is `[data-rove]` with one tab stop. `Tab` and `Shift Tab` move region to region; arrows and `j k h l` move inside.

Type: row title `--t-md` 14 / 600; meta `--t-xs` 12 / `text-3`; numbers `font-variant-numeric: tabular-nums`; commands, branches, ids in `--font-mono`. Sentence case everywhere. No raw paths: a file shows as its name plus a dim project-relative folder chip (`rate-limit.ts`, `export / limits`); the worktree is called "a copy of the project"; the branch shows as the chip `urus/T-10` with a copy button.

Stage vocabulary (glyph and label always, never colour alone, H16):

| Stage | Glyph | Colour token | Label |
|---|---|---|---|
| Shaping | half ring | `--lilac` | Shaping |
| Ready | empty ring | `--sky` | Ready |
| Running | solid dot with lamp pulse | `--ag-builder` | Running |
| Needs you | apricot square with `!` | `--wait` | Needs you |
| Review | eye | `--peri` | Review |
| Done | check | `--ok` | Done |
| Parked | pause bars | `--text-3` | Parked |

Mini pipeline in a row: 5 pips, 6 x 6 px, 3 px gap (Brief, Plan, Steps, Review, Learned). Filled = done, ring = current in the stage colour, empty = ahead. `aria-label="Stage 3 of 5, Steps"`.

## 2. Screen: Tasks (landing, nothing open)

Question: "What needs me, what is moving, and is the loop healthy?"

Layout (body 760 px high, regions side by side, borders `--line`):

- Rail 288 x 760, `--s1`. Header 40 px: `Needs you` 14/650, count chip `6`, `oldest 41 min` (`text-3`). Rows 84 px, 6 px gap, 8 px padding; show 6, then a `+2 more` row (Enter expands); scroll if more. Footer 40 px: `y allow once · Enter open · ? keys`.
- List 400 x 760. Toolbar 44 px: filter input `Filter tasks` (real input, `/`), segmented `List` / `Board` (`b`), and the WIP chip when relevant. Groups with sticky 28 px headers (`Running · 2`, count at the right, chevron 24 x 24 that collapses with `h` and expands with `l`). Row 56 px: line 1 pips, title (ellipsis), id `T-11` mono at the right; line 2 stage chip, agent face 20 px, live one-liner (ellipsis, `text-3`), at the far right `2/4` and cost `$0.31`. Row hit area is the full 400 x 56.
- Detail 728 x 760 shows the "Loop digest" while nothing is open: headline `6 things need you, 2 tasks are running, 1 waits for a free slot.` (20/650); a 7-cell stage strip (count big, label under; each cell filters the list); the Loop numbers card (3 numbers: `38 %` sent back, `2 h 10 min` to accept, `$0.84` per accepted task, each with `last 20 tasks` and a 20-point sparkline); the single filled primary `Open the oldest ask`; hint `Select a task to open it. Press c for a new one.`

Tasks in the sample (every stage represented):

| id | title | stage | flag |
|---|---|---|---|
| T-8 | Upgrade the date library | Review | Merge conflict, waiting 41 min |
| T-10 | Rate-limit the export endpoint | Review 3/3 | Review, waiting 12 min |
| T-9 | Rename Billing to Invoices in the nav | Running 2/4 | Permission, waiting 6 min |
| T-12 | Add dark mode toggle to settings | Shaping, plan written | Plan to approve, waiting 3 min |
| T-6 | Redesign the onboarding flow | Shaping, interview | Question, waiting 2 min |
| T-2 | Cache the project list | Running 2/3 | Check failed twice, waiting 1 min |
| T-11 | Fix login redirect loop | Running 1/3, check running | none |
| T-5 | Add CSV import | Ready (waits for a free slot) | none |
| T-7 | Fix typo in the welcome email | Done, Quick | none |
| T-3 | Earlier work | Done (migrated) | none |
| T-4 | Try Postgres full-text search | Parked | none |

List group order: Needs you, Running, Review, Ready, Shaping, Done, Parked. A flagged task is listed once, in `Needs you` (one line, 40 px: id, title, ask kind, age). The rail answers; the list locates. Unflagged tasks sit in their stage group. Done shows today only, with `Show earlier (14)`.

WIP hint: when more than 2 tasks wait in Review, chip `3 waiting for review. Finish these first.` (apricot outline, never blocks).

States: loading (skeleton: 3 rail rows, 8 list rows, digest numbers as bars); empty rail (`Nothing needs you.` brain face grinning, `Next: T-11 runs on its own.`); error (`Could not read the board. The saved file is unreadable.` buttons `Try again`, `Use the backup`); filter with no hits (`No task matches "csv".` and `Clear filter (Esc)`).

Keyboard: `c` new task, `b` list or board, `/` filter, `j k` rows in the focused region, `h l` region to the left or right, `Enter` open (focus moves to the tracker), `Shift J` and `Shift K` next or previous group, `f` then a letter filters (`r` running, `s` shaping, `y` ready, `v` review, `d` done, `p` parked, `f` clears), `?` sheet, `Ctrl K` palette.
Focus order: rail (roving, first row), list (roving, first row), detail (digest primary).

## 3. Screen: Tasks, board view (`b`)

Question: "Where is everything, and what moves next?"

Layout: rail stays (288). List and detail merge into the board area, 1128 x 760. Five columns of 216 px with 12 px gap and padding: Shaping, Ready, Running, Review, Done. Needs-you is not a column; a flagged card keeps its column and shows an apricot spine plus the text `Needs you`. Parked is a collapsed 40 px lane under the columns (`Parked · 1`, `p` expands it). Column header 36 px (glyph, label, count). Card 112 px: title (2 lines), id, face 20, pips, `2/4`, check state, cost, age. Column footers show limits: Running `1 of 1 slot`, Review `3 waiting, over 2`.

`Enter` on a card opens the task view as a 520 px drawer over the right of the board (board `inert`, focus on the drawer's tracker, `Esc` closes and returns focus to the card). The drawer is the Detail pane at 520 px; under 560 px the tracker chips keep glyph and a short label, `aria-label` keeps the full name.

Drag: only Ready and Parked are draggable (between them and back). Each has keyboard equivalents `]` and `[` and a `Move to` row in the card menu (H46). Stages that the loop owns are not draggable; the card says why on hover and focus: `Urus moves this when the check passes.`

States: empty column (`Nothing in Review.` dim, no CTA), loading (4 skeleton cards per column), error as Tasks.
Keyboard: `h j k l` and arrows move by geometry (roving over cards), `Enter` open, `[` `]` move Ready and Parked, `b` back to the list, `p` expand Parked.

## 4. Intake composer (in the Detail pane)

Question: "What do I want done, and how careful should Urus be?"

Entry: `c`, the `New task` button, or `Enter` on the first-run primary. The Detail pane shows the Task shell with the tracker in "capture" state: `Brief` current, the other four dimmed, so the owner sees the loop he starts.

Common layout (728 x 760): header 48 px `New task` 16/650; `Esc` closes (asks `Discard this brief?` only above 20 characters). Label `What do you want done?` (a real `<label>`), textarea 6 rows (144 px), the placeholder is an example only (`For example: add a dark mode toggle to settings`), soft limit 5000 characters, counter after 4000. Below: segmented `Quick` `Plan` `Interview` with `Alt 1`, `Alt 2`, `Alt 3` (digits type text inside the textarea); `Plan` selected by default. Below that one plain sentence that follows the mode (`aria-live=polite`). When the brain has an opinion: `Suggested: Quick. This looks like one small change.` with `Use Quick`. Action bar 56 px: `Cancel` ghost on the left; the primary on the right with `Ctrl Enter`.

Mode copy:
- Quick: `One step, no plan to approve. Urus adds a check and runs it for you.` Row `Check: npm run typecheck` (auto-filled, mono, `Edit`, `e`). No check found: chip `No check found. You are the test suite.` plus the optional field `Check command`. Primary `Start now`.
- Plan (default): `Claude reads the code without changing it, then shows a plan you approve. Nothing is written before that.` Three read-only facts: `Read only`, `About 1 min`, `Estimate $0.20 to $0.60`. Primary `Make a plan`.
- Interview: `Claude asks one question at a time, then writes the plan. Good when the idea is fuzzy.` Primary `Start the interview`.

Interview moment (after Start): the tracker's `Brief` chip shows `Question 2 of about 4`. Body: your brief as a one-line quote; the question card (apricot ring, brain face 32 px) with the question `Which part of the app is this for?` (16/600) and helper `Pick one, or type your own answer.`; four full-width chip radios, 44 px, each with a `kbd` `1` to `4` (`Settings page`, `Every page header`, `Only the editor`, `Not sure yet`); then `Something else` with an input (`5` or `/` focuses it). A key `1` to `4` or `Enter` on the focused chip answers at once with the toast `Answered: Settings page. Undo (z)` for 6 s; no extra confirm. Answered questions sit in a collapsed list under the card (`1. Where should it show up? Settings page`), each editable (H21). `Skip the interview and plan now` ghost (`s`). No filled primary on this view; the chips are the answers. `Esc` leaves, the interview is kept in Shaping.

States: sending (brain face working, live line `Reading the code, 14 files`, `Stop` secondary, `Esc`); error (`Claude could not start. The sign-in is missing.` `Open settings` `Try again`); empty textarea (primary disabled with reason in `aria-describedby`: `Write what you want first.`); over limit (counter in coral with text); offline (`No connection. Your brief is kept here.`).
Focus order: textarea (autofocus), mode segmented (roving), suggestion button, check row, Cancel, primary. Interview: question card, chips (roving, `j k` or digits), `Something else`, skip, answered list.

## 5. Task view (the open task)

Shared structure (728 x 760):
- Header 56 px: id `T-12` mono, title 16/650 (ellipsis, `F2` renames), right side: branch chip `urus/T-12`, cost `$0.12`, `started 14 min ago`, overflow `...` (Park, Discard task with confirm, Copy brief), and a Close icon `Esc` (drawer only).
- Tracker 64 px, the signature element: five chips with connector lines, 120 x 40 each: `Brief`, `Plan`, `Steps`, `Review`, `Learned`. A chip holds the glyph (done check mint, current in its stage colour with a ring, ahead dim), the label, and a 12 px second line (`done 6 min`, `2 of 4`, `waiting 3 min`, `ahead`). `aria-current="step"` on the current chip. A done chip is clickable to view its section read-only (recognition, H48); an ahead chip is `aria-disabled` with the reason on focus (`Starts after Review`). `h l` or `[ ]` move across chips, `Enter` or `Space` selects. The body shows the selected chip, the current one by default.
- Body scrolls, sections 12 px apart in `--s1` cards (common region, H4).
- Action bar 56 px fixed at the bottom with the stage's actions; one filled primary per view, the ask of this task.

Plain-language rule: the first card in Plan and Review is always `What this will do and why` or `What changed and why`: 2 to 4 sentences, at most 15 words each, no jargon, followed by `Risks` as 1 to 3 short lines starting with a word and glyph (`Low`, `Medium`, `High`). The owner can decide from that card alone.

### 5a. Moment: plan waiting for approval (T-12, Plan)

Question: "Is this the right plan, what could go wrong, what does it cost?"

Tracker: Brief done (`done 4 min`), Plan current (apricot ring, `waiting 3 min`), the rest ahead.
Body:
1. `What this will do`: `Adds a Dark mode switch to Settings. The choice is saved on this computer and applied when the app starts.` Then `Why this way`: `Settings already stores other choices the same way, so no new storage is needed.`
2. Risks (2 lines, scout face 16 px as the finder): `Low · The switch changes colours only. No data is touched.` and `Medium · Two screens use fixed colours and may look off in dark mode.`
3. Steps: 3 rows, 64 px, numbered, each with title, the check line in mono (`Check: npm run typecheck`, `Check: npm test -- settings`), an `Edit check` text button (`e`) and a step cost estimate. A step with no check shows the chip `No check. You are the test suite.` (apricot text plus glyph).
4. Estimate row: `Estimate $0.40 to $0.90 · 3 steps · about 12 min`.
Action bar: primary `Approve 3 steps` (`a`), secondary `Edit plan` (`e`), ghost `Discard` (`d`, dialog `Discard this plan? The brief stays in Shaping.`), and on the left the dim line `Nothing has been changed yet.`
States: plan loading (skeleton summary and 3 step rows, `Stop`); plan failed (`The plan could not be written. Claude stopped after 40 s.` `Try again`); editing (rows become inputs, primary `Save and approve`); approved (toast `Approved. T-12 starts when a slot is free.` with Undo, 6 s; focus goes to the next rail row, never the page body).
Keys: `a` approve, `e` edit, `d` discard, `j k` between steps, `Enter` expands a step, `Esc` back to the list.

### 5b. Moment: running (T-11, Steps)

Question: "Is it moving, on which step, and is the check passing?"

Tracker: Brief done, Plan done (`approved`), Steps current (builder blue ring, `1 of 3`), the rest ahead.
Body:
1. Live card (88 px): builder face 40 px working with lamp; the live one-liner (`Editing redirect.ts, step 1`; it replaces itself, `aria-live=off`; a separate polite region announces only stage changes); timer `01:42`; cost `$0.09`; `Peek` (`p`, transcript in a 520 px right drawer); `Stop` (`x`; Undo toast `Stopped. T-11 is parked. Resume (z)`).
2. Steps list (the main thing), 3 rows of 72 px: status glyph, title, agent face 20, the check line (`Check: npm test -- auth`), check pill. Step 1 (current): `Check running 00:14` with a thin meter (`role=progressbar`, indeterminate if no estimate). Steps 2 and 3: `Waiting`. A finished step shows `Passed · 6 s` (mint, check glyph) and an `Evidence` disclosure (`Enter`): command, exit code, first 12 lines of output in a mono block.
3. Commit trail, text only: `Committed on urus/T-11: "Fix redirect loop in login"`.
Action bar: no filled primary (nothing needs the owner). Secondary `Stop`, ghost `Peek`, left text `Running on its own. You get a notification if it needs you.`
Variants of this moment: a permission ask shows an ask card above the live card (apricot ring; `Allow once` is filled only if it is the oldest ask and no other primary exists): `Wants to run: npm install date-fns. Why: step 2 needs it.` with `y` allow once, `n` deny, `a` always for this task. A check that failed twice shows the coral card `Check failed twice` with the last 12 lines of output and the actions `Try again with a new brief` (primary), `See the evidence`, `Park`.
States: starting (ring pulse, `Starting. Making a copy of the project.`); waiting for a slot (`Waiting for a free slot. T-2 is running. Parallel tasks: 1.` plus a link to Studio); check running; check passed; check failed with retry (`Check failed. Claude is fixing it, try 2 of 2.`); stopped; done.
Keys: `p` peek, `x` stop, `j k` between steps, `Enter` evidence, `r` run the check again (stopped step only), `Esc` list.

### 5c. Moment: review (T-10, Review)

Question: "What changed, why, is it proven, and do I accept it?"

Tracker: Brief done, Plan done, Steps done (`3 of 3`), Review current (peri ring, `waiting 12 min`), Learned ahead.
Body, in reading order:
1. `What changed and why` (16 px text, 560 px measure): `What changed`: `The export endpoint now allows 10 requests a minute per person. Extra requests get a clear "try again in N seconds" answer.` `Why`: `Large exports were slowing the app for everyone.` `Risk`: `Medium · Anyone with a script that exports more than 10 times a minute will now be refused.`
2. Diff stat: one bar (green and red segments, with numbers as text), `4 files · +62 −9`, then up to 5 file rows (`Show 3 more`): name (`rate-limit.ts`), folder chip (`export / limits`), `+38 −2`, a mini bar. `Open diff in the editor` (`d`) is secondary; the diff opens in the Urus editor.
3. Evidence, one row per step (56 px): check pill, command, time. Step 2 tells the failed-then-passed story as two lines joined by a connector: `Failed · 6 s` (coral, cross glyph), `Passed · 7 s` (mint, check glyph), with `Claude fixed it in 1 try` between; each expands to the output (mono, 12 lines, `Show full output`). Footnote `Run by Urus, not by the worker.`
4. Reviewer findings, when the policy ran it: header `Reviewer · 2 findings` with the reviewer face 20; each finding 56 px with a checkbox (24 x 24), severity chip (`High`, `Medium`, `Low`, text plus glyph), `rate-limit.ts · line 41`, one sentence. `Send selected back` appears as a secondary button once one is checked. None: `Reviewer found nothing to fix.` Not run: `Reviewer was off for this task.` with `Run it (r)`.
Action bar: primary `Accept task` (`a`, sub label `Merges urus/T-10 into main`), secondary `Send back` (`s`), ghost `Open diff` (`d`), left text `Check passed 3 of 3 · $0.62`.
If a final check failed: `Send back` becomes the primary, `Accept anyway` is a secondary with warn text, and the evidence row says `Check failed`. If a step has no check: banner above the evidence `Step 3 has no check. You are the test suite.`
States: accepting (primary shows `Merging...`, press feedback within 100 ms); done (toast `Merged into main. T-10 is done.`, the tracker fills all five chips once, builder face hops, focus to the next rail row; Peak-End); merge conflict (5e); merge error (`Could not merge. main changed while this ran.` `Try again`, `Open in editor`); loading (skeleton plus `Writing the summary.`).
Keys: `a` accept, `s` send back, `d` open diff, `r` run the reviewer, `j k` among files, findings and evidence, `Space` toggles a finding, `Enter` expands evidence, `Esc` list.

### 5d. Moment: send back (T-10, form open)

Question: "What is wrong, in my words, and how do I stop it happening again?"

The form is a 280 px panel docked above the action bar, pushing the body up. Focus goes to the reason field; `Esc` closes it and returns focus to `Send back`.
1. Label `What should change?`, textarea 4 rows. If findings were checked: chip `Includes 2 reviewer findings` (removable).
2. Second send-back of the same step: `This is the second time. Claude starts this step fresh with your brief and both reasons.` (apricot text plus glyph).
3. Learned line, shown after 12 characters (600 ms debounce, skeleton line while loading): label `Add this line to CLAUDE.md so it does not happen again`, one editable line in a bordered box `Rate limits belong in the middleware, not in each endpoint.`, checkbox `Add this line` checked by default, `Edit` inline. No suggestion: the block hides.
Action bar in this state: primary `Send back` (`Ctrl Enter`), ghost `Cancel` (`Esc`), left text `T-10 goes back to Steps. The work is kept.`
After sending: toast `Sent back. T-10 runs step 3 again.`; the `Learned` chip gets a dot and the line `Added to CLAUDE.md` with Undo (6 s); the tracker returns to Steps.
States: empty reason (primary disabled, `Write a reason first.`); CLAUDE.md write fails (`Could not write CLAUDE.md. The task was still sent back.` `Try again`).

### 5e. Moment: merge conflict (T-8, Review, Needs you)

Question: "Why can't it merge, and what do I do now?"

In the rail as `Merge conflict` (the oldest ask, so it holds the filled primary when nothing is open) and in the Task view with Review current and a card on top (coral ring, `Merge conflict` with glyph and text): `T-8 cannot merge into main. 2 files were changed in both places.` The 2 files as names with folder chips and `both changed`. Plain line: `Nothing was lost. main is unchanged and the task's work is safe.` What-changed and Evidence stay below, collapsed.
Action bar: primary `Open in editor` (`o`, sub label `Resolve the 2 files`), secondary `Abort merge` (`x`, confirm `Abort the merge? main stays as it was.`), ghost `Ask Claude to resolve` (`r`). After resolving, the primary becomes `Finish merge` once Urus finds no conflict markers.
States: checking (`Checking the files.`), still conflicted (`2 files still have conflict markers: rate-limit.ts, routes.ts.`), merged (toast as Accept), aborted (toast `Merge aborted. T-8 is back in Review.`).

## 6. Studio

Question: "Who is on my team, how free do they run, how many at once?"

Layout (no rail): left 872 px studio floor, right 544 px settings column. The floor is team A's studio (night window with the project's dusk, whiteboard, 4 desks, mold cards); the whiteboard lists the running task ids (`T-11`, `T-9`, `T-2`). Presence text sits under each desk once. Right column, cards 12 px apart, 16 px padding:
1. Autonomy: `How much can Claude do on its own?` Two radio cards of 64 px: `Ask before changes` (`Claude asks before each edit.`) and `Edits allowed inside the task copy` (default; `Claude edits freely in the task's own copy, never in your folder.`). A fixed line with a lock glyph, not a control: `Always blocked: pushing to a remote, deleting outside the task copy.`
2. Reviewer: segmented `Off` `Risky or large tasks` `Always`; `A second Claude reads the change against the plan. It skips style.` and `Model: Sonnet` read-only with `Change in the mold`.
3. Parallel tasks: three chip radios `1` `2` `3`; `More than one task at a time uses more of your plan.` With 3 selected: chip `Uses more of your plan` (glyph plus text).
Changes apply at once with the toast `Saved. Reviewer is now Always.` (Undo); no Save button; no filled primary on this view.
States: loading (skeleton floor and cards); save error (`Could not save. Nothing changed.` `Try again`); mold off (desk with dashed ring, `Brain cannot use this one`).
Keys: `g s`; `Tab` goes floor, Autonomy, Reviewer, Parallel; in a group `j k` or arrows move and `Space` selects; on the floor `h l` between desks, `Enter` opens the mold card.

## 7. Memory

Question: "What does Claude know about this project, and what did my corrections teach it?"

Layout: three columns, 760 px high. Left 700 px `CLAUDE.md` card (mono 13 px, 24 px lines, line numbers; lines learned from send-backs have a 3 px `--lilac` spine and the chip `Learned from T-10` at the line end, which opens the task). Middle 396 px `Suggestions`. Right 320 px `Checks` and `Loop numbers`.
- CLAUDE.md header 44 px: name, `Saved`, `Open in editor` (secondary, `o`). No inline editing; the editor writes.
- Suggestions, 3 rows: proposed line, `from the T-10 send-back, 2 days ago`, `Add` (`y`) and `Drop` (`n`). With a pending row, the first `Add` is the view's one filled primary. Empty: `No pending lines. Send a task back and Claude proposes one.`
- Detected checks: `Test`, `Typecheck`, `Lint`, `Build`, each with the command in mono, `Detected` (mint check) or `Not found` (dim, `Add command`), and `Edit` (`e`).
- Loop numbers (tabular): `Sent back 38 %`, `Time to accept 2 h 10 min`, `Cost per accepted task $0.84`, each with `last 20 tasks`, an arrow glyph with `better than the 20 before`, and a sparkline. Footnote `Computed from your tasks. Nothing is sent anywhere.`
States: no CLAUDE.md (`This project has no CLAUDE.md. Create one with what Claude should always know.` primary `Create CLAUDE.md`); loading; read error (`Could not read CLAUDE.md. It may be open in another program.` `Try again`); no checks (`No checks found. Without checks you are the test suite.` `Add a command`).
Keys: `g m`, `j k` lines or rows, `y` add, `n` drop (toast with Undo), `e` edit a check, `o` open in editor.
Focus order: CLAUDE.md (one stop, `j k` scrolls), Suggestions (roving), Checks (roving); Loop numbers are not interactive.

## 8. Ask

Question: "I have a question about the code and no task yet."

Layout: left 272 px conversation list (Today, Earlier), centre 720 px transcript and composer, right 424 px context card (what was read: names plus folder chips, never paths).
- `Make this a task` is a secondary button in the conversation header and the composer footer (`t`). It opens a panel under the last message: the brief (editable, 5 lines, written from the conversation in plain words), the mode segmented (the brain's suggestion preselected), primary `Create task` (`Ctrl Enter`). After create: toast `Created T-13. Open it (Enter).`
- Composer hint: `Ctrl Enter sends. Esc leaves the box.` Send becomes Stop while streaming (H49); `Jump to latest` when scrolled up.
States: empty (4 starter chips `1` to `4`, heading `Ask about the code`); streaming; stopped (`Stopped. You can send again.`); error (`Claude did not answer. Rate limit reached. Try again at 14:20.`); read-only by default so a permission ask is rare and appears inline.
Keys: `g a`, `i` focus composer, `Esc` leaves it, `t` make a task, `j k` messages, `Ctrl Enter` send, `1` to `4` starters on the empty chat.
Focus order: conversation list, transcript (one stop), composer, context card.

## 9. Empty first-run

Question: "What is this, and what is the first thing I do?"

A project with no tasks. The Control room is visible on day one: the rail says `Nothing needs you.`; the list shows the stage groups with zero counts; the detail is the welcome, centred in a 480 px column: four faces at 56 px (idle, smiling), headline `This is where your tasks live.` (24/650), `Describe what you want. Claude plans it, you approve, a copy of your project is changed, and you accept the result.` Then a static 5-step strip (`Describe`, `Plan`, `Build in a copy`, `Check`, `You accept`). One filled primary `Describe your first task` (`c` or `Enter`). Three example chips (`Fix a bug`, `Add a small feature`, `Understand some code`) open the composer with Quick, Plan, or Ask. Link `Not sure what to ask? Open Ask (g a)`.
Shown only when true, as a quiet card: `This project has no git commits. Urus makes a first commit so tasks can work in a copy.` with `Make the first commit` (asked once); `No checks found yet.` with `Open Memory`.
States: first load (skeleton); git missing (`Git is not installed. Tasks need it to work in a copy.` `How to install`).
Focus order: the primary (autofocus once), example chips, links.

## 10. The rail (Needs-you queue), every ask type

Row 84 px (the oldest ask on `--s-warm`, the others on `--s1`): line 1 asking agent face 20, type label 12/650 in apricot, age at the right (`waiting 41 min`); line 2 task id and title (ellipsis); line 3 the action buttons (32 px high). The filled primary appears on one row only: the oldest ask, and only when no open task has its own ask (`firstAsk()`). If an open task has an ask, its primary lives in the detail action bar and all rail buttons are outline.

| Type | Rail action | Opens |
|---|---|---|
| Permission | `Allow once` (`y`), `Deny` (`n`) | answers in place; toast names the target (`Allowed once: git rm -r src/routes/v0`); a second press within 700 ms is ignored |
| Plan to approve | `Open plan` | 5a |
| Question | `Answer` | section 4, interview |
| Review | `Open review` | 5c |
| Merge conflict | `Open conflict` | 5e |
| Check failed | `See why` | 5b, failure variant |

Rail keys: `j k` move; `y n` act only on the focused Permission row (otherwise the status bar says `y and n answer permission asks only`); `Enter` opens the task and moves focus to its tracker; `l` goes to the list. A Windows notification fires only for a new rail item when the window is not focused.

## 11. Keyboard map (one registry drives keys, the `?` sheet and the palette)

Global: `Ctrl K` palette, `?` sheet, `g t` Tasks, `g s` Studio, `g m` Memory, `g a` Ask, `c` new task, `/` filter or search, `Esc` closes a drawer, leaves an input or closes a form (never discards text silently).
Tasks: `b` list or board; `Tab` and `Shift Tab` between rail, list and detail; `h l` to the neighbour region (inside the tracker `h l` and `[ ]` step through chips); `j k` rows; `Enter` open; `Shift J` and `Shift K` group; `f` plus letter filters.
Task view: `a` approve or accept, `s` send back, `e` edit, `d` discard (plan) or open diff (review), `x` stop, `p` peek, `r` run the check or reviewer, `y n` permission, `o` open in editor, `z` undo the last toast, `1` to `4` interview chips, `Alt 1` to `Alt 3` intake modes.
Conflict rules: `d` means discard in Plan and diff in Review, and the button says which; single-letter keys are ignored while a text input has focus; digits never act inside inputs; `?` inside the editor stays search (team A's rule).
Feedback: after `g` a which-key popover lists the four targets; key hints dock in the status bar and show as `kbd` chips on buttons; icon buttons have tooltips with the chord.
Focus rules: opening a task puts focus on the current tracker chip; closing a drawer returns focus to its opener; approve, accept and send back move focus to the next rail row (or the list when the rail is empty), never to a removed element; toasts never take focus (polite live region); dialogs and drawers trap Tab and set the page behind `inert`; the sticky action bar never covers the focused element (`scroll-padding-bottom: 72px` on the body, H41).

## 12. Cross-cutting rules

- One filled primary per view: Tasks digest `Open the oldest ask`; rail first ask when nothing is open; Task moments `Approve 3 steps`, `Accept task`, `Send back` (form or failed check), `Open in editor` (conflict), `Try again with a new brief` (failed); Studio none; Memory `Add` on the first suggestion; Ask `Create task` only with the panel open; first-run `Describe your first task`.
- Ages on every wait (`waiting 11 min`, tabular) in the rail, the tracker chip and the list row.
- Contrast comes from team A's tokens in both themes (text-3 on s1 5.6 dark and 6.0 light; apricot on tint 7.3 dark and 4.9 light). Smallest text is 12 px and never lighter than `text-3`. Focus ring 2 px `--focus`, 2 px offset. Targets at least 24 x 24; rows 40 to 84 px.
- Motion: only the lamp is ambient; `capMotion()` keeps at most 2 moving faces; tracker chips change in 240 ms (`transform`, `opacity`); under reduced motion the change is instant with the static halo.
- Reflow: under 1280 px the rail collapses to a 48 px strip with the count chip and opens as a popover (`r`); under 1100 px the detail becomes a drawer over the list. Rows grow with text spacing overrides, no fixed text heights.
- No native selects anywhere (segmented, chip radio, popover select from the kit). No raw paths.

## 13. Implementation map (src/renderer)

- `sessions.ts` and `sessions.css`: project frame, sub-tabs (Tasks, Studio, Memory, Ask), cast cluster, loop line, region layout (`.rail`, `.tlist`, `.detail`), region roving and `h l` navigation, filter.
- New `tasks.ts`: rail rows (`railRow()`, `firstAsk()`), list rows with pips (`taskRow()`, `pips()`), stage groups, digest, board view (adapts `board.ts` `kcard()`), drawer reuse.
- New `taskview.ts`: tracker, Brief and interview, Plan card, Steps and evidence, Review (what changed and why, diff stat, evidence timeline, findings), send-back form with the learned line, conflict card, action bar. Reads `Task` from `src/shared/tasks.ts` and `Card.check` from `src/shared/board.ts`.
- `board.ts`: keeps the card drawer only as the board's peek; Accept and Send back move into `taskview.ts`.
- New `studio.ts`: studio floor (from team A's agents floor in `sessions.ts`), autonomy, reviewer, parallel.
- New `memory.ts`: CLAUDE.md viewer, learned-line marks, suggestions, detected checks (from `src/main/board/checkrun.ts`), loop numbers.
- `view.ts`: command registry entries for the keys above, which-key for `g`. `status.ts`: hint per focused region and the live region.

## 14. New patterns to promote into the kit

Each uses existing tokens; no new colour tokens. Stage chip (`.stage`: glyph, label, `--tint` fill), pip row (`.pips`), tracker (`.trk`: chips with connector), rail row (`.rrow`), evidence block (mono, 12 lines, `Show full output`), diff stat bar (`--ok` and `--err` segments plus numbers), sticky action bar (`.abar`), question chip card (`.qchip`), learned-line spine (`--lilac`, 3 px), loop number with sparkline. Stage colours map onto `--lilac`, `--sky`, `--ag-builder`, `--wait`, `--peri`, `--ok`, `--text-3`.

## 15. Prototype requirements (for the HTML)

Screens switcher: Tasks, Tasks board, New task Quick, New task Plan, New task Interview, Task plan waiting, Task running, Task review, Task send back, Merge conflict, Studio, Memory, Ask, First run. Dark and Light, hash links, each screen fills 1440 x 900, one filled primary, at most 2 moving faces.

## Skipped or not checked

Skipped: inline diff comments and merge queue (out of scope in the restructure). Not measured: real contrast of the new stage chips (run it in the browser with the HTML), and whether 400 px is wide enough for the list at 125 % text scaling. Risk: the rail and the list's Needs-you group show the same tasks on purpose (rail answers, list locates); if that reads as repetition, drop the list group and keep only the flag.
