// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * Coding Agent CLI 版本检测与更新（2026-12-22，第 244 批，对标 Magpie Agents kept current）。
 *
 * 能力:
 *  - 找到本机各 Agent 的命令行程序 (PATH + 常见用户级安装目录)，读取 --version；
 *  - 根据可执行文件真实路径 / Windows shim / Homebrew 目录判断安装方式:
 *    厂商自更新 (self)、npm、bun、pnpm、Homebrew；
 *  - 从 npm Registry / Homebrew 查询最新版本并比较，给出更新命令与是否可更新；
 *  - 按原安装方式执行更新，流式记录最后一行输出到运行状态文件，支持跨进程查询运行中状态；
 *  - 不伪造结果: 找不到程序/判断不出安装方式/需要管理员/更新后版本没变都会具名报错。
 *
 * 输出绝不包含任何 API Key 或登录凭据；执行命令只来自内置白名单规格与真实二进制路径。
 */
import { spawn, spawnSync } from 'node:child_process'
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { basename, delimiter, dirname, isAbsolute, join, resolve } from 'node:path'
import { AGENT_LABELS } from './agents.mjs'

const IS_WIN = process.platform === 'win32'
const DEFAULT_TIMEOUT_MS = 10 * 60 * 1000
const VERSION_TIMEOUT_MS = 4000
const LATEST_TIMEOUT_MS = 6000
const LATEST_TTL_MS = 15 * 60 * 1000
const MAX_OUTPUT_CHARS = 1024 * 1024

/** 与 Magpie cliSpecs 对齐的核心 Agent 规格；bin 是命令行名，npm/brew 是发布渠道。 */
export const CLI_AGENT_SPECS = Object.freeze({
  'claude-code': {
    bin: 'claude',
    npm: ['@anthropic-ai/claude-code'],
    brew: ['claude-code', 'claude-code@latest'],
    scripts: true,
    self: ({ bin, realLower }) =>
      realLower.includes('/claude/versions/') || realLower.endsWith('/.local/bin/claude.exe')
        ? [bin, 'update']
        : null,
  },
  codex: {
    bin: 'codex',
    npm: ['@openai/codex'],
    brew: ['codex'],
    self: ({ bin, realLower }) =>
      realLower.includes('/packages/standalone/') ? [bin, 'update'] : null,
  },
  'gemini-cli': {
    bin: 'gemini',
    npm: ['@google/gemini-cli'],
    brew: ['gemini-cli'],
  },
  'antigravity-cli': { bin: 'agy' },
  deveco: {
    bin: 'deveco',
    npm: ['@deveco/deveco-code'],
    only: ['darwin', 'win32'],
    scripts: true,
    self: ({ bin, realLower }) =>
      realLower.includes('/.local/share/deveco/versions/') ||
      realLower.endsWith('/.local/bin/deveco.exe')
        ? [bin, 'upgrade']
        : null,
  },
  opencode: {
    bin: 'opencode',
    npm: ['@opencode/cli', 'opencode-ai'],
    brew: ['opencode', 'opencode-v2'],
    scripts: true,
    target: true,
    self: ({ bin, realLower }) => (realLower.includes('/.opencode/bin/') ? [bin, 'upgrade'] : null),
  },
  'qwen-code': { bin: 'qwen', npm: ['@qwen-code/qwen-code'] },
  'kimi-cli': { bin: 'kimi' },
  crush: { bin: 'crush', npm: ['@charmland/crush'], brew: ['crush'], scripts: true },
  'cline-cli': { bin: 'cline', npm: ['cline'], brew: ['cline'], scripts: true },
  'copilot-cli': { bin: 'copilot', npm: ['@github/copilot'], brew: ['copilot-cli'] },
  goose: { bin: 'goose', brew: ['block-goose-cli'] },
  'cursor-cli': { bin: 'cursor-agent' },
  pi: {
    bin: 'pi',
    npm: ['@earendil-works/pi-coding-agent', '@mariozechner/pi-coding-agent'],
    brew: ['pi-coding-agent'],
  },
  omp: {
    bin: 'omp',
    npm: ['@oh-my-pi/pi-coding-agent'],
    brew: ['pi-coding-agent'],
    self: ({ bin, realLower }) =>
      realLower.endsWith('/.local/bin/omp') || realLower.endsWith('/appdata/local/omp/omp.exe')
        ? [bin, 'update']
        : null,
  },
  codebuddy: { bin: 'codebuddy', npm: ['@tencent-ai/codebuddy-code'] },
  'deepseek-harness': { bin: 'dsh', npm: ['@deepseek-ai/dsh'] },
  'grok-build': {
    bin: 'grok',
    at: '.grok/bin/grok',
    self: ({ bin, realLower }) =>
      realLower.includes('/.grok/bin/') || realLower.includes('/.grok/downloads/')
        ? [bin, 'update']
        : null,
    latest: (options) => fetchGrokLatest(options),
  },
  ante: {
    bin: 'ante',
    brew: ['ante'],
    self: ({ bin, realLower }) => (realLower.includes('/.ante/bin/') ? [bin, 'update'] : null),
    latest: (options) => fetchAnteLatest(options),
  },
  atomcode: { bin: 'atomcode', npm: ['@atomgit.com/atomcode'], brew: ['atomcode'] },
  'open-code-review': { bin: 'ocr', npm: ['@alibaba-group/open-code-review'] },
  snow: { bin: 'snow', npm: ['snow-ai'], scripts: true },
  mothx: { bin: 'mothx', npm: ['mothx-installer'], scripts: true },
  'penguin-harness': {
    bin: 'penguin',
    npm: ['@prismshadow/penguin-cli'],
    self: ({ bin, realLower, platform }) =>
      platform !== 'win32' &&
      (realLower.includes('/.penguin/bin/') || realLower.includes('/.penguin/lib/'))
        ? [bin, 'update', '--yes']
        : null,
  },
  omo: {
    bin: 'omo',
    npm: ['omo-ai'],
    scripts: true,
    self: ({ bin }) => [bin, 'update'],
  },
  mu: { bin: 'mu', npm: ['mu-agent'] },
  feynman: { bin: 'feynman', npm: ['@companion-ai/feynman'] },
})

