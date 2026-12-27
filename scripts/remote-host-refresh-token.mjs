// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 为远程被控端守护进程生成本机长效主机凭据（禁止把令牌写进仓库或日志）。
// 默认写入 %USERPROFILE%\.ihui\remote-host-cred.json，仅当前用户可读写。
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..')
const CRED_FILE = join(homedir(), '.ihui', 'remote-host-cred.json')
const HOST_TICKET_URL = 'https://www.aizhs.top/api/remote/host-ticket'
const REFRESH_AHEAD_MS = 7 * 24 * 60 * 60 * 1000

function expiresAtOf(token) {
  try {
    const payload = JSON.parse(
      Buffer.from(String(token).split('.')[1] || '', 'base64url').toString('utf8'),
    )
    return Number(payload.exp) * 1000 || 0
  } catch {
    return 0
  }
}

const CRED_STORE = join(REPO, 'apps', 'desktop', 'remote-host', 'cred_store.py')
const HOST_VENV_PY = join(REPO, 'apps', 'desktop', 'remote-host', '.venv', 'Scripts', 'python.exe')

function resolveCredPython() {
  if (existsSync(HOST_VENV_PY)) return HOST_VENV_PY
  return 'python'
}

function runCredStore(args, input = '') {
  return execFileSync(resolveCredPython(), [CRED_STORE, ...args], {
    input,
    encoding: 'utf8',
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'pipe'],
  }).trim()
}

function readCredSummary() {
  try {
    return JSON.parse(runCredStore(['--summary-json']))
  } catch {
    return { present: false, hostTokenMode: false, powerMode: 'off', hasHostToken: false, hostTokenExpiresAt: 0 }
  }
}

const summary = readCredSummary()
const ifNeeded = process.argv.includes('--if-needed')
if (
  ifNeeded &&
  summary.hasHostToken &&
  Number(summary.hostTokenExpiresAt || 0) > Date.now() + REFRESH_AHEAD_MS
) {
  console.log('[remote-host-token] 主机凭据仍在有效期内，无需刷新')
  process.exit(0)
}

const mintScript = join(REPO, 'benchmarks', 'tool-use', 'mint_e2e_token.mjs')
if (!existsSync(mintScript)) {
  console.error('[remote-host-token] 找不到本机管理员令牌签发脚本：' + mintScript)
  process.exit(2)
}

let shortToken = ''
try {
  shortToken = execFileSync(
    process.execPath,
    [mintScript, '--print', '--ttl-sec', '180'],
    { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true },
  )
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .pop()
    .trim()
} catch (err) {
  console.error('[remote-host-token] 签发本机短期令牌失败：' + (err?.message || err))
  process.exit(1)
}
if (!shortToken) {
  console.error('[remote-host-token] 未取得本机短期令牌')
  process.exit(1)
}

let payload = null
try {
  // 走系统自带 curl（沿用 Windows 证书信任链），短令牌只经标准输入传参，不进命令行。
  const curl = join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'curl.exe')
  const raw = execFileSync(
    curl,
    ['-sS', '--ssl-no-revoke', '-m', '15', '-X', 'POST', '-K', '-', HOST_TICKET_URL],
    {
      input: `header = "Authorization: Bearer ${shortToken}"\nheader = "User-Agent: IHUI-RemoteHost/1.0 (+https://aizhs.top)"\n`,
      encoding: 'utf8',
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    },
  )
  payload = JSON.parse(raw)
  if (!payload?.data?.wsToken) {
    throw new Error(`返回无有效凭据: ${payload?.message || payload?.error || '未知错误'}`)
  }
} catch (err) {
  console.error('[remote-host-token] 申请长效主机凭据失败：' + (err?.message || err))
  process.exit(1)
}

const hostToken = String(payload.data.wsToken).trim()
const hostTokenExpiresAt = expiresAtOf(hostToken) || Date.now() + 30 * 24 * 60 * 60 * 1000
const nextPowerMode = ['off', 'simulate', 'live'].includes(String(summary.powerMode || ''))
  ? String(summary.powerMode)
  : 'off'
// 密钥只经标准输入交给 DPAPI 凭据工具合并写入，不进命令行参数、不进日志；保留既有电源开关。
try {
  runCredStore(
    ['--merge-stdin'],
    JSON.stringify({
      hostTokenMode: true,
      hostToken,
      hostTokenExpiresAt,
      hostTokenUpdatedAt: Date.now(),
      powerMode: nextPowerMode,
      _remove: ['noPower', 'account', 'password'],
    }),
  )
} catch {
  console.error('[remote-host-token] 写入加密主机凭据失败（DPAPI 工具不可用）')
  process.exit(1)
}
console.log('[remote-host-token] 长效主机凭据已更新（DPAPI 加密），有效期至 ' + new Date(hostTokenExpiresAt).toLocaleString('zh-CN', { hour12: false }))
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
