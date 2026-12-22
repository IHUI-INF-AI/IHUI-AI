/**
 * Magpie 记忆 MCP（2026-12-23 第 300 批，对标 memory_mcp.go）。
 *
 * 四工具：memory_search / memory_save / memory_forget / memory_context。
 * 呼叫方由 X-Magpie-Mcp-Client、X-Magpie-Cwd 以及远端桥的 X-Magpie-Memory-Project-* 头识别；
 * 项目参数支持绝对/相对目录或已登记项目 key（含短名唯一匹配）。
 */
import { existsSync, statSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import {
  isMcpRecord,
  negotiateMcpProtocolVersion,
  type StreamableMcpDispatchConfig,
  type StreamableMcpToolCallResult,
  type StreamableMcpToolDefinition,
} from '../utils/mcp-streamable.js'
import {
  MEMORY_KINDS,
  MEMORY_MAX_TEXT,
  cleanMemoryTags,
  defaultMemoryScope,
  editMemoryRecord,
  forgetMemoryRecord,
  listMemoryProjects,
  memoryProjectOf,
  memoryScopeOf,
  saveMemoryRecord,
  searchMemoryRecords,
  type MemoryProject,
  type MemoryRecord,
  type MemorySaveResult,
} from './relay-magpie-memory.js'

export const MEMORY_MCP_ENDPOINT = '/mcp/magpie/memory'
export const MEMORY_MCP_SERVER_NAME = 'ihui-magpie-memory'
export const MEMORY_MCP_SERVER_TITLE = 'Magpie Memory'
export const MEMORY_MCP_SERVER_VERSION = '1.0.0'

export interface MemoryCallerHeaders {
  'x-magpie-mcp-client'?: string | string[]
  'x-magpie-cwd'?: string | string[]
  'x-magpie-memory-project-key'?: string | string[]
  'x-magpie-memory-project-name'?: string | string[]
  'x-magpie-memory-project-root'?: string | string[]
}

export interface MemoryCaller {
  agent: string
  agentFrom: string
  dir: string
  project: MemoryProject | null
  projectFrom: string
  remote: boolean
}

const IGNORED_CLIENTS = new Set([
  'curl',
  'wget',
  'node',
  'node-fetch',
  'undici',
  'axios',
  'python-requests',
  'go-http-client',
  'okhttp',
  'java',
  'postmanruntime',
  'insomnia',
  'magpie',
  'ihui',
  'ihui-magpie',
  'mcp-client',
])

export function normalizeMemoryAgent(raw: string): string {
  const t = raw.trim().toLowerCase()
  if (!t) return ''
  if (IGNORED_CLIENTS.has(t)) return ''
  if (t.startsWith('codex')) return 'codex'
  return t
}

function firstHeader(v: string | string[] | undefined): string {
  if (Array.isArray(v)) return String(v[0] ?? '').trim()
  return String(v ?? '').trim()
}

export function memoryCallerOf(headers: MemoryCallerHeaders): MemoryCaller {
  let agent = normalizeMemoryAgent(firstHeader(headers['x-magpie-mcp-client']))
  let agentFrom = agent ? 'the client named in the request' : ''
  const dirRaw = firstHeader(headers['x-magpie-cwd'])
  let dir = dirRaw && isAbsolute(dirRaw) && isDirectory(dirRaw) ? dirRaw : ''
  let project: MemoryProject | null = null
  let projectFrom = ''
  let remote = false
  const remoteKey = firstHeader(headers['x-magpie-memory-project-key'])
  if (remoteKey) {
    remote = true
    const name =
      firstHeader(headers['x-magpie-memory-project-name']) ||
      remoteKey.split('/').pop() ||
      remoteKey
    const root = firstHeader(headers['x-magpie-memory-project-root'])
    const roots = root && isAbsolute(root) ? [root] : []
    project = { key: remoteKey, name, ...(roots.length ? { roots } : {}) }
    projectFrom = "the project your agent's computer named"
    dir = roots[0] ?? ''
  } else if (dir) {
    project = memoryProjectOf(dir)
    projectFrom = 'the folder you are working in'
    if (!agent) {
      // 部分客户端把自身名字当 User-Agent 传；无法识别时保持无 agent，由调用方给 agent 作用域时再报错。
    }
  }
  return { agent, agentFrom, dir, project, projectFrom, remote }
}

function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

/** 让请求处理方在 initialize 时记住会话名；路由层可选调用。 */
export const memorySessionAgents = new Map<string, string>()
export function rememberMemorySessionAgent(sessionId: string, clientName: string): void {
  const id = sessionId.trim()
  const agent = normalizeMemoryAgent(clientName)
  if (!id || !agent) return
  if (memorySessionAgents.size >= 500) {
    const oldest = memorySessionAgents.keys().next().value
    if (oldest) memorySessionAgents.delete(oldest)
  }
  memorySessionAgents.set(id, agent)
}

export function memoryCallerFromHeaders(
  headers: MemoryCallerHeaders,
  sessionId?: string,
): MemoryCaller {
  const caller = memoryCallerOf(headers)
  if (!caller.agent && sessionId) {
    const named = memorySessionAgents.get(sessionId.trim())
    if (named) {
      caller.agent = named
      caller.agentFrom = "the client named at this session's initialize"
    }
  }
  return caller
}

function findKnownProject(
  arg: string,
  known: Record<string, MemoryProject>,
): { project: MemoryProject; from: string } | null {
  const exact = known[arg]
  if (exact) return { project: exact, from: `the project key ${JSON.stringify(arg)}` }
  const lower = arg.toLowerCase()
  const matches = Object.values(known).filter(
    (p) => p.key.toLowerCase() === lower || p.name.toLowerCase() === lower,
  )
  if (matches.length === 1) {
    return {
      project: matches[0]!,
      from: `the remembered project ${JSON.stringify(matches[0]!.key)}`,
    }
  }
  return null
}

async function resolveProjectArg(
  arg: string,
  caller: MemoryCaller,
): Promise<{ project: MemoryProject; from: string }> {
  let known: Record<string, MemoryProject> = {}
  try {
    known = await listMemoryProjects()
  } catch {
    // 项目登记表读不到时仍可按目录参数解析。
  }
  const raw = arg.trim()
  if (!raw) {
    if (caller.project) return { project: caller.project, from: caller.projectFrom }
    throw new Error(
      "couldn't tell which project this is: run me from the project folder, or name it with project",
    )
  }
  if (isAbsolute(raw)) {
    if (!isDirectory(raw))
      throw new Error(`project folder ${JSON.stringify(raw)} isn't a folder here`)
    return { project: memoryProjectOf(raw)!, from: 'the project folder you named' }
  }
  const byKey = findKnownProject(raw, known)
  if (byKey) return byKey
  if (caller.dir) {
    const joined = resolve(caller.dir, raw)
    if (isDirectory(joined)) {
      return {
        project: memoryProjectOf(joined)!,
        from: 'the project folder you named, relative to yours',
      }
    }
  }
  throw new Error(
    `couldn't find a project ${JSON.stringify(raw)}: it's neither a remembered project key nor a folder here`,
  )
}

async function resolveSaveProject(
  arg: string,
  caller: MemoryCaller,
): Promise<{ project: MemoryProject | null; from: string }> {
  if (!arg.trim()) return { project: caller.project, from: caller.projectFrom }
  const r = await resolveProjectArg(arg, caller)
  return { project: r.project, from: r.from }
}

const memorySearchTool = {
  name: 'memory_search',
  title: '搜索记忆',
  description:
    'Searches what is remembered from earlier conversations with the user, in any agent: preferences, rules, facts about them and their projects, how things are done. With no query, lists the memories. Search before asking the user something they may have told you before.',
  inputSchema: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'What to look for; omit to list memories' },
      scope: {
        type: 'string',
        enum: ['all', 'project', 'global'],
        description: 'Which memories: all (default), only this project, or only global ones',
      },
      kind: { type: 'string', enum: [...MEMORY_KINDS], description: 'Only memories of this kind' },
      project: { type: 'string', description: 'Another project: its folder here, or its key' },
      tags: {
        type: 'array',
        items: { type: 'string' },
        description: 'Only memories that have all these tags',
      },
      limit: { type: 'number', description: 'How many memories at most (1-50, default 10)' },
    },
    additionalProperties: false,
  },
}
const memorySaveTool = {
  name: 'memory_save',
  title: '保存记忆',
  description:
    "Remembers one thing for later conversations, in every agent: what the user asks you to remember, a preference or rule they state, a correction, a fact about them or the project that will hold next time. One fact per memory. Don't save secrets, progress, or what is already in the code. Saving what is already remembered merges into it; with id, changes that memory.",
  inputSchema: {
    type: 'object',
    properties: {
      text: { type: 'string', description: 'The memory, written so it reads on its own' },
      kind: { type: 'string', enum: [...MEMORY_KINDS], description: 'What kind of memory this is' },
      scope: {
        type: 'string',
        enum: ['project', 'global', 'agent'],
        description:
          'project (default for fact/reference/procedure/episode), global (default for profile/preference/rule), or agent',
      },
      tags: { type: 'array', items: { type: 'string' }, description: 'A few words to find it by' },
      why: { type: 'string', description: 'Why it holds, so it can be judged later' },
      id: { type: 'string', description: "A memory's id, to change it rather than save a new one" },
      project: { type: 'string', description: 'Another project: its folder here, or its key' },
    },
    required: ['text'],
    additionalProperties: false,
  },
}
const memoryForgetTool = {
  name: 'memory_forget',
  title: '遗忘记忆',
  description:
    'Forgets a memory: the user asks to forget it, or says it is wrong or no longer holds. It stays stored, archived, and is no longer searched or handed to agents.',
  inputSchema: {
    type: 'object',
    properties: {
      id: {
        type: 'string',
        description: "The memory's id, as memory_search or memory_save shows it",
      },
    },
    required: ['id'],
    additionalProperties: false,
  },
}
const memoryContextTool = {
  name: 'memory_context',
  title: '记忆上下文',
  description:
    'Shows which agent and project the memory service recognizes for this request, and which scopes it searches.',
  inputSchema: {
    type: 'object',
    properties: {
      project: { type: 'string', description: 'Another project: its folder here, or its key' },
    },
    additionalProperties: false,
  },
}

