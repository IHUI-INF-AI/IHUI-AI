// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Smooth 桌面任务栏 —— IHUI-AI 内置桌面工具的「一键配置器」（唯一真相源）。
 *
 * 上游：https://github.com/fursonek/smooth（GPL-3.0-only，源码原件在 tools/smooth/，
 * 逐文件校验与 v0.7.2 官方目录树一致；版本 / 发布件大小 / SHA-256 全在 tools/smooth/manifest.json）。
 *
 * 用法：
 *   node scripts/smooth-tool.mjs status              查状态（支持 / 已装版本 / 是否在运行 / 开机自启）
 *   node scripts/smooth-tool.mjs enable              一键配置并启用（装到用户目录 + 快捷方式 + 已安装应用登记 + 启动 + 校验进程）
 *   node scripts/smooth-tool.mjs enable --source     强制先从 tools/smooth 源码 cargo build --release 再装
 *   node scripts/smooth-tool.mjs enable --binary <f> 用指定 exe 安装（自备构建）
 *   node scripts/smooth-tool.mjs disable             退出 Smooth（守护进程自动把 Windows 原生任务栏放回来）
 *   node scripts/smooth-tool.mjs restore             异常兜底：强制还原 Windows 原生任务栏
 *   node scripts/smooth-tool.mjs build               从 tools/smooth 源码构建（需 Rust 工具链）
 *
 * 任意命令加 `--json` 输出**单行 JSON**（AI / 自动化的调用契约，退出码 0=成功 1=失败）。
 * 二进制来源优先级：--binary → （--source 时）本地源码构建 → tools/smooth/target/release/smooth.exe
 * → .cache/smooth 缓存 → 官方发布件下载（先镜像后官方；逐字节 SHA-256 + 大小校验才落盘）。
 *
 * 为什么不用 `smooth --uninstall` 做程序化卸载：上游卸载会弹 MessageBox 要人点确认，不适合一键/无人值守，
 * 所以本脚本只封装无交互的生命周期（status / enable / disable / restore / build）；卸载走 Windows「已安装的应用」。
 */
