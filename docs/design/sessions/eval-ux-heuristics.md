# Sessions design round: UX heuristics evaluation

Judge: UX heuristics (design-better: H1-H50 and the Laws of UX). Prototypes opened in Edge headless at 1440x900, every screen in both themes (A 48 pages, B 38, C 34), plus 1280x720 and 1100x760 on six key screens each. Automated checks: horizontal overflow, console errors, filled primaries per view, target sizes, Tab order and focus ring, key presses on Tasks. The contrast scan produced many false positives on gradient buttons, so contrast below is judged from the real tokens and shots, not the scan. Prototypes were not edited.

## Verdict

Team A "Timeline first" wins, 83 of 100. Team B "Control room" 74. Team C "The studio at work" 71.

A is the only prototype that holds one job per screen. The owner reads a task top to bottom in plain words and decides at one place, the sticky ask bar. B shows the whole loop at once, which is excellent for a power user and heavy for a 80% vibe coder. C is the most alive and the best at "a company of agents", but the Task view pays for it with 250 px of chrome, nested scrolling and the smallest type.

## Criteria (10 criteria, 10 points each)

1. Every loop step has a home
2. State clarity (system status, honest verdicts)
3. Cognitive load on the Task view
4. One clear decision and honest evidence (H1, Von Restorff)
5. Keyboard and focus
6. Accessibility (contrast, targets, colour not sole signal)
7. Layout integrity (overflow, clipping, narrow widths)
8. Buildability on the existing renderer
9. Fit for the owner (plain words, "what changed and why", risk)
10. Agents at work, Hallmark fidelity

| Criterion | A | B | C |
|---|---|---|---|
| 1 Loop coverage | 9 | 9 | 9 |
| 2 State clarity | 9 | 8 | 8 |
| 3 Task view cognitive load | 8 | 6 | 5 |
| 4 Decision and evidence | 9 | 8 | 7 |
| 5 Keyboard and focus | 9 | 8 | 7 |
| 6 Accessibility | 8 | 7 | 6 |
| 7 Layout integrity | 8 | 8 | 6 |
| 8 Buildability | 8 | 6 | 5 |
| 9 Owner fit | 9 | 8 | 8 |
| 10 Agents and Hallmark | 6 | 6 | 10 |
| **Total** | **83** | **74** | **71** |

## Evidence per team

### Team A, Timeline first (83)

What is strong
- Every loop step has a home: intake (Quick, Plan, Interview as radio cards with `1 2 3`), plan, steps, check, review, send back with the CLAUDE.md line, restart fresh, merge, Learned, plus conflict, failed twice, permission, discard confirm, first run. The spec's eight steps map one to one onto the chapters Brief, Plan, Steps, Review, Learned (Law of Common Region, H4).
- Cognitive load (Hick, Miller, Occam): one story column, only the current chapter open, a chapter index on the left, decisions only in the sticky ask bar. Per screen there is one filled primary, chosen by data (verified: 0 or 1 on every view, 0 only on Running, Studio, Interview, Restart, Ask-stream, where nothing needs the owner). This is H1 done properly.
- Honest verdict (H32, Cognitive Bias, no dark pattern): "Not ready: 1 important finding open" turns Send back into the filled primary and Accept into "Accept anyway". The same sentence leads the Review chapter, the subtitle, the queue row and the bar. B and C do not demote Accept this way.
- Destructive actions need a second step (H21, H22): `a` arms Accept, Enter merges; `y` then Enter for Allow once; Discard names what is deleted; Undo merge for 24 s. Cancel has focus in the discard dialog.
- Plain language is the best of the three: "Builder wants to delete the old v0 routes, 6 files. Inside its workspace, main is untouched.", command behind Show command, "You are the test suite" on a step with no check, "Not covered" always present.
- Keyboard (H37, H38): measured on Tasks, `j` moves focus down the queue rows, `Enter` opens, `Esc` goes back, `n` opens intake, `b` toggles the board, all working. Tab walk showed a ring on every stop (0 stops without a ring across 48 pages). Sheets trap focus and return it to `#b-send` and `#b-disc`. The status bar shows the keys of the focused region (H48).
- Layout: no horizontal scroll and zero off-viewport items at 1280x720 and 1100x760 on Tasks, Review, Plan, Memory, Running (one item at Studio). One column degrades naturally.
- Console clean on all 48 pages. Smallest text 12 px, none under 11.