export const MEMORY_MCP_TOOLS = [
  memorySearchTool,
  memorySaveTool,
  memoryForgetTool,
  memoryContextTool,
] as unknown as readonly StreamableMcpToolDefinition[]

function memoryLine(m: MemoryRecord): string {
  const bits = [m.kind, m.scope]
  if (m.pinned) bits.push('pinned')
  if ((m.tags ?? []).length) bits.push((m.tags ?? []).map((t) => `#${t}`).join(' '))
  return `[${m.id}] (${bits.join(', ')}) ${m.text}${m.why ? ` — why: ${m.why}` : ''}`
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function textResult(
  text: string,
  structured?: Record<string, unknown>,
  isError = false,
): StreamableMcpToolCallResult {
  return {
    content: [{ type: 'text', text }],
    ...(structured ? { structuredContent: structured } : {}),
    ...(isError ? { isError: true } : {}),
  } as StreamableMcpToolCallResult
}

function memoryScopes(
  caller: MemoryCaller,
  project: MemoryProject | null,
  which: 'all' | 'project' | 'global',
): string[] {
  if (which === 'global') return ['global']
  const p = project ? memoryScopeOf(project) : ''
  if (which === 'project') {
    if (!p) {
      const msg =
        'no project here to search: run me from a project folder, or name one with project'
      throw new Error(msg)
    }
    return [p]
  }
  const scopes = ['global']
  if (p) scopes.push(p)
  if (caller.agent) {
    scopes.push(`agent:${caller.agent}`)
    if (caller.agent === 'codex') scopes.push('agent:codex-mcp-client')
  }
  return [...new Set(scopes)]
}

function callerContext(caller: MemoryCaller, project: MemoryProject | null, scopes: string[]) {
  return {
    agent: caller.agent ? { id: caller.agent, from: caller.agentFrom } : null,
    project: project
      ? {
          key: project.key,
          name: project.name,
          scope: `project:${project.key}`,
          ...(caller.dir ? { folder: caller.dir } : {}),
          from: caller.projectFrom || 'the project you named',
        }
      : null,
    scopes,
  }
}

function projectInstructionFiles(roots: string[]): string[] {
  const names = [
    'AGENTS.md',
    'CLAUDE.md',
    'GEMINI.md',
    '.github/copilot-instructions.md',
    '.cursorrules',
  ]
  const found: string[] = []
  for (const root of roots) {
    for (const n of names) {
      if (existsSync(join(root, n))) found.push(n)
    }
  }
  return [...new Set(found)]
}

function projectFilesNote(project: MemoryProject | null, m: MemoryRecord): string {
  if (!project?.key || m.scope !== `project:${project.key}`) return ''
  if (['profile', 'preference'].includes(m.kind)) return ''
  const roots = project.roots ?? []
  const held = projectInstructionFiles(roots)
  if (held.length === 0) return ''
  return `\n\nThis project carries its own instructions in ${held.join(', ')}: a rule or convention every agent in this project should follow belongs there too; keep the memory if it holds for you across projects.`
}

function stringArg(args: Record<string, unknown>, key: string): string {
  const v = args[key]
  if (v === undefined || v === null) return ''
  if (typeof v === 'string') return v
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  throw new Error(`${key} must be a string`)
}

function tagsArg(args: Record<string, unknown>): string[] | undefined {
  const v = args.tags
  if (v === undefined || v === null) return undefined
  if (Array.isArray(v)) return v.map((x) => String(x))
  if (typeof v === 'string') return v.split(',')
  throw new Error('tags must be an array of strings, or a comma-separated string')
}

function numberArg(args: Record<string, unknown>, key: string): number | undefined {
  const v = args[key]
  if (v === undefined || v === null || v === '') return undefined
  const n = typeof v === 'number' ? v : Number(v)
  if (!Number.isFinite(n)) throw new Error(`${key} must be a number`)
  return n
}

function scopeInput(
  raw: string,
  kind: string,
  caller: MemoryCaller,
  project: MemoryProject | null,
): string {
  if (!raw) return defaultMemoryScope(kind, project)
  if (raw === 'global') return 'global'
  if (raw === 'project') {
    const s = memoryScopeOf(project)
    if (!s)
      throw new Error(
        'scope project needs a project: run me from a project folder, or name one with project',
      )
    return s
  }
  if (raw === 'agent') {
    if (!caller.agent)
      throw new Error(
        'scope agent needs to know which agent you are: send X-Magpie-Mcp-Client with your name',
      )
    return `agent:${caller.agent}`
  }
  if (raw === 'global:' || raw === 'project:' || raw === 'agent:' || raw.endsWith(':')) {
    throw new Error(`scope ${JSON.stringify(raw)} needs a value after the colon`)
  }
  throw new Error(`scope ${JSON.stringify(raw)} isn't project, global or agent`)
}

export async function callMemoryMcpTool(
  toolName: string,
  rawArgs: unknown,
  caller: MemoryCaller,
): Promise<StreamableMcpToolCallResult> {
  const args =
    rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs)
      ? (rawArgs as Record<string, unknown>)
      : {}
  try {
    if (toolName === 'memory_search') return await runSearch(args, caller)
    if (toolName === 'memory_save') return await runSave(args, caller)
    if (toolName === 'memory_forget') return await runForget(args)
    if (toolName === 'memory_context') return await runContext(args, caller)
    return textResult(`unknown memory tool: ${toolName}`, undefined, true)
  } catch (e) {
    return textResult(errorText(e), undefined, true)
  }
}

