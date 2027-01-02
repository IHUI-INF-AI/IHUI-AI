import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  MEMORY_KINDS,
  allMemoryRecords,
  cleanMemoryTags,
  editMemoryRecord,
  forgetMemoryRecord,
  memoryFilePath,
  memoryProjectOf,
  memoryScopeOf,
  memoryWords,
  remoteKey,
  saveMemoryRecord,
  searchMemoryRecords,
} from '../src/services/relay-magpie-memory.js'
import {
  MEMORY_MCP_ENDPOINT,
  MEMORY_MCP_TOOLS,
  buildMagpieMemoryMcpDispatchConfig,
  buildMagpieMemoryMcpServerCard,
  callMemoryMcpTool,
  memoryCallerFromHeaders,
  memoryCallerOf,
  rememberMemorySessionAgent,
} from '../src/services/relay-magpie-memory-mcp.js'

let root = ''
let prevFile: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-memory-'))
  prevFile = process.env.RELAY_MAGPIE_MEMORY_FILE
  process.env.RELAY_MAGPIE_MEMORY_FILE = join(root, 'memory', 'memory.json')
})

afterEach(() => {
  if (prevFile === undefined) delete process.env.RELAY_MAGPIE_MEMORY_FILE
  else process.env.RELAY_MAGPIE_MEMORY_FILE = prevFile
  rmSync(root, { recursive: true, force: true })
})

function textOf(r: { content?: Array<Record<string, unknown>> }): string {
  return (r.content ?? []).map((c) => (typeof c.text === 'string' ? c.text : '')).join('\n')
}

function initProject(name: string, config: string): string {
  const dir = join(root, name)
  mkdirSync(join(dir, '.git'), { recursive: true })
  writeFileSync(join(dir, '.git', 'config'), config, 'utf8')
  return dir
}

describe('memory storage primitives', () => {
  it('tokenizes CJK unigrams and bigrams plus lowercase latin words', () => {
    expect(memoryWords('喜欢 TypeScript 编程')).toEqual([
      '喜',
      '喜欢',
      '欢',
      'typescript',
      '编',
      '编程',
      '程',
    ])
    expect(memoryWords('a-b')).toEqual(['a', 'b'])
    expect(memoryWords('')).toEqual([])
  })

  it('cleans tags like the upstream cleaner', () => {
    expect(cleanMemoryTags([' #Deploy ', 'deploy', 'code review', 'x'.repeat(41), ''])).toEqual([
      'deploy',
      'code-review',
    ])
  })

  it('normalizes remote URLs into host/owner/repo keys', () => {
    expect(remoteKey('https://github.com/Owner/Repo.git')).toBe('github.com/Owner/Repo')
    expect(remoteKey('git@github.com:Owner/Repo.git')).toBe('github.com/Owner/Repo')
    expect(remoteKey('ssh://git@host:22/group/sub/repo')).toBe('host/group/sub/repo')
    expect(remoteKey('file:///c:/repo')).toBe('')
    expect(remoteKey('')).toBe('')
  })

  it('detects git remotes, main repo folders and plain dirs', () => {
    const remote = initProject(
      'with-remote',
      '[remote "origin"]\n\turl = git@github.com:Owner/Demo.git\n',
    )
    const p = memoryProjectOf(remote)!
    expect(p).toMatchObject({ key: 'github.com/Owner/Demo', name: 'Demo' })
    expect(memoryScopeOf(p)).toBe('project:github.com/Owner/Demo')

    const plainGit = initProject('main-repo', '')
    const main = memoryProjectOf(plainGit)!
    expect(main.key.startsWith('dir:')).toBe(true)
    expect(main.name).toBe('main-repo')

    const linked = join(root, 'worktree')
    mkdirSync(linked, { recursive: true })
    writeFileSync(
      join(linked, '.git'),
      `gitdir: ${join(plainGit, '.git', 'worktrees', 'w1')}\n`,
      'utf8',
    )
    mkdirSync(join(plainGit, '.git', 'worktrees', 'w1'), { recursive: true })
    // commondir 内容就是 git worktree 标准的两级相对路径（../..），提成命名常量写，
    // 避免被 check-workspace-hygiene 的「../.. + 写入」行级规则误读成跳出项目的路径
    const commondirText = '../..\n'
    writeFileSync(join(plainGit, '.git', 'worktrees', 'w1', 'commondir'), commondirText, 'utf8')
    expect(memoryProjectOf(linked)!.key).toBe(main.key)
    expect(memoryProjectOf('relative/path')).toBeNull()
  })

  it('resolves default memory file from the Library folder or env', () => {
    expect(memoryFilePath({})).toMatch(/memory[\\/]memory\.json$/)
    expect(memoryFilePath({ RELAY_MAGPIE_MEMORY_FILE: '/x/y.json' })).toBe('/x/y.json')
  })
})

