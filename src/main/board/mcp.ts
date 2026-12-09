// The in-process MCP server `urus_board` (orchestrator sessions only). zod shapes are the model-facing schema;
// every field is checked again in tools.ts because that is the trust boundary.
import type { McpSdkServerConfigWithInstance } from '@anthropic-ai/claude-agent-sdk'
import type { z as Zod } from 'zod'
import type { BoardTools, ToolResult } from './tools'

type Sdk = Pick<typeof import('@anthropic-ai/claude-agent-sdk'), 'tool' | 'createSdkMcpServer'>

export const BOARD_SERVER = 'urus_board'
// tools that need no question; agent_propose is left out and set to always_ask below
export const BOARD_ALLOWED = ['board_list', 'card_create', 'task_update', 'task_ask', 'card_update', 'card_request_review'].map((n) => `mcp__${BOARD_SERVER}__${n}`)

export function buildBoardServer(sdk: Sdk, z: typeof Zod, t: BoardTools): McpSdkServerConfigWithInstance {
  const evidence = z.array(z.object({ command: z.string(), output: z.string(), ok: z.boolean().optional() }))
  const run = (f: (i: unknown) => ToolResult) => async (args: unknown) => f(args)
  const server = sdk.createSdkMcpServer({
    name: BOARD_SERVER,
    version: '1.0.0',
    tools: [
      sdk.tool('board_list', 'List the cards on the board, optionally only one status.', { status: z.enum(['inbox', 'ready', 'doing', 'needs', 'review', 'done', 'blocked', 'failed']).optional() }, run(t.board_list), { annotations: { readOnlyHint: true } }),
      sdk.tool('card_create', 'Propose one card for the plan. It starts in the Inbox until the owner approves the plan.', {
        title: z.string().describe('Short title, up to 120 characters'),
        goal: z.string().describe('What the card achieves'),
        acceptance: z.array(z.string()).optional().describe('Checks that must be true when the card is done'),
        check: z.string().optional().describe('One command that passes when this step is done, for example npm test'),
        agent: z.string().optional().describe('Name of the mold (agent) that should do it'),
        model: z.enum(['opus', 'sonnet', 'haiku']).optional(),
        cheap: z.boolean().optional().describe('true for a small slice that lists its files and has a check: it starts on the cheap model'),
        dependsOn: z.array(z.string()).optional().describe('Ids of cards that must be Done first'),
      }, run(t.card_create)),
      sdk.tool('task_update', 'Set the short title of the room (up to 5 words), the plain-language summary, the risks, the assumptions (open points you decided yourself) and the preview (command + local url for screen photos) of the plan for the task of this chat.', { title: z.string().optional().describe('A short name for the room, up to 5 words'), summary: z.string().optional(), risks: z.array(z.string()).optional(), assumptions: z.array(z.string()).optional().describe('Open points you decided yourself, up to 8 lines'), preview: z.object({ command: z.string(), url: z.string() }).optional().describe('How to start the app for a photo of the screen: the command and the http://localhost page. The owner approves it first.'), lenses: z.array(z.string()).optional().describe('0 to 2 names of existing agents (design, UX, luiz) that look at the room when the owner asks (a polish round), read only') }, run(t.task_update)),
      sdk.tool('task_ask', 'Ask the owner one multiple-choice question of an interview. Every question carries the answer you recommend. Stop after it; the answer arrives as the next message.', { question: z.string(), options: z.array(z.string()).describe('2 to 4 short answers'), recommended: z.number().int().describe('0-based index of the answer you would pick') }, run(t.task_ask)),
      sdk.tool('card_update', 'Add a note and/or evidence to a card. It never changes the status.', { id: z.string(), note: z.string().optional(), evidence: evidence.optional() }, run(t.card_update)),
      sdk.tool('card_request_review', 'Ask the owner to review a Doing card. Needs evidence: the command you ran and its output.', { id: z.string(), evidence, summary: z.string().optional() }, run(t.card_request_review)),
      sdk.tool('agent_propose', 'Propose a new agent (mold). The owner approves it before the file exists.', {
        name: z.string(), description: z.string(), model: z.enum(['opus', 'sonnet', 'haiku', 'inherit']), tools: z.array(z.string()), prompt: z.string(),
      }, run(t.agent_propose)),
    ],
  })
  return { ...server, tools: [{ name: 'agent_propose', permission_policy: 'always_ask' }] }
}
