#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 证据链封存器(2026-12-10 立)。
 *
 * 为什么要有:2026-12-10 02:22 的并发写把旧链写分叉了 ——
 * 1857 两条同父(prev 都是 1856 的 751998792b)、1859 两条同父(prev 都是 1857b 的 9d37e1381c)、
 * 1858 整号丢失。`verifyChain` 按 seq===index 判,于是整链不可验,
 * `notice-intake` 每轮 exit 2「拒绝在坏链上追加」,拦截告知再也进不了链。
 *
 * 处置原则:**不重写旧链**。旧链是可提交的证据物,改它就等于自己制造了
 * 「对方收到的和你当时看到的不一致」—— 正是哈希链要防的那件事。
 * 做法是另起一条 v2 链:第 0 条是 seal,payload 里钉死旧链的条数/链头/断点/孤儿,
 * 于是 v2 的 genesis 哈希本身就包含了旧链的全部指纹,新旧两条不可分割。
 *
 * 用法:
 *   node scripts/security/seal-evidence-chain.mjs [--json]
 * 退出码:0 已封存(或本来就是好的);2 旧链读不了 / v2 已存在且非空。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

import { GENESIS, makeEntry, readChain, verifyChain } from './lib/evidence-chain.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const STATE = join(ROOT, '.ihui-agent', 'state')
const V1 = join(STATE, 'evidence-chain.jsonl')
const V2 = join(STATE, 'evidence-chain.v2.jsonl')
const asJson = process.argv.includes('--json')

function emit(payload, code = 0) {
  if (asJson) process.stdout.write(`${JSON.stringify(payload)}\n`)
  else process.stdout.write(`seal-evidence-chain: ${payload.state}${payload.reason ? ` — ${payload.reason}` : ''}\n`)
  process.exit(code)
}

if (!existsSync(V1)) emit({ state: 'undetermined', reason: `旧链不存在:${relative(ROOT, V1)}` }, 2)
if (existsSync(V2) && readFileSync(V2, 'utf8').trim()) {
  emit({ state: 'ok', reason: 'v2 已存在,不重复封存', v2: relative(ROOT, V2) })
}

const { entries, error } = readChain(V1)
if (error) emit({ state: 'undetermined', reason: `旧链读取失败:${error}` }, 2)

const verdict = verifyChain(entries)
if (verdict.ok) emit({ state: 'ok', reason: '旧链自验通过,无需封存', count: verdict.count, head: verdict.head })

/* 分叉取证:被后代引用过的 hash 才是"活枝";没被引用且不是末条的,是死枝孤儿。 */
const referenced = new Set(entries.map((e) => e?.prevHash).filter(Boolean))
const head = entries.length ? entries[entries.length - 1] : null
const orphans = entries.filter((e) => e && e.hash !== head?.hash && !referenced.has(e.hash))

const seqCount = new Map()
for (const e of entries) seqCount.set(e.seq, (seqCount.get(e.seq) ?? 0) + 1)
const dupSeqs = [...seqCount.entries()].filter(([, n]) => n > 1).map(([seq, n]) => ({ seq, count: n }))

const payload = {
  kind: 'chain-seal',
  sealedAt: new Date().toISOString(),
  legacy: {
    path: relative(ROOT, V1).replace(/\\/g, '/'),
    count: entries.length,
    head: head?.hash ?? GENESIS,
    verified: verdict.ok,
    brokenAt: verdict.brokenAt,
    reason: verdict.reason,
  },
  duplicateSeqs: dupSeqs,
  orphans: orphans.map((e) => ({ seq: e.seq, id: e.id, ts: e.ts, hash: e.hash, prevHash: e.prevHash, ref: e.ref ?? null })),
  rule: '旧链只读封存,不重写;本 seal 为 v2 的 genesis,v2 哈希链由此锚定旧链指纹',
}

const entry = makeEntry({ seq: 0, prevHash: GENESIS, ts: payload.sealedAt, payload, ref: `CHAIN-SEAL-${(head?.hash ?? GENESIS).slice(0, 12)}` })
mkdirSync(dirname(V2), { recursive: true })
writeFileSync(V2, `${JSON.stringify(entry)}\n`, 'utf8')

const check = verifyChain(readChain(V2).entries)
emit({
  state: check.ok ? 'ok' : 'undetermined',
  v2: relative(ROOT, V2),
  sealHash: entry.hash,
  legacyHead: payload.legacy.head,
  legacyCount: payload.legacy.count,
  duplicateSeqs: dupSeqs,
  orphanCount: orphans.length,
}, check.ok ? 0 : 2)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
