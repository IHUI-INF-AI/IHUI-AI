#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 安装器 /UPDATE 零弹窗回归测试（Windows 真机）。
 *
 * 静态门禁只能证明代码里没有 MessageBox/Abort；这个脚本证明**进程真的会退出**：
 * 旧版曾把 MessageBox 放在 .onInit，/S 静默参数压不住，安装器永久挂住。
 * 任何弹窗回归都会让 spawnSync 超时，测试直接红。
 *
 * 用法：
 *   node scripts/check-desktop-installer-e2e.mjs --installer <智汇AI_x.y.z_x64-setup.exe>
 *
 * 判据：
 *   0. 同名进程在跑时静默安装 exit 5，且该进程仍活着（安装器绝不 KillProcess）；
 *   1. 静默安装 exit 0，state.json 可解析；
 *   2. /S /UPDATE exit 2 且 < 8s；state.json 被误删但 .bak / launcher-version 仍在时同样 exit 2；
 *   3. 非静默 /UPDATE exit 2 且 < 8s（这条最容易把弹窗带回来）；
 *   4. 两次 /UPDATE 后 state.json 逐字节不变；
 *   5. 卸载时同名进程在跑：不杀进程、不继续删除；随后静默卸载 exit 0，目录删除。
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'

const TIMEOUT_UPDATE_MS = 8_000
// 80MB 安装包 + 杀软扫描 + 共享高负载机器：静默解压实测可超过 60s，给足 180s 仍能咬住弹窗挂死。
const TIMEOUT_INSTALL_MS = 180_000
let cleanupRoot = ''

function argValue(name) {
  const idx = process.argv.indexOf(name)
  return idx >= 0 ? process.argv[idx + 1] : ''
}

// 兜底路径由 tauri.conf.json 现读派生(产品名 + 版本):硬编码版本号每发一次版就腐烂一次
const desktopConf = JSON.parse(
  readFileSync(new URL('../apps/desktop/src-tauri/tauri.conf.json', import.meta.url), 'utf8'),
)
const installer = resolve(
  argValue('--installer') ||
    `apps/desktop/src-tauri/target/release/bundle/nsis/${desktopConf.productName}_${desktopConf.version}_x64-setup.exe`,
)

function fail(message, root) {
  console.error(`[installer-e2e] FAIL: ${message}`)
  restoreEnvironment()
  const dir = root || cleanupRoot
  if (dir) rmSync(dir, { recursive: true, force: true })
  process.exit(1)
}

function run(label, exe, args, timeout, expected) {
  const started = Date.now()
  const r = spawnSync(exe, args, {
    timeout,
    windowsHide: true,
    stdio: 'ignore',
  })
  const elapsed = Date.now() - started
  if (r.error?.code === 'ETIMEDOUT') {
    fail(`${label} 超时 ${elapsed}ms（疑似弹窗/模态框回归）`)
  }
  if (r.error) fail(`${label} 启动失败：${r.error.message}`)
  if (r.status !== expected) {
    fail(`${label} 退出码 ${r.status}，期望 ${expected}（耗时 ${elapsed}ms）`)
  }
  console.log(`[installer-e2e] PASS ${label}: exit=${r.status} ${elapsed}ms`)
}

/**
 * 子进程退出后释放文件句柄需要时间；直接 rmSync 会偶发 EPERM，
 * 这里最多重试 1 秒，避免把测试环境抖动误判成安装器残留。
 */
function removeDirWithRetry(dir) {
  for (let i = 0; i < 10; i += 1) {
    try {
      rmSync(dir, { recursive: true, force: true })
      return
    } catch (error) {
      if (i === 9) throw error
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100)
    }
  }
}

function killAndWait(child) {
  try {
    child.kill('SIGKILL')
  } catch {
    // 进程可能已经自行退出。
  }
  const until = Date.now() + 2_000
  while (Date.now() < until && child.exitCode === null) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100)
  }
}

// 安装器会改写 URL 协议、旧 Run 自启值、卸载表与快捷方式。开发机上跑 e2e 不能
// 把生产客户端这些登记改成临时安装目录，所以测试前快照、测试后原样还原。
let envSnapshot = null
const RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'

