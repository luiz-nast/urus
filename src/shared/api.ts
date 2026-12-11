import type { Eol } from './codec'
import type { CreateInput, CreateResult, Layout, LayoutOp, LayoutResult, ProjectsState, ProjectWindowInfo, SearchResult, Strip } from './projects'
import type { AskDecision, ClaudeResult, ClaudeSettingsDto, ClaudeSettingsInput, Effort, Model, PermMode, SessionRow, SessionSnap } from './claude'
import type { BoardAct, BoardSnap } from './board'
import type { MoldDto } from './molds'
import type { ConnectionDto, ConnectionInput, QueryResult, SaveResult, SchemaResult, TestResult } from './db'

export type ReadResult =
  | { kind: 'ok'; path: string; text: string; eol: Eol; bom: boolean; mixedEol: boolean; mtimeMs: number }
  | { kind: 'missing'; path: string }
  | { kind: 'directory'; path: string }
  | { kind: 'not-utf8'; path: string }

export interface WriteRequest {
  path: string
  text: string
  eol: Eol
  bom: boolean
  expectedMtimeMs: number | null
  force: boolean
  mustNotExist: boolean
}

export type WriteResult =
  | { kind: 'ok'; mtimeMs: number }
  | { kind: 'changed-on-disk' }
  | { kind: 'exists' }
  | { kind: 'error'; message: string }

export interface DirEntry { name: string; isDir: boolean }
export type ListDirResult = { kind: 'ok'; entries: DirEntry[] } | { kind: 'error'; message: string }
// files: paths relative to the root, "/" separated
export type ListFilesResult = { kind: 'ok'; files: string[]; truncated: boolean } | { kind: 'error'; message: string }

export type TermStart = { ok: true; shell: string } | { ok: false; message: string }

// Other apps (MCP): the settings section, the status-bar chip, and the bridge main uses to ask a window what it shows
export interface McpSettingsDto { enabled: boolean; port: number; token: string; running: boolean; error: string | null; lastUsed: { client: string; at: number } | null; encryption: boolean }
export interface McpStatusDto { running: boolean; client: string | null; at: number | null }
export interface McpRequest { id: number; op: 'context' | 'buffer' | 'open'; args: unknown }