async function runSearch(args: Record<string, unknown>, caller: MemoryCaller) {
  const scope = stringArg(args, 'scope').trim() || 'all'
  if (!['all', 'project', 'global'].includes(scope)) {
    throw new Error(`scope must be all, project or global, not ${JSON.stringify(scope)}`)
  }
  const kind = stringArg(args, 'kind').trim().toLowerCase()
  if (kind && !(MEMORY_KINDS as readonly string[]).includes(kind)) {
    throw new Error(`kind ${JSON.stringify(kind)} isn't one of ${MEMORY_KINDS.join(', ')}`)
  }
  let limit = numberArg(args, 'limit')
  if (limit === undefined) limit = 10
  if (!Number.isInteger(limit) || limit < 1) limit = 10
  if (limit > 50) limit = 50
  const projectArg = stringArg(args, 'project')
  let project = caller.project
  let projectFrom = caller.projectFrom
  if (projectArg.trim()) {
    const r = await resolveProjectArg(projectArg, caller)
    project = r.project
    projectFrom = r.from
  }
  if (scope === 'project' && !project) {
    throw new Error(
      'no project here to search: run me from a project folder, or name one with project',
    )
  }
  const scopes = memoryScopes(caller, project, scope as 'all' | 'project' | 'global')
  const query = stringArg(args, 'query')
  const hits = await searchMemoryRecords(
    {
      text: query,
      scopes,
      kinds: kind ? [kind] : [],
      tags: tagsArg(args) ?? [],
      limit,
    },
    { markUsed: Boolean(query.trim()) },
  )
  if (hits.length === 0) {
    return textResult(
      query.trim()
        ? `No memories matched ${JSON.stringify(query.trim())} in ${scopes.join(', ')}.`
        : `No memories yet in ${scopes.join(', ')}.`,
      { hits: [], scopes, project: project?.key ?? null, projectFrom },
    )
  }
  const header = query.trim()
    ? `Found ${hits.length} ${hits.length === 1 ? 'memory' : 'memories'} for ${JSON.stringify(query.trim())} in ${scopes.join(', ')}:`
    : `Memories in ${scopes.join(', ')}:`
  return textResult(`${header}\n${hits.map((h) => `- ${memoryLine(h.memory)}`).join('\n')}`, {
    hits,
    scopes,
    project: project?.key ?? null,
    projectFrom,
  })
}