function readRunValue(name) {
  const script =
    "[Console]::OutputEncoding=[Text.Encoding]::UTF8;" +
    `$o=Get-ItemProperty -LiteralPath 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' -ErrorAction SilentlyContinue;` +
    'if($null -eq $o){exit 3};' +
    '$p=$o.PSObject.Properties[$env:E2E_REG_NAME];' +
    'if($null -eq $p){exit 3};' +
    '[Console]::Out.Write([string]$p.Value)'
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    windowsHide: true,
    encoding: 'utf8',
    timeout: 30_000,
    env: { ...process.env, E2E_REG_NAME: name },
  })
  return r.status === 0 ? r.stdout : null
}

function restoreRunValue(name, value) {
  const script =
    value == null
      ? "$ErrorActionPreference='SilentlyContinue';" +
        "Remove-ItemProperty -LiteralPath 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' -Name $env:E2E_REG_NAME"
      : "Set-ItemProperty -LiteralPath 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' -Name $env:E2E_REG_NAME -Value $env:E2E_REG_VALUE"
  spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    windowsHide: true,
    timeout: 30_000,
    env: { ...process.env, E2E_REG_NAME: name, E2E_REG_VALUE: value ?? '' },
  })
}

function exportRegKey(key, tag, root) {
  const file = join(root, `reg-${tag}.reg`)
  const r = spawnSync('reg.exe', ['export', key, file, '/y'], {
    windowsHide: true,
    timeout: 30_000,
    stdio: 'ignore',
  })
  return { key, file, existed: r.status === 0 && existsSync(file) }
}

function restoreRegKey(snap) {
  if (snap.existed) {
    spawnSync('reg.exe', ['import', snap.file], { windowsHide: true, timeout: 30_000, stdio: 'ignore' })
  } else {
    spawnSync('reg.exe', ['delete', snap.key, '/f'], { windowsHide: true, timeout: 30_000, stdio: 'ignore' })
  }
}

function folderPath(name) {
  const r = spawnSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', `[Console]::Out.Write([Environment]::GetFolderPath('${name}'))`],
    { windowsHide: true, encoding: 'utf8', timeout: 30_000 },
  )
  return r.status === 0 ? r.stdout.trim() : ''
}

function snapshotEnvironment(root, productName) {
  const desktop = folderPath('Desktop')
  const programs = folderPath('Programs')
  const shortcuts = [
    desktop ? join(desktop, `${productName}.lnk`) : '',
    programs ? join(programs, `${productName}.lnk`) : '',
  ]
    .filter(Boolean)
    .map((path, i) => {
      const backup = join(root, `shortcut-${i}.lnk`)
      const existed = existsSync(path)
      if (existed) copyFileSync(path, backup)
      return { path, backup, existed }
    })
  const runNames = [productName, 'IHUI-AI-Desktop', 'ihui-desktop']
  const runValues = Object.fromEntries(runNames.map((name) => [name, readRunValue(name)]))
  envSnapshot = {
    keys: [
      exportRegKey('HKCU\\Software\\Classes\\ihui', 'classes-ihui', root),
      exportRegKey(
        `HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\${productName}`,
        'uninstall',
        root,
      ),
      exportRegKey(`HKCU\\Software\\ihui\\${productName}`, 'manu-product', root),
    ],
    runNames,
    runValues,
    shortcuts,
  }
}

function restoreEnvironment() {
  if (!envSnapshot) return
  const snap = envSnapshot
  envSnapshot = null
  for (const key of snap.keys) restoreRegKey(key)
  for (const name of snap.runNames) restoreRunValue(name, snap.runValues[name])
  for (const shortcut of snap.shortcuts) {
    if (shortcut.existed) {
      try {
        mkdirSync(dirname(shortcut.path), { recursive: true })
        copyFileSync(shortcut.backup, shortcut.path)
      } catch {
        // 恢复失败不应掩盖主测试结果；快照文件仍在临时目录供排查。
      }
    } else {
      try {
        rmSync(shortcut.path, { force: true })
      } catch {
        // 忽略不存在的快捷方式。
      }
    }
  }
}

