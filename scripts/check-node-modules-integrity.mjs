// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * `node_modules` 完整性检查命令行。
 *
 * 用法:
 *   node scripts/check-node-modules-integrity.mjs            人读报告
 *   node scripts/check-node-modules-integrity.mjs --json     机读报告
 *   node scripts/check-node-modules-integrity.mjs --links    附带悬空符号链接统计
 *   node scripts/check-node-modules-integrity.mjs --strict   postinstall 合法改写也算失败
 *
 * 退出码:0 完整 / 1 有缺失(或 --strict 下大小不符) / 2 无法判定(store、索引或 msgpackr 不可用)
 */

import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import {
  loadUnpacker,
  readStoreIndex,
  resolveStoreDir,
  resolveStoreVersionDir,
  scanDanglingLinks,
  verifyPackages,
} from './lib/node-modules-integrity.mjs'
import { findRepoRoot } from './lib/install-lock.mjs'

const MAX_SAMPLES = 15

export async function main(argv = process.argv.slice(2)) {
  const wantJson = argv.includes('--json')
  const wantLinks = argv.includes('--links')
  const strict = argv.includes('--strict')

  const repoRoot = findRepoRoot(path.join(import.meta.dirname, '..')) || path.resolve(import.meta.dirname, '..')
  const storeDir = resolveStoreDir(repoRoot)
  if (!storeDir) {
    console.error('[node-modules] 未判定:找不到 pnpm store 目录(.modules.yaml / pnpm-workspace.yaml 均未给出可用 storeDir)')
    return 2
  }
  const versionDir = resolveStoreVersionDir(storeDir)
  if (!versionDir) {
    console.error(`[node-modules] 未判定:store ${storeDir} 下没有同时含 index.db 与 files 的版本目录`)
    return 2
  }
  const unpack = await loadUnpacker(repoRoot)
  if (!unpack) {
    console.error('[node-modules] 未判定:仓库内找不到可用的 msgpackr(依赖树本身可能已损坏),无法解析 store 索引')
    return 2
  }

  let expectedByNv
  try {
    expectedByNv = readStoreIndex(versionDir, unpack)
  } catch (error) {
    console.error(`[node-modules] 未判定:读取 store 索引失败(${error.message})`)
    return 2
  }

  const pnpmRoot = path.join(repoRoot, 'node_modules', '.pnpm')
  const filesDir = path.join(versionDir, 'files')
  const report = verifyPackages({ pnpmRoot, filesDir, expectedByNv })
  const links = wantLinks
    ? scanDanglingLinks([path.join(repoRoot, 'node_modules')])
    : null

  const truncated = report.sizeMismatch.filter((item) => item.truncated)
  const rewritten = report.sizeMismatch.filter((item) => !item.truncated)

  const failed =
    report.missing.length > 0 || truncated.length > 0 || (strict && report.sizeMismatch.length > 0)

  const payload = {
    repoRoot,
    storeVersionDir: versionDir,
    strict,
    ...report,
    truncated,
    rewritten,
    links: links ? { total: links.links, dangling: links.dangling.length } : undefined,
    ok: !failed,
  }

  if (wantJson) {
    console.log(JSON.stringify(payload, null, 2))
    return failed ? 1 : 0
  }

  console.log(`[node-modules] 仓库:${repoRoot}`)
  console.log(`[node-modules] store:${versionDir}`)
  console.log(
    `[node-modules] 已对账 ${report.packagesChecked} 个包 / ${report.filesChecked} 个文件` +
      (report.unmatched.length ? `,另有 ${report.unmatched.length} 个包在索引里没有同名同版记录` : ''),
  )

  if (report.missing.length === 0) {
    console.log('[node-modules] ✓ 无缺失文件')
  } else {
    const byPkg = new Map()
    for (const item of report.missing) {
      byPkg.set(item.pkg, (byPkg.get(item.pkg) || 0) + 1)
    }
    console.error(`[node-modules] ✗ ${byPkg.size} 个包共 ${report.missing.length} 个文件缺失:`)
    for (const item of report.missing.slice(0, MAX_SAMPLES)) {
      console.error(`  - ${item.pkg} ${item.rel}`)
    }
    if (report.missing.length > MAX_SAMPLES) {
      console.error(`  ... 其余 ${report.missing.length - MAX_SAMPLES} 条略(--json 可看全量)`)
    }
    console.error('[node-modules] 修复:node scripts/repair-node-modules-from-store.mjs --apply')
  }

  if (truncated.length) {
    console.error(`[node-modules] ✗ ${truncated.length} 个文件被写断(内容为 store 前缀,安装中断特征):`)
    for (const item of truncated.slice(0, MAX_SAMPLES)) {
      console.error(`  - ${item.pkg} ${item.rel} 磁盘 ${item.actual} / store ${item.expected}`)
    }
    console.error('[node-modules] 修复:node scripts/repair-node-modules-from-store.mjs --apply')
  }

  if (rewritten.length) {
    console.warn(
      `[node-modules] ⚠ ${rewritten.length} 个文件大小与 store 不一致但内容已改写` +
        '(项目 postinstall 补丁,lint-staged/Expo/Next 预取解锁等,默认只警告;--strict 才判失败):',
    )
    for (const item of rewritten.slice(0, MAX_SAMPLES)) {
      console.warn(`  - ${item.pkg} ${item.rel} 磁盘 ${item.actual} / store ${item.expected}`)
    }
  }

  if (report.storeMissing.length) {
    console.warn(
      `[node-modules] ⚠ ${report.storeMissing.length} 个在位文件在 store 里已无源(不影响运行,重建该包需联网)`,
    )
  }

  if (links) {
    console.log(
      `[node-modules] 符号链接 ${links.links} 条,其中悬空 ${links.dangling.length} 条` +
        '(pnpm 会为非本平台可选依赖保留链接,不判红)',
    )
  }

  if (failed) {
    console.error('[node-modules] 结论:依赖树不完整')
    return 1
  }
  console.log('[node-modules] 结论:依赖树完整')
  return 0
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().then((code) => process.exit(code))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
