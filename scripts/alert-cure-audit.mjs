#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * alert-cure-audit.mjs —— **零悬案率**量尺（只读）。
 *
 * 它回答一个问题：**过去 N 天的每一条告警，是否都有归宿？**
 *
 * 这是"成功率百分百"能被证明的那一半。另一半（"所有病都自动修好"）永远不成立，
 * 因为欠费要人充值、外部服务要等对方恢复——程序不能替你办这些事。
 * 但"没有一条告警悬着"是可以做到的，而且只要契约表是完备的、发信出口强制查表，
 * 它就不是愿望而是性质：**匹配不到契约的告警根本发不出去**。
 *
 * 当前阶段本器只做**测量与暴露**，不改发信出口 —— 先看清缺口有多大，再收紧，
 * 避免一刀切把真故障也静音（那比多报更危险）。
 *
 * 用法：
 *   node scripts/alert-cure-audit.mjs                # 人读
 *   node scripts/alert-cure-audit.mjs --json
 *   node scripts/alert-cure-audit.mjs --days 30 --top 25
 */

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { lookupContract, normalizeAlertId } from './lib/alert-cure-registry.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const LEDGER = join(ROOT, '.ihui-agent', 'state', 'mail-send-ledger.jsonl')

const argv = process.argv.slice(2)
const AS_JSON = argv.includes('--json')
const pickNum = (flag, dflt) => {
  const i = argv.indexOf(flag)
  if (i < 0) return dflt
  const n = Number(argv[i + 1])
  return Number.isFinite(n) && n > 0 ? n : dflt
}
const DAYS = pickNum('--days', 30)
const TOP = pickNum('--top', 25)

function readJsonl(path) {
  if (!existsSync(path)) return []
  const out = []
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const t = line.trim()
    if (!t) continue
    try {
      out.push(JSON.parse(t))
    } catch {
      /* 坏行跳过 */
    }
  }
  return out
}

function main() {
  const rows = readJsonl(LEDGER)
  const from = Date.now() - DAYS * 24 * 3600 * 1000

  /** 按「归一化身份」聚合：同一种病不管换几个实例指纹，算一类。 */
  const buckets = new Map()
  for (const r of rows) {
    if (r?.disposition !== 'delivered') continue
    const at = Date.parse(String(r?.at ?? ''))
    if (!Number.isFinite(at) || at < from) continue
    const raw = String(r?.alertId || '').trim() || String(r?.subject || '')
    const norm = normalizeAlertId(raw)
    const b = buckets.get(norm) ?? { norm, count: 0, rawSamples: new Set(), lastAt: '' }
    b.count += 1
    if (raw) b.rawSamples.add(raw.slice(0, 96))
    if (String(r?.at) > b.lastAt) b.lastAt = String(r.at)
    buckets.set(norm, b)
  }

  const kinds = { auto: [], human: [], accepted: [], untriaged: [] }
  const shadowAuto = []
  for (const b of buckets.values()) {
    const c = lookupContract(b.norm)
    let kind = c.kind
    /**
     * 假 auto 不许算归位（2026-12-12 自查出来的）。
     *
     * 契约表首版有 5 条标着 auto 却 `verify: null`、或 verify 指向一个不存在的文件
     * （如 account-drift.mjs 是我凭印象写的路径）。**登记成 auto 不等于能自动治** ——
     * 若不加这道判据，零悬案率会因为"标签好看"而虚高到 100%，那正是自欺。
     * 现在：auto 必须有在位的验证器；确无脚本可验的（如 guardian 自算 mtime）必须在表里
     * 显式声明 `selfEvidence: true` 并写清验证方式。两条都不满足 ⇒ 降级为悬案。
     */
    if (kind === 'auto') {
      if (c.selfEvidence) {
        /* 显式声明可自证，放行 */
      } else if (!c.verify) {
        kind = 'untriaged'
        shadowAuto.push({ id: b.norm, why: 'auto 但无验证器' })
      } else if (!existsSync(join(ROOT, c.verify))) {
        kind = 'untriaged'
        shadowAuto.push({ id: b.norm, why: `验证器不在位: ${c.verify}` })
      }
    }
    kinds[kind].push({ ...b, contract: c })
  }

  const total = buckets.size
  const delivered = [...buckets.values()].reduce((n, b) => n + b.count, 0)
  const settled = kinds.auto.length + kinds.human.length + kinds.accepted.length
  const zeroBacklogRate = total === 0 ? 1 : settled / total
  const unclearedMails = kinds.untriaged.reduce((n, b) => n + b.count, 0)

  const payload = {
    generatedAt: new Date().toISOString(),
    windowDays: DAYS,
    totalIdentities: total,
    totalMails: delivered,
    counts: { auto: kinds.auto.length, human: kinds.human.length, accepted: kinds.accepted.length, untriaged: kinds.untriaged.length },
    mails: {
      auto: kinds.auto.reduce((n, b) => n + b.count, 0),
      human: kinds.human.reduce((n, b) => n + b.count, 0),
      accepted: kinds.accepted.reduce((n, b) => n + b.count, 0),
      untriaged: unclearedMails,
    },
    zeroBacklogRate: Number(zeroBacklogRate.toFixed(4)),
    shadowAuto,
    untriaged: kinds.untriaged.sort((a, b) => b.count - a.count).map((b) => ({ id: b.norm, count: b.count, lastAt: b.lastAt })),
  }

  if (AS_JSON) {
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`)
    return 0
  }

  const pct = (n) => `${(n * 100).toFixed(1)}%`
  console.log(`告警结算审计（只读）—— 近 ${DAYS} 天`)
  console.log(`身份 ${total} 类 / 投递 ${delivered} 封`)
  console.log('')
  console.log(`  auto      ${String(kinds.auto.length).padStart(3)} 类  ${String(payload.mails.auto).padStart(4)} 封   有处置器，能自己治`)
  console.log(`  human     ${String(kinds.human.length).padStart(3)} 类  ${String(payload.mails.human).padStart(4)} 封   确认必须人办，进工单`)
  console.log(`  accepted  ${String(kinds.accepted.length).padStart(3)} 类  ${String(payload.mails.accepted).padStart(4)} 封   已知不修，写明理由`)
  console.log(`  untriaged ${String(kinds.untriaged.length).padStart(3)} 类  ${String(unclearedMails).padStart(4)} 封   ← 悬案：既没治好、也没交人、也没接受`)
  console.log('')
  console.log(`零悬案率 ${pct(zeroBacklogRate)}  （口径：已登记归宿的身份数 / 全部身份数）`)
  console.log('')
  if (kinds.untriaged.length === 0) {
    console.log('✅ 没有悬案：每一条告警都能说出它的归宿。')
  } else {
    console.log(`悬案清单（按封数，前 ${TOP} 类）：`)
    for (const b of payload.untriaged.slice(0, TOP)) {
      console.log(`  ${String(b.count).padStart(4)} 封  ${b.id}`)
    }
    if (payload.untriaged.length > TOP) console.log(`  …另 ${payload.untriaged.length - TOP} 类`)
    console.log('')
    console.log('这 %s 类没有处置契约。要么在 scripts/lib/alert-cure-registry.mjs 登记它属于')
    console.log('auto / human / accepted 中的哪一类，要么说明它本该被合并到已有某一类。')
  }
  return 0
}

process.exit(main())