async function runSave(args: Record<string, unknown>, caller: MemoryCaller) {
  const explicitId = stringArg(args, 'id').trim()
  const text = stringArg(args, 'text').trim()
  if (!text) throw new Error('a memory needs its text')
  if (Array.from(text).length > MEMORY_MAX_TEXT) {
    throw new Error(
      `a memory is one fact, up to ${MEMORY_MAX_TEXT} characters: this one has ${Array.from(text).length}`,
    )
  }
  const kindRaw = stringArg(args, 'kind').trim().toLowerCase()
  if (kindRaw && !(MEMORY_KINDS as readonly string[]).includes(kindRaw)) {
    throw new Error(`kind ${JSON.stringify(kindRaw)} isn't one of ${MEMORY_KINDS.join(', ')}`)
  }
  const kind = kindRaw || 'fact'
  const projectArg = stringArg(args, 'project')
  const resolved = await resolveSaveProject(projectArg, caller)
  const project = resolved.project
  const scopeRaw = stringArg(args, 'scope').trim().toLowerCase()
  const scope = explicitId ? '' : scopeInput(scopeRaw, kind, caller, project)
  const tags = tagsArg(args)
  const why = args.why === undefined ? undefined : stringArg(args, 'why').trim()
  const source: { agent?: string; dir?: string } | null = caller.agent
    ? { agent: caller.agent, ...(caller.dir ? { dir: caller.dir } : {}) }
    : caller.dir
      ? { dir: caller.dir }
      : null
  if (explicitId) {
    const input = {
      text,
      ...(kindRaw ? { kind } : {}),
      ...(scopeRaw ? { scope: scopeInput(scopeRaw, kind, caller, project) } : {}),
      ...(tags !== undefined ? { tags } : {}),
      ...(why !== undefined ? { why } : {}),
    }
    const m = await editMemoryRecord(explicitId, input, project)
    return textResult(`Changed: ${memoryLine(m)}${projectFilesNote(project, m)}`, {
      memory: m,
      added: false,
    })
  }
  const input = {
    text,
    kind,
    scope,
    ...(tags !== undefined ? { tags: cleanMemoryTags(tags) } : {}),
    ...(why !== undefined ? { why } : {}),
  }
  const res: MemorySaveResult = await saveMemoryRecord(input, source, project)
  const note = projectFilesNote(project, res.memory)
  const textOut = res.added
    ? `Remembered: ${memoryLine(res.memory)}${note}`
    : `Already remembered, merged: ${memoryLine(res.memory)}${note}`
  return textResult(textOut, {
    memory: res.memory,
    added: res.added,
    ...(project ? { project: project.key, projectFrom: resolved.from } : {}),
  })
}

