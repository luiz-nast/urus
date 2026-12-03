import type { SettingSource } from '@anthropic-ai/claude-agent-sdk'

// 'project' and 'local' load the repo's .claude/settings (hooks, env, permission rules), .mcp.json servers and its CLAUDE.md;
// an untrusted project gets the user's own settings only (its CLAUDE.md is not read either).
export const settingSourcesFor = (trusted: boolean): SettingSource[] => (trusted ? ['user', 'project', 'local'] : ['user'])
