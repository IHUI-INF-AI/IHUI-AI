// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 本机 Coding Agent 会话正文读取与检索（2026-12-22 第 264-267 批）。
 *
 * 供 `/mcp/magpie/sessions` 的 search_sessions / read_session 使用：
 * - 复用 relay-magpie-local-sessions 的存储目录解析（defaultLocalSessionRoots /
 *   defaultOpenCodeDbPaths / defaultOpenCodeLegacyDirs）与文件约束；
 * - 解析 Claude Code、Codex、Pi、Oh My Pi、Gemini CLI、Cline、Grok Build 的本地会话正文；
 * - 解析 OpenCode 的 SQLite（session/message/part 与 session_v2/session_message）
 *   及旧版 JSON 存储（storage/session、storage/message、storage/part），有数据库时只读数据库；
 * - 搜索口径：同一轮消息或工具调用里包含全部关键词，引号内短语按完整子串匹配，不区分大小写；
 * - 只读本机文件，不写盘、不外发；文件读取失败或损坏行一律跳过，不影响其余会话。
 */
import { createHash } from 'node:crypto'
import { zstdDecompressSync } from 'node:zlib'
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { homedir, tmpdir } from 'node:os'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import {
  defaultLocalSessionRoots,
  defaultOpenCodeDbPaths,
  defaultOpenCodeLegacyDirs,
  type LocalSessionAdapter,
} from './relay-magpie-local-sessions.js'
import { resolveTruncation } from './agent-runtime/session-store.js'

const SUPPORTED_SESSION_AGENTS = [
  'claude-code',
  'codex',
  'pi',
  'oh-my-pi',
  'raft',
  'gemini-cli',
  'opencode',
  'cline',
  'grok',
  'kimi',
  'workbuddy',
  'qoder',
  'qoder-cn',
  'droid',
  'devin',
  'minimax-code',
  'zcode',
  'kirocrew',
  'stepcode',
  'alma',
  'cindy',
  'catpaw',
  'liveagent',
  'openmausbot',
  'hermes',
  'agy',
  'antigravity',
  'dim',
  'dsh',
  'grok-build',
] as const
type SupportedSessionAgent = (typeof SUPPORTED_SESSION_AGENTS)[number]

const MAX_SESSION_FILE_BYTES = 32 * 1024 * 1024
const MAX_FILES_PER_AGENT = 200
const MAX_SCAN_BYTES = 64 * 1024 * 1024
const MAX_TURN_CHARS = 200_000
const DEFAULT_READ_CHARS = 32_000
const MAX_READ_CHARS = 200_000
const MIN_READ_CHARS = 1_000
const TURN_CUT_CHARS = 8_000

interface SessionTurn {
  role: 'user' | 'assistant' | 'tool'
  text: string
  time?: string
  /** 助手回合元数据（dsh assistant/message 的 model/provider/replay responseId/usage）。 */
  model?: string
  provider?: string
  responseId?: string
  usage?: {
    inputTokens?: number
    outputTokens?: number
    cacheReadTokens?: number
    cacheWriteTokens?: number
  }
}

interface LocalTranscript {
  agent: SupportedSessionAgent
  id: string
  path: string
  mtimeMs: number
  title: string
  cwd?: string
  updatedAt: string
  turns: SessionTurn[]
}

interface SearchLocalSessionsOptions {
  query: string
  agent?: string
  days?: number
  limit?: number
  env?: NodeJS.ProcessEnv
  roots?: Partial<Record<SupportedSessionAgent, string[]>>
  now?: number
  maxFilesPerAgent?: number
  maxScanBytes?: number
}

interface SessionSearchHit {
  session: string
  agent: SupportedSessionAgent
  id: string
  title: string
  cwd?: string
  time: string
  role: 'user' | 'assistant' | 'tool'
  snippet: string
  turnIndex: number
}

interface SessionSearchResult {
  query: string
  terms: string[]
  agent?: SupportedSessionAgent
  hits: SessionSearchHit[]
  total: number
  scanned: number
  truncated: boolean
}

interface ReadLocalSessionOptions {
  session: string
  find?: string
  from?: number | string
  maxChars?: number
  full?: boolean
  env?: NodeJS.ProcessEnv
  roots?: Partial<Record<SupportedSessionAgent, string[]>>
  now?: number
  maxFilesPerAgent?: number
}

interface SessionReadResult {
  session: string
  agent: SupportedSessionAgent
  id: string
  title: string
  cwd?: string
  updatedAt: string
  start: number
  nextFrom?: number
  totalTurns: number
  turns: SessionTurn[]
  text: string
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function asText(value: unknown, max = MAX_TURN_CHARS): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function isoTime(value: unknown): string | undefined {
  if (typeof value !== 'string' && typeof value !== 'number' && !(value instanceof Date)) {
    return undefined
  }
  const d = new Date(value)
  return Number.isFinite(d.getTime()) ? d.toISOString() : undefined
}

function safeJson(value: unknown, max = 20_000): string {
  try {
    const text = JSON.stringify(value)
    return text ? text.slice(0, max) : ''
  } catch {
    return ''
  }
}

function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

function normalizeAgentKey(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '')
}

const SESSION_AGENT_ALIASES: Record<string, SupportedSessionAgent> = {
  claude: 'claude-code',
  claudecode: 'claude-code',
  codex: 'codex',
  pi: 'pi',
  raft: 'raft',
  raftcomputer: 'raft',
  omp: 'oh-my-pi',
  ohmy: 'oh-my-pi',
  ohmypi: 'oh-my-pi',
  gemini: 'gemini-cli',
  geminicli: 'gemini-cli',
  opencode: 'opencode',
  cline: 'cline',
  grok: 'grok',
  grokcli: 'grok',
  grokbuild: 'grok-build',
  grokdesktop: 'grok-build',
  grokbuilddesktop: 'grok-build',
  cursor: 'grok-build',
  cursorcli: 'grok-build',
  cursoragent: 'grok-build',
  cursoride: 'grok-build',
  kimi: 'kimi',
  kimicode: 'kimi',
  kimicodes: 'kimi',
  workbuddy: 'workbuddy',
  workbuddyai: 'workbuddy',
  codebuddy: 'workbuddy',
  codebuddycode: 'workbuddy',
  qoder: 'qoder',
  qodercli: 'qoder',
  qodercn: 'qoder-cn',
  qoderclicn: 'qoder-cn',
  droid: 'droid',
  factory: 'droid',
  factorydroid: 'droid',
  devin: 'devin',
  devincli: 'devin',
  minimax: 'minimax-code',
  minimaxcode: 'minimax-code',
  minimaxcli: 'minimax-code',
  minimaxdesktop: 'minimax-code',
  mavis: 'minimax-code',
  zcode: 'zcode',
  zcodecli: 'zcode',
  kirocrew: 'kirocrew',
  kiro: 'kirocrew',
  kirocrewcli: 'kirocrew',
  stepcode: 'stepcode',
  step: 'stepcode',
  stepcodecli: 'stepcode',
  stepcodingagent: 'stepcode',
  alma: 'alma',
  almachat: 'alma',
  cindy: 'cindy',
  cindydesktop: 'cindy',
  catpaw: 'catpaw',
  catpawide: 'catpaw',
  catpawai: 'catpaw',
  liveagent: 'liveagent',
  kbrain: 'liveagent',
  liveagentcli: 'liveagent',
  openmausbot: 'openmausbot',
  mausbot: 'openmausbot',
  omb: 'openmausbot',
  hermes: 'hermes',
  hermesagent: 'hermes',
  hermescli: 'hermes',
  agy: 'agy',
  antigravitycli: 'agy',
  antigravityclient: 'agy',
  antigravity: 'antigravity',
  antigravityapp: 'antigravity',
  antigravityide: 'antigravity',
  antigravitydesktop: 'antigravity',
  dim: 'dim',
  dima: 'dim',
  dimcode: 'dim',
  dimalpha: 'dim',
  dimcodealpha: 'dim',
  dsh: 'dsh',
  dshcli: 'dsh',
  deepseekharness: 'dsh',
}

function expandTildePath(raw: string): string {
  const trimmed = raw.trim()
  if (trimmed === '~') return homedir()
  if (trimmed.startsWith('~/') || trimmed.startsWith('~\\'))
    return join(homedir(), trimmed.slice(2))
  return trimmed
}

function defaultQoderSessionDirs(env: NodeJS.ProcessEnv, agent: 'qoder' | 'qoder-cn'): string[] {
  const split = (value: string | undefined): string[] =>
    String(value ?? '')
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean)
  const override = split(
    agent === 'qoder-cn' ? env.MAGPIE_QODER_CN_SESSIONS_DIR : env.MAGPIE_QODER_SESSIONS_DIR,
  )
  if (override.length > 0) return override.map((item) => expandTildePath(item))
  const baseRaw =
    agent === 'qoder-cn'
      ? String(env.QODERCN_CONFIG_DIR ?? '').trim()
      : String(env.QODER_CONFIG_DIR ?? '').trim()
  const base = baseRaw
    ? expandTildePath(baseRaw)
    : join(homedir(), agent === 'qoder-cn' ? '.qoder-cn' : '.qoder')
  return [join(base, 'projects')]
}

function defaultDroidSessionDirs(env: NodeJS.ProcessEnv): string[] {
  const split = (value: string | undefined): string[] =>
    String(value ?? '')
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean)
  const override = split(env.MAGPIE_DROID_SESSIONS_DIR)
  if (override.length > 0) return override.map((item) => expandTildePath(item))
  const factoryHome = String(env.FACTORY_HOME_OVERRIDE ?? '').trim()
  const base = factoryHome ? expandTildePath(factoryHome) : homedir()
  return [join(base, '.factory', 'sessions')]
}

function defaultDevinSessionDirs(env: NodeJS.ProcessEnv): string[] {
  const split = (value: string | undefined): string[] =>
    String(value ?? '')
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean)
  const override = split(env.MAGPIE_DEVIN_SESSIONS_DIR)
  if (override.length > 0) return override.map((item) => expandTildePath(item))
  const out: string[] = []
  const explicit = String(env.DEVIN_SESSIONS_DIR ?? '').trim()
  if (explicit) out.push(join(expandTildePath(explicit), 'cli'))
  const platformBase =
    process.platform === 'win32'
      ? expandTildePath(String(env.APPDATA ?? '').trim() || join(homedir(), 'AppData', 'Roaming'))
      : expandTildePath(
          String(env.XDG_DATA_HOME ?? '').trim() || join(homedir(), '.local', 'share'),
        )
  const fallback = join(platformBase, 'devin', 'cli')
  if (!out.includes(fallback)) out.push(fallback)
  return out
}

function defaultMiniMaxDataDir(env: NodeJS.ProcessEnv): string {
  const explicit = String(env.MINIMAX_DATA_DIR ?? env.MAVIS_DATA_DIR ?? '').trim()
  if (explicit) return expandTildePath(explicit)
  const home = homedir()
  let userDataBase = ''
  if (process.platform === 'win32') {
    userDataBase = expandTildePath(
      String(env.APPDATA ?? '').trim() || join(home, 'AppData', 'Roaming'),
    )
  } else if (process.platform === 'darwin') {
    userDataBase = join(home, 'Library', 'Application Support')
  }
  if (userDataBase) {
    for (const [appName, fileName] of [
      ['MiniMax', 'minimax-agent-cn-config.json'],
      ['MiniMax Agent', 'minimax-agent-config.json'],
    ] as const) {
      try {
        const raw = JSON.parse(
          readFileSync(join(userDataBase, appName, fileName), 'utf8'),
        ) as unknown
        const parent = asText(asRecord(asRecord(raw).config).localRuntimeDataParentDir, 1000)
        if (parent) return join(expandTildePath(parent), '.minimax')
      } catch {
        // 桌面端未安装或未迁移数据目录，继续默认位置
      }
    }
  }
  return join(home, '.minimax')
}

function defaultMiniMaxSessionDirs(env: NodeJS.ProcessEnv): string[] {
  const split = (value: string | undefined): string[] =>
    String(value ?? '')
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean)
  const override = split(env.MAGPIE_MINIMAX_SESSIONS_DIR)
  if (override.length > 0) return override.map((item) => expandTildePath(item))
  return [join(defaultMiniMaxDataDir(env), 'v2', 'sessions')]
}

function defaultZCodeDbPath(env: NodeJS.ProcessEnv): string {
  const override = String(env.MAGPIE_ZCODE_DB_PATH ?? '').trim()
  if (override) return expandTildePath(override)
  return join(homedir(), '.zcode', 'cli', 'db', 'db.sqlite')
}

function defaultZCodeSessionDirs(env: NodeJS.ProcessEnv): string[] {
  return [defaultZCodeDbPath(env)]
}

function defaultKiroCrewHome(env: NodeJS.ProcessEnv): string {
  const override = String(env.KIROCREW_HOME ?? '').trim()
  if (override) {
    let candidate = resolve(expandTildePath(override))
    try {
      candidate = realpathSync(candidate)
    } catch {
      // 目录尚未创建时保留绝对路径，交给不安全目录判断
    }
    const unsafe =
      dirname(candidate) === candidate ||
      (process.platform !== 'win32' &&
        ['/usr', '/System', '/etc', '/private/etc'].some(
          (prefix) => candidate === prefix || candidate.startsWith(`${prefix}/`),
        ))
    if (!unsafe) return candidate
  }
  return join(homedir(), '.kiro', 'crew')
}

function defaultKiroCrewSessionDirs(env: NodeJS.ProcessEnv): string[] {
  const split = (value: string | undefined): string[] =>
    String(value ?? '')
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean)
  const override = split(env.MAGPIE_KIROCREW_SESSIONS_DIR)
  if (override.length > 0) return override.map((item) => expandTildePath(item))
  return [join(defaultKiroCrewHome(env), 'sessions')]
}

function defaultAlmaDataDir(env: NodeJS.ProcessEnv): string {
  const explicit = String(env.MAGPIE_ALMA_DATA_DIR ?? '').trim()
  if (explicit) return resolve(expandTildePath(explicit))
  if (process.platform === 'win32') {
    const appData =
      expandTildePath(String(env.APPDATA ?? '').trim()) || join(homedir(), 'AppData', 'Roaming')
    return join(appData, 'alma')
  }
  if (process.platform === 'darwin') {
    return join(homedir(), 'Library', 'Application Support', 'alma')
  }
  const xdg = expandTildePath(String(env.XDG_CONFIG_HOME ?? '').trim())
  return join(xdg || join(homedir(), '.config'), 'alma')
}

function defaultAlmaDbPath(env: NodeJS.ProcessEnv): string {
  const override = String(env.MAGPIE_ALMA_DB_PATH ?? '').trim()
  if (override) return resolve(expandTildePath(override))
  return join(defaultAlmaDataDir(env), 'chat_threads.db')
}

function defaultAlmaSessionDirs(env: NodeJS.ProcessEnv): string[] {
  return [defaultAlmaDbPath(env)]
}

function defaultOpenMausBotDir(env: NodeJS.ProcessEnv): string {
  const override = String(env.OMB_DATA_DIR ?? '').trim()
  if (override) return resolve(expandTildePath(override))
  return join(homedir(), '.openmausbot')
}

function defaultOpenMausBotDbPath(env: NodeJS.ProcessEnv): string {
  const dbOverride = String(env.MAGPIE_OPENMAUSBOT_DB_PATH ?? '').trim()
  if (dbOverride) return resolve(expandTildePath(dbOverride))
  return join(defaultOpenMausBotDir(env), 'messages.db')
}

function defaultOpenMausBotSessionDirs(env: NodeJS.ProcessEnv): string[] {
  return [defaultOpenMausBotDbPath(env)]
}

function defaultHermesHomeDir(env: NodeJS.ProcessEnv): string {
  const explicit = String(env.HERMES_HOME ?? '').trim()
  if (explicit) return resolve(expandTildePath(explicit))
  if (process.platform === 'win32') {
    const localAppData =
      expandTildePath(String(env.LOCALAPPDATA ?? '').trim()) || join(homedir(), 'AppData', 'Local')
    return join(localAppData, 'hermes')
  }
  return join(homedir(), '.hermes')
}

function canonicalHermesPath(filePath: string): string {
  const resolved = resolve(filePath)
  try {
    return realpathSync(resolved)
  } catch {
    return resolved
  }
}

function hermesStoreId(dbPath: string): string {
  const digest = createHash('sha256').update(canonicalHermesPath(dbPath)).digest('hex').slice(0, 16)
  return `h${digest}`
}

function defaultHermesSessionDirs(env: NodeJS.ProcessEnv): string[] {
  let root = resolve(defaultHermesHomeDir(env))
  if (basename(dirname(root)) === 'profiles') root = dirname(dirname(root))
  const candidates = [root]
  const profilesDir = join(root, 'profiles')
  try {
    for (const entry of readdirSync(profilesDir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue
      const full = join(profilesDir, entry.name)
      let isDir = entry.isDirectory()
      if (!isDir && entry.isSymbolicLink()) {
        try {
          isDir = statSync(full).isDirectory()
        } catch {
          isDir = false
        }
      }
      if (isDir) candidates.push(full)
    }
  } catch {
    // 没有 profiles 目录时只用默认主目录
  }
  const out: string[] = []
  const seen = new Set<string>()
  for (const dir of candidates) {
    const dbPath = canonicalHermesPath(join(dir, 'state.db'))
    if (!existsSync(dbPath) || seen.has(dbPath)) continue
    seen.add(dbPath)
    out.push(dbPath)
  }
  return out
}

function defaultDshHomeDir(env: NodeJS.ProcessEnv): string {
  const home =
    process.platform === 'win32'
      ? String(env.USERPROFILE ?? '').trim() || homedir()
      : String(env.HOME ?? '').trim() || homedir()
  const expand = (raw: string): string => {
    if (raw === '~') return home
    if (raw.startsWith('~/') || raw.startsWith('~\\')) return join(home, raw.slice(2))
    return raw
  }
  const explicit = String(env.DSH_HOME ?? '').trim()
  if (explicit) return expand(explicit)
  const appData =
    process.platform === 'win32'
      ? String(env.APPDATA ?? '').trim() || join(home, 'AppData', 'Roaming')
      : process.platform === 'darwin'
        ? join(home, 'Library', 'Application Support')
        : String(env.XDG_CONFIG_HOME ?? '').trim() || join(home, '.config')
  const absCheck = (value: string): boolean =>
    process.platform === 'win32'
      ? isAbsolute(value) || /^[A-Za-z]:[\\/]/.test(value) || value.startsWith('\\\\')
      : value.startsWith('/')
  const nextLoc = parseJsonRecord(
    readFileTextSafe(join(appData, 'DSH NEXT', 'home', 'desktop-next-location.json')),
  )
  if (nextLoc) {
    const nextHome = asText(nextLoc.home, 1000)
    if (nextHome && absCheck(nextHome)) return nextHome
  }
  const state = parseJsonRecord(
    readFileTextSafe(join(appData, 'DSH Desktop', 'data-directory', 'state.json')),
  )
  if (state) {
    const active = asText(state.activeHome, 1000)
    if (Number(state.version) === 1 && active && absCheck(active)) return active
  }
  const desktopNext = String(env.DSH_DESKTOP_NEXT_HOME ?? '').trim()
  if (desktopNext) return expand(desktopNext)
  return join(home, '.dsh')
}

function defaultDshSessionDirs(env: NodeJS.ProcessEnv): string[] {
  return [defaultDshHomeDir(env)]
}

function defaultRaftRootDirs(env: NodeJS.ProcessEnv): string[] {
  const explicit = String(env.SLOCK_HOME ?? '').trim()
  if (explicit) return [resolve(expandTildePath(explicit))]
  const home =
    process.platform === 'win32'
      ? String(env.USERPROFILE ?? '').trim() || homedir()
      : String(env.HOME ?? '').trim() || homedir()
  return [join(home, '.slock')]
}

function defaultDimDbPath(env: NodeJS.ProcessEnv): string {
  const explicit = String(env.DIMCODE_HOME ?? '').trim()
  if (explicit) return join(resolve(expandTildePath(explicit)), 'rust', 'dimcode.sqlite')
  const home =
    process.platform === 'win32'
      ? String(env.USERPROFILE ?? '').trim()
      : String(env.HOME ?? '').trim()
  if (!home) return ''
  return join(expandTildePath(home), '.dimcode-alpha', 'rust', 'dimcode.sqlite')
}

function defaultDimSessionDirs(env: NodeJS.ProcessEnv): string[] {
  const dbPath = defaultDimDbPath(env)
  return dbPath ? [dbPath] : []
}

function defaultAgyDataDirs(env: NodeJS.ProcessEnv): string[] {
  const list = String(env.MAGPIE_AGY_DATA_DIRS ?? '')
    .split(/[;,]/)
    .map((s) => s.trim())
    .filter(Boolean)
  if (list.length > 0) return list.map((item) => resolve(expandTildePath(item)))
  const explicit = String(env.MAGPIE_AGY_DIR ?? '').trim()
  const dir = explicit
    ? resolve(expandTildePath(explicit))
    : join(homedir(), '.gemini', 'antigravity-cli')
  const acpOverride = String(env.MAGPIE_AGY_ACP_DIR ?? '').trim()
  const acpDir = acpOverride
    ? resolve(expandTildePath(acpOverride))
    : join(dirname(dir), 'antigravity-acp')
  return [dir, acpDir]
}

function defaultAgySessionDirs(env: NodeJS.ProcessEnv): string[] {
  return defaultAgyDataDirs(env)
}

function defaultAntigravityDataDirs(
  env: NodeJS.ProcessEnv,
): Array<{ dir: string; insiders: boolean }> {
  const list = String(env.MAGPIE_ANTIGRAVITY_DATA_DIRS ?? '')
    .split(/[;,]/)
    .map((s) => s.trim())
    .filter(Boolean)
  if (list.length > 0) {
    return list.map((item) => {
      const dir = resolve(expandTildePath(item))
      return { dir, insiders: basename(dir).toLowerCase().includes('insiders') }
    })
  }
  const explicit = String(env.MAGPIE_ANTIGRAVITY_DIR ?? '').trim()
  const stable = explicit
    ? resolve(expandTildePath(explicit))
    : join(homedir(), '.gemini', 'antigravity')
  const insidersOverride = String(env.MAGPIE_ANTIGRAVITY_INSIDERS_DIR ?? '').trim()
  const insiders = insidersOverride
    ? resolve(expandTildePath(insidersOverride))
    : join(dirname(stable), 'antigravity-insiders')
  return [
    { dir: stable, insiders: false },
    { dir: insiders, insiders: true },
  ]
}

function defaultAntigravitySessionDirs(env: NodeJS.ProcessEnv): string[] {
  return defaultAntigravityDataDirs(env).map((item) => item.dir)
}

function defaultLiveAgentDir(env: NodeJS.ProcessEnv): string {
  for (const key of ['LIVEAGENT_HOME', 'K_BRAIN_HOME']) {
    const raw = String(env[key] ?? '').trim()
    if (raw && isAbsolute(raw)) return resolve(raw)
  }
  const fallback = join(homedir(), '.liveagent')
  try {
    const doc = parseJsonRecord(readFileSync(join(fallback, 'data-dir.json'), 'utf8'))
    const rawPath = asText(doc?.path)
    if (rawPath && isAbsolute(rawPath) && resolve(rawPath) !== resolve(fallback)) {
      return resolve(rawPath)
    }
  } catch {
    // 未配置自定义目录时使用默认 ~/.liveagent
  }
  return fallback
}

function defaultLiveAgentSessionDirs(env: NodeJS.ProcessEnv): string[] {
  const override = String(env.MAGPIE_LIVEAGENT_SESSIONS_DIR ?? '')
    .split(/[;,]/)
    .map((s) => s.trim())
    .filter(Boolean)
  if (override.length > 0) return override.map((item) => resolve(expandTildePath(item)))
  return [join(defaultLiveAgentDir(env), 'sessions')]
}

function defaultCatPawDbPath(env: NodeJS.ProcessEnv): string {
  const override = String(env.MAGPIE_CATPAW_DB_PATH ?? '').trim()
  if (override) return resolve(expandTildePath(override))
  const dataDir = String(env.MAGPIE_CATPAW_DATA_DIR ?? '').trim()
  if (dataDir) return join(resolve(expandTildePath(dataDir)), 'globalCache.sqlite')
  return join(homedir(), '.sankuai', 'CatPawAI', 'sqliteDB', 'globalCache.sqlite')
}

function defaultCatPawSessionDirs(env: NodeJS.ProcessEnv): string[] {
  return [defaultCatPawDbPath(env)]
}

function defaultCindyDataDirs(env: NodeJS.ProcessEnv): string[] {
  const override = String(env.MAGPIE_CINDY_DATA_DIRS ?? '')
    .split(/[;,]/)
    .map((s) => s.trim())
    .filter(Boolean)
  if (override.length > 0) return override.map((item) => resolve(expandTildePath(item)))
  let configBase = ''
  if (process.platform === 'win32') {
    const appData =
      expandTildePath(String(env.APPDATA ?? '').trim()) || join(homedir(), 'AppData', 'Roaming')
    configBase = appData
  } else if (process.platform === 'darwin') {
    configBase = join(homedir(), 'Library', 'Application Support')
  } else {
    const xdg = expandTildePath(String(env.XDG_CONFIG_HOME ?? '').trim())
    configBase = xdg || join(homedir(), '.config')
  }
  return [join(configBase, 'Cindy'), join(configBase, 'CindyGlobal')]
}

function defaultCindySessionDirs(env: NodeJS.ProcessEnv): string[] {
  return defaultCindyDataDirs(env).map((dir) => join(dir, 'pi-agent-home', 'sessions'))
}

function defaultStepCodeAgentDir(env: NodeJS.ProcessEnv): string {
  const explicit = String(env.STEP_CODING_AGENT_DIR ?? '').trim()
  if (explicit) return resolve(expandTildePath(explicit))
  const configName = String(env.STEPCODE_CONFIG_DIR ?? '').trim() || '.stepcode'
  return join(homedir(), configName, 'agent')
}

function defaultStepCodeSessionDirs(env: NodeJS.ProcessEnv): string[] {
  const split = (value: string | undefined): string[] =>
    String(value ?? '')
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean)
  const override = split(env.MAGPIE_STEPCODE_SESSIONS_DIR)
  if (override.length > 0) return override.map((item) => expandTildePath(item))
  const dirs = [join(defaultStepCodeAgentDir(env), 'sessions')]
  const explicitFlat = expandTildePath(String(env.STEP_CODING_AGENT_SESSION_DIR ?? '').trim())
  if (explicitFlat && isAbsolute(explicitFlat)) {
    const flat = resolve(explicitFlat)
    if (!dirs.includes(flat)) dirs.push(flat)
  }
  return dirs
}

function defaultGrokSessionDirs(env: NodeJS.ProcessEnv): string[] {
  const split = (value: string | undefined): string[] =>
    String(value ?? '')
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean)
  const override = split(env.MAGPIE_GROK_SESSIONS_DIR)
  if (override.length > 0) return override
  const home = env.GROK_HOME ? expandTildePath(env.GROK_HOME) : join(homedir(), '.grok')
  return [join(home, 'sessions')]
}

function defaultKimiSessionDirs(env: NodeJS.ProcessEnv): string[] {
  const split = (value: string | undefined): string[] =>
    String(value ?? '')
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean)
  const override = split(env.MAGPIE_KIMI_SESSIONS_DIR)
  if (override.length > 0) return override
  const home = env.KIMI_CODE_HOME
    ? expandTildePath(env.KIMI_CODE_HOME)
    : join(homedir(), '.kimi-code')
  const roots = new Set<string>([join(home, 'sessions')])
  const shares = new Set<string>()
  const appData = env.APPDATA?.trim() || join(homedir(), 'AppData', 'Roaming')
  const desktop =
    process.platform === 'darwin'
      ? join(homedir(), 'Library', 'Application Support', 'kimi-desktop')
      : process.platform === 'win32'
        ? join(appData, 'kimi-desktop')
        : join(env.XDG_CONFIG_HOME?.trim() || join(homedir(), '.config'), 'kimi-desktop')
  const storage = parseJsonRecord(readFileSafe(join(desktop, 'daimon-storage.json')))
  if (typeof storage?.shareDir === 'string' && storage.shareDir.trim()) {
    shares.add(resolve(expandTildePath(storage.shareDir)))
  }
  shares.add(join(desktop, 'daimon-share'))
  shares.add(join(homedir(), '.kimi'))
  for (const share of shares) {
    roots.add(join(share, 'daimon', 'runtime', 'kimi-code', 'home', 'sessions'))
  }
  return [...roots]
}

function defaultWorkBuddySessionDirs(env: NodeJS.ProcessEnv): string[] {
  const split = (value: string | undefined): string[] =>
    String(value ?? '')
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean)
  const override = split(env.MAGPIE_WORKBUDDY_SESSIONS_DIR)
  if (override.length > 0) return override
  const bases = new Set<string>()
  bases.add(
    env.WORKBUDDY_CONFIG_DIR
      ? expandTildePath(env.WORKBUDDY_CONFIG_DIR)
      : join(homedir(), '.workbuddy'),
  )
  bases.add(join(homedir(), '.workbuddy-ai'))
  bases.add(
    env.CODEBUDDY_CONFIG_DIR
      ? expandTildePath(env.CODEBUDDY_CONFIG_DIR)
      : join(homedir(), '.codebuddy'),
  )
  return [...bases].map((base) => join(base, 'projects'))
}

function defaultCursorSessionDirs(env: NodeJS.ProcessEnv): string[] {
  const split = (value: string | undefined): string[] =>
    String(value ?? '')
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean)
  const override = split(env.MAGPIE_CURSOR_SESSIONS_DIR)
  if (override.length > 0) return override
  const base = env.CURSOR_CONFIG_DIR
    ? expandTildePath(env.CURSOR_CONFIG_DIR)
    : env.XDG_CONFIG_HOME
      ? join(env.XDG_CONFIG_HOME, 'cursor')
      : join(homedir(), '.cursor')
  return [join(base, 'chats')]
}

function defaultClineSessionDirs(env: NodeJS.ProcessEnv): string[] {
  const split = (value: string | undefined): string[] =>
    String(value ?? '')
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean)
  const override = split(env.MAGPIE_CLINE_SESSIONS_DIR)
  if (override.length > 0) return override
  const direct = split(env.CLINE_SESSION_DATA_DIR)
  if (direct.length > 0) return direct
  const dataOverride = split(env.CLINE_DATA_DIR)
  if (dataOverride.length > 0) return dataOverride.map((dir) => join(dir, 'sessions'))
  const base = env.CLINE_DIR?.trim() || join(homedir(), '.cline')
  return [join(base, 'data', 'sessions')]
}

export function normalizeSessionAgent(raw: string): SupportedSessionAgent | '' {
  const typed = raw.trim()
  if (!typed) return ''
  if ((SUPPORTED_SESSION_AGENTS as readonly string[]).includes(typed)) {
    return typed as SupportedSessionAgent
  }
  const key = normalizeAgentKey(typed)
  const direct = SUPPORTED_SESSION_AGENTS.find((agent) => normalizeAgentKey(agent) === key)
  if (direct) return direct
  const alias = SESSION_AGENT_ALIASES[key]
  if (alias) return alias
  throw new Error(
    `unknown agent "${raw}"; supported agents: ${SUPPORTED_SESSION_AGENTS.join(', ')}`,
  )
}

function resolveRoots(
  env: NodeJS.ProcessEnv,
  roots?: Partial<Record<SupportedSessionAgent, string[]>>,
): Record<SupportedSessionAgent, string[]> {
  const defaults = defaultLocalSessionRoots(env)
  const out = {} as Record<SupportedSessionAgent, string[]>
  for (const agent of SUPPORTED_SESSION_AGENTS) {
    const override = roots?.[agent]
    out[agent] =
      override && override.length > 0
        ? override
        : agent === 'cline'
          ? defaultClineSessionDirs(env)
          : agent === 'grok'
            ? defaultGrokSessionDirs(env)
            : agent === 'kimi'
              ? defaultKimiSessionDirs(env)
              : agent === 'workbuddy'
                ? defaultWorkBuddySessionDirs(env)
                : agent === 'grok-build'
                  ? defaultCursorSessionDirs(env)
                  : agent === 'qoder' || agent === 'qoder-cn'
                    ? defaultQoderSessionDirs(env, agent)
                    : agent === 'droid'
                      ? defaultDroidSessionDirs(env)
                      : agent === 'devin'
                        ? defaultDevinSessionDirs(env)
                        : agent === 'minimax-code'
                          ? defaultMiniMaxSessionDirs(env)
                          : agent === 'zcode'
                            ? defaultZCodeSessionDirs(env)
                            : agent === 'kirocrew'
                              ? defaultKiroCrewSessionDirs(env)
                              : agent === 'stepcode'
                                ? defaultStepCodeSessionDirs(env)
                                : agent === 'alma'
                                  ? defaultAlmaSessionDirs(env)
                                  : agent === 'cindy'
                                    ? defaultCindySessionDirs(env)
                                    : agent === 'catpaw'
                                      ? defaultCatPawSessionDirs(env)
                                      : agent === 'liveagent'
                                        ? defaultLiveAgentSessionDirs(env)
                                        : agent === 'openmausbot'
                                          ? defaultOpenMausBotSessionDirs(env)
                                          : agent === 'hermes'
                                            ? defaultHermesSessionDirs(env)
                                            : agent === 'agy'
                                              ? defaultAgySessionDirs(env)
                                              : agent === 'antigravity'
                                                ? defaultAntigravitySessionDirs(env)
                                                : agent === 'dim'
                                                  ? defaultDimSessionDirs(env)
                                                  : agent === 'dsh'
                                                    ? defaultDshSessionDirs(env)
                                                    : agent === 'raft'
                                                      ? defaultRaftRootDirs(env)
                                                      : (defaults[agent as LocalSessionAdapter] ??
                                                        [])
  }
  return out
}

interface TranscriptFile {
  path: string
  size: number
  mtimeMs: number
}

function matchesSessionFile(agent: SupportedSessionAgent, filePath: string): boolean {
  const lower = basename(filePath).toLowerCase()
  if (agent === 'gemini-cli') return /^session-.*\.jsonl?$/.test(lower)
  if (agent === 'cline') return lower.endsWith('.messages.json')
  if (agent === 'grok') return lower === 'updates.jsonl'
  if (agent === 'kimi') return lower === 'wire.jsonl'
  if (agent === 'qoder' || agent === 'qoder-cn') {
    return lower.endsWith('.jsonl') && lower !== 'journal.jsonl'
  }
  return lower.endsWith('.jsonl')
}

