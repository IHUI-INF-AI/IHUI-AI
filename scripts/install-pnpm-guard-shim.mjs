#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 把 IHUI-AI pnpm 安装守卫(并发安装单例锁)幂等注入到 corepack 缓存的 pnpm 入口。
 *
 * 注入点:
 *   1. `<corepack>/v1/pnpm/<version>/bin/pnpm.mjs` —— 所有 pnpm/pnpm.cmd/pnpm.ps1/corepack pnpm
 *      入口最终执行的垫片,在 `await import('../dist/pnpm.mjs')` 之前先加载守卫;
 *   2. `<corepack>/v1/pnpm/<version>/dist/pnpm.mjs` —— 兜底覆盖直接执行 dist 的调用,文件开头
 *      先加载同一守卫(已加载过时 ESM 缓存自动跳过);
 *   3. `<corepack>/v1/pnpm/<version>/dist/pnpm.cjs` —— pnpm 9.x 的 CJS 入口,用 require() 同步
 *      加载无顶层 await 的同一守卫(Node >=22.13 原生支持 require(esm));
 *   4. `<corepack>/v1/pnpm/<version>/artifacts/exe/dist/pnpm.mjs` —— corepack 实际执行的独立
 *      发行版入口(11.18.0 走这里)。
 *
 * 守卫脚本 = `scripts/lib/pnpm-entry-guard.mjs`;锁逻辑单一真相源 =
 * `scripts/lib/install-lock.mjs`。只在 IHUI-AI 仓库内且会改动 node_modules 的 pnpm 命令上抢锁,
 * dev/run/test/--version 等命令完全透传。原文件备份为同目录 `*.ihui-orig`。
 *
 * 用法:
 *   node scripts/install-pnpm-guard-shim.mjs            安装/更新
 *   node scripts/install-pnpm-guard-shim.mjs --ensure   安装/更新;找不到缓存时静默跳过(供 postinstall)
 *   node scripts/install-pnpm-guard-shim.mjs --status   查看状态
 *   node scripts/install-pnpm-guard-shim.mjs --uninstall 还原 corepack 缓存入口
 */
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'

const REPO_ROOT = path.resolve(import.meta.dirname, '..')
const GUARD_FILE = path.join(REPO_ROOT, 'scripts', 'lib', 'pnpm-entry-guard.mjs')
const MARKER = path.join(REPO_ROOT, '.ihui-agent', 'state', 'install-guard', 'enforce-shim')
const START_MARK = '// >>> IHUI_PNPM_GUARD_ENTRY_START v1'
const END_MARK = '// <<< IHUI_PNPM_GUARD_ENTRY_END'
const ORIG_SUFFIX = '.ihui-orig'

function corepackRoots() {
  const roots = new Set()
  const localAppData = process.env.LOCALAPPDATA
  const home = process.env.USERPROFILE || process.env.HOME
  if (process.env.COREPACK_HOME) roots.add(path.resolve(process.env.COREPACK_HOME))
  if (process.env.XDG_CACHE_HOME) roots.add(path.join(path.resolve(process.env.XDG_CACHE_HOME), 'node', 'corepack'))
  if (localAppData) roots.add(path.join(localAppData, 'node', 'corepack'))
  if (home) roots.add(path.join(home, '.cache', 'node', 'corepack'))
  return [...roots].filter((r) => fs.existsSync(r))
}

