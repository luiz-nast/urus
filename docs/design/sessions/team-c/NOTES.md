# Team C, "The studio at work": notes

Open `index.html` (one file, 1440 x 900, Dark and Light in the prototype pill at the bottom, Screens menu lists all 17 views). `#s=task-c&t=light` in the URL opens a screen directly. Screenshots: `shots/<screen>-<dark|light>.png` (34 files).

## Direction

The studio floor never leaves. Every Sessions tab keeps the cast in view (the 160 px **floor band** on Tasks, a 96 px strip on Memory and Ask, the big floor on Studio, the 148 px **desk shot** on a Task). Tasks are physical: a task being worked sits on an agent's desk, everything that needs the owner is pinned on **the wall** (left column), ready work waits in the list, finished and parked work sits on the shelf (list footer groups).

Opening a task zooms from the desk tile to the desk shot (240 ms, `transform` and `opacity` only, `zoomIn` keyframe; instant under reduced motion). The desk shot carries a whiteboard with the task id, title and the step stickies (done mint, current agent colour, future dashed), so the owner always knows where a task is physically.

One clarity rule balances the life: **only apricot means "you"**. Agents glow in their own colours when they work. Only things that need the owner get the apricot ring, the "!" bubble, the warm glass surface (`--s-warm`) and the one gradient primary. Mode and selection use periwinkle, ok/done use mint, failure uses coral, "no check" uses butter (amber).

Hallmark rules kept: tokens only past the `:root` block (inherited kit literals lifted into `--av-edge` and `--mask-ink`), no `transition: all`, no animated width or height, labels in the UI face, sentence case, no eyebrows, no middle-dot strings, one filled primary per view, focus ring on every control, reduced-motion fallback, no native selects, no absolute paths (only project-relative file names, `urus/T-n`, "own copy of the project").

## Fixed demo data (Atlas API)

Parallel tasks = 2, so there are five desks: the brain, builder, **builder 2**, reviewer, scout (Studio shows the same five and the builder mold spans two desks). 12 tasks:

| Task | Stage | Needs you |
|---|---|---|
| T-15 Add cursor pagination to the orders list | Shaping | Plan to approve (oldest, 11 min, holds the filled primary) |
| T-12 Keep sessions in the store, not in memory | Review | Review (tests pass for steps 1 and 2, step 3 has no check, 1 medium finding) |
| T-16 Remove the old v0 routes | Running (builder 2) | Permission |
| T-17 Draft the API changelog | Shaping (brain asking) | Question |
| T-11 Retry failed webhook deliveries | Running | Check failed |
| T-9 Add a request id to every log line | Review | Merge conflict |
| T-14 Add refresh tokens to the session store | Running (builder, step 2 of 4, check running) | no |
| T-7 Cache currency rates for an hour | Review (reviewer reading) | no |
| T-13 Rename the session cookie to urus_sid | Ready | no |
| T-18 Add rate limits to the public API | Shaping (queued) | no |
| T-8 Add a health check route | Done | no |
| T-10 Rotate the signing key | Parked | no |

## What each screen answers