function listTranscriptFiles(
  agent: SupportedSessionAgent,
  roots: string[],
  maxFiles: number,
): TranscriptFile[] {
  const found = new Map<string, TranscriptFile>()
  const walk = (root: string, depth: number): void => {
    if (depth > 8 || !existsSync(root)) return
    let entries
    try {
      entries = readdirSync(root, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const full = join(root, entry.name)
      if (entry.isDirectory()) {
        walk(full, depth + 1)
      } else if (entry.isFile() && matchesSessionFile(agent, full)) {
        try {
          const st = statSync(full)
          if (st.size > 0 && st.size <= MAX_SESSION_FILE_BYTES) {
            found.set(resolve(full), {
              path: resolve(full),
              size: st.size,
              mtimeMs: st.mtimeMs,
            })
          }
        } catch {}
      }
    }
  }
  for (const root of roots) walk(resolve(root), 0)
  return [...found.values()].sort((a, b) => b.mtimeMs - a.mtimeMs).slice(0, maxFiles)
}

function parseJsonLines(text: string): Record<string, unknown>[] {
  const rows: Record<string, unknown>[] = []
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed) continue
    try {
      const parsed = JSON.parse(trimmed) as unknown
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        rows.push(parsed as Record<string, unknown>)
      }
    } catch {}
  }
  return rows
}

function flattenBlocks(content: unknown, depth = 0): string {
  if (typeof content === 'string') return content.trim().slice(0, MAX_TURN_CHARS)
  if (!Array.isArray(content)) {
    if (content && typeof content === 'object') {
      const rec = asRecord(content)
      const type = asText(rec.type).toLowerCase()
      if (type === 'text' || type === 'input_text' || type === 'output_text') {
        return asText(rec.text ?? rec.content)
      }
      if (type === 'tool_use' || type === 'toolcall' || type === 'function_call') {
        const name = asText(rec.name ?? rec.toolName, 120) || 'tool'
        const args = rec.arguments ?? rec.input ?? rec.args ?? rec.params
        return `[tool ${name}] ${typeof args === 'string' ? args : safeJson(args)}`.slice(
          0,
          MAX_TURN_CHARS,
        )
      }
    }
    return ''
  }
  const parts: string[] = []
  for (const item of content) {
    if (typeof item === 'string') {
      if (item.trim()) parts.push(item.trim())
      continue
    }
    if (!item || typeof item !== 'object') continue
    const rec = asRecord(item)
    const type = asText(rec.type).toLowerCase()
    if (type === 'text' || type === 'input_text' || type === 'output_text') {
      const t = asText(rec.text ?? rec.content)
      if (t) parts.push(t)
    } else if (type === 'thinking' || type === 'reasoning') {
      continue
    } else if (type === 'tool_use' || type === 'toolcall' || type === 'function_call') {
      const name = asText(rec.name ?? rec.toolName, 120) || 'tool'
      const args = rec.arguments ?? rec.input ?? rec.args ?? rec.params ?? rec.action
      parts.push(
        `[tool ${name}] ${typeof args === 'string' ? args : safeJson(args)}`.slice(0, 40_000),
      )
    } else if (type === 'tool_result' || type === 'toolresult' || type === 'function_result') {
      const inner = flattenBlocks(
        rec.content ?? rec.output ?? rec.result ?? rec.response ?? rec.text,
        depth + 1,
      )
      parts.push(inner ? `[tool result] ${inner}` : '[tool result]')
    } else if (type === 'image' || type === 'input_image' || type === 'image_url') {
      parts.push('[image]')
    } else {
      const t = asText(rec.text ?? rec.content)
      if (t) parts.push(t)
      else if (depth === 0) {
        const json = safeJson(rec, 4_000)
        if (json) parts.push(json)
      }
    }
    if (parts.length > 0 && parts.join('\n').length > MAX_TURN_CHARS) break
  }
  return parts.join('\n').slice(0, MAX_TURN_CHARS)
}

function isOnlyToolResult(content: unknown): boolean {
  if (!Array.isArray(content) || content.length === 0) return false
  return content.every((item) => {
    const rec = asRecord(item)
    const type = asText(rec.type).toLowerCase()
    return type === 'tool_result' || type === 'toolresult' || type === 'function_result'
  })
}

function fallbackId(filePath: string): string {
  return basename(filePath).replace(/\.[^.]+$/, '') || 'session'
}

function finalizeTranscript(
  agent: SupportedSessionAgent,
  filePath: string,
  mtimeMs: number,
  raw: { id?: string; cwd?: string; title?: string; turns: SessionTurn[] },
): LocalTranscript {
  const turns = raw.turns
    .map((turn) => ({
      role: turn.role,
      text: turn.text.trim().slice(0, MAX_TURN_CHARS),
      ...(turn.time ? { time: turn.time } : {}),
      ...(turn.model ? { model: turn.model } : {}),
      ...(turn.provider ? { provider: turn.provider } : {}),
      ...(turn.responseId ? { responseId: turn.responseId } : {}),
      ...(turn.usage ? { usage: turn.usage } : {}),
    }))
    .filter((turn) => turn.text.length > 0)
  const firstUser = turns.find((turn) => turn.role === 'user')
  const title = (raw.title || firstUser?.text || '').replace(/\s+/g, ' ').trim().slice(0, 120)
  const times = turns.map((t) => (t.time ? Date.parse(t.time) : NaN)).filter(Number.isFinite)
  const latest = times.length > 0 ? Math.max(...times) : mtimeMs
  return {
    agent,
    id: raw.id?.trim() || fallbackId(filePath),
    path: filePath,
    mtimeMs,
    title: title || '(untitled)',
    ...(raw.cwd?.trim() ? { cwd: raw.cwd.trim() } : {}),
    updatedAt: new Date(Number.isFinite(latest) ? latest : mtimeMs).toISOString(),
    turns,
  }
}

function turnWithTime(
  role: SessionTurn['role'],
  text: string,
  time: string | undefined,
): SessionTurn {
  return { role, text, ...(time ? { time } : {}) }
}

export function parseClaudeCodeTranscript(
  content: string,
  filePath: string,
  mtimeMs = Date.now(),
): LocalTranscript {
  return parseClaudeCompatibleTranscript('claude-code', content, filePath, mtimeMs)
}

function parseClaudeCompatibleTranscript(
  agent: 'claude-code' | 'qoder' | 'qoder-cn',
  content: string,
  filePath: string,
  mtimeMs: number,
): LocalTranscript {
  const rows = parseJsonLines(content)
  let id = ''
  let cwd = ''
  let title = ''
  const turns: SessionTurn[] = []
  for (const row of rows) {
    if (!id && asText(row.sessionId)) id = asText(row.sessionId, 200)
    if (!cwd && asText(row.cwd)) cwd = asText(row.cwd, 500)
    if (!title && asText(row.type) === 'summary') title = asText(row.summary, 500)
    if (!title && asText(row.type) === 'ai-title') {
      title = asText(row.aiTitle ?? row.title, 500)
    }
    const msg = asRecord(row.message)
    const roleRaw = (asText(msg.role) || asText(row.type)).toLowerCase()
    const contentValue = msg.content ?? row.content
    if (roleRaw !== 'user' && roleRaw !== 'assistant') continue
    const text = flattenBlocks(contentValue)
    if (!text) continue
    const role: SessionTurn['role'] =
      roleRaw === 'assistant' ? 'assistant' : isOnlyToolResult(contentValue) ? 'tool' : 'user'
    turns.push(turnWithTime(role, text, isoTime(row.timestamp ?? msg.timestamp)))
  }
  return finalizeTranscript(agent, filePath, mtimeMs, { id, cwd, title, turns })
}

function droidMessageText(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (!Array.isArray(value)) return ''
  const parts: string[] = []
  for (const item of value) {
    if (typeof item === 'string') {
      if (item.trim()) parts.push(item.trim())
      continue
    }
    const rec = asRecord(item)
    if (asText(rec.type) === 'text') {
      const text = asText(rec.text, MAX_TURN_CHARS)
      if (text) parts.push(text)
    }
  }
  return parts.join('\n').trim()
}

function parseDroidTranscript(
  content: string,
  filePath: string,
  mtimeMs = Date.now(),
): LocalTranscript {
  const rows = parseJsonLines(content)
  let id = ''
  let cwd = ''
  let title = ''
  let forkSkipId = ''
  const turns: SessionTurn[] = []
  for (const row of rows) {
    const type = asText(row.type)
    if (type === 'session_start') {
      if (!id) id = asText(row.id, 200)
      if (!cwd) cwd = asText(row.lastCwd, 500) || asText(row.cwd, 500)
      if (!title) {
        const rawTitle = asText(row.title, 500)
        if (rawTitle && rawTitle.toLowerCase() !== 'new session') title = rawTitle
      }
      forkSkipId = asText(row.forkedAtMessageId, 200)
      continue
    }
    if (type !== 'message') continue
    const rowId = asText(row.id, 200)
    if (forkSkipId) {
      if (rowId === forkSkipId) forkSkipId = ''
      continue
    }
    const msg = asRecord(row.message)
    const role = (asText(msg.role) || asText(row.role)).toLowerCase()
    if (role !== 'user' && role !== 'assistant') continue
    const contentValue = msg.content ?? row.content
    const text = role === 'user' ? droidMessageText(contentValue) : flattenBlocks(contentValue)
    if (!text.trim()) continue
    if (role === 'user' && text.trimStart().startsWith('<')) continue
    const time = isoTime(row.timestamp ?? row.time ?? row.createdAt ?? msg.timestamp)
    turns.push(turnWithTime(role, text, time))
  }
  return finalizeTranscript('droid', filePath, mtimeMs, { id, cwd, title, turns })
}

interface DevinChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  toolCalls: { name: string; arguments: string }[]
  userInput: boolean
  createdAt?: string
}

function parseDevinChatMessage(raw: unknown): DevinChatMessage | null {
  let rec: Record<string, unknown>
  if (typeof raw === 'string') {
    try {
      rec = asRecord(JSON.parse(raw))
    } catch {
      return null
    }
  } else {
    rec = asRecord(raw)
  }
  const roleRaw = asText(rec.role, 40).toLowerCase()
  if (roleRaw !== 'user' && roleRaw !== 'assistant') return null
  const content = rec.content
  const text =
    typeof content === 'string' ? content : content === undefined ? '' : flattenBlocks(content)
  const meta = asRecord(rec.metadata)
  const rawCalls = Array.isArray(rec.tool_calls) ? rec.tool_calls : []
  const toolCalls: { name: string; arguments: string }[] = []
  for (const item of rawCalls) {
    const call = asRecord(item)
    const fn = asRecord(call.function)
    const name = asText(call.name ?? fn.name, 300)
    const argsRaw = call.arguments ?? fn.arguments
    let args = ''
    if (typeof argsRaw === 'string') {
      const trimmed = argsRaw.trim()
      if (trimmed && trimmed !== 'null') {
        try {
          args = JSON.stringify(JSON.parse(trimmed) as unknown).slice(0, 10_000)
        } catch {
          args = trimmed.slice(0, 10_000)
        }
      }
    } else if (argsRaw !== undefined && argsRaw !== null) {
      args = safeJson(argsRaw, 10_000)
    }
    if (name || args) toolCalls.push({ name: name || 'tool', arguments: args })
  }
  return {
    id: asText(rec.message_id, 300),
    role: roleRaw,
    text,
    toolCalls,
    userInput: meta.is_user_input === true,
    createdAt: isoTime(meta.created_at),
  }
}

function buildDevinTurns(rawMessages: unknown[]): SessionTurn[] {
  const turns: SessionTurn[] = []
  const seen = new Set<string>()
  for (const raw of rawMessages) {
    const msg = parseDevinChatMessage(raw)
    if (!msg) continue
    if (msg.id) {
      if (seen.has(msg.id)) continue
      seen.add(msg.id)
    }
    if (msg.role === 'user') {
      // Devin 会在重建上下文时再次写入提示词（compact/prior_node_ids）；只有用户真正输入的才算。
      if (!msg.userInput || !msg.text.trim()) continue
      turns.push(turnWithTime('user', msg.text, msg.createdAt))
      continue
    }
    if (msg.text.trim()) turns.push(turnWithTime('assistant', msg.text, msg.createdAt))
    for (const call of msg.toolCalls) {
      const text = call.arguments ? `[tool ${call.name}] ${call.arguments}` : `[tool ${call.name}]`
      turns.push(turnWithTime('tool', text, msg.createdAt))
    }
  }
  return turns
}

function devinLogNodeMessages(content: string): unknown[] {
  const out: unknown[] = []
  for (const row of parseJsonLines(content)) {
    if (asText(row.kind) !== 'node') continue
    const node = asRecord(row.node)
    if (node.message === undefined || node.message === null) continue
    out.push(node.message)
  }
  return out
}

function buildDevinTranscript(
  id: string,
  sourcePath: string,
  mtimeMs: number,
  cwd: string,
  title: string,
  rawMessages: unknown[],
): LocalTranscript {
  return finalizeTranscript('devin', sourcePath, mtimeMs, {
    id,
    cwd,
    title,
    turns: buildDevinTurns(rawMessages),
  })
}

type DevinSource =
  | { kind: 'file'; id: string; path: string; mtimeMs: number }
  | {
      kind: 'db'
      id: string
      dbPath: string
      mtimeMs: number
      cwd: string
      title: string
    }

/**
 * 读取 Devin CLI 的本地会话：
 * - 文件存储（DEVIN_SESSION_STORE=files）：<cli>/sessions/<id>/{log.jsonl,meta.json}；
 * - 默认数据库：<cli>/sessions.db 的 sessions + message_nodes 表；
 * - 同一会话同时存在于两种存储时按上游口径只取写入时间更新的一份；
 * - 同一 message_id 的重复节点（上下文重建/双节点回复）只保留一次，非用户输入的提示词跳过。
 */
function loadDevinTranscripts(
  env: NodeJS.ProcessEnv,
  rootsOverride: string[] | undefined,
  maxFiles: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const dirs =
    rootsOverride && rootsOverride.length > 0 ? rootsOverride : defaultDevinSessionDirs(env)
  const limit = Math.max(1, Math.floor(maxFiles))
  const sources = new Map<string, DevinSource>()
  const dbCache = new Map<string, { db: OpenCodeSqliteDatabase; cleanup: () => void } | null>()
  const put = (source: DevinSource) => {
    const existing = sources.get(source.id)
    if (existing && existing.mtimeMs >= source.mtimeMs) return
    sources.set(source.id, source)
  }
  try {
    for (const cliDir of dirs) {
      const sessionsDir = join(cliDir, 'sessions')
      let entries: import('node:fs').Dirent[] = []
      try {
        entries = readdirSync(sessionsDir, { withFileTypes: true })
      } catch {
        entries = []
      }
      for (const entry of entries) {
        if (!entry.isDirectory()) continue
        const logPath = join(sessionsDir, entry.name, 'log.jsonl')
        try {
          const st = statSync(logPath)
          if (!st.isFile()) continue
          put({ kind: 'file', id: entry.name, path: logPath, mtimeMs: st.mtimeMs })
        } catch {
          // 跳过损坏/缺失的目录
        }
      }
      const dbPath = join(cliDir, 'sessions.db')
      let dbStat: ReturnType<typeof statSync> | null = null
      try {
        const st = statSync(dbPath)
        if (st.isFile()) dbStat = st
      } catch {
        dbStat = null
      }
      if (!dbStat) continue
      const opened = openCursorSqliteCopy(dbPath, 'ihui-devin-', 'sessions.db', true)
      dbCache.set(dbPath, opened)
      if (!opened) continue
      let rows = querySqliteRows(
        opened.db,
        `SELECT id, COALESCE(working_directory, '') AS working_directory, COALESCE(title, '') AS title, last_activity_at FROM sessions`,
      )
      if (rows.length === 0) {
        // 兼容早期/裁剪版 schema：至少保留 id 与最后活跃时间，标题回退首条用户提问。
        rows = querySqliteRows(opened.db, 'SELECT id, last_activity_at FROM sessions')
      }
      for (const row of rows) {
        const id = asText(row.id, 300)
        if (!id) continue
        const activity = Number(row.last_activity_at ?? 0)
        const mtimeMs = Number.isFinite(activity) && activity > 0 ? activity * 1000 : dbStat.mtimeMs
        put({
          kind: 'db',
          id,
          dbPath,
          mtimeMs,
          cwd: asText(row.working_directory, 500),
          title: asText(row.title, 500),
        })
      }
    }
    const all = [...sources.values()].sort((a, b) => b.mtimeMs - a.mtimeMs)
    const selected = all.slice(0, limit)
    const transcripts: LocalTranscript[] = []
    for (const source of selected) {
      if (source.kind === 'file') {
        try {
          const st = statSync(source.path)
          if (!st.isFile() || st.size > MAX_SESSION_FILE_BYTES) continue
          const content = readFileSync(source.path, 'utf8')
          let meta: Record<string, unknown> = {}
          try {
            meta = asRecord(
              JSON.parse(readFileSync(join(dirname(source.path), 'meta.json'), 'utf8')),
            )
          } catch {
            meta = {}
          }
          const cwd = asText(meta.working_directory ?? meta.cwd, 500)
          const title = asText(meta.title, 500)
          transcripts.push(
            buildDevinTranscript(
              source.id,
              source.path,
              st.mtimeMs,
              cwd,
              title,
              devinLogNodeMessages(content),
            ),
          )
        } catch {
          // 损坏文件跳过
        }
        continue
      }
      const opened = dbCache.get(source.dbPath)
      if (!opened) continue
      const rows = querySqliteRows(
        opened.db,
        'SELECT chat_message FROM message_nodes WHERE session_id = ? ORDER BY row_id',
        source.id,
      )
      const rawMessages: unknown[] = []
      let totalBytes = 0
      for (const row of rows) {
        const raw = sqliteUtf8(row.chat_message)
        if (!raw) continue
        totalBytes += Buffer.byteLength(raw, 'utf8')
        if (totalBytes > MAX_SESSION_FILE_BYTES) break
        rawMessages.push(raw)
      }
      transcripts.push(
        buildDevinTranscript(
          source.id,
          `${source.dbPath}#${source.id}`,
          source.mtimeMs,
          source.cwd,
          source.title,
          rawMessages,
        ),
      )
    }
    return { transcripts, truncated: all.length > selected.length }
  } finally {
    for (const opened of dbCache.values()) opened?.cleanup()
  }
}

function decodeMiniMaxSessionId(folderName: string): string {
  const marker = 'session_'
  const index = folderName.lastIndexOf(marker)
  if (index >= 0) {
    const encoded = folderName.slice(index + marker.length)
    if (/^[A-Za-z0-9_-]+$/.test(encoded)) {
      try {
        const decoded = Buffer.from(encoded, 'base64url').toString('utf8')
        if (decoded && /^[\x20-\x7e]+$/.test(decoded)) return decoded
      } catch {
        // 解码失败回退目录名
      }
    }
  }
  return folderName
}

function miniMaxPromptText(message: Record<string, unknown>): string {
  const content = message.content
  let text = ''
  if (Array.isArray(content)) {
    const parts: string[] = []
    for (const item of content) {
      if (typeof item === 'string') {
        parts.push(item)
        continue
      }
      const block = asRecord(item)
      if (asText(block.type, 40).toLowerCase() !== 'text') continue
      if (typeof block.text === 'string') parts.push(block.text)
    }
    text = parts.join('\n')
  } else if (typeof content === 'string') {
    text = content
  } else {
    return ''
  }
  // canonicalTextRange 以 UTF-16 码元计数（与 JavaScript 字符串下标一致），只显示用户真正输入的那一段。
  const range = asRecord(message.canonicalTextRange)
  const start = Number(range.startOffset)
  const end = Number(range.endOffset)
  if (
    Number.isInteger(start) &&
    Number.isInteger(end) &&
    start >= 0 &&
    start < end &&
    end <= text.length
  ) {
    return text.slice(start, end).trim()
  }
  return text.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, ' ').trim()
}

function buildMiniMaxTurns(rawMessages: unknown[]): SessionTurn[] {
  const turns: SessionTurn[] = []
  const seen = new Set<string>()
  for (const raw of rawMessages) {
    const line = asRecord(raw)
    const msg = asRecord(line.message)
    if (Object.keys(msg).length === 0) continue
    const id = asText(line.message_id, 300)
    if (id) {
      if (seen.has(id)) continue
      seen.add(id)
    }
    const role = asText(msg.role, 40).toLowerCase()
    const time = isoTime(msg.timestamp)
    if (role === 'user') {
      const text = miniMaxPromptText(msg)
      if (text) turns.push(turnWithTime('user', text, time))
      continue
    }
    if (role === 'assistant') {
      const text = flattenBlocks(msg.content)
      if (text) turns.push(turnWithTime('assistant', text, time))
      continue
    }
    if (role === 'toolresult' || role === 'tool_result' || role === 'tool') {
      const text = flattenBlocks(msg.content)
      if (text) turns.push(turnWithTime('tool', text, time))
    }
    // compactionSummary 与 runtime 隐藏自定义角色不作为对话轮次展示
  }
  return turns
}

function collectMiniMaxSessionDirs(root: string, depth = 0): string[] {
  const out: string[] = []
  if (depth > 6) return out
  try {
    if (statSync(join(root, 'messages.jsonl')).isFile()) return [root]
  } catch {
    // 当前目录不是会话目录，继续向下找
  }
  let entries: import('node:fs').Dirent[] = []
  try {
    entries = readdirSync(root, { withFileTypes: true })
  } catch {
    return out
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    if (entry.name === 'snapshots') continue
    out.push(...collectMiniMaxSessionDirs(join(root, entry.name), depth + 1))
  }
  return out
}

function readMiniMaxDbRows(dbPath: string): Map<string, { title: string; cwd: string }> {
  const rows = new Map<string, { title: string; cwd: string }>()
  if (!existsSync(dbPath)) return rows
  const opened = openCursorSqliteCopy(dbPath, 'ihui-minimax-', 'runtime-state.sqlite', true)
  if (!opened) return rows
  try {
    for (const row of querySqliteRows(
      opened.db,
      `SELECT session_id, COALESCE(title, '') AS title, COALESCE(workspace_dir, '') AS cwd FROM local_runtime_sessions`,
    )) {
      const id = asText(row.session_id, 300)
      if (!id) continue
      rows.set(id, { title: asText(row.title, 500), cwd: asText(row.cwd, 500) })
    }
  } finally {
    opened.cleanup()
  }
  return rows
}

/**
 * 读取 MiniMax Code（桌面端与 CLI 共用 @mavis/local-runtime-v2）的会话：
 * - 数据目录：MINIMAX_DATA_DIR / MAVIS_DATA_DIR，否则桌面端迁目录设置 parent/.minimax，最后 ~/.minimax；
 * - 会话：v2/sessions/<yyyy>/<mm>/<dd>/<hh-mm-ss-ms>-session_<base64url id>/
 *   {messages.jsonl,snapshots/g*.jsonl}；快照是压缩前的完整历史，先读旧快照再读当前历史，按 message_id 去重；
 * - 标题与工作目录取 v2/sqlite/runtime-state.sqlite 的 local_runtime_sessions（缺失回退首条提问）。
 */
function loadMiniMaxTranscripts(
  env: NodeJS.ProcessEnv,
  rootsOverride: string[] | undefined,
  maxFiles: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const dirs =
    rootsOverride && rootsOverride.length > 0 ? rootsOverride : defaultMiniMaxSessionDirs(env)
  const limit = Math.max(1, Math.floor(maxFiles))
  const sources = new Map<
    string,
    {
      id: string
      dir: string
      messagesPath: string
      snapshots: string[]
      mtimeMs: number
      dbPath: string
    }
  >()
  for (const root of dirs) {
    const absRoot = resolve(expandTildePath(root))
    const dataDir =
      basename(absRoot).toLowerCase() === 'sessions' &&
      basename(dirname(absRoot)).toLowerCase() === 'v2'
        ? dirname(dirname(absRoot))
        : ''
    const dbPath = dataDir ? join(dataDir, 'v2', 'sqlite', 'runtime-state.sqlite') : ''
    for (const sessionDir of collectMiniMaxSessionDirs(absRoot)) {
      const messagesPath = join(sessionDir, 'messages.jsonl')
      let mtimeMs = 0
      try {
        const st = statSync(messagesPath)
        if (!st.isFile()) continue
        mtimeMs = st.mtimeMs
      } catch {
        continue
      }
      const snapshots: string[] = []
      try {
        const snapDir = join(sessionDir, 'snapshots')
        for (const entry of readdirSync(snapDir, { withFileTypes: true })) {
          if (!entry.isFile()) continue
          if (!/^g.*\.jsonl$/i.test(entry.name)) continue
          const snapPath = join(snapDir, entry.name)
          try {
            const st = statSync(snapPath)
            if (st.isFile()) {
              snapshots.push(snapPath)
              if (st.mtimeMs > mtimeMs) mtimeMs = st.mtimeMs
            }
          } catch {
            // 跳过损坏快照
          }
        }
      } catch {
        // 没有快照目录
      }
      snapshots.sort((a, b) => basename(a).localeCompare(basename(b)))
      const id = decodeMiniMaxSessionId(basename(sessionDir))
      const existing = sources.get(id)
      if (existing && existing.mtimeMs >= mtimeMs) continue
      sources.set(id, { id, dir: sessionDir, messagesPath, snapshots, mtimeMs, dbPath })
    }
  }
  const all = [...sources.values()].sort((a, b) => b.mtimeMs - a.mtimeMs)
  const selected = all.slice(0, limit)
  const dbRowsCache = new Map<string, Map<string, { title: string; cwd: string }>>()
  const transcripts: LocalTranscript[] = []
  for (const source of selected) {
    const rawMessages: unknown[] = []
    let totalBytes = 0
    let overLimit = false
    for (const filePath of [...source.snapshots, source.messagesPath]) {
      try {
        const st = statSync(filePath)
        if (!st.isFile()) continue
        if (st.size > MAX_SESSION_FILE_BYTES) {
          overLimit = true
          break
        }
        totalBytes += st.size
        if (totalBytes > MAX_SESSION_FILE_BYTES) {
          overLimit = true
          break
        }
        rawMessages.push(...parseJsonLines(readFileSync(filePath, 'utf8')))
      } catch {
        // 单个文件损坏时继续其余文件
      }
    }
    if (overLimit) continue
    let rows: Map<string, { title: string; cwd: string }> = new Map()
    if (source.dbPath) {
      let cached = dbRowsCache.get(source.dbPath)
      if (!cached) {
        cached = readMiniMaxDbRows(source.dbPath)
        dbRowsCache.set(source.dbPath, cached)
      }
      rows = cached
    }
    const meta = rows.get(source.id)
    transcripts.push(
      finalizeTranscript('minimax-code', source.messagesPath, source.mtimeMs, {
        id: source.id,
        cwd: meta?.cwd ?? '',
        title: meta?.title ?? '',
        turns: buildMiniMaxTurns(rawMessages),
      }),
    )
  }
  return { transcripts, truncated: all.length > selected.length }
}

function loadZCodeTranscripts(
  env: NodeJS.ProcessEnv,
  rootsOverride: string[] | undefined,
  maxSessions: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const override = (rootsOverride ?? [])
    .filter((p) => p.toLowerCase().endsWith('.db') || p.toLowerCase().endsWith('.sqlite'))
    .map((p) => resolve(expandTildePath(p)))
  const dbPaths = override.length > 0 ? override : [resolve(defaultZCodeDbPath(env))]
  const limit = Math.max(1, Math.floor(maxSessions))
  const transcripts: LocalTranscript[] = []
  let truncated = false
  for (const dbPath of [...new Set(dbPaths)]) {
    if (!existsSync(dbPath)) continue
    const opened = openCursorSqliteCopy(dbPath, 'ihui-zcode-', 'db.sqlite', true)
    if (!opened) continue
    try {
      const db = opened.db
      const tables = new Set(
        querySqliteRows(db, "SELECT name FROM sqlite_master WHERE type = 'table'").map((row) =>
          asText(row.name, 100).toLowerCase(),
        ),
      )
      if (!tables.has('session') || !tables.has('message') || !tables.has('part')) continue
      let dbMtimeMs = Date.now()
      try {
        dbMtimeMs = statSync(dbPath).mtimeMs
      } catch {
        // 使用当前时间兜底
      }
      const sessionCols = tableColumns(db, 'session')
      const titleExpr = sessionCols.has('title') ? "COALESCE(title, '') AS title" : "'' AS title"
      const titleSourceExpr = sessionCols.has('title_source')
        ? "COALESCE(title_source, '') AS title_source"
        : "'' AS title_source"
      const cwdExpr = sessionCols.has('directory') ? "COALESCE(directory, '') AS cwd" : "'' AS cwd"
      const updatedCol = sessionCols.has('time_updated')
        ? 'time_updated'
        : sessionCols.has('time_created')
          ? 'time_created'
          : ''
      const updatedExpr = updatedCol ? `${updatedCol} AS updated_ms` : '0 AS updated_ms'
      const orderExpr = updatedCol ? `ORDER BY ${updatedCol} DESC` : ''
      const total = querySqliteRows(db, 'SELECT COUNT(*) AS n FROM session')[0]
      if (Number(total?.n ?? 0) > limit) truncated = true
      const sessions = querySqliteRows(
        db,
        `SELECT id, ${titleExpr}, ${titleSourceExpr}, ${cwdExpr}, ${updatedExpr} FROM session ${orderExpr} LIMIT ${limit * 2}`,
      )
      const messageCols = tableColumns(db, 'message')
      const partCols = tableColumns(db, 'part')
      // ZCode 按 sequence 排对话顺序（fork 复制行后 rowid 与时间都不可靠）；旧库无该列时回退 rowid。
      const messageOrder = messageCols.has('sequence') ? 'sequence, rowid' : 'rowid'
      const partOrder = partCols.has('sequence') ? 'sequence, rowid' : 'rowid'
      let added = 0
      for (const row of sessions) {
        if (added >= limit) {
          truncated = true
          break
        }
        const sid = asText(row.id, 200)
        if (!sid) continue
        const rawMessages = querySqliteRows(
          db,
          `SELECT id, data FROM message WHERE session_id = ? ORDER BY ${messageOrder}`,
          sid,
        )
        const turns: SessionTurn[] = []
        for (const msgRow of rawMessages) {
          const mid = asText(msgRow.id, 200)
          const rawDoc = sqliteUtf8(msgRow.data)
          const doc = rawDoc ? parseJsonRecord(rawDoc) : null
          if (!mid || !doc) continue
          const role = asText(doc.role, 40).toLowerCase()
          if (role !== 'user' && role !== 'assistant') continue
          // 只有 real_user 的 user 行才是用户真正说过的话；agent 运行时自己填的提醒/上下文不是对话轮次。
          if (
            role === 'user' &&
            asText(asRecord(doc.semantics).origin, 80).toLowerCase() !== 'real_user'
          ) {
            continue
          }
          const time = isoTime(asRecord(doc.time).created)
          const rawParts = querySqliteRows(
            db,
            `SELECT CASE WHEN length(CAST(data AS BLOB)) > 8388608 THEN NULL ELSE data END AS data FROM part WHERE message_id = ? ORDER BY ${partOrder}`,
            mid,
          )
          for (const partRow of rawParts) {
            const rawPart = sqliteUtf8(partRow.data)
            const part = rawPart ? parseJsonRecord(rawPart) : null
            if (part) turns.push(...openCodePartTurns(role, part, time))
          }
        }
        if (turns.length === 0) continue
        const titleSource = asText(row.title_source, 40).toLowerCase()
        const transcript = finalizeTranscript('zcode', dbPath, dbMtimeMs, {
          id: sid,
          cwd: asText(row.cwd, 500),
          title: titleSource === 'default' ? '' : asText(row.title, 500),
          turns,
        })
        transcripts.push(withOpenCodeSessionUpdated(transcript, Number(row.updated_ms ?? 0)))
        added += 1
      }
    } catch {
      // 损坏或版本不兼容的数据库跳过
    } finally {
      opened.cleanup()
    }
  }
  const seen = new Set<string>()
  const unique = transcripts
    .filter((t) => {
      if (seen.has(t.id)) return false
      seen.add(t.id)
      return true
    })
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  return { transcripts: unique, truncated }
}

function kiroCrewSessionId(name: string): string {
  if (!name.endsWith('.jsonl')) return ''
  const id = name.slice(0, -6)
  // 与 Crew 的 history_files 规则一致：点开头、路径分隔符和锁/附件目录名都不是会话。
  if (!id || id.startsWith('.') || !/^[\p{L}\p{N}_.-]+$/u.test(id)) return ''
  return id
}

function parseKiroCrewStamp(value: unknown): number | null {
  if (typeof value !== 'string' || !value.trim()) return null
  const parsed = Date.parse(value)
  return Number.isFinite(parsed) ? parsed : null
}

function parseKiroCrewTranscript(
  content: string,
  filePath: string,
  id: string,
  mtimeMs: number,
): LocalTranscript | null {
  const lines = content.split(/\r?\n/)
  const headerLine = lines[0] ?? ''
  if (Buffer.byteLength(headerLine, 'utf8') > 64 * 1024) return null
  let header: Record<string, unknown>
  try {
    const parsed = JSON.parse(headerLine) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    header = parsed as Record<string, unknown>
  } catch {
    return null
  }
  if (header._type !== 'metadata') return null
  // 旧版缺省/null 视为 persistent；其他模式（含 private 与未知值）不属于可互读会话。
  if (header.memory_mode !== undefined && header.memory_mode !== null) {
    if (
      typeof header.memory_mode !== 'string' ||
      /[^\x00-\x7f]/.test(header.memory_mode) ||
      header.memory_mode.trim().toLowerCase() !== 'persistent'
    ) {
      return null
    }
  }
  const executor = asText(header.executor, 60)
  const cwd = !executor || executor.toLowerCase() === 'local' ? asText(header.project, 500) : ''
  const turns: SessionTurn[] = []
  for (const line of lines.slice(1)) {
    let row: Record<string, unknown>
    try {
      const parsed = JSON.parse(line) as unknown
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        continue
      }
      row = parsed as Record<string, unknown>
    } catch {
      continue
    }
    const role = asText(row.role, 40)
    const text = typeof row.content === 'string' ? row.content : ''
    if (!text.trim()) continue
    const timeMs = parseKiroCrewStamp(row.ts)
    const meta = asRecord(row.meta)
    if (role === 'user') {
      const human = typeof meta.human === 'boolean' ? meta.human : null
      const relay = meta.relay
      // relaying 的消息不算用户亲口输入；只有显式 human:true 才开启可复制的人机轮次。
      if (
        asText(meta.steerState, 40) === 'retracted' ||
        human === false ||
        (relay !== undefined && relay !== null && relay !== false) ||
        (human === null && text.trim().startsWith('[sent by session '))
      ) {
        continue
      }
      turns.push(
        turnWithTime('user', text, timeMs === null ? undefined : new Date(timeMs).toISOString()),
      )
      continue
    }
    if (role !== 'assistant') continue
    // 助手角色的注入通知、工具/状态行不是回复正文。
    if (asText(meta.kind, 80) !== '' || Object.prototype.hasOwnProperty.call(meta, 'notice')) {
      continue
    }
    turns.push(
      turnWithTime('assistant', text, timeMs === null ? undefined : new Date(timeMs).toISOString()),
    )
  }
  if (turns.length === 0) return null
  const transcript = finalizeTranscript('kirocrew', filePath, mtimeMs, {
    id,
    cwd,
    title: asText(header.title, 500),
    turns,
  })
  const stamps = [
    parseKiroCrewStamp(header.created_at),
    parseKiroCrewStamp(header.updated_at),
    ...turns.map((turn) => (turn.time ? Date.parse(turn.time) : NaN)),
  ].filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
  if (stamps.length > 0) {
    transcript.updatedAt = new Date(Math.max(...stamps)).toISOString()
  }
  return transcript
}

