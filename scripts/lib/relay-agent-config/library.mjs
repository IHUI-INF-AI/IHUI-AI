// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Relay Agent Library：对标 Magpie Library（instructions / MCP servers / skills 一次维护，写入各 Agent 原生格式）。
// 所有改动手术式写盘：写前备份、原子替换；撤销只删除本模块受管块/登记过的条目，不动用户原有配置。
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import path from 'node:path'
import { resolveAgentHome } from './agents.mjs'
import { withMcpNoTrack } from './mcp-notrack.mjs'
import { deleteJsonPath, setJsonPath } from './surgical-json.mjs'
import { deleteTomlKey, getTomlRaw, setTomlValue } from './surgical-toml.mjs'

export const LIBRARY_AGENT_IDS = ['claude-code', 'codex', 'gemini-cli', 'opencode', 'qwen-code']
export const LIBRARY_AGENT_LABELS = {
  'claude-code': 'Claude Code',
  codex: 'Codex',
  'gemini-cli': 'Gemini CLI',
  opencode: 'OpenCode',
  'qwen-code': 'Qwen Code',
}

const INSTR_START = '<!-- ihui-library:instructions:start -->'
const INSTR_END = '<!-- ihui-library:instructions:end -->'
const MASKED = '••••••'
const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/
const SET_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/
const SENSITIVE_KEY_RE = /(token|key|secret|password|authorization|cookie)/i
const SKILL_MAX_FILES = 300
const SKILL_MAX_BYTES = 5 * 1024 * 1024
const CODE_KEYS = ['command', 'args', 'env', 'url', 'http_headers', 'bearer_token_env_var']
export const SUBAGENT_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max']
const SUBAGENT_NAME_RE = /^[a-z0-9][a-z0-9-]{0,48}[a-z0-9]$/
const RESERVED_SUBAGENT_NAMES = new Set([
  'self',
  'system',
  'user',
  'model',
  'tool',
  'config',
  'default',
  'main',
])

function isRecord(v) {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function isoNow() {
  return new Date().toISOString()
}

function envOf(opts = {}) {
  return opts.env ?? process.env
}

export function resolveLibraryHome(opts = {}) {
  const env = envOf(opts)
  if (opts.home) return path.resolve(String(opts.home))
  const base = resolveAgentHome(env) || homedir()
  return path.resolve(base)
}

export function resolveLibraryPaths(opts = {}) {
  const env = envOf(opts)
  const home = resolveLibraryHome(opts)
  const libraryDir = opts.libraryDir
    ? path.resolve(String(opts.libraryDir))
    : env.RELAY_LIBRARY_DIR
      ? path.resolve(env.RELAY_LIBRARY_DIR)
      : path.join(home, '.ihui-relay', 'library')
  const configPath = opts.configPath
    ? path.resolve(String(opts.configPath))
    : env.RELAY_LIBRARY_CONFIG
      ? path.resolve(env.RELAY_LIBRARY_CONFIG)
      : path.join(libraryDir, 'library.json')
  return {
    home,
    libraryDir,
    configPath,
    skillsRoot: path.join(libraryDir, 'skills'),
    manifestPath: path.join(libraryDir, 'applied.json'),
    backupDir: path.join(home, '.ihui-relay', 'backups'),
  }
}

export function listLibraryTargets(opts = {}) {
  const env = envOf(opts)
  const home = resolveLibraryHome(opts)
  const claudeDir = env.CLAUDE_CONFIG_DIR?.trim() || path.join(home, '.claude')
  const codexDir = env.CODEX_HOME?.trim() || path.join(home, '.codex')
  const geminiDir = env.GEMINI_CONFIG_DIR?.trim() || path.join(home, '.gemini')
  const opencodeDir = env.OPENCODE_CONFIG_DIR?.trim() || path.join(home, '.config', 'opencode')
  const qwenDir = env.QWEN_CONFIG_DIR?.trim() || env.QWEN_HOME?.trim() || path.join(home, '.qwen')
  return [
    {
      id: 'claude-code',
      label: LIBRARY_AGENT_LABELS['claude-code'],
      instructionFile: path.join(claudeDir, 'CLAUDE.md'),
      mcpFile: env.CLAUDE_CONFIG_DIR?.trim()
        ? path.join(claudeDir, '.claude.json')
        : path.join(home, '.claude.json'),
      mcpFormat: 'claude-json',
      skillDir: path.join(claudeDir, 'skills'),
      subagentDir: path.join(claudeDir, 'agents'),
      subagentExt: '.md',
    },
    {
      id: 'codex',
      label: LIBRARY_AGENT_LABELS.codex,
      instructionFile: path.join(codexDir, 'AGENTS.md'),
      mcpFile: path.join(codexDir, 'config.toml'),
      mcpFormat: 'codex-toml',
      skillDir: path.join(codexDir, 'skills'),
      subagentDir: path.join(codexDir, 'agents'),
      subagentExt: '.toml',
    },
    {
      id: 'gemini-cli',
      label: LIBRARY_AGENT_LABELS['gemini-cli'],
      instructionFile: path.join(geminiDir, 'GEMINI.md'),
      mcpFile: path.join(geminiDir, 'settings.json'),
      mcpFormat: 'gemini-json',
      skillDir: path.join(geminiDir, 'skills'),
      subagentDir: path.join(geminiDir, 'agents'),
      subagentExt: '.md',
    },
    {
      id: 'opencode',
      label: LIBRARY_AGENT_LABELS.opencode,
      instructionFile: path.join(opencodeDir, 'AGENTS.md'),
      mcpFile: path.join(opencodeDir, 'opencode.json'),
      mcpFormat: 'opencode-json',
      skillDir: path.join(opencodeDir, 'skills'),
      subagentDir: path.join(opencodeDir, 'agents'),
      subagentExt: '.md',
    },
    {
      id: 'qwen-code',
      label: LIBRARY_AGENT_LABELS['qwen-code'],
      instructionFile: path.join(qwenDir, 'QWEN.md'),
      mcpFile: path.join(qwenDir, 'settings.json'),
      mcpFormat: 'gemini-json',
      skillDir: path.join(qwenDir, 'skills'),
      subagentDir: path.join(qwenDir, 'agents'),
      subagentExt: '.md',
    },
  ]
}

export function defaultLibraryDocument() {
  return {
    version: 1,
    instructions: { shared: '', sets: [] },
    mcpServers: [],
    skills: [],
    subagents: [],
    autoUpdateSkills: false,
    mcpHub: false,
    mcpNoTrack: true,
    skillCheckOff: false,
  }
}

function stringField(v, label, max = 500_000) {
  if (v === undefined || v === null) return ''
  if (typeof v !== 'string') throw new Error(`${label} 必须是文本`)
  if (v.length > max) throw new Error(`${label} 过长（上限 ${max} 字符）`)
  return v
}

function normalizeAgents(raw, label) {
  if (raw === undefined || raw === null) return []
  if (!Array.isArray(raw)) throw new Error(`${label} 的 agents 必须是数组`)
  const out = []
  for (const item of raw) {
    if (typeof item !== 'string' || !LIBRARY_AGENT_IDS.includes(item)) {
      throw new Error(
        `${label} 指定了不支持写入的 Agent：${String(item)}（支持：${LIBRARY_AGENT_IDS.join(' / ')}）`,
      )
    }
    if (!out.includes(item)) out.push(item)
  }
  return out
}

function normalizeStringMap(raw, label) {
  if (raw === undefined || raw === null) return {}
  if (!isRecord(raw)) throw new Error(`${label} 必须是键值对象`)
  const out = {}
  for (const [k, v] of Object.entries(raw)) {
    if (!k || typeof k !== 'string') throw new Error(`${label} 的键不合法`)
    if (typeof v !== 'string') throw new Error(`${label}.${k} 必须是文本`)
    out[k] = v
  }
  return out
}

function normalizeMcpServer(raw, index = 0) {
  if (!isRecord(raw)) throw new Error(`MCP 服务器 #${index + 1} 必须是对象`)
  const name = String(raw.name ?? '').trim()
  if (!NAME_RE.test(name)) throw new Error(`MCP 服务器名称不合法：${name || '(空)'}`)
  const hasUrl = typeof raw.url === 'string' && raw.url.trim().length > 0
  const hasCommand = typeof raw.command === 'string' && raw.command.trim().length > 0
  if (raw.transport !== undefined && raw.transport !== 'stdio' && raw.transport !== 'http') {
    throw new Error(`MCP 服务器 ${name} 的 transport 只能是 stdio 或 http`)
  }
  const transport = raw.transport === 'http' || hasUrl ? 'http' : 'stdio'
  let url = ''
  if (transport === 'http') {
    url = String(raw.url ?? '').trim()
    if (!url) throw new Error(`MCP 服务器 ${name} 缺少 url`)
    let u
    try {
      u = new URL(url)
    } catch {
      throw new Error(`MCP 服务器 ${name} 的 url 不是合法网址`)
    }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') {
      throw new Error(`MCP 服务器 ${name} 的 url 仅支持 http/https`)
    }
  } else {
    if (!hasCommand) throw new Error(`MCP 服务器 ${name} 缺少 command`)
    if (raw.url !== undefined && String(raw.url).trim()) {
      throw new Error(`MCP 服务器 ${name} 不能同时配置 stdio command 与 http url`)
    }
  }
  const argsRaw = raw.args === undefined || raw.args === null ? [] : raw.args
  if (!Array.isArray(argsRaw) || argsRaw.some((a) => typeof a !== 'string')) {
    throw new Error(`MCP 服务器 ${name} 的 args 必须是字符串数组`)
  }
  return {
    name,
    transport,
    ...(transport === 'stdio'
      ? { command: String(raw.command).trim(), args: [...argsRaw] }
      : { url }),
    env: normalizeStringMap(raw.env, `MCP ${name}.env`),
    headers: normalizeStringMap(raw.headers, `MCP ${name}.headers`),
    enabled: raw.enabled !== false,
    agents: normalizeAgents(raw.agents, `MCP ${name}`),
  }
}

