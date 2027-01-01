#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * prune-mobile-apk.mjs — 发版后回收历史安装包(APK + IPA;2026-12-15 立,2027-01-01 扩到 iOS)。
 *
 * 为什么要有这一步:单个 release 包 ≈40~108MB,每次发版都往站点 CDN 目录落一份,
 * 此前没有任何回收逻辑 —— 2026-12-15 现读那天目录已经 1.2GB(含 12 个包,最老的
 * 两个还是 247MB 的 universal 产物),照此速度一年吃掉约 40GB 磁盘。
 * 2027-01-01 李总实报「历史安装包为啥一直留着,谁会安历史包」:现读下载目录 36 个文件
 * 1416MB,其中 30 个是 iOS 历史 ipa(1.34.1 → 1.49.0)—— 旧脚本只认 .apk,且只在本地
 * build-mobile-rn-release.ps1 里调,官方 CI→生产中继链和 iOS 中继从来没调过它。
 *
 * 保留规则(白名单优先,任何一条不满足就不删):
 *   1) `<latestKey>` 固定地址实物:指针存在时是冗余陈货(staleAlias 清掉);指针缺失时才保护;
 *   2) `<latestKey>.redirect.json` 指向的那个版本副本永远保留 ——
 *      删了它线上 302 就会指到不存在的文件(用户点下载直接 404);
 *   3) 每个平台(apk / ipa)各按 buildNumber 倒序保留最近 `--keep` 个版本副本(默认 1:只留当前版;
 *      旧版没人会装,更新永远拉最新);
 *   4) 只碰文件名严格匹配 `ihui-ai-<x.y.z>-<code>.apk|.ipa` 的文件,其余文件一律不动;
 *   5) 某个平台的版本副本在位、却读不出它的指针 ⇒ 未判定 exit 2,一个都不删。
 *
 * 删完必然重新生成 update-files.json(逐文件 sha256 清单)· 复用
 * `update-file-manifest.mjs` 的 writeUpdateFileManifest,不另写一份哈希实现。
 *
 * 接线:publish-mobile-apk.mjs(安卓站点腿)、publish-mobile-ipa.mjs(iOS 站点腿)翻完指针后
 * 各自调 pruneMobileDownloads —— 发一版清一次,历史包不再累积;本地 build-mobile-rn-release.ps1 走 CLI 同款。
 *
 * 用法:
 *   node scripts/prune-mobile-apk.mjs [--dir <目录>] [--keep 1] [--dry-run] [--json]
 * 退出码:0 正常(含"没得删")/ 2 参数或目录未判定(不删任何东西)。
 */
import { existsSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { LATEST_KEY, SITE_LEG_REL_DIR } from './lib/mobile-download-leg.mjs'
import { UPDATE_MANIFEST_FILENAME, writeUpdateFileManifest } from './update-file-manifest.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..')

/** 版本副本命名:ihui-ai-<version>-<buildNumber>.<apk|ipa>。只认这一种形态,别的一律不碰。 */
const VERSION_RE = /^ihui-ai-(\d+\.\d+\.\d+)-(\d+)\.(apk|ipa)$/
/** 两端各自的固定地址件:apk 取共享常量 LATEST_KEY(.apk 后缀);ipa 与 publish-mobile-ipa.mjs 的 LATEST_IPA_KEY 同名。 */
const LATEST_BY_EXT = { apk: LATEST_KEY, ipa: 'ihui-ai-latest.ipa' }
const EXTS = Object.keys(LATEST_BY_EXT)
/** 默认只留当前这一版(旧版没人会装,更新永远拉最新)。 */
export const DEFAULT_KEEP = 1

/**
 * 纯函数:算出「删哪些 / 留哪些」,不做任何 IO 删除。便于单测直接喂文件列表。
 * @param {{ names: string[], pointerUrl?: string, ipaPointerUrl?: string, keep?: number }} input
 *   names —— 目录里的文件名列表;pointerUrl / ipaPointerUrl —— 对应 redirect.json 里的目标 URL(可缺)
 * @returns {{ keep: string[], drop: string[], protectedBy: Record<string,string>, staleAlias: string[] }}
 */
