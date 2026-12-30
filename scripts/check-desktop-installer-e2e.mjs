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
import { basename, join, resolve } from 'node:path'

const TIMEOUT_UPDATE_MS = 8_000
const TIMEOUT_INSTALL_MS = 60_000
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
    // NSIS 卸载器可能把自删除进程留到下一拍；最多等 2 秒再判。
    const until = Date.now() + 2_000
    while (Date.now() < until && existsSync(installDir)) {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100)
    }
    if (existsSync(installDir)) {
      const left = readdirSync(installDir, { withFileTypes: true }).map((d) => d.name)
      fail(`卸载后安装目录仍存在，残留: ${left.join(', ') || '(空目录)'}`, root)
    }
  }

  console.log(`[installer-e2e] OK: ${statSync(setup).size} bytes, state current=${state.current}`)
} finally {
  removeDirWithRetry(root)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