/**
 * 安装器不能在“应用还在跑”时替用户 KillProcess。
 * 这里用同名 ping 进程冒充产品进程：静默安装必须 exit 5 且该进程仍活着。
 */
function runNoKillProbe(setup, installDir, productName, root) {
  const dummyDir = join(root, 'no-kill-probe')
  const dummyExe = join(dummyDir, `${productName}.exe`)
  mkdirSync(dummyDir, { recursive: true })
  copyFileSync(join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'ping.exe'), dummyExe)

  const dummy = spawn(dummyExe, ['-t', '127.0.0.1'], {
    windowsHide: true,
    stdio: 'ignore',
  })
  const started = Date.now()
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300)
  if (dummy.exitCode !== null) fail('无法启动同名探针进程', root)

  try {
    const r = spawnSync(setup, ['/S', `/D=${installDir}`], {
      timeout: TIMEOUT_UPDATE_MS,
      windowsHide: true,
      stdio: 'ignore',
    })
    const elapsed = Date.now() - started
    if (r.error?.code === 'ETIMEDOUT') fail(`进程在跑时安装器超时 ${elapsed}ms`, root)
    if (r.error) fail(`进程在跑时安装器启动失败：${r.error.message}`, root)
    if (r.status !== 5) fail(`进程在跑时安装器退出码 ${r.status}，期望 5`, root)
    if (dummy.exitCode !== null) fail('安装器把正在运行的应用杀掉了', root)
    console.log(`[installer-e2e] PASS 进程在跑不杀进程: exit=${r.status} ${elapsed}ms`)
  } finally {
    killAndWait(dummy)
    removeDirWithRetry(dummyDir)
    removeDirWithRetry(installDir)
  }
}

/**
 * 卸载器同样不能杀进程。NSIS 卸载器是“复制到临时目录再执行”的壳，
 * 壳进程退出码恒为 0，所以这里不看退出码，只看两个硬事实：
 * 同名进程仍活着，且 state.json 没有被删掉（说明卸载没有继续执行）。
 */
function runNoKillUninstallProbe(uninstaller, installDir, productName, stateFile, root) {
  const dummyDir = join(root, 'no-kill-uninstall-probe')
  const dummyExe = join(dummyDir, `${productName}.exe`)
  mkdirSync(dummyDir, { recursive: true })
  copyFileSync(join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'ping.exe'), dummyExe)

  // NSIS 卸载器可能在被执行后自行删除/搬走原 uninstall.exe；探针跑一份副本，
  // 并在探针前把原文件备份到安装目录外，结束后还原，保证真正卸载仍能启动。
  const probeUninstaller = join(installDir, 'uninstall-probe.exe')
  const uninstallerBackup = join(root, 'uninstall-original.exe')
  copyFileSync(uninstaller, uninstallerBackup)
  copyFileSync(uninstaller, probeUninstaller)

  const dummy = spawn(dummyExe, ['-t', '127.0.0.1'], {
    windowsHide: true,
    stdio: 'ignore',
  })
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300)
  if (dummy.exitCode !== null) fail('无法启动卸载探针进程', root)

  try {
    const r = spawnSync(probeUninstaller, ['/S'], {
      timeout: TIMEOUT_UPDATE_MS,
      windowsHide: true,
      stdio: 'ignore',
    })
    if (r.error?.code === 'ETIMEDOUT') fail('进程在跑时卸载器超时（疑似弹窗）', root)
    if (r.error) fail(`进程在跑时卸载器启动失败：${r.error.message}`, root)
    if (dummy.exitCode !== null) fail('卸载器把正在运行的应用杀掉了', root)
    if (!existsSync(stateFile)) fail('进程在跑时卸载器仍然继续删除了安装目录', root)
    console.log('[installer-e2e] PASS 卸载时进程在跑不杀进程且不继续删除')
  } finally {
    killAndWait(dummy)
    removeDirWithRetry(dummyDir)
    try {
      rmSync(probeUninstaller, { force: true })
    } catch {
      // 探针副本可能仍被临时卸载进程短暂占用；最终卸载断言会暴露残留。
    }
    try {
      copyFileSync(uninstallerBackup, uninstaller)
    } catch (error) {
      fail(`探针后无法还原 uninstall.exe：${error.message}`, root)
    }
  }
}