export function planPrune({ names, pointerUrl = '', ipaPointerUrl = '', keep = DEFAULT_KEEP }) {
  const pointerByExt = { apk: pointerUrl, ipa: ipaPointerUrl }
  const protectedBy = {}
  const staleAlias = []

  for (const ext of EXTS) {
    const pUrl = pointerByExt[ext] ?? ''
    // 保护:指针当前指向的那一份(latestKey 自带 .apk/.ipa 后缀)
    const pointerName = pUrl ? pUrl.split('/').pop() : ''
    if (pointerName && names.includes(pointerName)) protectedBy[pointerName] = '线上 302 当前指向'
    /**
     * 固定地址实物(`ihui-ai-latest.apk` / `ihui-ai-latest.ipa`):cdn-server **先查指针再读实体**,
     * 指针存在时 302 一定命中,实体永远不参与服务 ⇒ 属冗余陈货,列入 staleAlias 待清。
     * 只有指针缺失时才把它当唯一兜底保护(P3 语义)。
     * 2026-12-15 实证:留着它会让清单里记着旧包 size/sha,与 302 实际目标自相矛盾。
     */
    const alias = LATEST_BY_EXT[ext]
    if (names.includes(alias)) {
      if (pUrl) staleAlias.push(alias)
      else protectedBy[alias] = '固定下载地址实物'
    }
  }

  const keepSet = new Set(Object.keys(protectedBy))
  // 每个平台各按 buildNumber 倒序补足 `keep` 个版本副本(默认 1 ⇒ 只留当前版)
  for (const ext of EXTS) {
    const versioned = []
    for (const name of names) {
      const m = VERSION_RE.exec(name)
      if (!m || m[3] !== ext) continue
      versioned.push({ name, code: Number(m[2]) })
    }
    versioned.sort((a, b) => b.code - a.code)
    let kept = 0
    for (const item of versioned) {
      if (kept >= keep) break
      keepSet.add(item.name)
      kept += 1
    }
  }

  const keepList = names.filter((n) => keepSet.has(n))
  const dropList = []
  for (const name of names) {
    if (VERSION_RE.test(name) && !keepSet.has(name)) dropList.push(name)
  }
  return { keep: keepList, drop: dropList, protectedBy, staleAlias }
}

/** 只数「可删候选」有多少个版本副本(用于指针缺失时的未判定守卫,不做任何删除)。 */
export function planDropCandidates(names) {
  return names.filter((n) => VERSION_RE.test(n))
}

/** 某一个平台的版本副本候选(apk / ipa 分开守卫:一边缺指针不能连累另一边)。 */
function candidatesOf(names, ext) {
  return names.filter((n) => {
    const m = VERSION_RE.exec(n)
    return Boolean(m) && m[3] === ext
  })
}

/** 从 redirect.json 读出线上的目标 URL;读不出就返回空串(调用方据此走保守分支)。 */
export function readPointerUrl({ dir, readFile = readFileSync, latestKey = LATEST_KEY } = {}) {
  const p = join(dir, `${latestKey}.redirect.json`)
  if (!existsSync(p)) return ''
  try {
    const parsed = JSON.parse(readFile(p, 'utf8'))
    return typeof parsed?.url === 'string' ? parsed.url : ''
  } catch {
    return ''
  }
}

function parseArgs(argv) {
  const out = {
    dir: join(REPO, ...SITE_LEG_REL_DIR.split(/[\\/]/)),
    keep: DEFAULT_KEEP,
    dryRun: false,
    json: false,
  }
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
      console.log(
        '用法: node scripts/prune-mobile-apk.mjs [--dir <目录>] [--keep 1] [--dry-run] [--json]',
      )
      return null
    }
  }
  return out
}

/**
 * 回收历史安装包(APK + IPA)的唯一实现:CLI 与两条发布腿(publish-mobile-apk / publish-mobile-ipa)
 * 都调它,不另写第二份删除逻辑。返回 { ok, code, ... };code=2 时一个文件都没动。
 */