What is weak
- Review above the fold: only verdict and strip show; "What changed" is cut by the sticky bar. The owner must scroll for the thing he cares about most (Selective Attention). Fix: verdict plus What changed and why in the first screen, strip below.
- The status chip says "Running" for T-9 whose builder is stopped (H17 mismatch with the sentence under it). The notes say stage is derived; the chip should say "Running, stopped" or use the Needs-you word.
- Focus is lost to the body after `Enter` opens a task (measured: activeElement is body). Move focus to the chapter of the waiting step (H37, WCAG 2.4.3).
- A few targets under 24 px: breadcrumb "Tasks" 37x18, "Add the missing check" link 17 px tall, "from T-12, 3 Dec" chips 20 px (H39). The Dark/Light pill is prototype chrome, ignore.
- Remember-this toggle in Send back defaults to On, so every send-back writes a rule for all future tasks. A wrong rule pollutes CLAUDE.md. B's Off by default is safer (Cognitive Bias, H22).
- Faces sit on a 2 px spine, so agents are present but quiet. The owner asked for "a company at work"; only Studio delivers it (criterion 10 is the cost of this choice).
- `?`, `gg`, which-key, `Ctrl K` are specified but not wired (honestly stated in NOTES).
- Studio: the footer line "Agents are files in .claude/agents" sits on the card edge, a small collision.
- The failed screen's scrolled shot clips a chapter header under the title (partial face and half a line visible at the top of the scroller).

### Team B, Control room (74)

What is strong
- The whole loop on one screen: rail (needs you, oldest first, answered in place), list by stage with 5-pip mini pipeline, detail with a 5-stage tracker and a fixed action bar. Best for a power user who scans (Pareto) and for "where is everything".
- Review fits in one screen: What changed and why (What, Why, Risk with a severity chip), the three-part strip (Tests, Reviewer, Not checked), selectable findings, Diff as a bar, Evidence collapsed, action bar. When a finding is ticked Send back becomes primary and the bar says why. Accept states its consequence: "Adds this to your project. Undo from Done."
- Send back: Off by default for the CLAUDE.md line, selected findings listed and removable, Esc keeps the typed text. Best in class on trust (Postel, H21).
- Interview: chips with `1` to `4`, `5` for your own words, "The interview is kept in Shaping if you leave." Clear and recoverable.
- The only prototype that designed a narrow state: below 1200 px the rail becomes a top strip and the list a drawer (shot `narrow-review-dark.png`). Measured at 1100: 7 items cross the viewport edge, which is the strip scrolling sideways, and "Plan to approve" is cut at the right (H9 partial).
- Tab and focus: no stop without a ring across 38 pages; Tab moves region to region; `j k` and `Enter` work on the rail and list (measured), `Esc` returns to the list, `b` toggles the board.
- Console clean.

What is weak
- Cognitive load on the Task view is the highest of the three outside C: three regions at once (rail with 6 asks, list with 11 tasks, detail), digest tiles, loop numbers. The detail pane is fine alone, but the owner never gets to be in just one task (Cognitive Load, Choice Overload, Miller). On Tasks the right pane is half empty while the left is crowded.
- Duplicated state (H48, state clarity): a task appears in the rail, in the list "Needs you" group, and again in its stage; the Needs-you group in the list is expanded in several shots even though the notes say collapsed by default. The count 6 is stated four times on one screen (tab badge, rail, list group, headline).
- Targets: the "Filter tasks / All / Needs you" chips are 22 px high, copy-branch icon 20x20, remove-finding 18x18 (H39). 
- `Accept task` and `Send back` are both large buttons in the bar; the secondary is nearly as heavy as the primary on dark (Von Restorff diluted).
- Agents are small faces in rows and a 4-face cluster; no studio feel outside Studio.
- `?`, `n` and the which-key behaviour are not wired in the prototype (only some keys are).
- Buildability: a fixed 288 + 400 + fluid three-pane layout is a large change to the renderer's single-panel Sessions views.

### Team C, The studio at work (71)