function loadKiroCrewTranscripts(
  env: NodeJS.ProcessEnv,
  rootsOverride: string[] | undefined,
  maxFiles: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const dirs =
    rootsOverride && rootsOverride.length > 0 ? rootsOverride : defaultKiroCrewSessionDirs(env)
  const limit = Math.max(1, Math.floor(maxFiles))
  const found = new Map<string, { id: string; path: string; size: number; mtimeMs: number }>()
  for (const root of dirs) {
    const absRoot = resolve(expandTildePath(root))
    let entries
    try {
      entries = readdirSync(absRoot, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      if (!entry.isFile()) continue
      const id = kiroCrewSessionId(entry.name)
      if (!id) continue
      const full = resolve(join(absRoot, entry.name))
      try {
        const st = statSync(full)
        if (!st.isFile() || st.size <= 0 || st.size > MAX_SESSION_FILE_BYTES) continue
        const existing = found.get(full)
        if (existing && existing.mtimeMs >= st.mtimeMs) continue
        found.set(full, { id, path: full, size: st.size, mtimeMs: st.mtimeMs })
      } catch {
        // 跳过读不到元数据的文件
      }
    }
  }
  const all = [...found.values()].sort((a, b) => b.mtimeMs - a.mtimeMs)
  const selected = all.slice(0, limit)
  const transcripts: LocalTranscript[] = []
  for (const file of selected) {
    try {
      const transcript = parseKiroCrewTranscript(
        readFileSync(file.path, 'utf8'),
        file.path,
        file.id,
        file.mtimeMs,
      )
      if (transcript) transcripts.push(transcript)
    } catch {
      // 单个损坏文件跳过
    }
  }
  return { transcripts, truncated: all.length > selected.length }
}

function loadStepCodeTranscripts(
  env: NodeJS.ProcessEnv,
  rootsOverride: string[] | undefined,
  maxFiles: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const limit = Math.max(1, Math.floor(maxFiles))
  const found = new Map<string, TranscriptFile>()
  const addFile = (full: string): void => {
    if (!full.endsWith('.jsonl')) return
    const path = resolve(full)
    try {
      const st = statSync(path)
      if (!st.isFile() || st.size <= 0 || st.size > MAX_SESSION_FILE_BYTES) return
      const existing = found.get(path)
      if (existing && existing.mtimeMs >= st.mtimeMs) return
      found.set(path, { path, size: st.size, mtimeMs: st.mtimeMs })
    } catch {
      // 跳过读不到元数据的文件
    }
  }
  const scanDir = (root: string, includeSubdirs: boolean): void => {
    const absRoot = resolve(expandTildePath(root))
    let entries
    try {
      entries = readdirSync(absRoot, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const full = join(absRoot, entry.name)
      if (entry.isFile()) {
        addFile(full)
        continue
      }
      if (!includeSubdirs || !entry.isDirectory()) continue
      let children
      try {
        children = readdirSync(full, { withFileTypes: true })
      } catch {
        continue
      }
      for (const child of children) {
        if (child.isFile()) addFile(join(full, child.name))
      }
    }
  }
  const split = (value: string | undefined): string[] =>
    String(value ?? '')
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean)
  const explicitRoots =
    rootsOverride && rootsOverride.length > 0
      ? rootsOverride
      : split(env.MAGPIE_STEPCODE_SESSIONS_DIR)
  if (explicitRoots.length > 0) {
    for (const root of explicitRoots) scanDir(root, true)
  } else {
    scanDir(join(defaultStepCodeAgentDir(env), 'sessions'), true)
    const flat = expandTildePath(String(env.STEP_CODING_AGENT_SESSION_DIR ?? '').trim())
    if (flat && isAbsolute(flat)) scanDir(flat, false)
  }
  const all = [...found.values()].sort((a, b) => b.mtimeMs - a.mtimeMs)
  const selected = all.slice(0, limit)
  const transcripts: LocalTranscript[] = []
  for (const file of selected) {
    try {
      const transcript = parsePiTranscriptLike(
        'stepcode',
        readFileSync(file.path, 'utf8'),
        file.path,
        file.mtimeMs,
      )
      if (transcript.turns.length > 0) transcripts.push(transcript)
    } catch {
      // 单个损坏文件跳过
    }
  }
  return { transcripts, truncated: all.length > selected.length }
}

function loadCindyTranscripts(
  env: NodeJS.ProcessEnv,
  rootsOverride: string[] | undefined,
  maxFiles: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const limit = Math.max(1, Math.floor(maxFiles))
  const found = new Map<string, TranscriptFile>()
  const addFile = (full: string): void => {
    if (!full.endsWith('.jsonl')) return
    const path = resolve(full)
    try {
      const st = statSync(path)
      if (!st.isFile() || st.size <= 0 || st.size > MAX_SESSION_FILE_BYTES) return
      const existing = found.get(path)
      if (existing && existing.mtimeMs >= st.mtimeMs) return
      found.set(path, { path, size: st.size, mtimeMs: st.mtimeMs })
    } catch {
      // 跳过读不到元数据的文件
    }
  }
  const listDirs = (dir: string): string[] => {
    try {
      return readdirSync(dir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => join(dir, entry.name))
    } catch {
      return []
    }
  }
  const listJsonl = (dir: string): void => {
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (entry.isFile()) addFile(join(dir, entry.name))
    }
  }
  const scanSessionRoot = (sessionDir: string): void => {
    const absRoot = resolve(expandTildePath(sessionDir))
    listJsonl(absRoot)
    // Cindy 给 Pi 子代理单独起进程：<pi-agent-home>/runtime/pi-subagent-runs/<父会话>/<运行>/sessions/*.jsonl
    const runsRoot = join(dirname(absRoot), 'runtime', 'pi-subagent-runs')
    for (const parent of listDirs(runsRoot)) {
      for (const run of listDirs(parent)) {
        listJsonl(join(run, 'sessions'))
      }
    }
  }
  const explicitRoots =
    rootsOverride && rootsOverride.length > 0 ? rootsOverride : defaultCindySessionDirs(env)
  for (const root of explicitRoots) scanSessionRoot(root)
  const all = [...found.values()].sort((a, b) => b.mtimeMs - a.mtimeMs)
  const selected = all.slice(0, limit)
  const transcripts: LocalTranscript[] = []
  for (const file of selected) {
    try {
      const transcript = parsePiTranscriptLike(
        'cindy',
        readFileSync(file.path, 'utf8'),
        file.path,
        file.mtimeMs,
      )
      if (transcript.turns.length > 0) transcripts.push(transcript)
    } catch {
      // 单个损坏文件跳过
    }
  }
  return { transcripts, truncated: all.length > selected.length }
}

function openmausbotResultText(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    const parts: string[] = []
    for (const item of value) {
      if (typeof item === 'string') {
        parts.push(item)
        continue
      }
      const block = asRecord(item)
      const type = asText(block.type).toLowerCase()
      if (type === 'text') {
        const text = asText(block.text)
        if (text) parts.push(text)
      } else if (type === 'image') {
        parts.push('[image]')
      }
    }
    return parts.join('\n')
  }
  if (value === null || value === undefined) return ''
  return safeJson(value, 40_000)
}

interface OpenMausBotTask {
  title: string
  cwd: string
}

function readOpenMausBotTasks(dir: string): Record<string, OpenMausBotTask> {
  const out: Record<string, OpenMausBotTask> = {}
  try {
    const raw = readFileSync(join(dir, 'bots.json'), 'utf8')
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return out
    for (const rawBot of parsed) {
      const bot = asRecord(rawBot)
      const tasks = Array.isArray(bot.tasks) ? bot.tasks : []
      for (const rawTask of tasks) {
        const task = asRecord(rawTask)
        const threadId = asText(task.threadId, 300)
        if (!threadId) continue
        out[threadId] = {
          title: asText(task.title, 500),
          cwd: asText(task.cwd, 500),
        }
      }
    }
  } catch {
    // 缺少或损坏的 bots.json 让标题回退首条提问
  }
  return out
}

function readOpenMausBotUsage(dir: string): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  const usageDir = join(dir, 'usage')
  let files: string[] = []
  try {
    files = readdirSync(usageDir)
      .filter((name) => name.endsWith('.jsonl'))
      .sort()
  } catch {
    return out
  }
  for (const name of files) {
    let raw = ''
    try {
      raw = readFileSync(join(usageDir, name), 'utf8')
    } catch {
      continue
    }
    for (const line of raw.split(/\r?\n/)) {
      if (!line.trim()) continue
      const row = parseJsonRecord(line)
      if (!row) continue
      const threadId = asText(row.threadId, 300)
      const at = asText(row.at)
      if (!threadId || !at) continue
      ;(out[threadId] ??= []).push(at)
    }
  }
  return out
}

function loadOpenMausBotTranscripts(
  env: NodeJS.ProcessEnv,
  rootsOverride: string[] | undefined,
  maxSessions: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const override = (rootsOverride ?? [])
    .filter((p) => p.toLowerCase().endsWith('.db') || p.toLowerCase().endsWith('.sqlite'))
    .map((p) => resolve(expandTildePath(p)))
  const dbPaths = override.length > 0 ? override : [resolve(defaultOpenMausBotDbPath(env))]
  const limit = Math.max(1, Math.floor(maxSessions))
  const transcripts: LocalTranscript[] = []
  let truncated = false
  for (const dbPath of [...new Set(dbPaths)]) {
    if (!existsSync(dbPath)) continue
    const opened = openCursorSqliteCopy(dbPath, 'ihui-openmausbot-', 'messages.db', true)
    if (!opened) continue
    try {
      const db = opened.db
      const cols = tableColumns(db, 'messages')
      if (
        !cols.has('thread_id') ||
        !cols.has('at') ||
        !cols.has('role') ||
        !cols.has('kind') ||
        !cols.has('json')
      ) {
        continue
      }
      const dir = dirname(dbPath)
      const tasks = readOpenMausBotTasks(dir)
      const usage = readOpenMausBotUsage(dir)
      const textExpr = cols.has('text') ? "COALESCE(text, '')" : "''"
      const groups = querySqliteRows(
        db,
        `SELECT thread_id, COUNT(*) AS n, MAX(at) AS last,
          SUM(length(CAST(COALESCE(json, '') AS BLOB))) AS size,
          SUM(CASE WHEN role = 'user' AND kind = 'text' THEN 1 ELSE 0 END) AS prompts
        FROM messages GROUP BY thread_id ORDER BY last DESC`,
      )
      const groupsPage = resolveTruncation(groups, limit, 'probed')
      if (groupsPage.truncated) truncated = true
      let dbMtimeMs = Date.now()
      try {
        dbMtimeMs = statSync(dbPath).mtimeMs
      } catch {
        // 使用当前时间兜底
      }
      for (const group of groupsPage.items) {
        const sid = asText(group.thread_id, 300)
        if (!sid) continue
        const useRows = usage[sid] ?? []
        const prompts = Number(group.prompts ?? 0)
        if (prompts === 0 && useRows.length === 0) continue
        const messages = querySqliteRows(
          db,
          `SELECT at, role, kind, ${textExpr} AS text, COALESCE(json, '') AS raw FROM messages WHERE thread_id = ? ORDER BY at, rowid`,
          sid,
        )
        const turns: SessionTurn[] = []
        const stamps: number[] = []
        for (const msgRow of messages) {
          const atMs = Number(msgRow.at ?? 0)
          if (Number.isFinite(atMs) && atMs > 0) stamps.push(atMs)
          const time = catpawMsIso(atMs)
          const role = asText(msgRow.role).toLowerCase()
          const kind = asText(msgRow.kind).toLowerCase()
          const text = asText(msgRow.text)
          if (role === 'user' && kind === 'text') {
            if (text.trim()) turns.push(turnWithTime('user', text, time))
          } else if (role === 'bot' && (kind === 'text' || kind === 'options')) {
            if (text.trim()) turns.push(turnWithTime('assistant', text, time))
          } else if (role === 'bot' && kind === 'activity') {
            const doc = parseJsonRecord(sqliteUtf8(msgRow.raw))
            const tool = asRecord(doc?.tool)
            const name = asText(tool.name, 120)
            const itemId = asText(tool.itemId, 300)
            if (!doc || !name || !itemId) continue
            const summary = asText(tool.summary, 500)
            let input = ''
            if (tool.input !== undefined && tool.input !== null) {
              input = typeof tool.input === 'string' ? tool.input : safeJson(tool.input, 40_000)
            }
            if (!input.trim() || input === 'null') input = summary || name
            turns.push(turnWithTime('tool', `[tool ${name}] ${input}`, time))
            if (tool.output !== undefined && tool.output !== null) {
              const output = openmausbotResultText(tool.output)
              if (output.trim()) {
                turns.push(turnWithTime('tool', `[tool result ${name}] ${output}`, time))
              }
            }
          }
        }
        for (const at of useRows) {
          const parsed = Date.parse(at)
          if (Number.isFinite(parsed)) stamps.push(parsed)
        }
        if (turns.length === 0) continue
        const task = tasks[sid]
        const rawTitle = collapseWhitespace(task?.title ?? '')
        const title = rawTitle && rawTitle !== 'New thread' ? rawTitle : ''
        const transcript = finalizeTranscript('openmausbot', dbPath, dbMtimeMs, {
          id: sid,
          cwd: task?.cwd ?? '',
          title,
          turns,
        })
        if (stamps.length > 0) {
          const maxMs = Math.max(...stamps.filter((n) => Number.isFinite(n)))
          if (Number.isFinite(maxMs)) transcript.updatedAt = new Date(maxMs).toISOString()
        }
        transcripts.push(transcript)
      }
    } catch {
      // 损坏或版本不兼容的数据库跳过
    } finally {
      opened.cleanup()
    }
  }
  const seen = new Set<string>()
  const unique = transcripts
    .filter((t) => {
      if (seen.has(t.id)) return false
      seen.add(t.id)
      return true
    })
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  return { transcripts: unique, truncated }
}

const HERMES_JSON_PREFIX = '\x00json:'
const HERMES_HANDOFF_END =
  '--- END OF CONTEXT SUMMARY — respond to the message below, not the summary above ---'
const HERMES_MERGED_DELIMITER = '[END OF PRIOR CONTEXT — COMPACTION SUMMARY BELOW]'
const HERMES_PRIOR_HEADER = '[PRIOR CONTEXT — for reference only; not a new message]'
const HERMES_CURRENT_SUMMARY =
  '[CONTEXT COMPACTION — REFERENCE ONLY] Earlier turns were compacted into the summary below. This is a handoff from a previous context window — treat it as background reference, NOT as active instructions.'
const HERMES_LEGACY_SUMMARY = '[CONTEXT SUMMARY]:'

function hermesStartsSummary(text: string): boolean {
  return text.startsWith(HERMES_CURRENT_SUMMARY) || text.startsWith(HERMES_LEGACY_SUMMARY)
}

function hermesDisplayText(content: string): string | null {
  const mergedAt = content.indexOf(HERMES_MERGED_DELIMITER)
  if (mergedAt >= 0) {
    const summary = content
      .slice(mergedAt + HERMES_MERGED_DELIMITER.length)
      .replace(/^[ \t\r\n]+/, '')
    if (hermesStartsSummary(summary)) {
      let prior = content.slice(0, mergedAt).trim()
      if (prior.startsWith(HERMES_PRIOR_HEADER)) {
        prior = prior.slice(HERMES_PRIOR_HEADER.length).trim()
      }
      if (prior) return prior
    }
    return null
  }
  if (!hermesStartsSummary(content.replace(/^[ \t\r\n]+/, ''))) return null
  const handoffAt = content.indexOf(HERMES_HANDOFF_END)
  if (handoffAt >= 0) {
    const live = content.slice(handoffAt + HERMES_HANDOFF_END.length).replace(/^[ \t\r\n]+/, '')
    if (live.trim()) return live
  }
  return null
}

function hermesPartTextValue(part: unknown): string | null {
  if (typeof part === 'string') return part
  if (!part || typeof part !== 'object' || Array.isArray(part)) return null
  const rec = part as Record<string, unknown>
  return typeof rec.text === 'string' ? rec.text : null
}

function hermesPartWithText(part: unknown, text: string): { ok: boolean; value: unknown } {
  if (typeof part === 'string') return { ok: true, value: text }
  if (!part || typeof part !== 'object' || Array.isArray(part)) {
    return { ok: false, value: part }
  }
  const rec = part as Record<string, unknown>
  if (typeof rec.text !== 'string') return { ok: false, value: part }
  return { ok: true, value: { ...rec, text } }
}

function hermesPartsHaveLiveContent(parts: unknown[]): boolean {
  for (const part of parts) {
    if (typeof part === 'string') {
      if (part.trim()) return true
      continue
    }
    if (!part || typeof part !== 'object' || Array.isArray(part)) continue
    const rec = part as Record<string, unknown>
    if (typeof rec.text === 'string' && rec.text.trim()) return true
    if (
      rec.type !== undefined &&
      rec.type !== null &&
      rec.type !== '' &&
      rec.type !== 'text' &&
      rec.type !== 'input_text' &&
      rec.type !== 'output_text'
    ) {
      return true
    }
  }
  return false
}

function hermesStripPriorHeader(parts: unknown[]): { parts: unknown[]; found: boolean } {
  for (let i = 0; i < parts.length; i++) {
    const text = hermesPartTextValue(parts[i])
    if (text === null || !text.trim()) continue
    const trimmed = text.replace(/^[ \t\r\n]+/, '')
    if (!trimmed.startsWith(HERMES_PRIOR_HEADER)) continue
    const live = trimmed.slice(HERMES_PRIOR_HEADER.length).replace(/^[ \t\r\n]+/, '')
    if (!live) {
      return { parts: [...parts.slice(0, i), ...parts.slice(i + 1)], found: true }
    }
    const updated = hermesPartWithText(parts[i], live)
    if (updated.ok) {
      const copy = [...parts]
      copy[i] = updated.value
      return { parts: copy, found: true }
    }
    return { parts, found: true }
  }
  return { parts, found: parts.length > 0 }
}

function hermesDisplayParts(parts: unknown[]): unknown[] | null {
  const texts = parts.map((part) => {
    if (typeof part === 'string') return part
    if (!part || typeof part !== 'object' || Array.isArray(part)) return ''
    const rec = part as Record<string, unknown>
    return typeof rec.text === 'string' ? rec.text : ''
  })
  const allText = texts.join('\n')
  const mergedAt = allText.indexOf(HERMES_MERGED_DELIMITER)
  if (mergedAt >= 0) {
    const summary = allText
      .slice(mergedAt + HERMES_MERGED_DELIMITER.length)
      .replace(/^[ \t\r\n]+/, '')
    if (!hermesStartsSummary(summary)) return null
    const out: unknown[] = []
    for (let idx = 0; idx < parts.length; idx++) {
      const at = texts[idx]!.indexOf(HERMES_MERGED_DELIMITER)
      if (at < 0) {
        out.push(parts[idx])
        continue
      }
      const prefix = texts[idx]!.slice(0, at)
      if (prefix.trim()) {
        const updated = hermesPartWithText(parts[idx], prefix)
        if (!updated.ok) return null
        out.push(updated.value)
      }
      break
    }
    const stripped = hermesStripPriorHeader(out)
    if (stripped.found && hermesPartsHaveLiveContent(stripped.parts)) {
      return stripped.parts
    }
    return null
  }
  if (!hermesStartsSummary(allText.replace(/^[ \t\r\n]+/, ''))) return null
  const marker = allText.indexOf(HERMES_HANDOFF_END)
  if (marker < 0) return null
  const out: unknown[] = []
  let consumed = 0
  for (let idx = 0; idx < parts.length; idx++) {
    const text = texts[idx]!
    if (consumed + text.length < marker + HERMES_HANDOFF_END.length) {
      consumed += text.length + 1
      continue
    }
    const start = Math.max(0, marker + HERMES_HANDOFF_END.length - consumed)
    if (start < text.length) {
      const live = text.slice(start).replace(/^[ \t\r\n]+/, '')
      const updated = hermesPartWithText(parts[idx], live)
      if (!updated.ok) return null
      if (live.trim()) out.push(updated.value)
    }
    for (let later = idx + 1; later < parts.length; later++) out.push(parts[later])
    break
  }
  return hermesPartsHaveLiveContent(out) ? out : null
}

function hermesDisplayContent(raw: string, displayKind: string): string {
  if (displayKind && displayKind !== 'hidden') return raw
  if (!raw.startsWith(HERMES_JSON_PREFIX)) {
    return hermesDisplayText(raw) ?? raw
  }
  const encoded = raw.slice(HERMES_JSON_PREFIX.length)
  let parsed: unknown
  try {
    parsed = JSON.parse(encoded)
  } catch {
    return raw
  }
  if (!Array.isArray(parsed)) return raw
  const result = hermesDisplayParts(parsed)
  if (!result) return raw
  return `${HERMES_JSON_PREFIX}${JSON.stringify(result)}`
}

function hermesText(raw: string): string {
  if (!raw.startsWith(HERMES_JSON_PREFIX)) return raw
  const encoded = raw.slice(HERMES_JSON_PREFIX.length)
  try {
    const parsed = JSON.parse(encoded) as unknown
    if (Array.isArray(parsed)) {
      const texts: string[] = []
      for (const item of parsed) {
        const rec = asRecord(item)
        if (rec.type !== 'text') continue
        const text = rec.text
        texts.push(typeof text === 'string' ? text : text == null ? '' : String(text))
      }
      return texts.join('\n')
    }
  } catch {
    // 非 JSON 内容按原文展示
  }
  return encoded
}

function hermesSaidTurns(
  role: 'user' | 'assistant',
  rawContent: string,
  time: string | undefined,
): SessionTurn[] {
  let text = rawContent
  const images: string[] = []
  if (rawContent.startsWith(HERMES_JSON_PREFIX)) {
    const encoded = rawContent.slice(HERMES_JSON_PREFIX.length)
    let parsed: unknown
    let isArray = false
    try {
      parsed = JSON.parse(encoded)
      isArray = Array.isArray(parsed)
    } catch {
      isArray = false
    }
    if (!isArray) return [turnWithTime(role, encoded, time)]
    const words: string[] = []
    for (const item of parsed as unknown[]) {
      if (typeof item === 'string') {
        words.push(item)
        continue
      }
      const rec = asRecord(item)
      const type = asText(rec.type)
      if (type === 'text' || type === 'input_text' || type === 'output_text') {
        words.push(typeof rec.text === 'string' ? rec.text : '')
      } else if (type === 'image_url' || type === 'image' || type === 'input_image') {
        images.push('[image]')
      }
    }
    text = words.join('\n')
  }
  const turns: SessionTurn[] = []
  const live = hermesDisplayText(text)
  if (live !== null) {
    turns.push(turnWithTime(role, text.replace(live, ''), time))
    turns.push(turnWithTime(role, live, time))
  } else {
    turns.push(turnWithTime(role, text, time))
  }
  for (const image of images) turns.push(turnWithTime(role, image, time))
  return turns
}

function hermesPrettyJson(raw: unknown): string {
  if (raw === undefined) return ''
  if (raw === null) return 'null'
  try {
    const compact = JSON.stringify(raw)
    if (!compact) return ''
    if (compact.length > 4000) return compact
    return JSON.stringify(raw, null, 2) ?? compact
  } catch {
    return ''
  }
}

function hermesArguments(raw: unknown): string {
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw) as unknown
      if (raw.length > 4000) return raw
      return JSON.stringify(parsed, null, 2) ?? raw
    } catch {
      return raw
    }
  }
  return hermesPrettyJson(raw)
}

function parseHermesToolCalls(raw: string): Array<{ name: string; args: string }> {
  if (!raw.trim()) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    const out: Array<{ name: string; args: string }> = []
    for (const item of parsed) {
      const fn = asRecord(asRecord(item).function)
      const name = asText(fn.name, 120)
      if (!name) continue
      out.push({ name, args: hermesArguments(fn.arguments) })
    }
    return out
  } catch {
    return []
  }
}

function hermesNullableText(value: unknown): string | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'string') return value
  if (value instanceof Uint8Array) return Buffer.from(value).toString('utf8')
  return String(value)
}

function hermesSecondsToMs(value: unknown): number | undefined {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n) || n <= 0) return undefined
  return Math.floor(n * 1000)
}

function hermesIsoFromSeconds(value: unknown): string | undefined {
  const ms = hermesSecondsToMs(value)
  return ms === undefined ? undefined : new Date(ms).toISOString()
}

interface HermesSessionCandidate {
  dbPath: string
  storeId: string
  sid: string
  idType: string
  title: string
  cwd: string
  maxSeconds: number
  activityMs: number
  dbMtimeMs: number
}

interface HermesPickedMessage {
  role: string
  content: string | null
  tools: string
  toolName: string
  displayKind: string
  at: number
  id: number
}

function buildHermesTranscript(
  db: OpenCodeSqliteDatabase,
  candidate: HermesSessionCandidate,
  msgCols: Set<string>,
): LocalTranscript | null {
  if (!msgCols.has('session_id') || !msgCols.has('role')) return null
  const column = (name: string): string => (msgCols.has(name) ? `CAST(${name} AS BLOB)` : 'NULL')
  let where = 'WHERE session_id = ?'
  if (msgCols.has('active')) {
    where += msgCols.has('compacted')
      ? ' AND (COALESCE(active, 1) != 0 OR COALESCE(compacted, 0) != 0)'
      : ' AND COALESCE(active, 1) != 0'
  }
  const rowIdExpr = msgCols.has('id') ? 'COALESCE(id, rowid)' : 'rowid'
  const rows = querySqliteRows(
    db,
    `SELECT ${column('role')} AS role, ${column('content')} AS content,
      ${column('tool_calls')} AS tool_calls, ${column('tool_call_id')} AS tool_call_id,
      ${column('tool_name')} AS tool_name, ${column('display_kind')} AS display_kind,
      ${column('display_metadata')} AS display_metadata,
      ${msgCols.has('timestamp') ? 'COALESCE(timestamp, 0)' : '0'} AS at,
      ${msgCols.has('active') ? 'COALESCE(active, 1)' : '1'} AS active,
      ${rowIdExpr} AS row_id
    FROM messages ${where} ORDER BY ${rowIdExpr}`,
    candidate.sid,
  )
  const picked: Array<{ msg: HermesPickedMessage; active: number }> = []
  const seen = new Map<string, number>()
  for (const row of rows) {
    const metaRaw = hermesNullableText(row.display_metadata)
    if (metaRaw) {
      const meta = parseJsonRecord(metaRaw)
      if (meta && meta.model_only) continue
    }
    const rawRole = hermesNullableText(row.role)
    const rawContent = hermesNullableText(row.content)
    const rawTools = hermesNullableText(row.tool_calls)
    const rawToolID = hermesNullableText(row.tool_call_id)
    const rawToolName = hermesNullableText(row.tool_name)
    const rawDisplayKind = hermesNullableText(row.display_kind)
    const role = rawRole ?? ''
    const displayKind = rawDisplayKind ?? ''
    const atNumber = Number(row.at ?? 0)
    const at = Number.isFinite(atNumber) ? atNumber : 0
    const activeNumber = Number(row.active ?? 1)
    const active = Number.isFinite(activeNumber) ? activeNumber : 1
    const idNumber = Number(row.row_id ?? 0)
    const id = Number.isFinite(idNumber) ? idNumber : 0
    const keyContent =
      role === 'user' && rawContent !== null
        ? hermesDisplayContent(rawContent, displayKind)
        : rawContent
    const key = JSON.stringify([rawRole, keyContent, rawTools, rawToolID, rawToolName, at])
    const msg: HermesPickedMessage = {
      role,
      content: rawContent,
      tools: rawTools ?? '',
      toolName: rawToolName ?? '',
      displayKind,
      at,
      id,
    }
    const existingIndex = seen.get(key)
    if (existingIndex !== undefined) {
      const current = picked[existingIndex]!
      if (active > current.active || (active === current.active && id > current.msg.id)) {
        picked[existingIndex] = { msg, active }
      }
    } else {
      seen.set(key, picked.length)
      picked.push({ msg, active })
    }
  }
  const turns: SessionTurn[] = []
  let fallbackTitle = ''
  let maxSeconds = candidate.maxSeconds
  for (const rep of picked) {
    const msg = rep.msg
    if (Number.isFinite(msg.at) && msg.at > 0) {
      maxSeconds = Math.max(maxSeconds, msg.at)
    }
    if (!fallbackTitle && msg.role === 'user') {
      fallbackTitle = hermesText(msg.content ?? '').trim()
    }
    if (msg.displayKind === 'hidden') continue
    const time = hermesIsoFromSeconds(msg.at)
    const content = msg.content ?? ''
    if (msg.role === 'user') {
      turns.push(...hermesSaidTurns('user', content, time))
    } else if (msg.role === 'assistant') {
      turns.push(...hermesSaidTurns('assistant', content, time))
      for (const call of parseHermesToolCalls(msg.tools)) {
        turns.push(
          turnWithTime('tool', `[tool ${call.name}]${call.args ? ` ${call.args}` : ''}`, time),
        )
      }
    } else if (msg.role === 'tool') {
      const output = hermesText(content)
      const label = msg.toolName ? `tool result ${msg.toolName}` : 'tool result'
      turns.push(turnWithTime('tool', `[${label}]${output ? ` ${output}` : ''}`, time))
    }
  }
  if (turns.length === 0) return null
  const transcript = finalizeTranscript('hermes', candidate.dbPath, candidate.dbMtimeMs, {
    id: `${candidate.storeId}-${candidate.sid}`,
    cwd: candidate.cwd,
    title: candidate.title.trim() ? candidate.title : fallbackTitle,
    turns,
  })
  const activityMs = hermesSecondsToMs(maxSeconds) ?? candidate.dbMtimeMs
  if (activityMs > 0) transcript.updatedAt = new Date(activityMs).toISOString()
  return transcript
}

function loadHermesTranscripts(
  env: NodeJS.ProcessEnv,
  rootsOverride: string[] | undefined,
  maxFiles: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const override = (rootsOverride ?? [])
    .map((item) => resolve(expandTildePath(item)))
    .flatMap((item) => {
      const lower = item.toLowerCase()
      if (lower.endsWith('.db') || lower.endsWith('.sqlite')) return [item]
      return [join(item, 'state.db')]
    })
  const dbPaths = (override.length > 0 ? override : defaultHermesSessionDirs(env)).map(
    canonicalHermesPath,
  )
  const uniquePaths = [...new Set(dbPaths)]
  const limit = Math.max(1, Math.floor(maxFiles))
  const opened: Array<{ cleanup: () => void }> = []
  const dbState = new Map<
    string,
    { db: OpenCodeSqliteDatabase; dbMtimeMs: number; msgCols: Set<string> }
  >()
  const candidates: HermesSessionCandidate[] = []
  let truncated = false
  try {
    for (const dbPath of uniquePaths) {
      if (!existsSync(dbPath)) continue
      const handle = openCursorSqliteCopy(dbPath, 'ihui-hermes-', 'state.db', true)
      if (!handle) continue
      opened.push(handle)
      let dbMtimeMs = Date.now()
      try {
        dbMtimeMs = statSync(dbPath).mtimeMs
      } catch {
        // 使用当前时间兜底
      }
      const sessionsCols = tableColumns(handle.db, 'sessions')
      if (!sessionsCols.has('id')) continue
      const msgCols = tableColumns(handle.db, 'messages')
      dbState.set(dbPath, { db: handle.db, dbMtimeMs, msgCols })
      const usageCols = tableColumns(handle.db, 'session_model_usage')
      const sessionExpr = (name: string, fallback: string): string =>
        sessionsCols.has(name)
          ? `COALESCE(sessions.${name}, ${fallback}) AS ${name}`
          : `${fallback} AS ${name}`
      let messageLastExpr = '0 AS message_last'
      let usageLastExpr = '0 AS usage_last'
      let joins = ''
      if (msgCols.has('session_id') && msgCols.has('timestamp')) {
        messageLastExpr = 'COALESCE(ml.last, 0) AS message_last'
        joins +=
          ' LEFT JOIN (SELECT session_id, MAX(timestamp) AS last FROM messages GROUP BY session_id) ml ON ml.session_id = sessions.id'
      }
      if (usageCols.has('session_id') && usageCols.has('last_seen')) {
        usageLastExpr = 'COALESCE(ul.last, 0) AS usage_last'
        joins +=
          ' LEFT JOIN (SELECT session_id, MAX(last_seen) AS last FROM session_model_usage GROUP BY session_id) ul ON ul.session_id = sessions.id'
      }
      const rows = querySqliteRows(
        handle.db,
        `SELECT sessions.id AS sid, typeof(sessions.id) AS id_type,
          ${sessionExpr('title', "''")}, ${sessionExpr('cwd', "''")},
          ${sessionExpr('started_at', '0')}, ${sessionExpr('ended_at', '0')},
          ${sessionExpr('last_activity_at', '0')},
          ${messageLastExpr}, ${usageLastExpr}
        FROM sessions${joins}`,
      )
      const storeId = hermesStoreId(dbPath)
      const bySession = new Map<string, HermesSessionCandidate>()
      for (const row of rows) {
        const sid = hermesNullableText(row.sid) ?? ''
        if (!sid) continue
        const idType = asText(row.id_type)
        const started = Number(row.started_at ?? 0)
        const ended = Number(row.ended_at ?? 0)
        const lastActivity = Number(row.last_activity_at ?? 0)
        const messageLast = Number(row.message_last ?? 0)
        const usageLast = Number(row.usage_last ?? 0)
        const seconds = [
          Number.isFinite(started) ? started : 0,
          Number.isFinite(ended) ? ended : 0,
          Number.isFinite(lastActivity) ? lastActivity : 0,
          Number.isFinite(messageLast) ? messageLast : 0,
          Number.isFinite(usageLast) ? usageLast : 0,
        ]
        const maxSeconds = Math.max(...seconds.filter((n) => n > 0), 0)
        const existing = bySession.get(sid)
        if (!existing) {
          const activityMs = hermesSecondsToMs(maxSeconds) ?? dbMtimeMs
          bySession.set(sid, {
            dbPath,
            storeId,
            sid,
            idType,
            title: hermesNullableText(row.title) ?? '',
            cwd: hermesNullableText(row.cwd) ?? '',
            maxSeconds,
            activityMs,
            dbMtimeMs,
          })
        } else {
          existing.maxSeconds = Math.max(existing.maxSeconds, maxSeconds)
          existing.activityMs = hermesSecondsToMs(existing.maxSeconds) ?? dbMtimeMs
          if (idType === 'text' && existing.idType !== 'text') {
            existing.idType = idType
            existing.title = hermesNullableText(row.title) ?? ''
            existing.cwd = hermesNullableText(row.cwd) ?? ''
          }
        }
      }
      for (const candidate of bySession.values()) candidates.push(candidate)
    }
    candidates.sort((a, b) => b.activityMs - a.activityMs)
    const candidatesPage = resolveTruncation(candidates, limit, 'probed')
    if (candidatesPage.truncated) truncated = true
    const transcripts: LocalTranscript[] = []
    for (const candidate of candidatesPage.items) {
      const state = dbState.get(candidate.dbPath)
      if (!state) continue
      try {
        const transcript = buildHermesTranscript(state.db, candidate, state.msgCols)
        if (transcript) transcripts.push(transcript)
      } catch {
        // 损坏或版本不兼容的会话跳过
      }
    }
    transcripts.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    return { transcripts, truncated }
  } finally {
    for (const handle of opened) handle.cleanup()
  }
}

