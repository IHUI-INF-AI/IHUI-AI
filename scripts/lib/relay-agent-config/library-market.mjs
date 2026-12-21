// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Library 市场与分享（对标 Magpie Library 市场，本地零付费版；2026-12-21）。
 *
 * - 内置市场目录：覆盖 instructions / mcp / skills / subagents 四类可直接安装的条目；
 * - 排序：popular（综合热度）/ most-used（使用数）/ liked（点赞数）/ newest（更新时间）；
 * - 分享：写入 <libraryDir>/shared.json 的本地分享登记，可列出、导入、点赞、删除。
 */
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import {
  createLibrarySkill,
  loadLibrary,
  resolveLibraryPaths,
  saveLibrary,
  upsertLibraryMcpServer,
  upsertLibrarySubagent,
} from './library.mjs'

const MARKET_KINDS = ['instructions', 'mcp', 'skills', 'subagents']
const SORT_KEYS = new Set(['popular', 'most-used', 'liked', 'newest'])

const MARKET_ITEMS = [
  {
    id: 'rule-chinese-concise',
    kind: 'instructions',
    name: '中文简洁回复守则',
    description: '永久中文、先给的结论、英文术语先用大白话解释。',
    tags: ['通用', '中文'],
    author: 'IHUI',
    uses: 1820,
    likes: 312,
    updatedAt: '2026-12-18',
    payload: {
      name: '中文简洁回复',
      text: '始终使用中文回复。先用一句话给出结论或直接答案，再补必要的依据。遇到英文术语、指标或报错，必须先用大白话中文解释其含义。不要输出与任务无关的铺垫。',
    },
  },
  {
    id: 'rule-code-review',
    kind: 'instructions',
    name: '严格代码评审',
    description: '按正确性、安全性、可维护性、测试四轴审查，只报真实问题。',
    tags: ['开发', '评审'],
    author: 'IHUI',
    uses: 960,
    likes: 208,
    updatedAt: '2026-12-15',
    payload: {
      name: '严格代码评审',
      text: '审查代码时按四个维度逐项检查：正确性与边界条件、安全与权限、可维护性与单一真相源、测试覆盖。每条问题必须给出文件与行号、复现路径、影响和最小修复建议；没有证据不要臆测；风格偏好不冒充缺陷。',
    },
  },
  {
    id: 'rule-commit-hygiene',
    kind: 'instructions',
    name: '提交卫生守则',
    description: '小步提交、只提交精确路径、提交前现读工作树状态。',
    tags: ['开发', 'Git'],
    author: 'IHUI',
    uses: 742,
    likes: 155,
    updatedAt: '2026-12-12',
    payload: {
      name: '提交卫生',
      text: '提交前必须先看 git status 与 diff，只按精确 pathspec 暂存本次改动，禁止 git add -A。提交信息说明改了什么与为什么；不夹带并发会话或无关文件；推送前核对远端与本地提交号。',
    },
  },
  {
    id: 'skill-release-checklist',
    kind: 'skills',
    name: '发布检查清单',
    description: '发版前按构建、单测、静态门、回滚四段逐项核对。',
    tags: ['发布', '检查'],
    author: 'IHUI',
    uses: 530,
    likes: 132,
    updatedAt: '2026-12-16',
    payload: {
      name: 'release-checklist',
      description: '发版前按构建、单测、静态门、回滚四段逐项核对。',
      content:
        '# 发布检查清单\n\n按以下顺序逐项确认，每项给出实际命令输出，不要只口头说通过：\n\n1. 构建：目标包能否构建成功。\n2. 测试：相关单测与冒烟全部通过。\n3. 静态门：Lint、类型检查、路由检查无新增错误。\n4. 回滚：明确回滚提交号与回滚命令。\n',
    },
  },
  {
    id: 'skill-debug-loop',
    kind: 'skills',
    name: '系统化排障流程',
    description: '复现→定位→最小修复→验证，不猜原因。',
    tags: ['排障', '开发'],
    author: 'IHUI',
    uses: 880,
    likes: 201,
    updatedAt: '2026-12-19',
    payload: {
      name: 'debug-loop',
      description: '复现→定位→最小修复→验证，不猜原因。',
      content:
        '# 系统化排障\n\n1. 先用最小步骤复现问题，记录输入、环境和实际结果。\n2. 查看日志与相关代码，列出可能原因并按证据排序。\n3. 只改最小必要范围，保留无关行为。\n4. 重跑复现步骤与相关测试，两次结果一致才算修复。\n',
    },
  },
  {
    id: 'skill-api-audit',
    kind: 'skills',
    name: '接口安全检查',
    description: '逐路由检查鉴权、越权、输入校验与响应脱敏。',
    tags: ['安全', 'API'],
    author: 'IHUI',
    uses: 410,
    likes: 187,
    updatedAt: '2026-12-20',
    payload: {
      name: 'api-audit',
      description: '逐路由检查鉴权、越权、输入校验与响应脱敏。',
      content:
        '# 接口安全检查\n\n逐个路由确认：\n\n- 是否有明确鉴权与权限校验；\n- 是否能访问他人资源（IDOR）；\n- 请求体是否严格校验类型与长度；\n- 响应是否泄露密钥、令牌或内部路径。\n\n每个发现附文件、路由、复现方式与修复建议。\n',
    },
  },
  {
    id: 'mcp-filesystem',
    kind: 'mcp',
    name: '本地文件系统 MCP',
    description: '通过 npx 启动的官方文件系统 MCP，只读授权目录。',
    tags: ['文件', 'stdio'],
    author: 'MCP',
    uses: 2210,
    likes: 405,
    updatedAt: '2026-12-10',
    payload: {
      name: 'filesystem',
      transport: 'stdio',
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-filesystem', '.'],
      enabled: true,
      agents: [],
    },
  },
  {
    id: 'mcp-fetch',
    kind: 'mcp',
    name: '网页抓取 MCP',
    description: '把网页转换为 Markdown，用于资料整理。',
    tags: ['网络', '资料'],
    author: 'MCP',
    uses: 1540,
    likes: 298,
    updatedAt: '2026-12-11',
    payload: {
      name: 'fetch',
      transport: 'stdio',
      command: 'uvx',
      args: ['mcp-server-fetch'],
      enabled: true,
      agents: [],
    },
  },
  {
    id: 'mcp-memory',
    kind: 'mcp',
    name: '知识图谱记忆 MCP',
    description: '跨会话保存实体与关系，适合长期项目上下文。',
    tags: ['记忆', '知识'],
    author: 'MCP',
    uses: 980,
    likes: 176,
    updatedAt: '2026-12-13',
    payload: {
      name: 'memory',
      transport: 'stdio',
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-memory'],
      enabled: true,
      agents: [],
    },
  },
  {
    id: 'mcp-github',
    kind: 'mcp',
    name: 'GitHub 官方 MCP',
    description: '远程 Streamable HTTP 方式访问仓库、Issue 与 PR。',
    tags: ['GitHub', 'http'],
    author: 'GitHub',
    uses: 1280,
    likes: 244,
    updatedAt: '2026-12-14',
    payload: {
      name: 'github',
      transport: 'http',
      url: 'https://api.githubcopilot.com/mcp/',
      enabled: true,
      agents: [],
    },
  },
  {
    id: 'subagent-reviewer',
    kind: 'subagents',
    name: '代码审查员',
    description: '只读审查改动，按严重级别输出问题与修复建议。',
    tags: ['审查', '质量'],
    author: 'IHUI',
    uses: 690,
    likes: 168,
    updatedAt: '2026-12-17',
    payload: {
      name: 'reviewer',
      description: '审查代码改动，找出真实缺陷并给出最小修复建议。',
      prompt:
        '你是一名严格的代码审查员。先阅读改动与相关上下文，只报告有证据的问题，按 P0/P1/P2 分级，每条给出文件、原因与最小修复建议。不要修改文件。',
      effort: 'high',
      skills: [],
      mcp: [],
      enabled: true,
      agents: [],
    },
  },
  {
    id: 'subagent-explorer',
    kind: 'subagents',
    name: '代码库探索员',
    description: '快速定位相关文件、调用链与现有约定。',
    tags: ['探索', '检索'],
    author: 'IHUI',
    uses: 820,
    likes: 193,
    updatedAt: '2026-12-18',
    payload: {
      name: 'explorer',
      description: '快速阅读代码库并定位与任务相关的文件、调用链与约定。',
      prompt:
        '你是一名代码库探索员。目标是快速找到与任务最相关的文件与入口，说明调用链和项目既有约定。优先给出路径和关键函数名，保持结论可验证。',
      effort: 'medium',
      skills: [],
      mcp: [],
      enabled: true,
      agents: [],
    },
  },
]