import { execFileSync, spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'

// MSVC 工具链注入判据单源（scripts/lib/msvc-env.mjs，与桌面端构建入口共用，不另写一份）。
import { needsMsvcInjection, planBuildEnv } from './lib/msvc-env.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const SMOOTH_SOURCE_DIR = path.join(ROOT, 'tools', 'smooth')
const MANIFEST_PATH = path.join(SMOOTH_SOURCE_DIR, 'manifest.json')

const UNINSTALL_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Smooth'
const RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'
const DEFAULT_MIRRORS = 'https://ghfast.top/,https://gh-proxy.com/,https://ghproxy.net/'

export function loadManifest(file = MANIFEST_PATH) {
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

export function detectArch(arch = process.arch) {
  if (arch === 'x64') return 'x64'
  if (arch === 'arm64') return 'arm64'
  return ''
}

export function parseWindowsBuild(release = os.release()) {
  const m = /^\d+\.\d+\.(\d+)/.exec(String(release))
  return m ? Number(m[1]) : 0
}

export function platformSupport({
  platform = process.platform,
  release = os.release(),
  arch = process.arch,
  manifest = loadManifest(),
} = {}) {
  if (platform !== 'win32')
    return { supported: false, arch: '', build: 0, reason: 'Smooth 只支持 Windows 11' }
  const a = detectArch(arch)
  if (!a) return { supported: false, arch: '', build: 0, reason: `不支持的 CPU 架构: ${arch}` }
  const build = parseWindowsBuild(release)
  const min = Number(manifest.minWindowsBuild || 22000)
  if (build < min) {
    return {
      supported: false,
      arch: a,
      build,
      reason: `需要 Windows 11（内部版本 >= ${min}），当前 ${build || '未知'}`,
    }
  }
  return { supported: true, arch: a, build, reason: '' }
}

export function resolvePaths(env = process.env) {
  const local = env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
  const roaming = env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
  return {
    installedDir: path.join(local, 'Programs', 'Smooth'),
    installedExe: path.join(local, 'Programs', 'Smooth', 'smooth.exe'),
    dataDir: path.join(local, 'Smooth'),
    shortcut: path.join(roaming, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Smooth.lnk'),
    cacheDir: path.join(ROOT, '.cache', 'smooth'),
  }
}

/** 解析 `reg query` 输出里指定值的文本（找不到返回空串）。 */
export function parseRegQueryValue(output, name) {
  for (const line of String(output || '').split(/\r?\n/)) {
    const m = new RegExp(`^\\s+${name}\\s+REG_\\w+\\s*(.*)$`, 'i').exec(line)
    if (m) return m[1].trim()
  }
  return ''
}

function regQueryValue(key, name) {
  const r = spawnSync('reg.exe', ['query', key, '/v', name], {
    encoding: 'utf8',
    windowsHide: true,
  })
  if (r.status !== 0) return ''
  return parseRegQueryValue(r.stdout, name)
}

/** 解析 `tasklist /FO CSV /NH` 的行；locale 无关（只认带引号的 "映像名","PID" 行）。 */
export function parseTasklistCsv(stdout) {
  const rows = []
  for (const line of String(stdout || '').split(/\r?\n/)) {
    const m = /^"([^"]+)","(\d+)"/.exec(line.trim())
    if (m) rows.push({ image: m[1], pid: Number(m[2]) })
  }
  return rows
}

export function listSmoothProcesses() {
  if (process.platform !== 'win32') return []
  const r = spawnSync('tasklist.exe', ['/FI', 'IMAGENAME eq smooth.exe', '/FO', 'CSV', '/NH'], {
    encoding: 'utf8',
    windowsHide: true,
  })
  return parseTasklistCsv(r.stdout).filter((p) => p.image.toLowerCase() === 'smooth.exe')
}

export function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

export function fileMatches(file, asset) {
  try {
    if (fs.statSync(file).size !== asset.size) return false
    return sha256File(file) === asset.sha256
  } catch {
    return false
  }
}

/** 下载地址链：先镜像、后官方；可用 SMOOTH_DOWNLOAD_MIRRORS 覆盖镜像（空串=只用官方）。 */
export function downloadUrls(asset, env = process.env) {
  const url = asset.url
  const raw =
    env.SMOOTH_DOWNLOAD_MIRRORS === undefined ? DEFAULT_MIRRORS : env.SMOOTH_DOWNLOAD_MIRRORS
  const mirrors = String(raw)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const out = mirrors.map((m) => `${m.endsWith('/') ? m : `${m}/`}${url}`)
  out.push(url)
  return out
}

export function getStatus(manifest = loadManifest(), env = process.env) {
  const sup = platformSupport({ manifest })
  const p = resolvePaths(env)
  const installed = fs.existsSync(p.installedExe)
  const installedVersion = installed ? regQueryValue(UNINSTALL_KEY, 'DisplayVersion') : ''
  const procs = sup.supported ? listSmoothProcesses() : []
  const running = procs.length > 0
  const autostart = Boolean(regQueryValue(RUN_KEY, 'Smooth'))
  return {
    supported: sup.supported,
    reason: sup.reason,
    arch: sup.arch,
    build: sup.build,
    expectedVersion: manifest.version,
    installed,
    installedVersion,
    running,
    processCount: procs.length,
    autostart,
    enabled: installed && running,
    paths: { installedExe: p.installedExe, dataDir: p.dataDir, shortcut: p.shortcut },
  }
}

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

function waitFor(predicate, timeoutMs, intervalMs = 400) {
  const deadline = Date.now() + timeoutMs
  do {
    if (predicate()) return true
    sleepSync(intervalMs)
  } while (Date.now() < deadline)
  return predicate()
}

export function localBuildPath() {
  return path.join(
    SMOOTH_SOURCE_DIR,
    'target',
    'release',
    process.platform === 'win32' ? 'smooth.exe' : 'smooth',
  )
}

/** 下载官方发布件（镜像优先）到 .cache/smooth 并做 SHA-256 + 大小校验。 */
export function ensureAsset(manifest, arch, env = process.env, log = () => {}) {
  const asset = manifest.releaseAssets[arch]
  if (!asset) throw new Error(`manifest.json 缺少 ${arch} 架构的发布件`)
  const p = resolvePaths(env)
  fs.mkdirSync(p.cacheDir, { recursive: true })
  const cached = path.join(p.cacheDir, `${manifest.name}-${manifest.version}-${arch}.exe`)
  if (fileMatches(cached, asset)) return { binary: cached, source: 'cache', verified: true }
  const tmp = `${cached}.part`
  const failures = []
  for (const url of downloadUrls(asset, env)) {
    fs.rmSync(tmp, { force: true })
    log(`下载 ${url}`)
    const r = spawnSync(
      'curl.exe',
      ['-fLsS', '--connect-timeout', '15', '--max-time', '150', '-o', tmp, url],
      {
        encoding: 'utf8',
        windowsHide: true,
      },
    )
    if (r.status === 0 && fileMatches(tmp, asset)) {
      fs.renameSync(tmp, cached)
      return { binary: cached, source: 'download', verified: true, url }
    }
    failures.push(`${url} → ${r.status === 0 ? '校验不通过' : `exit ${r.status}`}`)
    fs.rmSync(tmp, { force: true })
  }
  throw new Error(`Smooth ${manifest.version} 发布件下载失败或校验不通过：${failures.join('；')}`)
}

/** 取 vcvars64.bat 注入后的环境块（Windows 没有现成 MSVC 环境时 cargo 找不到 link.exe）。 */
function windowsMsvcEnv(env = process.env) {
  if (!needsMsvcInjection()) return { ok: true, env }
  const runCapture = (vcvars) =>
    execFileSync(
      `${env.SystemRoot ?? 'C:\\Windows'}\\System32\\cmd.exe`,
      ['/d', '/s', '/c', 'chcp 65001 >nul && call vcvars64.bat && set'],
      {
        cwd: path.dirname(vcvars),
        encoding: 'utf8',
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        maxBuffer: 8 << 20,
      },
    )
  return planBuildEnv({ env, existsSync: fs.existsSync, runCapture })
}

/** 从 tools/smooth 源码构建（Rust >= 1.90 + VS C++ 构建工具）。 */
export function buildFromSource(log = () => {}) {
  const exe = localBuildPath()
  let env = process.env
  if (needsMsvcInjection()) {
    const plan = windowsMsvcEnv(process.env)
    if (!plan.ok) {
      throw new Error(
        `未找到 Visual Studio C++ 构建工具（MSVC 链接器）：${plan.reason}；请安装 VS Build Tools 的「使用 C++ 的桌面开发」后重试`,
      )
    }
    env = plan.env
    log(`已注入 MSVC 工具链：${plan.linkFrom}`)
  }
  // 固定产物落点：本机若设有全局 CARGO_TARGET_DIR（桌面端共用 C:\IHUI-Build\target 之类），
  // 产物就不在 tools/smooth/target 下、后续 localBuildPath() 也找不到 —— 构建前显式清掉。
  env = { ...env }
  delete env.CARGO_TARGET_DIR
  delete env.CARGO_BUILD_TARGET_DIR
  const r = spawnSync('cargo', ['build', '--release'], {
    cwd: SMOOTH_SOURCE_DIR,
    stdio: 'inherit',
    windowsHide: true,
    env,
  })
  if (r.error) throw r.error
  if (r.status !== 0) throw new Error(`cargo build --release 失败（exit ${r.status}）`)
  if (!fs.existsSync(exe)) throw new Error(`构建结束但找不到产物: ${exe}`)
  log(`构建完成: ${exe}`)
  return exe
}

/** 一键启用：取二进制 → smooth --install → 轮询核验安装完成且进程在跑。 */
export function enable({
  manifest = loadManifest(),
  env = process.env,
  source = false,
  binary = '',
  log = () => {},
} = {}) {
  const sup = platformSupport({ manifest })
  if (!sup.supported) throw new Error(sup.reason)
  const p = resolvePaths(env)
  let st = getStatus(manifest, env)
  if (st.running && st.installed && st.installedVersion === manifest.version) {
    return {
      ok: true,
      action: 'enable',
      changed: false,
      note: 'Smooth 已是目标版本且正在运行，无需重复安装',
      status: st,
    }
  }
  let bin = ''
  let from = ''
  if (binary) {
    bin = path.resolve(binary)
    from = 'explicit'
  } else if (source) {
    log('从 tools/smooth 源码构建…')
    bin = buildFromSource(log)
    from = 'source'
  } else if (fs.existsSync(localBuildPath())) {
    bin = localBuildPath()
    from = 'source-build'
  } else {
    const got = ensureAsset(manifest, sup.arch, env, log)
    bin = got.binary
    from = got.source
  }
  if (!fs.existsSync(bin)) throw new Error(`找不到 Smooth 可执行文件: ${bin}`)
  log(`执行 ${bin} --install`)
  // stdio 必须 ignore：上游 --install 会把「已安装副本」以 DETACHED 方式拉起来并继承句柄；
  // 若这里用管道收 stdout/stderr，孙子进程握着管道写端不放，spawnSync 会一直等到超时误报。
  const r = spawnSync(bin, ['--install'], { stdio: 'ignore', windowsHide: true, timeout: 60000 })
  if (r.error) throw r.error
  if (r.status !== 0) throw new Error(`smooth --install 失败（exit ${r.status}）`)
  const up = waitFor(
    () => {
      const cur = getStatus(manifest, env)
      return cur.installed && cur.running
    },
    30000,
    500,
  )
  st = getStatus(manifest, env)
  if (!up) {
    throw new Error(
      `安装命令已执行，但 30 秒内未看到 Smooth 进程启动（installed=${st.installed} running=${st.running}）`,
    )
  }
  return { ok: true, action: 'enable', changed: true, binary: bin, source: from, status: st }
}

/** 一键停用：smooth --quit，等守护进程把 Windows 原生任务栏放回来。 */
export function disable({ manifest = loadManifest(), env = process.env, log = () => {} } = {}) {
  const p = resolvePaths(env)
  let st = getStatus(manifest, env)
  if (!st.running) {
    return {
      ok: true,
      action: 'disable',
      changed: false,
      note: 'Smooth 未在运行（Windows 原生任务栏已就位）',
      status: st,
    }
  }
  if (!fs.existsSync(p.installedExe))
    throw new Error(`Smooth 在运行但找不到安装文件: ${p.installedExe}`)
  log('执行 smooth --quit')
  spawnSync(p.installedExe, ['--quit'], { windowsHide: true, timeout: 30000 })
  let stopped = waitFor(() => listSmoothProcesses().length === 0, 15000, 400)
  if (!stopped) {
    log('进程仍在，执行 smooth --restore 兜底')
    spawnSync(p.installedExe, ['--restore'], { windowsHide: true, timeout: 15000 })
    stopped = waitFor(() => listSmoothProcesses().length === 0, 8000, 400)
  }
  st = getStatus(manifest, env)
  if (!stopped)
    throw new Error(`Smooth 进程仍在运行（${st.processCount} 个），可手动执行 smooth --restore`)
  return { ok: true, action: 'disable', changed: true, status: st }
}

/** 异常兜底：强制把 Windows 原生任务栏放回来。 */
export function restore({ manifest = loadManifest(), env = process.env } = {}) {
  const p = resolvePaths(env)
  if (!fs.existsSync(p.installedExe)) throw new Error(`未安装 Smooth，找不到: ${p.installedExe}`)
  spawnSync(p.installedExe, ['--restore'], { windowsHide: true, timeout: 15000 })
  return { ok: true, action: 'restore', status: getStatus(manifest, env) }
}

export function parseArgs(argv) {
  const out = { cmd: 'status', json: false, source: false, binary: '', help: false }
  const words = []
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--json') out.json = true
    else if (a === '--source' || a === '--from-source') out.source = true
    else if (a === '--binary') out.binary = argv[i + 1] || ''
    else if (a === '--help' || a === '-h') out.help = true
    else if (!a.startsWith('-')) words.push(a)
  }
  if (words[0]) out.cmd = words[0]
  return out
}