| Screen (switcher name) | Question | Notes |
|---|---|---|
| Tasks, needs you and list | What needs me, what is moving, what is next? | Floor band, **wall with all 6 items**: ordered by blocking severity (conflict, failed check, permission that stalls a desk, review, plan, question), oldest first only as tie-breaker; the first 2 are full notes, the rest one line each with their own action. List is always grouped by stage (Running 3, Review 3, Ready, Shaping 3, Done, Parked); needs-you is a flag on the row (apricot spine, reason in the second line, "2 need you" on the group header) and a filter chip, never a stage that removes the task. Intake bar shows a one-line hint for the active mode. |
| Tasks, board view | Where is everything? | Six stage columns (Shaping, Ready, Running, Review, Done, Parked). Cards that need you keep their column and get the apricot edge plus the reason. A "Needs you 6" filter chip and the List/Board switch sit above. |
| Intake, Quick / Plan / Interview question | How big is this, how careful should Urus be? | Sheet 760 wide under the animated band. Quick shows the proof command and Start now. Plan shows cost and the Interview suggestion. Interview: question 2 of about 4, four chips; "Something else" (key 4) reveals a text field on the same row; one exit, "Let the brain decide the rest". |
| Intake, from Ask | What does Make this a task carry over? | Same sheet, titled "Make this a task", opens in Plan, with a "Brought over from Ask" block (what was summarised, the 3 files) and the brief as an editable textarea. Esc goes back to Ask. |
| Task, plan waiting | Do I approve this plan? | Plain words, risks, steps each with the proof command and a plain sentence of what it proves; step 3 "No check" with an **Add a check** link that opens the detected checks (test, typecheck, lint, build). Approve is the one primary. On the wall the plan note says "Step 3 has no check", shows cost and time, and its Approve is disabled until the plan is opened. |
| Task, running | What is it doing, is it okay? | Step 1 committed, step 2 live one-liner, check state machine, Peek, **Stop as a quiet ghost button** with the undo line. Faces in the desk shot and the "6 need you" chip open the wall as a drawer (key w) and keep the place. |
| Task, review | Can I accept this? | **Honest verdict**: "Your call: step 3 has no check, 1 medium finding open", checks counted 2 of 3 with step 3 amber on the verdict line. Reviewer's two plain lines (what could go wrong if you accept, what you would notice if it is wrong). What changed and why, ending with "Reviewer agrees: the changes match the plan". Diff stat rows open the editor at the first changed hunk (line shown). Evidence with the failed-then-passed check (round 1 output collapsed), findings with "Show line N". Bar: Accept and merge (primary), "Send back 1 finding" (the count follows the ticks). |
| Task, send back | What do I tell it, and can Urus learn from this? | Panel with **step picker** (Step 1 2 3, preselected from the ticked finding), note prefilled, reason chips that add a phrase to the note (stated), the reset rule in one line (second send-back of the same step starts fresh with a rewritten brief and both reasons), offered CLAUDE.md line, Send back step 2 (primary). |
| Task, check failed | The builder gave up after 2 tries. Now what? | Plain cause, what each try did, a best guess marked "not proven" (CLAUDE.md line 18), failing output collapsed, three actions each with a sentence: **Send back with a note** (primary), Edit the check, Take over in the editor. Coral for the failure, apricot only for the person waiting. |
| Task, merged | Is it done, and what did we keep? | Deliberate end moment: "T-8 is in main", what shipped in plain words, undo window, **Learned stage filled** (the line added to CLAUDE.md, link to Memory), what shipped as file rows, rail fully mint, Back to tasks (primary). |
| Merge conflict in Needs you | Can Urus merge this, if not what do I do? | Same wall with the conflict aged 26 min and the desks showing it; conflict note holds the primary Open in editor, Abort merge needs a confirm, "Nothing was lost". |
| Studio | Who works here and how much freedom do they have? | Floor, Autonomy (two radio cards; the "Always on" rule is plain text with a lock below a divider), Reviewer (segmented items 32 px high, "risky or large" defined: sign-in, data, or more than 5 files, with a live example), Parallel tasks, cast cards, proposal strip. No Save button. |
| Memory | What has Urus learned, and what does it check? | CLAUDE.md with 7 learned lines (each "From T-n" chip opens its task, Remove with an Undo toast), a dashed **preview of where a suggestion lands (line 21)**, pending suggestions (the second says it duplicates line 18), detected checks, the loop in numbers with a plain reading under each ("Lower is better") and "of 11 tasks". |
| Ask | I just want to ask. Can I, and can I turn it into work? | Read-only chat, file chips, "Looked at", **Make this a task** says what it does ("The brief is written from this chat and opens in Plan") and opens the prefilled sheet. |
| First run, empty | What is this, what do I do first? | **Leads with the composer** ("Describe your first task", Make a plan is the one primary). The snapshot is a setup row that says Urus will ask when the task starts, with a quiet "Make snapshot now". |

## Keyboard map (implemented in the prototype unless marked)

Esc is handled before the text-field guard: it closes the innermost layer first (screens menu, wall drawer, intake sheet, send-back panel; in other text fields it blurs), then goes up one level. `Ctrl [` equals Esc. All single-letter keys are off inside fields.

| Scope | Keys |
|---|---|
| Global | `Esc` / `Ctrl [`, `g` then `t s m a`, `n` new task, `Ctrl Enter` primary of the open sheet or panel; `Ctrl K` palette and `?` sheet as designed (not drawn) |
| Roving regions (stage rail, action bars, wall, list, board, band, diff rows) | One tab stop per region; arrows or `h j k l`, `Home End` move inside |
| Tasks | `a` act on the top wall note, `b` list or board, `n` new |
| Intake | `1 2 3` mode; interview `1..4` answer (4 reveals the field), `u` back |
| Task view (any) | `j k` move through the stage rail, `w` open the wall drawer, `p` park, `Esc` back |
| Plan waiting | `a` approve, `e` edit, `x` discard |
| Running | `v` peek, `s` stop |
| Review | `a` accept, `b` send back, `Shift D` open diff |
| Check failed | `b` send back with a note, `e` edit the check, `t` take over |
| Merged | `u` undo merge |
| Memory | `a` add the suggestion, `d` drop it; `z` undoes the last toast |
| Studio, Ask | as designed in SPEC.md (not wired in the prototype) |

Keys act through `data-k` on the visible button, so the chip on the button is the only truth; chips only appear where the key works. Actions confirm in a toast; destructive ones state the undo.