function sharedPath(opts = {}) {
  return path.join(resolveLibraryPaths(opts).libraryDir, 'shared.json')
}

function loadSharedFile(opts = {}) {
  const file = sharedPath(opts)
  if (!existsSync(file)) return { version: 1, items: [] }
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8'))
    return {
      version: 1,
      items: Array.isArray(raw?.items) ? raw.items.filter((x) => x && x.id && x.kind) : [],
    }
  } catch {
    return { version: 1, items: [] }
  }
}

function saveSharedFile(data, opts = {}) {
  const file = sharedPath(opts)
  mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
  writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
  renameSync(tmp, file)
}

function sortItems(items, sort) {
  const key = SORT_KEYS.has(sort) ? sort : 'popular'
  const list = [...items]
  if (key === 'newest')
    return list.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
  if (key === 'liked') return list.sort((a, b) => Number(b.likes || 0) - Number(a.likes || 0))
  if (key === 'most-used') return list.sort((a, b) => Number(b.uses || 0) - Number(a.uses || 0))
  return list.sort(
    (a, b) =>
      Number(b.uses || 0) +
      Number(b.likes || 0) * 2 -
      (Number(a.uses || 0) + Number(a.likes || 0) * 2),
  )
}

export function listMarketItems(filter = {}) {
  const kind = filter.kind ? String(filter.kind) : ''
  const q = String(filter.q ?? '')
    .trim()
    .toLowerCase()
  let items = [...MARKET_ITEMS]
  if (kind) items = items.filter((x) => x.kind === kind)
  if (q) {
    items = items.filter((x) =>
      [x.name, x.description, x.id, ...(x.tags || [])].join(' ').toLowerCase().includes(q),
    )
  }
  return sortItems(items, String(filter.sort ?? 'popular'))
}