function pnpmCacheTargets() {
  const targets = []
  for (const root of corepackRoots()) {
    const v1 = path.join(root, 'v1', 'pnpm')
    if (!fs.existsSync(v1)) continue
    for (const versionEntry of fs.readdirSync(v1, { withFileTypes: true })) {
      if (!versionEntry.isDirectory()) continue
      const base = path.join(v1, versionEntry.name)
      for (const rel of [
        path.join('bin', 'pnpm.mjs'),
        path.join('dist', 'pnpm.mjs'),
        // corepack 实际执行的独立发行版入口(实测 11.18.0 走这里,不是 bin/pnpm.mjs)
        path.join('artifacts', 'exe', 'dist', 'pnpm.mjs'),
        // pnpm 9.x 的 CJS 发行版入口(无 pnpm.mjs;bin/pnpm.cjs 最终 require 到这里)
        path.join('dist', 'pnpm.cjs'),
      ]) {
        const file = path.join(base, rel)
        if (!fs.existsSync(file)) continue
        // 同一版本已注入 ./bin/pnpm.mjs 时,bin/pnpm.cjs 只是 import('./pnpm.mjs') 的薄壳,无需重复注入;
        // pnpm 9.x 没有 .mjs,必须注入 dist/pnpm.cjs 才能覆盖。
        if (rel === path.join('dist', 'pnpm.cjs') && fs.existsSync(path.join(base, 'dist', 'pnpm.mjs'))) continue
        targets.push({ version: versionEntry.name, file, backup: `${file}${ORIG_SUFFIX}`, cjs: file.endsWith('.cjs') })
      }
    }
  }
  return targets
}

function guardUrl() {
  return pathToFileURL(GUARD_FILE).href
}

function injectionBlock(cjs = false) {
  // 必须保留 shebang 在 bin/pnpm.mjs 第一行:插入点由 applyInjection 处理
  // CJS 入口用 require() 同步加载无顶层 await 的 ESM 守卫(Node >=22.13 原生支持 require(esm)),
  // 保证在 pnpm 读取/清理 node_modules 之前完成抢锁。
  // 守卫加载失败时:若当前目录位于 IHUI-AI 仓库内则 fail-closed(exit 1),绝不放行无锁安装;
  // 仓库外目录保持原样放行,不影响其他项目。
  const load = cjs
    ? `require(${JSON.stringify(GUARD_FILE)})`
    : `await import(${JSON.stringify(guardUrl())})`
  const failClosed = cjs
    ? `try { const _fs = require('node:fs'); const _path = require('node:path'); let _d = process.cwd(); for (let _i = 0; _i < 40; _i += 1) { try { if (_fs.existsSync(_path.join(_d, 'pnpm-workspace.yaml')) && JSON.parse(_fs.readFileSync(_path.join(_d, 'package.json'), 'utf8')).name === 'ihui-ai') process.exit(1) } catch {} const _up = _path.dirname(_d); if (_up === _d) break; _d = _up } } catch {}`
    : `try { const _fs = await import('node:fs'); const _path = await import('node:path'); let _d = process.cwd(); for (let _i = 0; _i < 40; _i += 1) { try { if (_fs.existsSync(_path.join(_d, 'pnpm-workspace.yaml')) && JSON.parse(_fs.readFileSync(_path.join(_d, 'package.json'), 'utf8')).name === 'ihui-ai') process.exit(1) } catch {} const _up = _path.dirname(_d); if (_up === _d) break; _d = _up } } catch {}`
  return [
    START_MARK,
    `try { ${load} } catch (err) { console.error('[install-guard] 入口守卫加载失败:', err && err.message ? err.message : err); ${failClosed} }`,
    END_MARK,
  ].join('\n')
}

function stripShebang(content) {
  if (!content.startsWith('#!')) return { shebang: '', rest: content }
  const nl = content.indexOf('\n')
  if (nl < 0) return { shebang: content, rest: '' }
  return { shebang: content.slice(0, nl + 1), rest: content.slice(nl + 1) }
}

function injectedContent(originalContent, cjs = false) {
  const { shebang, rest } = stripShebang(originalContent)
  return `${shebang}${injectionBlock(cjs)}\n${rest}`
}

function removeInjection(content) {
  const start = content.indexOf(START_MARK)
  if (start < 0) return content
  const end = content.indexOf(END_MARK, start)
  if (end < 0) return content
  let after = end + END_MARK.length
  if (content[after] === '\n') after += 1
  return content.slice(0, start) + content.slice(after)
}