function humanStatus(st) {
  const lines = []
  lines.push(`Smooth 目标版本 ${st.expectedVersion}（tools/smooth 源码，GPL-3.0）`)
  lines.push(
    `本机支持: ${st.supported ? `是（${st.arch} / Windows build ${st.build}）` : `否 - ${st.reason}`}`,
  )
  lines.push(`已安装: ${st.installed ? `是（版本 ${st.installedVersion || '未知'}）` : '否'}`)
  lines.push(`运行中: ${st.running ? `是（${st.processCount} 个进程）` : '否'}`)
  lines.push(`开机自启: ${st.autostart ? '是' : '否'}`)
  lines.push(`一键启用状态: ${st.enabled ? '已启用' : '未启用'}`)
  lines.push(`安装路径: ${st.paths.installedExe}`)
  return lines.join('\n')
}

const HELP = `Smooth 一键配置器
  node scripts/smooth-tool.mjs status [--json]
  node scripts/smooth-tool.mjs enable [--json] [--source] [--binary <exe>]
  node scripts/smooth-tool.mjs disable [--json]
  node scripts/smooth-tool.mjs restore [--json]
  node scripts/smooth-tool.mjs build
`

export function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv)
  const log = args.json ? () => {} : (m) => console.error(`· ${m}`)
  const emit = (payload) => {
    if (args.json) {
      console.log(JSON.stringify(payload))
    } else if (payload.ok) {
      if (payload.status) console.log(humanStatus(payload.status))
      if (payload.note) console.log(payload.note)
      if (payload.action === 'enable' && payload.changed) console.log('已启用 Smooth 任务栏。')
      if (payload.action === 'disable' && payload.changed)
        console.log('已停用 Smooth，Windows 原生任务栏已恢复。')
      if (payload.action === 'restore') console.log('已请求还原 Windows 原生任务栏。')
    }
  }
  try {
    if (args.help) {
      console.log(HELP)
      return 0
    }
    const manifest = loadManifest()
    let payload
    if (args.cmd === 'status') payload = { ok: true, action: 'status', status: getStatus(manifest) }
    else if (args.cmd === 'enable') {
      payload = enable({ manifest, source: args.source, binary: args.binary, log })
    } else if (args.cmd === 'disable') payload = disable({ manifest, log })
    else if (args.cmd === 'restore') payload = restore({ manifest })
    else if (args.cmd === 'build') {
      const exe = buildFromSource(log)
      payload = { ok: true, action: 'build', binary: exe }
      if (!args.json) console.log(`构建完成: ${exe}`)
      else console.log(JSON.stringify(payload))
      return 0
    } else throw new Error(`未知命令: ${args.cmd}\n${HELP}`)
    emit(payload)
    return payload.ok === false ? 1 : 0
  } catch (e) {
    const msg = e && e.message ? e.message : String(e)
    if (args.json) console.log(JSON.stringify({ ok: false, action: args.cmd, error: msg }))
    else console.error(`❌ ${msg}`)
    return 1
  }
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  process.exitCode = main()
}
