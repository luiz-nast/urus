# Sessions design round: owner-persona evaluation

Judge: the owner (Vim user, ~80% vibe coder, wants a company of agents at work, "uma interface foda").
Method: read the spec, DECISION.md, the three NOTES.md, and looked at the teams' own 1440x900 shots (dark and light) for tasks, plan, running, review, send back, interview, studio. Limit: my own Edge launch via puppeteer failed in this sandbox (stale Edge processes), so I did not click the live HTML or capture console errors myself. Keyboard was judged from printed key hints, the status bars and NOTES (each file has one keydown handler; reduced-motion fallback present in all three).

Ten criteria, 0-10 each: (1) I see my company of agents working; (2) I know what needs me; (3) I can answer it in place; (4) I can approve a plan without reading code; (5) I can review work without reading code; (6) the loop feels like it runs itself; (7) beauty; (8) keyboard; (9) honesty (risks, evidence, "not covered"); (10) completeness of states (conflict, failed, discard, restart, empty).

| Criterion | A Timeline first | B Control room | C Studio at work |
|---|---|---|---|
| 1 Company at work | 6 | 5 | 10 |
| 2 What needs me | 8 | 9 | 9 |
| 3 Answer in place | 8 | 9 | 8 |
| 4 Approve plan | 7 | 9 | 8 |
| 5 Review without code | 8 | 9 | 9 |
| 6 Loop runs itself | 7 | 9 | 8 |
| 7 Beauty | 7 | 8 | 9 |
| 8 Keyboard | 8 | 9 | 8 |
| 9 Honesty | 9 | 8 | 9 |
| 10 State coverage | 9 | 8 | 8 |
| **Total /100** | **77** | **83** | **86** |

## Team A, Timeline first: 77

Good
- The story per task (Brief, Plan, Steps, Review, Learned, a face per chapter) reads like a diary of the company. Nice for "what happened while I was away".
- Best honesty rules of the three: verdict computed from findings, and it flips the primary (important finding open: Send back is filled, Accept becomes "Accept anyway"). Three-cell strip Checks / Findings / Not covered. Plain permission sentence ("Builder wants to delete the old v0 routes, 6 files. Inside its workspace, main is untouched").
- Destructive actions are two steps (`a` arms, Enter merges), Undo merge 24 s, discard confirm names what is deleted. Most complete state set (24 screens: discard, restart fresh, merged, conflict still conflicted).
- Interview screen is calm and clear, one question, key caps 1-4.

Bad
- Tasks screen is plain text rows: only 5 faces in rows, no sense of a team. It is the weakest on "company at work". The Studio floor is only on Studio.
- Plan and Review put the decision in a sticky bar over a long scrolling story. The plan card is cut off at the fold (steps 3 and 4 hidden), so I approve what I have not seen. Verdict is good but the body (What changed) is below the strip, then Why is cut.
- Send back opens as a sheet that covers the story; it works but feels heavy.
- The story hides the other tasks (list becomes a 440 px sidebar), so inside a task I lose the Needs-you queue.

## Team B, Control room: 83

Good
- One screen shows the whole loop: Needs you rail (answer in place, Deny n / Allow once y), list by stage with mini pipelines, detail with the stage tracker. I never lose the queue while reading a task.
- The loop digest is the best "it runs itself" evidence: tiles that add up (6+1+1+2+1=11), "38 % sent back, 2 h 10 min to accept, $0.84 per task" with sparklines, "Since you last looked" feed, and "Open the oldest ask  Enter" as the single primary.
- Plan and Review are the clearest for a non-reader: What / Why / Risk rows with severity chips, each step "Passes when ... " in words with the command secondary, estimate next to Approve, Approve subtitle "Step 3 has no check, you test it". Review: verdict strip (Tests, Reviewer, Not checked), tick findings, Send back N finding becomes primary. All fits above the fold with an action bar.
- Best keyboard model (j k, Tab regions, Ctrl 1 2 3 modes, 1-5 for interview, `/` filter, hints on every button, Esc steps back). Narrow layout was drawn too.

Bad
- Agents are the weakest hero: a 4-face cluster in the sub bar and one face per row. Studio is good but nothing animates in Tasks. This misses the owner's stated wish.
- Three columns are dense; at 1440 the rail plus list leave the detail narrow (700 px), and the Needs-you group is repeated in rail and list (collapsed by default, so acceptable).
- Running detail is mostly a checklist; the agent is a small avatar in a card.