interface AgySummaryRow {
  title: string
  preview: string
  cwd: string
  parent: string
  lastMs: number
}

function agyText(value: unknown): string {
  if (typeof value === 'string') return value
  if (value instanceof Uint8Array) return Buffer.from(value).toString('utf8')
  return ''
}

function agyTimestamp(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value < 1e11 ? Math.round(value * 1000) : Math.round(value)
  }
  if (value instanceof Date) return value.getTime()
  if (value instanceof Uint8Array) return agyTimestamp(Buffer.from(value).toString('utf8'))
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!raw) return 0
  const match = raw.match(
    /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:?\d{2})?$/,
  )
  if (match) {
    const frac = (match[3] ?? '').slice(0, 3).padEnd(3, '0')
    let zone = match[4] ?? 'Z'
    if (/^[+-]\d{4}$/.test(zone)) zone = `${zone.slice(0, 3)}:${zone.slice(3)}`
    const parsed = Date.parse(`${match[1]}T${match[2]}.${frac}${zone}`)
    if (Number.isFinite(parsed)) return parsed
  }
  const parsed = Date.parse(raw)
  return Number.isFinite(parsed) ? parsed : 0
}

function agyFolder(uri: string): string {
  let parsed: URL
  try {
    parsed = new URL(uri)
  } catch {
    return ''
  }
  if (parsed.protocol !== 'file:' || !parsed.pathname) return ''
  let pathname = parsed.pathname
  try {
    pathname = decodeURIComponent(pathname)
  } catch {
    // 保留原始路径
  }
  if (!pathname) return ''
  if (process.platform !== 'win32') {
    if (parsed.hostname && parsed.hostname !== 'localhost') return ''
    return pathname
  }
  if (parsed.hostname && parsed.hostname !== 'localhost') {
    return `\\\\${parsed.hostname}${pathname.replace(/\//g, '\\')}`
  }
  if (/^\/[A-Za-z]:/.test(pathname)) {
    pathname = pathname[1]!.toUpperCase() + pathname.slice(2)
  }
  return pathname.replace(/\//g, '\\')
}

function readAgySummaries(dbPath: string): Map<string, AgySummaryRow> {
  const out = new Map<string, AgySummaryRow>()
  if (!existsSync(dbPath)) return out
  const handle = openCursorSqliteCopy(
    dbPath,
    'ihui-agy-summary-',
    'conversation_summaries.db',
    true,
  )
  if (!handle) return out
  try {
    const cols = tableColumns(handle.db, 'conversation_summaries')
    if (!cols.has('conversation_id')) return out
    const select = [
      'conversation_id AS id',
      cols.has('title') ? 'title AS title' : "'' AS title",
      cols.has('preview') ? 'preview AS preview' : "'' AS preview",
      cols.has('workspace_uris') ? 'workspace_uris AS workspace_uris' : "'' AS workspace_uris",
      cols.has('last_modified_time')
        ? 'last_modified_time AS last_modified_time'
        : '0 AS last_modified_time',
      cols.has('parent_conversation_id')
        ? 'parent_conversation_id AS parent_id'
        : "'' AS parent_id",
    ]
    const rows = querySqliteRows(
      handle.db,
      `SELECT ${select.join(', ')} FROM conversation_summaries`,
    )
    for (const row of rows) {
      const id = agyText(row.id).trim()
      if (!id) continue
      let cwd = ''
      const urisRaw = agyText(row.workspace_uris)
      if (urisRaw) {
        try {
          const uris = JSON.parse(urisRaw) as unknown
          if (Array.isArray(uris)) {
            for (const item of uris) {
              if (typeof item !== 'string') continue
              const folder = agyFolder(item)
              if (folder) {
                cwd = folder
                break
              }
            }
          }
        } catch {
          // 工作目录列表损坏时只保留标题与时间
        }
      }
      out.set(id, {
        title: agyText(row.title).trim(),
        preview: agyText(row.preview).trim(),
        cwd,
        parent: agyText(row.parent_id).trim(),
        lastMs: agyTimestamp(row.last_modified_time),
      })
    }
    return out
  } finally {
    handle.cleanup()
  }
}

interface AgyStep {
  atMs: number
  source: string
  type: string
  content: string
  toolCalls: Array<{ name: string; args: string }>
}

function agyRequest(content: string): string {
  const start = content.indexOf('<USER_REQUEST>')
  if (start < 0) return content.trim()
  const rest = content.slice(start + '<USER_REQUEST>'.length)
  const end = rest.indexOf('</USER_REQUEST>')
  return (end >= 0 ? rest.slice(0, end) : rest).trim()
}

function parseAgyTranscriptFile(transcriptPath: string): {
  turns: SessionTurn[]
  lastMs: number
} {
  const steps = new Map<number, AgyStep>()
  let text = ''
  try {
    const st = statSync(transcriptPath)
    if (!st.isFile() || st.size <= 0 || st.size > MAX_SESSION_FILE_BYTES) {
      return { turns: [], lastMs: 0 }
    }
    text = readFileSync(transcriptPath, 'utf8')
  } catch {
    return { turns: [], lastMs: 0 }
  }
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed) continue
    let parsed: unknown
    try {
      parsed = JSON.parse(trimmed)
    } catch {
      continue
    }
    const rec = asRecord(parsed)
    const stepIndex =
      typeof rec.step_index === 'number'
        ? rec.step_index
        : typeof rec.step_index === 'string'
          ? Number(rec.step_index)
          : NaN
    if (!Number.isFinite(stepIndex)) continue
    if (typeof rec.created_at !== 'string') continue
    const atMs = agyTimestamp(rec.created_at)
    if (!atMs) continue
    const toolCalls: Array<{ name: string; args: string }> = []
    if (Array.isArray(rec.tool_calls)) {
      for (const item of rec.tool_calls) {
        const call = asRecord(item)
        const name = asText(call.name, 120)
        if (!name) continue
        let args = ''
        if (typeof call.args === 'string') args = call.args.trim()
        else if (call.args !== undefined) args = safeJson(call.args)
        toolCalls.push({ name, args })
      }
    }
    // Map 的 set 会保留首次插入位置并覆盖同一步的新内容，对应上游按 step_index 去重。
    steps.set(stepIndex, {
      atMs,
      source: asText(rec.source),
      type: asText(rec.type),
      content: typeof rec.content === 'string' ? rec.content : '',
      toolCalls,
    })
  }
  const turns: SessionTurn[] = []
  let lastMs = 0
  for (const step of steps.values()) {
    lastMs = Math.max(lastMs, step.atMs)
    const time = new Date(step.atMs).toISOString()
    if (step.source === 'USER_EXPLICIT' && step.type === 'USER_INPUT') {
      const request = agyRequest(step.content)
      if (request) turns.push({ role: 'user', text: request, time })
      continue
    }
    if (step.source === 'MODEL' && step.type === 'PLANNER_RESPONSE') {
      if (step.content.trim()) turns.push({ role: 'assistant', text: step.content.trim(), time })
      for (const call of step.toolCalls) {
        turns.push({
          role: 'tool',
          text: `[tool ${call.name}]${call.args ? ` ${call.args}` : ''}`,
          time,
        })
      }
      continue
    }
    if (step.source === 'MODEL' && step.content.trim()) {
      let result = step.content
      for (const header of ['Created At:', 'Completed At:']) {
        if (result.startsWith(header)) {
          const nl = result.indexOf('\n')
          result = nl >= 0 ? result.slice(nl + 1) : ''
        }
      }
      result = result.trim()
      if (result) turns.push({ role: 'tool', text: `[tool result] ${result}`, time })
    }
  }
  return { turns, lastMs }
}

function agyHasListedParent(
  id: string,
  rows: Map<string, AgySummaryRow>,
  listed: Set<string>,
): boolean {
  let current = id
  const visited = new Set<string>([id])
  for (let n = 0; n < 64; n++) {
    const parent = (rows.get(current)?.parent ?? '').trim()
    if (!parent || !listed.has(parent)) return current !== id
    if (visited.has(parent)) return false
    visited.add(parent)
    current = parent
  }
  return false
}

function agyMaxMtime(paths: string[], base: number): number {
  let value = base
  for (const path of paths) {
    try {
      const st = statSync(path)
      if (st.mtimeMs > value) value = st.mtimeMs
    } catch {
      // 关联数据库或 WAL 不存在时忽略
    }
  }
  return value
}

function loadAgyTranscripts(
  env: NodeJS.ProcessEnv,
  rootsOverride: string[] | undefined,
  maxFiles: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const limit = Math.max(1, Math.floor(maxFiles))
  const dirs =
    rootsOverride && rootsOverride.length > 0
      ? rootsOverride.map((item) => resolve(expandTildePath(item)))
      : defaultAgyDataDirs(env)
  const candidates = new Map<
    string,
    { id: string; transcriptPath: string; mtimeMs: number; summary?: AgySummaryRow }
  >()
  for (const dir of dirs) {
    if (!existsSync(dir)) continue
    const rows = readAgySummaries(join(dir, 'conversation_summaries.db'))
    const brain = join(dir, 'brain')
    let entries: import('node:fs').Dirent[] = []
    try {
      entries = readdirSync(brain, { withFileTypes: true })
    } catch {
      continue
    }
    const found: Array<{ id: string; transcriptPath: string; mtimeMs: number }> = []
    const transcriptIds = new Set<string>()
    for (const entry of entries) {
      let isDir = entry.isDirectory()
      if (!isDir && entry.isSymbolicLink()) {
        try {
          isDir = statSync(join(brain, entry.name)).isDirectory()
        } catch {
          isDir = false
        }
      }
      if (!isDir) continue
      const id = entry.name
      const transcriptPath = join(brain, id, '.system_generated', 'logs', 'transcript_full.jsonl')
      let st
      try {
        st = statSync(transcriptPath)
      } catch {
        continue
      }
      if (!st.isFile() || st.size <= 0 || st.size > MAX_SESSION_FILE_BYTES) continue
      const dbPath = join(dir, 'conversations', `${id}.db`)
      found.push({
        id,
        transcriptPath,
        mtimeMs: agyMaxMtime([dbPath, `${dbPath}-wal`], st.mtimeMs),
      })
      transcriptIds.add(id)
    }
    const listed = new Set(transcriptIds)
    for (const rowId of rows.keys()) {
      if (!/^[0-9A-Za-z_-]+$/.test(rowId)) continue
      if (existsSync(join(dir, 'conversations', `${rowId}.db`))) listed.add(rowId)
    }
    for (const item of found) {
      if (agyHasListedParent(item.id, rows, listed)) continue
      const existing = candidates.get(item.id)
      if (existing && existing.mtimeMs >= item.mtimeMs) continue
      candidates.set(item.id, {
        ...item,
        summary: rows.get(item.id),
      })
    }
  }
  const ordered = [...candidates.values()].sort((a, b) => b.mtimeMs - a.mtimeMs)
  const orderedPage = resolveTruncation(ordered, limit, 'probed')
  const truncated = orderedPage.truncated
  const transcripts: LocalTranscript[] = []
  for (const candidate of orderedPage.items) {
    const parsed = parseAgyTranscriptFile(candidate.transcriptPath)
    if (parsed.turns.length === 0) continue
    const summary = candidate.summary
    const transcript = finalizeTranscript('agy', candidate.transcriptPath, candidate.mtimeMs, {
      id: candidate.id,
      cwd: summary?.cwd ?? '',
      title: summary?.title || summary?.preview || '',
      turns: parsed.turns,
    })
    const latestMs = Math.max(
      parsed.lastMs,
      summary?.lastMs ?? 0,
      transcript.turns
        .map((turn) => (turn.time ? Date.parse(turn.time) : NaN))
        .filter(Number.isFinite)
        .reduce((a, b) => Math.max(a, b), 0),
    )
    if (latestMs > 0) transcript.updatedAt = new Date(latestMs).toISOString()
    transcripts.push(transcript)
  }
  transcripts.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  return { transcripts, truncated }
}

function loadAntigravityTranscripts(
  env: NodeJS.ProcessEnv,
  rootsOverride: string[] | undefined,
  maxFiles: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const limit = Math.max(1, Math.floor(maxFiles))
  const dirs: Array<{ dir: string; insiders: boolean }> =
    rootsOverride && rootsOverride.length > 0
      ? rootsOverride.map((item) => {
          const dir = resolve(expandTildePath(item))
          return { dir, insiders: basename(dir).toLowerCase().includes('insiders') }
        })
      : defaultAntigravityDataDirs(env)
  const safeId = /^[0-9A-Za-z_-]+$/
  const candidates = new Map<
    string,
    { id: string; transcriptPath: string; mtimeMs: number; summary?: AgySummaryRow }
  >()
  for (const { dir, insiders } of dirs) {
    if (!existsSync(dir)) continue
    const summaries = readAgySummaries(join(dir, 'conversation_summaries.db'))
    const conversations = join(dir, 'conversations')
    let entries: import('node:fs').Dirent[] = []
    try {
      entries = readdirSync(conversations, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      let isFile = entry.isFile()
      if (!isFile && entry.isSymbolicLink()) {
        try {
          isFile = statSync(join(conversations, entry.name)).isFile()
        } catch {
          isFile = false
        }
      }
      if (!isFile) continue
      if (!entry.name.endsWith('.db')) continue
      const id = entry.name.slice(0, -3)
      if (!safeId.test(id)) continue
      const transcriptPath = join(
        dir,
        'brain',
        id,
        '.system_generated',
        'logs',
        'transcript_full.jsonl',
      )
      let st
      let dbStat
      try {
        st = statSync(transcriptPath)
        dbStat = statSync(join(conversations, entry.name))
      } catch {
        continue
      }
      if (!st.isFile() || st.size <= 0 || st.size > MAX_SESSION_FILE_BYTES) continue
      const dbPath = join(conversations, entry.name)
      const mtimeMs = agyMaxMtime([dbPath, `${dbPath}-wal`], Math.max(st.mtimeMs, dbStat.mtimeMs))
      const rawId = insiders ? `insiders-${id}` : id
      candidates.set(rawId, {
        id: rawId,
        transcriptPath,
        mtimeMs,
        summary: summaries.get(id),
      })
    }
  }
  const ordered = [...candidates.values()].sort((a, b) => b.mtimeMs - a.mtimeMs)
  const orderedPage = resolveTruncation(ordered, limit, 'probed')
  const truncated = orderedPage.truncated
  const transcripts: LocalTranscript[] = []
  for (const candidate of orderedPage.items) {
    const parsed = parseAgyTranscriptFile(candidate.transcriptPath)
    if (parsed.turns.length === 0) continue
    const summary = candidate.summary
    const transcript = finalizeTranscript(
      'antigravity',
      candidate.transcriptPath,
      candidate.mtimeMs,
      {
        id: candidate.id,
        cwd: summary?.cwd ?? '',
        title: summary?.title || summary?.preview || '',
        turns: parsed.turns,
      },
    )
    const latestMs = Math.max(
      parsed.lastMs,
      summary?.lastMs ?? 0,
      transcript.turns
        .map((turn) => (turn.time ? Date.parse(turn.time) : NaN))
        .filter(Number.isFinite)
        .reduce((a, b) => Math.max(a, b), 0),
    )
    if (latestMs > 0) transcript.updatedAt = new Date(latestMs).toISOString()
    transcripts.push(transcript)
  }
  transcripts.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  return { transcripts, truncated }
}

const DIM_RUNTIME_MARKERS = [
  'dim-agent-approval',
  'dim-agent-approval-ended',
  'dim-agent-message',
  'dim-agent-report',
  'dim-branch-ended',
  'dim-branch-idle',
  'dim-branch-line',
  'dim-branch-lines',
  'dim-branch-message',
  'dim-branch-parent',
  'dim-digest',
  'dim-event',
  'dim-event-guide',
  'dim-goal',
  'dim-hooks',
  'dim-notification',
  'dim-rule',
  'dim-scheduler',
  'dim-shell-input',
  'dim-skill',
  'dim-state',
  'dim-summary',
  'dim-workflow',
]

function dimIsRuntimeText(text: string): boolean {
  if (!text.startsWith('<')) return false
  const open = text.slice(1)
  for (const marker of DIM_RUNTIME_MARKERS) {
    if (!open.startsWith(marker)) continue
    const rest = open.slice(marker.length)
    if (rest && (rest[0] === '>' || /\s/.test(rest[0]!))) return true
  }
  return false
}

function dimPromptText(data: Record<string, unknown>): string {
  if (data.user === undefined || data.user === null) {
    return typeof data.text === 'string' ? data.text : ''
  }
  const user = asRecord(data.user)
  const content = Array.isArray(user.content) ? user.content : []
  const parts: string[] = []
  let index = 0
  for (const rawBlock of content) {
    const block = asRecord(rawBlock)
    const text = typeof block.text === 'string' ? block.text : ''
    if (block.type === 'text' && (index === 0 || !dimIsRuntimeText(text))) {
      parts.push(text)
    }
    index += 1
  }
  return parts.join('\n')
}

function dimPromptOf(data: Record<string, unknown>): { text: string; ok: boolean } {
  if ((data.user === undefined || data.user === null) && data.text === undefined) {
    return { text: '', ok: false }
  }
  return { text: dimPromptText(data), ok: true }
}

function dimEventList(body: string): Record<string, unknown>[] {
  const doc = parseJsonRecord(body)
  if (!doc) return []
  if (asText(doc.encoding) === 'output') {
    const records = Array.isArray(doc.records) ? doc.records : []
    const events: Record<string, unknown>[] = []
    for (const rawRecord of records) {
      const event = asRecord(asRecord(rawRecord).event)
      if (Object.keys(event).length > 0) events.push(event)
    }
    return events
  }
  const event = asRecord(asRecord(doc.record).event)
  return Object.keys(event).length > 0 ? [event] : []
}

function dimToolInputText(input: unknown): string {
  if (input === undefined || input === null) return ''
  if (typeof input === 'string') return input.trim()
  try {
    const compact = JSON.stringify(input)
    if (!compact) return ''
    if (compact.length > 4000) return compact
    return JSON.stringify(input, null, 2)
  } catch {
    return ''
  }
}

function dimTranscriptTurns(db: OpenCodeSqliteDatabase, sessionId: string): SessionTurn[] {
  const rows = querySqliteRows(
    db,
    `SELECT kind, body FROM timeline_events
     WHERE session_id = ? AND branch_id = 'main'
       AND kind IN ('input/message', 'step/text', 'step/thinking', 'step/tool-call', 'step/tool-completed', 'step/tool-result')
     ORDER BY sequence`,
    sessionId,
  )
  const turns: SessionTurn[] = []
  const names = new Map<string, string>()
  const answered = new Set<string>()
  let said = ''
  let saidReq = ''
  let saidTime: string | undefined
  const flush = (): void => {
    if (said.trim()) turns.push(turnWithTime('assistant', said, saidTime))
    said = ''
    saidReq = ''
    saidTime = undefined
  }
  const addResult = (rawCallId: unknown, result: unknown, time: string | undefined): void => {
    const callId = asText(rawCallId, 300)
    if (!callId || answered.has(callId)) return
    answered.add(callId)
    let out = ''
    if (result !== null && typeof result === 'object' && !Array.isArray(result)) {
      const record = asRecord(result)
      if ('content' in record) out = catpawResultText(record.content)
      else out = catpawResultText(result)
    } else {
      out = catpawResultText(result)
    }
    if (!out.trim()) return
    const name = names.get(callId) || 'tool'
    turns.push(turnWithTime('tool', `[tool result ${name}] ${out.trim()}`, time))
  }
  for (const row of rows) {
    const body = sqliteUtf8(row.body)
    if (!body) continue
    for (const event of dimEventList(body)) {
      if (event.parent_call_id !== undefined && event.parent_call_id !== null) continue
      const kind = asText(row.kind, 80)
      const time = catpawMsIso(Number(event.create_at ?? 0))
      const data = asRecord(event.data)
      if (kind === 'step/text') {
        const req = asText(data.request_id, 200)
        if (req !== saidReq) {
          flush()
          saidReq = req
        }
        const delta = typeof data.delta === 'string' ? data.delta : ''
        said += delta
        if (!saidTime) saidTime = time
        continue
      }
      if (kind === 'step/thinking') {
        flush()
        continue
      }
      flush()
      if (kind === 'input/message') {
        const prompt = dimPromptOf(data)
        if (prompt.ok && prompt.text.trim()) {
          turns.push(turnWithTime('user', prompt.text, time))
        }
        continue
      }
      if (kind === 'step/tool-call') {
        const calls = Array.isArray(data.calls) ? data.calls : []
        for (const rawCall of calls) {
          const call = asRecord(rawCall)
          const name = asText(call.name, 120) || 'tool'
          const callId = asText(call.id, 300)
          if (callId) names.set(callId, name)
          const input = dimToolInputText(call.input)
          const shown = input.trim() && input !== '{}' ? input : name
          turns.push(turnWithTime('tool', `[tool ${name}] ${shown}`, time))
        }
        continue
      }
      if (kind === 'step/tool-completed') {
        addResult(data.call_id, data.result, time)
        continue
      }
      if (kind === 'step/tool-result') {
        const results = Array.isArray(data.results) ? data.results : []
        for (const rawResult of results) {
          const item = asRecord(rawResult)
          addResult(item.call_id, item.result, time)
        }
      }
    }
  }
  flush()
  return turns
}

function dimFirstOwnPrompt(db: OpenCodeSqliteDatabase, sessionId: string): string {
  const rows = querySqliteRows(
    db,
    `SELECT body FROM timeline_events
     WHERE session_id = ? AND branch_id = 'main' AND kind = 'input/message'
       AND sequence > COALESCE((
         SELECT MAX(sequence) FROM timeline_events
         WHERE session_id = ? AND branch_id = 'main' AND kind = 'session/forked'
       ), 0)
     ORDER BY sequence`,
    sessionId,
    sessionId,
  )
  for (const row of rows) {
    const body = sqliteUtf8(row.body)
    if (!body) continue
    for (const event of dimEventList(body)) {
      const prompt = dimPromptOf(asRecord(event.data))
      if (prompt.ok && prompt.text.trim()) return prompt.text
    }
  }
  return ''
}

const DIM_REQUIRED_COLUMNS: Record<string, string[]> = {
  agent_sessions: ['session_id', 'config', 'created_at_ms', 'leader_session_id'],
  session_metadata: ['session_id', 'title'],
  session_catalog: ['session_id', 'updated_at_ms', 'preview', 'cwd'],
  timeline_events: ['session_id', 'branch_id', 'sequence', 'last_sequence', 'kind', 'body'],
  timeline_branches: ['session_id', 'branch_id', 'sequence'],
}

function loadDimTranscripts(
  env: NodeJS.ProcessEnv,
  rootsOverride: string[] | undefined,
  maxFiles: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const limit = Math.max(1, Math.floor(maxFiles))
  const override = (rootsOverride ?? [])
    .map((item) => resolve(expandTildePath(item)))
    .filter(Boolean)
  const dbPaths = override.length > 0 ? override : defaultDimSessionDirs(env)
  const transcripts: LocalTranscript[] = []
  let truncated = false
  for (const dbPath of [...new Set(dbPaths)]) {
    if (!existsSync(dbPath)) continue
    const opened = openCursorSqliteCopy(dbPath, 'ihui-dim-', 'dimcode.sqlite', true)
    if (!opened) continue
    try {
      const db = opened.db
      let schemaOk = true
      for (const [table, required] of Object.entries(DIM_REQUIRED_COLUMNS)) {
        const cols = tableColumns(db, table)
        if (required.some((name) => !cols.has(name))) {
          schemaOk = false
          break
        }
      }
      if (!schemaOk) continue
      const rows = querySqliteRows(
        db,
        `SELECT s.session_id AS sid, COALESCE(s.created_at_ms, 0) AS created,
           COALESCE(m.title, '') AS title, COALESCE(k.cwd, '') AS cwd,
           COALESCE(k.preview, '') AS preview, COALESCE(k.updated_at_ms, 0) AS updated
         FROM agent_sessions s
         LEFT JOIN session_metadata m ON m.session_id = s.session_id
         LEFT JOIN session_catalog k ON k.session_id = s.session_id
         WHERE COALESCE(s.leader_session_id, '') = ''
           AND EXISTS (
             SELECT 1 FROM timeline_events e
             WHERE e.session_id = s.session_id AND e.kind = 'input/message'
               AND json_valid(e.body)
               AND (
                 json_extract(e.body, '$.record.event.data.user') IS NOT NULL
                 OR json_extract(e.body, '$.record.event.data.text') IS NOT NULL
               )
           )
         ORDER BY MAX(COALESCE(k.updated_at_ms, 0), COALESCE(s.created_at_ms, 0)) DESC, s.session_id
         LIMIT ${limit + 1}`,
      )
      const rowsPage = resolveTruncation(rows, limit, 'probed')
      if (rowsPage.truncated) truncated = true
      let dbMtimeMs = Date.now()
      try {
        dbMtimeMs = statSync(dbPath).mtimeMs
      } catch {
        // 使用当前时间兜底
      }
      for (const row of rowsPage.items) {
        const sid = asText(row.sid, 300)
        if (!sid) continue
        const turns = dimTranscriptTurns(db, sid)
        if (turns.length === 0) continue
        const transcript = finalizeTranscript('dim', dbPath, dbMtimeMs, {
          id: sid,
          cwd: asText(row.cwd, 500),
          title:
            collapseWhitespace(asText(row.title, 500)) ||
            collapseWhitespace(asText(row.preview, 500)) ||
            collapseWhitespace(dimFirstOwnPrompt(db, sid)),
          turns,
        })
        const stamps: number[] = []
        for (const value of [row.updated, row.created]) {
          const ms = Number(value ?? 0)
          if (Number.isFinite(ms) && ms > 0) stamps.push(ms)
        }
        for (const turn of turns) {
          if (turn.time) {
            const ms = Date.parse(turn.time)
            if (Number.isFinite(ms)) stamps.push(ms)
          }
        }
        if (stamps.length > 0) {
          transcript.updatedAt = new Date(Math.max(...stamps)).toISOString()
        }
        transcripts.push(transcript)
      }
    } catch {
      // 损坏或版本不兼容的数据库跳过
    } finally {
      opened.cleanup()
    }
  }
  const seen = new Set<string>()
  const unique = transcripts
    .filter((transcript) => {
      if (seen.has(transcript.id)) return false
      seen.add(transcript.id)
      return true
    })
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  return { transcripts: unique, truncated }
}

function readFileTextSafe(path: string): string {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return ''
  }
}

const MAX_ZSTD_FRAMES = 4096

function decompressZstdFrames(input: Buffer): Buffer {
  const chunks: Buffer[] = []
  let totalBytes = 0
  let frameCount = 0
  let pos = 0
  while (pos + 4 <= input.length) {
    if (++frameCount > MAX_ZSTD_FRAMES) return Buffer.alloc(0)
    const magic = input.readUInt32LE(pos)
    if (magic >= 0x184d2a50 && magic <= 0x184d2a5f) {
      if (pos + 8 > input.length) break
      const size = input.readUInt32LE(pos + 4)
      const next = pos + 8 + size
      if (next > input.length) break
      pos = next
      continue
    }
    if (magic !== 0xfd2fb528) break
    let cursor = pos + 4
    if (cursor >= input.length) break
    const fhd = input[cursor]!
    cursor += 1
    const fcsFlag = fhd >> 6
    const singleSegment = (fhd >> 5) & 1
    const checksum = (fhd >> 2) & 1
    const dictFlag = fhd & 3
    const windowSize = singleSegment ? 0 : 1
    const dictIdSize = dictFlag === 0 ? 0 : dictFlag === 1 ? 1 : dictFlag === 2 ? 2 : 4
    const fcsSize =
      fcsFlag === 0 ? (singleSegment ? 1 : 0) : fcsFlag === 1 ? 2 : fcsFlag === 2 ? 4 : 8
    cursor += windowSize + dictIdSize + fcsSize
    if (cursor > input.length) break
    let last = false
    let complete = true
    while (!last) {
      if (cursor + 3 > input.length) {
        complete = false
        break
      }
      const header = input[cursor]! | (input[cursor + 1]! << 8) | (input[cursor + 2]! << 16)
      cursor += 3
      last = (header & 1) === 1
      const blockType = (header >> 1) & 3
      const blockSize = header >>> 3
      if (blockType === 3) {
        complete = false
        break
      }
      cursor += blockType === 1 ? 1 : blockSize
      if (cursor > input.length) {
        complete = false
        break
      }
    }
    if (!complete) break
    if (checksum) {
      cursor += 4
      if (cursor > input.length) break
    }
    try {
      const remaining = MAX_SESSION_FILE_BYTES - totalBytes
      if (remaining <= 0) return Buffer.alloc(0)
      const chunk = zstdDecompressSync(input.subarray(pos, cursor), {
        maxOutputLength: remaining,
      })
      totalBytes += chunk.length
      if (totalBytes > MAX_SESSION_FILE_BYTES) return Buffer.alloc(0)
      chunks.push(chunk)
    } catch (error) {
      if ((error as NodeJS.ErrnoException | undefined)?.code === 'ERR_BUFFER_TOO_LARGE') {
        return Buffer.alloc(0)
      }
      break
    }
    pos = cursor
  }
  if (chunks.length > 0) return Buffer.concat(chunks)
  try {
    return zstdDecompressSync(input, { maxOutputLength: MAX_SESSION_FILE_BYTES })
  } catch {
    return Buffer.alloc(0)
  }
}

function readDshFileText(filePath: string): string {
  const raw = readFileSync(filePath)
  const bytes = filePath.endsWith('.zstd') ? decompressZstdFrames(raw) : raw
  return bytes.toString('utf8').replace(/^\uFEFF/, '')
}

function dshContentText(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) {
    const rec = asRecord(content)
    if (typeof rec.text === 'string') return rec.text
    return ''
  }
  const parts: string[] = []
  for (const raw of content) {
    if (typeof raw === 'string') {
      if (raw) parts.push(raw)
      continue
    }
    const block = asRecord(raw)
    const type = asText(block.type).toLowerCase()
    if (type === 'text' || type === 'output_text' || type === 'input_text') {
      const text = typeof block.text === 'string' ? block.text : ''
      if (text) parts.push(text)
    } else if (type === 'image' || type === 'input_image' || type === 'image_url') {
      parts.push('[image]')
    } else if (type === 'tool_result') {
      const inner = dshContentText(block.content ?? block.output ?? block.result)
      if (inner) parts.push(inner)
    }
  }
  return parts.join('\n')
}

function dshPrettyArguments(raw: unknown): string {
  let parsed: unknown = raw
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (!trimmed) return ''
    try {
      parsed = JSON.parse(trimmed)
      if (!parsed || typeof parsed !== 'object') return trimmed
    } catch {
      return trimmed
    }
  }
  if (parsed === undefined || parsed === null) return ''
  try {
    const compact = JSON.stringify(parsed)
    if (!compact) return ''
    return compact.length > 4000 ? compact : JSON.stringify(parsed, null, 2)
  } catch {
    return ''
  }
}

interface DshSessionData {
  path: string
  mtimeMs: number
  header: Record<string, unknown>
  events: Record<string, unknown>[]
}

function readDshSessionData(filePath: string, mtimeMs: number): DshSessionData | null {
  let text = ''
  try {
    text = readDshFileText(filePath)
  } catch {
    return null
  }
  const lines = text.split(/\r?\n/)
  let headerIndex = -1
  let header: Record<string, unknown> | null = null
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]!.trim()
    if (!line) continue
    const parsed = parseJsonRecord(line)
    if (!parsed || asText(parsed.type) !== 'session' || !asText(parsed.id, 300)) return null
    header = parsed
    headerIndex = index
    break
  }
  if (!header || headerIndex < 0) return null
  const events: Record<string, unknown>[] = []
  for (let index = headerIndex + 1; index < lines.length; index += 1) {
    const line = lines[index]!.trim()
    if (!line || line.length > 4_000_000) continue
    const event = parseJsonRecord(line)
    if (!event || typeof event.type !== 'string' || !event.type) continue
    events.push(event)
  }
  return { path: filePath, mtimeMs, header, events }
}

