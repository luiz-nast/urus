# Team C, "The studio at work": UX spec for Sessions

UX lead: design-better (H# = heuristic, laws named). Visual lead: Hallmark, on team A's tokens, kit and `av()` faces. Fixed structure: `docs/superpowers/specs/2026-12-03-sessions-restructure.md`. Frame: 1440 x 900, dark and light, demo project "Atlas API", sentence case, English UI copy.

## 1. Direction in one paragraph

The studio floor never leaves. Every Sessions tab keeps a **floor band** (the desks of the brain, builder, reviewer and scout) at the top, and tasks live in physical places:

| Place | What lives there |
|---|---|
| A desk | the task an agent is doing right now (Shaping at the brain's desk, Running at a builder desk, Review at the reviewer's desk when the reviewer is on) |
| **The wall** (left column of Tasks) | everything that needs the owner, as pinned notes. This is the Needs-you queue |
| The tray (a row under the wall) | Ready tasks, waiting for a free desk |
| The shelf (list footer) | Done today and Parked |

Opening a task **zooms to the desk doing it**: the desk's agent, lamp and mug scale up from its floor tile into a 148 px "desk shot" that heads the Task view (240 ms, `transform` and `opacity` only; instant under reduced motion). Leaving (`Esc`) zooms back to the tile. So the owner always knows where a task is physically, and warmth comes from the cast, never from decoration.

Clarity rule that balances the life: **only apricot means "you"**. Agents may glow in their own colours when working; only items that need the owner get the apricot ring, the "!" bubble, the warm glass surface, and the single gradient primary. Everything else is calm.

Laws leaned on: Von Restorff (one apricot primary per view), Common Region (wall, desk, tray are bounded places), Zeigarnik and Goal-gradient (step notes `2/4` on the desk), Peak-End (accept and merge moment), Tesler (Urus runs checks, writes the worktree, drafts the CLAUDE.md line), Hick (three intake modes, three autonomy rows, one next action), Recognition over recall (H48: stage, branch and check always shown in the Task view side column).

## 2. Global chrome (all screens)

| Region | Size | Content |
|---|---|---|
| Top bar | 52 px | team A top bar unchanged |
| Sessions frame | x 12 to 1428, y 52 to 860 | radius `--r-lg`, `--s1` |
| Sub-tab row | 40 px | **Tasks** (apricot count = items on the wall) · **Studio** · **Memory** · **Ask**; right side: spend meter "Spent $0.29 of $1.00" and a ghost button "New task" with `n` chip |
| Floor band | 160 px on Tasks, Ask empty; 148 px desk shot on Task view; 96 px on Memory and Ask; Studio has its own 330 px floor | see section 3 |
| Content | remaining height, never page scroll; regions scroll inside | |
| Status bar | 32 px | one live line from the most active agent, spend, key hints |

Sub-tab keys (leader `g`, which-key popover after 400 ms, team B graft): `g t` Tasks, `g s` Studio, `g m` Memory, `g a` Ask. Number keys are not used for tabs (they answer chips). One Needs-you count appears once, on the Tasks tab (no repeat in the band).

## 3. The floor band (shared component)

Four desks in a row, each 200 x 160 with 12 px gaps, then a dashed "free desk" slot only when Parallel tasks is 2 or 3 (extra builder desks). A desk tile = `av(agent, state, 56)`, lamp, mug, plus under it: agent name (14/600), one task chip (`T-14`) and one line (12 px, max 1 line, ellipsis).

| Desk state | Tile shows | One-liner | Click |
|---|---|---|---|
| idle | dim lamp, smile | "Last: reviewed T-12, 4 min ago" or "Free desk" | opens Studio cast card |
| starting | ring pulse | "Getting ready for T-14" | opens task |
| working | lamp cone, desk glow, prop acts | live one-liner ("Editing src/auth/session.ts"), timer `2:14`, cost `$0.31` | opens the task zoomed |
| waiting on you | apricot ring, "!" bubble, lamp off | "Waiting for you: approve a plan" | scrolls the wall to that note and focuses it |
| done | mint ring, one hop | "Finished step 2 of 4" | opens task |
| failed | coral ring, one shake | "Check failed on T-11" | opens task |
| off | dashed ring, eyes closed | "Switched off in Studio" | opens Studio |

Priority waiting > failed > working > starting > done > idle > off. `capMotion()` keeps two animated faces at most. Reduced motion: static halo, static cone. The brain's desk also holds a small whiteboard that reads "T-15 plan, T-17 question" (task ids only, max 3). The band is a `role="group" aria-label="The studio"`; each desk is a roving-tabindex button (`h l` and arrows move; one tab stop for the whole band).

Zoom behaviour: Enter on a desk with a task opens the Task view with a shared-element transition (desk scales from 200 x 160 to the 148 px strip, sibling content fades in 120 ms after). Without a task it opens Studio. The band is never hidden by a task; the other desks shrink to 64 px avatars at the right of the desk shot so the company is still visible ("B reviewer free, scout idle").

## 4. Screen: Tasks (needs-you queue + status list)

Question answered: **"What needs me, what is moving, and what is next?"** (answered in that order, top-left to bottom-right: F pattern).

### Regions (content area 1416 x 768)
1. Floor band, 160 px, full width.
2. Gap 10. Below, two columns with 12 px gap:
   - **The wall**, 560 px wide, height 516. Header 32 px: "Needs you" (16/600) + count chip + age of oldest ("oldest 11 min"). Notes 8 px apart, each a warm-glass `--s-warm` card with 3 px apricot spine and a type label. Visible cap: 3 notes, scroll inside; footer link "3 more waiting" scrolls the wall.
   - **The list**, 844 px wide, height 516. Header 40 px: filter chips (`All 9`, `Needs you 6`, `Running 1`, `Review 1`, `Ready 1`, `Shaping 1`, `Done 1`, `Parked 1`; radio chips, roving, `1`..`8` not bound, use `f` to focus the chips) and a segmented **List | Board** (`b` toggles). Below it grouped rows, group headers 28 px: stage name + count, order Needs you, Running, Review, Ready, Shaping, Done, Parked.
   - WIP hint under the Review group header when more than 2 wait: "3 waiting for review. Finish one before starting more." (info tone, not error).
3. **Intake bar**, docked at the bottom of the content, 56 px, full width: placeholder "What do you want done?" with the mode segmented control at its right (Quick, Plan, Interview) and `n` chip. Focus or `n` expands it into the intake sheet (section 5).

Heights: 160 + 10 + 516 + 10 + 56 = 752, 16 px slack for sub-tab alignment. At heights over 900 the list grows; the wall grows to 4 notes.

### Wall notes (each is answered in place, one action filled)
Type label (12 px, apricot, with icon) · task chip · title · plain line · actions · age.

| Type | Plain line | Actions |
|---|---|---|
| Plan to approve | "The brain made a plan for T-15: 3 steps, about $0.90. One risk: it changes a response shape." | **Approve 3 steps** (primary), Open plan, Discard |
| Review | "T-12 finished. Check passed. 2 things the reviewer wants you to look at." | **Review T-12** (primary), later |
| Permission | "The builder wants to run `git rm -r src/routes/v0` for T-14." with command in a mono box | **Allow once** (primary), Always for this task, Deny |
| Question | "The brain asks one thing about T-17: where should the changelog live?" | **Answer** opens the interview in the sheet |
| Check failed | "T-11 step 2: the check failed twice. Last error: 2 tests failing in retry.test.ts." | **Open step** (primary), Try again, Park |
| Merge conflict | "T-9 can't merge yet. 2 files changed on main since you started." Files listed: `src/log/index.ts`, `src/log/format.ts` | **Open in editor** (primary), Abort merge (secondary, confirm), Later |

Exactly one filled primary on screen: the **oldest note's** main action (B graft `firstAsk()`). Other notes use the outline apricot `.ow` button. Ages everywhere: "waiting 11 min". When the wall is empty: a tidy wall with a pinned note "Nothing is waiting for you." and a ghost "New task".

### List row (height 52 px, 844 wide)
Columns: stage dot + word 96 · agent face 24 · title (14/600, 1 line) over live one-liner (12, text-3, 1 line) flexible · step progress `2/5` in a 5-dot meter 72 · check state pill 96 ("Check passed", "Check running", "Check failed", "No check", all text plus icon) · cost 56 tabular · age 56. "No check" renders amber with "you are the test suite" as tooltip and in the Task view. Rows for Needs-you tasks carry a "On the wall" tag and no buttons. Row is a roving-tabindex item; Enter opens; `x` parks (confirm toast with Undo, H21).

### Board view (`b`)
The wall becomes the whole board: seven columns (Shaping, Ready, Running, Needs you, Review, Done, Parked), each 192 px wide, same task cards (title, face, `2/5`, check pill, cost), the floor band stays. Needs you column carries apricot. Drag has a button alternative: with a card focused, `]` and `[` move between Ready and Parked, `Enter` opens (H46). Column cap with "+N more". `b` again returns to List. Same list state is preserved (filter, scroll).

### States
- Loading: skeleton wall (3 note shapes) and 6 skeleton rows; floor desks show idle immediately.
- Empty: see first-run (section 14).
- Error: "Couldn't read the tasks file. Your work is safe. Retry · Open details" in the list region.
- Filtered empty: "No tasks in Parked. Everything else is under All."
- Needs-you cleared: toast "T-15 plan approved. Builder is starting step 1." and the next note slides up (200 ms), focus moves to the next note (never to the body).
- Stale: if a note's answer was already given elsewhere, it shows "Already answered on the desk" and fades in 4 s.

### Keyboard
`j k` move in the active region, `h l` move between wall and list, `Enter` open, `a` act on the focused note's main action (Approve plan, Allow once, Review), `d` deny or discard (confirm for discard), `o` open the focused note's task, `f` focus filters, `b` board, `n` new task, `/` filter by text. Focus order: sub-tabs, floor band (one stop), wall (one stop, roving), list filters, list (one stop), intake bar. A second press of `a` within 700 ms is ignored and the toast names the target ("Allowed once: git rm -r src/routes/v0").

## 5. Screen: Intake composer (three modes)

Question answered: **"How big is this, and how careful should Urus be?"**

Sheet: centred over the dimmed Tasks screen, 760 wide, up to 560 high, `--s3`, rim light, focus trapped, background inert. The floor band stays visible and animated above the sheet (not dimmed, only the lists are): the brain's desk lights as soon as the sheet opens ("listening").

Header: "What do you want done?" (20/600). Textarea (min 96 px, auto grows to 200), placeholder "Describe it the way you'd tell a teammate". Below: mode radio cards, 3 across (each 232 x 88):

| Mode | Title | Line | Footer line (live) |
|---|---|---|---|
| Quick | One small change | "One step, no plan to approve. Good for a one-line fix." | "Proof: npm run typecheck (found in this project)" |
| Plan (default) | Plan first | "The brain reads the code, then shows a plan to approve." | "About $0.20 to plan. Nothing changes until you approve." |
| Interview | Ask me first | "The brain asks a few questions, one at a time, then plans." | "Takes about 2 minutes." |

Suggested mode: after 600 ms pause the brain proposes one ("Looks like a one-line fix. Use Quick?" chip) but never switches silently. Selection is keys `1 2 3` while focus is on the cards, or `Alt 1/2/3` from the textarea.

Footer: left ghost "Cancel" `Esc`; middle (Quick only) editable proof field "Proof command" prefilled; right **primary** label depends on mode: "Start now" (Quick), "Make a plan" (Plan), "Start interview" (Interview). `Ctrl Enter` submits.

### Interview state (same sheet, after Start interview)
Left 96 px column: brain face at its desk, state working or "asking". Right: progress "Question 2 of about 4" with 4 dots, the question (18/600), then chips (radio chip group, each a 24+ px tall chip with number): `1 Put it in docs/`, `2 Put it in the README`, `3 Generate it on release`, `4 Something else` (opens a one-line input). Under it a quiet recap "So far: API only, English." (Working memory). `1` to `4` pick a chip and move on at once; `Backspace` or `u` goes back one question (Undo). Footer: "Skip, let the brain choose" ghost, "Stop and write the plan now" secondary. The primary is absent (chips are the action). When done: the sheet closes, the new task T-17 sits on the brain's desk with "Writing the plan", the wall gets a Plan note when ready. Toast "Plan for T-17 coming. You will get a note on the wall."

States: textarea empty (primary disabled with reason in `aria-describedby`: "Describe what you want first"); submitting (button shows spinner "Starting the brain"); brain failed ("The brain couldn't start. Your text is kept. Try again · Check sign-in"); long text (scroll inside textarea); interview error keeps answers.

## 6. Screen: Task view

Layout (1416 x 808 below sub-tabs gives 768): desk shot 148 + 10 gap, then three columns:
- **Stage rail**, 208 px: vertical timeline, one node per stage: Brief, Plan, Steps (with `2/4`), Review, Learned. Node = dot (done mint check, current ring in agent colour, waiting apricot, future outline) + label + one short state ("approved 12:04"). Roving, `j k` or click; current is open.
- **Main**, 800 px, scrolls: the open stage's section on top, earlier stages collapsed to one-line summaries above (Brief: "Move auth middleware to the session store. 3 notes."), later stages greyed below. Current stage opens automatically, never auto-collapses what the owner opened.
- **Side**, 384 px, sticky: "This task" card with: stage word, branch chip `urus/T-14` (copy), "Own copy of the project" (a plain label with ghost "Open in editor", never the path), cost `$0.31 of $0.50 budget` meter, steps list (title + check dot), autonomy note ("Edits allowed in its own copy"). Under it the **desk note** area: the agent speaks here ("builder: Editing src/auth/session.ts").

Desk shot content (148 px): agent at desk (avatar 72 px), lamp, mug, a whiteboard with the task title (T-14, 18/600, 1 line) and step notes `1 2 3 4` as little sticky squares (done mint, current agent colour, future outline), then right: stage chip, cost, and the actions allowed now (Stop; Park). Other three desks as 64 px avatars at the far right.

Header actions (always, right of desk shot): ghost "Back to tasks" `Esc`, ghost "Park" `p`, destructive-quiet "Discard task" in a `...` menu (remove its copy and branch; confirm dialog naming "this deletes its copy and branch urus/T-14; nothing in your project changes").

### Moment A: plan waiting for approval
Desk: brain, state waiting (apricot ring, "!"), whiteboard shows "Plan for T-15". Stage rail: Plan current, apricot.
Main (Plan section, plan card 800 wide):
- Eyebrow "Plan from the brain · read-only, nothing changed yet".
- **In plain words** (16/400, 65ch): "Add a cursor to the orders list so the app can load it page by page instead of all at once. Old clients that ask without a cursor keep working."
- **Risks** (list with severity icons plus words): "Medium: changes the shape of the response. The mobile client reads `orders` directly." "Low: needs a new index; the migration is reversible."
- **Steps** (numbered, each a row with checkbox to include, title, 1-line, **Proof** line in mono: `npm test -- orders`, "edit" ghost):
  1 Add the cursor to the query · proof `npm test -- orders`
  2 Return `nextCursor` in the response · proof `npm run typecheck`
  3 Document the new parameter · proof `none, you check the docs` (amber "No check, you are the test suite")
- Estimate: "About $0.90 and 6 minutes. It will use its own copy of the project."
- Actions: **Approve 3 steps** (primary; label follows checked count), Edit plan (`e`, makes rows editable), Discard plan (`x`, confirm).
Keys: `a` approve, `e` edit, `x` discard, `Space` toggles a focused step, `j k` rows. States: editing (rows become inputs, primary becomes "Save and approve"), approving (button spinner "Starting builder"; success toast names next: "Approved. Builder is starting step 1: Add the cursor"), plan still writing (skeleton and "The brain is reading src/api/orders.ts" one-liner live), plan failed ("The brain couldn't make a plan. It said: ... Try again · Switch to Interview").

### Moment B: running, with steps, live one-liner, check running
Desk: builder working (lamp cone, hat prop acts, desk glow), whiteboard step 2 current. Stage rail: Steps current with `2/4`.
Main (Steps section): each step is a **step card** (full width, 8 px apart):
- Step 1, done: mint check, "Add the cursor to the query", "Committed on its own copy" chip with short hash `a1f3c9e` (copy), proof pill "Check passed · npm test -- orders · 4.2 s", collapsed evidence ("Show output").
- Step 2, running: card gets agent-colour left spine, builder face 28, title, live one-liner (14, one line, streams, ellipsis, `aria-live=off`; a polite update every 10 s), timer `2:14`, cost `$0.12`. A **check strip** below: state machine
  1) "Working" 2) "Check running: npm run typecheck" with indeterminate bar and elapsed `0:07` (timeout shown "up to 2 min") 3) pass "Check passed" or fail "Check failed, builder is trying again (round 1 of 2)".
  Actions on card: Peek (opens the transcript tail in a 360 px drawer, read-only), **Stop** (outline coral, confirm-less, because Undo: "Stopped. Step 2 is back to Ready. Undo"). No filled primary here; the view's apricot is unused until something waits.