export const CLI_AGENT_IDS = Object.freeze(Object.keys(CLI_AGENT_SPECS))

/** 兼容 Magpie 的短名与平台既有 Agent ID（如 claude / gemini / agy / dsh）。 */
const CLI_AGENT_ALIASES = Object.freeze({
  claude: 'claude-code',
  gemini: 'gemini-cli',
  agy: 'antigravity-cli',
  dsh: 'deepseek-harness',
  copilot: 'copilot-cli',
  cline: 'cline-cli',
  grok: 'grok-build',
  cursor: 'cursor-cli',
  penguin: 'penguin-harness',
  ocr: 'open-code-review',
})

export function normalizeCliAgentId(agentId) {
  const key = String(agentId || '').trim()
  if (CLI_AGENT_SPECS[key]) return key
  return CLI_AGENT_ALIASES[key] || ''
}

/** 更新失败的具名错误: 带命令与完整输出，调用方可原样展示。 */
export class CliUpdateError extends Error {
  constructor(
    message,
    { code = 'cli_update_failed', command = '', output = '', cause = null } = {},
  ) {
    super(message)
    this.name = 'CliUpdateError'
    this.code = code
    this.command = command
    this.output = output
    if (cause) this.cause = cause
  }
}

const versionCache = new Map()
const latestCache = new Map()

/** 测试用: 清空进程内版本与最新版本缓存。 */
export function clearCliCaches() {
  versionCache.clear()
  latestCache.clear()
}

function normalizeSlashes(value) {
  return String(value || '')
    .replace(/\\/g, '/')
    .toLowerCase()
}

function isFile(path) {
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
}

function expandHome(raw, home) {
  const s = String(raw || '')
    .trim()
    .replace(/^"(.*)"$/, '$1')
    .replace(/^'(.*)'$/, '$1')
  if (!s) return ''
  if (s === '~') return home
  if (s.startsWith('~/') || s.startsWith('~\\')) return join(home, s.slice(2))
  return isAbsolute(s) ? s : resolve(s)
}

/** 找出可执行文件；返回路径与它是否来自用户 PATH（false 表示只在我们补的常见目录里找到）。 */
export function resolveCliExecutable(name, options = {}) {
  const env = options.env ?? process.env
  const home = options.home ?? homedir()
  const platform = options.platform ?? process.platform
  const isWin = platform === 'win32'
  const pathKey = Object.prototype.hasOwnProperty.call(env, 'PATH')
    ? 'PATH'
    : Object.keys(env).find((k) => k.toLowerCase() === 'path') || 'PATH'
  const rawPath = String(env[pathKey] || '')
  const pathDirs = rawPath
    .split(isWin ? ';' : ':')
    .map((d) => expandHome(d, home))
    .filter((d) => d && existsSync(d))
  const extensions = isWin
    ? String(env.PATHEXT || '.COM;.EXE;.BAT;.CMD')
        .split(';')
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e && ['.exe', '.cmd', '.bat', '.com'].includes(e))
    : ['']
  const candidates = (dir) => {
    const list = []
    if (!isWin) {
      list.push(join(dir, name))
      return list
    }
    if (/\.[a-z0-9]+$/i.test(name)) list.push(join(dir, name))
    for (const ext of extensions) list.push(join(dir, `${name}${ext}`))
    return list
  }
  for (const dir of pathDirs) {
    for (const file of candidates(dir)) {
      if (isFile(file)) return { path: file, onPath: true }
    }
  }
  const fallbackDirs = isWin
    ? [
        join(home, '.local', 'bin'),
        join(home, 'AppData', 'Roaming', 'npm'),
        join(home, 'AppData', 'Local', 'pnpm'),
        join(home, 'AppData', 'Local', 'Bun', 'bin'),
        join(home, '.bun', 'bin'),
        join(home, '.npm-global', 'bin'),
        join(home, '.opencode', 'bin'),
        join(home, '.grok', 'bin'),
        join(home, '.ante', 'bin'),
        join(home, '.penguin', 'bin'),
      ]
    : [
        join(home, '.local', 'bin'),
        join(home, '.bun', 'bin'),
        join(home, '.npm-global', 'bin'),
        join(home, '.opencode', 'bin'),
        join(home, '.grok', 'bin'),
        join(home, '.ante', 'bin'),
        '/opt/homebrew/bin',
        '/usr/local/bin',
        '/usr/bin',
      ]
  for (const dir of fallbackDirs) {
    for (const file of candidates(dir)) {
      if (isFile(file)) return { path: file, onPath: false }
    }
  }
  return null
}