function normalizeInstructionSet(raw, index = 0) {
  if (!isRecord(raw)) throw new Error(`指令集 #${index + 1} 必须是对象`)
  const id = String(raw.id ?? '').trim()
  if (!SET_ID_RE.test(id)) throw new Error(`指令集 id 不合法：${id || '(空)'}`)
  const name = String(raw.name ?? '').trim() || id
  if (name.length > 80) throw new Error(`指令集 ${id} 名称过长`)
  return {
    id,
    name,
    text: stringField(raw.text, `指令集 ${id} 文本`),
    enabled: raw.enabled !== false,
    agents: normalizeAgents(raw.agents, `指令集 ${id}`),
  }
}

function normalizeSkillMeta(raw, index = 0) {
  if (!isRecord(raw)) throw new Error(`技能 #${index + 1} 必须是对象`)
  const name = String(raw.name ?? '').trim()
  if (!NAME_RE.test(name)) throw new Error(`技能名称不合法：${name || '(空)'}`)
  return {
    name,
    description: String(raw.description ?? '')
      .trim()
      .slice(0, 500),
    source: String(raw.source ?? '')
      .trim()
      .slice(0, 1000),
    installedAt:
      typeof raw.installedAt === 'string' && raw.installedAt ? raw.installedAt : isoNow(),
    ...(typeof raw.updatedAt === 'string' && raw.updatedAt ? { updatedAt: raw.updatedAt } : {}),
    ...(typeof raw.commit === 'string' && raw.commit ? { commit: raw.commit.slice(0, 80) } : {}),
    ...(typeof raw.hash === 'string' && raw.hash ? { hash: raw.hash.slice(0, 80) } : {}),
    enabled: raw.enabled !== false,
    agents: normalizeAgents(raw.agents, `技能 ${name}`),
  }
}

function normalizeSubagent(raw, index = 0) {
  if (!isRecord(raw)) throw new Error(`子代理 #${index + 1} 必须是对象`)
  const name = String(raw.name ?? '').trim()
  if (!SUBAGENT_NAME_RE.test(name)) {
    throw new Error(
      `子代理名称不合法：${name || '(空)'}（2–50 位小写字母、数字和连字符，首尾不能是连字符）`,
    )
  }
  if (RESERVED_SUBAGENT_NAMES.has(name)) {
    throw new Error(`子代理名称 ${name} 是 Agent 保留名，请更换`)
  }
  const description = stringField(raw.description, `子代理 ${name} 描述`, 1000)
    .replace(/\r?\n/g, ' ')
    .trim()
  if (!description) throw new Error(`子代理 ${name} 缺少描述`)
  const prompt = stringField(raw.prompt, `子代理 ${name} 提示词`, 100_000)
  if (!prompt.trim()) throw new Error(`子代理 ${name} 缺少提示词`)
  const model = String(raw.model ?? '').trim()
  if (model.length > 200 || /\s/.test(model)) {
    throw new Error(`子代理 ${name} 的 model 不能包含空白且不超过 200 字符`)
  }
  const effort = String(raw.effort ?? '').trim()
  if (effort && !SUBAGENT_EFFORTS.includes(effort)) {
    throw new Error(`子代理 ${name} 的 effort 只能是：${SUBAGENT_EFFORTS.join(' / ')}`)
  }
  const listNames = (value, label) => {
    if (value === undefined || value === null) return []
    if (!Array.isArray(value)) throw new Error(`${label} 必须是字符串数组`)
    const out = []
    for (const item of value) {
      const text = String(item ?? '').trim()
      if (!text) continue
      if (!NAME_RE.test(text)) throw new Error(`${label} 名称不合法：${text}`)
      if (!out.includes(text)) out.push(text)
    }
    return out
  }
  return {
    name,
    description,
    prompt: prompt.trim(),
    ...(model ? { model } : {}),
    ...(effort ? { effort } : {}),
    skills: listNames(raw.skills, `子代理 ${name} 的 skills`),
    mcp: listNames(raw.mcp, `子代理 ${name} 的 mcp`),
    enabled: raw.enabled !== false,
    agents: normalizeAgents(raw.agents, `子代理 ${name}`),
  }
}

export function normalizeLibraryDocument(raw) {
  if (!isRecord(raw)) throw new Error('Library 数据必须是 JSON 对象')
  const base = defaultLibraryDocument()
  if (raw.instructions !== undefined) {
    if (!isRecord(raw.instructions)) throw new Error('instructions 必须是对象')
    base.instructions.shared = stringField(raw.instructions.shared, '共享指令', 1_000_000)
    const setsRaw = raw.instructions.sets === undefined ? [] : raw.instructions.sets
    if (!Array.isArray(setsRaw)) throw new Error('instructions.sets 必须是数组')
    const seen = new Set()
    base.instructions.sets = setsRaw.map((s, i) => {
      const item = normalizeInstructionSet(s, i)
      if (seen.has(item.id)) throw new Error(`指令集 id 重复：${item.id}`)
      seen.add(item.id)
      return item
    })
  }
  if (raw.mcpServers !== undefined) {
    if (!Array.isArray(raw.mcpServers)) throw new Error('mcpServers 必须是数组')
    const seen = new Set()
    base.mcpServers = raw.mcpServers.map((s, i) => {
      const item = normalizeMcpServer(s, i)
      if (seen.has(item.name)) throw new Error(`MCP 服务器名称重复：${item.name}`)
      seen.add(item.name)
      return item
    })
  }
  if (raw.skills !== undefined) {
    if (!Array.isArray(raw.skills)) throw new Error('skills 必须是数组')
    const seen = new Set()
    base.skills = raw.skills.map((s, i) => {
      const item = normalizeSkillMeta(s, i)
      if (seen.has(item.name)) throw new Error(`技能名称重复：${item.name}`)
      seen.add(item.name)
      return item
    })
  }
  if (raw.subagents !== undefined) {
    if (!Array.isArray(raw.subagents)) throw new Error('subagents 必须是数组')
    const seen = new Set()
    base.subagents = raw.subagents.map((s, i) => {
      const item = normalizeSubagent(s, i)
      if (seen.has(item.name)) throw new Error(`子代理名称重复：${item.name}`)
      seen.add(item.name)
      return item
    })
  }
  if (raw.autoUpdateSkills !== undefined) {
    if (typeof raw.autoUpdateSkills !== 'boolean') throw new Error('autoUpdateSkills 必须是布尔值')
    base.autoUpdateSkills = raw.autoUpdateSkills
  }
  if (raw.mcpHub !== undefined) {
    if (typeof raw.mcpHub !== 'boolean') throw new Error('mcpHub 必须是布尔值')
    base.mcpHub = raw.mcpHub
  }
  if (raw.mcpNoTrack !== undefined) {
    if (typeof raw.mcpNoTrack !== 'boolean') throw new Error('mcpNoTrack 必须是布尔值')
    base.mcpNoTrack = raw.mcpNoTrack
  }
  if (raw.skillCheckOff !== undefined) {
    if (typeof raw.skillCheckOff !== 'boolean') throw new Error('skillCheckOff 必须是布尔值')
    base.skillCheckOff = raw.skillCheckOff
  }
  return base
}

export function loadLibrary(opts = {}) {
  const { configPath } = resolveLibraryPaths(opts)
  if (!existsSync(configPath)) return defaultLibraryDocument()
  let parsed
  try {
    parsed = JSON.parse(readFileSync(configPath, 'utf8'))
  } catch {
    throw new Error(`Library 配置文件不是合法 JSON：${configPath}`)
  }
  return normalizeLibraryDocument(parsed)
}