- Steps 3 and 4, waiting turn: outline, "Starts after step 2".
Side: cost meter ticks live; no other motion except lamp and prop.
States: permission raised mid-step → the step card gets an apricot "Waiting for you: run git rm ..." with Allow once (primary, now the only filled) and the desk goes apricot; check timed out ("The check took longer than 2 minutes and was stopped. Try again · Edit the check"); worker stuck ("No progress for 3 minutes. Peek · Stop"); offline/limit reached ("Claude hit its usage limit. It resumes at 14:30."). Keys: `s` stop (focused step), `v` peek, `j k` steps.

### Moment C: review (what changed and why, diff stat, evidence, reviewer findings)
Desk: reviewer (or builder when reviewer is off), state done (mint, grin) or waiting if findings are high severity. Whiteboard reads "Ready for you". Stage rail: Review current, apricot.
Main, in this order (Von Restorff: the answer to "can I accept?" comes first):
1. **Verdict line** (20/600) with icon and words: "Ready to accept. Check passed. 1 thing to look at." or "Not ready. The check failed." Under it a three-icon summary: checks 3 of 3 passed (1 needed a second try), reviewer 2 findings, diff 4 files.
2. **What changed and why** (plain words, 65ch, written by the worker, shown first): "What changed: sessions now live in the session store, not in memory. The auth middleware reads them from there. Why: restarting the server no longer logs everyone out." Label "Written by builder. Check it against the diff below." (honest authorship, H50).
3. **Diff summary**: "4 files, +86 −31" with a 4-row stat list (file name relative, bar of green and coral segments with numbers as text, tabular), ghost "Open the diff in the editor" `Shift D`. No inline diff comments.
4. **Evidence**: one row per check: command in mono, result pill, time, "Show output" disclosure. The failed-then-passed case reads, in time order: "Round 1: `npm test` Failed, 2 tests (3.8 s)" with first 6 lines of output; "builder fixed it"; "Round 2: `npm test` Passed (4.1 s)". Pill text "Passed on second try". Typecheck "Passed". Missing check rows: "No check for step 3 (docs). You are the test suite" amber.
5. **Reviewer findings** (when reviewer ran: fresh context, read-only, "Looked at the plan and the diff, not style"): finding rows with checkbox, severity word (High, Medium, Low), file name and line "src/auth/session.ts, line 42", one plain sentence, "Show" opens the editor. Header: "Reviewer found 2 things". Footer of block: "Send selected back (1)". Empty: "Reviewer found nothing to flag." Off: "Reviewer is off for this task. Turn it on in Studio."
6. **Action bar**, sticky at the bottom of Main, 64 px: **Accept task** (primary, label "Accept and merge into main" when all steps accepted, else "Accept step 2"), **Send back** (secondary, `Shift B` or `b`... see keys), right side meta "Merges 4 files into main as one commit. Undo available for 10 minutes" (honest, reversible). Disabled Accept when check failed shows reason line "Accept is off: the check failed. Send it back or open the step." (H22).
Accept moment (Peak-End): desk avatar hops, button becomes "Merged" with mint check, toast "T-12 merged into main. 4 files. Builder's desk is free." with Undo; the task note on the shelf slides in.
Keys: `a` accept, `b` send back, `e` open diff in editor, `Space` toggles a finding, `j k` move. After accept, focus goes to the next review or the wall note.
States: reviewer running ("Reviewer is reading the diff" skeleton rows), reviewer failed ("The reviewer couldn't finish. You can still accept. Try again"), check failed (verdict red, Accept disabled, Send back becomes the filled primary), conflict on merge (task goes to Needs you with the conflict note, see section 7), nothing changed ("The builder changed no files. Send back or discard.").