function parseDshSession(data: DshSessionData): LocalTranscript | null {
  const header = data.header
  const version = Number(header.version) || 0
  const seedLength = Number(header.seedLength) || 0
  const seeded = header.isSeeded === true
  let seedEndIndex = -1
  if (version >= 2 && seeded) {
    for (let index = 0; index < data.events.length; index += 1) {
      const event = data.events[index]!
      if (asText(event.type) !== 'session/end-seed') continue
      if (asRecord(event.data).inherited === true) {
        seedEndIndex = index
        break
      }
    }
  }
  const owns = (event: Record<string, unknown>, index: number): boolean => {
    if (version < 2) {
      const seq = Number(event.seq)
      return !Number.isFinite(seq) || seq >= seedLength
    }
    return seedEndIndex < 0 || index > seedEndIndex
  }
  const turns: SessionTurn[] = []
  const names = new Map<string, string>()
  const answered = new Set<string>()
  let titleEvent = ''
  let titleOwnEvent = ''
  let titleLlmPrompt = ''
  let firstPrompt = ''
  let firstOwnPrompt = ''
  let latestEventMs = Number(header.createdAt) || 0
  for (let index = 0; index < data.events.length; index += 1) {
    const event = data.events[index]!
    const time = catpawMsIso(Number(event.time ?? 0))
    const eventMs = Number(event.time ?? 0)
    if (Number.isFinite(eventMs) && eventMs > latestEventMs) latestEventMs = eventMs
    const type = asText(event.type, 80)
    const eventData = asRecord(event.data)
    if (type === 'session/title') {
      const title = asText(eventData.title, 500)
      if (title) {
        titleEvent = title
        if (owns(event, index)) titleOwnEvent = title
      }
      continue
    }
    if (type === 'session/title-llm-request') {
      if (owns(event, index) && !titleLlmPrompt && Array.isArray(eventData.messages)) {
        for (const rawMessage of eventData.messages) {
          const message = asRecord(rawMessage)
          if (asText(message.role) !== 'user') continue
          const text = dshContentText(message.content).trim()
          if (text) titleLlmPrompt = text
          break
        }
      }
      continue
    }
    if (type === 'user/message') {
      const source = asRecord(eventData.source)
      const sourceKind = asText(source.kind)
      if (sourceKind === 'skill-invocation') {
        // dsh 把用户输入的 /<skill> 记成 skill-invocation，只保留技能名，不泄露技能正文。
        const skillName = asText(source.name, 120)
        if (skillName) turns.push(turnWithTime('tool', `[tool skill] ${skillName}`, time))
        continue
      }
      if (sourceKind !== 'user') continue
      const text = dshContentText(eventData.content).trim()
      if (!text) continue
      if (!firstPrompt) firstPrompt = text
      if (owns(event, index) && !firstOwnPrompt) firstOwnPrompt = text
      turns.push(turnWithTime('user', text, time))
      continue
    }
    if (type === 'assistant/message') {
      const message = asRecord(eventData.message)
      const content = message.content ?? eventData.content
      const parts: string[] = []
      if (typeof content === 'string') {
        if (content.trim()) parts.push(content)
      } else if (Array.isArray(content)) {
        for (const rawBlock of content) {
          const block = asRecord(rawBlock)
          const blockType = asText(block.type).toLowerCase()
          if (blockType === 'text' || blockType === 'output_text') {
            const text = typeof block.text === 'string' ? block.text : ''
            if (text.trim()) parts.push(text)
          } else if (
            blockType === 'image' ||
            blockType === 'input_image' ||
            blockType === 'image_url'
          ) {
            parts.push('[image]')
          }
        }
      }
      const text = parts.join('\n').trim()
      if (text) {
        const turn = turnWithTime('assistant', text, time)
        const source = asRecord(message.source ?? eventData.source)
        const model = asText(source.model, 200)
        const provider = asText(source.provider, 200)
        const replay = asRecord(source.replayState)
        const replayResponse = asRecord(replay.response)
        const responseId = asText(
          replayResponse.responseId ?? replayResponse.response_id ?? replayResponse.id,
          200,
        )
        const usageRaw = asRecord(eventData.usage ?? message.usage)
        const usage: NonNullable<SessionTurn['usage']> = {}
        for (const key of [
          'inputTokens',
          'outputTokens',
          'cacheReadTokens',
          'cacheWriteTokens',
        ] as const) {
          const n = Number(usageRaw[key])
          if (Number.isFinite(n) && n >= 0 && usageRaw[key] !== undefined) usage[key] = n
        }
        if (model) turn.model = model
        if (provider) turn.provider = provider
        if (responseId) turn.responseId = responseId
        if (Object.keys(usage).length > 0) turn.usage = usage
        turns.push(turn)
      }
      continue
    }
    if (type === 'tool/call') {
      const name = asText(eventData.name, 120) || 'tool'
      const callId = asText(eventData.callId ?? eventData.call_id ?? eventData.id, 300)
      if (callId) names.set(callId, name)
      const input = dshPrettyArguments(eventData.arguments ?? eventData.input)
      let shown = input.trim() && input !== '{}' ? input : name
      if (name === 'skill') {
        const rawArgs = eventData.arguments ?? eventData.input
        let argsObj = asRecord(rawArgs)
        if (typeof rawArgs === 'string') {
          try {
            const parsedArgs: unknown = JSON.parse(rawArgs)
            if (parsedArgs && typeof parsedArgs === 'object') {
              argsObj = parsedArgs as Record<string, unknown>
            }
          } catch {
            /* 非 JSON 参数按原样展示 */
          }
        }
        const skillName = asText(argsObj.name, 120) || asText(argsObj.skill, 120)
        if (skillName) shown = skillName
      }
      turns.push(turnWithTime('tool', `[tool ${name}] ${shown}`, time))
      continue
    }
    if (type === 'tool/result') {
      const message = eventData.message
      const messageRecord = asRecord(message)
      let callId = asText(
        eventData.callId ??
          eventData.call_id ??
          messageRecord.callId ??
          messageRecord.call_id ??
          messageRecord.toolCallId ??
          messageRecord.tool_call_id ??
          messageRecord.toolUseId ??
          messageRecord.tool_use_id,
        300,
      )
      let content: unknown = undefined
      if (typeof message === 'string') {
        content = message
      } else if (Object.keys(messageRecord).length > 0) {
        if ('content' in messageRecord) content = messageRecord.content
        else if ('output' in messageRecord) content = messageRecord.output
        else if ('text' in messageRecord) content = messageRecord.text
        if (Array.isArray(messageRecord.content)) {
          for (const rawBlock of messageRecord.content) {
            const block = asRecord(rawBlock)
            if (asText(block.type).toLowerCase() !== 'tool_result') continue
            if (!callId) {
              callId = asText(
                block.tool_use_id ?? block.tool_call_id ?? block.toolUseId ?? block.callId,
                300,
              )
            }
            content = block.content ?? block.output ?? block.result
            break
          }
        }
      }
      if (content === undefined) {
        content = eventData.output ?? eventData.result ?? eventData.content ?? ''
      }
      let out = dshContentText(content).trim()
      if (!out) {
        const error = asRecord(eventData.error)
        const bits = [asText(error.name, 120), asText(error.code, 120)].filter(Boolean)
        if (bits.length > 0) out = bits.join(': ')
      }
      if (callId && answered.has(callId)) continue
      if (callId) answered.add(callId)
      if (!out) continue
      const name =
        names.get(callId) || asText(messageRecord.name ?? messageRecord.toolName, 120) || 'tool'
      turns.push(turnWithTime('tool', `[tool result ${name}] ${out}`, time))
    }
  }
  if (turns.length === 0) return null
  const transcript = finalizeTranscript('dsh', data.path, data.mtimeMs, {
    id: asText(header.id, 300),
    cwd: asText(header.cwd, 500),
    title:
      collapseWhitespace(titleOwnEvent) ||
      collapseWhitespace(firstOwnPrompt) ||
      collapseWhitespace(titleLlmPrompt) ||
      collapseWhitespace(titleEvent) ||
      collapseWhitespace(firstPrompt),
    turns,
  })
  const stamps: number[] = []
  if (latestEventMs > 0) stamps.push(latestEventMs)
  for (const turn of turns) {
    if (!turn.time) continue
    const ms = Date.parse(turn.time)
    if (Number.isFinite(ms)) stamps.push(ms)
  }
  if (stamps.length > 0) transcript.updatedAt = new Date(Math.max(...stamps)).toISOString()
  return transcript
}

const DSH_FILE_NAME_RE = /^session(?:\.v(\d+))?\.jsonl(\.zstd)?$/

function loadDshTranscripts(
  env: NodeJS.ProcessEnv,
  rootsOverride: string[] | undefined,
  maxFiles: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const limit = Math.max(1, Math.floor(maxFiles))
  const override = (rootsOverride ?? [])
    .map((item) => resolve(expandTildePath(item)))
    .filter(Boolean)
  const homes = override.length > 0 ? override : defaultDshSessionDirs(env)
  const candidates: { path: string; mtimeMs: number; size: number }[] = []
  const seenPaths = new Set<string>()
  for (const homeDir of [...new Set(homes)]) {
    const sessionsRoot = basename(homeDir) === 'sessions' ? homeDir : join(homeDir, 'sessions')
    let projects: import('node:fs').Dirent[] = []
    try {
      projects = readdirSync(sessionsRoot, { withFileTypes: true })
    } catch {
      continue
    }
    for (const project of projects) {
      if (!project.isDirectory()) continue
      let sessionDirs: import('node:fs').Dirent[] = []
      try {
        sessionDirs = readdirSync(join(sessionsRoot, project.name), { withFileTypes: true })
      } catch {
        continue
      }
      for (const sessionDir of sessionDirs) {
        if (!sessionDir.isDirectory()) continue
        const dirPath = join(sessionsRoot, project.name, sessionDir.name)
        let entries: import('node:fs').Dirent[] = []
        try {
          entries = readdirSync(dirPath, { withFileTypes: true })
        } catch {
          continue
        }
        entries.sort((a, b) => a.name.localeCompare(b.name))
        let best: { path: string; gen: number; mtimeMs: number; size: number } | null = null
        for (const entry of entries) {
          if (!entry.isFile()) continue
          const match = DSH_FILE_NAME_RE.exec(entry.name)
          if (!match) continue
          const full = join(dirPath, entry.name)
          let st
          try {
            st = statSync(full)
          } catch {
            continue
          }
          if (!st.isFile() || st.size <= 0 || st.size > MAX_SESSION_FILE_BYTES) continue
          const gen = match[1] ? Number(match[1]) : 0
          if (!best || gen > best.gen || (gen === best.gen && st.mtimeMs > best.mtimeMs)) {
            best = { path: full, gen, mtimeMs: st.mtimeMs, size: st.size }
          }
        }
        if (best && !seenPaths.has(best.path)) {
          seenPaths.add(best.path)
          candidates.push(best)
        }
      }
    }
  }
  candidates.sort((a, b) => b.mtimeMs - a.mtimeMs || a.path.localeCompare(b.path))
  const transcripts: LocalTranscript[] = []
  let truncated = false
  let mainCount = 0
  for (const candidate of candidates) {
    const data = readDshSessionData(candidate.path, candidate.mtimeMs)
    if (!data) continue
    if (Number(data.header.delegationDepth) > 0) continue
    const transcript = parseDshSession(data)
    if (!transcript) continue
    if (mainCount >= limit) {
      truncated = true
      break
    }
    mainCount += 1
    transcripts.push(transcript)
  }
  const seenIds = new Set<string>()
  const unique = transcripts
    .filter((transcript) => {
      if (seenIds.has(transcript.id)) return false
      seenIds.add(transcript.id)
      return true
    })
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  return { transcripts: unique, truncated }
}

function loadRaftTranscripts(
  env: NodeJS.ProcessEnv,
  rootsOverride: string[] | undefined,
  maxFiles: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const limit = Math.max(1, Math.floor(maxFiles))
  const roots =
    rootsOverride && rootsOverride.length > 0
      ? rootsOverride.map((item) => resolve(expandTildePath(item)))
      : defaultRaftRootDirs(env)
  const found = new Map<string, TranscriptFile>()
  const addFile = (full: string): void => {
    if (!full.toLowerCase().endsWith('.jsonl')) return
    const path = resolve(full)
    try {
      const st = statSync(path)
      if (!st.isFile() || st.size <= 0 || st.size > MAX_SESSION_FILE_BYTES) return
      const existing = found.get(path)
      if (existing && existing.mtimeMs >= st.mtimeMs) return
      found.set(path, { path, size: st.size, mtimeMs: st.mtimeMs })
    } catch {
      // 跳过读不到元数据的文件
    }
  }
  for (const root of [...new Set(roots)]) {
    const agentsRoot = join(root, 'agents')
    let agents
    try {
      agents = readdirSync(agentsRoot, { withFileTypes: true })
    } catch {
      continue
    }
    for (const agentDir of agents) {
      if (!agentDir.isDirectory()) continue
      for (const sub of ['.pi-sessions', '.builtin-sessions']) {
        const sessionDir = join(agentsRoot, agentDir.name, sub)
        let entries
        try {
          entries = readdirSync(sessionDir, { withFileTypes: true })
        } catch {
          continue
        }
        for (const entry of entries) {
          if (entry.isFile()) addFile(join(sessionDir, entry.name))
        }
      }
    }
  }
  const all = [...found.values()].sort(
    (a, b) => b.mtimeMs - a.mtimeMs || a.path.localeCompare(b.path),
  )
  const transcripts: LocalTranscript[] = []
  let truncated = false
  for (const file of all) {
    try {
      const transcript = parsePiTranscriptLike(
        'raft',
        readFileSync(file.path, 'utf8'),
        file.path,
        file.mtimeMs,
      )
      if (transcript.turns.length === 0) continue
      if (transcripts.length >= limit) {
        truncated = true
        break
      }
      transcripts.push(transcript)
    } catch {
      // 单个损坏文件跳过
    }
  }
  return { transcripts, truncated }
}

function liveagentText(value: unknown): string {
  if (typeof value === 'string') return value
  if (!Array.isArray(value)) return ''
  const parts: string[] = []
  for (const item of value) {
    if (typeof item === 'string') {
      if (item.trim()) parts.push(item)
      continue
    }
    const part = asRecord(item)
    if (asText(part.type).toLowerCase() === 'text') {
      const text = asText(part.text)
      if (text.trim()) parts.push(text)
    }
  }
  return parts.join('\n')
}

function liveagentStamp(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return new Date(value).toISOString()
  }
  const raw = asText(value)
  if (!raw) return undefined
  const parsed = Date.parse(raw)
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : undefined
}

function loadLiveAgentTranscripts(
  env: NodeJS.ProcessEnv,
  rootsOverride: string[] | undefined,
  maxFiles: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const limit = Math.max(1, Math.floor(maxFiles))
  const roots =
    rootsOverride && rootsOverride.length > 0
      ? rootsOverride.map((root) => resolve(expandTildePath(root)))
      : defaultLiveAgentSessionDirs(env)
  const safeId = /^[0-9A-Za-z_-]+$/
  const found = new Map<string, { path: string; id: string; mtimeMs: number }>()
  const addCandidate = (sessionDir: string, id: string): void => {
    if (!safeId.test(id)) return
    const path = resolve(sessionDir, 'session.jsonl')
    try {
      const st = statSync(path)
      if (!st.isFile() || st.size <= 0 || st.size > MAX_SESSION_FILE_BYTES) return
      const existing = found.get(path)
      if (existing && existing.mtimeMs >= st.mtimeMs) return
      found.set(path, { path, id, mtimeMs: st.mtimeMs })
    } catch {
      // 跳过不可读的会话文件
    }
  }
  for (const root of roots) {
    let firstLevel
    try {
      firstLevel = readdirSync(root, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of firstLevel) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue
      const one = join(root, entry.name)
      addCandidate(one, entry.name)
      let secondLevel
      try {
        secondLevel = readdirSync(one, { withFileTypes: true })
      } catch {
        continue
      }
      for (const child of secondLevel) {
        if (!child.isDirectory() || child.name.startsWith('.')) continue
        addCandidate(join(one, child.name), child.name)
      }
    }
  }
  const all = [...found.values()].sort((a, b) => b.mtimeMs - a.mtimeMs)
  const selected = all.slice(0, limit)
  const transcripts: LocalTranscript[] = []
  for (const file of selected) {
    try {
      const content = readFileSync(file.path, 'utf8')
      const firstLine = content.split(/\r?\n/).find((line) => line.trim()) ?? ''
      const firstRow = parseJsonRecord(firstLine)
      if (!firstRow || asText(firstRow.type) !== 'session_meta') continue
      const header = asRecord(firstRow.payload)
      if (
        file.id.startsWith('task-') &&
        asText(header.task_id) &&
        asText(header.forked_from) &&
        asText(header.forked_from) !== file.id &&
        safeId.test(asText(header.forked_from))
      ) {
        continue
      }
      const turns: SessionTurn[] = []
      const toolNames = new Map<string, string>()
      const stamps: string[] = []
      for (const stamp of [liveagentStamp(header.created_at), liveagentStamp(header.updated_at)]) {
        if (stamp) stamps.push(stamp)
      }
      for (const row of parseJsonLines(content)) {
        if (asText(row.type) !== 'message') continue
        const payload = asRecord(row.payload)
        const msg = asRecord(payload.message)
        const role = asText(msg.role).toLowerCase()
        const time = liveagentStamp(msg.sent_at)
        if (time) stamps.push(time)
        if (role === 'user') {
          if (msg.authored !== true || asText(msg.origin) === 'background') continue
          const text = liveagentText(msg.content)
          if (text.trim()) turns.push(turnWithTime('user', text, time))
        } else if (role === 'assistant') {
          const text = liveagentText(msg.content)
          if (text.trim()) turns.push(turnWithTime('assistant', text, time))
          const calls = Array.isArray(msg.tool_calls) ? msg.tool_calls : []
          for (const rawCall of calls) {
            const call = asRecord(rawCall)
            const fn = asRecord(call.function)
            const name = asText(fn.name, 120)
            if (!name) continue
            const callId = asText(call.id, 300)
            if (callId) toolNames.set(callId, name)
            const rawArgs = fn.arguments
            let args = ''
            if (typeof rawArgs === 'string') args = rawArgs.trim()
            else if (rawArgs !== undefined && rawArgs !== null) args = safeJson(rawArgs, 40_000)
            turns.push(
              turnWithTime('tool', args ? `[tool ${name}] ${args}` : `[tool ${name}]`, time),
            )
          }
        } else if (role === 'tool') {
          const callId = asText(msg.tool_call_id, 300)
          const name = toolNames.get(callId) || asText(msg.name, 120) || 'tool'
          const text = liveagentText(msg.content)
          if (text.trim()) {
            turns.push(turnWithTime('tool', `[tool result ${name}] ${text}`, time))
          }
        }
      }
      if (turns.length === 0) continue
      const id = asText(header.id, 300) || file.id
      const transcript = finalizeTranscript('liveagent', file.path, file.mtimeMs, {
        id,
        cwd: asText(header.cwd, 500),
        title: asText(header.title, 500),
        turns,
      })
      if (stamps.length > 0) {
        const maxMs = Math.max(...stamps.map((s) => Date.parse(s)).filter(Number.isFinite))
        if (Number.isFinite(maxMs)) transcript.updatedAt = new Date(maxMs).toISOString()
      }
      transcripts.push(transcript)
    } catch {
      // 单个损坏文件跳过
    }
  }
  const seen = new Set<string>()
  const unique = transcripts.filter((t) => {
    if (seen.has(t.id)) return false
    seen.add(t.id)
    return true
  })
  return { transcripts: unique, truncated: all.length > selected.length }
}

function catpawTitle(value: string): string {
  const trimmed = value.trim()
  if (
    trimmed === '新对话' ||
    trimmed.startsWith('对话 ') ||
    (trimmed.length === 50 && trimmed.endsWith('...'))
  ) {
    return ''
  }
  return trimmed
}

function catpawCwd(workspace: string): string {
  const ws = workspace.trim()
  if (!ws || ws === 'defaultWorkspace') return ''
  if (ws.toLowerCase().endsWith('.code-workspace')) {
    const slash = Math.max(ws.lastIndexOf('/'), ws.lastIndexOf('\\'))
    if (slash > 0) return ws.slice(0, slash)
  }
  return ws
}

function catpawResultText(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    const parts: string[] = []
    for (const item of value) {
      if (typeof item === 'string') {
        parts.push(item)
        continue
      }
      const block = asRecord(item)
      const type = asText(block.type).toLowerCase()
      if (type === 'text') {
        const text = asText(block.text)
        if (text) parts.push(text)
      } else if (type === 'image') {
        parts.push('[image]')
      }
    }
    return parts.join('\n')
  }
  if (value === null || value === undefined) return ''
  return safeJson(value, 40_000)
}

function catpawMsIso(value: unknown): string | undefined {
  const ms = Number(value ?? 0)
  if (!Number.isFinite(ms) || ms <= 0) return undefined
  return new Date(ms).toISOString()
}

function loadCatPawTranscripts(
  env: NodeJS.ProcessEnv,
  rootsOverride: string[] | undefined,
  maxSessions: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const override = (rootsOverride ?? [])
    .filter((p) => p.toLowerCase().endsWith('.db') || p.toLowerCase().endsWith('.sqlite'))
    .map((p) => resolve(expandTildePath(p)))
  const dbPaths = override.length > 0 ? override : [resolve(defaultCatPawDbPath(env))]
  const limit = Math.max(1, Math.floor(maxSessions))
  const transcripts: LocalTranscript[] = []
  let truncated = false
  for (const dbPath of [...new Set(dbPaths)]) {
    if (!existsSync(dbPath)) continue
    const opened = openCursorSqliteCopy(dbPath, 'ihui-catpaw-', 'globalCache.sqlite', true)
    if (!opened) continue
    try {
      const db = opened.db
      const convCols = tableColumns(db, 't_conversations')
      const msgCols = tableColumns(db, 't_ui_messages')
      if (
        !convCols.has('conversation_id') ||
        !convCols.has('parent_conversation_id') ||
        !convCols.has('title') ||
        !convCols.has('workspace_id') ||
        !msgCols.has('conversation_id') ||
        !msgCols.has('message_type') ||
        !msgCols.has('content') ||
        !msgCols.has('create_time')
      ) {
        continue
      }
      const msgUpExpr = msgCols.has('update_time') ? 'COALESCE(m.update_time, 0)' : '0'
      const convUpdatedExpr = convCols.has('update_time') ? 'COALESCE(c.update_time, 0)' : '0'
      const convRows = querySqliteRows(
        db,
        `WITH m AS (
          SELECT COALESCE(NULLIF(c.parent_conversation_id, ''), m.conversation_id) AS root,
            CASE WHEN m.conversation_id = COALESCE(NULLIF(c.parent_conversation_id, ''), m.conversation_id) THEN 1 ELSE 0 END AS own,
            m.message_type AS type, COALESCE(m.create_time, 0) AS at, ${msgUpExpr} AS up,
            COALESCE(length(CAST(COALESCE(m.content, '') AS BLOB)), 0) AS size
          FROM t_ui_messages m LEFT JOIN t_conversations c ON c.conversation_id = m.conversation_id
        ),
        g AS (
          SELECT root, COUNT(*) AS n, MAX(MAX(at), MAX(up)) AS last, SUM(size) AS size,
            SUM(CASE WHEN own = 1 AND type = 'user_prompt' THEN 1 ELSE 0 END) AS prompts
          FROM m GROUP BY root
        )
        SELECT g.root AS root, g.last AS last, COALESCE(c.title, '') AS title,
          COALESCE(c.workspace_id, '') AS workspace, ${convUpdatedExpr} AS updated
        FROM g LEFT JOIN t_conversations c ON c.conversation_id = g.root
        WHERE g.prompts > 0 AND COALESCE(c.parent_conversation_id, '') = ''
        ORDER BY g.last DESC LIMIT ${limit + 1}`,
      )
      const convRowsPage = resolveTruncation(convRows, limit, 'probed')
      if (convRowsPage.truncated) truncated = true
      let dbMtimeMs = Date.now()
      try {
        dbMtimeMs = statSync(dbPath).mtimeMs
      } catch {
        // 使用当前时间兜底
      }
      const msgOrder = msgCols.has('id')
        ? 'COALESCE(create_time, 0), id, rowid'
        : 'COALESCE(create_time, 0), rowid'
      for (const row of convRowsPage.items) {
        const sid = asText(row.root, 300)
        if (!sid) continue
        const turns: SessionTurn[] = []
        const stamps: number[] = []
        for (const candidate of [row.last, row.updated]) {
          const ms = Number(candidate ?? 0)
          if (Number.isFinite(ms) && ms > 0) stamps.push(ms)
        }
        const messages = querySqliteRows(
          db,
          `SELECT message_type, COALESCE(content, '') AS content, COALESCE(create_time, 0) AS at FROM t_ui_messages WHERE conversation_id = ? ORDER BY ${msgOrder}`,
          sid,
        )
        for (const msgRow of messages) {
          const doc = parseJsonRecord(sqliteUtf8(msgRow.content))
          if (!doc) continue
          const atMs = Number(msgRow.at ?? 0)
          if (Number.isFinite(atMs) && atMs > 0) stamps.push(atMs)
          const time = catpawMsIso(atMs)
          const type = asText(msgRow.message_type, 60)
          if (type === 'user_prompt') {
            const editor = asRecord(doc.submitEditorState)
            const content = asText(doc.content)
            const prompt =
              content.trim() !== '' ? content : editor ? asText(editor.contentText) : ''
            if (prompt.trim()) turns.push(turnWithTime('user', prompt, time))
          } else if (type === 'text') {
            const content = asText(doc.content)
            if (content.trim()) turns.push(turnWithTime('assistant', content, time))
          } else if (type === 'tool') {
            const block = asRecord(doc.blockData)
            const name =
              asText(block.name, 120) ||
              asText(doc.originalToolName, 120) ||
              asText(doc.tooluseName, 120)
            if (!name) continue
            let input = ''
            if (doc.blockData && typeof doc.blockData === 'object') {
              const params = block.params
              input = params === undefined || params === null ? '' : safeJson(params, 40_000)
            }
            if (!input.trim() || input === 'null') input = name
            turns.push(turnWithTime('tool', `[tool ${name}] ${input}`, time))
            let result: unknown
            if (doc.toolResultData !== undefined && doc.toolResultData !== null) {
              result = doc.toolResultData
            } else if (doc.toolResultPretty !== undefined && doc.toolResultPretty !== null) {
              result = doc.toolResultPretty
            } else {
              result = asText(doc.expandContent)
            }
            const output = catpawResultText(result)
            if (output.trim()) {
              turns.push(turnWithTime('tool', `[tool result ${name}] ${output}`, time))
            }
          }
        }
        if (turns.length === 0) continue
        const transcript = finalizeTranscript('catpaw', dbPath, dbMtimeMs, {
          id: sid,
          cwd: catpawCwd(asText(row.workspace, 500)),
          title: catpawTitle(asText(row.title, 500)),
          turns,
        })
        if (stamps.length > 0) {
          transcript.updatedAt = new Date(Math.max(...stamps)).toISOString()
        }
        transcripts.push(transcript)
      }
    } catch {
      // 损坏或版本不兼容的数据库跳过
    } finally {
      opened.cleanup()
    }
  }
  const seen = new Set<string>()
  const unique = transcripts
    .filter((t) => {
      if (seen.has(t.id)) return false
      seen.add(t.id)
      return true
    })
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  return { transcripts: unique, truncated }
}

function almaMessageTurns(doc: Record<string, unknown>, time: string | undefined): SessionTurn[] {
  const role = asText(doc.role, 40).toLowerCase()
  if (role !== 'user' && role !== 'assistant') return []
  const parts = Array.isArray(doc.parts) ? doc.parts : []
  if (role === 'user') {
    const texts: string[] = []
    for (const rawPart of parts) {
      const part = asRecord(rawPart)
      if (asText(part.type, 80).toLowerCase() !== 'text') continue
      const text = asText(part.text)
      if (text) texts.push(text)
    }
    const text = texts.join('\n')
    return text ? [turnWithTime('user', text, time)] : []
  }
  const turns: SessionTurn[] = []
  let textBuffer: string[] = []
  const flushText = (): void => {
    if (textBuffer.length === 0) return
    turns.push(turnWithTime('assistant', textBuffer.join('\n'), time))
    textBuffer = []
  }
  for (const rawPart of parts) {
    const part = asRecord(rawPart)
    const type = asText(part.type, 80)
    if (type.toLowerCase() === 'text') {
      const text = asText(part.text)
      if (text) textBuffer.push(text)
      continue
    }
    let name = ''
    if (type.startsWith('tool-')) name = type.slice(5)
    else if (type === 'dynamic-tool') name = asText(part.toolName ?? part.name, 120)
    if (!name) continue
    flushText()
    const input = part.input ?? part.arguments ?? part.args
    const inputText =
      typeof input === 'string' ? input.trim() : input === undefined ? '' : safeJson(input, 20_000)
    let toolText = `[tool ${name}]${inputText ? ` ${inputText}` : ''}`
    const output = part.output ?? part.result
    if (output !== undefined && output !== null) {
      const outputText = typeof output === 'string' ? output.trim() : safeJson(output, 20_000)
      if (outputText) toolText += `\n[tool result] ${outputText}`
    }
    turns.push(turnWithTime('tool', toolText, time))
  }
  flushText()
  return turns
}

function loadAlmaTranscripts(
  env: NodeJS.ProcessEnv,
  rootsOverride: string[] | undefined,
  maxSessions: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const override = (rootsOverride ?? [])
    .filter((p) => p.toLowerCase().endsWith('.db') || p.toLowerCase().endsWith('.sqlite'))
    .map((p) => resolve(expandTildePath(p)))
  const dbPaths = override.length > 0 ? override : [resolve(defaultAlmaDbPath(env))]
  const limit = Math.max(1, Math.floor(maxSessions))
  const transcripts: LocalTranscript[] = []
  let truncated = false
  for (const dbPath of [...new Set(dbPaths)]) {
    if (!existsSync(dbPath)) continue
    const opened = openCursorSqliteCopy(dbPath, 'ihui-alma-', 'chat_threads.db', true)
    if (!opened) continue
    try {
      const db = opened.db
      const threadCols = tableColumns(db, 'chat_threads')
      const msgCols = tableColumns(db, 'chat_messages')
      if (!threadCols.has('id') || !msgCols.has('thread_id') || !msgCols.has('message')) {
        continue
      }
      const wsCols = tableColumns(db, 'workspaces')
      let cwdExpr = "'' AS cwd"
      let wsJoin = ''
      if (threadCols.has('workspace_id') && wsCols.has('id') && wsCols.has('path')) {
        cwdExpr = "COALESCE(w.path, '') AS cwd"
        wsJoin = ' LEFT JOIN workspaces w ON w.id = t.workspace_id'
      }
      const titleExpr = threadCols.has('title') ? "COALESCE(t.title, '') AS title" : "'' AS title"
      const createdExpr = threadCols.has('created_at')
        ? "COALESCE(t.created_at, '') AS created"
        : "'' AS created"
      const updatedExpr = threadCols.has('updated_at')
        ? "COALESCE(t.updated_at, '') AS updated"
        : "'' AS updated"
      const conds: string[] = []
      if (threadCols.has('is_incognito')) conds.push('COALESCE(t.is_incognito, 0) = 0')
      if (threadCols.has('metadata')) {
        conds.push(
          "COALESCE(json_extract(CASE WHEN json_valid(t.metadata) THEN t.metadata END, '$.isCron'), 0) = 0",
        )
      }
      if (threadCols.has('title')) conds.push("instr(COALESCE(t.title, ''), '⏰ Cron:') <> 1")
      const whereSql = conds.length > 0 ? ` WHERE ${conds.join(' AND ')}` : ''
      const orderCol = threadCols.has('updated_at')
        ? 't.updated_at'
        : threadCols.has('created_at')
          ? 't.created_at'
          : 't.rowid'
      let dbMtimeMs = Date.now()
      try {
        dbMtimeMs = statSync(dbPath).mtimeMs
      } catch {
        // 使用当前时间兜底
      }
      const total = querySqliteRows(
        db,
        `SELECT COUNT(*) AS n FROM chat_threads t${wsJoin}${whereSql}`,
      )[0]
      if (Number(total?.n ?? 0) > limit) truncated = true
      const threads = querySqliteRows(
        db,
        `SELECT t.id AS id, ${titleExpr}, ${createdExpr}, ${updatedExpr}, ${cwdExpr} FROM chat_threads t${wsJoin}${whereSql} ORDER BY ${orderCol} DESC LIMIT ${limit * 2}`,
      )
      const atExpr = msgCols.has('timestamp')
        ? "COALESCE(timestamp, '')"
        : msgCols.has('created_at')
          ? "COALESCE(created_at, '')"
          : "''"
      const metaExpr = msgCols.has('metadata') ? "COALESCE(metadata, '{}')" : "'{}'"
      const parentExpr = msgCols.has('parent_tool_call_id')
        ? "COALESCE(parent_tool_call_id, '')"
        : "''"
      const orderColMsg = msgCols.has('timestamp')
        ? 'timestamp'
        : msgCols.has('created_at')
          ? 'created_at'
          : 'rowid'
      const orderClauseMsg = orderColMsg === 'rowid' ? 'rowid' : `${orderColMsg}, rowid`
      let added = 0
      for (const row of threads) {
        if (added >= limit) {
          truncated = true
          break
        }
        const sid = asText(row.id, 300)
        if (!sid) continue
        const turns: SessionTurn[] = []
        const stamps: number[] = []
        for (const value of [row.created, row.updated]) {
          const parsed = typeof value === 'string' ? Date.parse(value) : NaN
          if (Number.isFinite(parsed)) stamps.push(parsed)
        }
        const rawMessages = querySqliteRows(
          db,
          `SELECT message, ${atExpr} AS at, ${metaExpr} AS meta, ${parentExpr} AS parent FROM chat_messages WHERE thread_id = ? ORDER BY ${orderClauseMsg}`,
          sid,
        )
        for (const msgRow of rawMessages) {
          const rawDoc = sqliteUtf8(msgRow.message)
          const doc = rawDoc ? parseJsonRecord(rawDoc) : null
          if (!doc) continue
          const timeMs = typeof msgRow.at === 'string' ? Date.parse(msgRow.at) : NaN
          if (Number.isFinite(timeMs)) stamps.push(timeMs)
          const meta = parseJsonRecord(sqliteUtf8(msgRow.meta)) ?? {}
          if (meta.isCompactionIndicator === true) continue
          if (asText(msgRow.parent, 300)) continue
          const time = Number.isFinite(timeMs) ? new Date(timeMs).toISOString() : undefined
          turns.push(...almaMessageTurns(doc, time))
        }
        if (turns.length === 0) continue
        const normalizedTitle = collapseWhitespace(asText(row.title, 500))
        const title = normalizedTitle && normalizedTitle !== 'New Chat' ? normalizedTitle : ''
        const transcript = finalizeTranscript('alma', dbPath, dbMtimeMs, {
          id: sid,
          cwd: asText(row.cwd, 500),
          title,
          turns,
        })
        if (stamps.length > 0) {
          transcript.updatedAt = new Date(Math.max(...stamps)).toISOString()
        }
        transcripts.push(transcript)
        added += 1
      }
    } catch {
      // 损坏或版本不兼容的数据库跳过
    } finally {
      opened.cleanup()
    }
  }
  const seen = new Set<string>()
  const unique = transcripts
    .filter((t) => {
      if (seen.has(t.id)) return false
      seen.add(t.id)
      return true
    })
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  return { transcripts: unique, truncated }
}

export function parseCodexTranscript(
  content: string,
  filePath: string,
  mtimeMs = Date.now(),
): LocalTranscript {
  const rows = parseJsonLines(content)
  let id = ''
  let cwd = ''
  const turns: SessionTurn[] = []
  const fallback: SessionTurn[] = []
  for (const row of rows) {
    const payload = asRecord(row.payload)
    const outerType = asText(row.type)
    const ptype = asText(payload.type)
    const time = isoTime(row.timestamp ?? payload.timestamp)
    if (outerType === 'session_meta' || ptype === 'session_meta') {
      if (!id) id = asText(payload.id ?? payload.session_id ?? payload.sessionId, 200)
      if (!cwd) cwd = asText(payload.cwd, 500)
      continue
    }
    if (outerType === 'event_msg') {
      if (ptype === 'user_message') {
        const text = asText(payload.message ?? payload.text)
        if (text) fallback.push(turnWithTime('user', text, time))
      } else if (ptype === 'agent_message') {
        const text = asText(payload.message ?? payload.text)
        if (text) fallback.push(turnWithTime('assistant', text, time))
      }
      continue
    }
    if (outerType !== 'response_item') continue
    if (ptype === 'message') {
      const role = asText(payload.role).toLowerCase()
      if (role !== 'user' && role !== 'assistant') continue
      const text = flattenBlocks(payload.content)
      if (text) turns.push(turnWithTime(role, text, time))
    } else if (
      ptype === 'function_call' ||
      ptype === 'custom_tool_call' ||
      ptype === 'local_shell_call'
    ) {
      const name = asText(payload.name, 120) || ptype
      const args = payload.arguments ?? payload.action ?? payload.command ?? payload.input
      const text = `[tool ${name}] ${typeof args === 'string' ? args : safeJson(args)}`.slice(
        0,
        60_000,
      )
      turns.push(turnWithTime('tool', text, time))
    } else if (ptype === 'function_call_output' || ptype === 'custom_tool_call_output') {
      const out = flattenBlocks(payload.output ?? payload.content ?? payload.result)
      turns.push(turnWithTime('tool', out ? `[tool result] ${out}` : '[tool result]', time))
    } else if (ptype === 'web_search_call') {
      turns.push(
        turnWithTime(
          'tool',
          `[tool web_search] ${safeJson(payload.action ?? payload.query ?? payload, 20_000)}`,
          time,
        ),
      )
    }
  }
  return finalizeTranscript('codex', filePath, mtimeMs, {
    id,
    cwd,
    turns: turns.length > 0 ? turns : fallback,
  })
}

