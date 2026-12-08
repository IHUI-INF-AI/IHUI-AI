#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * pnpm 在「真符号链接被系统禁用」环境下的兜底修复（主包 + worker 包）。
 *
 * 背景：pnpm 内置 symlink-dir 会先尝试真符号链接，失败后降级为目录联接
 * （junction）。两个发行文件各有一份该逻辑，且降级条件都不完整：
 *   - dist/pnpm.mjs 的 createSymlinkAsync 只认 EPERM/EBADF，且一旦某次真符号链接
 *     成功就会自替换为无降级版本；
 *   - dist/worker.js 的降级只认 EPERM，不认本机实际返回的 EBADF，于是 worker
 *     抛错 → 主进程收到 worker 非零退出 → 整个 install 以 -1 退出。
 * 在真符号链接被系统整体拒绝的 Windows 上，install 因此在 registerProject 或
 * 首批链接阶段随机中断，与依赖是否完整无关。
 *
 * 做法：
 *   - pnpm.mjs：给 createTrueSymlinkAsync / createTrueSymlinkSync 各加一层 catch，
 *     遇到 EPERM/EBADF/EINVAL/UNKNOWN 时降级 junction；
 *   - worker.js：把两处降级判断从只认 EPERM 扩到 EPERM/EBADF/EINVAL。
 * 真符号链接可用的机器上首个分支成功，行为与原来一致。
 *
 * 用法：
 *   node scripts/ops/patch-pnpm-junction-fallback.mjs --check
 *   node scripts/ops/patch-pnpm-junction-fallback.mjs --apply
 *
 * --check 退出码：0 全部已打补丁 / 1 存在待打补丁文件 / 2 未判定（找不到发行目录）
 * --apply 退出码：0 成功或已是补丁态 / 1 拒绝（结构不匹配）/ 2 未判定
 */
import { copyFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const MAIN_ORIGINAL_ASYNC = `function createTrueSymlinkAsync(target2, path240) {
  return fs10.symlink(resolveSrcOnTrueSymlink(target2, path240), path240, "dir");
}`

const MAIN_ORIGINAL_SYNC = `function createTrueSymlinkSync(target2, path240) {
  symlinkSync(resolveSrcOnTrueSymlink(target2, path240), path240, "dir");
}`

const MAIN_PATCHED_ASYNC = `function createTrueSymlinkAsync(target2, path240) {
  return fs10.symlink(resolveSrcOnTrueSymlink(target2, path240), path240, "dir").catch(function (e) {
    if (e && (e.code === "EPERM" || e.code === "EBADF" || e.code === "EINVAL" || e.code === "UNKNOWN")) {
      return createJunctionAsync(target2, path240);
    }
    throw e;
  });
}`

const MAIN_PATCHED_SYNC = `function createTrueSymlinkSync(target2, path240) {
  try {
    symlinkSync(resolveSrcOnTrueSymlink(target2, path240), path240, "dir");
  }
  catch (e) {
    if (e && (e.code === "EPERM" || e.code === "EBADF" || e.code === "EINVAL" || e.code === "UNKNOWN")) {
      createJunctionSync(target2, path240);
      return;
    }
    throw e;
  }
}`

const WORKER_ORIGINAL_ASYNC = `      if (err.code === "EPERM") {
        await createJunctionAsync(target2, path18);`

const WORKER_PATCHED_ASYNC = `      if (err.code === "EPERM" || err.code === "EBADF" || err.code === "EINVAL") {
        await createJunctionAsync(target2, path18);`

const WORKER_ORIGINAL_SYNC = `      if (err.code === "EPERM") {
        createJunctionSync(target2, path18);`

const WORKER_PATCHED_SYNC = `      if (err.code === "EPERM" || err.code === "EBADF" || err.code === "EINVAL") {
        createJunctionSync(target2, path18);`

const TARGETS = [
  {
    file: 'pnpm.mjs',
    patches: [
      { original: MAIN_ORIGINAL_ASYNC, patched: MAIN_PATCHED_ASYNC },
      { original: MAIN_ORIGINAL_SYNC, patched: MAIN_PATCHED_SYNC },
    ],
  },
  {
    file: 'worker.js',
    patches: [
      { original: WORKER_ORIGINAL_ASYNC, patched: WORKER_PATCHED_ASYNC },
      { original: WORKER_ORIGINAL_SYNC, patched: WORKER_PATCHED_SYNC },
    ],
  },
]

function listVersions(pnpmRoot) {
  try {
    return readdirSync(pnpmRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort((a, b) => (a < b ? 1 : -1))
  } catch {
    return []
  }
}

export function resolveBundleDir() {
  if (process.env.PNPM_BUNDLE_DIR) {
    return existsSync(process.env.PNPM_BUNDLE_DIR) ? process.env.PNPM_BUNDLE_DIR : null
  }
  if (process.env.PNPM_BUNDLE_PATH && existsSync(process.env.PNPM_BUNDLE_PATH)) {
    return path.dirname(process.env.PNPM_BUNDLE_PATH)
  }
  const roots = [process.env.XDG_CACHE_HOME, process.env.LOCALAPPDATA, process.env.APPDATA].filter(
    Boolean,
  )
  for (const root of roots) {
    const pnpmRoot = path.join(root, 'node', 'corepack', 'v1', 'pnpm')
    for (const version of listVersions(pnpmRoot)) {
      const candidate = path.join(pnpmRoot, version, 'dist')
      if (existsSync(path.join(candidate, 'pnpm.mjs'))) return candidate
    }
  }
  return null
}

export function judgeContent(content, patches) {
  const patchedCount = patches.filter((item) => content.includes(item.patched)).length
  if (patchedCount === patches.length) return 'patched'
  const originalCount = patches.filter((item) => content.includes(item.original)).length
  if (originalCount === patches.length) return 'needs-patch'
  return 'unknown-shape'
}

export function applyPatches(content, patches) {
  let next = content
  for (const item of patches) next = next.replace(item.original, item.patched)
  return next
}

function main() {
  const mode = process.argv.includes('--apply') ? 'apply' : 'check'
  const dir = resolveBundleDir()
  if (!dir) {
    console.error('UNJUDGED: 未找到 pnpm 发行目录（可用 PNPM_BUNDLE_DIR 指定）')
    process.exit(2)
  }

  const rows = TARGETS.map((target) => {
    const file = path.join(dir, target.file)
    if (!existsSync(file)) return { target, file, state: 'missing' }
    const content = readFileSync(file, 'utf8')
    return { target, file, state: judgeContent(content, target.patches), content }
  })

  const missing = rows.filter((row) => row.state === 'missing')
  if (missing.length > 0) {
    console.error(`UNJUDGED: 发行目录缺文件 ${missing.map((row) => row.target.file).join(', ')}`)
    process.exit(2)
  }

  const needsPatch = rows.filter((row) => row.state === 'needs-patch')
  const unknown = rows.filter((row) => row.state === 'unknown-shape')
  if (unknown.length > 0) {
    console.error(`REFUSED: 结构不符 ${unknown.map((row) => row.target.file).join(', ')}`)
    process.exit(1)
  }
  if (needsPatch.length === 0) {
    console.log(`OK: 全部已是补丁态 ${dir}`)
    process.exit(0)
  }
  if (mode === 'check') {
    console.log(`NEEDS_PATCH: ${needsPatch.map((row) => row.target.file).join(', ')} @ ${dir}`)
    process.exit(1)
  }

  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  for (const row of needsPatch) {
    const backup = `${row.file}.bak-${stamp}`
    if (!existsSync(backup)) copyFileSync(row.file, backup)
    writeFileSync(row.file, applyPatches(row.content, row.target.patches), 'utf8')
    console.log(`PATCHED: ${row.file}`)
    console.log(`BACKUP: ${backup}`)
  }
  process.exit(0)
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) main()

export { TARGETS }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