### Moment D: send back (with offered CLAUDE.md line)
Triggered by `b` or Send back; opens inline as a panel replacing the action bar (no new dialog, Flow), 800 wide, 280 high, focus into the reason field.
- Title "Send back T-12 step 2".
- **Reason** textarea, label "What should be different?", prefilled with the ticked findings as bullets (editable), placeholder "Say it in your own words".
- Chips for common reasons (radio chips, optional): "Wrong approach", "Missing a case", "Too big", "Doesn't match my style".
- **Offered CLAUDE.md line** card (`--s2`, 3 px mint spine): "So this does not happen again, add to CLAUDE.md?" the proposed sentence as an editable single line: "Check the response shape in the mobile client before changing `orders`." Checkbox "Add this line" checked by default for the first send-back; below: "Goes under Learned in Urus. You can remove it in Memory." If the brain has no line: "No line suggested this time."
- Honest reset notice only on the second send back of the same step: "Second time for this step. Builder will start fresh with the brief, the step and both reasons." (info).
- Buttons: **Send back** (primary, `Ctrl Enter`), Cancel (`Esc`). Disabled with reason until reason has text or a finding ticked.
- After: desk builder starting again, toast "Sent back. Builder is starting again with your note. Line added to CLAUDE.md. Undo". The Learned stage in the rail gets the dot and the line.
States: submitting; line edit invalid (empty line unchecks the box); brain slow to propose ("Thinking of a line..." skeleton, never blocks Send back).
Learned section (rail node 5): "Added to CLAUDE.md: ... from T-12, today" and "Nothing learned from this task." when empty.

