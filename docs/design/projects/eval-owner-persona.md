# Owner-persona evaluation: round P1 (Projects, Sessions, Agents, Kanban)

Judge: the owner. 80% vibe coder, Vim user, has lost track of his own projects, and wants a lobby of agents working like a company so he can come back with full force.
Method: opened each `index.html` at 1440x900 in the built-in browser and clicked through Home, New project, the urus project window (Sessions / chat, Agents, Kanban, a card drawer for Doing / Needs you / Review) and the project Editor search. I checked the light twin on team C. I read all three NOTES.md files. I did not edit the designs.

## Criteria (1 to 10)

1. **Morning pull**: do I want to open it every morning? Does it feel like *my* studio, with a team that lives in it?
2. **What is happening now**: can I see who is doing what at a glance, from any screen?
3. **What needs me**: is my queue obvious, and can I act on it right there?
4. **Beauty / Calm Night**: is it modern, calm and warm, with nothing that looks like a 2010 square grid?
5. **No confusion**: plain words, clear layout, no overflow or clipping, and I always know where I am.
6. **Brief coverage + keyboard**: does it show every screen the brief lists, with Vim-style keys and `?`?

## Scores

| Criterion | A · Mission Control | B · Talk first | C · The studio |
|---|---|---|---|
| 1 Morning pull | 6 | 7 | **9** |
| 2 What is happening now | 7 | 7 | **9** |
| 3 What needs me | **9** | 8 | 8 |
| 4 Beauty / Calm Night | 6 | 8 | **8** |
| 5 No confusion | 5 | **9** | 8 |
| 6 Brief coverage + keyboard | 8 | 8 | **9** |
| **Total (of 60)** | **41** | **47** | **51** |

## Winner: team C, "The studio"

This is the one I would open every morning. Agents have names and desks: Brain, Mira, Iris and Tomás. The "At their desks" strip stays at the top of Chat, Agents and Kanban, so the company is always in the room. The lamp glows while an agent works and turns into an apricot ring when it waits for me. I learn that one signal once and then read it everywhere.

The studio floor with **free desks** ("reviewer is off duty · Ask Brain to pull reviewer") is the most literal "lobby of agents in a company" of the three. Books on shelves, with the spine colour carried into the project window, make my lost projects feel like objects I own again.

The home page opens with "3 agents at work in 2 projects. 3 things wait for you." That one line gets me back on track.

Weak spots to fix while grafting:

- At 1440 px the Kanban's Done column is clipped at the right edge.
- On Home, the books are small and the pink plank is heavy, so shelves feel sparse with a lot of empty floor.
- The home Needs-you rows can only open a project. None of them can be answered in place.

### Why not B
B is the cleanest and least confusing of the three. Its chat-first layout, its lobby and its Kanban are all tidy, and nothing overflows. But it reads like a very good chat app, not a place with a team in it. The agents are "builder #2" rather than colleagues. Presence lives only in a small pulse pill, so on the Editor or Kanban I lose the feeling that people are working. B's shelves are plain card rows with a thin plank.

### Why not A
A has the strongest attention model: a Needs-you lane that answers plans, permissions and new agents in place. But the 400 px chat dock squeezes the board at 1440. Kanban cards are cut off and get horizontal scrollbars, and on the Agents roster the model chips overlap the card edge. The sessions list hides in a dropdown, and Home looks like a generic grid of cards. It is capable, but it feels crowded.

## Grafts onto C (best ideas from A and B)

1. **Non-card asks in the Needs-you column** (from A). A's Needs-you lane holds the plan approval, the new-agent proposal and the permission next to real cards, each with its buttons in place. Source: `team-a/index.html` `laneItem()` around line 484, plus the lane render around line 476. In C, the Kanban Needs-you column (`team-c/index.html` around line 742, the wall render) shows only card C-13. Add the pending plan and the db-migrator proposal there as ask-chips, so the wall becomes my single queue.
2. **Answer from home: "Allow once" on the cross-project strip** (from B). `team-b/index.html` line 594 puts `Allow once` right on the home Needs-you row, next to `Open`. In C, the home lobby rows can only open a project. Add the one-click answer for permissions (and "Look" for reviews) so a morning check takes 10 seconds.
3. **Toast that says where the card went** (from A). After an action, A shows toasts like "Allowed. Builder is back to **Doing**" and "Denied. Card moved to **Blocked**". Source: `team-a/index.html` lines 622 and 653. Apply this to C's allow / deny / accept / send-back handlers, so every decision confirms its effect in plain words.
4. **Peek on a working agent** (from B). `team-b/index.html` lines 734-735 render the Peek button and the last 3 steps; the handler is at line 995. It expands the agent's last steps inline without leaving the chat. In C, Doing cards only offer "Peek in the chat", which navigates away (`team-c/index.html` line 762). Add an inline Peek to C's desks and to the "At their desks" lamp popover.
5. **Pulse counters in the session header** (from B). B shows `2 working · 2 need you · 1 to review` as three pills (`team-b/index.html` line 706). C's studio strip (`team-c/index.html` line 649) only has the "1 needs you `n`" button. Add a "to review" count with its own key, because review is the second thing that needs me.
6. **"Room for more" parallel tile** (from B). This dashed lobby tile reads "v1 runs one writer per card. Parallel writers come with worktrees." Source: `team-b/index.html` line 833. Put it at the end of C's studio-floor desks (`team-c/index.html` line 714). It sets the expectation for the parallel future honestly, next to C's free desks.
7. **Calm empty states for a quiet project** (from A and B). A's home strip says "The team is working on its own. Check back later or start something new." (`team-a/index.html` line 425). B's empty board says "Ask the brain for a plan and cards show up here" with a Go-to-chat button (`team-b/index.html` line 855), and B's agents page says "No team yet" (line 826). Use them for C's non-urus projects and for a home with nothing waiting.
8. **Folded "Blocked and failed" with an all-clear line** (from A). This is a `<details>` summary showing a count plus "Open to see why" or "All clear" (`team-a/index.html` line 476). It is quieter than C's always-open Parked row (`team-c/index.html` line 742), and it gives back vertical space so the Done column stops clipping.