function specExtensions(platform) {
  return platform === 'win32' ? ['.exe', '.cmd', '.bat', ''] : ['', '.exe']
}

function resolveAgentBin(agentId, options = {}) {
  const spec = CLI_AGENT_SPECS[agentId]
  if (!spec) return null
  const platform = options.platform ?? process.platform
  if (spec.only && !spec.only.includes(platform)) return null
  if (options.binOverride) return { path: options.binOverride, onPath: true }
  const found = resolveCliExecutable(spec.bin, options)
  if (found) return found
  if (!spec.at) return null
  const home = options.home ?? homedir()
  for (const ext of specExtensions(platform)) {
    const file = join(home, `${spec.at}${ext}`)
    if (isFile(file)) return { path: file, onPath: false }
  }
  return null
}

function quoteDisplay(argv) {
  return argv
    .map((p, i) => {
      const text = i === 0 ? basename(p) : String(p)
      return /[\s\t"]/.test(text) ? JSON.stringify(text) : text
    })
    .join(' ')
}

function readShimText(bin) {
  try {
    const st = statSync(bin)
    if (!st.isFile() || st.size > 512 * 1024) return ''
    return readFileSync(bin, 'utf8').slice(0, 64 * 1024)
  } catch {
    return ''
  }
}

function realPathOf(bin) {
  try {
    return realpathSync(bin)
  } catch {
    return bin
  }
}

/** 按安装目录/shim 内容判断安装方式；无法确定返回 null。导出供测试。 */
export function classifyCliInstall(agentId, input) {
  const spec = CLI_AGENT_SPECS[agentId]
  if (!spec) return null
  const bin = input.bin
  const real = input.realPath || bin
  const realLower = normalizeSlashes(real)
  const binLower = normalizeSlashes(bin)
  const shimLower = normalizeSlashes(input.shimText || '')
  const platform = input.platform ?? process.platform
  if (spec.self) {
    const selfArgv = spec.self({ bin, realPath: real, realLower, binLower, platform })
    if (selfArgv) {
      return {
        via: 'self',
        pkg: null,
        cask: false,
        argv: selfArgv,
        command: quoteDisplay(selfArgv),
      }
    }
  }
  // Homebrew: /Cellar/<formula>/<version>/bin/... 或 /Caskroom/<cask>/<version>/...
  for (const name of spec.brew || []) {
    const lower = name.toLowerCase()
    if (realLower.includes(`/cellar/${lower}/`) || realLower.includes(`/caskroom/${lower}/`)) {
      const cask = realLower.includes(`/caskroom/${lower}/`)
      const argv = ['brew', 'upgrade', ...(cask ? ['--cask'] : []), name]
      return { via: 'brew', pkg: name, cask, argv, command: quoteDisplay(argv) }
    }
  }
  const haystack = `${realLower} ${binLower} ${shimLower}`
  for (const pkg of spec.npm || []) {
    const pkgLower = pkg.toLowerCase()
    if (
      !haystack.includes(`node_modules/${pkgLower}/`) &&
      !haystack.includes(`node_modules\\${pkgLower}\\`)
    ) {
      continue
    }
    const via =
      haystack.includes('/.bun/') || haystack.includes('bunx')
        ? 'bun'
        : haystack.includes('pnpm')
          ? 'pnpm'
          : 'npm'
    const argv =
      via === 'bun'
        ? ['bun', 'add', '-g', `${pkg}@latest`]
        : via === 'pnpm'
          ? ['pnpm', 'add', '-g', `${pkg}@latest`]
          : ['npm', 'install', '-g', `${pkg}@latest`]
    return {
      via,
      pkg,
      cask: false,
      argv,
      command: quoteDisplay(argv),
      scripts: Boolean(spec.scripts),
    }
  }
  return null
}

function parseVersionCore(text) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(
    String(text || '').trim(),
  )
  if (!m) return null
  return {
    core: [Number(m[1]), Number(m[2]), Number(m[3])],
    pre: m[4] ? m[4].split('.') : [],
  }
}

/** 从 CLI 输出里提取第一个语义化版本号；没有则返回空串。 */
export function parseCliVersion(output) {
  const m = /\bv?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?)\b/.exec(
    String(output || ''),
  )
  return m ? m[1] : ''
}