## 7. Screen: merge conflict in Needs you

Question: **"Can Urus merge this, and if not, what do I do?"**

Tasks screen, wall note at top (oldest, so it holds the one primary): label "Merge conflict", coral icon beside apricot type text (both needed: it needs you, and it is a problem), title "T-9 Add a request id to every log line", line "Can't merge into main yet. Someone changed 2 of the same files since this task started. Nothing was lost: your work is safe on its own copy." Files list (2 rows, relative names, "changed on both sides"). Actions: **Open in editor** (primary), Abort merge (secondary, confirm: "Abort the merge? The task goes back to Review. Nothing in main changes."), Later. After the owner resolves in the editor, a button "I fixed it, finish the merge" appears on the same note; Urus re-runs the checks first and shows "Checking after the merge..." then merges or returns a new note ("Checks failed after the merge"). Desk: reviewer or builder shows waiting. Task view for T-9 shows a conflict banner above the Review verdict with the same actions. States: opening editor (spinner), resolved and verifying, abort done (toast + Undo not offered; says "Aborted. T-9 is back in Review"), conflict again. Keys: `o` open in editor, `x` abort (confirm), `a` focus-act same as other notes.

## 8. Screen: Studio

Question: **"Who works here, and how much freedom do they have?"**

Layout: left 940 px **floor** (hero, 330 high): night window with project dusk, whiteboard with the real task ids, four large desks (avatar 96) with their state; right 460 px: **House rules** panel; below the floor, the **cast** row of four mold cards (each 224 x 220) at the same x as the desks.

