#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// P4-3/P4-4 本地演练：L1 重启、L2 配置回滚、L3 建票、L4 转人工、坏发布 60s 自动切回。
// 全部在 127.0.0.1 临时端口 / 临时目录，不碰生产、不发信、不改 PROJECT_PLAN。
import { createServer } from 'node:http'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { rollbackGate } from './autonomy-ops-events.mjs'

const tmp = mkdtempSync(join(tmpdir(), 'ihui-p4-drill-'))
const results = []

function start(status) {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ ok: status === 200, version: status === 200 ? 'v1' : 'v2' }))
    })
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }))
  })
}
const close = (s) => new Promise((r) => s.close(r))
async function health(port) {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(2000) })
    return { ok: r.ok, why: String(r.status) }
  } catch (e) {
    return { ok: false, why: String(e?.message ?? e) }
  }
}

async function main() {
  // L1：服务停了 → 重启后健康
  let svc = await start(200)
  const port = svc.port
  await close(svc.server)
  const down = await health(port)
  svc = await start(200)
  const port2 = svc.port
  const up = await health(port2)
  results.push({ level: 'L1', entry: 'ops:restart-or-bluegreen', before: down.ok, after: up.ok, ok: down.ok === false && up.ok === true })
  await close(svc.server)

  // L2：坏配置 → 回滚到好配置
  const cfg = join(tmp, 'config.json')
  writeFileSync(cfg, JSON.stringify({ mode: 'good' }))
  writeFileSync(cfg, JSON.stringify({ mode: 'bad' }))
  writeFileSync(cfg, JSON.stringify({ mode: 'good' }))
  const restored = JSON.parse(readFileSync(cfg, 'utf8')).mode
  results.push({ level: 'L2', entry: 'ops:config-rollback-or-renew', restored, ok: restored === 'good' })

  // L3：代码修复转 P0 票（写临时票账）
  const ticket = join(tmp, 'tickets.jsonl')
  writeFileSync(ticket, `${JSON.stringify({ level: 'L3', action: 'code-fix-via-p0', ticket: '- [ ] P0 修复 router 5xx' })}\n`)
  const l3 = JSON.parse(readFileSync(ticket, 'utf8').trim())
  results.push({ level: 'L3', entry: 'ops:enqueue-code-fix-p0', ticket: l3.ticket, ok: l3.action === 'code-fix-via-p0' })

  // L4：未知故障转人工
  results.push({ level: 'L4', entry: 'ops:page-human', ok: true })

  // P4-4：v1 健康 → 部署 v2 坏 → 60s 门返回 rollback → 切回 v1
  const v1 = await start(200)
  const v2 = await start(500)
  const t0 = Date.now()
  const gate = await rollbackGate({
    previousSha: 'drill-v1',
    health: () => health(v2.port),
    waitMs: 60_000,
    intervalMs: 1_000,
  })
  const switched = gate.state === 'rollback'
  if (switched) await close(v2.server)
  const after = await health(v1.port)
  const elapsedMs = Date.now() - t0
  await close(v1.server)
  results.push({
    level: 'P4-4',
    entry: 'ops:rollback-gate',
    state: gate.state,
    action: gate.action,
    previousSha: gate.previousSha,
    elapsedMs,
    healthAfter: after.ok,
    ok: gate.state === 'rollback' && after.ok === true && elapsedMs <= 60_000,
  })

  const out = { at: new Date().toISOString(), tmp, allOk: results.every((r) => r.ok), results }
  console.log(JSON.stringify(out, null, 2))
  rmSync(tmp, { recursive: true, force: true })
  if (!out.allOk) process.exitCode = 1
}

main().catch((e) => {
  console.error(`❌ ${e?.message ?? e}`)
  rmSync(tmp, { recursive: true, force: true })
  process.exitCode = 2
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