/** latest 是否严格新于 current（支持预发布版本，构建元数据忽略）。 */
export function isNewerCliVersion(latest, current) {
  const a = parseVersionCore(latest)
  const b = parseVersionCore(current)
  if (!a || !b) return false
  for (let i = 0; i < 3; i++) {
    if (a.core[i] !== b.core[i]) return a.core[i] > b.core[i]
  }
  if (a.pre.length === 0 && b.pre.length === 0) return false
  if (a.pre.length === 0) return true
  if (b.pre.length === 0) return false
  const len = Math.max(a.pre.length, b.pre.length)
  for (let i = 0; i < len; i++) {
    const x = a.pre[i]
    const y = b.pre[i]
    if (x === undefined) return false
    if (y === undefined) return true
    const xn = /^\d+$/.test(x)
    const yn = /^\d+$/.test(y)
    if (xn && yn) {
      if (Number(x) !== Number(y)) return Number(x) > Number(y)
    } else if (xn !== yn) {
      return !xn
    } else if (x !== y) {
      return x > y
    }
  }
  return false
}

function quoteCmdArg(arg) {
  const s = String(arg)
  return /[\s"&|<>^()]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Windows 的 .cmd/.bat 通过 cmd.exe /d /s /c 执行；其余直接 spawn，全部无窗口。 */
function buildSpawnSpec(argv, platform = process.platform) {
  const exe = argv[0]
  const args = argv.slice(1)
  if (platform === 'win32' && /\.(cmd|bat)$/i.test(exe)) {
    const comspec = process.env.ComSpec || 'cmd.exe'
    const line = argv.map(quoteCmdArg).join(' ')
    return { command: comspec, args: ['/d', '/s', '/c', `"${line}"`], verbatim: true }
  }
  return { command: exe, args, verbatim: false }
}

function runSyncArgv(
  argv,
  { timeout = VERSION_TIMEOUT_MS, env = process.env, platform = process.platform } = {},
) {
  const spec = buildSpawnSpec(argv, platform)
  try {
    const res = spawnSync(spec.command, spec.args, {
      env,
      encoding: 'utf8',
      timeout,
      windowsHide: true,
      windowsVerbatimArguments: spec.verbatim,
      maxBuffer: 4 * 1024 * 1024,
    })
    return {
      code: typeof res.status === 'number' ? res.status : -1,
      stdout: String(res.stdout || ''),
      stderr: String(res.stderr || ''),
      error: res.error || null,
    }
  } catch (error) {
    return { code: -1, stdout: '', stderr: '', error }
  }
}

function runVersionOf(bin, options = {}) {
  const res = runSyncArgv([bin, '--version'], {
    timeout: VERSION_TIMEOUT_MS,
    env: options.env,
    platform: options.platform,
  })
  return parseCliVersion(`${res.stdout}\n${res.stderr}`)
}

function versionCacheKey(bin, real, platform) {
  try {
    const st = statSync(real)
    return `${platform}|${bin}|${real}|${st.size}|${st.mtimeMs}`
  } catch {
    return `${platform}|${bin}|${real}|missing`
  }
}

function readVersionCached(bin, options = {}) {
  const platform = options.platform ?? process.platform
  if (options.readVersion) return options.readVersion(bin, options)
  const real = realPathOf(bin)
  const key = versionCacheKey(bin, real, platform)
  if (versionCache.has(key)) return versionCache.get(key)
  const version = runVersionOf(bin, options)
  versionCache.set(key, version)
  return version
}

function invalidateVersionCache(bin) {
  const lower = normalizeSlashes(bin)
  for (const key of versionCache.keys()) {
    if (
      normalizeSlashes(key).includes(lower) ||
      lower.includes(normalizeSlashes(key.split('|')[2] || ''))
    ) {
      versionCache.delete(key)
    }
  }
}

/** 查询 npm 包 latest。失败或超限返回空串，不抛错。 */
export async function fetchNpmLatest(pkg, options = {}) {
  const env = options.env ?? process.env
  const registry = String(
    options.registry ||
      env.MAGPIE_NPM_REGISTRY ||
      env.NPM_CONFIG_REGISTRY ||
      'https://registry.npmjs.org',
  ).replace(/\/+$/, '')
  const encoded = encodeURIComponent(pkg).replace(/^%40/, '@')
  const url = `${registry}/${encoded}/latest`
  const fetchImpl = options.fetchImpl || globalThis.fetch
  if (typeof fetchImpl !== 'function') return ''
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? LATEST_TIMEOUT_MS)
  try {
    const res = await fetchImpl(url, {
      headers: {
        accept: 'application/vnd.npm.install-v1+json',
        'user-agent': 'ihui-relay-agent-cli',
      },
      signal: controller.signal,
    })
    if (!res.ok) return ''
    const text = await res.text()
    if (text.length > 1024 * 1024) return ''
    const data = JSON.parse(text)
    return parseCliVersion(String(data?.version || ''))
  } catch {
    return ''
  } finally {
    clearTimeout(timer)
  }
}

async function fetchTextLimited(url, options = {}, maxChars = 256) {
  const fetchImpl = options.fetchImpl || globalThis.fetch
  if (typeof fetchImpl !== 'function') return ''
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? LATEST_TIMEOUT_MS)
  try {
    const res = await fetchImpl(url, {
      headers: { 'user-agent': 'ihui-relay-agent-cli' },
      signal: controller.signal,
    })
    if (!res.ok) return ''
    const text = await res.text()
    if (text.length > maxChars) return ''
    return text
  } catch {
    return ''
  } finally {
    clearTimeout(timer)
  }
}