async function runForget(args: Record<string, unknown>) {
  const id = stringArg(args, 'id').trim()
  if (!id) throw new Error('id is required')
  const m = await forgetMemoryRecord(id)
  const indent = '  '
  return textResult(
    `Forgotten: [${m.id}] ${m.text
      .split(/\r?\n/)
      .map((l, i) => (i === 0 ? l : indent + l))
      .join('\n')}`,
    {
      memory: m,
      forgotten: true,
    },
  )
}

async function runContext(args: Record<string, unknown>, caller: MemoryCaller) {
  const projectArg = stringArg(args, 'project').trim()
  if (projectArg.toLowerCase() === 'global') {
    throw new Error(
      "global has no project: omit project to see the project you're in, or name a real project",
    )
  }
  let project: MemoryProject | null
  let projectFrom = caller.projectFrom
  if (projectArg) {
    const r = await resolveProjectArg(projectArg, caller)
    project = r.project
    projectFrom = r.from
  } else {
    project = caller.project
    if (!project) {
      throw new Error(
        "couldn't tell which project this is: run me from the project folder, or name it with project",
      )
    }
  }
  const scopes = memoryScopes(caller, project, 'all')
  const ctx = callerContext({ ...caller, projectFrom }, project, scopes)
  const lines = [`server: ${MEMORY_MCP_SERVER_NAME} ${MEMORY_MCP_SERVER_VERSION}`]
  if (ctx.agent) lines.push(`agent: ${ctx.agent.id} (from ${ctx.agent.from})`)
  else
    lines.push(
      'agent: not known (send X-Magpie-Mcp-Client with the agent name to save agent-scoped memories)',
    )
  lines.push(
    `project: ${project.key} (${project.name}) — scope project:${project.key}${ctx.project?.folder ? `, folder ${ctx.project.folder}` : ''}, from ${projectFrom}`,
  )
  lines.push(`searches: ${scopes.join(', ')}`)
  return textResult(lines.join('\n'), {
    server: { name: MEMORY_MCP_SERVER_NAME, version: MEMORY_MCP_SERVER_VERSION },
    ...ctx,
  })
}
export function buildMagpieMemoryMcpDispatchConfig(
  getCaller: () => MemoryCaller = () => memoryCallerOf({}),
): StreamableMcpDispatchConfig {
  return {
    tools: MEMORY_MCP_TOOLS,
    buildInitializeResult: (params) => {
      const p = isMcpRecord(params) ? params : {}
      return {
        protocolVersion: negotiateMcpProtocolVersion(p.protocolVersion),
        capabilities: { tools: { listChanged: false } },
        serverInfo: {
          name: MEMORY_MCP_SERVER_NAME,
          title: MEMORY_MCP_SERVER_TITLE,
          version: MEMORY_MCP_SERVER_VERSION,
        },
        instructions:
          'Memories shared by the agents on this computer, in any harness: the user preferences, rules, facts about them and their projects, and how things are done. Search before asking the user something they may have told you before; save one durable fact per call; forget what the user says is wrong or no longer holds. Use memory_context to see which agent and project this request belongs to.',
      }
    },
    runTool: async (name, args) => callMemoryMcpTool(name, args, getCaller()),
  }
}

export function buildMagpieMemoryMcpServerCard(): Record<string, unknown> {
  return {
    name: MEMORY_MCP_SERVER_NAME,
    title: MEMORY_MCP_SERVER_TITLE,
    version: MEMORY_MCP_SERVER_VERSION,
    description:
      'IHUI AI 跨 Agent 共享记忆 MCP：全局/项目/Agent 三种范围、七类记忆、搜索/保存/遗忘/上下文四工具（memory_search / memory_save / memory_forget / memory_context）。',
    protocol: 'MCP Streamable HTTP（JSON-RPC 2.0，单响应 application/json）',
    transport: { type: 'streamable-http', method: 'POST', endpoint: MEMORY_MCP_ENDPOINT },
    auth: '仅本机回环请求；Authorization: Bearer <完整权限网关 API Key> + X-Api-Secret',
    tools: MEMORY_MCP_TOOLS.map((t) => ({
      name: t.name,
      title: t.title,
      description: t.description,
    })),
  }
}