Floor desks show the same states and one-liners as the band, plus: "Today: 3 steps, $0.99". Dashed "Room for more" desk appears when Parallel tasks > 1.

House rules (Common Region cards, 12 px apart):
1. **Autonomy** (radio cards, vertical, each 64 px): "Ask before changes" (default: "Claude asks before it edits or runs anything"), "Edits allowed in the task's own copy" ("Edits and test runs go ahead. Anything else still asks."). A third, locked row (lock icon, not selectable): "Always blocked: pushing to a remote, deleting outside the task's own copy". Help line under: "Your own folder is never touched while a task runs."
2. **Reviewer** (segmented): Off · Risky or large tasks (default) · Always. Under: "A fresh reviewer reads the plan and the diff, read-only, and skips style. Costs about $0.10 a task." Live example: "With this setting T-12 got a review, T-8 did not."
3. **Parallel tasks** (segmented 1 · 2 · 3): "How many tasks can run at once, each in its own copy." Note when 3: "More tasks at once means more to review. Keep it at 1 or 2 if you review slowly." (honest, Cognitive Load; not forced).
Changes apply at once with toast "Reviewer is now Always. Applies to tasks from now on. Undo". Settings never need a Save button.

Cast cards: face, name, model chip, role in one sentence, tool chips, switch "Brain may use" (the brain is "Always on"), pencil edit. Keep "New mold" dashed card.
Pending proposal strip (when the brain proposes a mold): apricot-outline strip with "Add agent" and "Not now".
Keys: `h l` between desks and cast cards, `Enter` opens a mold's drawer, `1 2 3` inside a focused segmented group selects, `Space` toggles a switch, `Tab` jumps between the floor, rules, cast (three stops). States: loading skeleton; reviewer model unavailable ("Sonnet isn't available on your plan. Using the default"); read-only while a task is running changing autonomy: "Applies from the next task" tag.

