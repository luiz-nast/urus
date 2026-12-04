# Sessions design round — planner decision

Judges split: owner persona picked C (86 / B 83 / A 77), UX heuristics picked A (83 / B 74 / C 71). Evaluations: `eval-owner-persona.md`, `eval-ux-heuristics.md`. I looked at the Tasks and Review shots of all three.

## Base: team C, "The studio at work"

The owner's stated goal is to see a company of agents working. C is the only one where that is true on the main screen: the floor band (one desk per agent, live line, timer, cost, apricot ring on whoever waits for the owner), and the rule "only apricot means you". `team-c/index.html` and `team-c/NOTES.md` are the source of truth for layout and visual language, with the fixes and grafts below.

## Fixes to C (from the UX judge)

- Task view chrome is too tall. Inside a task the floor band collapses to one compact strip (about 72 px): the task's agent desk, the whiteboard stickies as step dots, the cast as small faces, "N need you" (key `w`).
- No nested scrolling in the Task view: one scrolling column; the action bar is sticky at the bottom.
- No text under 12 px; small mono labels keep AA contrast.
- Targets at least 24 px high.
- Focus moves into the opened task (the current stage), and returns to the row on Esc.

## Grafts

From A (`team-a/index.html`):
- Verdict computed from findings. An open important finding makes "Send back N finding" the filled primary and Accept becomes "Accept anyway". Same sentence in the queue row, the header and the action bar.
- Destructive actions are armed: `a` arms Accept, Enter merges; `y` then Enter for Allow once; Discard names the workspace and branch and says main is untouched; Undo merge.
- Permission in plain words ("Builder wants to delete the old v0 routes, 6 files. Inside its workspace, main is untouched."), command behind "Show command".
- The home headline sentence on Tasks ("5 things need you. 2 tasks are running. You spent $1.42 today.").
- The extra states: step failed twice, restarted fresh after the second send-back, merged with Learned filled, discard confirm, first run without a commit ("Make the first commit" is the primary), conflict with three outcomes.
- Plan bar: "4 steps, 1 without a check, about $0.60" with "Add the missing check"; every planner-written check command is visible before Approve.
- WIP hint: "2 tasks wait for review. Finish those before starting more."

From B (`team-b/index.html`):
- Review body: What changed / Why / Risk as labelled rows; verdict strip Tests · Reviewer · Not checked; tickable findings before Diff and Evidence, which are one-line summaries that expand.
- Each plan step says in words when it passes; the command is secondary.
- Loop numbers (send-back rate, time to accept, cost per task) with sparklines, on Memory and as a small line in the Tasks header.
- Send back in the page flow (not a sheet), reason pre-filled from ticked findings, the CLAUDE.md line as an On/Off switch shown verbatim and editable.
- Keys: `j k` rows, `Tab` regions, `1`-`4` interview answers, `/` filter, `b` board, `n` new task, `w` needs-you wall, hints in the status bar.

## Screens to build

Tasks (floor band, Needs-you wall, list by stage, board toggle, composer with Quick / Plan / Interview), Task view (Brief, Plan, Steps, Review, Learned), Studio, Memory, Ask.