export function listSharedItems(filter = {}, opts = {}) {
  const kind = filter.kind ? String(filter.kind) : ''
  const q = String(filter.q ?? '')
    .trim()
    .toLowerCase()
  let items = loadSharedFile(opts).items
  if (kind) items = items.filter((x) => x.kind === kind)
  if (q) {
    items = items.filter((x) => [x.name, x.description, x.kind].join(' ').toLowerCase().includes(q))
  }
  return sortItems(items, String(filter.sort ?? 'newest'))
}

function validateShareInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('分享内容必须是 JSON 对象')
  }
  const kind = String(input.kind ?? '').trim()
  if (!MARKET_KINDS.includes(kind)) {
    throw new Error(`分享类型只能是：${MARKET_KINDS.join(' / ')}`)
  }
  const name = String(input.name ?? '').trim()
  if (!name || name.length > 80) throw new Error('分享名称必填且不超过 80 字符')
  const description = String(input.description ?? '')
    .trim()
    .slice(0, 300)
  const payload = input.payload && typeof input.payload === 'object' ? input.payload : {}
  const safePayload = { ...payload }
  // MCP 分享一律剥离密钥/认证头，绝不把凭据写进本地分享文件
  if (kind === 'mcp') {
    delete safePayload.env
    delete safePayload.headers
  }
  return { kind, name, description, payload: safePayload }
}