if (process.platform !== 'win32') {
  console.error('[installer-e2e] 未判定：仅 Windows 可执行 NSIS 安装器测试')
  process.exit(2)
}
if (!existsSync(installer)) {
  console.error(`[installer-e2e] 找不到安装包：${installer}`)
  console.error('[installer-e2e] 用 --installer <path> 指定')
  process.exit(2)
}

const root = mkdtempSync(join(tmpdir(), 'ihui-installer-e2e-'))
cleanupRoot = root
const installDir = join(root, 'app')
const setup = installer
const uninstaller = join(installDir, 'uninstall.exe')
const stateFile = join(installDir, 'state.json')
const productName = basename(setup).replace(/_\d+\.\d+\.\d+.*$/, '')
if (!productName) fail('无法从安装包文件名推导产品名', root)
const payloadName = argValue('--payload-name') || 'ihui-app'
const legacyProcessName = argValue('--legacy-process-name') || 'ihui-desktop'

// 安装器按产品进程名做全局只读探测（不杀进程）：开发机上生产客户端开着时，
// 静默安装到临时目录也会被合法拒绝（exit 5），这不是安装器缺陷。
// 按“没判≠判过”规则显式 exit 2 未判定，避免误报红。
function runningProcesses(names) {
  const hits = []
  for (const name of names) {
    const r = spawnSync(
      'tasklist.exe',
      ['/FI', `IMAGENAME eq ${name}`, '/FO', 'CSV', '/NH'],
      { windowsHide: true, encoding: 'utf8', timeout: 10_000 },
    )
    if (r.status === 0 && r.stdout && r.stdout.toLowerCase().includes(`"${name.toLowerCase()}"`)) {
      hits.push(name)
    }
  }
  return hits
}

const externalRunning = runningProcesses([
  `${productName}.exe`,
  `${payloadName}.exe`,
  `${legacyProcessName}.exe`,
])
if (externalRunning.length > 0) {
  removeDirWithRetry(root)
  cleanupRoot = ''
  console.error(
    `[installer-e2e] 未判定：检测到本机已有同名程序在运行（${externalRunning.join(', ')}）。` +
      '安装器按单版本策略拒绝杀进程/覆盖同名程序；请先关闭正在运行的客户端（或改在无客户端运行的 CI 机器）再重跑。',
  )
  process.exit(2)
}
snapshotEnvironment(root, productName)