## 9. Screen: Memory

Question: **"What has Urus learned about this project, and what does it check?"**

Layout (96 px floor band on top, then 3 regions at 672 height):
- **CLAUDE.md**, 700 px wide, `--s1` document card, 14 px mono editor view (read-write, `i` to edit like the editor, `Esc` back; or plain click). Learned lines are marked: left 3 px mint spine, a small chip "From T-12, Nov 28" and a ghost "Remove" per line; they sit under the heading "## Learned in Urus". The rest of the file is normal text. A header bar: "CLAUDE.md in Atlas API · 48 lines · 6 learned" and ghost "Open in the editor".
- **Right column**, 676 wide, two stacked cards:
  1. **Pending suggestions** (apricot-outline when any): rows "From T-14: Run `npm run typecheck` before saying a step is done." with **Add** (outline apricot; the filled primary is on the oldest suggestion only) and **Drop**. Empty: "No suggestions. They show up after you send something back."
  2. **Detected checks** table: Name · Command (mono) · Found in · Last result. Rows test `npm test` package.json Passed 4 min ago; typecheck `npm run typecheck` package.json Passed; lint `npm run lint` package.json "Not run yet"; build `npm run build` package.json "Not run yet". Each command editable inline (pencil, `e`) with a "Run now" ghost. Empty: "No checks found. Add one so tasks have proof: tasks without a check make you the test suite."
