# Urus Sessions, Team B: "Control room"

Open `index.html` (1440 x 900, self-contained). Screens menu and Dark / Light sit in the dashed Prototype pill in the top bar (dev chrome, does not ship). Hash links: `index.html#review`, `?theme=light`, `?shot=1` hides the Prototype pill (used for the shots). Shots (19 screens, both themes, plus `narrow-review-dark.png` at 1100 px) are in `shots/<screen>-<theme>.png`.

## Round 2 changes (UI polish)

- Review: a verdict strip sits right under What changed and why (Tests 3 of 3 pass with 1 needing a fix, Reviewer 1 Medium 1 Low, Not checked: two servers at once). Findings come next and are selectable; Diff and Evidence are one-line summaries that open on Enter. When a finding is ticked, Send back N finding is the filled primary and Accept is secondary ("Adds this to your project. Undo from Done."). With none ticked, Accept is primary and the bar says findings stay open. Accept shows a toast with Undo (`z`).
- Send back: the panel is in the page flow, the review context stays above it. The chip is now a list of the really selected findings (text visible, each removable), and the reason is pre-filled from them. The CLAUDE.md line is an opt-in labelled switch (Off by default) with the effect written out. A second-send-back state is drawn (`sendback-2`). `Esc` and Back to review return to the review and keep the typed text (the review bar says the note is saved).
- Plan: each step says in words when it passes, the command is secondary; step 3 has Add a check beside the warning; the estimate sits next to Approve and the Approve subtitle says step 3 has no check.
- Tasks: the Needs you group in the list is collapsed by default (it opens when the open task is one of them), so the list is the stage spine. One selection: the list row is highlighted, the rail row only gets an Open tag. Digest tiles are filter buttons with a pressed state and sum to the task total (6 + 1 + 1 + 2 + 1 = 11), each task counted once. Sparklines say "last 20 tasks, oldest left"; trends say the old value.
- Merge conflict: Ask Claude to resolve is the primary, Open in editor secondary, Abort merge says what it does; file names are date files; wording "edited in both".
- Running: one Peek and Stop pair (action bar), the live line says what and why, no `auth` chip, the rail has no filled primary because nothing there is urgent for the owner.
- Intake: modes are `Ctrl 1 2 3`, each mode shows a suggestion with a reason, the interview says "Press 1 to 4 to answer, 5 to type your own".
- Rail: each row says the consequence in plain words ("Run npm install in the T-9 copy"), Deny comes before Allow once, "Open the failed check", header says oldest first.
- New drawn states: `empty-rail` (nothing needs you), `check-failed`, `git-missing`, `sendback-2`. First run has two example task chips and the empty list copy at the top of the list. Memory suggestions say why they exist and what Add does.
- Shell: the status bar shows region keys only (action keys live on the buttons), the Prototype pill moved to the bottom right and hides with `?shot=1`, the header chip tooltip says Working copy, the Learned stage reads "after you decide", future chips have a 3:1 border. Below 1200 px the rail becomes a top strip and the list a drawer behind the Tasks button (drawn in `narrow-review-dark.png`).

## Direction

One screen shows the whole loop. Inside the project frame the Tasks tab has three fixed regions:

1. Rail (288 px): everything that needs the owner, oldest first, each answered in place.
2. List (400 px): every task grouped by stage, a 5-pip mini pipeline in each row.
3. Detail (fills): the open task as a stage tracker (Brief, Plan, Steps, Review, Learned) with the stage's detail under it and an action bar fixed at the bottom.

Nothing hides behind a menu; ages, costs, step progress and check results are printed in the row, and the key for every action is printed on the button and in the status bar. Visual language is team A's (tokens, kit, `av()`, `lamp()`, studio floor, shell), copied in; no new colour, font or radius. New pieces use existing tokens: stage chip, pips, tracker, rail row, evidence, diff bar, action bar, question chip, learned-line spine, loop number with sparkline.

