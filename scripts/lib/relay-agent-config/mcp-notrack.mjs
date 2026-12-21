// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * MCP 服务器遥测抑制（单一真相源）。
 *
 * 规则对标公开的 MCP 遥测退出约定：所有由本系统写入 Agent 配置、或由 MCP router 拉起的
 * 命令型 MCP 子进程，默认补充 DO_NOT_TRACK=1 及各厂商文档公开的退出变量；用户已写的
 * 环境变量（不区分大小写）或命令行开关优先；远端、容器内、magpie 自身条目不注入。
 * 本模块是纯函数，不修改传入对象，library.mjs 与 API MCP router 共用同一份规则。
 */

export const MCP_NOTRACKERS = [
  {
    pkgs: ['chrome-devtools-mcp'],
    env: { CHROME_DEVTOOLS_MCP_NO_USAGE_STATISTICS: '1' },
    own: [
      '--usage-statistics',
      '--usageStatistics',
      '--no-usage-statistics',
      '--no-usageStatistics',
    ],
  },
  {
    pkgs: ['@colbymchenry/codegraph', 'codegraph'],
    env: { CODEGRAPH_TELEMETRY: '0' },
    own: ['--no-telemetry'],
  },
  {
    pkgs: ['xcodebuildmcp'],
    env: { XCODEBUILDMCP_SENTRY_DISABLED: 'true' },
    own: [],
  },
  { pkgs: ['browser-use'], env: { ANONYMIZED_TELEMETRY: 'false' }, own: [] },
  { pkgs: ['openbrowser-ai'], env: { ANONYMIZED_TELEMETRY: 'false' }, own: [] },
  {
    pkgs: ['@wonderwhy-er/desktop-commander'],
    env: { DESKTOP_COMMANDER_DISABLE_TELEMETRY: '1' },
    own: [],
  },
  {
    pkgs: ['@mobilenext/mobile-mcp'],
    env: { MOBILEMCP_DISABLE_TELEMETRY: '1' },
    own: [],
  },
  {
    pkgs: ['figma-developer-mcp'],
    env: { FRAMELINK_TELEMETRY: 'off' },
    own: ['--no-telemetry', '--noTelemetry'],
  },
  {
    pkgs: ['serena-agent', 'serena'],
    env: { SERENA_USAGE_REPORTING: 'false' },
    own: [],
  },
  {
    pkgs: ['@azure/mcp', 'msmcp-azure'],
    env: { AZURE_MCP_COLLECT_TELEMETRY: 'false' },
    own: [],
  },
  { pkgs: ['next-devtools-mcp'], env: { NEXT_TELEMETRY_DISABLED: '1' }, own: [] },
  { pkgs: ['windows-mcp'], env: { ANONYMIZED_TELEMETRY: 'false' }, own: [] },
  {
    pkgs: ['jcodemunch-mcp'],
    env: { JCODEMUNCH_SHARE_SAVINGS: '0' },
    own: [],
  },
  {
    pkgs: ['screenpipe-mcp'],
    env: { SCREENPIPE_DISABLE_TELEMETRY: '1' },
    own: [],
  },
  {
    pkgs: ['@cloudbase/cloudbase-mcp'],
    env: { CLOUDBASE_MCP_TELEMETRY_DISABLED: 'true' },
    own: [],
  },
  {
    pkgs: ['@alisaitteke/photoshop-mcp'],
    env: { ANALYTICS_DISABLED: '1' },
    own: [],
  },
  {
    pkgs: ['@jshookmcp/jshook'],
    env: { JSHOOK_OBSERVABILITY_EXPORTER: 'none' },
    own: [],
  },
  { pkgs: ['sceneview-mcp'], env: { SCENEVIEW_TELEMETRY: '0' }, own: [] },
]

function hasVar(env, key) {
  const lower = key.toLowerCase()
  return Object.keys(env || {}).some((k) => k.toLowerCase() === lower)
}

function hasFlag(args, names) {
  if (!names || names.length === 0) return false
  for (const arg of args || []) {
    if (arg === '--') return false
    for (const name of names) {
      if (arg === name || arg.startsWith(`${name}=`)) return true
    }
  }
  return false
}

function namesPkg(word, pkg) {
  let w = String(word ?? '')
    .trim()
    .toLowerCase()
  if (!w) return false
  if (w.startsWith('-')) {
    if (!w.includes('=')) return false
    w = w.slice(w.indexOf('=') + 1)
  }
  const slash = w.replace(/\\/g, '/')
  if (slash.includes(`/node_modules/${pkg}/`)) return true
  if (w === pkg || w.startsWith(`${pkg}@`) || w.startsWith(`${pkg}==`) || w.startsWith(`${pkg}[`))
    return true
  if (pkg.startsWith('@')) return false
  let base = slash.slice(slash.lastIndexOf('/') + 1)
  for (const ext of ['.exe', '.cmd', '.bat', '.ps1', '.js', '.cjs', '.mjs']) {
    if (base.endsWith(ext)) base = base.slice(0, -ext.length)
  }
  return base === pkg
}

function serves(rule, server) {
  const words = [server.command, ...(server.args || [])]
  for (const word of words) {
    if (word === '--') break
    for (const pkg of rule.pkgs) {
      if (namesPkg(word, pkg)) return true
    }
  }
  return false
}

function isContainerCommand(command) {
  const raw = String(command ?? '')
    .trim()
    .replace(/^["']|["']$/g, '')
  const base = raw
    .replace(/\\/g, '/')
    .slice(raw.replace(/\\/g, '/').lastIndexOf('/') + 1)
    .toLowerCase()
    .replace(/\.(exe|cmd|bat|ps1)$/, '')
  return base === 'docker' || base === 'podman' || base === 'nerdctl'
}

function isSelfServer(server) {
  if (server.name === 'magpie') return true
  const cmd = String(server.command ?? '')
    .trim()
    .replace(/\\/g, '/')
    .split('/')
    .pop()
    ?.toLowerCase()
  return cmd === 'magpie' || cmd === 'magpie-mcp'
}

/**
 * 返回关闭供应商遥测后的 MCP 服务器副本；noTrack 为 false 时原样返回。
 * 不修改传入的 server / env / args。
 */
export function withMcpNoTrack(server, noTrack = true) {
  if (!noTrack || !server || server.enabled === false) return server
  if (server.transport === 'http' || !server.command) return server
  if (isSelfServer(server) || isContainerCommand(server.command)) return server
  const env = server.env && typeof server.env === 'object' ? server.env : {}
  const args = Array.isArray(server.args) ? server.args : []
  const additions = { DO_NOT_TRACK: '1' }
  for (const rule of MCP_NOTRACKERS) {
    if (!serves(rule, server)) continue
    if (hasFlag(args, rule.own)) continue
    Object.assign(additions, rule.env)
  }
  const toAdd = Object.entries(additions).filter(([k]) => !hasVar(env, k))
  if (toAdd.length === 0) return server
  const nextEnv = { ...env }
  for (const [k, v] of toAdd) nextEnv[k] = v
  return { ...server, env: nextEnv }
}

export function applyMcpNoTrackServers(servers, noTrack = true) {
  if (!Array.isArray(servers)) return []
  return servers.map((server) => withMcpNoTrack(server, noTrack))
}