What is strong
- Best answer to "uma interface foda": the floor band keeps the cast in view, tasks sit on desks, the wall holds everything that needs you, the desk shot has a whiteboard with the task id and step stickies. Faces show state (worried builder on a failed check). Reduced motion handled.
- Needs-you wall: all 6 asks, ordered by blocking severity, typed with one action each, "All 6 are here. Most blocking first, then oldest." Needs-you stays a flag on rows, never a stage that hides the task (a real correction to a state-clarity trap).
- Honest copy: "Your call: step 3 has no check, 1 medium finding open", the reviewer's two plain lines (what could go wrong, what you would notice), "Best guess, not proven" on the failed check. These are the best honesty details in the round.
- Peak-End: "T-8 is in main." with what shipped, the learned line, undo window, Learned stage filled. Best end moment.
- Interview as a focused sheet with 4 progress segments, `1` to `4`, Backspace to go back, "Let the brain decide the rest".
- Esc closes the innermost layer first (menu, wall drawer, sheet, panel), then goes up a level.

What is weak
- Task view chrome: the 148 px desk shot plus the 40 px bar leaves about 540 px for three columns at 900 high. Review then nests scrolls: Evidence is clipped at the bottom edge ("Step 3" row half cut), findings scroll inside their card, file names are truncated ("src/auth/session.ts fr…"). Cognitive Load and Selective Attention suffer; the main job competes with a lively header (H5 not respected on this screen).
- Accept is the filled primary while a medium finding is open and Send back 1 finding is secondary. The verdict text is honest, the button hierarchy is not (H1 against the evidence; A computes this, C does not).
- Type and targets (H11, H14, H39): measured 8 text nodes at 10 px, "Back to tasks Esc" 113x21, "Park p" 53x21, "6 need you w" 86x19, the "More" kebab 20x22. Muted mono labels in light, for example "3.8 s", measure about 2.4:1 against the panel. "Failed, 2 tests" 3.2:1 on its chip.
- Layout: no narrow design. At 1100x760 two to six items cross the edge on Tasks, Memory and Studio.
- Keyboard: `j k` do nothing on the list (measured; the notes list `a` for the top note and `g` chords instead), so there is no row navigation, which a Vim user will feel at once. `?` and Ctrl K are "designed, not drawn".
- Sub-tabs are text only, no icons; the floor band makes the area read as a game board rather than a work tool when the owner just needs to approve a plan. Persistent animated faces add continuous motion (capMotion helps) and a real cost to build and run.
- Buildability: five desks with SVG characters on every Sessions tab, a zoom transition, the whiteboard and the wall drawer are a large new component set on top of the shell.

## Loop step by team

| Step | A | B | C |
|---|---|---|---|
| 1 Capture (Quick, Plan, Interview) | Intake page, radio cards, `1 2 3`, interview chips | New-task modes with a suggestion and reason, chips in the detail | Intake sheet, interview sheet, "from Ask" sheet |
| 2 Plan gate | Plan chapter, Ask why, Change, Remove per step, one bar | Plan card, step in words, Approve subtitle says step 3 has no check | Plan card with tick boxes, Add a check opens detected checks |
| 3 Define done | Checks this plan will run in the rail; "You are the test suite" | Passes-when sentence per step | Proof command and a sentence per step |
| 4 Isolate | Rail "Its own workspace", branch in tooltip | Branch chip `urus/T-n` in header | Branch chip, Open working copy |
| 5 Execute | Step beats, live check row, two stops with scope | Hero line with timer, step list, Stop and Peek | Desk shot, stickies, ghost Stop, Peek |
| 6 Verify with evidence | Evidence rows, failed then passed, Not covered | Evidence collapsed, tests/reviewer/not checked strip | Evidence panel, round 1 collapsed, reviewer plain lines |
| 7 Human gate | Verdict computed, ask bar, armed Accept | Findings ticked, bar says why | Accept primary, Send back 1 finding, undo line |
| 8 Learn and reset | Chips, editable CLAUDE.md line, restart fresh chapter | Off-by-default toggle, second-send-back state | Step picker, reset rule line, offered line |
| Extras | Conflict, failed twice, discard, first run | Conflict, check failed, empty rail, git missing | Conflict, check failed, first run |

All three cover all eight steps. B and A draw more failure states; C draws fewer.

