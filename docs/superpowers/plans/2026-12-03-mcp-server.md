# Urus MCP server — spec and plan

PROMPT.md §4.2 and §9 step 8: "an MCP application is part of the project, next to the editor". Owner rule: go fast, do not ask.

## What it is for

The owner lives in Claude Code in a terminal. With the Urus MCP server, any MCP client (Claude Code first) can see what he is editing in Urus and act on it, the way an IDE integration does: "fix the function I have selected", "open the file you just changed at line 42", "what is waiting for me in atlas-api?".

## Rulings (planner)

- **Transport:** Streamable HTTP, stateless (a fresh `McpServer` + `StreamableHTTPServerTransport` with `sessionIdGenerator: undefined` per request), on `http://127.0.0.1:<port>/mcp`. Default port `47327`, editable in settings. `@modelcontextprotocol/sdk` becomes a direct dependency pinned at `1.32.2` (already installed as a dependency of the Agent SDK). It runs in main.
- **Off by default.** The owner turns it on in Settings. While it is on, the status bar shows a small "MCP" chip; hovering it says which client used it last.
- **Security (trust boundary, all checked in a pure `authorize()` with unit tests):**
  - listen on `127.0.0.1` only;
  - reject any request that carries an `Origin` header (browsers; stops DNS rebinding) and any `Host` other than `127.0.0.1:<port>` or `localhost:<port>` (403);
  - require `Authorization: Bearer <token>`, compared with `crypto.timingSafeEqual`; 401 otherwise;
  - token: 32 random bytes, hex, created when the server is first turned on, stored with `safeStorage` in `userData/mcp.json`, "New token" button regenerates it (old clients stop working);
  - body limit 1 MB; only `POST /mcp` (GET/DELETE → 405).
- **Tools (server name `urus`, so Claude Code sees `mcp__urus__<tool>`):**
  - `context` (readOnly): the most recently focused Urus window: `window` (`home` | `project`), `project` (`slug`, `name`, `root`) or null, `workspace`, `view` (editor / databases / sessions / projects), `active` (`path`, `line`, `col`, `mode`, `dirty`) or null, `selection` (`text` capped at 20 000 chars, `startLine`, `endLine`) or null, `tabs` (`path`, `dirty`).
  - `read_buffer` (readOnly) `{ path }`: the text of a buffer **open in Urus**, unsaved edits included, plus `dirty`. A file that is not open → error "Not open in Urus. Read it from disk." (Urus does not become a general file reader.)
  - `open_file` `{ path, line?, col? }`: absolute path only. Opens it in the window of the project whose folder contains it (if that window is open), otherwise in the home window; focuses that window and the Editor view; moves the cursor. Urus shows a toast "<client> opened <name>".
  - `projects` (readOnly): every project with shelf, folder, open or not, and counts (needs you, working, to review) from the same data as the home strip.
  - `board` (readOnly) `{ project }`: the cards of one project (id, title, status, agent, cost, note), from `BoardService`.
  - `card_propose` `{ project, title, goal, acceptance? }`: adds a card to that project's Inbox through the existing `boardTools().card_create` validation. It never starts work: the owner approves it in Urus like any plan card.
  - Skipped in v1 (named, not built): SQL, sending text to the terminal, writing buffers. They run code or change data and need an in-app approval flow first.
- **Renderer bridge:** main sends `mcp-req` `{ id, op, args }` to the target window; the renderer answers `mcp-res` `(id, result)`; main waits at most 3 s, then the tool returns an error "Urus did not answer". Ops: `context`, `buffer`, `open`. Main tracks the last focused window (`browser-window-focus`).
- **Settings UI:** a section "Other apps (MCP)" in the existing settings dialog (gear): switch "Let Claude Code and other MCP apps see what you edit in Urus", port field, the ready-to-paste command with a Copy button:
  `claude mcp add --transport http urus http://127.0.0.1:47327/mcp --header "Authorization: Bearer <token>"`,
  "New token", and the last-used line. Copy follows the existing settings dialog styling.

## Files

- `src/main/mcp/server.ts`: HTTP server lifecycle (start/stop/restart on port change), `authorize()`, per-request McpServer.
- `src/main/mcp/tools.ts`: tool handlers over a small `McpDeps` interface (bridge, projects, boards), so they are testable with fakes.
- `src/main/mcp/settings.ts`: `userData/mcp.json` (enabled, port, encrypted token, lastUsed).
- `src/main/index.ts`: wire deps, IPC for the settings section, focus tracking.
- `src/shared/api.ts`, `src/preload/index.ts`: `mcpSettingsGet/Save/NewToken`, `onMcpRequest`, `mcpReply`, `onMcpStatus`.
- `src/renderer/mcpbridge.ts`: answers `context` / `buffer` / `open` from the app's tab store and editor.
- `src/renderer/claudesettings.ts`: the settings section; status-bar chip in the existing status bar module.
- Tests: `tests/mcp.test.ts` (authorize matrix, tool handlers with fakes: context mapping, `read_buffer` only open buffers, `open_file` window routing by folder, `card_propose` lands in Inbox, invalid input errors).

## Acceptance

- Unit tests pass, typecheck clean.
- Live: launch the built app with a temp `--user-data-dir`, turn MCP on in Settings, open a file and select lines; then a real Claude Code run with a temp config (no change to the owner's Claude config):
  `claude -p "Use the urus tools: tell me the active file, the selected lines, then open <file> at line 3." --mcp-config <tmp>.json --model haiku --allowedTools "mcp__urus__*"`.
  Claude answers with the right file and selection, and Urus jumps to line 3. A request with a wrong token gets 401, one with an `Origin` header gets 403.