function parsePiTranscriptLike(
  agent: 'pi' | 'oh-my-pi' | 'raft' | 'stepcode' | 'cindy',
  content: string,
  filePath: string,
  mtimeMs: number,
): LocalTranscript {
  const rows = parseJsonLines(content)
  let id = ''
  let cwd = ''
  const turns: SessionTurn[] = []
  for (const row of rows) {
    const type = asText(row.type)
    if (type === 'session' || type === 'session_meta') {
      if (!id) id = asText(row.id ?? row.sessionId ?? row.session_id, 200)
      if (!cwd) cwd = asText(row.cwd, 500)
      continue
    }
    const msg = asRecord(row.message)
    if (type !== 'message' && !msg.role) continue
    const roleRaw = (asText(msg.role) || asText(row.role) || type).toLowerCase()
    let role: SessionTurn['role'] | null = null
    if (roleRaw === 'user') role = 'user'
    else if (roleRaw === 'assistant') role = 'assistant'
    else if (roleRaw === 'tool' || roleRaw === 'toolresult' || roleRaw === 'tool_result') {
      role = 'tool'
    }
    if (!role) continue
    const text = flattenBlocks(msg.content ?? row.content)
    if (!text) continue
    turns.push(turnWithTime(role, text, isoTime(row.timestamp ?? msg.timestamp ?? row.time)))
  }
  return finalizeTranscript(agent, filePath, mtimeMs, { id, cwd, turns })
}

export function parseGeminiTranscript(
  content: string,
  filePath: string,
  mtimeMs = Date.now(),
): LocalTranscript {
  let roots: Record<string, unknown>[] = []
  const trimmed = content.trim()
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown
      if (Array.isArray(parsed)) {
        roots = parsed.filter(
          (v): v is Record<string, unknown> => Boolean(v) && typeof v === 'object',
        )
      } else if (parsed && typeof parsed === 'object') {
        roots = [parsed as Record<string, unknown>]
      }
    } catch {
      roots = parseJsonLines(content)
    }
  } else {
    roots = parseJsonLines(content)
  }
  let id = ''
  let cwd = ''
  const turns: SessionTurn[] = []
  for (const root of roots) {
    if (!id) id = asText(root.sessionId ?? root.session_id ?? root.id, 200)
    if (!cwd) cwd = asText(root.cwd ?? root.projectPath ?? root.project, 500)
    const fallbackTime = isoTime(root.lastUpdated ?? root.startTime)
    const messages = Array.isArray(root.messages) ? root.messages : []
    for (const item of messages) {
      if (!item || typeof item !== 'object') continue
      const msg = asRecord(item)
      const rawRole = (asText(msg.role) || asText(msg.type)).toLowerCase()
      let role: SessionTurn['role'] | null = null
      if (rawRole === 'user') role = 'user'
      else if (rawRole === 'assistant' || rawRole === 'model' || rawRole === 'gemini') {
        role = 'assistant'
      }
      if (!role) continue
      let text = flattenBlocks(msg.content ?? msg.parts ?? msg.text)
      if (Array.isArray(msg.toolCalls) && msg.toolCalls.length > 0) {
        const calls = msg.toolCalls
          .map((call) => {
            const c = asRecord(call)
            const name = asText(c.name, 120) || 'tool'
            return `[tool ${name}] ${safeJson(c.args ?? c.arguments ?? c, 10_000)}`
          })
          .join('\n')
        text = text ? `${text}\n${calls}` : calls
      }
      if (!text) continue
      const time = isoTime(msg.timestamp ?? msg.time) ?? fallbackTime
      turns.push(turnWithTime(role, text, time))
    }
  }
  return finalizeTranscript('gemini-cli', filePath, mtimeMs, { id, cwd, turns })
}

function epochIso(value: unknown): string | undefined {
  if (typeof value === 'string' && !/^\d+$/.test(value.trim())) return isoTime(value)
  if (typeof value === 'string' || typeof value === 'number') {
    const n = Number(value)
    if (!Number.isFinite(n) || n <= 0) return undefined
    const ms = n > 1e12 ? n : n > 1e9 ? n * 1000 : n
    return isoTime(ms)
  }
  return isoTime(value)
}

function clineContentTurns(
  content: unknown,
  role: 'user' | 'assistant',
  time: string | undefined,
): SessionTurn[] {
  if (typeof content === 'string') {
    const text = asText(content)
    return text ? [turnWithTime(role, text, time)] : []
  }
  const blocks = Array.isArray(content) ? content : []
  if (blocks.length === 0) {
    const text = asText(asRecord(content).text)
    return text ? [turnWithTime(role, text, time)] : []
  }
  const turns: SessionTurn[] = []
  for (const raw of blocks) {
    const block = asRecord(raw)
    const type = asText(block.type).toLowerCase()
    if (type === 'text') {
      const text = asText(block.text)
      if (text) turns.push(turnWithTime(role, text, time))
      continue
    }
    if (type === 'thinking' || type === 'redacted_thinking') continue
    if (type === 'tool_use') {
      const name = asText(block.name, 120) || 'tool'
      turns.push(
        turnWithTime('tool', `[tool ${name}] ${safeJson(block.input ?? {}, 10_000)}`, time),
      )
      continue
    }
    if (type === 'tool_result') {
      const parts: string[] = []
      if (typeof block.content === 'string') {
        const text = asText(block.content, 20_000)
        if (text) parts.push(text)
      } else if (Array.isArray(block.content)) {
        for (const item of block.content) {
          const c = asRecord(item)
          if (asText(c.type).toLowerCase() === 'text') {
            const text = asText(c.text, 20_000)
            if (text) parts.push(text)
          }
        }
      }
      const name = asText(block.name, 120)
      if (parts.length > 0) {
        turns.push(
          turnWithTime('tool', `[tool result${name ? ` ${name}` : ''}] ${parts.join('\n')}`, time),
        )
      }
    }
  }
  return turns
}

function parseClineTranscript(
  content: string,
  filePath: string,
  mtimeMs = Date.now(),
): LocalTranscript {
  const base = basename(filePath).replace(/\.messages\.json$/i, '')
  const dir = dirname(filePath)
  let manifest: Record<string, unknown> | null = null
  if (basename(dir) === base && existsSync(join(dir, `${base}.json`))) {
    manifest = parseJsonRecord(readFileSafe(join(dir, `${base}.json`)))
  }
  const parsed = (() => {
    try {
      return JSON.parse(content) as unknown
    } catch {
      return null
    }
  })()
  const root = Array.isArray(parsed) ? { messages: parsed } : asRecord(parsed)
  const rawMessages = Array.isArray(root.messages) ? root.messages : []
  const turns: SessionTurn[] = []
  for (const raw of rawMessages) {
    const msg = asRecord(raw)
    const roleRaw = asText(msg.role).toLowerCase()
    if (roleRaw !== 'user' && roleRaw !== 'assistant') continue
    const time = epochIso(msg.ts)
    turns.push(...clineContentTurns(msg.content, roleRaw, time))
  }
  const metadata = asRecord(manifest?.metadata)
  const title =
    asText(metadata.title, 500) || asText(manifest?.title, 500) || asText(manifest?.prompt, 500)
  const cwd = asText(manifest?.cwd, 500)
  const id = asText(manifest?.session_id, 200) || base
  return finalizeTranscript('cline', filePath, mtimeMs, { id, cwd, title, turns })
}

function collectGrokContent(value: unknown): Array<{ type: 'text' | 'image'; text: string }> {
  if (typeof value === 'string') {
    return value ? [{ type: 'text', text: value }] : []
  }
  if (Array.isArray(value)) {
    return value.flatMap((item) => collectGrokContent(item))
  }
  const block = asRecord(value)
  const type = asText(block.type).toLowerCase()
  if (type === 'image' || type === 'image_url' || type === 'input_image') {
    return [{ type: 'image', text: '[image]' }]
  }
  if (type === 'content') return collectGrokContent(block.content)
  if (type === '' || type === 'text' || type === 'input_text' || type === 'output_text') {
    const text = asText(block.text)
    return text ? [{ type: 'text', text }] : []
  }
  return []
}

function grokToolContentText(value: unknown): string {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    return value
      .map((item) => grokToolContentText(item))
      .filter((text) => text.trim().length > 0)
      .join('\n')
  }
  const block = asRecord(value)
  const type = asText(block.type).toLowerCase()
  if (type === 'text' || type === 'input_text' || type === 'output_text') {
    return asText(block.text, 20_000)
  }
  if (type === 'content') return grokToolContentText(block.content)
  if (type === 'image' || type === 'input_image') return '[image]'
  return ''
}

function grokToolOutput(content: unknown, rawOutput: unknown): string {
  const fromContent = grokToolContentText(content)
  if (fromContent.trim()) return fromContent.slice(0, 20_000)
  let raw = rawOutput
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (!trimmed) return ''
    try {
      raw = JSON.parse(trimmed) as unknown
    } catch {
      return trimmed.slice(0, 20_000)
    }
  }
  if (typeof raw === 'string') return raw.trim().slice(0, 20_000)
  const obj = asRecord(raw)
  for (const key of ['output_for_prompt', 'output', 'text']) {
    const candidate = obj[key]
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim().slice(0, 20_000)
  }
  const contentText = asText(asRecord(obj.content).text, 20_000)
  if (contentText) return contentText
  if (raw && typeof raw === 'object') return safeJson(raw, 20_000)
  return ''
}

function grokFormatArguments(raw: unknown): string {
  if (raw === undefined || raw === null) return ''
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (!trimmed || trimmed === 'null') return ''
    try {
      return JSON.stringify(JSON.parse(trimmed) as unknown)
    } catch {
      return trimmed.slice(0, 10_000)
    }
  }
  return safeJson(raw, 10_000)
}

function parseGrokTranscript(
  content: string,
  filePath: string,
  mtimeMs = Date.now(),
): LocalTranscript {
  const turns: SessionTurn[] = []
  const names = new Map<string, string>()
  let pending: {
    role: 'user' | 'assistant'
    kind: 'text' | 'thinking'
    context: boolean
    text: string
  } | null = null
  const flush = (): void => {
    if (!pending) return
    const current = pending
    pending = null
    if (current.kind !== 'text' || current.context) return
    const text = current.text.trim()
    if (text) turns.push(turnWithTime(current.role, text, undefined))
  }
  const addChunk = (
    role: 'user' | 'assistant',
    kind: 'text' | 'thinking',
    context: boolean,
    text: string,
  ): void => {
    if (!text) return
    if (
      pending &&
      (pending.role !== role || pending.kind !== kind || pending.context !== context)
    ) {
      flush()
    }
    if (!pending) pending = { role, kind, context, text: '' }
    pending.text += text
  }
  for (const row of parseJsonLines(content)) {
    const update = asRecord(asRecord(row.params).update)
    const meta = asRecord(update._meta)
    if (meta.hidden === true) continue
    const kind = asText(update.sessionUpdate)
    if (kind === 'user_message_chunk') {
      const context =
        meta.hostTurn === true ||
        meta.synthetic === true ||
        meta.isSynthetic === true ||
        meta.isMeta === true
      for (const block of collectGrokContent(update.content)) {
        if (block.type === 'image') {
          flush()
          if (!context) turns.push(turnWithTime('user', '[image]', undefined))
        } else {
          addChunk('user', 'text', context, block.text)
        }
      }
      continue
    }
    if (kind === 'agent_message_chunk') {
      for (const block of collectGrokContent(update.content)) {
        if (block.type === 'image') {
          flush()
          turns.push(turnWithTime('assistant', '[image]', undefined))
        } else {
          addChunk('assistant', 'text', false, block.text)
        }
      }
      continue
    }
    if (kind === 'agent_thought_chunk') {
      for (const block of collectGrokContent(update.content)) {
        if (block.type === 'text') addChunk('assistant', 'thinking', false, block.text)
      }
      continue
    }
    if (kind === 'tool_call') {
      flush()
      const toolMeta = asRecord(meta['x.ai/tool'])
      const name =
        asText(toolMeta.name, 120) ||
        asText(update.title, 120) ||
        asText(update.kind, 120) ||
        'tool'
      const toolCallId = asText(update.toolCallId, 200)
      if (toolCallId) names.set(toolCallId, name)
      const input = grokFormatArguments(update.rawInput) || name
      turns.push({ role: 'tool', text: `[tool ${name}] ${input}` })
      continue
    }
    if (kind === 'tool_call_update') {
      const status = asText(update.status).toLowerCase()
      if (!['completed', 'failed', 'error', 'cancelled', 'canceled'].includes(status)) continue
      flush()
      const toolMeta = asRecord(meta['x.ai/tool'])
      const name =
        names.get(asText(update.toolCallId, 200)) ||
        asText(toolMeta.name, 120) ||
        asText(update.title, 120) ||
        asText(update.kind, 120) ||
        'tool'
      const output = grokToolOutput(update.content, update.rawOutput)
      if (output) turns.push({ role: 'tool', text: `[tool result ${name}] ${output}` })
      continue
    }
    if (
      kind === 'turn_completed' ||
      kind === 'compaction_checkpoint' ||
      kind === 'auto_compact_completed'
    ) {
      flush()
    }
  }
  flush()
  const summary = parseJsonRecord(readFileSafe(join(dirname(filePath), 'summary.json'))) ?? {}
  const info = asRecord(summary.info)
  const id = asText(info.id, 200) || basename(dirname(filePath)) || basename(filePath)
  const title = asText(summary.generated_title, 500) || asText(summary.session_summary, 500)
  const cwd = asText(info.cwd, 500)
  return finalizeTranscript('grok', filePath, mtimeMs, { id, cwd, title, turns })
}

function kimiResultText(value: unknown): string {
  if (typeof value === 'string') return value.trim().slice(0, 20_000)
  if (Array.isArray(value)) {
    return value
      .map((item) => kimiResultText(item))
      .filter((text) => text.trim().length > 0)
      .join('\n')
      .slice(0, 20_000)
  }
  const obj = asRecord(value)
  for (const key of ['output', 'text', 'content', 'result']) {
    const candidate = obj[key]
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim().slice(0, 20_000)
  }
  if (value && typeof value === 'object') return safeJson(value, 20_000)
  return ''
}

function kimiStateNames(state: Record<string, unknown>): { custom: string; named: string } {
  const title = asText(state.title, 500)
  const titleKind = asText(state.titleKind).toLowerCase()
  const isCustom = state.isCustomTitle
  const customTitle = asText(state.customTitle, 500)
  if (title && isCustom === true) return { custom: title, named: '' }
  if (title && titleKind === 'custom' && isCustom === undefined) return { custom: title, named: '' }
  if (title) return { custom: '', named: title }
  return { custom: customTitle, named: '' }
}

function kimiIndexedWorkDir(filePath: string, sessionId: string): string {
  const sessionDir = dirname(dirname(dirname(filePath)))
  const home = dirname(dirname(dirname(sessionDir)))
  for (const row of parseJsonLines(readFileSafe(join(home, 'session_index.jsonl')))) {
    if (asText(row.sessionId, 200) !== sessionId) continue
    const workDir = asText(row.workDir, 500)
    if (workDir) return workDir
  }
  return ''
}

function parseKimiTranscript(
  content: string,
  filePath: string,
  mtimeMs = Date.now(),
): LocalTranscript {
  const agentDir = dirname(filePath)
  const agentName = basename(agentDir) || 'main'
  const isMain = agentName === 'main'
  const sessionDir = dirname(dirname(agentDir))
  const sessionId = basename(sessionDir) || fallbackId(filePath)
  const statePath = join(sessionDir, 'state.json')
  const state = parseJsonRecord(readFileSafe(statePath)) ?? {}
  let rows = parseJsonLines(content)
  const lastFork = rows.reduce(
    (last, row, index) => (asText(row.type) === 'forked' ? index : last),
    -1,
  )
  if (lastFork >= 0) {
    rows = rows.slice(lastFork + 1)
  } else {
    const forkedFrom = asText(state.forkedFrom, 200)
    const createdMs = epochIso(state.createdAt)
    if (forkedFrom && createdMs) {
      const since = Date.parse(createdMs)
      rows = rows.filter((row) => {
        const time = epochIso(row.time)
        return !time || Date.parse(time) >= since
      })
    }
  }
  const turns: SessionTurn[] = []
  const names = new Map<string, string>()
  const pushToolResult = (name: string, output: unknown, time: string | undefined): void => {
    const text = kimiResultText(output)
    if (text) turns.push(turnWithTime('tool', `[tool result ${name}] ${text}`, time))
  }
  for (const row of rows) {
    const type = asText(row.type)
    const time = epochIso(row.time)
    if (type === 'turn.prompt' || type === 'turn.steer') {
      const origin = asRecord(row.origin)
      const originKind = asText(origin.kind).toLowerCase()
      const isSubagentTask =
        type === 'turn.prompt' &&
        originKind === 'system_trigger' &&
        asText(origin.name).toLowerCase() === 'subagent' &&
        !isMain
      if (originKind !== 'user' && !isSubagentTask) continue
      const input = Array.isArray(row.input) ? row.input : []
      for (const raw of input) {
        const item = asRecord(raw)
        if (asText(item.type).toLowerCase() !== 'text') continue
        const text = asText(item.text)
        if (text) turns.push(turnWithTime('user', text, time))
      }
      continue
    }
    if (type === 'context.append_loop_event') {
      const event = asRecord(row.event)
      const eventType = asText(event.type)
      if (eventType === 'content.part') {
        const part = asRecord(event.part)
        const partType = asText(part.type).toLowerCase()
        if (partType === 'text') {
          const text = asText(part.text)
          if (text) turns.push(turnWithTime('assistant', text, time))
        }
        continue
      }
      if (eventType === 'tool.call') {
        const name = asText(event.name, 120) || 'tool'
        const callId = asText(event.toolCallId, 200)
        if (callId) names.set(callId, name)
        const args = grokFormatArguments(event.args) || name
        turns.push(turnWithTime('tool', `[tool ${name}] ${args}`, time))
        continue
      }
      if (eventType === 'tool.result') {
        const callId = asText(event.toolCallId, 200)
        const name = names.get(callId) || asText(event.name, 120) || 'tool'
        pushToolResult(name, asRecord(event.result).output, time)
      }
      continue
    }
    if (type === 'context.append_message') {
      if (Number(row.time ?? 0) !== 0) continue
      const message = asRecord(row.message)
      const role = asText(message.role).toLowerCase()
      const contentBlocks = Array.isArray(message.content) ? message.content : []
      if (role === 'user' || role === 'assistant') {
        for (const raw of contentBlocks) {
          const block = asRecord(raw)
          if (asText(block.type).toLowerCase() === 'text') {
            const text = asText(block.text)
            if (text) turns.push(turnWithTime(role, text, time))
          }
        }
        const toolCalls = Array.isArray(message.toolCalls) ? message.toolCalls : []
        for (const raw of toolCalls) {
          const call = asRecord(raw)
          const fn = asRecord(call.function)
          const name = asText(call.name, 120) || asText(fn.name, 120) || 'tool'
          const callId = asText(call.id, 200)
          if (callId) names.set(callId, name)
          const rawArgs = call.arguments ?? fn.arguments
          const args = grokFormatArguments(rawArgs) || name
          turns.push(turnWithTime('tool', `[tool ${name}] ${args}`, time))
        }
        continue
      }
      if (role === 'tool') {
        const outputs: string[] = []
        for (const raw of contentBlocks) {
          const block = asRecord(raw)
          if (asText(block.type).toLowerCase() === 'text') {
            const text = asText(block.text, 20_000)
            if (text) outputs.push(text)
          }
        }
        const callId = asText(message.toolCallId, 200)
        const name = names.get(callId) || asText(message.name, 120) || 'tool'
        const text = outputs.join('\n')
        if (text) turns.push(turnWithTime('tool', `[tool result ${name}] ${text}`, time))
      }
    }
  }
  const names2 = isMain ? kimiStateNames(state) : { custom: '', named: '' }
  const cwd = isMain
    ? asText(state.cwd, 500) ||
      asText(state.workDir, 500) ||
      kimiIndexedWorkDir(filePath, sessionId)
    : ''
  const id = isMain ? sessionId : `${sessionId}-${agentName}`
  return finalizeTranscript('kimi', filePath, mtimeMs, {
    id,
    cwd,
    title: names2.custom || names2.named,
    turns,
  })
}
function workBuddyUserText(text: string): string {
  const trimmed = text.trim()
  if (!trimmed) return ''
  const matches = [...trimmed.matchAll(/<user_query>([\s\S]*?)<\/user_query>/gi)]
    .map((match) => (match[1] ?? '').trim())
    .filter(Boolean)
  if (matches.length > 0) return matches.join('\n')
  if (/^@[\w-]+:\S*$/.test(trimmed)) return ''
  if (trimmed.startsWith('<')) return ''
  return trimmed
}

function workBuddyMessageTexts(content: unknown, role: 'user' | 'assistant'): string[] {
  const texts: string[] = []
  const pushText = (raw: unknown, type: string): void => {
    const kind = type.toLowerCase()
    const allowed =
      role === 'user'
        ? kind === 'input_text' || kind === 'text'
        : kind === 'output_text' || kind === 'text'
    if (!allowed) return
    const text = asText(raw)
    if (!text) return
    const cleaned = role === 'user' ? workBuddyUserText(text) : text
    if (cleaned) texts.push(cleaned)
  }
  if (typeof content === 'string') {
    if (role === 'user') pushText(content, 'input_text')
    else {
      const text = content.trim()
      if (text) texts.push(text)
    }
    return texts
  }
  const blocks = Array.isArray(content)
    ? content
    : content && typeof content === 'object'
      ? [content]
      : []
  for (const raw of blocks) {
    if (typeof raw === 'string') {
      if (role === 'user') pushText(raw, 'input_text')
      else if (raw.trim()) texts.push(raw.trim())
      continue
    }
    const block = asRecord(raw)
    pushText(block.text, asText(block.type) || 'text')
  }
  return texts
}

function workBuddyOutputText(value: unknown): string {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return ''
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed) as unknown
        if (parsed && typeof parsed === 'object') return workBuddyOutputText(parsed)
      } catch {
        return trimmed.slice(0, 20_000)
      }
    }
    return trimmed.slice(0, 20_000)
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => workBuddyOutputText(item))
      .filter((text) => text.trim().length > 0)
      .join('\n')
      .slice(0, 20_000)
  }
  const obj = asRecord(value)
  for (const key of ['text', 'output', 'content', 'result']) {
    const candidate = obj[key]
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim().slice(0, 20_000)
  }
  if (value && typeof value === 'object') return safeJson(value, 20_000)
  return ''
}

function parseWorkBuddyTranscript(
  content: string,
  filePath: string,
  mtimeMs = Date.now(),
): LocalTranscript {
  const rows = parseJsonLines(content)
  const base = basename(filePath).replace(/\.jsonl$/i, '') || fallbackId(filePath)
  const parentDir = dirname(filePath)
  const isSubagent = basename(parentDir).toLowerCase() === 'subagents'
  let id = ''
  let cwd = ''
  let customTitle = ''
  let aiTitle = ''
  const names = new Map<string, string>()
  const turns: SessionTurn[] = []
  for (const row of rows) {
    const type = asText(row.type)
    if (!id && asText(row.sessionId)) id = asText(row.sessionId, 200)
    if (!cwd && asText(row.cwd)) cwd = asText(row.cwd, 500)
    if (type === 'custom-title') {
      const value = asText(row.customTitle, 500)
      if (value) customTitle = value
      continue
    }
    if (type === 'ai-title') {
      const value = asText(row.aiTitle, 500)
      if (value) aiTitle = value
      continue
    }
    const time = epochIso(row.timestamp ?? row.time)
    if (type === 'message') {
      const roleRaw = asText(row.role).toLowerCase()
      if (roleRaw !== 'user' && roleRaw !== 'assistant') continue
      for (const text of workBuddyMessageTexts(row.content, roleRaw)) {
        turns.push(turnWithTime(roleRaw, text, time))
      }
      continue
    }
    if (type === 'function_call') {
      const name = asText(row.name, 120) || 'tool'
      const callId = asText(row.callId, 200)
      if (callId) names.set(callId, name)
      const args = grokFormatArguments(row.arguments)
      turns.push(turnWithTime('tool', args ? `[tool ${name}] ${args}` : `[tool ${name}]`, time))
      continue
    }
    if (type === 'function_call_result') {
      const callId = asText(row.callId, 200)
      const name = names.get(callId) || asText(row.name, 120) || 'tool'
      const output = workBuddyOutputText(row.output)
      if (output) turns.push(turnWithTime('tool', `[tool result ${name}] ${output}`, time))
    }
  }
  if (!cwd) {
    const meta = parseJsonRecord(readFileSafe(filePath.replace(/\.jsonl$/i, '.meta.json')))
    if (meta) cwd = asText(meta.cwd, 500)
  }
  let transcriptId = id || base
  if (isSubagent) {
    const parentId = basename(dirname(parentDir)) || 'session'
    transcriptId = `${parentId}-${base}`
  }
  const title = isSubagent ? '' : customTitle || aiTitle
  return finalizeTranscript('workbuddy', filePath, mtimeMs, { id: transcriptId, cwd, title, turns })
}
export function parseTranscriptByAgent(
  agent: SupportedSessionAgent,
  content: string,
  filePath: string,
  mtimeMs = Date.now(),
): LocalTranscript {
  switch (agent) {
    case 'claude-code':
      return parseClaudeCodeTranscript(content, filePath, mtimeMs)
    case 'codex':
      return parseCodexTranscript(content, filePath, mtimeMs)
    case 'pi':
      return parsePiTranscriptLike('pi', content, filePath, mtimeMs)
    case 'oh-my-pi':
      return parsePiTranscriptLike('oh-my-pi', content, filePath, mtimeMs)
    case 'raft':
      return parsePiTranscriptLike('raft', content, filePath, mtimeMs)
    case 'gemini-cli':
      return parseGeminiTranscript(content, filePath, mtimeMs)
    case 'opencode':
      throw new Error('OpenCode sessions live in SQLite or storage JSON; use the OpenCode loader')
    case 'cline':
      return parseClineTranscript(content, filePath, mtimeMs)
    case 'grok':
      return parseGrokTranscript(content, filePath, mtimeMs)
    case 'kimi':
      return parseKimiTranscript(content, filePath, mtimeMs)
    case 'workbuddy':
      return parseWorkBuddyTranscript(content, filePath, mtimeMs)
    case 'qoder':
    case 'qoder-cn':
      return parseClaudeCompatibleTranscript(agent, content, filePath, mtimeMs)
    case 'droid':
      return parseDroidTranscript(content, filePath, mtimeMs)
    case 'devin':
      throw new Error('Devin CLI sessions live in log.jsonl or SQLite; use the Devin loader')
    case 'minimax-code':
      throw new Error(
        'MiniMax Code sessions live in snapshots and messages.jsonl; use the MiniMax loader',
      )
    case 'zcode':
      throw new Error('ZCode sessions live in SQLite; use the ZCode loader')
    case 'kirocrew':
      throw new Error('Kiro Crew sessions live in JSONL transcripts; use the Kiro Crew loader')
    case 'stepcode':
      throw new Error('Step Code sessions live in Pi-format JSONL; use the Step Code loader')
    case 'alma':
      throw new Error('Alma chats live in chat_threads.db; use the Alma loader')
    case 'cindy':
      throw new Error('Cindy sessions live in Pi-format JSONL; use the Cindy loader')
    case 'catpaw':
      throw new Error('CatPaw sessions live in globalCache.sqlite; use the CatPaw loader')
    case 'liveagent':
      throw new Error('LiveAgent sessions live in session.jsonl; use the LiveAgent loader')
    case 'openmausbot':
      throw new Error('OpenMausBot sessions live in messages.db; use the OpenMausBot loader')
    case 'hermes':
      throw new Error('Hermes sessions live in state.db; use the Hermes loader')
    case 'agy':
      throw new Error('Antigravity CLI sessions live in brain/<id> transcripts; use the agy loader')
    case 'antigravity':
      throw new Error(
        'Antigravity app sessions live in conversations/<id>.db; use the Antigravity loader',
      )
    case 'dim':
      throw new Error('Dim alpha sessions live in dimcode.sqlite; use the Dim loader')
    case 'dsh':
      throw new Error('DeepSeek Harness sessions live in session*.jsonl(.zstd); use the DSH loader')
    case 'grok-build':
      throw new Error('Grok Build sessions live in SQLite; use the Grok Build loader')
  }
}

interface CacheEntry {
  stamp: string
  transcript: LocalTranscript | null
}
const transcriptCache = new Map<string, CacheEntry>()

const MAX_OPENCODE_SESSIONS = 500
interface OpenCodeSqliteStatement {
  all(...params: unknown[]): unknown[]
}
interface OpenCodeSqliteDatabase {
  prepare(sql: string): OpenCodeSqliteStatement
  close?: () => void
}
interface OpenCodeSqliteModule {
  DatabaseSync: new (path: string, options?: { readOnly?: boolean }) => OpenCodeSqliteDatabase
}
let openCodeSqlite: OpenCodeSqliteModule | null | undefined
const openCodeCache = new Map<
  string,
  { stamp: string; transcripts: LocalTranscript[]; truncated: boolean }
>()

export function resetSessionContentCacheForTest(): void {
  transcriptCache.clear()
  openCodeCache.clear()
  cursorCache.clear()
}

function loadOpenCodeSqlite(): OpenCodeSqliteModule | null {
  if (openCodeSqlite !== undefined) return openCodeSqlite
  try {
    const require = createRequire(import.meta.url)
    openCodeSqlite = require('node:sqlite') as OpenCodeSqliteModule
  } catch {
    openCodeSqlite = null
  }
  return openCodeSqlite
}

function fileStamp(path: string): string {
  try {
    const st = statSync(path)
    return `${st.mtimeMs}:${st.size}`
  } catch {
    return '-'
  }
}

function querySqliteRows(
  db: OpenCodeSqliteDatabase,
  sql: string,
  ...params: unknown[]
): Record<string, unknown>[] {
  try {
    const rows = db.prepare(sql).all(...params)
    return Array.isArray(rows) ? rows.map(asRecord) : []
  } catch {
    return []
  }
}

function tableColumns(db: OpenCodeSqliteDatabase, table: string): Set<string> {
  return new Set(
    querySqliteRows(db, `PRAGMA table_info(${table})`)
      .map((row) => asText(row.name, 100).toLowerCase())
      .filter(Boolean),
  )
}

function parseJsonRecord(value: unknown): Record<string, unknown> | null {
  const raw = typeof value === 'string' ? value : ''
  if (!raw) return null
  try {
    return asRecord(JSON.parse(raw))
  } catch {
    return null
  }
}

function openCodePartTurns(
  role: 'user' | 'assistant',
  rawPart: unknown,
  time: string | undefined,
): SessionTurn[] {
  const part = asRecord(rawPart)
  if (part.synthetic === true || part.ignored === true) return []
  const type = asText(part.type).toLowerCase()
  if (type === 'text') {
    const text = asText(part.text)
    return text ? [turnWithTime(role, text, time)] : []
  }
  if (type === 'reasoning') return []
  if (type !== 'tool') return []
  const name = asText(part.name, 120) || asText(part.tool, 120) || 'tool'
  const state = asRecord(part.state)
  const turns: SessionTurn[] = []
  if (state.input !== undefined) {
    turns.push(turnWithTime('tool', `[tool ${name}] ${safeJson(state.input, 10_000)}`, time))
  }
  const outputs: string[] = []
  const output = asText(state.output, 20_000)
  if (output) outputs.push(output)
  if (Array.isArray(state.content)) {
    for (const item of state.content) {
      const c = asRecord(item)
      if (asText(c.type).toLowerCase() === 'text') {
        const text = asText(c.text, 20_000)
        if (text) outputs.push(text)
      }
    }
  }
  if (outputs.length > 0) {
    turns.push(turnWithTime('tool', `[tool result ${name}] ${outputs.join('\n')}`, time))
  }
  return turns
}

function openCodeV2MessageTurns(
  role: 'user' | 'assistant',
  data: Record<string, unknown>,
  time: string | undefined,
): SessionTurn[] {
  if (role === 'user') {
    const text =
      asText(data.text) ||
      (Array.isArray(data.content)
        ? data.content
            .map((p) => asText(asRecord(p).text))
            .filter(Boolean)
            .join('\n')
        : '')
    return text ? [turnWithTime('user', text, time)] : []
  }
  const content = Array.isArray(data.content) ? data.content : []
  if (content.length > 0) {
    const turns: SessionTurn[] = []
    for (const part of content) turns.push(...openCodePartTurns('assistant', part, time))
    return turns
  }
  const text = asText(data.text)
  return text ? [turnWithTime('assistant', text, time)] : []
}

function withOpenCodeSessionUpdated(
  transcript: LocalTranscript,
  updatedMs: number,
): LocalTranscript {
  if (updatedMs > 0) {
    const iso = isoTime(updatedMs)
    if (iso && Date.parse(iso) > Date.parse(transcript.updatedAt)) transcript.updatedAt = iso
  }
  return transcript
}

