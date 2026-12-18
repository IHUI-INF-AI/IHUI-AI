#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * prune-mobile-apk.mjs — 发版后回收旧 APK(2026-12-15 立)。
 *
 * 为什么要有这一步:单个 arm64 release 包 ≈108MB,每次发版都往站点 CDN 目录落一份,
 * 此前没有任何回收逻辑 —— 2026-12-15 现读那天目录已经 1.2GB(含 12 个包,最老的
 * 两个还是 247MB 的 universal 产物),照此速度一年吃掉约 40GB 磁盘。
 *
 * 保留规则(白名单优先,任何一条不满足就不删):
 *   1) `ihui-ai-latest.apk` 永远保留 —— 它是 cdn-server 读指针前的兜底实物;
 *   2) `ihui-ai-latest.apk.redirect.json` 指向的那个版本副本永远保留 ——
 *      删了它线上 302 就会指到不存在的文件(用户点下载直接 404);
 *   3) 按 buildNumber 倒序保留最近 `--keep` 个版本副本(默认 3:当前 + 上一版 + 再上一版);
 *   4) 只碰文件名严格匹配 `ihui-ai-<x.y.z>-<code>.apk` 的文件,其余文件一律不动。
 *
 * 删完必然重新生成 update-files.json(逐文件 sha256 清单想)· 复用
 * `update-file-manifest.mjs` 的 writeUpdateFileManifest,不另写一份哈希实现。
 *
 * 用法:
 *   node scripts/prune-mobile-apk.mjs [--dir <目录>] [--keep 3] [--dry-run] [--json]
 * 退出码:0 正常(含"没得删")/ 2 参数或目录未判定(不删任何东西)。
 */
import { existsSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { LATEST_KEY, SITE_LEG_REL_DIR } from './lib/mobile-download-leg.mjs'
import { UPDATE_MANIFEST_FILENAME, writeUpdateFileManifest } from './update-file-manifest.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..')

/** 版本副本命名:ihui-ai-<version>-<buildNumber>.apk。只认这一种形态,别的一律不碰。 */
export const VERSION_APK_RE = /^ihui-ai-(\d+\.\d+\.\d+)-(\d+)\.apk$/

/**
 * 纯函数:算出「删哪些 / 留哪些」,不做任何 IO 删除。便于单测直接喂文件列表。
 * @param {{ names: string[], pointerUrl?: string, keep?: number }} input
 *   names —— 目录里的文件名列表;pointerUrl —— redirect.json 里的目标 URL(可缺)
 * @returns {{ keep: string[], drop: string[], protectedBy: Record<string,string> }}
 */
export function planPrune({ names, pointerUrl = '', keep = 3 }) {
  const protectedBy = {}
  const versioned = []
  const staleAlias = []

  for (const name of names) {
    const m = VERSION_APK_RE.exec(name)
    if (!m) continue
    versioned.push({ name, code: Number(m[2]) })
  }
  // 保护:指针当前指向的那一份(LATEST_KEY 自带 .apk 后缀)
  const pointerName = pointerUrl ? pointerUrl.split('/').pop() : ''
  if (pointerName && names.includes(pointerName)) protectedBy[pointerName] = '线上 302 当前指向'
  /**
   * 固定地址实物(`ihui-ai-latest.apk`):cdn-server 对 `.apk` **先查指针再读实体**,
   * 指针存在时 302 一定命中,实体永远不参与服务 ⇒ 属冗余陈货,列入 staleAlias 待清。
   * 只有指针缺失时才把它当唯一兜底保护(P3 语义)。
   * 2026-12-15 实证:留着它会让清单里记着旧包 size/sha,与 302 实际目标自相矛盾。
   */
  if (names.includes(LATEST_KEY)) {
    if (pointerUrl) staleAlias.push(LATEST_KEY)
    else protectedBy[LATEST_KEY] = '固定下载地址实物'
  }

  versioned.sort((a, b) => b.code - a.code)
  const keepSet = new Set(Object.keys(protectedBy))
  // 按 buildNumber 倒序补足 `keep` 个版本副本(当前版 + 上一版 + 再上一版)
  let kept = 0
  for (const item of versioned) {
    if (kept >= keep) break
    keepSet.add(item.name)
    kept += 1
  }

  const keepList = names.filter((n) => keepSet.has(n))
  const dropList = versioned.map((v) => v.name).filter((n) => !keepSet.has(n))
  return { keep: keepList, drop: dropList, protectedBy, staleAlias }
}

