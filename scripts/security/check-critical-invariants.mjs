#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 门需要 stdout 诊断 */
/**
 * 关键修复不被静默回退(2026-12-10 立)。
 *
 * 立因是真事故,不是假想:
 *   2026-12-05 d4d5b71285「证据链并发写断链根治」已经写过一把锁;
 *   同一天 3c7b402a45(标题自带『并发合并丢失』)把整段锁实现连带删干净;
 *   此后一周无人察觉,直到旧链累计 68 个重号、69 条孤儿、notice-intake 每轮 exit 2。
 *
 * 问题不是"没人会修",而是**修完没有任何东西记得它必须还在**：
 * 回归测试能咬住删除,但测试不会每一轮都有人跑;所以本门挂进 security-audit,
 * 由每 2~30 分钟必跑的定时任务带着跑 —— 关键实现丢一笔,下一轮就红。
 *
 * 判据刻意只做「内容包含」,不做哈希钉死:文件允许演进,但清单里的锚点必须在。
 * 锚点失效要红得明白(不许 indexOf=-1 式恒假)。
 *
 * 用法:
 *   node scripts/security/check-critical-invariants.mjs [--json]                # 判工作树文件(security-audit 原口径)
 *   node scripts/security/check-critical-invariants.mjs --ref=<commit-ish> [--json] # 判某提交/合并树(合并后强制校验用)
 * 退出码:0 全部在位 | 1 有缺失 | 2 清单读不到/为空/--ref 取不到(未判定,不折绿)
 *
 * 2026-12-17 补 --ref 面(合并后强制校验):git-sync-converge 落合并提交后、update-ref 前,
 * 拿同一份清单核**合并结果树**。此前只判工作树:worktree-preserving 收敛不 checkout,
 * 工作树常年落后 HEAD,既可能把"合并把锚点吞了"漏掉,也可能拿旧工作树误报;判面必须与
 * 被审面同轮同代 —— 清单仍是唯一判据,这里只多一个取材面,不另立第二份检查。
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gitRaw } from '../lib/face-reader.mjs'

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const ROOT = process.env.IHUI_INVARIANTS_ROOT || REPO_ROOT
const REGISTRY = process.env.IHUI_CRITICAL_INVARIANTS || join(ROOT, 'scripts', 'data', 'critical-invariants.json')

function main() {
  const asJson = process.argv.includes('--json')
  const refArg = process.argv.find((a) => a.startsWith('--ref='))
  const ref = refArg ? refArg.slice('--ref='.length).trim() : ''
  if (refArg && !ref) {
    console.log('[critical-invariants] ❔ 未判定:--ref 给了空值(例:--ref=HEAD 或 --ref=<提交sha>)')
    return 2
  }
  if (ref) {
    try {
      gitRaw(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], REPO_ROOT, { timeout: 60_000 })
    } catch {
      console.log(`[critical-invariants] ❔ 未判定:--ref=${ref} 在本仓取不到对应提交(不折成绿)`)
      return 2
    }
  }
  if (!existsSync(REGISTRY)) {
    console.log('[critical-invariants] ❔ 未判定:清单不存在(这不是"没有要守的东西")')
    return 2
  }
  let registry
  try {
    registry = JSON.parse(readFileSync(REGISTRY, 'utf8'))
  } catch (err) {
    console.log(`[critical-invariants] ❔ 未判定:清单解析失败 ${String(err?.message ?? err)}`)
    return 2
  }
  const entries = Array.isArray(registry.entries) ? registry.entries : []
  if (!entries.length) {
    console.log('[critical-invariants] ❔ 未判定:清单为空(空清单等于没装车)')
    return 2
  }

  const missing = []
  const checked = []
  for (const entry of entries) {
    const rel = String(entry?.path ?? '')
    const anchors = Array.isArray(entry?.mustContain) ? entry.mustContain.filter(Boolean) : []
    if (!rel || !anchors.length) {
      missing.push({ path: rel || '(空路径)', anchor: '(空锚点清单)', why: '清单条目本身不完整' })
      continue
    }
    let text = null
    if (ref) {
      // 判面 = 提交树里的 blob(合并后强制校验):git 取不到该路径 ⇒ 按"文件不存在"判红(失效方向不放绿)
      try {
        text = gitRaw(['show', `${ref}:${rel}`], REPO_ROOT, { maxBuffer: 1 << 28, timeout: 60_000 })
      } catch {
        text = null
      }
      if (text === null) {
        missing.push({ path: rel, anchor: '(文件在判定面不存在)', why: entry.why ?? '' })
        continue
      }
    } else {
      const abs = join(ROOT, rel)
      if (!existsSync(abs)) {
        missing.push({ path: rel, anchor: '(文件不存在)', why: entry.why ?? '' })
        continue
      }
      text = readFileSync(abs, 'utf8')
    }
    let hit = 0
    for (const anchor of anchors) {
      if (text.includes(anchor)) {
        hit += 1
        continue
      }
      missing.push({ path: rel, anchor, why: entry.why ?? '' })
    }
    checked.push({ path: rel, anchors: anchors.length, hit })
  }

  const anchorTotal = checked.reduce((n, c) => n + c.anchors, 0)
  if (asJson) {
    console.log(
      JSON.stringify(
        {
          ok: missing.length === 0,
          face: ref ? `ref:${ref}` : 'worktree',
          files: checked.length,
          anchors: anchorTotal,
          missing,
        },
        null,
        2,
      ),
    )
  } else {
    console.log(
      `[critical-invariants] 受保护文件 ${checked.length} 个 / 锚点 ${anchorTotal} 枚(判面:${ref ? `提交 ${ref}` : '工作树'})`,
    )
    for (const m of missing) {
      console.log(`  ✗ ${m.path} 缺少: ${m.anchor}`)
      if (m.why) console.log(`      为什么必须有:${m.why}`)
    }
  }
  if (!missing.length) return 0
  if (!asJson) console.log(`[critical-invariants] 判红:${missing.length} 枚关键实现/锚点不在位 —— 先查它是不是被某笔合并整段删掉了(别急着改判据)`)
  return 1
}

process.exit(main())
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