try {
  runNoKillProbe(setup, installDir, productName, root)
  run('静默安装', setup, ['/S', `/D=${installDir}`], TIMEOUT_INSTALL_MS, 0)
  if (!existsSync(stateFile)) fail('安装后没有 state.json', root)
  const installed = readFileSync(stateFile, 'utf8')
  const state = JSON.parse(installed)
  if (typeof state.current !== 'string' || !state.current) fail('state.json current 非法', root)

  // 单版本铁律：同版本重装后 versions/ 只能剩当前版本，previous 必须为 null，
  // 旧版本目录（含历史 previous/bad）必须被清理；state.json.bak 与新主文件一致。
  const staleVersion = state.current === '0.1.90' ? '0.1.89' : '0.1.90'
  mkdirSync(join(installDir, 'versions', staleVersion), { recursive: true })
  writeFileSync(join(installDir, 'versions', staleVersion, 'ihui-app.exe'), 'stale', 'utf8')
  writeFileSync(
    stateFile,
    `${JSON.stringify(
      { ...state, previous: staleVersion, pending: '0.1.99', fail_count: 0, bad: staleVersion },
      null,
      2,
    )}\n`,
    'utf8',
  )
  run('同版本重装', setup, ['/S', `/D=${installDir}`], TIMEOUT_INSTALL_MS, 0)
  const afterReinstall = JSON.parse(readFileSync(stateFile, 'utf8'))
  if (afterReinstall.current !== state.current) fail('同版本重装后 current 变了', root)
  if (afterReinstall.previous !== null)
    fail(`单版本策略下重装后 previous 必须为 null：${afterReinstall.previous}`, root)
  if (afterReinstall.pending !== null) fail('重装后 pending 必须重置为 null', root)
  if (existsSync(join(installDir, 'versions', staleVersion)))
    fail(`重装没有清理旧版本目录 versions/${staleVersion}`, root)
  const versionDirs = readdirSync(join(installDir, 'versions'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
  if (versionDirs.length !== 1 || versionDirs[0] !== state.current)
    fail(`重装后 versions/ 必须只留当前版本：${versionDirs.join(', ') || '(空)'}`, root)
  if (!existsSync(`${stateFile}.bak`)) fail('同版本重装没有保留 state.json.bak', root)
  const bak = JSON.parse(readFileSync(`${stateFile}.bak`, 'utf8'))
  if (bak.current !== state.current || bak.previous !== null)
    fail('state.json.bak 必须与新 state.json 一致且 previous=null', root)
  if (existsSync(`${stateFile}.tmp`)) fail('同版本重装残留 state.json.tmp', root)

  const before = readFileSync(stateFile, 'utf8')
  run('静默 /UPDATE 零弹窗', setup, ['/S', '/UPDATE', `/D=${installDir}`], TIMEOUT_UPDATE_MS, 2)
  run('非静默 /UPDATE 零弹窗', setup, ['/UPDATE', `/D=${installDir}`], TIMEOUT_UPDATE_MS, 2)

  const after = readFileSync(stateFile, 'utf8')
  if (after !== before) fail('/UPDATE 后 state.json 被改写', root)
  if (existsSync(join(installDir, 'state.json.tmp'))) fail('/UPDATE 后残留 state.json.tmp', root)

  // v2 标记不止 state.json：主指针被误删、但 .bak 或 launcher-version.txt 仍在时，
  // 旧 /UPDATE 仍必须被拦截，否则会把一个还能回退的安装直接覆盖。
  const bakFile = `${stateFile}.bak`
  const bakBefore = readFileSync(bakFile, 'utf8')
  rmSync(stateFile)
  run(
    '静默 /UPDATE（仅 .bak 标记）零弹窗',
    setup,
    ['/S', '/UPDATE', `/D=${installDir}`],
    TIMEOUT_UPDATE_MS,
    2,
  )
  writeFileSync(stateFile, before, 'utf8')

  rmSync(stateFile)
  rmSync(bakFile)
  run(
    '静默 /UPDATE（仅 launcher-version 标记）零弹窗',
    setup,
    ['/S', '/UPDATE', `/D=${installDir}`],
    TIMEOUT_UPDATE_MS,
    2,
  )
  writeFileSync(stateFile, before, 'utf8')
  writeFileSync(bakFile, bakBefore, 'utf8')

  if (!existsSync(uninstaller)) fail('安装目录缺少 uninstall.exe', root)
  runNoKillUninstallProbe(uninstaller, installDir, productName, stateFile, root)
  run('静默卸载', uninstaller, ['/S'], TIMEOUT_INSTALL_MS, 0)
  if (existsSync(installDir)) {
    // NSIS 卸载器会把自己复制到临时目录后异步执行删除，原进程先退 0；高负载机器上
    // 清理数百 MB 运行资源可能需要十几秒。轮询等待而不是只等 2 秒，避免把仍在
    // 正常收尾的卸载误判成残留。
    const until = Date.now() + 60_000
    while (Date.now() < until && existsSync(installDir)) {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200)
    }
    if (existsSync(installDir)) {
      const left = readdirSync(installDir, { withFileTypes: true }).map((d) => d.name)
      fail(`卸载后安装目录仍存在（已等待 60 秒），残留: ${left.join(', ') || '(空目录)'}`, root)
    }
  }

  console.log(`[installer-e2e] OK: ${statSync(setup).size} bytes, state current=${state.current}`)
} finally {
  restoreEnvironment()
  removeDirWithRetry(root)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