## Team C, The studio at work: 86 (winner)

Good
- Only team that answers "do I see my company working": the floor band keeps all five desks (brain, builder, builder 2, reviewer, scout) with live line, timer and cost, the apricot ring on whoever waits for me; the task view keeps a desk shot with a whiteboard of step stickies and the cast on the right, with "6 need you" (key w opens the wall as a drawer) so I never lose the queue. Light and dark both look finished, glass and glow are the most polished.
- "Only apricot means you" is a strong clarity rule; the wall orders by blocking severity and is answerable in place (Open editor, Abort merge, See command, Answer).
- Review is the most honest and plainest: "Your call: step 3 has no check, 1 medium finding open", two-line reviewer verdict ("what could go wrong if you accept", "what you would notice if it is wrong"), diff stat rows that open the editor, evidence failed-then-passed. Accept is primary. Check-failed screen with a "best guess, not proven" is excellent for a vibe coder.
- Studio is the most complete: autonomy, reviewer, parallel, molds with tools, a proposed agent from the brain with Add / Not now.
- Interview as a sheet over the live floor keeps the team in view.

Bad
- The two bands take height: 160 px floor on Tasks and 148 px desk shot on a Task. The list scrolls sooner and review text sits in two small cards; Accept sits below the fold of a dense page.
- No loop numbers (send-back rate, time to accept, cost per task): the efficiency story is told by the company, not by data. Spend is only "$0.29 of $1.00".
- Plan shows the approve button inline at the card foot, not in a persistent bar; step ticking is nice but a little cramped.

## Winner

C. Adopt it as the visual and structural base: floor band, wall, desk shot, review and Studio. It is the only one that gives the "uma interface foda" feeling while keeping the plain-language and honesty standard. B is the safest on loop and keyboard; its pieces should be grafted. A's story metaphor is too passive and hides the queue.

## Grafts

From B
1. Loop digest tiles and the three loop numbers with sparklines ("38 % sent back, 2 h 10 min to accept, $0.84 per task", "oldest left"). Put them under the floor band or in the top bar, and make the tiles stage filters that add up to the total.
2. "Since you last looked" feed (T-7 accepted, T-12 plan written) as a first-open panel on Tasks.
3. Plain "Passes when ..." sentence on every plan step, command secondary; estimate beside Approve and an Approve subtitle "Step 3 has no check, you test it".
4. A persistent bottom action bar on Plan and Review (verdict line left, Send back / Accept right) so decisions never fall below the fold; "Open the oldest ask  Enter" single primary on Tasks.
5. Keyboard: `/` filter, Tab between regions, Ctrl 1 2 3 for Quick / Plan / Interview, 1-5 plus "Something else" in the interview, Esc keeps typed text, `b` board. Region keys only in the status bar.
6. CLAUDE.md "Remember this" as an Off-by-default switch with the effect written out; second send-back state drawn.
7. Narrow layout (below 1200 px) and `empty-rail`, `git-missing`, `first run` screens.

From A
1. Verdict that flips the primary (important finding open: Send back filled, Accept becomes "Accept anyway"), and the Checks / Findings / Not covered strip with each cell scrolling to its section.
2. Destructive means two steps: `a` arms, Enter merges, Undo merge for 24 s, "Revert this merge" later; discard confirm that names workspace and branch and says main is untouched, Cancel focused.
3. Plain permission wording ("Inside its workspace, main is untouched") with command behind "Show command", and the hard-deny note.
4. "Restarted fresh" state showing attempts 1 and 2 with reasons and attempt 3 from scratch; merge-conflict three outcomes with "Nothing was lost" and Open in editor then "Try the merge again".
5. Chapter navigation `[` `]` and a small per-chapter plain summary line, as an optional compact "history" under the Stages rail.
6. Needs-you ordering rule (blocked running work first, then oldest) and the count that reconciles with the marked rows.

Risks to fix in C before build: make the desk shot collapsible (key) so Review gets the height; move Accept into a sticky bar; show loop numbers; verify keyboard in real DOM (roving focus on desks, wall drawer focus trap).