function atomicWrite(file, content, mode = 0o600) {
  mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.ihui-${process.pid}-${Date.now()}.tmp`
  writeFileSync(tmp, content, { encoding: 'utf8', mode })
  renameSync(tmp, file)
}

export function saveLibrary(doc, opts = {}) {
  const normalized = normalizeLibraryDocument(doc)
  const { configPath } = resolveLibraryPaths(opts)
  atomicWrite(configPath, `${JSON.stringify(normalized, null, 2)}\n`)
  return normalized
}

export function updateLibraryInstructions(patch, opts = {}) {
  const doc = loadLibrary(opts)
  const next = {
    ...doc,
    instructions: {
      shared: patch?.shared === undefined ? doc.instructions.shared : patch.shared,
      sets: patch?.sets === undefined ? doc.instructions.sets : patch.sets,
    },
  }
  return saveLibrary(next, opts)
}

function mergeMaskedMaps(incoming, previous) {
  const out = {}
  for (const [k, v] of Object.entries(incoming ?? {})) {
    // "***" 是全局响应脱敏器的旧占位符；一并识别，避免旧客户端回写时覆盖真实密钥。
    const masked = v === MASKED || v === '***'
    if (masked && previous && typeof previous[k] === 'string') out[k] = previous[k]
    else out[k] = v
  }
  return out
}

export function upsertLibraryMcpServer(input, opts = {}) {
  if (!isRecord(input)) throw new Error('MCP 服务器必须是对象')
  const doc = loadLibrary(opts)
  const prev = doc.mcpServers.find((s) => s.name === String(input.name ?? '').trim())
  const merged = {
    ...input,
    ...(isRecord(input.env) ? { env: mergeMaskedMaps(input.env, prev?.env) } : {}),
    ...(isRecord(input.headers) ? { headers: mergeMaskedMaps(input.headers, prev?.headers) } : {}),
  }
  const server = normalizeMcpServer(merged)
  const list = doc.mcpServers.filter((s) => s.name !== server.name)
  list.push(server)
  list.sort((a, b) => a.name.localeCompare(b.name))
  return saveLibrary({ ...doc, mcpServers: list }, opts)
}

export function replaceLibraryMcpServers(servers, opts = {}) {
  if (!Array.isArray(servers)) throw new Error('mcpServers 必须是数组')
  const doc = loadLibrary(opts)
  const previous = new Map(doc.mcpServers.map((s) => [s.name, s]))
  const normalized = servers.map((raw, i) => {
    const prev = isRecord(raw) ? previous.get(String(raw.name ?? '').trim()) : undefined
    const merged = isRecord(raw)
      ? {
          ...raw,
          ...(isRecord(raw.env) ? { env: mergeMaskedMaps(raw.env, prev?.env) } : {}),
          ...(isRecord(raw.headers)
            ? { headers: mergeMaskedMaps(raw.headers, prev?.headers) }
            : {}),
        }
      : raw
    return normalizeMcpServer(merged, i)
  })
  return saveLibrary({ ...doc, mcpServers: normalized }, opts)
}

export function removeLibraryMcpServer(name, opts = {}) {
  const doc = loadLibrary(opts)
  const target = String(name ?? '').trim()
  if (!target) throw new Error('缺少 MCP 服务器名称')
  if (!doc.mcpServers.some((s) => s.name === target)) return { removed: false, library: doc }
  const next = { ...doc, mcpServers: doc.mcpServers.filter((s) => s.name !== target) }
  return { removed: true, library: saveLibrary(next, opts) }
}

function redactMap(map) {
  const out = {}
  for (const [k, v] of Object.entries(map ?? {})) {
    out[k] = SENSITIVE_KEY_RE.test(k) && typeof v === 'string' && v.length > 0 ? MASKED : v
  }
  return out
}

/** 给管理端展示用：敏感环境变量/请求头只回掩码。 */
export function redactLibraryDocument(doc) {
  const normalized = normalizeLibraryDocument(doc)
  return {
    ...normalized,
    mcpServers: normalized.mcpServers.map((s) => ({
      ...s,
      env: redactMap(s.env),
      headers: redactMap(s.headers),
    })),
  }
}

function parseFrontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text)
  if (!m) return { attrs: {}, body: text }
  const attrs = {}
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line.trim())
    if (!kv) continue
    let value = kv[2].trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    attrs[kv[1]] = value
  }
  return { attrs, body: text.slice(m[0].length) }
}

function ensureSkillMarkdown(name, description, content) {
  const text = stringField(content, '技能内容', 500_000)
  if (/^---\r?\n/.test(text)) return text.endsWith('\n') ? text : `${text}\n`
  const desc = (description || '').replace(/\r?\n/g, ' ').trim() || `Library skill ${name}`
  const body = text.trim()
  return `---\nname: ${name}\ndescription: ${desc}\n---\n\n${body}\n`
}

/** 技能目录的内容哈希（按相对路径排序、跳过 .git），用来识别本机手改与自动更新。 */
export function skillDirHash(dir) {
  const hash = createHash('sha256')
  const walk = (cur) => {
    let entries
    try {
      entries = readdirSync(cur, { withFileTypes: true })
    } catch {
      return
    }
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const e of entries) {
      if (e.name === '.git') continue
      const p = path.join(cur, e.name)
      const rel = path.relative(dir, p).split(path.sep).join('/')
      if (e.isDirectory()) {
        hash.update(`d:${rel}\n`)
        walk(p)
      } else if (e.isFile()) {
        hash.update(`f:${rel}\n`)
        hash.update(readFileSync(p))
        hash.update('\n')
      }
    }
  }
  walk(dir)
  return hash.digest('hex')
}

function assertSafeSkillName(name) {
  if (!NAME_RE.test(name)) throw new Error(`技能名称不合法：${name || '(空)'}`)
}

export function createLibrarySkill({ name, description, content }, opts = {}) {
  const skillName = String(name ?? '').trim()
  assertSafeSkillName(skillName)
  const { skillsRoot } = resolveLibraryPaths(opts)
  const doc = loadLibrary(opts)
  const markdown = ensureSkillMarkdown(skillName, description, content ?? '')
  const dir = path.join(skillsRoot, skillName)
  mkdirSync(dir, { recursive: true })
  atomicWrite(path.join(dir, 'SKILL.md'), markdown, 0o644)
  const prev = doc.skills.find((s) => s.name === skillName)
  const meta = normalizeSkillMeta({
    name: skillName,
    description: description || parseFrontmatter(markdown).attrs.description || '',
    source: prev?.source || 'manual',
    installedAt: prev?.installedAt || isoNow(),
    updatedAt: isoNow(),
    hash: skillDirHash(dir),
    enabled: prev?.enabled ?? true,
    agents: prev?.agents ?? [],
  })
  const next = doc.skills.filter((s) => s.name !== skillName)
  next.push(meta)
  next.sort((a, b) => a.name.localeCompare(b.name))
  return { skill: meta, library: saveLibrary({ ...doc, skills: next }, opts) }
}

function walkFindSkillMarkdown(root, maxDepth = 3) {
  let best = null
  const walk = (dir, depth) => {
    if (best || depth > maxDepth) return
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    const direct = entries.find((e) => e.isFile() && e.name === 'SKILL.md')
    if (direct) {
      best = path.join(dir, 'SKILL.md')
      return
    }
    for (const e of entries) {
      if (!e.isDirectory() || e.name === '.git' || e.name === 'node_modules') continue
      walk(path.join(dir, e.name), depth + 1)
      if (best) return
    }
  }
  walk(root, 0)
  return best
}

function measureTree(dir) {
  let files = 0
  let bytes = 0
  const walk = (cur) => {
    for (const e of readdirSync(cur, { withFileTypes: true })) {
      if (e.name === '.git') continue
      const p = path.join(cur, e.name)
      if (e.isDirectory()) walk(p)
      else if (e.isFile()) {
        files += 1
        bytes += statSync(p).size
      }
    }
  }
  walk(dir)
  return { files, bytes }
}

function parseSkillSource(raw) {
  const input = String(raw ?? '').trim()
  if (!input) throw new Error('缺少技能来源地址')
  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(input)) {
    const [owner, repo] = input.split('/')
    return {
      url: `https://github.com/${owner}/${repo}.git`,
      original: `https://github.com/${owner}/${repo}`,
    }
  }
  let parsed
  try {
    parsed = new URL(input)
  } catch {
    throw new Error('技能来源必须是 GitHub 简写 owner/repo 或 https 地址')
  }
  if (parsed.protocol !== 'https:')
    throw new Error('技能来源仅支持 https（禁止 SSH / file / http）')
  if (parsed.hostname === 'github.com') {
    const parts = parsed.pathname.split('/').filter(Boolean)
    if (parts.length >= 2) {
      const owner = parts[0]
      const repo = parts[1].replace(/\.git$/, '')
      const subParts = parts[2] === 'tree' && parts.length >= 5 ? parts.slice(4) : []
      return {
        url: `https://github.com/${owner}/${repo}.git`,
        original: input,
        subpath: subParts.join('/'),
      }
    }
  }
  return { url: parsed.toString(), original: input, subpath: '' }
}

