#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * CLI 极速入口:按需重建 esbuild 单文件包,然后直接执行它。
 *
 * 立因(2026-12-14 实测):
 *   - `node --import tsx apps/cli/src/index.ts --version` = 7156ms(每次都要 tsx 转译整棵依赖);
 *   - `node apps/cli/npm-dist/dist/index.js --version` = 582ms(单文件 CJS,已编译);
 *   - 单文件包必须跟着源码走,否则自动开发会话会跑旧 CLI。
 *
 * 判据:扫 `apps/cli/src` 与 `packages/<包名>/src` 的最新 mtime;包不存在或比任一源文件旧
 * ⇒ 调一次 build-npm(约 3.7s),否则零构建开销。构建失败即原样退非零,不拿旧包冒充。
 *
 * 用法:node scripts/cli-fast.mjs <CLI 参数...>
 */

import { spawnSync } from 'node:child_process'
import { existsSync, openSync, closeSync, readdirSync, readFileSync, statSync, unlinkSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

// 2026-12-14 立:Windows 计划任务是以 SYSTEM 起的,它的环境块在 Task Scheduler 服务启动时
// 就固化了 —— 之后写的 Machine 级变量在服务重启前拿不到(实测:管理员会话里明明有
// IHUI_PROVIDER,任务里的会话仍回落平台通道 ⇒ OpenAI 流式网络异常 / 0 token)。
// 所以再补一条固定机器路径的兜底:只补缺,不覆盖调用方显式给的值。
const MACHINE_ENV_FILE =
  process.platform === 'win32'
    ? join(process.env.ProgramData ?? 'C:\\ProgramData', 'IHUI', 'autonomy.env')
    : '/etc/ihui/autonomy.env'
if (!process.env.IHUI_PROVIDER && existsSync(MACHINE_ENV_FILE)) {
  try {
    for (const line of readFileSync(MACHINE_ENV_FILE, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/)
      if (!m) continue
      const key = m[1]
      let val = m[2].trim()
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1)
      }
      if (!process.env[key]) process.env[key] = val
    }
    console.error(
      `[cli-fast] 已从机器兜底配置补通道:${MACHINE_ENV_FILE}(provider=${process.env.IHUI_PROVIDER ?? '-'}, base=${process.env.IHUI_PROVIDER_BASE_URL ?? '-'})`,
    )
  } catch {
    /* 读不到就按原环境走,不阻断 CLI */
  }
}

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)))
const bundlePath = join(repoRoot, 'apps', 'cli', 'npm-dist', 'dist', 'index.js')
const builder = join(repoRoot, 'apps', 'cli', 'scripts', 'build-npm.mjs')

function collectSourceRoots() {
  const roots = [join(repoRoot, 'apps', 'cli', 'src')]
  const packagesDir = join(repoRoot, 'packages')
  if (existsSync(packagesDir)) {
    for (const entry of readdirSync(packagesDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue
      const src = join(packagesDir, entry.name, 'src')
      if (existsSync(src)) roots.push(src)
    }
  }
  return roots
}

function newestSourceMtimeMs(roots) {
  let newest = 0
  const walk = (dir) => {
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(full)
        continue
      }
      if (!entry.isFile()) continue
      try {
        const mtime = statSync(full).mtimeMs
        if (mtime > newest) newest = mtime
      } catch {
        // 读不到的文件不参与判据;构建本身会暴露真问题
      }
    }
  }
  for (const root of roots) walk(root)
  return newest
}

function bundleMtimeMs() {
  try {
    return statSync(bundlePath).mtimeMs
  } catch {
    return 0
  }
}

const sourceMtime = newestSourceMtimeMs(collectSourceRoots())
const builtMtime = bundleMtimeMs()
if (builtMtime === 0 || sourceMtime > builtMtime) {
  const reason = builtMtime === 0 ? '缺失' : '源码更新(' + relative(repoRoot, bundlePath) + ' 落后)'
  process.stderr.write(`[cli-fast] 重建单文件包:${reason}\n`)
  // 2026-12-14 立:构建必须互斥。实测到 12-14 02:27~02:31 同一张票(cc6a3644…)连败 9 次,
  // stderr 全是 `[cli-fast] 重建单文件包:源码更新` 后 exit=1 —— 自治环一次改完代码,紧随的
  // 派单与探针各自检测到"源码更新",同时往同一个 npm-dist/dist/index.js 写,互相踩坏产物,
  // 于是 CLI 从没起来过,而每一条都被记成票的连败。它不是票的问题,是构建面没有互斥。
  // 判据:O_EXCL 建锁成功 = 我建;建不出来 = 别人在建,等它写完直接复用,不重复踩。
  const lockPath = `${bundlePath}.build.lock`
  const sleepMs = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
  let heldLock = false
  try {
    closeSync(openSync(lockPath, 'wx'))
    heldLock = true
  } catch {
    heldLock = false
  }
  let ready = false
  if (heldLock) {
    try {
      // 构建输出不再 inherit:以前直接灌进会话 stderr,把真正的失败原因冲掉(账本里只剩
      // 一条 mcp.json warning,根因全丢)。改为收集,只在失败时打末 1200 字。
      const build = spawnSync(process.execPath, [builder], {
        cwd: repoRoot,
        stdio: 'pipe',
        encoding: 'utf8',
        env: process.env,
        windowsHide: true,
      })
      ready = build.status === 0 && bundleMtimeMs() > 0
      if (!ready) {
        process.stderr.write(`[cli-fast] 构建失败(status=${build.status ?? 'null'}):\n`)
        const tail = `${String(build.stdout ?? '')}\n${String(build.stderr ?? '')}`.trim()
        if (tail) process.stderr.write(`${tail.slice(-1200)}\n`)
      }
    } finally {
      try {
        unlinkSync(lockPath)
      } catch {
        /* 锁残留不影响正确性:下次 O_EXCL 会失败并走等待分支 */
      }
    }
  } else {
    const deadline = Date.now() + 90_000
    process.stderr.write('[cli-fast] 另一进程正在重建,等它就是复用(不重复踩)\n')
    while (Date.now() < deadline) {
      const m = bundleMtimeMs()
      if (m > 0 && m >= sourceMtime) {
        ready = true
        break
      }
      sleepMs(150)
    }
  }
  if (!ready) {
    // 构建失败不拿旧包冒充:退回源码入口(慢但语义最新),保住自治会话不断腿。
    const sourceEntry = join(repoRoot, 'apps', 'cli', 'src', 'index.ts')
    process.stderr.write(`[cli-fast] 退回源码入口:${sourceEntry}\n`)
    if (!existsSync(sourceEntry)) {
      process.stderr.write('[cli-fast] 源码入口也不在位,拒绝执行\n')
      process.exit(1)
    }
    const fallback = spawnSync(
      process.execPath,
      ['--import', 'tsx', sourceEntry, ...process.argv.slice(2)],
      { cwd: process.cwd(), stdio: 'inherit', env: process.env, windowsHide: true },
    )
    process.exit(fallback.status ?? 1)
  }
}

const run = spawnSync(process.execPath, [bundlePath, ...process.argv.slice(2)], {
  cwd: process.cwd(),
  stdio: 'inherit',
  env: process.env,
  windowsHide: true,
})
if (run.error) {
  process.stderr.write(`[cli-fast] 启动失败:${run.error.message}\n`)
  process.exit(1)
}
process.exit(run.status ?? 1)
