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
 *   node scripts/security/check-critical-invariants.mjs [--json]
 * 退出码:0 全部在位 | 1 有缺失 | 2 清单读不到/为空
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = process.env.IHUI_INVARIANTS_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const REGISTRY = process.env.IHUI_CRITICAL_INVARIANTS || join(ROOT, 'scripts', 'data', 'critical-invariants.json')

function main() {
  const asJson = process.argv.includes('--json')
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
    const abs = join(ROOT, rel)
    if (!existsSync(abs)) {
      missing.push({ path: rel, anchor: '(文件不存在)', why: entry.why ?? '' })
      continue
    }
    const text = readFileSync(abs, 'utf8')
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

  if (asJson) {
    console.log(JSON.stringify({ ok: missing.length === 0, files: checked.length, missing }, null, 2))
  } else {
    console.log(`[critical-invariants] 受保护文件 ${checked.length} 个 / 锚点 ${checked.reduce((n, c) => n + c.anchors, 0)} 枚`)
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