/** 只数「可删候选」有多少个版本副本(用于指针缺失时的未判定守卫,不做任何删除)。 */
export function planDropCandidates(names) {
  return names.filter((n) => VERSION_APK_RE.test(n))
}

/** 从 redirect.json 读出线上的目标 URL;读不出就返回空串(调用方据此走保守分支)。 */
export function readPointerUrl({ dir, readFile = readFileSync } = {}) {
  const p = join(dir, `${LATEST_KEY}.redirect.json`)
  if (!existsSync(p)) return ''
  try {
    const parsed = JSON.parse(readFile(p, 'utf8'))
    return typeof parsed?.url === 'string' ? parsed.url : ''
  } catch {
    return ''
  }
}

function parseArgs(argv) {
  const out = { dir: join(REPO, ...SITE_LEG_REL_DIR.split(/[\\/]/)), keep: 3, dryRun: false, json: false }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--dir') out.dir = argv[++i] ?? out.dir
    else if (a === '--keep') {
      const n = Number(argv[++i])
      if (!Number.isInteger(n) || n < 1) {
        console.error('未判定: --keep 必须是 ≥1 的整数')
        return null
      }
      out.keep = n
    } else if (a === '--dry-run') out.dryRun = true
    else if (a === '--json') out.json = true
    else if (a === '--help' || a === '-h') {
      console.log('用法: node scripts/prune-mobile-apk.mjs [--dir <目录>] [--keep 3] [--dry-run] [--json]')
      return null
    }
  }
  return out
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (!args) return process.argv.includes('--help') || process.argv.includes('-h') ? 0 : 2
  const dir = resolve(args.dir)
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    console.error(`未判定: 目录不存在 ${dir}`)
    return 2
  }

  const names = readdirSync(dir)
  const pointerUrl = readPointerUrl({ dir })
  // 没判 ≠ 判过:读不出线上 302 指向哪一份,就无法保证不误删正在被下载的包 ⇒ 一律不动。
  if (!pointerUrl && planDropCandidates(names).length > 0) {
    console.error(
      `未判定: ${LATEST_KEY}.redirect.json 缺失或读不出 url ⇒ 无法确认线上 302 指向,本次不删任何包\n  - 目录: ${dir}`,
    )
    return 2
  }
  const plan = planPrune({ names, pointerUrl, keep: args.keep })

  // 要删的两类:超出保留窗口的版本副本 + 有指针时已冗余的固定地址实物
  const removalPlan = [
    ...plan.drop.map((name) => ({ name, why: '超出保留窗口' })),
    ...plan.staleAlias.map((name) => ({ name, why: '固定地址实物已冗余(302 优先,永不被服务)' })),
  ]

  let freed = 0
  const removed = []
  for (const { name } of removalPlan) {
    const target = join(dir, name)
    const { size } = statSync(target)
    if (!args.dryRun) rmSync(target, { force: true })
    freed += size
    removed.push({ name, size })
  }

  // 真删过才需要重置清单(只删了文件却不改清单,下次 publish 的 verify 必报 file_missing)
  if (!args.dryRun && removed.length > 0) {
    const manifestPath = join(dir, UPDATE_MANIFEST_FILENAME)
    await writeUpdateFileManifest(dir, manifestPath)
  }

  const summary = {
    dir,
    dryRun: args.dryRun,
    pointer: pointerUrl || '(缺)',
    keep: plan.keep,
    staleAliasDropped: plan.staleAlias,
    removed,
    freedMB: Number((freed / 1048576).toFixed(1)),
    protectedBy: plan.protectedBy,
  }
  if (args.json) {
    console.log(JSON.stringify(summary, null, 2))
  } else {
    console.log(`[prune] ${args.dryRun ? '演练(未删)' : '已清理'} ${dir}`)
    console.log(`[prune]   线上 302 → ${summary.pointer}`)
    console.log(`[prune]   保留 ${plan.keep.length} 个:${plan.keep.join(', ') || '(无)'}`)
    if (plan.staleAlias.length > 0) {
      console.log(
        `[prune]   冗余固定地址实物 ${plan.staleAlias.length} 个(302 优先,永不被服务):${plan.staleAlias.join(', ')}`,
      )
    }
    console.log(
      `[prune]   ${args.dryRun ? '将删' : '已删'} ${removed.length} 个:${removed.map((r) => r.name).join(', ') || '(无)'} ⇒ 回收 ${summary.freedMB} MB`,
    )
  }
  return 0
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main()
    .then((code) => process.exit(code))
    .catch((e) => {
      console.error(`❌ ${e?.message ?? e}`)
      process.exit(2)
    })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