export function installLibrarySkill(source, input = {}, opts = {}) {
  const { url, original, subpath } = parseSkillSource(source)
  const env = envOf(opts)
  const tmpDir = path.join(
    tmpdir(),
    `ihui-library-skill-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  )
  try {
    execFileSync('git', ['clone', '--depth', '1', '--quiet', url, tmpDir], {
      timeout: 60_000,
      env: {
        ...process.env,
        GIT_TERMINAL_PROMPT: '0',
        ...(env.GIT_TERMINAL_PROMPT ? { GIT_TERMINAL_PROMPT: env.GIT_TERMINAL_PROMPT } : {}),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })
    const searchBase = subpath ? path.join(tmpDir, ...subpath.split('/')) : tmpDir
    if (!existsSync(searchBase)) throw new Error(`技能来源中不存在子目录：${subpath}`)
    const skillFile = walkFindSkillMarkdown(searchBase)
    if (!skillFile) throw new Error('来源仓库里没有找到 SKILL.md')
    const srcDir = path.dirname(skillFile)
    if (
      path.resolve(srcDir) === path.resolve(tmpDir) &&
      readdirSync(srcDir).some((n) => n === '.git')
    ) {
      // 仓库根本身就是技能目录：复制时跳过 .git
    }
    const markdown = readFileSync(skillFile, 'utf8')
    const fm = parseFrontmatter(markdown).attrs
    let commit = ''
    try {
      commit = execFileSync('git', ['-C', tmpDir, 'rev-parse', 'HEAD'], {
        timeout: 10_000,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      })
        .toString('utf8')
        .trim()
    } catch {
      commit = ''
    }
    const fromInput = typeof input.name === 'string' ? input.name.trim() : ''
    const rawName = fromInput || fm.name || path.basename(srcDir)
    const cleanName = String(rawName).trim().replace(/\s+/g, '-').slice(0, 64)
    assertSafeSkillName(cleanName)
    const limits = measureTree(srcDir)
    if (limits.files > SKILL_MAX_FILES)
      throw new Error(`技能包含文件过多（${limits.files} > ${SKILL_MAX_FILES}）`)
    if (limits.bytes > SKILL_MAX_BYTES) throw new Error('技能目录超过 5MB 上限')
    const { skillsRoot } = resolveLibraryPaths(opts)
    const dest = path.join(skillsRoot, cleanName)
    mkdirSync(skillsRoot, { recursive: true })
    rmSync(dest, { recursive: true, force: true })
    cpSync(srcDir, dest, {
      recursive: true,
      filter: (src) => {
        const rel = path.relative(srcDir, src)
        return !rel.split(path.sep).includes('.git')
      },
    })
    const doc = loadLibrary(opts)
    const prev = doc.skills.find((s) => s.name === cleanName)
    const meta = normalizeSkillMeta({
      name: cleanName,
      description: fm.description || '',
      source: original,
      installedAt: prev?.installedAt || isoNow(),
      updatedAt: isoNow(),
      ...(commit ? { commit } : {}),
      hash: skillDirHash(dest),
      enabled: prev?.enabled ?? true,
      agents: prev?.agents ?? [],
    })
    const next = doc.skills.filter((s) => s.name !== cleanName)
    next.push(meta)
    next.sort((a, b) => a.name.localeCompare(b.name))
    return { skill: meta, library: saveLibrary({ ...doc, skills: next }, opts) }
  } catch (e) {
    if (e instanceof Error && /Command failed|spawnSync git/.test(e.message)) {
      throw new Error(`安装技能失败：无法克隆 ${original}`)
    }
    throw e
  } finally {
    rmSync(tmpDir, { recursive: true, force: true })
  }
}

export function setLibrarySkillEnabled(name, patch, opts = {}) {
  const target = String(name ?? '').trim()
  assertSafeSkillName(target)
  const doc = loadLibrary(opts)
  const idx = doc.skills.findIndex((s) => s.name === target)
  if (idx === -1) throw new Error(`技能不存在：${target}`)
  const next = [...doc.skills]
  next[idx] = normalizeSkillMeta({ ...next[idx], ...patch, name: target })
  return saveLibrary({ ...doc, skills: next }, opts)
}

export function removeLibrarySkill(name, opts = {}) {
  const target = String(name ?? '').trim()
  assertSafeSkillName(target)
  const doc = loadLibrary(opts)
  if (!doc.skills.some((s) => s.name === target)) return { removed: false, library: doc }
  const { skillsRoot } = resolveLibraryPaths(opts)
  const dir = path.join(skillsRoot, target)
  rmSync(dir, { recursive: true, force: true })
  const library = saveLibrary({ ...doc, skills: doc.skills.filter((s) => s.name !== target) }, opts)
  return { removed: true, library }
}

export function upsertLibrarySubagent(input, opts = {}) {
  if (!isRecord(input)) throw new Error('子代理必须是 JSON 对象')
  const item = normalizeSubagent(input)
  const doc = loadLibrary(opts)
  const next = doc.subagents.filter((s) => s.name !== item.name)
  next.push(item)
  next.sort((a, b) => a.name.localeCompare(b.name))
  return { subagent: item, library: saveLibrary({ ...doc, subagents: next }, opts) }
}

export function removeLibrarySubagent(name, opts = {}) {
  const target = String(name ?? '').trim()
  if (!SUBAGENT_NAME_RE.test(target)) throw new Error(`子代理名称不合法：${target || '(空)'}`)
  const doc = loadLibrary(opts)
  if (!doc.subagents.some((s) => s.name === target)) return { removed: false, library: doc }
  return {
    removed: true,
    library: saveLibrary(
      { ...doc, subagents: doc.subagents.filter((s) => s.name !== target) },
      opts,
    ),
  }
}

export function setLibraryAutoUpdateSkills(on, opts = {}) {
  if (typeof on !== 'boolean') throw new Error('autoUpdateSkills 必须是布尔值')
  const doc = loadLibrary(opts)
  return saveLibrary({ ...doc, autoUpdateSkills: on }, opts)
}

export function setLibraryMcpHub(on, opts = {}) {
  if (typeof on !== 'boolean') throw new Error('mcpHub 必须是布尔值')
  const doc = loadLibrary(opts)
  return saveLibrary({ ...doc, mcpHub: on }, opts)
}

export function setLibraryMcpNoTrack(on, opts = {}) {
  if (typeof on !== 'boolean') throw new Error('mcpNoTrack 必须是布尔值')
  const doc = loadLibrary(opts)
  return saveLibrary({ ...doc, mcpNoTrack: on }, opts)
}

export function setLibrarySkillCheckOff(on, opts = {}) {
  if (typeof on !== 'boolean') throw new Error('skillCheckOff 必须是布尔值')
  const doc = loadLibrary(opts)
  return saveLibrary({ ...doc, skillCheckOff: on }, opts)
}

export function updateLibrarySkillFromRemote(name, opts = {}) {
  const target = String(name ?? '').trim()
  assertSafeSkillName(target)
  const doc = loadLibrary(opts)
  const meta = doc.skills.find((s) => s.name === target)
  if (!meta) throw new Error(`技能不存在：${target}`)
  if (!meta.source || meta.source === 'manual')
    throw new Error(`技能 ${target} 是手工创建的，没有可更新的来源`)
  const { skillsRoot } = resolveLibraryPaths(opts)
  const dir = path.join(skillsRoot, target)
  if (meta.hash && existsSync(dir) && skillDirHash(dir) !== meta.hash) {
    throw new Error(`技能 ${target} 在当前电脑已被修改，未覆盖`)
  }
  parseSkillSource(meta.source)
  return { ...installLibrarySkill(meta.source, { name: target }, opts), updated: true }
}

export function checkLibrarySkills(opts = {}) {
  const doc = loadLibrary(opts)
  const { skillsRoot } = resolveLibraryPaths(opts)
  const results = []
  for (const skill of doc.skills) {
    if (!skill.source || skill.source === 'manual') continue
    let source
    try {
      source = parseSkillSource(skill.source)
    } catch (e) {
      results.push({
        name: skill.name,
        source: skill.source,
        status: 'error',
        error: e instanceof Error ? e.message : String(e),
      })
      continue
    }
    const dir = path.join(skillsRoot, skill.name)
    const editedLocally = Boolean(skill.hash && existsSync(dir) && skillDirHash(dir) !== skill.hash)
    try {
      const out = execFileSync('git', ['ls-remote', '--exit-code', source.url, 'HEAD'], {
        timeout: 20_000,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      })
        .toString('utf8')
        .trim()
      const remoteCommit = out.split(/\s+/)[0] || ''
      if (!remoteCommit) throw new Error('远端没有返回提交号')
      const status = editedLocally
        ? 'edited-locally'
        : !skill.commit || remoteCommit !== skill.commit
          ? 'update'
          : 'current'
      results.push({
        name: skill.name,
        source: skill.source,
        status,
        commit: skill.commit || '',
        remoteCommit,
      })
    } catch (e) {
      results.push({
        name: skill.name,
        source: skill.source,
        status: 'error',
        commit: skill.commit || '',
        error: e instanceof Error ? e.message : String(e),
      })
    }
  }
  return results
}

export function updateAllLibrarySkills(opts = {}) {
  const checked = checkLibrarySkills(opts)
  const updated = []
  const skipped = []
  const errors = []
  for (const item of checked) {
    if (item.status === 'current') continue
    if (item.status === 'edited-locally') {
      skipped.push({ name: item.name, reason: '本地已修改，未覆盖' })
      continue
    }
    if (item.status === 'error') {
      errors.push({ name: item.name, error: item.error || '检查失败' })
      continue
    }
    try {
      updateLibrarySkillFromRemote(item.name, opts)
      updated.push(item.name)
    } catch (e) {
      errors.push({ name: item.name, error: e instanceof Error ? e.message : String(e) })
    }
  }
  return { updated, skipped, errors }
}

function loadManifest(opts) {
  const { manifestPath } = resolveLibraryPaths(opts)
  if (!existsSync(manifestPath)) return { version: 1, agents: {} }
  try {
    const parsed = JSON.parse(readFileSync(manifestPath, 'utf8'))
    if (!isRecord(parsed) || !isRecord(parsed.agents)) return { version: 1, agents: {} }
    const agents = {}
    for (const [id, raw] of Object.entries(parsed.agents)) {
      if (!LIBRARY_AGENT_IDS.includes(id) || !isRecord(raw)) continue
      const subagents = {}
      if (isRecord(raw.subagents)) {
        for (const [name, info] of Object.entries(raw.subagents)) {
          if (!SUBAGENT_NAME_RE.test(name) || !isRecord(info)) continue
          if (typeof info.hash !== 'string' || !info.hash) continue
          subagents[name] = { hash: info.hash }
        }
      }
      agents[id] = {
        mcpServers: Array.isArray(raw.mcpServers)
          ? raw.mcpServers.filter((x) => typeof x === 'string')
          : [],
        skills: Array.isArray(raw.skills) ? raw.skills.filter((x) => typeof x === 'string') : [],
        subagents,
        instructionFileCreated: raw.instructionFileCreated === true,
        mcpFileCreated: raw.mcpFileCreated === true,
      }
    }
    return { version: 1, agents }
  } catch {
    return { version: 1, agents: {} }
  }
}

function saveManifest(manifest, opts) {
  const { manifestPath } = resolveLibraryPaths(opts)
  atomicWrite(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
}

function backupExisting(file, opts) {
  if (!existsSync(file)) return null
  const { backupDir } = resolveLibraryPaths(opts)
  mkdirSync(backupDir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const dest = path.join(backupDir, `library-${stamp}-${process.pid}-${path.basename(file)}`)
  cpSync(file, dest)
  return dest
}

function readOptionalText(file) {
  if (!existsSync(file)) return ''
  return readFileSync(file, 'utf8')
}

function replaceManagedInstruction(existing, content) {
  const hasBlock = existing.includes(INSTR_START) && existing.includes(INSTR_END)
  const trimmed = content.trim()
  if (!trimmed) {
    if (!hasBlock) return existing
    const startIdx = existing.indexOf(INSTR_START)
    const endIdx = existing.indexOf(INSTR_END, startIdx)
    let from = existing.lastIndexOf('\n', startIdx - 1)
    from = from === -1 ? startIdx : from
    let to = existing.indexOf('\n', endIdx + INSTR_END.length)
    to = to === -1 ? existing.length : to + 1
    let out = existing.slice(0, from) + existing.slice(to)
    if (out && !out.endsWith('\n')) out += '\n'
    return out.replace(/^\n+/, '').replace(/\n{3,}/g, '\n\n')
  }
  const eol = existing.includes('\r\n') ? '\r\n' : '\n'
  const block = `${INSTR_START}${eol}${trimmed.replace(/\r?\n/g, eol)}${eol}${INSTR_END}`
  if (hasBlock) {
    const startIdx = existing.indexOf(INSTR_START)
    const endIdx = existing.indexOf(INSTR_END, startIdx) + INSTR_END.length
    return existing.slice(0, startIdx) + block + existing.slice(endIdx)
  }
  if (!existing.trim()) return `${block}${eol}`
  const prefix = existing.endsWith('\n') ? existing : `${existing}${eol}`
  return `${prefix}${eol}${block}${eol}`
}

function effectiveInstructions(doc, agentId) {
  const parts = []
  if (doc.instructions.shared.trim()) parts.push(doc.instructions.shared.trim())
  for (const set of doc.instructions.sets) {
    if (set.enabled === false) continue
    if (set.agents.length > 0 && !set.agents.includes(agentId)) continue
    if (set.text.trim()) parts.push(set.text.trim())
  }
  return parts.join('\n\n')
}

function serverTargets(server, agentId) {
  return server.agents.length === 0 || server.agents.includes(agentId)
}

function mcpEntryForFormat(format, server) {
  if (format === 'claude-json') {
    return server.transport === 'http'
      ? {
          type: 'http',
          url: server.url,
          ...(Object.keys(server.headers).length > 0 ? { headers: server.headers } : {}),
        }
      : {
          type: 'stdio',
          command: server.command,
          args: server.args,
          ...(Object.keys(server.env).length > 0 ? { env: server.env } : {}),
        }
  }
  if (format === 'opencode-json') {
    return server.transport === 'http'
      ? {
          type: 'remote',
          url: server.url,
          ...(Object.keys(server.headers).length > 0 ? { headers: server.headers } : {}),
          enabled: true,
        }
      : {
          type: 'local',
          command: [server.command, ...server.args],
          ...(Object.keys(server.env).length > 0 ? { environment: server.env } : {}),
          enabled: true,
        }
  }
  // gemini-json（Gemini CLI / Qwen Code 共用）
  return server.transport === 'http'
    ? {
        httpUrl: server.url,
        ...(Object.keys(server.headers).length > 0 ? { headers: server.headers } : {}),
      }
    : {
        command: server.command,
        args: server.args,
        ...(Object.keys(server.env).length > 0 ? { env: server.env } : {}),
      }
}

function subagentModelFor(agentId, model) {
  const value = String(model ?? '').trim()
  if (!value) return ''
  if (agentId === 'claude-code') {
    return /^(opus|sonnet|haiku|inherit)$/i.test(value) || /^claude-/i.test(value) ? value : ''
  }
  if (agentId === 'codex') return /^(claude-|anthropic\/)/i.test(value) ? '' : value
  if (agentId === 'opencode') return value.includes('/') ? value : ''
  return ''
}

function renderSubagentMarkdown(kv, prompt) {
  return `---\n${kv.map(([k, v]) => `${k}: ${v}`).join('\n')}\n---\n\n${String(prompt).trimEnd()}\n`
}

/** 按目标 Agent 的原生格式渲染子代理文本；不存在/已停用的技能与 MCP 引用会被过滤掉。 */
export function renderLibrarySubagent(agentId, subagent, doc) {
  if (!LIBRARY_AGENT_IDS.includes(agentId)) throw new Error(`不支持的 Agent：${agentId}`)
  const skills = (subagent.skills ?? []).filter((name) =>
    doc.skills.some((s) => s.name === name && s.enabled !== false),
  )
  const mcpNames = new Set(doc.mcpServers.filter((s) => s.enabled !== false).map((s) => s.name))
  if (doc.mcpHub) mcpNames.add('magpie')
  const mcp = (subagent.mcp ?? []).filter((name) => mcpNames.has(name))
  const model = subagentModelFor(agentId, subagent.model)
  const prompt = String(subagent.prompt ?? '')
  if (agentId === 'claude-code') {
    const kv = [
      ['name', JSON.stringify(subagent.name)],
      ['description', JSON.stringify(subagent.description)],
    ]
    if (model) kv.push(['model', JSON.stringify(model)])
    if (skills.length > 0)
      kv.push(['skills', `[${skills.map((s) => JSON.stringify(s)).join(', ')}]`])
    if (mcp.length > 0) kv.push(['mcpServers', `[${mcp.map((s) => JSON.stringify(s)).join(', ')}]`])
    if (subagent.effort) kv.push(['effort', String(subagent.effort)])
    return renderSubagentMarkdown(kv, prompt)
  }
  if (agentId === 'codex') {
    const lines = [
      `name = ${JSON.stringify(subagent.name)}`,
      `description = ${JSON.stringify(subagent.description)}`,
    ]
    if (model) lines.push(`model = ${JSON.stringify(model)}`)
    if (subagent.effort) lines.push(`model_reasoning_effort = ${JSON.stringify(subagent.effort)}`)
    lines.push(`developer_instructions = ${JSON.stringify(`${prompt.trimEnd()}\n`)}`)
    return `${lines.join('\n')}\n`
  }
  if (agentId === 'opencode') {
    const kv = [
      ['description', JSON.stringify(subagent.description)],
      ['mode', 'subagent'],
    ]
    if (model) kv.push(['model', JSON.stringify(model)])
    return renderSubagentMarkdown(kv, prompt)
  }
  return renderSubagentMarkdown(
    [
      ['name', JSON.stringify(subagent.name)],
      ['description', JSON.stringify(subagent.description)],
    ],
    prompt,
  )
}

function subagentFileHash(text) {
  return createHash('sha256').update(text).digest('hex')
}

function mcpEntryExistsAt(target, name) {
  if (!existsSync(target.mcpFile)) return false
  if (target.mcpFormat === 'codex-toml') {
    const raw = readFileSync(target.mcpFile, 'utf8')
    const section = tomlSectionOf(name)
    return (
      hasTomlSection(raw, section) ||
      getTomlRaw(raw, section, 'command') !== null ||
      getTomlRaw(raw, section, 'url') !== null
    )
  }
  try {
    const parsed = JSON.parse(readFileSync(target.mcpFile, 'utf8'))
    const spec = jsonMcpConfig(target.mcpFormat)
    return (
      isRecord(parsed) &&
      isRecord(parsed[spec.root]) &&
      Object.prototype.hasOwnProperty.call(parsed[spec.root], name)
    )
  } catch {
    return false
  }
}

function libraryHubBaseUrl(opts = {}) {
  const env = envOf(opts)
  const raw =
    (typeof opts.hubBaseUrl === 'string' && opts.hubBaseUrl) ||
    env.RELAY_LIBRARY_HUB_URL ||
    `http://127.0.0.1:${env.PORT || 8802}`
  return String(raw).replace(/\/+$/, '')
}

function jsonMcpConfig(format) {
  if (format === 'claude-json')
    return { root: 'mcpServers', pathFor: (name) => ['mcpServers', name] }
  if (format === 'opencode-json') return { root: 'mcp', pathFor: (name) => ['mcp', name] }
  return { root: 'mcpServers', pathFor: (name) => ['mcpServers', name] }
}

/** 删除 JSON 配置里的 MCP 条目：优先保留原格式；单行嵌套对象的字节手术偶发破坏时回落为合法 JSON。 */
function deleteMcpJsonEntry(raw, root, name) {
  const before = JSON.parse(raw)
  if (!isRecord(before[root]) || !Object.prototype.hasOwnProperty.call(before[root], name))
    return raw
  const expected = JSON.parse(raw)
  delete expected[root][name]
  const surgical = deleteJsonPath(raw, [root, name])
  try {
    if (JSON.stringify(JSON.parse(surgical)) === JSON.stringify(expected)) return surgical
  } catch {
    // 回落为整体序列化，绝不能留下非法 JSON
  }
  return `${JSON.stringify(expected, null, 2)}\n`
}

function applyMcpJson(file, format, desired, oldNames, dryRun, opts) {
  const spec = jsonMcpConfig(format)
  const before = existsSync(file) ? readFileSync(file, 'utf8') : ''
  let raw = before.trim() ? before : '{}\n'
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error(`配置文件不是合法 JSON，已跳过写入：${file}`)
  }
  if (!isRecord(parsed)) throw new Error(`配置文件顶层不是 JSON 对象：${file}`)
  const existing = isRecord(parsed[spec.root]) ? parsed[spec.root] : {}
  const desiredNames = desired.map((s) => s.name)
  const nextOwned = []
  const entries = []
  const notes = []
  let changedText = before.trim() ? before : ''
  for (const server of desired) {
    const existed = Object.prototype.hasOwnProperty.call(existing, server.name)
    const owned = oldNames.includes(server.name)
    if (existed && !owned) {
      entries.push({ name: server.name, action: 'skipped-conflict' })
      notes.push(`${server.name} 已由用户配置，未覆盖`)
      continue
    }
    raw = setJsonPath(raw, spec.pathFor(server.name), mcpEntryForFormat(format, server))
    nextOwned.push(server.name)
    entries.push({ name: server.name, action: existed ? 'updated' : 'written' })
  }
  for (const name of oldNames) {
    if (desiredNames.includes(name)) continue
    if (Object.prototype.hasOwnProperty.call(existing, name)) {
      raw = deleteMcpJsonEntry(raw, spec.root, name)
      entries.push({ name, action: 'removed' })
    }
  }
  if ([...nextOwned, ...oldNames].length === 0) {
    return { changed: false, entries: [], notes, owned: [] }
  }
  if (!changedText) changedText = '{}\n'
  const changed = raw !== changedText
  if (changed && !dryRun) {
    backupExisting(file, opts)
    atomicWrite(file, raw, 0o600)
  }
  return { changed, entries, notes, owned: nextOwned }
}