function parseOpenCodeDatabase(
  dbPath: string,
  maxSessions: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const sqlite = loadOpenCodeSqlite()
  const transcripts: LocalTranscript[] = []
  let truncated = false
  if (!sqlite) return { transcripts, truncated }
  let db: OpenCodeSqliteDatabase
  try {
    db = new sqlite.DatabaseSync(dbPath, { readOnly: true })
  } catch {
    return { transcripts, truncated }
  }
  try {
    const tables = new Set(
      querySqliteRows(db, "SELECT name FROM sqlite_master WHERE type = 'table'").map((row) =>
        asText(row.name, 100).toLowerCase(),
      ),
    )
    let dbMtimeMs = Date.now()
    try {
      dbMtimeMs = statSync(dbPath).mtimeMs
    } catch {
      // 使用当前时间兜底
    }
    const addSession = (
      id: string,
      title: string,
      cwd: string,
      updatedMs: number,
      turns: SessionTurn[],
    ): void => {
      if (!id || turns.length === 0) return
      const transcript = finalizeTranscript('opencode', dbPath, dbMtimeMs, {
        id,
        cwd,
        title,
        turns,
      })
      transcripts.push(withOpenCodeSessionUpdated(transcript, updatedMs))
    }

    if (tables.has('session_v2') && tables.has('session_message')) {
      const sessionCols = tableColumns(db, 'session_v2')
      const messageCols = tableColumns(db, 'session_message')
      const titleExpr = sessionCols.has('title') ? 'title' : "'' AS title"
      const cwdExpr = sessionCols.has('directory') ? 'directory AS cwd' : "'' AS cwd"
      const updatedCol = sessionCols.has('time_updated')
        ? 'time_updated'
        : sessionCols.has('time_created')
          ? 'time_created'
          : ''
      const updatedExpr = updatedCol ? `${updatedCol} AS updated_ms` : '0 AS updated_ms'
      const countRow = querySqliteRows(db, 'SELECT COUNT(*) AS n FROM session_v2')[0]
      if (Number(countRow?.n ?? 0) > maxSessions) truncated = true
      const orderExpr = updatedCol ? `ORDER BY ${updatedCol} DESC` : ''
      const sessions = querySqliteRows(
        db,
        `SELECT id, ${titleExpr}, ${cwdExpr}, ${updatedExpr} FROM session_v2 ${orderExpr} LIMIT ${maxSessions}`,
      )
      const seqExpr = messageCols.has('seq') ? 'seq' : 'rowid'
      const createdExpr = messageCols.has('time_created') ? ', time_created AS created_ms' : ''
      for (const row of sessions) {
        const sid = asText(row.id, 200)
        if (!sid) continue
        const rows = querySqliteRows(
          db,
          `SELECT type, data${createdExpr} FROM session_message WHERE session_id = ? AND type IN ('user', 'assistant') ORDER BY ${seqExpr}`,
          sid,
        )
        const turns: SessionTurn[] = []
        for (const msgRow of rows) {
          const role = asText(msgRow.type).toLowerCase()
          if (role !== 'user' && role !== 'assistant') continue
          const data = parseJsonRecord(msgRow.data)
          if (!data) continue
          const time =
            isoTime(asRecord(data.time).created) ??
            isoTime(msgRow.created_ms) ??
            isoTime(asRecord(data.time).completed)
          turns.push(...openCodeV2MessageTurns(role, data, time))
        }
        addSession(
          sid,
          asText(row.title, 500),
          asText(row.cwd, 500),
          Number(row.updated_ms ?? 0),
          turns,
        )
      }
    }

    if (tables.has('session') && tables.has('message') && tables.has('part')) {
      const v2Ids =
        tables.has('session_v2') && tables.has('session_message')
          ? new Set(
              querySqliteRows(db, 'SELECT id FROM session_v2')
                .map((row) => asText(row.id, 200))
                .filter(Boolean),
            )
          : new Set<string>()
      const sessionCols = tableColumns(db, 'session')
      const titleExpr = sessionCols.has('title') ? 'title' : "'' AS title"
      const cwdExpr = sessionCols.has('directory') ? 'directory AS cwd' : "'' AS cwd"
      const updatedCol = sessionCols.has('time_updated')
        ? 'time_updated'
        : sessionCols.has('time_created')
          ? 'time_created'
          : ''
      const updatedExpr = updatedCol ? `${updatedCol} AS updated_ms` : '0 AS updated_ms'
      const orderExpr = updatedCol ? `ORDER BY ${updatedCol} DESC` : ''
      const total = querySqliteRows(db, 'SELECT COUNT(*) AS n FROM session')[0]
      if (Number(total?.n ?? 0) > maxSessions) truncated = true
      const sessions = querySqliteRows(
        db,
        `SELECT id, ${titleExpr}, ${cwdExpr}, ${updatedExpr} FROM session ${orderExpr} LIMIT ${maxSessions * 2}`,
      )
      let added = 0
      for (const row of sessions) {
        if (added >= maxSessions) {
          truncated = true
          break
        }
        const sid = asText(row.id, 200)
        if (!sid || v2Ids.has(sid)) continue
        const rawMessages = querySqliteRows(
          db,
          'SELECT data FROM message WHERE session_id = ?',
          sid,
        )
        const messages = rawMessages
          .map((msgRow) => parseJsonRecord(msgRow.data))
          .filter((msg): msg is Record<string, unknown> => msg !== null)
          .map((msg) => ({
            id: asText(msg.id, 200),
            role: asText(msg.role).toLowerCase(),
            model: asText(msg.modelID, 200) || asText(msg.modelId, 200),
            created: Number(asRecord(msg.time).created ?? 0),
          }))
          .sort((a, b) => a.created - b.created || a.id.localeCompare(b.id))
        const turns: SessionTurn[] = []
        for (const msg of messages) {
          const role = msg.role === 'user' ? 'user' : msg.role === 'assistant' ? 'assistant' : ''
          if (!role || !msg.id) continue
          const time = isoTime(msg.created)
          const rawParts = querySqliteRows(
            db,
            'SELECT data FROM part WHERE message_id = ? ORDER BY id',
            msg.id,
          )
          for (const partRow of rawParts) {
            const part = parseJsonRecord(partRow.data)
            if (part) turns.push(...openCodePartTurns(role, part, time))
          }
        }
        if (turns.length > 0) {
          addSession(
            sid,
            asText(row.title, 500),
            asText(row.cwd, 500),
            Number(row.updated_ms ?? 0),
            turns,
          )
          added += 1
        }
      }
    }
  } catch {
    // 损坏或版本不兼容的数据库直接跳过
  } finally {
    try {
      db.close?.()
    } catch {
      // 忽略关闭失败
    }
  }
  transcripts.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  return { transcripts, truncated }
}

function collectJsonFiles(root: string, max: number, out: string[], depth = 0): void {
  if (out.length >= max || depth > 5 || !existsSync(root)) return
  let entries
  try {
    entries = readdirSync(root, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    if (out.length >= max) return
    const full = join(root, entry.name)
    if (entry.isDirectory()) collectJsonFiles(full, max, out, depth + 1)
    else if (entry.isFile() && entry.name.toLowerCase().endsWith('.json')) out.push(full)
  }
}

function parseOpenCodeLegacyRoot(
  storageRoot: string,
  maxSessions: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const transcripts: LocalTranscript[] = []
  let truncated = false
  const sessionFiles: string[] = []
  collectJsonFiles(join(storageRoot, 'session'), maxSessions + 1, sessionFiles)
  if (sessionFiles.length > maxSessions) truncated = true
  const infos: Array<{
    file: string
    mtimeMs: number
    id: string
    title: string
    cwd: string
    updatedMs: number
  }> = []
  for (const file of sessionFiles) {
    const info = parseJsonRecord(readFileSafe(file))
    if (!info) continue
    let mtimeMs = Date.now()
    try {
      mtimeMs = statSync(file).mtimeMs
    } catch {
      // 忽略
    }
    const id = asText(info.id, 200) || basename(file).replace(/\.json$/i, '')
    if (!id) continue
    infos.push({
      file,
      mtimeMs,
      id,
      title: asText(info.title, 500),
      cwd: asText(info.directory, 500),
      updatedMs: Number(asRecord(info.time).updated ?? 0),
    })
  }
  infos.sort((a, b) => b.updatedMs - a.updatedMs || b.mtimeMs - a.mtimeMs)
  for (const info of infos.slice(0, maxSessions)) {
    const msgDir = join(storageRoot, 'message', info.id)
    let msgFiles: string[] = []
    try {
      msgFiles = readdirSync(msgDir)
        .filter((name) => name.toLowerCase().endsWith('.json'))
        .map((name) => join(msgDir, name))
    } catch {
      msgFiles = []
    }
    const messages = msgFiles
      .map((file) => ({ file, msg: parseJsonRecord(readFileSafe(file)) }))
      .filter(
        (entry): entry is { file: string; msg: Record<string, unknown> } => entry.msg !== null,
      )
      .map(({ file, msg }) => ({
        id: asText(msg.id, 200) || basename(file).replace(/\.json$/i, ''),
        role: asText(msg.role).toLowerCase(),
        created: Number(asRecord(msg.time).created ?? 0),
        time: isoTime(asRecord(msg.time).created),
      }))
      .sort((a, b) => a.created - b.created || a.id.localeCompare(b.id))
    const turns: SessionTurn[] = []
    for (const msg of messages) {
      const role = msg.role === 'user' ? 'user' : msg.role === 'assistant' ? 'assistant' : ''
      if (!role || !msg.id) continue
      const partDir = join(storageRoot, 'part', msg.id)
      let partFiles: string[] = []
      try {
        partFiles = readdirSync(partDir)
          .filter((name) => name.toLowerCase().endsWith('.json'))
          .sort()
          .map((name) => join(partDir, name))
      } catch {
        partFiles = []
      }
      for (const partFile of partFiles) {
        const part = parseJsonRecord(readFileSafe(partFile))
        if (part) turns.push(...openCodePartTurns(role, part, msg.time))
      }
    }
    if (turns.length === 0) continue
    const transcript = finalizeTranscript('opencode', info.file, info.mtimeMs, {
      id: info.id,
      cwd: info.cwd,
      title: info.title,
      turns,
    })
    transcripts.push(withOpenCodeSessionUpdated(transcript, info.updatedMs))
  }
  transcripts.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  return { transcripts, truncated }
}

interface CursorPbFields {
  vals: Buffer[]
  varint: number
}

function cursorPbFields(buf: Buffer, bytesField: number, varField: number): CursorPbFields {
  const vals: Buffer[] = []
  let varint = 0
  let i = 0
  const readVarint = (): bigint | null => {
    let result = 0n
    let shift = 0n
    while (i < buf.length && shift < 70n) {
      const byte = buf[i++]!
      result |= BigInt(byte & 0x7f) << shift
      if ((byte & 0x80) === 0) return result
      shift += 7n
    }
    return null
  }
  while (i < buf.length) {
    const key = readVarint()
    if (key === null) break
    const num = Number(key >> 3n)
    const typ = Number(key & 7n)
    if (typ === 0) {
      const value = readVarint()
      if (value === null) break
      if (num === varField) varint = Number(value)
    } else if (typ === 1) {
      if (i + 8 > buf.length) break
      i += 8
    } else if (typ === 2) {
      const length = readVarint()
      if (length === null) break
      const len = Number(length)
      if (len < 0 || i + len > buf.length) break
      if (num === bytesField) vals.push(buf.subarray(i, i + len))
      i += len
    } else if (typ === 5) {
      if (i + 4 > buf.length) break
      i += 4
    } else {
      break
    }
  }
  return { vals, varint }
}

function cursorReadBlob(db: OpenCodeSqliteDatabase, id: Buffer | string): Buffer | null {
  const hex = typeof id === 'string' ? id.trim().toLowerCase() : id.toString('hex')
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-f]+$/.test(hex)) return null
  const rows = querySqliteRows(db, 'SELECT data FROM blobs WHERE id = ?', hex)
  const data = rows[0]?.data
  if (data instanceof Uint8Array) return Buffer.from(data)
  if (typeof data === 'string') return Buffer.from(data, 'binary')
  return null
}

function openCursorSqliteCopy(
  dbPath: string,
  prefix: string,
  copyName: string,
  directReadOnlyIfLive: boolean,
): {
  db: OpenCodeSqliteDatabase
  cleanup: () => void
} | null {
  const sqlite = loadOpenCodeSqlite()
  if (!sqlite) return null
  if (directReadOnlyIfLive && existsSync(`${dbPath}-wal`) && existsSync(`${dbPath}-shm`)) {
    try {
      const db = new sqlite.DatabaseSync(dbPath, { readOnly: true })
      return {
        db,
        cleanup: () => {
          try {
            db.close?.()
          } catch {
            // 忽略关闭失败
          }
        },
      }
    } catch {
      // 直读失败时回退到临时副本
    }
  }
  let dir = ''
  try {
    dir = mkdtempSync(join(tmpdir(), prefix))
    const copy = join(dir, copyName)
    copyFileSync(dbPath, copy)
    const wal = `${dbPath}-wal`
    if (existsSync(wal)) copyFileSync(wal, `${copy}-wal`)
    const db = new sqlite.DatabaseSync(copy)
    return {
      db,
      cleanup: () => {
        try {
          db.close?.()
        } catch {
          // 忽略关闭失败
        }
        try {
          rmSync(dir, { recursive: true, force: true })
        } catch {
          // 忽略临时目录清理失败
        }
      },
    }
  } catch {
    if (dir) {
      try {
        rmSync(dir, { recursive: true, force: true })
      } catch {
        // 忽略清理失败
      }
    }
    return null
  }
}

function openCursorStoreCopy(dbPath: string): {
  db: OpenCodeSqliteDatabase
  cleanup: () => void
} | null {
  return openCursorSqliteCopy(dbPath, 'ihui-cursor-store-', 'store.db', false)
}

function defaultCursorEditorDbPath(env: NodeJS.ProcessEnv): string {
  const override = String(env.MAGPIE_CURSOR_EDITOR_DB ?? '').trim()
  if (override) return expandTildePath(override)
  if (process.platform === 'win32') {
    const appData = String(env.APPDATA ?? '').trim()
    return join(
      appData || join(homedir(), 'AppData', 'Roaming'),
      'Cursor',
      'User',
      'globalStorage',
      'state.vscdb',
    )
  }
  if (process.platform === 'darwin') {
    return join(
      homedir(),
      'Library',
      'Application Support',
      'Cursor',
      'User',
      'globalStorage',
      'state.vscdb',
    )
  }
  const xdg = String(env.XDG_CONFIG_HOME ?? '').trim()
  return join(xdg || join(homedir(), '.config'), 'Cursor', 'User', 'globalStorage', 'state.vscdb')
}

function defaultCursorProjectDirs(env: NodeJS.ProcessEnv): string[] {
  const split = (value: string | undefined): string[] =>
    String(value ?? '')
      .split(/[;,]/)
      .map((item) => item.trim())
      .filter(Boolean)
  const override = split(env.MAGPIE_CURSOR_PROJECTS_DIR)
  if (override.length > 0) return override.map((item) => expandTildePath(item))
  const base = env.CURSOR_CONFIG_DIR
    ? expandTildePath(env.CURSOR_CONFIG_DIR)
    : env.XDG_CONFIG_HOME
      ? join(env.XDG_CONFIG_HOME, 'cursor')
      : join(homedir(), '.cursor')
  return [join(base, 'projects')]
}

function defaultGrokDesktopSessionDirs(env: NodeJS.ProcessEnv): string[] {
  const split = (value: string | undefined): string[] =>
    String(value ?? '')
      .split(/[;,]/)
      .map((item) => item.trim())
      .filter(Boolean)
  const override = split(env.MAGPIE_GROK_DESKTOP_SESSIONS_DIR)
  if (override.length > 0) return override.map((item) => expandTildePath(item))
  const home = String(env.GROK_HOME ?? '').trim()
  const base = home ? expandTildePath(home) : join(homedir(), '.grok')
  return [join(base, 'agent-host-daemon', 'sessions')]
}

function sqliteUtf8(raw: unknown): string | null {
  if (typeof raw === 'string') return raw
  if (raw instanceof Uint8Array) return Buffer.from(raw).toString('utf8')
  return null
}

interface CursorEditorMeta {
  id: string
  name: string
  created: number
  updated: number
  headers: string[]
  cwd: string
}

function cursorSafeId(id: string): boolean {
  return /^[A-Za-z0-9._-]+$/.test(id)
}

function parseCursorComposerMeta(raw: unknown): CursorEditorMeta | null {
  const text = sqliteUtf8(raw)
  if (!text) return null
  let parsed: Record<string, unknown>
  try {
    parsed = asRecord(JSON.parse(text) as unknown)
  } catch {
    return null
  }
  const id = asText(parsed.composerId, 200)
  if (!id || !cursorSafeId(id)) return null
  const headersRaw = Array.isArray(parsed.fullConversationHeadersOnly)
    ? parsed.fullConversationHeadersOnly
    : []
  const headers = headersRaw.map((item) => asText(asRecord(item).bubbleId, 200)).filter(Boolean)
  const workspace = asRecord(parsed.workspaceIdentifier)
  const uri = asRecord(workspace.uri)
  return {
    id,
    name: asText(parsed.name, 500),
    created: Number(parsed.createdAt) || 0,
    updated: Number(parsed.lastUpdatedAt) || 0,
    headers,
    cwd: asText(uri.fsPath, 500),
  }
}

function readCursorEditorMetas(db: OpenCodeSqliteDatabase): Map<string, CursorEditorMeta> {
  const metas = new Map<string, CursorEditorMeta>()
  const rows = querySqliteRows(
    db,
    "SELECT value FROM cursorDiskKV WHERE key >= 'composerData:' AND key < 'composerData;'",
  )
  for (const row of rows) {
    const meta = parseCursorComposerMeta(row.value)
    if (meta) metas.set(meta.id, meta)
  }
  return metas
}

function parseCursorEditorTranscript(
  db: OpenCodeSqliteDatabase,
  dbPath: string,
  meta: CursorEditorMeta,
  mtimeMs: number,
): LocalTranscript | null {
  if (meta.headers.length === 0) return null
  const turns: SessionTurn[] = []
  const prefix = `bubbleId:${meta.id}:`
  const fallbackAt = epochIso(Math.max(meta.created, meta.updated)) ?? isoTime(mtimeMs)
  for (let start = 0; start < meta.headers.length; start += 200) {
    const chunk = meta.headers.slice(start, start + 200)
    const keys: string[] = []
    const seen = new Set<string>()
    for (const header of chunk) {
      if (!header || !cursorSafeId(header)) continue
      const key = `${prefix}${header}`
      if (seen.has(key)) continue
      seen.add(key)
      keys.push(key)
    }
    if (keys.length === 0) continue
    const placeholders = keys.map(() => '?').join(',')
    const rows = querySqliteRows(
      db,
      `SELECT key, value FROM cursorDiskKV WHERE key IN (${placeholders})`,
      ...keys,
    )
    const values = new Map<string, unknown>()
    for (const row of rows) {
      const key = asText(row.key, 300)
      if (key) values.set(key, row.value)
    }
    for (const header of chunk) {
      const raw = values.get(`${prefix}${header}`)
      const text = sqliteUtf8(raw)
      if (!text) continue
      let bubble: Record<string, unknown>
      try {
        bubble = asRecord(JSON.parse(text) as unknown)
      } catch {
        continue
      }
      const type = Number(bubble.type)
      const bubbleText = asText(bubble.text, MAX_TURN_CHARS)
      if (!bubbleText.trim()) continue
      const at = epochIso(bubble.createdAt) ?? fallbackAt
      if (type === 1) {
        const typed = cursorTypedText(bubbleText)
        if (typed) turns.push(turnWithTime('user', typed, at ?? undefined))
      } else if (type === 2) {
        turns.push(turnWithTime('assistant', bubbleText, at ?? undefined))
      }
    }
  }
  const updatedRaw = meta.updated || meta.created
  const filePath = `${dbPath}#${meta.id}`
  const transcript = finalizeTranscript('grok-build', filePath, mtimeMs, {
    id: meta.id,
    cwd: meta.cwd,
    title: cursorTitleOf(meta.name),
    turns,
  })
  if (transcript.turns.length === 0) return null
  if (updatedRaw > 0) {
    const updatedIso = epochIso(updatedRaw)
    if (updatedIso) transcript.updatedAt = updatedIso
  }
  return transcript
}

function parseCursorLooseTranscript(
  filePath: string,
  id: string,
  mtimeMs: number,
): LocalTranscript | null {
  const content = readFileSafe(filePath)
  if (!content) return null
  const turns: SessionTurn[] = []
  for (const line of content.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    let row: Record<string, unknown>
    try {
      row = asRecord(JSON.parse(trimmed) as unknown)
    } catch {
      continue
    }
    const role = asText(row.role).toLowerCase()
    if (role !== 'user' && role !== 'assistant') continue
    const message = asRecord(row.message)
    const parts = cursorMessageParts(message.content)
    const text = parts
      .filter((part) => {
        const type = asText(part.type).toLowerCase()
        return !type || type === 'text'
      })
      .map((part) => asText(part.text, MAX_TURN_CHARS))
      .join('')
    if (!text.trim()) continue
    if (role === 'user') {
      const typed = cursorTypedText(text)
      if (typed) turns.push({ role: 'user', text: typed })
    } else {
      turns.push({ role: 'assistant', text })
    }
  }
  if (turns.length === 0) return null
  return finalizeTranscript('grok-build', filePath, mtimeMs, { id, cwd: '', title: '', turns })
}

function listCursorLooseTranscripts(
  roots: string[],
  maxFiles: number,
): { files: TranscriptFile[]; truncated: boolean } {
  const found = new Map<string, TranscriptFile>()
  const walk = (root: string, dir: string, depth: number): void => {
    if (depth > 6 || !existsSync(dir)) return
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(root, full, depth + 1)
        continue
      }
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.jsonl')) continue
      const segments = full.slice(root.length).split(/[\\/]/).filter(Boolean)
      const marker = segments.lastIndexOf('agent-transcripts')
      if (marker < 0) continue
      const tail = segments.length - marker - 1
      if (tail !== 1 && tail !== 2) continue
      const id = entry.name.replace(/\.jsonl$/i, '')
      if (!cursorSafeId(id)) continue
      try {
        const st = statSync(full)
        if (st.size <= 0 || st.size > MAX_SESSION_FILE_BYTES) continue
        const existing = found.get(id)
        if (!existing || st.mtimeMs > existing.mtimeMs) {
          found.set(id, { path: resolve(full), size: st.size, mtimeMs: st.mtimeMs })
        }
      } catch {
        // 忽略不可读文件
      }
    }
  }
  for (const raw of roots) {
    const root = resolve(raw)
    walk(root, root, 0)
  }
  const all = [...found.values()].sort((a, b) => b.mtimeMs - a.mtimeMs)
  return { files: all.slice(0, maxFiles), truncated: all.length > maxFiles }
}
function cursorMetaValue(raw: unknown): Record<string, unknown> | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  let text = trimmed
  if (!trimmed.startsWith('{')) {
    try {
      text = Buffer.from(trimmed, 'hex').toString('utf8')
    } catch {
      return null
    }
  }
  try {
    return asRecord(JSON.parse(text) as unknown)
  } catch {
    return null
  }
}

const CURSOR_CONTEXT_TAGS =
  'user_info|project_layout|rules|always_applied_workspace_rules|agent_requestable_workspace_rules|user_rules|agent_skills|available_skills|open_and_recently_viewed_files|system_reminder|system-reminder|instructions_update|mcp_instructions|mcp_file_system|mcp_file_system_servers|git_status|agent_transcripts|cursor_rules_context|attached_files|system_notification|task_notification|agent_notification'
const CURSOR_CONTEXT_RE = new RegExp(
  `<(${CURSOR_CONTEXT_TAGS})(?:\\s[^>]*)?>[\\s\\S]*?</(${CURSOR_CONTEXT_TAGS})>`,
  'g',
)

function cursorTypedText(all: string): string {
  const matches = [...all.matchAll(/<user_query>([\s\S]*?)<\/user_query>/gi)]
    .map((match) => (match[1] ?? '').trim())
    .filter(Boolean)
  if (matches.length > 0) return matches.join('\n')
  const rest = all.replace(CURSOR_CONTEXT_RE, '').trim()
  if (rest.startsWith('<')) return ''
  return rest
}

function cursorMessageParts(content: unknown): Array<Record<string, unknown>> {
  if (typeof content === 'string') return [{ type: 'text', text: content }]
  if (!Array.isArray(content)) return []
  return content.map((item) =>
    typeof item === 'string' ? { type: 'text', text: item } : asRecord(item),
  )
}

function cursorTitleOf(raw: unknown): string {
  const title = asText(raw, 500)
  return title.toLowerCase() === 'new agent' ? '' : title
}

function parseCursorStoreTranscript(dbPath: string, mtimeMs: number): LocalTranscript | null {
  const folderDir = dirname(dbPath)
  const folderId = basename(folderDir)
  if (!/^[A-Za-z0-9._-]+$/.test(folderId)) return null
  const metaFile = parseJsonRecord(readFileSafe(join(folderDir, 'meta.json'))) ?? {}
  const opened = openCursorStoreCopy(dbPath)
  if (!opened) return null
  try {
    const metaRow = querySqliteRows(opened.db, "SELECT value FROM meta WHERE key = '0'")[0]
    const meta = cursorMetaValue(metaRow?.value)
    if (!meta) return null
    const rootHex = asText(meta.latestRootBlobId, 200).trim().toLowerCase()
    if (!rootHex || rootHex.length % 2 !== 0 || !/^[0-9a-f]+$/.test(rootHex)) return null
    const rootBlob = cursorReadBlob(opened.db, rootHex)
    if (!rootBlob) return null
    const stateFields = cursorPbFields(rootBlob, -1, 26)
    const ids: Buffer[] = []
    const archives = cursorPbFields(rootBlob, 13, 0).vals
    for (const archiveId of archives) {
      const archive = cursorReadBlob(opened.db, archiveId)
      if (!archive) continue
      ids.push(...cursorPbFields(archive, 1, 0).vals)
    }
    ids.push(...cursorPbFields(rootBlob, 1, 0).vals)
    const updatedRaw =
      metaFile.updatedAtMs ??
      metaFile.createdAtMs ??
      meta.createdAt ??
      (stateFields.varint || mtimeMs)
    const updatedIso = epochIso(updatedRaw) ?? isoTime(mtimeMs) ?? new Date(mtimeMs).toISOString()
    const turns: SessionTurn[] = []
    for (const messageId of ids) {
      const blob = cursorReadBlob(opened.db, messageId)
      if (!blob) continue
      let parsed: Record<string, unknown>
      try {
        parsed = asRecord(JSON.parse(blob.toString('utf8')) as unknown)
      } catch {
        continue
      }
      const role = asText(parsed.role).toLowerCase()
      if (role === 'system') continue
      const parts = cursorMessageParts(parsed.content)
      if (role === 'user') {
        const typed = cursorTypedText(
          parts
            .filter((part) => asText(part.type).toLowerCase() === 'text')
            .map((part) => asText(part.text, MAX_TURN_CHARS))
            .join('\n'),
        )
        if (typed) turns.push(turnWithTime('user', typed, updatedIso))
        continue
      }
      if (role !== 'assistant' && role !== 'tool') continue
      for (const part of parts) {
        const type = asText(part.type).toLowerCase()
        if (type === 'text') {
          const text = asText(part.text)
          if (!text) continue
          if (role === 'tool') turns.push(turnWithTime('tool', text, updatedIso))
          else turns.push(turnWithTime('assistant', text, updatedIso))
        } else if (type === 'tool-call') {
          const name = asText(part.toolName, 120) || 'tool'
          const args = grokFormatArguments(part.input ?? part.args)
          turns.push(
            turnWithTime('tool', args ? `[tool ${name}] ${args}` : `[tool ${name}]`, updatedIso),
          )
        } else if (type === 'tool-result') {
          const name = asText(part.toolName, 120) || 'tool'
          const output = workBuddyOutputText(part.result ?? part.output)
          if (output)
            turns.push(turnWithTime('tool', `[tool result ${name}] ${output}`, updatedIso))
        }
      }
    }
    const title = cursorTitleOf(metaFile.title) || cursorTitleOf(meta.name)
    const cwd = asText(metaFile.cwd, 500)
    return finalizeTranscript('grok-build', dbPath, mtimeMs, { id: folderId, cwd, title, turns })
  } catch {
    return null
  } finally {
    opened.cleanup()
  }
}

function listCursorStores(
  roots: string[],
  maxFiles: number,
): { files: TranscriptFile[]; truncated: boolean } {
  const found = new Map<string, TranscriptFile>()
  const walk = (root: string, depth: number): void => {
    if (depth > 8 || !existsSync(root)) return
    let entries
    try {
      entries = readdirSync(root, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const full = join(root, entry.name)
      if (entry.isDirectory()) walk(full, depth + 1)
      else if (entry.isFile() && entry.name.toLowerCase() === 'store.db') {
        try {
          const st = statSync(full)
          if (st.size > 0 && st.size <= MAX_SESSION_FILE_BYTES) {
            found.set(resolve(full), {
              path: resolve(full),
              size: st.size,
              mtimeMs: st.mtimeMs,
            })
          }
        } catch {
          // 忽略不可读文件
        }
      }
    }
  }
  for (const root of roots) walk(resolve(root), 0)
  const all = [...found.values()].sort((a, b) => b.mtimeMs - a.mtimeMs)
  return { files: all.slice(0, maxFiles), truncated: all.length > maxFiles }
}

const cursorCache = new Map<string, { stamp: string; transcript: LocalTranscript | null }>()

function loadCursorTranscriptFile(file: TranscriptFile): LocalTranscript | null {
  const stamp = [
    file.mtimeMs,
    file.size,
    fileStamp(`${file.path}-wal`),
    fileStamp(`${file.path}-shm`),
    fileStamp(join(dirname(file.path), 'meta.json')),
  ].join('|')
  const cached = cursorCache.get(file.path)
  if (cached && cached.stamp === stamp) return cached.transcript
  const transcript = parseCursorStoreTranscript(file.path, file.mtimeMs)
  if (cursorCache.size > 500) cursorCache.clear()
  cursorCache.set(file.path, { stamp, transcript })
  return transcript
}

function loadCursorTranscripts(
  env: NodeJS.ProcessEnv,
  rootsOverride: string[] | undefined,
  maxFiles: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const roots =
    rootsOverride && rootsOverride.length > 0 ? rootsOverride : defaultCursorSessionDirs(env)
  const listed = listCursorStores(roots, maxFiles)
  const transcripts: LocalTranscript[] = []
  const seenIds = new Set<string>()
  let truncated = listed.truncated
  const desktopListed = listGrokDesktopSessions(defaultGrokDesktopSessionDirs(env), maxFiles)
  if (desktopListed.truncated) truncated = true
  for (const session of desktopListed.files) {
    const transcript = parseGrokDesktopTranscript(session.dir, session.id, session.mtimeMs)
    if (transcript && transcript.turns.length > 0) {
      transcripts.push(transcript)
      seenIds.add(transcript.id)
    }
  }
  for (const file of listed.files) {
    const transcript = loadCursorTranscriptFile(file)
    if (transcript && transcript.turns.length > 0) {
      transcripts.push(transcript)
      seenIds.add(transcript.id)
    }
  }

  const editorDbPath = defaultCursorEditorDbPath(env)
  let editorOpened: { db: OpenCodeSqliteDatabase; cleanup: () => void } | null = null
  let editorMetas = new Map<string, CursorEditorMeta>()
  let editorMtimeMs = 0
  try {
    if (existsSync(editorDbPath)) {
      const st = statSync(editorDbPath)
      if (st.size > 0) {
        editorMtimeMs = st.mtimeMs
        editorOpened = openCursorSqliteCopy(
          editorDbPath,
          'ihui-cursor-editor-',
          'state.vscdb',
          true,
        )
      }
    }
    if (editorOpened) {
      try {
        editorMetas = readCursorEditorMetas(editorOpened.db)
      } catch {
        editorMetas = new Map()
      }
    }

    const loose = listCursorLooseTranscripts(defaultCursorProjectDirs(env), maxFiles)
    if (loose.truncated) truncated = true
    for (const file of loose.files) {
      const id = basename(file.path).replace(/\.jsonl$/i, '')
      if (!cursorSafeId(id) || seenIds.has(id)) continue
      if (editorOpened && editorMetas.has(id)) continue
      const transcript = parseCursorLooseTranscript(file.path, id, file.mtimeMs)
      if (transcript && transcript.turns.length > 0) transcripts.push(transcript)
      seenIds.add(id)
    }

    if (editorOpened) {
      const ordered = [...editorMetas.values()]
        .filter((meta) => meta.headers.length > 0)
        .sort((a, b) => Math.max(b.updated, b.created) - Math.max(a.updated, a.created))
      if (ordered.length > maxFiles) truncated = true
      for (const meta of ordered.slice(0, maxFiles)) {
        if (seenIds.has(meta.id)) continue
        const transcript = parseCursorEditorTranscript(
          editorOpened.db,
          editorDbPath,
          meta,
          editorMtimeMs,
        )
        if (transcript && transcript.turns.length > 0) {
          transcripts.push(transcript)
          seenIds.add(meta.id)
        }
      }
    }
  } catch {
    // 编辑器库读取失败不影响 CLI 会话与其他来源
  } finally {
    editorOpened?.cleanup()
  }

  transcripts.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  return { transcripts, truncated }
}

function grokDesktopContextBody(rest: string, tag: string): { body: string; tail: string } | null {
  let depth = 1
  let cursor = 0
  while (cursor < rest.length) {
    const lt = rest.indexOf('<', cursor)
    if (lt < 0) return null
    const tail = rest.slice(lt)
    const close = /^<\/([a-zA-Z0-9_-]+)\s*>/.exec(tail)
    if (close && (close[1] ?? '').toLowerCase() === tag) {
      depth -= 1
      if (depth === 0) {
        return {
          body: rest.slice(0, lt),
          tail: rest.slice(lt + close[0].length),
        }
      }
      cursor = lt + close[0].length
      continue
    }
    const open = /^<([a-zA-Z0-9_-]+)(?:\s[^>]*)?>/.exec(tail)
    if (open && (open[1] ?? '').toLowerCase() === tag && !open[0].endsWith('/>')) {
      depth += 1
      cursor = lt + open[0].length
      continue
    }
    cursor = lt + 1
  }
  return null
}

function grokDesktopStampToIso(raw: string): string {
  const match =
    /^[A-Za-z]+,\s+([A-Za-z]{3})\s+(\d{1,2}),\s+(\d{4}),\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)\s+\(UTC([+-])(\d{1,2})(?::(\d{2}))?\)$/i.exec(
      raw.trim(),
    )
  if (!match) return ''
  const month = [
    'jan',
    'feb',
    'mar',
    'apr',
    'may',
    'jun',
    'jul',
    'aug',
    'sep',
    'oct',
    'nov',
    'dec',
  ].indexOf((match[1] ?? '').toLowerCase())
  if (month < 0) return ''
  let hour = Number(match[4])
  const minute = Number(match[5])
  const second = Number(match[6] ?? '0')
  const meridiem = (match[7] ?? '').toUpperCase()
  if (meridiem === 'PM' && hour < 12) hour += 12
  if (meridiem === 'AM' && hour === 12) hour = 0
  if (hour > 23 || minute > 59 || second > 59) return ''
  const sign = match[8] === '-' ? -1 : 1
  const offsetHours = Number(match[9])
  const offsetMinutes = Number(match[10] ?? '0')
  if (offsetHours > 14 || offsetMinutes > 59) return ''
  const utc =
    Date.UTC(Number(match[3]), month, Number(match[2]), hour, minute, second) -
    sign * (offsetHours * 60 + offsetMinutes) * 60_000
  const date = new Date(utc)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString()
}

function grokDesktopTypedPrompt(raw: string): { text: string; time: string } | null {
  let rest = raw.trim()
  let time = ''
  let mcpListing = false
  for (let guard = 0; guard < 96 && rest.startsWith('<'); guard += 1) {
    const gt = rest.indexOf('>')
    if (gt < 0) break
    const openTag = rest.slice(1, gt).trim().split(/\s+/)[0] ?? ''
    const tag = openTag.toLowerCase()
    if (!tag) break
    if (tag === 'user_query') {
      const close = rest.toLowerCase().lastIndexOf('</user_query>')
      if (close < 0) break
      const text = rest.slice(gt + 1, close).trim()
      const tail = rest.slice(close + '</user_query>'.length).trim()
      let trailing = ''
      if (tail) {
        const trailingMatch = /^<timestamp>([\s\S]*?)<\/timestamp>\s*$/i.exec(tail)
        if (trailingMatch) trailing = grokDesktopStampToIso(trailingMatch[1] ?? '')
      }
      if (mcpListing || !text) return null
      return { text, time: trailing || time }
    }
    const block = grokDesktopContextBody(rest.slice(gt + 1), tag)
    if (!block) break
    if (tag === 'mcp_listing') mcpListing = true
    if (tag === 'timestamp') {
      const parsed = grokDesktopStampToIso(block.body.trim())
      if (parsed) time = parsed
    }
    rest = block.tail.trim()
  }
  if (mcpListing || !rest) return null
  if (rest.startsWith('<')) return null
  if (
    rest.startsWith('Your conversation was summarized due to context constraints.') ||
    rest.startsWith('[Previous conversation summary]:')
  ) {
    return null
  }
  return { text: rest.trim(), time }
}