- **The loop, in numbers** strip across the bottom of right column (or under, 3 stat tiles, each 212 x 96): "Sent back 18%" (2 of 11 tasks), "Time to accept 14 min" (median), "Cost per accepted task $0.62". Each carries a 24-week sparkline with text alternative, plus `n = 11` and the honest line "Too few tasks to call this a trend" when n < 10. Under 3 tasks the tiles say "Not enough tasks yet" with no numbers (H32, no fake precision).
States: file missing ("No CLAUDE.md yet. Create one with the checks below" primary "Create CLAUDE.md"); saving; conflict with external edit ("CLAUDE.md changed on disk. Reload · Keep mine"); load error. Keys: `j k` between lines of learned, `Backspace`/`x` remove with Undo toast, `a` add, `d` drop on the focused suggestion, `e` edit check, `r` run check.

## 10. Screen: Ask

Question: **"I just want to ask something about the code. Can I, and can I turn it into work?"**

Layout: floor band 96 px (scout's desk lit as the answerer, others shrunk), then one 720 px centred column (transcript + composer), matching team A chat; right 320 px "Looked at" panel listing files read as chips (names, not paths).
- Header: "Ask about Atlas API" with note "Read-only. Nothing is changed here." and a ghost **Make this a task** (`t`), always visible, not hover-only (H20). It is the apricot-outline `.ow` button once the conversation contains a proposed change; otherwise ghost.
- Answer blocks stream with Stop as primary affordance while streaming (H49), "Jump to latest" when scrolled up, file references as chips ("src/auth/session.ts, line 42") that open in the editor.
- After an answer that suggests a change, an inline suggestion under it: "That sounds like a change. Make it a task?" with **Make a task** (outline apricot) and "Keep asking".
- **Make this a task** opens the intake sheet prefilled: Brief = a summary the brain writes from the conversation ("From your question about session handling: move the check ..."), editable; mode defaults to Plan; a line "Attached: this conversation (6 messages)". Primary "Make a plan".
- Composer: textarea 3 lines, hint line "Ctrl Enter to send. Esc to leave, then `t` to make this a task." Starters on empty (`1` to `4`): "Where is login handled?", "What does the orders endpoint do?", "Why is the test for retries slow?", "Show me where we read the session token".
States: empty (starters), streaming, stopped ("Stopped. Ask again or edit"), error ("Couldn't reach Claude. Your question is kept. Retry"), limit reached, long thread ("Earlier: 14 messages").
Keys: `i` focus composer, `Ctrl Enter` send, `Esc` leave composer, `t` make a task, `j k` between answers, `y` copies focused code block.

## 11. Screen: first run (empty state)

Question: **"What is this, and what do I do first?"**
Floor band shows all four desks idle with lamps off and a soft "Wake up" breath on the brain only (reduced motion: none). The wall is blank except one welcome note (not apricot, neutral): "This is your wall. Anything that needs you will be pinned here." The list region is replaced by a centred card (560 wide):
1. Title "Give the studio its first job" (24/600), one sentence "Describe something small. Urus works in its own copy of your project, checks the result, and shows you what changed."
2. The intake composer inline (not a sheet), the three mode cards, with example chips that fill the textarea: Quick "Rename the session cookie to urus_sid", Plan "Add pagination to the orders list", Interview "Draft the API changelog".
3. A quiet **Set up** list with three rows and states: "Own copy of your project (git)": if no commits, "This project has no commits yet. Urus makes a first snapshot so tasks can work in their own copy." button **Make first snapshot** (the one primary until done; asked once); "Checks found: npm test, npm run typecheck" (mint) or "No checks found. Tasks will say you are the test suite" (amber); "Claude is signed in" (mint) or "Sign in" button.
Primary rule: while the snapshot is missing, its button is the single primary and the composer's submit is disabled with reason; after that the composer primary is "Make a plan".
Keys: `n` or `Enter` focuses the composer, `1 2 3` modes, `Tab` into Set up.

## 12. Keyboard map (Sessions)

| Scope | Keys |
|---|---|
| Global | `Ctrl K` palette, `?` sheet (leader hints), `g t/s/m/a` tabs, `n` new task, `Esc` back or close |
| Roving regions | `h j k l` and arrows, `Enter` open, `Home End` |
| Wall note focused | `a` main action, `d` deny or discard (confirm), `o` open task |
| Tasks | `b` board/list, `f` filters, `/` text filter, `x` park with Undo |
| Intake | `1 2 3` mode, `Alt 1/2/3` from textarea, `Ctrl Enter` submit, interview `1..4` answer and `u` back |
| Task view | `j k` stage rail, `Esc` back to Tasks, `a` accept or approve (whichever is the primary now), `b` send back, `e` edit plan or open diff, `s` stop focused step, `v` peek, `p` park, `Shift D` open diff in editor |
| Studio | `h l` desks and cast, `1 2 3` in a segmented group, `Space` switch |
| Memory | `j k` learned lines, `a` add suggestion, `d` drop, `e` edit check, `r` run check |
| Ask | `i` composer, `t` make a task, `j k` answers, `y` copy code |
Rule kept from team A: one command list (`CMD[]`) binds keys, fills the `?` sheet and the palette. Keys act only on the focused object and name the target in the toast. Vim users: `a`, `b`, `d`, `x` are no-ops when nothing is focused (no hidden destructive default).

Focus order, Tasks: sub-tabs, "New task", floor band (1 stop), wall (1 stop), filters, list (1 stop), intake bar. Task view: header actions, desk shot (1 stop), stage rail (1 stop), main (sections in order; the primary action is the last stop before the side card), side card. Dialogs and the intake sheet: focus to the first field, trap, Esc returns to the opener.

## 13. Accessibility and craft checklist

- One filled primary per view, chosen by data (oldest ask), the rest outline.
- Never colour alone: desk state has ring, lamp, face, motion and a word; check pills carry icon and text; severity uses words.
- AA both themes using team A tokens (`--apricot` light `#a63e12`, `--mint` `#0a6f52`, `--coral` `#b02358`); text floor 12 px; targets 24 x 24 minimum; focus ring `--focus` 2 px.
- Motion 120 to 320 ms, `transform` and `opacity` only, `capMotion()` max 2 animated faces, reduced-motion stops all and keeps static halo and cone.
- No native selects (segmented, radio cards, chips). No raw paths: only project-relative file names, branch `urus/T-n`, and "own copy of the project" for the worktree; absolute paths never render.
- Plain language first for a 80% vibe-coder owner: every Review starts with verdict, then what changed and why, then risks and honest evidence (including a failed first try and "no check" amber).
- New Patterns to promote via the Design System skill: `--note` (wall note surface, `--s-warm` plus 3 px spine), `--desk-shot` (148 px zoom strip), `--spine-you` (apricot spine), step-sticky-square tokens for the whiteboard.

## 14. Implementation map (src/renderer)

| Piece | File |
|---|---|
| Sub-tabs (Tasks, Studio, Memory, Ask), floor band, leader keys | `sessions.ts` + `sessions.css` (replace chat/agents/kanban tabs; keep `desk()`, `lamp()`) |
| Wall notes, list, board view, filters, WIP hint | `board.ts` (reuse `askHTML()`, `firstAsk()`, roving), new `tasks.ts` |
| Intake sheet, interview chips | new `intake.ts` (reuse dialog and chip radio from `styles.css`) |
| Task view (desk shot, rail, steps, review, send back, learned) | new `taskview.ts` + `taskview.css` |
| Studio floor, house rules, cast cards | existing agents code in `sessions.ts` moved to `studio.ts` |
| Memory (CLAUDE.md, suggestions, checks, loop numbers) | new `memory.ts`; data from `src/shared/tasks.ts`, `checks.ts`, `board.ts` |
| Ask | existing chat code in `sessions.ts` moved to `ask.ts`, adds "Make this a task" |
| Commands, `?` sheet, palette, `capMotion()`, `rove()` | `view.ts` (`CMD[]`) |
| Toasts, status line, live region | `status.ts` |
| Tokens | `styles.css` / `tokens.css` (add the four New Patterns) |

Data: tasks and stages from `src/shared/tasks.ts` (`taskStage`, `taskProgress`, `STAGE_LABEL`), cards as steps from `src/shared/board.ts`, check state from the card `check` field, runner and worktree events from `src/main/board/*`.