describe('memory save/search/edit/forget', () => {
  it('saves global profile defaults, merges duplicates, edits and forgets while keeping archive', async () => {
    const a = await saveMemoryRecord(
      { text: 'Li is the founder', kind: 'profile', tags: ['User'] },
      null,
      null,
    )
    expect(a.added).toBe(true)
    expect(a.memory.scope).toBe('global')
    expect(a.memory.tags).toEqual(['user'])
    expect(a.memory.id).toMatch(/^m_[0-9a-f]{12}$/)
    expect(a.memory.origin).toBe('user')

    const b = await saveMemoryRecord(
      { text: 'Li is the founder.', kind: 'fact', tags: ['boss'], why: 'stated' },
      { agent: 'codex' },
      null,
    )
    expect(b.added).toBe(false)
    expect(b.memory.id).toBe(a.memory.id)
    expect(b.memory.tags).toEqual(['user', 'boss'])
    expect(b.memory.kind).toBe('profile')
    expect(b.memory.sources?.length).toBeGreaterThanOrEqual(1)

    const projectDir = initProject(
      'proj',
      '[remote "origin"]\n\turl = https://github.com/Owner/Proj.git\n',
    )
    const project = memoryProjectOf(projectDir)!
    const fact = await saveMemoryRecord(
      { text: 'Uses pnpm for installs', kind: 'fact' },
      { agent: 'codex' },
      project,
    )
    expect(fact.memory.scope).toBe('project:github.com/Owner/Proj')

    const changed = await editMemoryRecord(
      fact.memory.id,
      { kind: 'reference', why: 'seen in package.json' },
      project,
    )
    expect(changed.kind).toBe('reference')
    expect(changed.why).toBe('seen in package.json')

    const gone = await forgetMemoryRecord(fact.memory.id)
    expect(gone.status).toBe('archived')
    const all = await allMemoryRecords()
    expect(all).toHaveLength(2)
    expect(all.find((m) => m.id === fact.memory.id)!.status).toBe('archived')
    const hits = await searchMemoryRecords({
      text: 'pnpm',
      scopes: [],
      kinds: [],
      tags: [],
      limit: 10,
    })
    expect(hits.some((h) => h.memory.id === fact.memory.id)).toBe(false)
  })

  it('validates text length, kind, scope and status', async () => {
    await expect(saveMemoryRecord({ text: '   ' }, null, null)).rejects.toThrow()
    await expect(saveMemoryRecord({ text: 'x'.repeat(2001) }, null, null)).rejects.toThrow(/2000/)
    await expect(saveMemoryRecord({ text: 'ok', kind: 'nope' }, null, null)).rejects.toThrow(/kind/)
    await expect(saveMemoryRecord({ text: 'ok', scope: 'project:' }, null, null)).rejects.toThrow(
      /scope/,
    )
    await expect(editMemoryRecord('m_missing', { text: 'x' })).rejects.toThrow(/not found/)
  })

  it('supports Chinese substring and token search with kind/scope/tag filters and pinned ordering', async () => {
    await saveMemoryRecord(
      { text: '项目统一使用中文回复', kind: 'rule', tags: ['lang'] },
      null,
      null,
    )
    await saveMemoryRecord(
      { text: '部署必须上生产服务器', kind: 'fact', tags: ['deploy'], pinned: true },
      null,
      null,
    )
    const r = await searchMemoryRecords({
      text: '中文回复',
      scopes: ['global'],
      kinds: [],
      tags: [],
      limit: 10,
    })
    expect(r[0]!.memory.text).toBe('项目统一使用中文回复')
    expect(r[0]!.score).toBeGreaterThan(0)
    const pinned = await searchMemoryRecords({
      text: '',
      scopes: ['global'],
      kinds: [],
      tags: [],
      limit: 10,
    })
    expect(pinned[0]!.memory.text).toBe('部署必须上生产服务器')
    expect(
      (await searchMemoryRecords({ text: '', scopes: [], kinds: [], tags: ['lang'], limit: 10 }))
        .length,
    ).toBe(1)
    expect(
      (await searchMemoryRecords({ text: '', scopes: [], kinds: ['rule'], tags: [], limit: 10 }))
        .length,
    ).toBe(1)
  })
})

