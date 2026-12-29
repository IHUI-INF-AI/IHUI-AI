// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 商店会话掉线告警（2026-12-29 立）。
 *
 * 云端巡检每秒都在跑，但结果只有打开后台才看得到；这里把「掉线」直接推到飞书私聊，
 * 让李总第一时间知道哪一家掉了，而不是等下次要发版才发现。
 *
 * 同一家 6 小时内只提醒一次，恢复时补一条“已恢复”，避免刷屏。
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const API_BASE = (process.env.IHUI_API_BASE || 'https://www.aizhs.top').replace(/\/+$/, '')
const SELF_OPEN_ID = process.env.IHUI_ALERT_OPEN_ID || 'ou_42fefeeb753bd2c39e1c8e08cb62512a'
const STATE_FILE =
  process.env.IHUI_STORE_ALERT_STATE ||
  path.join(process.cwd(), '.ihui-agent', 'state', 'store-session-alert.json')
const RENOTIFY_MS = 6 * 60 * 60 * 1000
// 只盯真正在用的这几家；apkpure/ali/samsung 等长期未接的平台不在这里刷屏。
const WATCH = ['huawei-agc', 'oppo-store', 'honor-store', 'yyb-store', 'wechat-mp']

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(data, null, 2))
}

function mintToken() {
  const r = spawnSync(
    process.execPath,
    [
      'benchmarks/tool-use/mint_e2e_token.mjs',
      '--print',
      '--ttl-sec',
      '300',
      '--identity-file',
      'D:/DevEnv/secrets/ihui-admin-session.prod.bak.json',
    ],
    { cwd: process.cwd(), encoding: 'utf8', windowsHide: true, timeout: 60_000 },
  )
  const token = String(r.stdout || '').trim().split(/\s+/).pop()
  if (!token || token.length < 20) throw new Error(`签发生产令牌失败：${String(r.stderr || '').slice(0, 160)}`)
  return token
}

async function fetchRows(token) {
  const res = await fetch(`${API_BASE}/api/admin/store-session/`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20_000),
  })
  if (!res.ok) throw new Error(`读取商店会话失败 HTTP ${res.status}`)
  const body = await res.json()
  const list = body?.data?.systems ?? body?.data ?? body?.systems ?? []
  return Array.isArray(list) ? list : []
}

function sendLark(text) {
  // 正文里带换行和中文，直接当参数会被 shell 拆碎；落成同目录文本再用 --text @file 传。
  const msgFile = path.join(path.dirname(STATE_FILE), 'store-alert-msg.txt')
  fs.mkdirSync(path.dirname(msgFile), { recursive: true })
  fs.writeFileSync(msgFile, text)
  const r = spawnSync(
    'lark-cli',
    ['im', '+messages-send', '--user-id', SELF_OPEN_ID, '--text', '@' + msgFile, '--format', 'json'],
    { cwd: process.cwd(), encoding: 'utf8', windowsHide: true, timeout: 60_000, shell: true },
  )
  const out = String(r.stdout || '')
  const ok = out.includes('"ok": true') || out.includes('"ok":true')
  if (!ok) throw new Error(`飞书发送失败：${(r.stderr || out).slice(0, 200)}`)
}

async function main() {
  const asJson = process.argv.includes('--json')
  const state = readJson(STATE_FILE) || { version: 1, providers: {} }
  if (!state.providers || typeof state.providers !== 'object') state.providers = {}
  const now = Date.now()
  const out = { ok: true, alerts: [], recovered: [], skipped: [] }

  const token = mintToken()
  const rows = await fetchRows(token)
  const byCode = new Map(rows.map((r) => [r?.providerCode, r]))

  for (const code of WATCH) {
    const row = byCode.get(code)
    if (!row) continue
    const label = row.label || code
    const down = row.healthStatus === 'down'
    const prev = state.providers[code] || {}
    if (down) {
      const due = !prev.alertedAtMs || now - prev.alertedAtMs > RENOTIFY_MS
      if (!due) {
        out.skipped.push(code)
        continue
      }
      const err = row.lastErrorMessage ? `：${row.lastErrorMessage}` : ''
      try {
        sendLark(`⚠️ 商店会话掉线\n${label} 已失效${err}\n云端会自动重试，但需要重新登录才能恢复。`)
        state.providers[code] = { alertedAtMs: now, down: true }
        out.alerts.push(code)
      } catch (e) {
        out.ok = false
        out.skipped.push(`${code}(发送失败:${String(e).slice(0, 80)})`)
      }
    } else if (prev.down) {
      try {
        sendLark(`✅ 商店会话已恢复\n${label} 已重新在线，云端继续自动续期。`)
        state.providers[code] = { down: false, recoveredAtMs: now }
        out.recovered.push(code)
      } catch (e) {
        out.ok = false
        out.skipped.push(`${code}(恢复通知失败:${String(e).slice(0, 80)})`)
      }
    }
  }

  writeJson(STATE_FILE, state)
  if (asJson) process.stdout.write(JSON.stringify(out) + '\n')
  else process.stdout.write(`告警 ${out.alerts.length}｜恢复 ${out.recovered.length}｜跳过 ${out.skipped.length}\n`)
}

main().catch((e) => {
  process.stdout.write(JSON.stringify({ ok: false, error: String(e).slice(0, 200) }) + '\n')
  process.exitCode = 1
})