## States (designed, not all drawn)

Drawn: plan waiting, running with check running, review with a failed-then-passed check and an honest partial verdict, send back, **check failed after 2 tries, merged with Learned filled**, conflict, empty first run, disabled Approve with reason on the wall, always-on autonomy rule, the wall drawer (key w, not a separate screen), honest "no check" everywhere. Specified in `SPEC.md`: skeleton wall and rows, filtered empty, tasks file error ("Your work is safe"), stale note, plan failed, plan writing, check timed out, worker stuck, usage limit, reviewer running or failed, nothing changed, conflict after merge checks, CLAUDE.md changed on disk, no CLAUDE.md, no checks found.

## Departures from SPEC.md (deliberate)

- Five desks instead of four plus a dashed slot, because Parallel tasks is 2 in the demo (a real second builder is more honest than an empty slot).
- Spend appears in the sub-tab row only, not again in the status bar (one fact, one place).
- The review's evidence and findings sit side by side in the Main column so verdict, what changed, diff, evidence and findings all fit at 1440 x 900 with the sticky action bar.
- The wall shows all 6 items (2 full notes plus one line each) instead of a cap with "3 more waiting"; the full note is reserved for the two most blocking.
- The review keeps verdict, risk lines, what changed, diff, evidence and findings in one view by putting the risk lines inside the verdict card and collapsing round 1's output.
- The right column no longer repeats the step list; it holds cost cap, autonomy, Open working copy, Park and Discard.

## Implementation map onto `src/renderer`

| Piece in `index.html` | File |
|---|---|
| Tokens (`:root`, light block), `--av-edge`, `--mask-ink`; add the four new patterns `--note` (note surface), `--desk-shot`, `--spine-you`, step sticky squares | `tokens.css` |
| `sub()` sub-tabs, `band()`, `bk()` desk tile, `mini()` strip, leader keys | `sessions.ts` + `shell.css` (keep `desk()` and `lamp()`, add `bk()` for the band) |
| `wallHTML()`, `NT.*` notes, `listHTML()`, `row()`, `boardHTML()`, filter chips, `ibar()` | `board.ts` + new `tasks.ts` (`NT` expanded notes, `NC` one-line rows, severity order `NEEDORD`, stage-grouped `listHTML()`) (reuse `askHTML()` and `firstAsk()`) |
| `sheet(mode,from)` (incl. from Ask), `interview()`, `modes()` | new `intake.ts` |
| `shotHTML()`, `railHTML()`, `taskA/B/C/Failed/Done()`, `sendback()`, `sideCard()`, `drawerHTML()` | new `taskview.ts` + `kit.css` (`.dsh`, `.srail`, `.tmain`, `.sec`, `.stp`, `.evr`, `.fd2`, `.sbp`) |
| `studio()` floor, rules, molds | `studio.ts` (moved from the agents tab in `sessions.ts`) |
| `memory()` doc, suggestions, checks, loop tiles | new `memory.ts`; data from `src/shared/tasks.ts`, `checks.ts`, `board.ts` |
| `ask()` chat, `Make this a task` | `ask.ts` (moved from chat), opens `intake.ts` prefilled |
| `capMotion()`, `applyRove()`/`ROVE`, `back()` (Esc layers), `data-k` key dispatch, `CMD[]` | `view.ts` |
| Toasts with Undo (`toast()`), status line, live region | `status.ts` |
| Stage and check data | `taskStage`, `taskProgress`, `STAGE_LABEL` in `src/shared/tasks.ts`; card `check` field; runner and worktree events in `src/main/board/*` |

## Round 4 polish (what changed)

Honest review verdict and reviewer trust lines; send-back step picker and reset rule; check-failed and merged views; wall shows all 6 by severity; list and board keep stage with a needs-you flag; plan note and plan screen say step 3 has no check, with Add a check; Esc and Ctrl [ work inside fields; task-view keys wired with one tab stop per rail and action bar; right column made actionable; faces and a chip open the wall drawer; Stop quieter; Memory readings, previews, task links and Undo; Studio always-on row, 32 px segments, "risky or large" defined; targets at least 24 px; Ask and first run bridges. Also fixed: 11 icons the kit never defined (warn, back, merge, note, undo, list, loop, pin, branch, lock, book) rendered blank before.

## Lint and checks run

`sloplint --scope app`: 0 FAIL. REFLEX left are 7b (light theme `--s3` is white on raised sheets, inherited from team A's ladder and waived in the stamp) and the dense-tool 24b spacing waiver. Zero console errors on all 17 screens in both themes. Behaviour checked with puppeteer: Esc in the intake textarea and in the send-back textarea, `b` on review, wall drawer with `w` and Esc, Stop toast, `4` in the interview, Add a check toggle; no visible control under 24 px after the zoom-in animation settles.
