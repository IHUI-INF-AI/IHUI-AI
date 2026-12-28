// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import postgres from 'postgres'
import { readAccountForRefresh } from '../apps/api/src/services/relay-account-pool-scheduler.ts'
import { decryptAccountCredentials } from '../apps/api/src/services/relay-account-pool-service.ts'
import { buildCookieHeader } from '../apps/api/src/services/upstream-adapters/doubao-adapter.ts'

const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7) || ''
const scene = process.argv.find((a) => a.startsWith('--scene='))?.slice(8) || 'pc_incentive_task_mvp_v3'
const limit = Number(process.argv.find((a) => a.startsWith('--limit='))?.slice(8) || '0')
const sql = postgres({
  host: '127.0.0.1', port: 8810, user: 'ihui',
  password: process.env.PGPASSWORD || 'fa6ZJRVkG1_vdTDCAGX0fUMZ8y0cDAbi',
  database: 'ihui_dev',
})
const rows = await sql`
  select id, name from ai_relay_account_pool
  where provider_code='doubao' and is_enabled and health_status='healthy'
    and token_enc is not null
    ${only ? sql`and name like ${only + '%'}` : sql``}
  order by name
  ${limit ? sql`limit ${limit}` : sql``}
`
const results = []
for (const r of rows) {
  let temp = ''
  try {
    const row = await readAccountForRefresh(r.id)
    const cookie = buildCookieHeader({ row, credentials: decryptAccountCredentials(row) })
    if (!cookie) throw new Error('cookie 为空')
    temp = mkdtempSync(join(tmpdir(), 'ihui-doubao-cookie-'))
    const file = join(temp, 'cookie.txt')
    writeFileSync(file, cookie, 'utf8')
    const out = await new Promise((resolve) => {
      const p = spawn(process.execPath, ['scripts/doubao-web-checkin.mjs', '--cookie-file', file, '--scene', scene, '--timeout-ms', '150000'], { windowsHide: true, cwd: process.cwd(), stdio: ['ignore', 'pipe', 'pipe'] })
      let stdout = ''; let stderr = ''
      p.stdout.on('data', (d) => { stdout += d })
      p.stderr.on('data', (d) => { stderr += d })
      p.on('close', (code) => resolve({ code, stdout, stderr }))
    })
    const line = out.stdout.trim().split('\n').filter((x) => x.startsWith('{')).pop() || ''
    const data = line ? JSON.parse(line) : { ok: false, message: `无输出 rc=${out.code} ${out.stderr.slice(0, 160)}` }
    results.push({ name: r.name, ...data })
    console.log(JSON.stringify({ name: r.name, ok: data.ok, code: data.code, message: data.message, reward: data.reward, continuous_days: data.continuous_days }))
  } catch (e) {
    results.push({ name: r.name, ok: false, message: String(e) })
    console.log(JSON.stringify({ name: r.name, ok: false, message: String(e).slice(0, 200) }))
  } finally {
    if (temp) try { rmSync(temp, { recursive: true, force: true }) } catch {}
  }
}
console.log(JSON.stringify({ total: results.length, ok: results.filter((x) => x.ok).length, failed: results.filter((x) => !x.ok).length }))
await sql.end()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
