// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 从 pnpm store 恢复 `node_modules` 里缺失的文件。
 *
 * 只补「索引里有、磁盘上没有」的文件;已存在的一律不动,大小不符的也不动
 * (后两类是项目 postinstall 的合法改写,强盖会破坏补丁)。
 *
 * 用法:
 *   node scripts/repair-node-modules-from-store.mjs           演练(只报要补什么)
 *   node scripts/repair-node-modules-from-store.mjs --apply   真正落盘
 *   node scripts/repair-node-modules-from-store.mjs --apply --limit 50
 *
 * 退出码:0 无需修复或修复成功 / 1 有恢复失败 / 2 无法判定
 */

import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import {
  loadUnpacker,
  readStoreIndex,
  resolveStoreDir,
  resolveStoreVersionDir,
  restoreMissingFiles,
} from './lib/node-modules-integrity.mjs'
import { findRepoRoot } from './lib/install-lock.mjs'

const MAX_SAMPLES = 20

export async function main(argv = process.argv.slice(2)) {
  const apply = argv.includes('--apply')
  const limitIndex = argv.indexOf('--limit')
  const limit = limitIndex >= 0 ? Number(argv[limitIndex + 1]) || Infinity : Infinity

  const repoRoot = findRepoRoot(path.join(import.meta.dirname, '..')) || path.resolve(import.meta.dirname, '..')
  const storeDir = resolveStoreDir(repoRoot)
  const versionDir = storeDir ? resolveStoreVersionDir(storeDir) : null
  if (!versionDir) {
    console.error('[repair] 未判定:找不到可用的 pnpm store 版本目录')
    return 2
  }
  const unpack = await loadUnpacker(repoRoot)
  if (!unpack) {
    console.error('[repair] 未判定:找不到可用的 msgpackr')
    return 2
  }

  let expectedByNv
  try {
    expectedByNv = readStoreIndex(versionDir, unpack)
  } catch (error) {
    console.error(`[repair] 未判定:读取 store 索引失败(${error.message})`)
    return 2
  }

  const pnpmRoot = path.join(repoRoot, 'node_modules', '.pnpm')
  const filesDir = path.join(versionDir, 'files')
  const result = restoreMissingFiles({ pnpmRoot, filesDir, expectedByNv, apply, limit })

  console.log(`[repair] store:${versionDir}`)
  console.log(
    `[repair] 待补文件 ${result.planned} 个(模式:${apply ? '落盘' : '演练'}` +
      (result.truncatedFixed ? `,其中写断文件 ${result.truncatedFixed} 个` : '') +
      ')',
  )

  for (const item of result.restored.slice(0, MAX_SAMPLES)) {
    console.log(`  + ${item.pkg} ${item.rel}`)
  }
  if (result.restored.length > MAX_SAMPLES) {
    console.log(`  ... 其余 ${result.restored.length - MAX_SAMPLES} 条略`)
  }
  for (const item of result.storeMissing.slice(0, MAX_SAMPLES)) {
    console.error(`  ! store 无源:${item.pkg} ${item.rel}(digest ${item.digest}...)`)
  }
  for (const item of result.failed) {
    console.error(`  ✗ ${item.pkg} ${item.rel}:${item.error}`)
  }

  if (result.failed.length) {
    console.error(`[repair] 结论:${result.failed.length} 个文件恢复失败`)
    return 1
  }
  if (!apply && result.planned > 0) {
    console.log('[repair] 结论:演练完成,确认后加 --apply 落盘')
    return 0
  }
  console.log(`[repair] 结论:已恢复 ${apply ? result.restored.length : 0} 个文件`)
  return 0
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().then((code) => process.exit(code))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