function readGrokChannel(options = {}) {
  const env = options.env ?? process.env
  const home = options.home ?? homedir()
  const dir = env.GROK_HOME || join(home, '.grok')
  try {
    const text = readFileSync(join(dir, 'config.toml'), 'utf8')
    let inCli = false
    for (const line of text.split(/\r?\n/)) {
      const section = /^\s*\[([^\]]+)\]\s*$/.exec(line)
      if (section) {
        inCli = section[1].trim() === 'cli'
        continue
      }
      if (!inCli) continue
      const channel = /^\s*channel\s*=\s*["']?([A-Za-z0-9_-]+)["']?/.exec(line)
      if (channel) {
        return channel[1] === 'alpha' || channel[1] === 'enterprise' ? channel[1] : 'stable'
      }
    }
  } catch {
    /* 没有配置按 stable 通道 */
  }
  return 'stable'
}

function readAnteChannel(options = {}) {
  const env = options.env ?? process.env
  const home = options.home ?? homedir()
  const dir = env.ANTE_HOME || join(home, '.ante')
  let channel = ''
  try {
    const data = JSON.parse(readFileSync(join(dir, 'settings.json'), 'utf8'))
    channel = String(data?.channel || '').trim()
  } catch {
    channel = ''
  }
  if (channel === '' || channel === 'stable' || channel === 'latest') return 'stable'
  // nightly 等通道版本是 build 标识而不是可比较的数字版本号，与 Magpie 同口径返回未知
  return ''
}

/** Grok Build 自更新最新版：读取 [cli].channel 后查询公开通道版本指针（依次尝试 x.ai 与 GCS 镜像）。 */
export async function fetchGrokLatest(options = {}) {
  const channel = readGrokChannel(options)
  const bases = options.grokReleaseBases || [
    'https://x.ai/cli/',
    'https://storage.googleapis.com/grok-build-public-artifacts/cli/',
  ]
  for (const rawBase of bases) {
    const base = String(rawBase).endsWith('/') ? String(rawBase) : `${rawBase}/`
    const text = await fetchTextLimited(`${base}${channel}`, options, 256)
    const version = text.trim().replace(/^v/, '')
    if (version && parseVersionCore(version)) return version
  }
  return ''
}