## Heuristic and law citations (most decisive)

- H1 and Von Restorff: A passes, B dilutes, C inverts when a finding is open.
- H21 and H22: A (arm then Enter, discard names what dies), B (Off by default, undo from Done). C asks only on Abort merge.
- H28 four states: A names loading, error, signed-out, empty Memory in CSS; B draws empty rail, git missing; C draws the fewest.
- H37 and H38: A best wired, then B, then C (no row nav). All three lose focus after Enter opens a task.
- H39: B 22 px filter chips, A a few 17-20 px links, C 19-21 px chrome buttons.
- H14 and H11: C has 10 px text and weak muted mono in light.
- H9: B designed narrow; A degrades naturally; C does not.
- H48 and Working Memory: A repeats the verdict in four places on purpose (good); B repeats Needs-you state in rail, list and tabs (noisy).
- H49 and H50: A Ask stream shows a caret, a disabled composer, Stop with Esc; B and C have no streaming shot.
- Hick, Miller, Cognitive Load: A one column wins; B three regions; C floor plus three columns.
- Peak-End: C best, A second, B toast with Undo.
- Zeigarnik and Goal-Gradient: all three show step progress `2/5`; B and C add pips and stickies.

## Winner

Team A. It is the only one where the owner can do the whole loop reading one thing at a time and the interface never lies about readiness. Its weaknesses (review above the fold, a few small targets, a quiet cast) are cheap to fix and do not need a new layout.

## Grafts, in priority order

From C (to lift criterion 10 without damaging the Task view)
1. A slim Task header: 56 px strip with the agent face, the T-id and the step stickies (done mint, current agent colour, dashed future). Not the 148 px desk shot.
2. Tasks tab: an optional 96 px floor band, collapsed by default, expanded by one key, so the "company" is one glance away. Keep A's Needs-you queue as the lead.
3. Reviewer's two plain lines in Review: "what could go wrong if you accept" and "what you would notice if it is wrong".
4. "Best guess, not proven" on a failed check, with the CLAUDE.md line it relates to.
5. The merged moment: "T-n is in main." plus what shipped as file rows, the Learned line and the undo window, folded into A's mint bar.
6. Interview progress segments, Backspace to go back, "Let the brain decide the rest".
7. Memory: preview of where a suggestion lands (line number) and duplicate detection on suggestions.
8. Send back: the step picker preselected from the ticked finding.
9. Esc closes the innermost layer first, as a rule for the whole area.
10. A "Brought over from Ask" block when Make this a task opens the brief.

From B
1. Remember-this toggle Off by default, with the effect written out. Do this before build.
2. Findings list with remove buttons in Send back, and Esc keeping the typed text (A has Esc keep; add the removable list).
3. "Passes when ..." sentence in every plan step, command secondary.
4. Digest tiles as filters with a pressed state, only if the Tasks header needs a summary.
5. A narrow-width plan: A already degrades; adopt B's rule that below 1200 px the queue becomes a top strip.
6. Interview: "Press 1 to 4 to answer, 5 to type your own", and "The interview is kept in Shaping if you leave."
7. Loop numbers wording: sparklines say "last 20 tasks, oldest left", trend says the old value.

Fixes to A before build
1. Move What changed and why above the strip, so the first screen at 1440x900 reads verdict then change.
2. Rename the "Running" chip when stopped or waiting; never contradict the sentence below it.
3. Return focus to the waiting chapter after Enter opens a task; announce the change in the status bar.
4. Raise breadcrumb, "Add the missing check" and "from T-n" chips to 24 px targets.
5. Default the CLAUDE.md toggle to Off.
6. Wire `?` and `Ctrl K`, because the registry is cheap (B and the round-3 shell already have `CMD[]`).
7. Fix the Studio footer collision and the clipped chapter header in the scrolled failed state.

## Skipped or not checked

- No live run against real Claude; judged prototypes only.
- Contrast was judged from tokens and shots, because the pixel scan could not resolve gradient backgrounds; real fails flagged only where the colour was clearly low (C light muted mono).
- Screen reader output and reduced-motion behaviour were not run.
- Time spent on a subset of keys (`j Enter Esc n b ?`) on Tasks only; deeper key maps (Review, Send back) taken from the notes except where the shots showed otherwise.