export async function pruneMobileDownloads({ dir, keep = DEFAULT_KEEP, dryRun = false } = {}) {
  const absDir = dir ? resolve(dir) : ''
  if (!absDir || !existsSync(absDir) || !statSync(absDir).isDirectory()) {
    return { ok: false, code: 2, undetermined: `目录不存在 ${absDir || '(空)'}` }
  }
  const names = readdirSync(absDir)
  const pointerUrl = readPointerUrl({ dir: absDir })
  const ipaPointerUrl = readPointerUrl({ dir: absDir, latestKey: LATEST_BY_EXT.ipa })
  const pointerByExt = { apk: pointerUrl, ipa: ipaPointerUrl }
  // 没判 ≠ 判过:某个平台有版本副本在位、却读不出线上 302 指向哪一份 ⇒ 无法保证不误删正在被下载的包。
  const missingPointer = EXTS.filter(
    (ext) => !pointerByExt[ext] && candidatesOf(names, ext).length > 0,
  )
  if (missingPointer.length > 0) {
    const files = missingPointer.map((ext) => `${LATEST_BY_EXT[ext]}.redirect.json`).join(' / ')
    return {
      ok: false,
      code: 2,
      undetermined: `${files} 缺失或读不出 url ⇒ 无法确认线上 302 指向,本次不删任何包\n  - 目录: ${absDir}`,
    }
  }
  const plan = planPrune({ names, pointerUrl, ipaPointerUrl, keep })

  // 要删的两类:超出保留窗口的版本副本 + 有指针时已冗余的固定地址实物
  const removalPlan = [
    ...plan.drop.map((name) => ({ name, why: '超出保留窗口' })),
    ...plan.staleAlias.map((name) => ({ name, why: '固定地址实物已冗余(302 优先,永不被服务)' })),
  ]

  let freed = 0
  const removed = []
  for (const { name } of removalPlan) {
    const target = join(absDir, name)
    const { size } = statSync(target)
    if (!dryRun) rmSync(target, { force: true })
    freed += size
    removed.push({ name, size })
  }

  // 真删过才需要重置清单(只删了文件却不改清单,下次 publish 的 verify 必报 file_missing)
  if (!dryRun && removed.length > 0) {
    const manifestPath = join(absDir, UPDATE_MANIFEST_FILENAME)
    await writeUpdateFileManifest(absDir, manifestPath)
  }

  return {
    ok: true,
    code: 0,
    dir: absDir,
    dryRun,
    pointer: pointerUrl || '(缺)',
    ipaPointer: ipaPointerUrl || '(缺)',
    keep: plan.keep,
    staleAliasDropped: plan.staleAlias,
    removed,
    freedMB: Number((freed / 1048576).toFixed(1)),
    protectedBy: plan.protectedBy,
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (!args) return process.argv.includes('--help') || process.argv.includes('-h') ? 0 : 2
  const summary = await pruneMobileDownloads(args)
  if (!summary.ok) {
    console.error(`未判定: ${summary.undetermined}`)
    return 2
  }
  if (args.json) {
    console.log(JSON.stringify(summary, null, 2))
  } else {
    console.log(`[prune] ${summary.dryRun ? '演练(未删)' : '已清理'} ${summary.dir}`)
    console.log(`[prune]   线上 302 apk → ${summary.pointer}`)
    console.log(`[prune]   线上 302 ipa → ${summary.ipaPointer}`)
    console.log(`[prune]   保留 ${summary.keep.length} 个:${summary.keep.join(', ') || '(无)'}`)
    if (summary.staleAliasDropped.length > 0) {
      console.log(
        `[prune]   冗余固定地址实物 ${summary.staleAliasDropped.length} 个(302 优先,永不被服务):${summary.staleAliasDropped.join(', ')}`,
      )
    }
    console.log(
      `[prune]   ${summary.dryRun ? '将删' : '已删'} ${summary.removed.length} 个:${summary.removed.map((r) => r.name).join(', ') || '(无)'} ⇒ 回收 ${summary.freedMB} MB`,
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