export interface UrusApi {
  dbList(): Promise<ConnectionDto[]>
  dbSave(input: ConnectionInput): Promise<SaveResult>
  dbDelete(id: string): Promise<void>
  dbTest(input: ConnectionInput): Promise<TestResult> // an unsaved form; an untouched password falls back to the stored one
  dbSchema(id: string): Promise<SchemaResult>
  dbQuery(id: string | null, sql: string): Promise<QueryResult>
  onDbStatus(cb: (message: string) => void): void // 'Installing postgres extension…', '' when done
  termStart(cols: number, rows: number): Promise<TermStart> // starts the shell in the workspace root, or resizes the running one
  termWrite(data: string): void
  termResize(cols: number, rows: number): void
  onTermData(cb: (data: string) => void): void
  onTermExit(cb: (code: number) => void): void
  readClipboard(): Promise<string>
  writeClipboard(text: string): Promise<void>
  listDir(path: string): Promise<ListDirResult>
  listFiles(root: string): Promise<ListFilesResult>
  getWorkspace(): Promise<string>
  pickFolder(): Promise<string | null> // also becomes the new workspace root
  readFile(path: string): Promise<ReadResult>
  readPreview(path: string, maxBytes: number): Promise<string> // first bytes only, capped at 64 KiB
  writeFile(req: WriteRequest): Promise<WriteResult>
  resolvePath(input: string, baseDir: string | null): Promise<string>
  showOpenDialog(): Promise<string | null>
  onOpenPaths(cb: (paths: string[]) => void): void
  onFontZoom(cb: (step: 'in' | 'out' | 'reset') => void): void // Ctrl-+ / Ctrl-- / Ctrl-0, intercepted in main
  onCloseRequest(cb: () => void): void
  confirmClose(dirtyNames: string[]): void // main pergunta se a lista não for vazia; fecha se confirmado
  quit(): void // fecha sem perguntar
  // projects (P1). Project paths are resolved in main, only under the projects root.
  projectsState(): Promise<ProjectsState>
  projectsStrip(): Promise<Strip> // what waits for you / is working, from each project's board.json
  projectCreate(input: CreateInput): Promise<CreateResult>
  projectOpen(slug: string): Promise<boolean> // opens the project window, or focuses it when already open
  projectDelete(slug: string): Promise<LayoutResult> // folder goes to the Recycle Bin
  layoutApply(op: LayoutOp): Promise<LayoutResult>
  layoutRestore(layout: Layout): Promise<LayoutResult> // Undo
  getProject(): Promise<ProjectWindowInfo | null> // null in the home window
  projectSearch(slug: string, query: string): Promise<SearchResult> // text search; a newer call cancels the older one
  pickDirectory(): Promise<string | null> // a folder chooser that changes nothing
  homeOpen(newProject?: boolean): Promise<void> // focus the home window, or open it again when it was closed (Alt-H); newProject opens its New project dialog (Ctrl-Shift-N)
  onNewProject(cb: () => void): void // the home window: another window asked for New project
  // Claude sessions (P2). Main runs the SDK; every call carries this window's project slug and is checked there.
  claudeList(slug: string): Promise<ClaudeResult<SessionRow[]>>
  claudeNew(slug: string, pick?: { model?: Model; effort?: Effort }): Promise<ClaudeResult<string>>
  claudeOpen(slug: string, id: string): Promise<ClaudeResult<SessionSnap>>
  claudeSend(slug: string, id: string, text: string): Promise<ClaudeResult>
  claudeStop(slug: string, id: string): Promise<ClaudeResult>
  claudeSetMode(slug: string, id: string, mode: PermMode): Promise<ClaudeResult>
  claudeSetModel(slug: string, id: string, model: Model, effort: Effort): Promise<ClaudeResult>
  claudeRename(slug: string, id: string, title: string): Promise<ClaudeResult>
  claudeArchive(slug: string, id: string, on: boolean): Promise<ClaudeResult>
  claudeAnswer(slug: string, askId: string, decision: AskDecision, message?: string): Promise<ClaudeResult<boolean>>
  claudeSettingsGet(): Promise<ClaudeSettingsDto>
  claudeSettingsSave(input: ClaudeSettingsInput): Promise<ClaudeResult>
  projectTrust(slug: string): Promise<ClaudeResult> // from the project's own window only
  onClaudeUpdate(cb: (snap: SessionSnap) => void): void
  onClaudeSessions(cb: (rows: SessionRow[]) => void): void
  // Agents and Kanban (P3). Every call carries the window's project slug; main resolves everything under that project.
  boardGet(slug: string): Promise<ClaudeResult<BoardSnap>>
  shotGet(slug: string, task: string, file: string): Promise<ClaudeResult<string | null>> // a photo of the room as a data URL
  boardAct(slug: string, act: BoardAct): Promise<ClaudeResult<string>> // the string says where the card went, for the toast
  moldsList(slug: string): Promise<ClaudeResult<MoldDto[]>>
  moldSave(slug: string, input: { name: string; description: string; model: string; tools: string[]; prompt: string }, create: boolean): Promise<ClaudeResult<string>>
  moldToggle(slug: string, name: string, on: boolean): Promise<ClaudeResult>
  moldProposal(slug: string, name: string, decision: 'approve' | 'reject'): Promise<ClaudeResult<string>>
  stripAllow(slug: string, askId: string): Promise<boolean> // home strip: Allow once, only for an ask whose session is live
  onBoardUpdate(cb: (snap: BoardSnap) => void): void
  onStripChange(cb: () => void): void
  // MCP server (off by default). The token is shown only in the settings dialog, for the paste command.
  mcpSettingsGet(): Promise<McpSettingsDto>
  mcpSettingsSave(input: { enabled?: boolean; port?: number }): Promise<ClaudeResult<McpSettingsDto>>
  mcpNewToken(): Promise<ClaudeResult<McpSettingsDto>>
  onMcpRequest(cb: (req: McpRequest) => void): void
  mcpReply(id: number, result: unknown): void
  onMcpStatus(cb: (s: McpStatusDto) => void): void
}