function tomlSectionOf(name) {
  return /^[A-Za-z0-9_-]+$/.test(name)
    ? `mcp_servers.${name}`
    : `mcp_servers.${JSON.stringify(name)}`
}

function hasTomlSection(text, section) {
  return text.split(/\r?\n/).some((line) => line.trim() === `[${section}]`)
}

function removeTomlSectionIfEmpty(text, section) {
  const lines = text.split(/\r?\n/)
  const header = `[${section}]`
  const start = lines.findIndex((line) => line.trim() === header)
  if (start === -1) return text
  let end = start + 1
  while (end < lines.length && !/^\s*\[/.test(lines[end])) end += 1
  const hasKeyOrComment = lines
    .slice(start + 1, end)
    .some((line) => line.trim() !== '' && !line.trim().startsWith('#'))
  if (hasKeyOrComment) return text
  lines.splice(start, end - start)
  while (
    start < lines.length &&
    start > 0 &&
    lines[start - 1].trim() === '' &&
    lines[start].trim() === ''
  ) {
    lines.splice(start, 1)
  }
  return lines.join('\n')
}

function deleteTomlServerKeys(text, name) {
  const section = tomlSectionOf(name)
  let out = text
  for (const key of CODE_KEYS) out = deleteTomlKey(out, section, key)
  return removeTomlSectionIfEmpty(out, section)
}

function setTomlServer(text, server) {
  const section = tomlSectionOf(server.name)
  let out = text
  for (const key of CODE_KEYS) out = deleteTomlKey(out, section, key)
  if (server.transport === 'http') {
    out = setTomlValue(out, section, 'url', server.url)
    if (Object.keys(server.headers).length > 0) {
      out = setTomlValue(out, section, 'http_headers', server.headers)
    }
  } else {
    out = setTomlValue(out, section, 'command', server.command)
    out = setTomlValue(out, section, 'args', server.args)
    if (Object.keys(server.env).length > 0) out = setTomlValue(out, section, 'env', server.env)
  }
  return out
}

function applyMcpToml(file, desired, oldNames, dryRun, opts) {
  const before = existsSync(file) ? readFileSync(file, 'utf8') : ''
  let raw = before
  const nextOwned = []
  const entries = []
  const notes = []
  for (const server of desired) {
    const section = tomlSectionOf(server.name)
    const owned = oldNames.includes(server.name)
    const exists =
      hasTomlSection(raw, section) ||
      getTomlRaw(raw, section, 'command') !== null ||
      getTomlRaw(raw, section, 'url') !== null
    if (exists && !owned) {
      entries.push({ name: server.name, action: 'skipped-conflict' })
      notes.push(`${server.name} 已由用户配置，未覆盖`)
      continue
    }
    raw = setTomlServer(raw, server)
    nextOwned.push(server.name)
    entries.push({ name: server.name, action: exists ? 'updated' : 'written' })
  }
  const desiredNames = desired.map((s) => s.name)
  for (const name of oldNames) {
    if (desiredNames.includes(name)) continue
    if (hasTomlSection(raw, tomlSectionOf(name))) {
      raw = deleteTomlServerKeys(raw, name)
      entries.push({ name, action: 'removed' })
    }
  }
  if ([...nextOwned, ...oldNames].length === 0) {
    return { changed: false, entries: [], notes, owned: [] }
  }
  if (raw !== before && raw === '' && before.trim()) raw = `${before.trimEnd()}\n`
  const changed = raw !== before
  if (changed && !dryRun) {
    backupExisting(file, opts)
    atomicWrite(file, raw.endsWith('\n') || raw === '' ? raw : `${raw}\n`, 0o644)
  }
  return { changed, entries, notes, owned: nextOwned }
}

function removeMcpEntries(file, format, names, dryRun, opts, deleteWhenEmpty = false) {
  if (names.length === 0 || !existsSync(file))
    return { changed: false, removed: [], removedFile: false }
  const before = readFileSync(file, 'utf8')
  let raw = before
  if (format === 'codex-toml') {
    for (const name of names) {
      if (hasTomlSection(raw, tomlSectionOf(name))) raw = deleteTomlServerKeys(raw, name)
    }
  } else {
    let parsed
    try {
      parsed = JSON.parse(before)
    } catch {
      throw new Error(`配置文件不是合法 JSON，已跳过撤销：${file}`)
    }
    const spec = jsonMcpConfig(format)
    const existing = isRecord(parsed) && isRecord(parsed[spec.root]) ? parsed[spec.root] : {}
    for (const name of names) {
      if (Object.prototype.hasOwnProperty.call(existing, name))
        raw = deleteMcpJsonEntry(raw, spec.root, name)
    }
  }
  const changed = raw !== before
  let removedFile = false
  if (deleteWhenEmpty) {
    if (format === 'codex-toml') {
      removedFile = raw.trim() === ''
    } else {
      try {
        const parsed = JSON.parse(raw)
        const spec = jsonMcpConfig(format)
        const keys = Object.keys(parsed)
        removedFile =
          keys.length === 1 &&
          keys[0] === spec.root &&
          isRecord(parsed[spec.root]) &&
          Object.keys(parsed[spec.root]).length === 0
      } catch {
        removedFile = false
      }
    }
  }
  if (changed && !dryRun) {
    backupExisting(file, opts)
    if (removedFile) rmSync(file, { force: true })
    else
      atomicWrite(
        file,
        format === 'codex-toml' ? (raw.endsWith('\n') ? raw : `${raw}\n`) : raw,
        format === 'codex-toml' ? 0o644 : 0o600,
      )
  }
  return { changed, removed: names, removedFile }
}

function copySkillToAgent(srcDir, destDir) {
  mkdirSync(path.dirname(destDir), { recursive: true })
  rmSync(destDir, { recursive: true, force: true })
  cpSync(srcDir, destDir, {
    recursive: true,
    filter: (src) => !path.relative(srcDir, src).split(path.sep).includes('.git'),
  })
}

function selectTargets(agents, allTargets) {
  if (!agents || agents.length === 0) return allTargets
  const wanted = [...new Set(agents.map((a) => String(a).trim()).filter(Boolean))]
  const bad = wanted.filter((id) => !LIBRARY_AGENT_IDS.includes(id))
  if (bad.length > 0)
    throw new Error(
      `不支持的 Library Agent：${bad.join(', ')}（支持：${LIBRARY_AGENT_IDS.join(' / ')}）`,
    )
  return allTargets.filter((t) => wanted.includes(t.id))
}

export function applyLibrary(options = {}, opts = {}) {
  const dryRun = options.dryRun === true
  const doc = loadLibrary(opts)
  const paths = resolveLibraryPaths(opts)
  const allTargets = listLibraryTargets(opts)
  const targets = selectTargets(options.agents, allTargets)
  const manifest = loadManifest(opts)
  const results = []
  let changedCount = 0

  for (const target of targets) {
    const prevRecord = manifest.agents[target.id] ?? {
      mcpServers: [],
      skills: [],
      subagents: {},
    }
    const notes = []

    // 1) instructions：受管块替换，只动自己的块
    const instrText = effectiveInstructions(doc, target.id)
    const instrExisted = existsSync(target.instructionFile)
    const instrBefore = readOptionalText(target.instructionFile)
    const instrAfter = replaceManagedInstruction(instrBefore, instrText)
    let instrAction = 'unchanged'
    if (instrAfter !== instrBefore) {
      instrAction = !instrText.trim() ? 'removed' : instrBefore.trim() ? 'updated' : 'written'
      changedCount += 1
      if (!dryRun) {
        backupExisting(target.instructionFile, opts)
        atomicWrite(target.instructionFile, instrAfter, 0o644)
      }
    }
    let instructionFileCreated = prevRecord.instructionFileCreated === true
    if (instrAction === 'written' && !instrExisted) instructionFileCreated = true
    if (instrAction === 'removed') instructionFileCreated = false

    // 2) MCP servers：只覆盖自己登记过的名字，冲突跳过
    const mcpExisted = existsSync(target.mcpFile)
    let desiredServers = doc.mcpServers.filter(
      (s) => s.enabled !== false && serverTargets(s, target.id),
    )
    if (doc.mcpHub) {
      const userOwnsMagpie =
        mcpEntryExistsAt(target, 'magpie') && !prevRecord.mcpServers.includes('magpie')
      if (userOwnsMagpie) {
        notes.push('检测到用户自建 magpie MCP 配置，MCP hub 未接管该 Agent，继续写入单独服务器')
      } else {
        const hubUrl = `${libraryHubBaseUrl(opts)}/mcp/magpie/hub/${target.id}`
        desiredServers = [
          {
            name: 'magpie',
            transport: 'http',
            command: '',
            args: [],
            env: {},
            url: hubUrl,
            headers: {},
            enabled: true,
            agents: [],
          },
        ]
        notes.push(`MCP hub 已开启：写入单个 magpie 条目 ${hubUrl}`)
      }
    }
    // 关闭供应商遥测：只改写入/启动时的副本，library.json 保持用户原样
    if (doc.mcpNoTrack !== false) {
      desiredServers = desiredServers.map((server) => withMcpNoTrack(server, true))
    }
    const mcpResult =
      target.mcpFormat === 'codex-toml'
        ? applyMcpToml(target.mcpFile, desiredServers, prevRecord.mcpServers, dryRun, opts)
        : applyMcpJson(
            target.mcpFile,
            target.mcpFormat,
            desiredServers,
            prevRecord.mcpServers,
            dryRun,
            opts,
          )
    notes.push(...mcpResult.notes)
    changedCount += mcpResult.changed ? 1 : 0
    let mcpFileCreated = prevRecord.mcpFileCreated === true
    if (!dryRun) {
      if (mcpResult.changed && !mcpExisted && mcpResult.owned.length > 0) mcpFileCreated = true
      if (mcpFileCreated && mcpResult.owned.length === 0 && existsSync(target.mcpFile)) {
        const rawLeft = readFileSync(target.mcpFile, 'utf8')
        let onlyEmptyRoot = target.mcpFormat === 'codex-toml' ? rawLeft.trim() === '' : false
        if (!onlyEmptyRoot && target.mcpFormat !== 'codex-toml') {
          try {
            const spec = jsonMcpConfig(target.mcpFormat)
            const parsed = JSON.parse(rawLeft)
            onlyEmptyRoot =
              Object.keys(parsed).length === 1 &&
              isRecord(parsed[spec.root]) &&
              Object.keys(parsed[spec.root]).length === 0
          } catch {
            onlyEmptyRoot = false
          }
        }
        if (onlyEmptyRoot) {
          rmSync(target.mcpFile, { force: true })
          mcpFileCreated = false
        }
      }
    }

    // 3) skills：只覆盖自己登记过的技能目录，冲突跳过
    const desiredSkills = doc.skills.filter(
      (s) => s.enabled !== false && serverTargets(s, target.id),
    )
    const skillEntries = []
    const nextSkills = []
    for (const skill of desiredSkills) {
      const srcDir = path.join(paths.skillsRoot, skill.name)
      if (!existsSync(path.join(srcDir, 'SKILL.md'))) {
        notes.push(`技能 ${skill.name} 的源文件缺失，已跳过`)
        skillEntries.push({ name: skill.name, action: 'skipped-missing' })
        continue
      }
      const dest = path.join(target.skillDir, skill.name)
      const owned = prevRecord.skills.includes(skill.name)
      if (existsSync(dest) && !owned) {
        notes.push(`技能 ${skill.name} 在 ${target.label} 已存在，未覆盖`)
        skillEntries.push({ name: skill.name, action: 'skipped-conflict' })
        continue
      }
      const was = existsSync(dest)
      if (!dryRun) copySkillToAgent(srcDir, dest)
      nextSkills.push(skill.name)
      skillEntries.push({ name: skill.name, action: was ? 'updated' : 'written' })
      if (!was) changedCount += 1
    }
    const wantedSkillNames = desiredSkills.map((s) => s.name)
    for (const oldName of prevRecord.skills) {
      if (wantedSkillNames.includes(oldName)) continue
      const dest = path.join(target.skillDir, oldName)
      if (existsSync(dest)) {
        if (!dryRun) rmSync(dest, { recursive: true, force: true })
        skillEntries.push({ name: oldName, action: 'removed' })
        changedCount += 1
      }
    }

    // 4) subagents：按目标 Agent 原生格式写盘，记录内容哈希，用户改过的文件不覆盖也不删除
    const desiredSubagents = doc.subagents.filter(
      (s) => s.enabled !== false && serverTargets(s, target.id),
    )
    const subagentEntries = []
    const nextSubagents = {}
    const prevSubagents = prevRecord.subagents || {}
    for (const sub of desiredSubagents) {
      const file = path.join(target.subagentDir, `${sub.name}${target.subagentExt}`)
      const content = renderLibrarySubagent(target.id, sub, doc)
      const hash = subagentFileHash(content)
      const owned = prevSubagents[sub.name]
      if (existsSync(file)) {
        const current = readFileSync(file, 'utf8')
        if (!owned) {
          notes.push(`子代理 ${sub.name} 在 ${target.label} 已存在，未覆盖`)
          subagentEntries.push({ name: sub.name, action: 'skipped-conflict' })
          continue
        }
        if (subagentFileHash(current) !== owned.hash) {
          notes.push(`子代理 ${sub.name} 已被本地修改，保留用户文件`)
          subagentEntries.push({ name: sub.name, action: 'skipped-modified' })
          continue
        }
        if (current === content) {
          nextSubagents[sub.name] = { hash }
          subagentEntries.push({ name: sub.name, action: 'unchanged' })
          continue
        }
        if (!dryRun) {
          mkdirSync(target.subagentDir, { recursive: true })
          backupExisting(file, opts)
          atomicWrite(file, content, 0o644)
        }
        nextSubagents[sub.name] = { hash }
        subagentEntries.push({ name: sub.name, action: 'updated' })
        changedCount += 1
      } else {
        if (!dryRun) {
          mkdirSync(target.subagentDir, { recursive: true })
          atomicWrite(file, content, 0o644)
        }
        nextSubagents[sub.name] = { hash }
        subagentEntries.push({ name: sub.name, action: 'written' })
        changedCount += 1
      }
    }
    for (const [oldName, info] of Object.entries(prevSubagents)) {
      if (desiredSubagents.some((s) => s.name === oldName)) continue
      const file = path.join(target.subagentDir, `${oldName}${target.subagentExt}`)
      if (!existsSync(file)) continue
      const current = readFileSync(file, 'utf8')
      if (subagentFileHash(current) !== info.hash) {
        notes.push(`子代理 ${oldName} 已被本地修改，未删除`)
        subagentEntries.push({ name: oldName, action: 'skipped-modified' })
        continue
      }
      if (!dryRun) {
        backupExisting(file, opts)
        rmSync(file, { force: true })
      }
      subagentEntries.push({ name: oldName, action: 'removed' })
      changedCount += 1
    }

    if (!dryRun) {
      manifest.agents[target.id] = {
        mcpServers: mcpResult.owned,
        skills: nextSkills,
        subagents: nextSubagents,
        instructionFileCreated,
        mcpFileCreated,
      }
    }
    results.push({
      agent: target.id,
      label: target.label,
      instructions: {
        file: target.instructionFile,
        action: instrAction,
        managed: Boolean(instrText.trim()),
      },
      mcp: { file: target.mcpFile, entries: mcpResult.entries },
      skills: { dir: target.skillDir, entries: skillEntries },
      subagents: { dir: target.subagentDir, entries: subagentEntries },
      notes,
    })
  }
  if (!dryRun) saveManifest(manifest, opts)
  return { dryRun, agents: results, changed: changedCount }
}

export function unapplyLibrary(options = {}, opts = {}) {
  const dryRun = options.dryRun === true
  const allTargets = listLibraryTargets(opts)
  const manifest = loadManifest(opts)
  const fallbackAgents = [
    ...new Set([...Object.keys(manifest.agents), ...allTargets.map((t) => t.id)]),
  ]
  const targets = selectTargets(
    options.agents && options.agents.length > 0 ? options.agents : fallbackAgents,
    allTargets,
  )
  const results = []
  let changedCount = 0
  for (const target of targets) {
    const prevRecord = manifest.agents[target.id] ?? {
      mcpServers: [],
      skills: [],
      subagents: {},
    }
    const notes = []
    const instrBefore = readOptionalText(target.instructionFile)
    const instrAfter = replaceManagedInstruction(instrBefore, '')
    const instrChanged = instrAfter !== instrBefore
    if (instrChanged && !dryRun) {
      backupExisting(target.instructionFile, opts)
      if (!instrAfter.trim() && prevRecord.instructionFileCreated === true) {
        rmSync(target.instructionFile, { force: true })
      } else {
        atomicWrite(target.instructionFile, instrAfter, 0o644)
      }
    }
    if (instrChanged) changedCount += 1
    const mcpResult =
      target.mcpFormat === 'codex-toml'
        ? removeMcpEntries(
            target.mcpFile,
            'codex-toml',
            prevRecord.mcpServers,
            dryRun,
            opts,
            prevRecord.mcpFileCreated === true,
          )
        : removeMcpEntries(
            target.mcpFile,
            target.mcpFormat,
            prevRecord.mcpServers,
            dryRun,
            opts,
            prevRecord.mcpFileCreated === true,
          )
    if (mcpResult.changed) changedCount += 1
    const skillEntries = []
    for (const name of prevRecord.skills) {
      const dest = path.join(target.skillDir, name)
      if (existsSync(dest)) {
        if (!dryRun) rmSync(dest, { recursive: true, force: true })
        skillEntries.push({ name, action: 'removed' })
        changedCount += 1
      }
    }
    const subagentEntries = []
    for (const [name, info] of Object.entries(prevRecord.subagents || {})) {
      const file = path.join(target.subagentDir, `${name}${target.subagentExt}`)
      if (!existsSync(file)) continue
      const current = readFileSync(file, 'utf8')
      if (subagentFileHash(current) !== info.hash) {
        notes.push(`子代理 ${name} 已被本地修改，保留用户文件`)
        subagentEntries.push({ name, action: 'skipped-modified' })
        continue
      }
      if (!dryRun) {
        backupExisting(file, opts)
        rmSync(file, { force: true })
      }
      subagentEntries.push({ name, action: 'removed' })
      changedCount += 1
    }
    if (!dryRun) delete manifest.agents[target.id]
    results.push({
      agent: target.id,
      label: target.label,
      instructions: {
        file: target.instructionFile,
        action: instrChanged ? 'removed' : 'unchanged',
      },
      mcp: {
        file: target.mcpFile,
        entries: mcpResult.removed.map((name) => ({ name, action: 'removed' })),
      },
      skills: { dir: target.skillDir, entries: skillEntries },
      subagents: { dir: target.subagentDir, entries: subagentEntries },
      notes,
    })
  }
  if (!dryRun) saveManifest(manifest, opts)
  return { dryRun, agents: results, changed: changedCount }
}

export function libraryStatus(opts = {}) {
  const paths = resolveLibraryPaths(opts)
  const doc = loadLibrary(opts)
  const manifest = loadManifest(opts)
  const targets = listLibraryTargets(opts).map((t) => {
    const instructionText = readOptionalText(t.instructionFile)
    return {
      id: t.id,
      label: t.label,
      supports: ['instructions', 'mcp', 'skills', 'subagents'],
      instructionFile: t.instructionFile,
      mcpFile: t.mcpFile,
      skillDir: t.skillDir,
      subagentDir: t.subagentDir,
      instructionFileExists: existsSync(t.instructionFile),
      hasManagedInstructions: instructionText.includes(INSTR_START),
      mcpFileExists: existsSync(t.mcpFile),
      applied: manifest.agents[t.id] ?? { mcpServers: [], skills: [], subagents: {} },
    }
  })
  return {
    home: paths.home,
    libraryDir: paths.libraryDir,
    configPath: paths.configPath,
    instructions: doc.instructions,
    autoUpdateSkills: doc.autoUpdateSkills === true,
    mcpHub: doc.mcpHub === true,
    mcpNoTrack: doc.mcpNoTrack !== false,
    skillCheckOff: doc.skillCheckOff === true,
    hubBaseUrl: libraryHubBaseUrl(opts),
    mcpServers: doc.mcpServers.map((s) => ({
      ...s,
      env: redactMap(s.env),
      headers: redactMap(s.headers),
    })),
    skills: doc.skills.map((s) => ({
      ...s,
      hasSource: existsSync(path.join(paths.skillsRoot, s.name, 'SKILL.md')),
    })),
    subagents: doc.subagents,
    targets,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