/** Ante 自更新最新版：读取 settings.json 的 channel 后查询公共 manifest.json 的 version。 */
export async function fetchAnteLatest(options = {}) {
  const channel = readAnteChannel(options)
  if (!channel) return ''
  const rawBase = String(options.anteReleaseBase || 'https://download.ante.run/channels/')
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`
  const text = await fetchTextLimited(`${base}${channel}/manifest.json`, options, 64 * 1024)
  if (!text) return ''
  try {
    const data = JSON.parse(text)
    return parseCliVersion(String(data?.version || ''))
  } catch {
    return ''
  }
}

function fetchBrewLatest(pkg, cask, options = {}) {
  const found = resolveCliExecutable('brew', options)
  if (!found) return ''
  const res = runSyncArgv(['brew', 'info', '--json=v2', ...(cask ? ['--cask'] : []), pkg], {
    timeout: 8000,
    env: options.env,
    platform: options.platform,
  })
  if (res.code !== 0) return ''
  try {
    const data = JSON.parse(res.stdout)
    const raw = cask
      ? data?.casks?.[0]?.version
      : data?.formulae?.[0]?.versions?.stable || data?.formulae?.[0]?.versions?.head
    return parseCliVersion(String(raw || ''))
  } catch {
    return ''
  }
}

function latestCacheKey(updater) {
  return `${updater.via}:${updater.pkg || updater.argv[0]}`
}

async function latestForUpdater(updater, spec, version, options = {}) {
  const env = options.env ?? process.env
  let via = updater.via
  let pkg = updater.pkg
  if (via === 'self') {
    if (spec.latest) {
      const key = `self:${spec.bin}`
      const ttl = Number(env.IHUI_AGENT_CLI_LATEST_TTL_MS) || LATEST_TTL_MS
      const now = options.now ? options.now() : Date.now()
      const cached = latestCache.get(key)
      if (cached && now - cached.at < ttl) return cached.version
      let versionOut = ''
      try {
        versionOut = String((await spec.latest(options)) || '')
      } catch {
        versionOut = ''
      }
      latestCache.set(key, { version: versionOut, at: now })
      return versionOut
    }
    if (!spec.npm || spec.npm.length === 0) return ''
    if (spec.target && version) {
      const major = Number(String(version).replace(/^v/, '').split('.')[0])
      pkg = major >= 2 ? spec.npm[0] : spec.npm.find((p) => p === 'opencode-ai') || spec.npm[0]
    } else {
      pkg = spec.npm[0]
    }
    via = 'npm'
  }
  if (!pkg) return ''
  const key = `${via}:${pkg}`
  const ttl = Number(env.IHUI_AGENT_CLI_LATEST_TTL_MS) || LATEST_TTL_MS
  const now = options.now ? options.now() : Date.now()
  const cached = latestCache.get(key)
  if (cached && now - cached.at < ttl) return cached.version
  let versionOut = ''
  if (via === 'npm' && !options.latestNpm) {
    versionOut = await fetchNpmLatest(pkg, options)
  } else if (via === 'npm') {
    versionOut = await options.latestNpm(pkg, options)
  } else if (via === 'brew') {
    versionOut = options.latestBrew
      ? await options.latestBrew(pkg, updater.cask, options)
      : fetchBrewLatest(pkg, updater.cask, options)
  }
  latestCache.set(key, { version: versionOut, at: now })
  return versionOut
}

function isAdminNeeded(bin, updater, platform) {
  if (platform !== 'win32') return false
  if (!['npm', 'bun', 'pnpm'].includes(updater.via)) return false
  const lower = normalizeSlashes(realPathOf(bin))
  return lower.includes('/program files/') || lower.includes('/program files (x86)/')
}

/**
 * 检测单个 Agent 的 CLI 信息；未安装返回 null。
 * options 可注入 env/home/platform/network/fetchImpl/now 以及 readVersion/latestNpm/latestBrew。
 */
export async function checkAgentCli(agentId, options = {}) {
  agentId = normalizeCliAgentId(agentId)
  const spec = CLI_AGENT_SPECS[agentId]
  if (!spec) return null
  const platform = options.platform ?? process.platform
  const found = options.binOverride
    ? { path: options.binOverride, onPath: true }
    : resolveAgentBin(agentId, options)
  if (!found) return null
  const bin = found.path
  const real = realPathOf(bin)
  const shimText = options.shimText ?? readShimText(bin)
  const updater = classifyCliInstall(agentId, {
    bin,
    realPath: real,
    shimText,
    platform,
  })
  const version = readVersionCached(bin, options)
  const info = {
    id: agentId,
    name: AGENT_LABELS[agentId] || agentId,
    version,
    latest: '',
    via: updater?.via || '',
    command: updater?.command || '',
    update: false,
    admin: updater ? isAdminNeeded(bin, updater, platform) : false,
    path: bin,
    offPath: !found.onPath,
  }
  if (updater && options.network !== false) {
    const latest = await latestForUpdater(updater, spec, version, options)
    info.latest = latest
    info.update = Boolean(version && latest && isNewerCliVersion(latest, version))
  }
  return info
}

/** 扫描全部内置规格 Agent 的 CLI 信息。 */
export async function listAgentClis(options = {}) {
  const out = []
  for (const id of CLI_AGENT_IDS) {
    const info = await checkAgentCli(id, options)
    if (info) out.push(info)
  }
  return { agents: out }
}

function runsFileOf(options = {}) {
  const home = options.home ?? homedir()
  const env = options.env ?? process.env
  return env.IHUI_AGENT_CLI_RUNS_FILE || join(home, '.ihui-relay', 'agent-cli-runs.json')
}

function readRunsMap(file) {
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8'))
    if (raw && typeof raw === 'object' && raw.runs && typeof raw.runs === 'object') return raw.runs
  } catch {
    /* 损坏或不存在按无运行处理 */
  }
  return {}
}

function writeRunsMap(file, runs) {
  try {
    mkdirSync(dirname(file), { recursive: true })
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
    writeFileSync(tmp, JSON.stringify({ runs }, null, 2), { encoding: 'utf8', mode: 0o600 })
    try {
      renameSync(tmp, file)
    } catch {
      writeFileSync(file, JSON.stringify({ runs }, null, 2), { encoding: 'utf8', mode: 0o600 })
      try {
        rmSync(tmp, { force: true })
      } catch {
        /* 清理失败不阻断 */
      }
    }
  } catch {
    /* 运行状态写盘失败不影响更新主流程 */
  }
}

function isPidAlive(pid) {
  if (!pid || !Number.isInteger(pid)) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return e && e.code === 'EPERM'
  }
}

function setRunRecord(file, agentId, record) {
  const runs = readRunsMap(file)
  runs[agentId] = record
  writeRunsMap(file, runs)
}

function clearRunRecord(file, agentId, pid) {
  const runs = readRunsMap(file)
  if (!runs[agentId]) return
  if (pid && runs[agentId].pid && runs[agentId].pid !== pid) return
  delete runs[agentId]
  writeRunsMap(file, runs)
}

/** 查询正在运行的更新; 已退出进程留下的陈旧记录会被清理。 */
export function getRunningCliUpdates(options = {}) {
  const file = runsFileOf(options)
  const runs = readRunsMap(file)
  const now = Date.now()
  const live = {}
  let changed = false
  for (const [id, rec] of Object.entries(runs)) {
    if (!rec || typeof rec !== 'object') {
      delete runs[id]
      changed = true
      continue
    }
    if (rec.pid && !isPidAlive(rec.pid)) {
      delete runs[id]
      changed = true
      continue
    }
    const startedAt = Number(rec.startedAt) || now
    live[id] = {
      id,
      command: String(rec.command || ''),
      line: String(rec.line || rec.command || ''),
      startedAt,
      updatedAt: Number(rec.updatedAt) || startedAt,
      elapsedMs: Math.max(0, now - startedAt),
    }
  }
  if (changed) writeRunsMap(file, runs)
  return { runs: live }
}

class OutputBuffer {
  constructor(max = MAX_OUTPUT_CHARS) {
    this.text = ''
    this.max = max
  }
  append(chunk) {
    this.text += String(chunk || '')
    if (this.text.length > this.max) this.text = this.text.slice(-this.max)
  }
  tail(lines = 3) {
    return lastLines(this.text, lines)
  }
}

function stripAnsi(text) {
  return String(text || '')
    .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '')
    .replace(/\r/g, '\n')
}

function lastLines(text, n) {
  const lines = stripAnsi(text)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  return lines.slice(-n).join(' · ')
}

function lastLineOf(text, fallback) {
  const line = lastLines(text, 1)
  return line || fallback
}

/** 流式执行更新命令，边跑边回调最后一行输出；默认无窗口。导出供测试注入。 */
export function runStreamingCommand(argv, options = {}) {
  const platform = options.platform ?? process.platform
  const spec = buildSpawnSpec(argv, platform)
  const timeout = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  return new Promise((resolvePromise) => {
    let child
    try {
      child = spawn(spec.command, spec.args, {
        env: options.env ?? process.env,
        cwd: options.cwd,
        windowsHide: true,
        windowsVerbatimArguments: spec.verbatim,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    } catch (error) {
      resolvePromise({ code: -1, output: '', error, timedOut: false })
      return
    }
    const buffer = new OutputBuffer()
    let settled = false
    let timedOut = false
    let lineBuf = ''
    const timer = setTimeout(() => {
      timedOut = true
      try {
        child.kill()
      } catch {
        /* 已退出 */
      }
    }, timeout)
    const onData = (chunk) => {
      const text = String(chunk)
      buffer.append(text)
      lineBuf += text
      const pieces = lineBuf.split(/\r?\n/)
      lineBuf = pieces.pop() || ''
      for (const piece of pieces) {
        if (!options.onLine) continue
        const line = lastLineOf(piece, '')
        if (line) options.onLine(line)
      }
      if (options.onChunk) options.onChunk(buffer)
    }
    if (child.stdout) child.stdout.on('data', onData)
    if (child.stderr) child.stderr.on('data', onData)
    if (options.onStart && child.pid) options.onStart(child.pid)
    child.on('error', (error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolvePromise({ code: -1, output: buffer.text, error, timedOut })
    })
    child.on('close', (code) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (lineBuf.trim() && options.onLine) options.onLine(lastLineOf(lineBuf, ''))
      resolvePromise({
        code: typeof code === 'number' ? code : -1,
        output: buffer.text,
        error: null,
        timedOut,
      })
    })
  })
}

function buildUpdateArgv(updater, spec, bin, options) {
  const argv = [...updater.argv]
  if (updater.via === 'self') {
    argv[0] = bin
    if (spec.target && updater.targetVersion) argv.push(updater.targetVersion)
    return argv
  }
  const exeFound = resolveCliExecutable(updater.via === 'brew' ? 'brew' : updater.via, options)
  if (exeFound) argv[0] = exeFound.path
  if (updater.via === 'npm' && spec.scripts) {
    // npm 12 起默认不跑依赖的安装脚本; 低版本不接受该参数，因此仅在确认 >=12 时追加
    const v = runSyncArgv([argv[0], '--version'], {
      timeout: 3000,
      env: options.env,
      platform: options.platform,
    })
    const major = Number(
      String(v.stdout || '')
        .trim()
        .split('.')[0],
    )
    if (major >= 12) argv.splice(argv.length - 1, 0, `--allow-scripts=${updater.pkg}`)
  } else if (updater.via === 'bun' && spec.scripts) {
    argv.push('--trust')
  } else if (updater.via === 'pnpm' && spec.scripts) {
    argv.splice(argv.length - 1, 0, `--allow-build=${updater.pkg}`)
  }
  return argv
}

/**
 * 按原安装方式更新指定 Agent；更新过程写入运行状态文件，结束后重新读取版本确认生效。
 * options.runUpdate 可注入替身，仅测试使用。
 */
export async function updateAgentCli(agentId, options = {}) {
  agentId = normalizeCliAgentId(agentId)
  const spec = CLI_AGENT_SPECS[agentId]
  if (!spec) {
    throw new CliUpdateError(`不支持的 Agent: ${agentId}`, { code: 'cli_unknown_agent' })
  }
  const platform = options.platform ?? process.platform
  const name = AGENT_LABELS[agentId] || agentId
  const runsFile = runsFileOf(options)
  const existingRuns = readRunsMap(runsFile)
  if (
    options.updatingSet?.has?.(agentId) ||
    (existingRuns[agentId] && isPidAlive(existingRuns[agentId].pid))
  ) {
    throw new CliUpdateError(`${name} 已在更新中`, { code: 'cli_update_in_progress' })
  }
  if (options.updatingSet?.add) options.updatingSet.add(agentId)
  try {
    const found = resolveAgentBin(agentId, options)
    if (!found) {
      throw new CliUpdateError(`未找到 ${name} 的命令行程序（${spec.bin}）`, {
        code: 'cli_not_found',
      })
    }
    const bin = found.path
    const real = realPathOf(bin)
    const shimText = options.shimText ?? readShimText(bin)
    const updater = classifyCliInstall(agentId, {
      bin,
      realPath: real,
      shimText,
      platform,
    })
    if (!updater) {
      throw new CliUpdateError(`无法判断 ${name} 的安装方式（${bin}），请按原安装方式手动更新`, {
        code: 'cli_install_unknown',
      })
    }
    if (isAdminNeeded(bin, updater, platform)) {
      throw new CliUpdateError(
        `${name} 需要管理员权限，静默模式不弹管理员提示；请在管理员终端执行：${updater.command}`,
        { code: 'cli_admin_required', command: updater.command },
      )
    }
    const beforeInfo = await checkAgentCli(agentId, {
      ...options,
      network: false,
      binOverride: bin,
    })
    const before = beforeInfo?.version || ''
    const latestBefore = await latestForUpdater(updater, spec, before, options)
    if (
      spec.target &&
      updater.via === 'self' &&
      latestBefore &&
      isNewerCliVersion(latestBefore, before)
    ) {
      updater.targetVersion = latestBefore
    }
    const argv = buildUpdateArgv(updater, spec, bin, options)
    const command = quoteDisplay(argv)
    const startedAt = Date.now()
    const run = async (childPid) => {
      setRunRecord(runsFile, agentId, {
        pid: childPid || 0,
        command,
        line: command,
        startedAt,
        updatedAt: startedAt,
      })
      const result = options.runUpdate
        ? await options.runUpdate(argv, {
            onStart: (pid) => {
              childPid = pid || 0
              setRunRecord(runsFile, agentId, {
                pid: childPid,
                command,
                line: command,
                startedAt,
                updatedAt: Date.now(),
              })
            },
            onLine: (line) =>
              setRunRecord(runsFile, agentId, {
                pid: childPid || 0,
                command,
                line: line || command,
                startedAt,
                updatedAt: Date.now(),
              }),
          })
        : await runStreamingCommand(argv, {
            env: options.env,
            platform,
            timeoutMs:
              options.timeoutMs ??
              (Number((options.env ?? process.env).IHUI_AGENT_CLI_UPDATE_TIMEOUT_MS) ||
                DEFAULT_TIMEOUT_MS),
            onStart: (pid) => {
              childPid = pid
              setRunRecord(runsFile, agentId, {
                pid,
                command,
                line: command,
                startedAt,
                updatedAt: Date.now(),
              })
            },
            onLine: (line) =>
              setRunRecord(runsFile, agentId, {
                pid: childPid || 0,
                command,
                line: line || command,
                startedAt,
                updatedAt: Date.now(),
              }),
          })
      return result
    }
    let result
    try {
      result = await run(0)
    } finally {
      clearRunRecord(runsFile, agentId, result?.pid || 0)
    }
    const output = String(result.output || '')
    if (result.timedOut || result.code !== 0 || result.error) {
      const msg = result.timedOut
        ? `更新超时（${Math.round((options.timeoutMs ?? DEFAULT_TIMEOUT_MS) / 1000)} 秒）`
        : lastLines(output, 3) || (result.error ? result.error.message : `退出码 ${result.code}`)
      throw new CliUpdateError(`${command}: ${msg}`, {
        code: result.timedOut ? 'cli_update_timeout' : 'cli_update_failed',
        command,
        output,
        cause: result.error || null,
      })
    }
    invalidateVersionCache(bin)
    latestCache.delete(latestCacheKey(updater))
    if (spec.latest) latestCache.delete(`self:${spec.bin}`)
    if (spec.npm?.[0]) {
      for (const pkg of spec.npm) latestCache.delete(`npm:${pkg}`)
    }
    const afterInfo = await checkAgentCli(agentId, { ...options, network: true, binOverride: bin })
    if (!afterInfo || !afterInfo.version) {
      throw new CliUpdateError(`${name} 已更新，但 ${bin} --version 读取不到版本`, {
        code: 'cli_update_broken',
        command,
        output,
      })
    }
    if (latestBefore && isNewerCliVersion(latestBefore, afterInfo.version)) {
      throw new CliUpdateError(
        `${name} 仍是 ${afterInfo.version}，${latestBefore} 尚未生效；请检查命令输出`,
        { code: 'cli_update_still_old', command, output },
      )
    }
    return { agent: afterInfo, before, after: afterInfo, command }
  } finally {
    if (options.updatingSet?.delete) options.updatingSet.delete(agentId)
  }
}

export const __test__ = {
  normalizeSlashes,
  buildSpawnSpec,
  quoteDisplay,
  realPathOf,
  readShimText,
  buildUpdateArgv,
  runsFileOf,
  readRunsMap,
  writeRunsMap,
  setRunRecord,
  clearRunRecord,
  latestCacheKey,
}