function isPatched(file) {
  try {
    return fs.readFileSync(file, 'utf8').includes(START_MARK)
  } catch {
    return false
  }
}

function restoreTarget(t) {
  if (!isPatched(t.file)) return false
  const current = fs.readFileSync(t.file, 'utf8')
  const stripped = removeInjection(current)
  // 优先还原备份(保证逐字节与上游一致),备份缺失时退化为只删注入块
  if (fs.existsSync(t.backup)) {
    fs.copyFileSync(t.backup, t.file)
  } else {
    fs.writeFileSync(t.file, stripped, 'utf8')
  }
  return true
}

function installTarget(t) {
  const current = fs.readFileSync(t.file, 'utf8')
  if (isPatched(t.file)) {
    const stripped = removeInjection(current)
    const desired = injectedContent(stripped, t.cjs)
    if (desired !== current) {
      fs.writeFileSync(t.file, desired, 'utf8')
      return 'updated'
    }
    return 'up-to-date'
  }
  if (!fs.existsSync(t.backup)) fs.copyFileSync(t.file, t.backup)
  const source = fs.existsSync(t.backup) ? fs.readFileSync(t.backup, 'utf8') : current
  fs.writeFileSync(t.file, injectedContent(source, t.cjs), 'utf8')
  return 'installed'
}

function status() {
  const targets = pnpmCacheTargets()
  console.log(`[install-guard] 找到 ${targets.length} 个 corepack 缓存的 pnpm 入口`)
  let all = targets.length > 0
  for (const t of targets) {
    const ok = isPatched(t.file)
    if (!ok) all = false
    console.log(`  - ${ok ? '已注入' : '未注入'} v${t.version} ${t.file}`)
  }
  console.log(`[install-guard] 强制标记存在: ${fs.existsSync(MARKER)}`)
  return all
}

function install({ ensure = false } = {}) {
  if (!fs.existsSync(GUARD_FILE)) {
    if (ensure) return
    throw new Error(`找不到守卫脚本 ${GUARD_FILE}`)
  }
  const targets = pnpmCacheTargets()
  if (targets.length === 0) {
    if (ensure) return
    throw new Error('找不到 corepack 缓存的 pnpm 入口(是否还没运行过 pnpm?)')
  }
  for (const t of targets) {
    let result
    try {
      result = installTarget(t)
    } catch (err) {
      if (ensure) {
        console.warn(`[install-guard] --ensure 跳过 ${t.file}: ${err && err.message ? err.message : err}`)
        continue
      }
      throw err
    }
    const label =
      result === 'installed' ? '已注入' : result === 'updated' ? '已更新注入内容' : '已是最新'
    console.log(`[install-guard] ${label} v${t.version} ${t.file}`)
  }
  fs.mkdirSync(path.dirname(MARKER), { recursive: true })
  fs.writeFileSync(
    MARKER,
    JSON.stringify(
      { installedAt: new Date().toISOString(), targets: targets.map((t) => t.file), guardUrl: guardUrl() },
      null,
      2,
    ),
  )
  if (!ensure) status()
}

function uninstall() {
  let count = 0
  for (const t of pnpmCacheTargets()) {
    try {
      if (restoreTarget(t)) {
        count += 1
        console.log(`[install-guard] 已还原 ${t.file}`)
      }
    } catch (err) {
      console.error(`[install-guard] 还原失败 ${t.file}: ${err && err.message ? err.message : err}`)
    }
  }
  fs.rmSync(MARKER, { force: true })
  console.log(`[install-guard] 共还原 ${count} 个入口`)
  status()
}

const arg = process.argv[2]
if (arg === '--status') {
  status()
} else if (arg === '--uninstall') {
  uninstall()
} else if (arg === '--ensure') {
  install({ ensure: true })
} else {
  install()
}