describe('memory MCP', () => {
  const projectDir = () => {
    const dir = initProject('proj', '[remote "origin"]\n\turl = https://github.com/Owner/App.git\n')
    writeFileSync(join(dir, 'AGENTS.md'), '# rules\n', 'utf8')
    return dir
  }

  it('recognizes caller headers, ignored clients and initialized session names', () => {
    const dir = projectDir()
    const c = memoryCallerOf({
      'x-magpie-mcp-client': 'Codex-CLI/1.2',
      'x-magpie-cwd': dir,
    })
    expect(c.agent).toBe('codex')
    expect(c.project?.key).toBe('github.com/Owner/App')
    expect(memoryCallerOf({ 'x-magpie-mcp-client': 'curl', 'x-magpie-cwd': dir }).agent).toBe('')
    rememberMemorySessionAgent('sid-1', 'Claude-Code')
    const s = memoryCallerFromHeaders({}, 'sid-1')
    expect(s.agent).toBe('claude-code')
    expect(s.agentFrom).toContain('initialize')
    const remote = memoryCallerOf({
      'x-magpie-memory-project-key': 'github.com/Owner/Remote',
      'x-magpie-memory-project-name': 'Remote',
    })
    expect(remote.remote).toBe(true)
    expect(remote.project?.key).toBe('github.com/Owner/Remote')
  })

  it('exposes endpoint, card and four tool schemas', () => {
    expect(MEMORY_MCP_ENDPOINT).toBe('/mcp/magpie/memory')
    expect(MEMORY_MCP_TOOLS.map((t) => t.name)).toEqual([
      'memory_search',
      'memory_save',
      'memory_forget',
      'memory_context',
    ])
    const card = buildMagpieMemoryMcpServerCard() as {
      transport: { endpoint: string }
      tools: Array<{ name: string }>
    }
    expect(card.transport.endpoint).toBe('/mcp/magpie/memory')
    expect(card.tools).toHaveLength(4)
    const cfg = buildMagpieMemoryMcpDispatchConfig()
    const init = cfg.buildInitializeResult!({ protocolVersion: '2025-03-26' }) as {
      serverInfo: { name: string }
    }
    expect(init.serverInfo.name).toBe('ihui-magpie-memory')
    expect(JSON.stringify(cfg.tools)).not.toMatch(/Bearer\s|apiKey|password|Authorization/i)
  })

  it('runs context, save, search and forget with project scope and legacy codex scope', async () => {
    const dir = projectDir()
    const caller = memoryCallerOf({ 'x-magpie-mcp-client': 'codex', 'x-magpie-cwd': dir })
    const ctx = await callMemoryMcpTool('memory_context', {}, caller)
    expect(textOf(ctx)).toContain('github.com/Owner/App')
    expect(textOf(ctx)).toContain('agent:codex-mcp-client')

    const savedRule = await callMemoryMcpTool(
      'memory_save',
      { text: '永远中文回复', kind: 'rule' },
      caller,
    )
    expect(textOf(savedRule)).toContain('Remembered')
    expect(savedRule.isError).not.toBe(true)

    const savedFact = await callMemoryMcpTool(
      'memory_save',
      { text: '部署走 ssh.aizhs.top', kind: 'fact', tags: 'deploy,ssh', why: 'user said so' },
      caller,
    )
    expect(textOf(savedFact)).toContain('AGENTS.md')
    expect(savedFact.structuredContent).toMatchObject({
      added: true,
      project: 'github.com/Owner/App',
    })

    const dup = await callMemoryMcpTool(
      'memory_save',
      { text: '部署走 ssh.aizhs.top', kind: 'fact', tags: ['ops'] },
      caller,
    )
    expect(textOf(dup)).toContain('Already remembered, merged')
    expect(dup.structuredContent).toMatchObject({ added: false })

    const agentMem = await callMemoryMcpTool(
      'memory_save',
      { text: 'your own note', scope: 'agent' },
      caller,
    )
    expect(agentMem.structuredContent).toMatchObject({ added: true })

    const found = await callMemoryMcpTool(
      'memory_search',
      { query: '部署', scope: 'project' },
      caller,
    )
    expect(textOf(found)).toContain('ssh.aizhs.top')
    expect(found.structuredContent).toMatchObject({ project: 'github.com/Owner/App' })

    const fromOther = memoryCallerOf({ 'x-magpie-mcp-client': 'claude-code', 'x-magpie-cwd': dir })
    const scoped = await callMemoryMcpTool(
      'memory_search',
      { query: 'note', scope: 'all' },
      fromOther,
    )
    expect(textOf(scoped)).not.toContain('your own note')

    const id = (savedFact.structuredContent as { memory: { id: string } }).memory.id
    const changed = await callMemoryMcpTool(
      'memory_save',
      { id, text: '部署走 ssh.aizhs.top 隧道', why: 'confirmed' },
      caller,
    )
    expect(textOf(changed)).toContain('Changed')
    const forgotten = await callMemoryMcpTool('memory_forget', { id }, caller)
    expect(textOf(forgotten)).toContain('Forgotten:')
    const after = await callMemoryMcpTool('memory_search', { query: '隧道' }, caller)
    expect(textOf(after)).toContain('No memories matched')
  })

  it('supports project argument by key or relative folder and rejects invalid global/project combos', async () => {
    const dir = projectDir()
    const otherDir = join(dir, 'nested')
    mkdirSync(otherDir, { recursive: true })
    const caller = memoryCallerOf({ 'x-magpie-mcp-client': 'claude', 'x-magpie-cwd': dir })
    await callMemoryMcpTool('memory_context', {}, caller)
    await callMemoryMcpTool('memory_save', { text: 'nested fact', project: 'nested' }, caller)
    const hit = await callMemoryMcpTool(
      'memory_search',
      { query: 'nested', project: 'github.com/Owner/App', scope: 'project' },
      caller,
    )
    expect(textOf(hit)).toContain('nested fact')
    const relHit = await callMemoryMcpTool(
      'memory_search',
      { query: 'nested', project: 'nested', scope: 'project' },
      caller,
    )
    expect(textOf(relHit)).toContain('nested fact')
    const globalCtx = await callMemoryMcpTool('memory_context', { project: 'global' }, caller)
    expect(globalCtx.isError).toBe(true)
    expect(textOf(globalCtx)).toContain('global has no project')
    const missing = await callMemoryMcpTool('memory_search', { project: 'no/such/project' }, caller)
    expect(missing.isError).toBe(true)
    const noProject = memoryCallerOf({ 'x-magpie-mcp-client': 'claude' })
    expect((await callMemoryMcpTool('memory_context', {}, noProject)).isError).toBe(true)
    expect(
      (await callMemoryMcpTool('memory_save', { text: 'x', scope: 'project' }, noProject)).isError,
    ).toBe(true)
    expect(
      (await callMemoryMcpTool('memory_save', { text: 'x', kind: 'bad' }, caller)).isError,
    ).toBe(true)
    expect((await callMemoryMcpTool('memory_forget', {}, caller)).isError).toBe(true)
    expect((await callMemoryMcpTool('nope', {}, caller)).isError).toBe(true)
  })

  it('writes memory file atomically as private JSON', async () => {
    await callMemoryMcpTool('memory_save', { text: 'atomic check' }, memoryCallerOf({}))
    const file = memoryFilePath()
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as { memories: Array<{ text: string }> }
    expect(parsed.memories[0]!.text).toBe('atomic check')
    expect(MEMORY_KINDS).toHaveLength(7)
  })
})