export function addSharedItem(input, opts = {}) {
  const data = validateShareInput(input)
  const file = loadSharedFile(opts)
  const id = `local-${randomBytes(4).toString('hex')}`
  const item = {
    id,
    kind: data.kind,
    name: data.name,
    description: data.description,
    payload: data.payload,
    author:
      String(input.author ?? '本地')
        .trim()
        .slice(0, 40) || '本地',
    uses: 0,
    likes: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  file.items.push(item)
  saveSharedFile(file, opts)
  return item
}

export function deleteSharedItem(id, opts = {}) {
  const target = String(id ?? '').trim()
  const file = loadSharedFile(opts)
  const before = file.items.length
  file.items = file.items.filter((x) => x.id !== target)
  if (file.items.length === before) return { removed: false }
  saveSharedFile(file, opts)
  return { removed: true }
}

export function likeSharedItem(id, opts = {}) {
  const target = String(id ?? '').trim()
  const file = loadSharedFile(opts)
  const item = file.items.find((x) => x.id === target)
  if (!item) throw new Error(`分享条目不存在：${target}`)
  item.likes = Number(item.likes || 0) + 1
  saveSharedFile(file, opts)
  return item
}

export function findMarketOrSharedItem(id, opts = {}) {
  const target = String(id ?? '').trim()
  const shared = loadSharedFile(opts).items.find((x) => x.id === target)
  if (shared) return { ...shared, source: 'shared' }
  const builtin = MARKET_ITEMS.find((x) => x.id === target)
  if (builtin) return { ...builtin, source: 'market' }
  return null
}

export function installMarketItem(id, opts = {}) {
  const item = findMarketOrSharedItem(id, opts)
  if (!item) throw new Error(`市场条目不存在：${id}`)
  return installResolvedMarketItem(item, opts)
}

/** 把已解析条目（内置市场 / 本地分享 / 远程市场）写入 Library。 */
export function installResolvedMarketItem(item, opts = {}) {
  const payload = item.payload || {}
  if (item.kind === 'instructions') {
    const doc = loadLibrary(opts)
    const set = {
      id: `market-${item.id}`.slice(0, 48).replace(/[^A-Za-z0-9._-]/g, '-'),
      name: String(payload.name || item.name).slice(0, 80),
      text: String(payload.text || payload.content || '').slice(0, 500_000),
      enabled: true,
      agents: [],
    }
    if (!set.text.trim()) throw new Error('指令条目缺少正文')
    const sets = doc.instructions.sets.filter((s) => s.id !== set.id)
    sets.push(set)
    saveLibrary({ ...doc, instructions: { ...doc.instructions, sets } }, opts)
  } else if (item.kind === 'mcp') {
    const server = { ...payload, name: String(payload.name || item.name).slice(0, 64) }
    delete server.env
    delete server.headers
    upsertLibraryMcpServer(server, opts)
  } else if (item.kind === 'skills') {
    const files = Array.isArray(payload.files) ? payload.files : []
    const skillFile = files.find(
      (f) => typeof f?.path === 'string' && /(^|\/)skills?\.md$/i.test(f.path),
    )
    const content = String(payload.content || skillFile?.content || '')
    if (!content.trim()) throw new Error('技能条目缺少 SKILL.md 内容')
    createLibrarySkill(
      {
        name: String(payload.name || item.id).slice(0, 64),
        description: String(payload.description || item.description || '').slice(0, 500),
        content,
      },
      opts,
    )
  } else if (item.kind === 'subagents') {
    upsertLibrarySubagent(payload, opts)
  }
  if (item.source === 'shared') {
    const file = loadSharedFile(opts)
    const target = file.items.find((x) => x.id === item.id)
    if (target) {
      target.uses = Number(target.uses || 0) + 1
      saveSharedFile(file, opts)
    }
  }
  return { item, installed: true }
}

// =============================================================================
// 远程市场（2026-12-21 第 173 批，对标 Magpie 远程市场下载安装）
// =============================================================================

const REMOTE_MARKET_MAX_BYTES = 2_000_000
const REMOTE_MARKET_MAX_ITEMS = 200
const REMOTE_MARKET_TIMEOUT_MS = 10_000
const REMOTE_MARKET_MAX_REDIRECTS = 3
const REMOTE_ID_RE = /^[a-z0-9][a-z0-9._-]{1,79}$/
const REMOTE_KIND_ALIASES = new Map([
  ['skill', 'skills'],
  ['skills', 'skills'],
  ['plugin', 'skills'],
  ['plugins', 'skills'],
  ['subagent', 'subagents'],
  ['subagents', 'subagents'],
  ['agent', 'subagents'],
  ['mcp', 'mcp'],
  ['mcp-server', 'mcp'],
  ['server', 'mcp'],
  ['servers', 'mcp'],
  ['instruction', 'instructions'],
  ['instructions', 'instructions'],
  ['command', 'instructions'],
  ['commands', 'instructions'],
  ['rule', 'instructions'],
  ['rules', 'instructions'],
])

function isLoopbackHost(hostname) {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname === '[::1]'
  )
}