Agents are the hero without a presence strip: one face per rail row (who asks), one per list row (who works), a 4-face cast cluster in the sub bar (ring and lamp only), and the full studio floor on Studio. The same fact is never printed twice on one screen. At most 2 faces move (`capMotion()`).

Stage vocabulary: glyph plus word always, never colour alone. Shaping half ring (lilac), Ready ring (sky), Running dot (builder blue), Needs you apricot square with `!`, Review eye (peri), Done check (mint), Parked pause bars. Chip labels use `--text`; only the glyph carries the colour, which keeps AA in both themes.

## What each screen answers

| Screen (menu name) | Question | One filled primary |
|---|---|---|
| Tasks, loop digest (`tasks`) | What needs me, what is moving, is the loop healthy? | `Open the oldest ask` (rail buttons are outline) |
| Tasks, board (`board`) | Where is everything, what moves next? | `Open conflict` in the rail (oldest ask, nothing open) |
| New task, Quick / Plan (`new-quick`, `new-plan`) | What do I want done, how careful? | `Start now` / `Make a plan` |
| Interview, a question (`new-interview`) | The one question Claude needs | none, the chips are the answers |
| Task, plan waiting (`plan`) | Right plan, what could go wrong, what does it cost? | `Approve 3 steps` |
| Task, running (`running`) | Moving, which step, check passing? | none on purpose (nothing here needs the owner; the rail stays outline) |
| Task, review (`review`, `review-evidence`) | What changed, why, proven, accept? | `Send back N finding` while findings are ticked, otherwise `Accept task` |
| Task, send back (`sendback`) | What is wrong, how do I stop it recurring? | `Send back` |
| Merge conflict (`conflict`) | Why can't it merge, what now? | `Ask Claude to resolve` |
| Studio (`studio`) | Who is on my team, how free, how many at once? | none (changes apply at once) |
| Memory (`memory`) | What does Claude know, what did my corrections teach? | first `Add` |
| Ask, make a task (`ask`) | A question, no task yet | `Create task` |
| First run (`firstrun`) | What is this, what do I do first? | `Describe your first task` |

Plain-language rule: the first card in Plan and Review is "What this will do and why" / "What changed and why", labelled rows (What, Why, Risk) with a severity chip (glyph plus word). Evidence shows failed-then-passed as two lines joined by "Claude fixed it in 1 try". The verdict strip and findings now fit the first screen; `review-evidence` shows it with Evidence open and scrolled.

## Keyboard map