function grokDesktopEntryText(value: unknown): string {
  if (typeof value === 'string') return value
  if (!Array.isArray(value)) return ''
  const parts: string[] = []
  for (const item of value) {
    if (typeof item === 'string') {
      if (item.trim()) parts.push(item.trim())
      continue
    }
    const rec = asRecord(item)
    const type = asText(rec.type).toLowerCase()
    if (type && type !== 'text' && type !== 'input_text' && type !== 'output_text') {
      continue
    }
    const text = asText(rec.text ?? rec.content, MAX_TURN_CHARS)
    if (text.trim()) parts.push(text.trim())
  }
  return parts.join('\n')
}

function grokDesktopMetaOf(sessionDir: string, id: string): Record<string, unknown> | null {
  const meta = parseJsonRecord(readFileSafe(join(sessionDir, 'meta.json')))
  if (!meta) return null
  if (Number(meta.schemaVersion) !== 1) return null
  if (asText(meta.origin).toLowerCase() !== 'host-native') return null
  if (asText(meta.sessionId) !== id) return null
  return meta
}

function parseGrokDesktopTranscript(
  sessionDir: string,
  id: string,
  mtimeMs: number,
): LocalTranscript | null {
  const meta = grokDesktopMetaOf(sessionDir, id)
  if (!meta) return null
  const dbPath = join(sessionDir, 'session.sqlite')
  if (!existsSync(dbPath)) return null
  const opened = openCursorSqliteCopy(dbPath, 'ihui-grok-desktop-', 'session.sqlite', true)
  if (!opened) return null
  try {
    const rows = querySqliteRows(
      opened.db,
      "SELECT b.value AS value FROM cursorDiskKV p LEFT JOIN cursorDiskKV b ON b.key = 'agentKv:blob:' || lower(hex(p.value)) WHERE p.key >= 'agentHost:prompt:' AND p.key < 'agentHost:prompt;' ORDER BY p.key",
    )
    const turns: SessionTurn[] = []
    const metaUpdated = epochIso(meta.updatedAtMs) ?? epochIso(meta.createdAtMs) ?? isoTime(mtimeMs)
    let currentTime = ''
    for (const row of rows) {
      const raw = sqliteUtf8(row.value)
      if (!raw) continue
      let entry: Record<string, unknown>
      try {
        entry = asRecord(JSON.parse(raw) as unknown)
      } catch {
        continue
      }
      const role = asText(entry.role).toLowerCase()
      if (role === 'user') {
        const prompt = grokDesktopTypedPrompt(grokDesktopEntryText(entry.content))
        if (!prompt) continue
        if (prompt.time) currentTime = prompt.time
        turns.push(turnWithTime('user', prompt.text, prompt.time || undefined))
        continue
      }
      if (role !== 'assistant' && role !== 'tool') continue
      const at = currentTime || metaUpdated || undefined
      const content = entry.content
      const parts: Array<{ type: string; rec: Record<string, unknown> }> = []
      if (typeof content === 'string') {
        parts.push({ type: 'text', rec: { text: content } })
      } else if (Array.isArray(content)) {
        for (const item of content) {
          if (typeof item === 'string') {
            parts.push({ type: 'text', rec: { text: item } })
          } else {
            const rec = asRecord(item)
            parts.push({ type: asText(rec.type).toLowerCase(), rec })
          }
        }
      }
      let textBuf: string[] = []
      const flushText = (target: 'assistant' | 'tool'): void => {
        const joined = textBuf.join('\n').trim()
        textBuf = []
        if (joined) turns.push(turnWithTime(target, joined, at))
      }
      for (const part of parts) {
        if (part.type === 'text' || part.type === 'input_text' || part.type === 'output_text') {
          const text = asText(part.rec.text ?? part.rec.content, MAX_TURN_CHARS)
          if (text.trim()) textBuf.push(text.trim())
          continue
        }
        if (part.type === 'thinking' || part.type === 'reasoning') continue
        if (role === 'assistant' && part.type === 'tool-call') {
          flushText('assistant')
          const name = asText(part.rec.toolName ?? part.rec.name, 120) || 'tool'
          const args = grokFormatArguments(part.rec.args ?? part.rec.input ?? part.rec.arguments)
          turns.push(turnWithTime('tool', args ? `[tool ${name}] ${args}` : `[tool ${name}]`, at))
          continue
        }
        if (role === 'tool' && part.type === 'tool-result') {
          flushText('tool')
          const name = asText(part.rec.toolName ?? part.rec.name, 120) || 'tool'
          const output = workBuddyOutputText(part.rec.result ?? part.rec.output ?? part.rec.content)
          if (output) turns.push(turnWithTime('tool', `[tool result ${name}] ${output}`, at))
        }
      }
      flushText(role === 'assistant' ? 'assistant' : 'tool')
    }
    if (turns.length === 0) return null
    const workspacePaths = Array.isArray(meta.workspacePaths) ? meta.workspacePaths : []
    const cwd = asText(workspacePaths[0], 500)
    const title = cursorTitleOf(meta.title)
    const transcript = finalizeTranscript('grok-build', dbPath, mtimeMs, {
      id,
      cwd,
      title,
      turns,
    })
    if (transcript.turns.length === 0) return null
    if (metaUpdated) transcript.updatedAt = metaUpdated
    return transcript
  } catch {
    return null
  } finally {
    opened.cleanup()
  }
}

interface GrokDesktopSessionFile {
  dir: string
  id: string
  size: number
  mtimeMs: number
}

function listGrokDesktopSessions(
  roots: string[],
  maxFiles: number,
): { files: GrokDesktopSessionFile[]; truncated: boolean } {
  const found: GrokDesktopSessionFile[] = []
  for (const root of roots) {
    if (!existsSync(root)) continue
    let entries
    try {
      entries = readdirSync(root, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || !cursorSafeId(entry.name)) continue
      const dir = join(root, entry.name)
      const dbPath = join(dir, 'session.sqlite')
      try {
        if (!existsSync(join(dir, 'meta.json')) || !existsSync(dbPath)) continue
        const st = statSync(dbPath)
        if (st.size > 0 && st.size <= MAX_SESSION_FILE_BYTES) {
          found.push({ dir, id: entry.name, size: st.size, mtimeMs: st.mtimeMs })
        }
      } catch {
        // 忽略不可读会话目录
      }
    }
  }
  found.sort((a, b) => b.mtimeMs - a.mtimeMs)
  return { files: found.slice(0, maxFiles), truncated: found.length > maxFiles }
}

function readFileSafe(path: string): string {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return ''
  }
}

function legacyStorageRoots(dirs: string[]): string[] {
  const roots = new Set<string>()
  for (const raw of dirs) {
    const dir = resolve(raw)
    if (!existsSync(dir)) continue
    if (basename(dir).toLowerCase() === 'message') {
      roots.add(dirname(dir))
    } else if (existsSync(join(dir, 'message'))) {
      roots.add(dir)
    } else if (existsSync(join(dir, 'session'))) {
      roots.add(dir)
    }
  }
  return [...roots]
}

function loadOpenCodeTranscripts(
  env: NodeJS.ProcessEnv,
  rootsOverride: string[] | undefined,
  maxSessions: number,
): { transcripts: LocalTranscript[]; truncated: boolean } {
  const override = rootsOverride ?? []
  const dbPaths = (
    override.length > 0
      ? override.filter((p) => p.toLowerCase().endsWith('.db'))
      : defaultOpenCodeDbPaths(env)
  ).map((p) => resolve(p))
  const legacyDirs =
    override.length > 0
      ? override.filter((p) => !p.toLowerCase().endsWith('.db'))
      : [
          ...defaultOpenCodeLegacyDirs(env),
          ...dbPaths.map((dbPath) => join(dirname(dbPath), 'storage')),
        ]
  const transcripts: LocalTranscript[] = []
  let truncated = false
  for (const dbPath of [...new Set(dbPaths)]) {
    if (!existsSync(dbPath)) continue
    const stamp = `${fileStamp(dbPath)}|${fileStamp(`${dbPath}-wal`)}|${fileStamp(`${dbPath}-shm`)}`
    let entry = openCodeCache.get(dbPath)
    if (!entry || entry.stamp !== stamp) {
      entry = { stamp, ...parseOpenCodeDatabase(dbPath, maxSessions) }
      if (openCodeCache.size > 200) openCodeCache.clear()
      openCodeCache.set(dbPath, entry)
    }
    transcripts.push(...entry.transcripts)
    if (entry.truncated) truncated = true
  }
  if (transcripts.length === 0) {
    for (const storageRoot of legacyStorageRoots(legacyDirs)) {
      const res = parseOpenCodeLegacyRoot(storageRoot, maxSessions)
      transcripts.push(...res.transcripts)
      if (res.truncated) truncated = true
    }
  }
  const seen = new Set<string>()
  const unique = transcripts
    .filter((t) => {
      if (seen.has(t.id)) return false
      seen.add(t.id)
      return true
    })
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  return { transcripts: unique, truncated }
}

function loadTranscript(
  agent: SupportedSessionAgent,
  file: TranscriptFile,
): LocalTranscript | null {
  const stamp = `${file.mtimeMs}:${file.size}`
  const cached = transcriptCache.get(file.path)
  if (cached && cached.stamp === stamp) return cached.transcript
  let transcript: LocalTranscript | null = null
  try {
    const content = readFileSync(file.path, 'utf8')
    const parsed = parseTranscriptByAgent(agent, content, file.path, file.mtimeMs)
    transcript = parsed.turns.length > 0 ? parsed : null
  } catch {
    transcript = null
  }
  if (transcriptCache.size > 2000) transcriptCache.clear()
  transcriptCache.set(file.path, { stamp, transcript })
  return transcript
}

export function parseSessionNeedle(query: string): string[] {
  const terms: string[] = []
  const seen = new Set<string>()
  const regex = /"([^"]+)"|(\S+)/g
  let match: RegExpExecArray | null
  while ((match = regex.exec(query)) !== null) {
    const raw = match[1]
      ? match[1].trim()
      : (match[2] ?? '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    const term = raw.toLowerCase()
    if (!term || !/[\p{L}\p{N}]/u.test(term)) continue
    if (seen.has(term)) continue
    seen.add(term)
    terms.push(term)
  }
  return terms
}

function turnMatches(text: string, terms: string[]): boolean {
  const haystack = text.toLowerCase()
  return terms.every((term) => haystack.includes(term))
}

function makeSnippet(text: string, terms: string[]): string {
  const lower = text.toLowerCase()
  let pos = -1
  for (const term of terms) {
    const idx = lower.indexOf(term)
    if (idx >= 0 && (pos < 0 || idx < pos)) pos = idx
  }
  const collapsed = collapseWhitespace(text)
  if (pos < 0 || collapsed.length <= 320) return collapsed.slice(0, 320)
  const start = Math.max(0, pos - 80)
  const snippet = collapsed.slice(start, start + 320)
  return `${start > 0 ? '…' : ''}${snippet}${start + 320 < collapsed.length ? '…' : ''}`
}

function collectTranscriptHits(
  transcript: LocalTranscript,
  currentAgent: SupportedSessionAgent,
  terms: string[],
  since: number,
  hits: SessionSearchHit[],
): void {
  const updatedMs = Date.parse(transcript.updatedAt)
  if (Number.isFinite(updatedMs) && updatedMs < since) return
  for (let i = 0; i < transcript.turns.length; i++) {
    const turn = transcript.turns[i]!
    if (!turnMatches(turn.text, terms)) continue
    hits.push({
      session: `${currentAgent}:${transcript.id}`,
      agent: currentAgent,
      id: transcript.id,
      title: transcript.title,
      ...(transcript.cwd ? { cwd: transcript.cwd } : {}),
      time: turn.time ?? transcript.updatedAt,
      role: turn.role,
      snippet: makeSnippet(turn.text, terms),
      turnIndex: i,
    })
    break
  }
}

export function searchLocalSessions(options: SearchLocalSessionsOptions): SessionSearchResult {
  if (!options.query.trim()) throw new Error('query is empty: say the words to find')
  const terms = parseSessionNeedle(options.query)
  if (terms.length === 0) throw new Error('the query has no words to find (letters or digits)')
  const agent = normalizeSessionAgent(options.agent ?? '')
  const limitRaw = Number(options.limit ?? 10)
  const limit = Math.min(Math.max(Number.isFinite(limitRaw) ? Math.floor(limitRaw) : 10, 1), 50)
  const daysRaw = Number(options.days ?? 0)
  const days = Number.isFinite(daysRaw) && daysRaw > 0 ? Math.floor(daysRaw) : 0
  const now = options.now ?? Date.now()
  const since = days > 0 ? now - days * 86_400_000 : -Infinity
  const env = options.env ?? process.env
  const roots = resolveRoots(env, options.roots)
  const agents: SupportedSessionAgent[] = agent ? [agent] : [...SUPPORTED_SESSION_AGENTS]
  const maxFiles = options.maxFilesPerAgent ?? MAX_FILES_PER_AGENT
  let budget = options.maxScanBytes ?? MAX_SCAN_BYTES
  let scanned = 0
  let truncated = false
  const hits: SessionSearchHit[] = []
  for (const currentAgent of agents) {
    if (budget <= 0) {
      truncated = true
      break
    }
    if (currentAgent === 'opencode') {
      const loaded = loadOpenCodeTranscripts(
        env,
        options.roots?.opencode,
        Math.min(maxFiles, MAX_OPENCODE_SESSIONS),
      )
      if (loaded.truncated) truncated = true
      for (const transcript of loaded.transcripts) {
        scanned += 1
        collectTranscriptHits(transcript, currentAgent, terms, since, hits)
        const approxBytes = transcript.turns.reduce(
          (sum, turn) => sum + Buffer.byteLength(turn.text, 'utf8'),
          0,
        )
        budget -= approxBytes
        if (budget <= 0) {
          truncated = true
          break
        }
      }
      continue
    }
    if (currentAgent === 'grok-build') {
      const loaded = loadCursorTranscripts(env, options.roots?.['grok-build'], maxFiles)
      if (loaded.truncated) truncated = true
      for (const transcript of loaded.transcripts) {
        scanned += 1
        collectTranscriptHits(transcript, currentAgent, terms, since, hits)
        const approxBytes = transcript.turns.reduce(
          (sum, turn) => sum + Buffer.byteLength(turn.text, 'utf8'),
          0,
        )
        budget -= approxBytes
        if (budget <= 0) {
          truncated = true
          break
        }
      }
      continue
    }
    if (currentAgent === 'devin') {
      const loaded = loadDevinTranscripts(env, options.roots?.devin, maxFiles)
      if (loaded.truncated) truncated = true
      for (const transcript of loaded.transcripts) {
        scanned += 1
        collectTranscriptHits(transcript, currentAgent, terms, since, hits)
        const approxBytes = transcript.turns.reduce(
          (sum, turn) => sum + Buffer.byteLength(turn.text, 'utf8'),
          0,
        )
        budget -= approxBytes
        if (budget <= 0) {
          truncated = true
          break
        }
      }
      continue
    }
    if (currentAgent === 'minimax-code') {
      const loaded = loadMiniMaxTranscripts(env, options.roots?.['minimax-code'], maxFiles)
      if (loaded.truncated) truncated = true
      for (const transcript of loaded.transcripts) {
        scanned += 1
        collectTranscriptHits(transcript, currentAgent, terms, since, hits)
        const approxBytes = transcript.turns.reduce(
          (sum, turn) => sum + Buffer.byteLength(turn.text, 'utf8'),
          0,
        )
        budget -= approxBytes
        if (budget <= 0) {
          truncated = true
          break
        }
      }
      continue
    }
    if (currentAgent === 'alma') {
      const loaded = loadAlmaTranscripts(env, options.roots?.alma, maxFiles)
      if (loaded.truncated) truncated = true
      for (const transcript of loaded.transcripts) {
        scanned += 1
        collectTranscriptHits(transcript, currentAgent, terms, since, hits)
        const approxBytes = transcript.turns.reduce(
          (sum, turn) => sum + Buffer.byteLength(turn.text, 'utf8'),
          0,
        )
        budget -= approxBytes
        if (budget <= 0) {
          truncated = true
          break
        }
      }
      continue
    }
    if (currentAgent === 'openmausbot') {
      const loaded = loadOpenMausBotTranscripts(env, options.roots?.openmausbot, maxFiles)
      if (loaded.truncated) truncated = true
      for (const transcript of loaded.transcripts) {
        scanned += 1
        collectTranscriptHits(transcript, currentAgent, terms, since, hits)
        const approxBytes = transcript.turns.reduce(
          (sum, turn) => sum + Buffer.byteLength(turn.text, 'utf8'),
          0,
        )
        budget -= approxBytes
        if (budget <= 0) {
          truncated = true
          break
        }
      }
      continue
    }
    if (currentAgent === 'hermes') {
      const loaded = loadHermesTranscripts(env, options.roots?.hermes, maxFiles)
      if (loaded.truncated) truncated = true
      for (const transcript of loaded.transcripts) {
        scanned += 1
        collectTranscriptHits(transcript, currentAgent, terms, since, hits)
        const approxBytes = transcript.turns.reduce(
          (sum, turn) => sum + Buffer.byteLength(turn.text, 'utf8'),
          0,
        )
        budget -= approxBytes
        if (budget <= 0) {
          truncated = true
          break
        }
      }
      continue
    }
    if (currentAgent === 'agy') {
      const loaded = loadAgyTranscripts(env, options.roots?.agy, maxFiles)
      if (loaded.truncated) truncated = true
      for (const transcript of loaded.transcripts) {
        scanned += 1
        collectTranscriptHits(transcript, currentAgent, terms, since, hits)
        const approxBytes = transcript.turns.reduce(
          (sum, turn) => sum + Buffer.byteLength(turn.text, 'utf8'),
          0,
        )
        budget -= approxBytes
        if (budget <= 0) {
          truncated = true
          break
        }
      }
      continue
    }
    if (currentAgent === 'antigravity') {
      const loaded = loadAntigravityTranscripts(env, options.roots?.antigravity, maxFiles)
      if (loaded.truncated) truncated = true
      for (const transcript of loaded.transcripts) {
        scanned += 1
        collectTranscriptHits(transcript, currentAgent, terms, since, hits)
        const approxBytes = transcript.turns.reduce(
          (sum, turn) => sum + Buffer.byteLength(turn.text, 'utf8'),
          0,
        )
        budget -= approxBytes
        if (budget <= 0) {
          truncated = true
          break
        }
      }
      continue
    }
    if (currentAgent === 'dim') {
      const loaded = loadDimTranscripts(env, options.roots?.dim, maxFiles)
      if (loaded.truncated) truncated = true
      for (const transcript of loaded.transcripts) {
        scanned += 1
        collectTranscriptHits(transcript, currentAgent, terms, since, hits)
        const approxBytes = transcript.turns.reduce(
          (sum, turn) => sum + Buffer.byteLength(turn.text, 'utf8'),
          0,
        )
        budget -= approxBytes
        if (budget <= 0) {
          truncated = true
          break
        }
      }
      continue
    }
    if (currentAgent === 'dsh') {
      const loaded = loadDshTranscripts(env, options.roots?.dsh, maxFiles)
      if (loaded.truncated) truncated = true
      for (const transcript of loaded.transcripts) {
        scanned += 1
        collectTranscriptHits(transcript, currentAgent, terms, since, hits)
        const approxBytes = transcript.turns.reduce(
          (sum, turn) => sum + Buffer.byteLength(turn.text, 'utf8'),
          0,
        )
        budget -= approxBytes
        if (budget <= 0) {
          truncated = true
          break
        }
      }
      continue
    }
    if (currentAgent === 'raft') {
      const loaded = loadRaftTranscripts(env, options.roots?.raft, maxFiles)
      if (loaded.truncated) truncated = true
      for (const transcript of loaded.transcripts) {
        scanned += 1
        collectTranscriptHits(transcript, currentAgent, terms, since, hits)
        const approxBytes = transcript.turns.reduce(
          (sum, turn) => sum + Buffer.byteLength(turn.text, 'utf8'),
          0,
        )
        budget -= approxBytes
        if (budget <= 0) {
          truncated = true
          break
        }
      }
      continue
    }
    if (currentAgent === 'liveagent') {
      const loaded = loadLiveAgentTranscripts(env, options.roots?.liveagent, maxFiles)
      if (loaded.truncated) truncated = true
      for (const transcript of loaded.transcripts) {
        scanned += 1
        collectTranscriptHits(transcript, currentAgent, terms, since, hits)
        const approxBytes = transcript.turns.reduce(
          (sum, turn) => sum + Buffer.byteLength(turn.text, 'utf8'),
          0,
        )
        budget -= approxBytes
        if (budget <= 0) {
          truncated = true
          break
        }
      }
      continue
    }
    if (currentAgent === 'catpaw') {
      const loaded = loadCatPawTranscripts(env, options.roots?.catpaw, maxFiles)
      if (loaded.truncated) truncated = true
      for (const transcript of loaded.transcripts) {
        scanned += 1
        collectTranscriptHits(transcript, currentAgent, terms, since, hits)
        const approxBytes = transcript.turns.reduce(
          (sum, turn) => sum + Buffer.byteLength(turn.text, 'utf8'),
          0,
        )
        budget -= approxBytes
        if (budget <= 0) {
          truncated = true
          break
        }
      }
      continue
    }
    if (currentAgent === 'cindy') {
      const loaded = loadCindyTranscripts(env, options.roots?.cindy, maxFiles)
      if (loaded.truncated) truncated = true
      for (const transcript of loaded.transcripts) {
        scanned += 1
        collectTranscriptHits(transcript, currentAgent, terms, since, hits)
        const approxBytes = transcript.turns.reduce(
          (sum, turn) => sum + Buffer.byteLength(turn.text, 'utf8'),
          0,
        )
        budget -= approxBytes
        if (budget <= 0) {
          truncated = true
          break
        }
      }
      continue
    }
    if (currentAgent === 'stepcode') {
      const loaded = loadStepCodeTranscripts(env, options.roots?.stepcode, maxFiles)
      if (loaded.truncated) truncated = true
      for (const transcript of loaded.transcripts) {
        scanned += 1
        collectTranscriptHits(transcript, currentAgent, terms, since, hits)
        const approxBytes = transcript.turns.reduce(
          (sum, turn) => sum + Buffer.byteLength(turn.text, 'utf8'),
          0,
        )
        budget -= approxBytes
        if (budget <= 0) {
          truncated = true
          break
        }
      }
      continue
    }
    if (currentAgent === 'kirocrew') {
      const loaded = loadKiroCrewTranscripts(env, options.roots?.kirocrew, maxFiles)
      if (loaded.truncated) truncated = true
      for (const transcript of loaded.transcripts) {
        scanned += 1
        collectTranscriptHits(transcript, currentAgent, terms, since, hits)
        const approxBytes = transcript.turns.reduce(
          (sum, turn) => sum + Buffer.byteLength(turn.text, 'utf8'),
          0,
        )
        budget -= approxBytes
        if (budget <= 0) {
          truncated = true
          break
        }
      }
      continue
    }
    if (currentAgent === 'zcode') {
      const loaded = loadZCodeTranscripts(env, options.roots?.zcode, maxFiles)
      if (loaded.truncated) truncated = true
      for (const transcript of loaded.transcripts) {
        scanned += 1
        collectTranscriptHits(transcript, currentAgent, terms, since, hits)
        const approxBytes = transcript.turns.reduce(
          (sum, turn) => sum + Buffer.byteLength(turn.text, 'utf8'),
          0,
        )
        budget -= approxBytes
        if (budget <= 0) {
          truncated = true
          break
        }
      }
      continue
    }
    const files = listTranscriptFiles(currentAgent, roots[currentAgent], maxFiles)
    for (const file of files) {
      if (budget <= 0) {
        truncated = true
        break
      }
      if (file.size > budget) {
        truncated = true
        continue
      }
      budget -= file.size
      const transcript = loadTranscript(currentAgent, file)
      scanned += 1
      if (!transcript) continue
      collectTranscriptHits(transcript, currentAgent, terms, since, hits)
    }
  }
  hits.sort((a, b) => Date.parse(b.time) - Date.parse(a.time))
  return {
    query: options.query,
    terms,
    ...(agent ? { agent } : {}),
    hits: hits.slice(0, limit),
    total: hits.length,
    scanned,
    truncated,
  }
}

export function formatSessionSearchText(result: SessionSearchResult): string {
  if (result.hits.length === 0) {
    return `No sessions found for "${result.query}". Try fewer words, another agent, more days, or a higher limit.`
  }
  const lines: string[] = []
  lines.push(
    `Found ${result.total} session${result.total === 1 ? '' : 's'} for "${result.query}"${result.agent ? ` in ${result.agent}` : ''} (showing ${result.hits.length}, newest first):`,
  )
  for (let i = 0; i < result.hits.length; i++) {
    const hit = result.hits[i]!
    const when = hit.time ? hit.time.slice(0, 19).replace('T', ' ') : ''
    lines.push(
      `${i + 1}. ${hit.session} — ${hit.title}${hit.cwd ? ` · ${hit.cwd}` : ''}${when ? ` · ${when}` : ''}`,
    )
    lines.push(`   [${hit.role}, message ${hit.turnIndex}] ${hit.snippet}`)
  }
  lines.push('')
  lines.push('Read one with read_session(session, find).')
  if (result.total > result.hits.length) {
    lines.push(
      'More than shown: ask for a higher limit (up to 50), or narrow with an agent, days, or more words.',
    )
  }
  if (result.truncated) {
    lines.push(
      'Search stopped at the local scan limit; narrow with an agent or days to see older sessions.',
    )
  }
  return lines.join('\n')
}

function parseFromArg(value: number | string | undefined): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return Math.floor(value)
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) return Number(value.trim())
  return undefined
}

function parseReadChars(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(String(value ?? '').trim())
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_READ_CHARS
  return Math.min(Math.max(Math.floor(n), MIN_READ_CHARS), MAX_READ_CHARS)
}

function findLocalTranscript(
  session: string,
  options: {
    env?: NodeJS.ProcessEnv
    roots?: Partial<Record<SupportedSessionAgent, string[]>>
    maxFilesPerAgent?: number
  } = {},
): LocalTranscript | null {
  const trimmed = session.trim()
  const sep = trimmed.indexOf(':')
  if (sep <= 0 || sep === trimmed.length - 1) {
    throw new Error('session is agent:id, as search_sessions names it')
  }
  const agent = normalizeSessionAgent(trimmed.slice(0, sep))
  const id = trimmed.slice(sep + 1).trim()
  if (!agent) throw new Error('session is agent:id, as search_sessions names it')
  const env = options.env ?? process.env
  const roots = resolveRoots(env, options.roots)
  if (agent === 'opencode') {
    const loaded = loadOpenCodeTranscripts(env, options.roots?.opencode, MAX_OPENCODE_SESSIONS)
    return loaded.transcripts.find((transcript) => transcript.id === id) ?? null
  }
  if (agent === 'grok-build') {
    const loaded = loadCursorTranscripts(
      env,
      options.roots?.['grok-build'],
      options.maxFilesPerAgent ?? MAX_FILES_PER_AGENT,
    )
    return loaded.transcripts.find((transcript) => transcript.id === id) ?? null
  }
  if (agent === 'devin') {
    const loaded = loadDevinTranscripts(
      env,
      options.roots?.devin,
      options.maxFilesPerAgent ?? MAX_FILES_PER_AGENT,
    )
    return loaded.transcripts.find((transcript) => transcript.id === id) ?? null
  }
  if (agent === 'minimax-code') {
    const loaded = loadMiniMaxTranscripts(
      env,
      options.roots?.['minimax-code'],
      options.maxFilesPerAgent ?? MAX_FILES_PER_AGENT,
    )
    return loaded.transcripts.find((transcript) => transcript.id === id) ?? null
  }
  if (agent === 'alma') {
    const loaded = loadAlmaTranscripts(
      env,
      options.roots?.alma,
      options.maxFilesPerAgent ?? MAX_FILES_PER_AGENT,
    )
    return loaded.transcripts.find((transcript) => transcript.id === id) ?? null
  }
  if (agent === 'openmausbot') {
    const loaded = loadOpenMausBotTranscripts(
      env,
      options.roots?.openmausbot,
      options.maxFilesPerAgent ?? MAX_FILES_PER_AGENT,
    )
    return loaded.transcripts.find((transcript) => transcript.id === id) ?? null
  }
  if (agent === 'hermes') {
    const loaded = loadHermesTranscripts(
      env,
      options.roots?.hermes,
      options.maxFilesPerAgent ?? MAX_FILES_PER_AGENT,
    )
    return loaded.transcripts.find((transcript) => transcript.id === id) ?? null
  }
  if (agent === 'agy') {
    const loaded = loadAgyTranscripts(
      env,
      options.roots?.agy,
      options.maxFilesPerAgent ?? MAX_FILES_PER_AGENT,
    )
    return loaded.transcripts.find((transcript) => transcript.id === id) ?? null
  }
  if (agent === 'antigravity') {
    const loaded = loadAntigravityTranscripts(
      env,
      options.roots?.antigravity,
      options.maxFilesPerAgent ?? MAX_FILES_PER_AGENT,
    )
    return loaded.transcripts.find((transcript) => transcript.id === id) ?? null
  }
  if (agent === 'dim') {
    const loaded = loadDimTranscripts(
      env,
      options.roots?.dim,
      options.maxFilesPerAgent ?? MAX_FILES_PER_AGENT,
    )
    return loaded.transcripts.find((transcript) => transcript.id === id) ?? null
  }
  if (agent === 'dsh') {
    const loaded = loadDshTranscripts(
      env,
      options.roots?.dsh,
      options.maxFilesPerAgent ?? MAX_FILES_PER_AGENT,
    )
    return loaded.transcripts.find((transcript) => transcript.id === id) ?? null
  }
  if (agent === 'raft') {
    const loaded = loadRaftTranscripts(
      env,
      options.roots?.raft,
      options.maxFilesPerAgent ?? MAX_FILES_PER_AGENT,
    )
    return loaded.transcripts.find((transcript) => transcript.id === id) ?? null
  }
  if (agent === 'liveagent') {
    const loaded = loadLiveAgentTranscripts(
      env,
      options.roots?.liveagent,
      options.maxFilesPerAgent ?? MAX_FILES_PER_AGENT,
    )
    return loaded.transcripts.find((transcript) => transcript.id === id) ?? null
  }
  if (agent === 'catpaw') {
    const loaded = loadCatPawTranscripts(
      env,
      options.roots?.catpaw,
      options.maxFilesPerAgent ?? MAX_FILES_PER_AGENT,
    )
    return loaded.transcripts.find((transcript) => transcript.id === id) ?? null
  }
  if (agent === 'cindy') {
    const loaded = loadCindyTranscripts(
      env,
      options.roots?.cindy,
      options.maxFilesPerAgent ?? MAX_FILES_PER_AGENT,
    )
    return loaded.transcripts.find((transcript) => transcript.id === id) ?? null
  }
  if (agent === 'stepcode') {
    const loaded = loadStepCodeTranscripts(
      env,
      options.roots?.stepcode,
      options.maxFilesPerAgent ?? MAX_FILES_PER_AGENT,
    )
    return loaded.transcripts.find((transcript) => transcript.id === id) ?? null
  }
  if (agent === 'kirocrew') {
    const loaded = loadKiroCrewTranscripts(
      env,
      options.roots?.kirocrew,
      options.maxFilesPerAgent ?? MAX_FILES_PER_AGENT,
    )
    return loaded.transcripts.find((transcript) => transcript.id === id) ?? null
  }
  if (agent === 'zcode') {
    const loaded = loadZCodeTranscripts(
      env,
      options.roots?.zcode,
      options.maxFilesPerAgent ?? MAX_FILES_PER_AGENT,
    )
    return loaded.transcripts.find((transcript) => transcript.id === id) ?? null
  }
  const files = listTranscriptFiles(
    agent,
    roots[agent],
    options.maxFilesPerAgent ?? MAX_FILES_PER_AGENT,
  )
  for (const file of files) {
    const transcript = loadTranscript(agent, file)
    if (transcript && transcript.id === id) return transcript
  }
  return null
}

function cutTurnText(text: string, full: boolean): string {
  if (full || text.length <= TURN_CUT_CHARS) return text
  return `${text.slice(0, TURN_CUT_CHARS)}… (cut; call read_session with full=true to read the whole message)`
}

export function readLocalSession(options: ReadLocalSessionOptions): SessionReadResult {
  const transcript = findLocalTranscript(options.session, options)
  if (!transcript) throw new Error(`no session ${options.session.trim()}`)
  const full = options.full === true
  const maxChars = parseReadChars(options.maxChars)
  const fromArg = parseFromArg(options.from)
  let start = fromArg ?? 0
  const find = (options.find ?? '').trim()
  if (fromArg === undefined && find) {
    const terms = parseSessionNeedle(find)
    if (terms.length > 0) {
      const foundIndex = transcript.turns.findIndex((turn) => turnMatches(turn.text, terms))
      if (foundIndex >= 0) start = Math.max(0, foundIndex - 4)
    }
  }
  if (start >= transcript.turns.length) {
    throw new Error(
      `from=${start} is past the end: this session has ${transcript.turns.length} messages (0–${Math.max(0, transcript.turns.length - 1)})`,
    )
  }
  const headerLines = [
    `Session ${transcript.agent}:${transcript.id}`,
    `Title: ${transcript.title}`,
    ...(transcript.cwd ? [`CWD: ${transcript.cwd}`] : []),
    `Updated: ${transcript.updatedAt}`,
    `Messages ${start}–${transcript.turns.length - 1} of ${transcript.turns.length}:`,
  ]
  let body = `${headerLines.join('\n')}\n`
  const includedTurns: SessionTurn[] = []
  let nextFrom: number | undefined
  for (let i = start; i < transcript.turns.length; i++) {
    const turn = transcript.turns[i]!
    const text = cutTurnText(turn.text, full)
    const block = `\n[${i}] ${turn.role}${turn.time ? ` (${turn.time})` : ''}:\n${text}\n`
    const remaining = maxChars - body.length
    if (block.length > remaining) {
      if (includedTurns.length === 0) {
        const cut = block.slice(0, Math.max(0, remaining - 80))
        body += `${cut}\n…(truncated at max_chars)\n`
        includedTurns.push({ ...turn, text })
        nextFrom = i + 1 < transcript.turns.length ? i + 1 : undefined
      } else {
        nextFrom = i
      }
      break
    }
    body += block
    includedTurns.push({ ...turn, text })
  }
  if (nextFrom !== undefined) {
    body += `\n(more: call read_session with session="${transcript.agent}:${transcript.id}", from=${nextFrom}${full ? ', full=true' : ''})`
  }
  return {
    session: `${transcript.agent}:${transcript.id}`,
    agent: transcript.agent,
    id: transcript.id,
    title: transcript.title,
    ...(transcript.cwd ? { cwd: transcript.cwd } : {}),
    updatedAt: transcript.updatedAt,
    start,
    ...(nextFrom !== undefined ? { nextFrom } : {}),
    totalTurns: transcript.turns.length,
    turns: includedTurns,
    text: body,
  }
}

export const __test__ = {
  listTranscriptFiles,
  flattenBlocks,
  decompressZstdFrames,
  parseDshSession,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