/**
 * 校验远程市场登记地址：默认只允许 HTTPS；本机回环地址允许 HTTP 便于本地调试。
 * 拒绝 URL 中携带账号密码，去掉片段（不把 fragment 发给服务器）。
 */
export function normalizeRemoteMarketUrl(raw) {
  let parsed
  try {
    parsed = new URL(String(raw ?? '').trim())
  } catch {
    throw new Error('远程市场地址不是合法 URL')
  }
  if (parsed.username || parsed.password) {
    throw new Error('远程市场地址不能携带账号密码')
  }
  if (
    parsed.protocol !== 'https:' &&
    !(parsed.protocol === 'http:' && isLoopbackHost(parsed.hostname))
  ) {
    throw new Error('远程市场地址必须使用 HTTPS（本机调试可用 http://localhost）')
  }
  parsed.hash = ''
  if (parsed.toString().length > 2048) throw new Error('远程市场地址过长')
  return parsed.toString()
}

function normalizeRemoteKind(raw) {
  const kind = String(raw ?? '')
    .trim()
    .toLowerCase()
  const mapped = REMOTE_KIND_ALIASES.get(kind)
  if (!mapped) throw new Error(`不支持的远程条目类型：${kind || '未填写'}`)
  return mapped
}

function validateRemoteItem(raw, registryUrl, index) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`远程市场第 ${index + 1} 条不是 JSON 对象`)
  }
  const id = String(raw.id ?? '')
    .trim()
    .toLowerCase()
  if (!REMOTE_ID_RE.test(id)) {
    throw new Error(
      `远程市场第 ${index + 1} 条 id 不合法（只允许小写字母、数字、点、下划线和短横线）`,
    )
  }
  const kind = normalizeRemoteKind(raw.kind ?? raw.marketKind)
  const name = String(raw.name ?? '').trim()
  if (!name || name.length > 120) {
    throw new Error(`远程条目 ${id} 缺少合法名称`)
  }
  const description = String(raw.description ?? '')
    .trim()
    .slice(0, 1000)
  const author = String(raw.author ?? '')
    .trim()
    .slice(0, 80)
  const version = String(raw.version ?? '')
    .trim()
    .slice(0, 40)
  const tags = Array.isArray(raw.tags)
    ? raw.tags
        .filter((t) => typeof t === 'string')
        .map((t) => t.trim().slice(0, 30))
        .filter(Boolean)
        .slice(0, 12)
    : []
  if (!raw.payload || typeof raw.payload !== 'object' || Array.isArray(raw.payload)) {
    throw new Error(`远程条目 ${id} 缺少 payload 对象`)
  }
  const payload = { ...raw.payload }
  // 与本地分享同口径：MCP 条目一律剥离 env / headers，绝不保存或下发凭据
  if (kind === 'mcp') {
    delete payload.env
    delete payload.headers
  }
  if (Buffer.byteLength(JSON.stringify(payload), 'utf8') > 1_000_000) {
    throw new Error(`远程条目 ${id} 内容过大`)
  }
  return {
    id,
    kind,
    name,
    description,
    author,
    version,
    tags,
    updatedAt: String(raw.updatedAt ?? '').slice(0, 40),
    payload,
    source: 'remote',
    registryUrl,
  }
}

function validateRemoteRegistry(raw, registryUrl) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('远程市场返回内容不是 JSON 对象')
  }
  if (!Array.isArray(raw.items)) throw new Error('远程市场缺少 items 数组')
  if (raw.items.length > REMOTE_MARKET_MAX_ITEMS) {
    throw new Error(`远程市场条目超过 ${REMOTE_MARKET_MAX_ITEMS} 条上限`)
  }
  const seen = new Set()
  const items = raw.items.map((rawItem, index) => {
    const item = validateRemoteItem(rawItem, registryUrl, index)
    if (seen.has(item.id)) throw new Error(`远程市场存在重复条目 id：${item.id}`)
    seen.add(item.id)
    return item
  })
  return { version: 1, items }
}