One registry should drive keys, the `?` sheet and the palette (team A's `CMD[]`). Single letters are ignored while a text input has focus.

- Global: `Ctrl K` palette, `?` sheet, `g t / g s / g m / g a` tabs, `c` new task, `/` filter, `Esc` close or leave.
- Tasks: `b` list or board, `Tab` rail, list, detail; `h l` neighbour region (inside the tracker `h l` and `[ ]` step through chips), `j k` rows, `Enter` open (focus to the tracker), `Shift J / K` group, `f` then `r s y v d p` filter, `[ ]` move Ready or Parked in the board.
- Rail: `y` allow once, `n` deny, only on a focused Permission row.
- Task view: `a` approve or accept, `s` send back, `e` edit, `d` discard (plan) or open diff (review, the button says which), `x` stop, `p` peek, `r` run check or reviewer, `o` open in editor, `z` undo, `1` to `4` interview chips, `Alt 1..3` intake modes, `Ctrl Enter` primary in forms.
- Studio: `Tab` floor, autonomy, reviewer, parallel; `j k` and `Space` in groups. Memory: `y` add, `n` drop, `e` edit check. Ask: `i` composer, `t` make a task.
- Focus: opening a task focuses the current tracker chip; approve, accept and send back move focus to the next rail row; toasts never take focus; drawers and dialogs trap Tab and make the page behind `inert`; `scroll-padding-bottom: 72px` keeps the sticky action bar off focused rows.

### What is live in the prototype

Real handlers: `g t/s/m/a`, `c`, `b`, `/`, `j k` and arrows (rail, list, board column), `Enter` on a rail row, `y` and `n` on the focused Permission row (the row leaves the rail, a toast with Undo appears, focus moves to the next row), `a` and `s` on plan and review, `z` undo, `r` and `x` on the conflict, `1` to `5` in the interview, `Ctrl 1 2 3` in intake, `Ctrl Enter` primary, `Esc` (back one level; in send back it returns to the review and keeps the text). Rail, list and board columns use one roving tab stop each (28 Tab presses to reach the detail, was 72) and there is a skip link to the open task. Printed but not wired: `e`, `d`, `p`, `o`, `Shift J/K`, `h l`, `[ ]`, `f` filters.

## States (specified, not all drawn)

Drawn: empty rail, check failed, git missing, second send back, a task in every stage (Shaping with plan and interview, Ready, Running with check running and check failed twice, Review, Needs you in six kinds, Done, Parked), digest, board, all three intake modes, interview, plan, running, review, send back, conflict, Studio, Memory, Ask with the task panel open, first run.
Specified in `SPEC.md`: loading skeletons (3 rail rows, 8 list rows), board read error, filter with no hits, plan failed, starting, waiting for a slot, merge error, accepting, CLAUDE.md write failed, read error, no CLAUDE.md, mold off, streaming and stopped in Ask.

## Honest deviations

- A task stopped on the owner is counted once, under Needs you, in the digest and in the list groups; stage chips on each row still show its real stage. Parallel tasks is 3 in the sample, so T-5 waits for a free slot.
- Interview shows T-6 (an existing task), so its question and chips are adapted to the onboarding brief instead of the generic Settings-page example.
- Review still scrolls a little on top of the verdict, findings, diff and evidence rows, but the verdict and the findings are above the fold.
- Extras beyond the spec, all from data already on screen: "Up next" block in the rail, "Since you last looked" feed in the digest, "What happens next" in the intake, "What to do" in the conflict, "Related tasks" in Ask.
- Contrast was not re-measured after round 2; new pieces use existing tokens only. Not run: Hallmark `sloplint` (it targets pages, not app prototypes), a real-text-scale check at 125 %, a screen reader pass. Contrast was computed in the browser for every text node in both themes; the only misses are the gradient primary buttons, which team A measured (10.4 dark, 6.1 light on apricot).

## Implementation map (src/renderer)

- `sessions.ts` and `sessions.css`: project frame, sub-tabs, cast cluster, loop line, region layout (`.rail`, `.tlist`, `.detail`), region roving and `h l`, filter.
- New `tasks.ts`: `rail()`, `rrow()` with `firstAsk()`, `lrow()` and `nrow()`, `pips()`, stage groups, digest, board (adapts `kcard()` from `board.ts`), 520 px drawer for the board.
- New `taskview.ts`: `trk()` tracker, intake and interview, plan, running, review (what changed and why, diff bar, evidence, findings), send-back panel with the learned line, conflict card, `abar()`. Reads `Task` from `src/shared/tasks.ts` and `Card.check` from `src/shared/board.ts`.
- `board.ts`: keeps only the card peek; Accept and Send back move to `taskview.ts`.
- New `studio.ts` (floor from team A's agents view, autonomy, reviewer, parallel with slots), `memory.ts` (CLAUDE.md viewer with learned spines, suggestions, checks from `src/main/board/checkrun.ts`, loop numbers from `src/shared/format.ts`).
- `view.ts`: command registry entries for the keys above and which-key for `g`. `status.ts`: hint per focused region and the live region.
- CSS: tokens and kit stay in `tokens.css` and `kit.css`; the rail, list, tracker, action bar, diff, evidence and loop-number rules in this file's second half go to `shell.css` or a new `tasks.css`.
