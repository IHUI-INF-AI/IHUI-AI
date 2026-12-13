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
import { existsSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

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
  const build = spawnSync(process.execPath, [builder], {
    cwd: repoRoot,
    stdio: 'inherit',
    env: process.env,
  })
  if (build.status !== 0) {
    // 构建失败不拿旧包冒充:退回源码入口(慢但语义最新),保住自治会话不断腿。
    const sourceEntry = join(repoRoot, 'apps', 'cli', 'src', 'index.ts')
    process.stderr.write(
      `[cli-fast] 构建失败(status=${build.status ?? 'null'}),退回源码入口:${sourceEntry}\n`,
    )
    if (!existsSync(sourceEntry)) {
      process.stderr.write('[cli-fast] 源码入口也不在位,拒绝执行\n')
      process.exit(build.status ?? 1)
    }
    const fallback = spawnSync(
      process.execPath,
      ['--import', 'tsx', sourceEntry, ...process.argv.slice(2)],
      { cwd: process.cwd(), stdio: 'inherit', env: process.env },
    )
    process.exit(fallback.status ?? 1)
  }
}

const run = spawnSync(process.execPath, [bundlePath, ...process.argv.slice(2)], {
  cwd: process.cwd(),
  stdio: 'inherit',
  env: process.env,
})
if (run.error) {
  process.stderr.write(`[cli-fast] 启动失败:${run.error.message}\n`)
  process.exit(1)
}
process.exit(run.status ?? 1)