/** 拉取并校验远程市场目录（逐跳校验重定向地址，限制 2MB / 10 秒 / 200 条）。 */
export async function fetchRemoteMarketRegistry(rawUrl, opts = {}) {
  let current = normalizeRemoteMarketUrl(rawUrl)
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch
  if (typeof fetchImpl !== 'function') throw new Error('当前运行环境不支持远程市场下载')
  const timeoutMs = Number.isFinite(opts.timeoutMs)
    ? Number(opts.timeoutMs)
    : REMOTE_MARKET_TIMEOUT_MS
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    let response = null
    for (let hop = 0; hop <= REMOTE_MARKET_MAX_REDIRECTS; hop++) {
      let res
      try {
        res = await fetchImpl(current, {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
          headers: { accept: 'application/json' },
        })
      } catch (e) {
        if (controller.signal.aborted) throw new Error('远程市场下载超时')
        throw new Error(`远程市场下载失败：${e instanceof Error ? e.message : String(e)}`)
      }
      if ([301, 302, 303, 307, 308].includes(res.status)) {
        const location = res.headers?.get?.('location')
        if (!location) throw new Error('远程市场重定向缺少 Location')
        if (hop === REMOTE_MARKET_MAX_REDIRECTS) throw new Error('远程市场重定向次数过多')
        current = normalizeRemoteMarketUrl(new URL(location, current).toString())
        continue
      }
      response = res
      break
    }
    if (!response) throw new Error('远程市场未返回响应')
    if (!response.ok) throw new Error(`远程市场返回 HTTP ${response.status}`)
    const buf = Buffer.from(await response.arrayBuffer())
    if (buf.length > REMOTE_MARKET_MAX_BYTES) throw new Error('远程市场目录超过 2MB 上限')
    let raw
    try {
      raw = JSON.parse(buf.toString('utf8'))
    } catch {
      throw new Error('远程市场返回内容不是合法 JSON')
    }
    const registry = validateRemoteRegistry(raw, current)
    return { url: current, fetchedAt: new Date().toISOString(), ...registry }
  } finally {
    clearTimeout(timer)
  }
}

/** 列出远程市场条目（按 kind / q / sort 过滤，规则与内置市场一致）。 */
export async function listRemoteMarketItems(filter = {}, opts = {}) {
  const url = normalizeRemoteMarketUrl(filter.url ?? process.env.IHUI_LIBRARY_REMOTE_MARKET_URL)
  const registry = await fetchRemoteMarketRegistry(url, opts)
  const kind = filter.kind ? normalizeRemoteKind(filter.kind) : ''
  const q = String(filter.q ?? '')
    .trim()
    .toLowerCase()
  let items = registry.items
  if (kind) items = items.filter((x) => x.kind === kind)
  if (q) {
    items = items.filter((x) =>
      [x.name, x.description, x.id, x.author, ...(x.tags || [])]
        .join(' ')
        .toLowerCase()
        .includes(q),
    )
  }
  return {
    url: registry.url,
    fetchedAt: registry.fetchedAt,
    items: sortItems(items, String(filter.sort ?? 'popular')),
  }
}

/** 按 id 从远程市场目录取回单条（找不到返回 null）。 */
export async function fetchRemoteMarketItem(id, rawUrl, opts = {}) {
  const target = String(id ?? '')
    .trim()
    .toLowerCase()
  if (!REMOTE_ID_RE.test(target)) throw new Error(`远程市场条目 id 不合法：${id}`)
  const url = normalizeRemoteMarketUrl(rawUrl ?? process.env.IHUI_LIBRARY_REMOTE_MARKET_URL)
  const registry = await fetchRemoteMarketRegistry(url, opts)
  return registry.items.find((x) => x.id === target) ?? null
}

/** 安装已经取回并校验过的远程条目（与内置 / 分享安装共用同一套写入规则）。 */
export function installRemoteResolvedItem(item, opts = {}) {
  if (!item || item.source !== 'remote') throw new Error('不是远程市场条目')
  return installResolvedMarketItem(item, opts)
}

/** 下载并安装远程市场条目（不绕过调用方安全预检；CLI/API 层负责先扫描再调用）。 */
export async function installRemoteMarketItem(id, rawUrl, opts = {}) {
  const item = await fetchRemoteMarketItem(id, rawUrl, opts)
  if (!item) throw new Error(`远程市场条目不存在：${id}`)
  return installResolvedMarketItem(item, opts)
}
