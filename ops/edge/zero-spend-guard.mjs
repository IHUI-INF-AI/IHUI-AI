#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * zero-spend-guard.mjs — 腾讯云零扣费哨兵（2026-12-07 立）
 *
 * 只做两件事：
 * 1. 用最小权限子账号读账户余额；
 * 2. 发现欠费或余额比基线下降 0.01 元，就落告警文件并 exit 2（仅 --assert 档）。
 *
 * 它不能替腾讯云“在扣费前拦截”（腾讯云没有 0.01 元自动停机开关）；
 * 真正的硬闸是：没有 COS/CVM/CBS 权限的子账号 + 主账号密钥禁用。
 */
import crypto from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

const HERE = dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const ROOT = join(HERE, '..', '..')
const KEY_FILE = process.env.IHUI_ZERO_SPEND_KEY_FILE || 'D:\\DevEnv\\secrets\\ihui-zero-spend.env'
const STATE_DIR = join(ROOT, '.ihui-agent', 'state')
const STATE_FILE = join(STATE_DIR, 'zero-spend-state.json')
const ALERT_FILE = join(STATE_DIR, 'zero-spend-alert.json')

function loadCreds() {
  if (!existsSync(KEY_FILE)) throw new Error(`missing key file: ${KEY_FILE}`)
  const env = {}
  for (const raw of readFileSync(KEY_FILE, 'utf8').split(/\r?\n/)) {
    const m = raw.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (m) env[m[1]] = m[2]
  }
  const id = env.TENCENT_AUTOMATION_SECRET_ID
  const key = env.TENCENT_AUTOMATION_SECRET_KEY
  if (!id || !key) throw new Error('missing TENCENT_AUTOMATION_SECRET_ID/KEY')
  return { id, key }
}

const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex')
const hmac = (k, m) => crypto.createHmac('sha256', k).update(m, 'utf8').digest()

async function call(host, service, action, version, payload = {}, region = '') {
  const cred = loadCreds()
  const ts = Math.floor(Date.now() / 1000)
  const date = new Date(ts * 1000).toISOString().slice(0, 10)
  const body = JSON.stringify(payload)
  const ch = `content-type:application/json; charset=utf-8\nhost:${host}\nx-tc-action:${action.toLowerCase()}\n`
  const sh = 'content-type;host;x-tc-action'
  const cr = ['POST', '/', '', ch, sh, sha256(body)].join('\n')
  const scope = `${date}/${service}/tc3_request`
  const sts = ['TC3-HMAC-SHA256', String(ts), scope, sha256(cr)].join('\n')
  const k = hmac(hmac(hmac('TC3' + cred.key, date), service), 'tc3_request')
  const sig = hmac(k, sts).toString('hex')
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'X-TC-Action': action,
    'X-TC-Timestamp': String(ts),
    'X-TC-Version': version,
    Authorization: `TC3-HMAC-SHA256 Credential=${cred.id}/${scope}, SignedHeaders=${sh}, Signature=${sig}`,
  }
  if (region) headers['X-TC-Region'] = region
  const res = await fetch(`https://${host}`, {
    method: 'POST',
    headers,
    body,
    signal: AbortSignal.timeout(15000),
  })
  const json = await res.json().catch(() => ({}))
  if (!json.Response) throw new Error(`invalid response (${res.status})`)
  return json.Response
}

function readState() {
  try {
    return JSON.parse(readFileSync(STATE_FILE, 'utf8'))
  } catch {
    return null
  }
}

function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n', 'utf8')
}

async function main() {
  const args = new Set(process.argv.slice(2))
  const balance = await call('billing.tencentcloudapi.com', 'billing', 'DescribeAccountBalance', '2018-07-09')
  if (balance.Error) throw new Error(`balance: ${balance.Error.Code} ${balance.Error.Message}`)

  const owe = Number(balance.OweAmount || 0)
  const bal = Number(balance.Balance || 0)

  const prev = readState()
  // 2026-12-13：EO 已按零成本铁律永久退役，欠费 17 元是"已接受"的长期状态。
  // 口径：欠费但余额未继续下降 ⇒ debt-accepted（不发信、不判红）；
  //       余额比基线下降 ⇒ charged（真事件，照发）。
  const eoRetired = (() => {
    try { return Boolean(JSON.parse(readFileSync(join(HERE, 'eo-retired.json'), 'utf8')).retired) } catch { return false }
  })()
  // 余额上升 = 充值，重置基线；余额下降 = 扣费，按分计差。
  const baseline = args.has('--reset-baseline') || !prev || bal > Number(prev.balance) + 0.009
    ? bal
    : Number(prev.baseline ?? bal)
  const delta = Number((bal - baseline).toFixed(6))
  const charged = delta <= -0.009
  const status = charged
    ? 'charged'
    : owe > 0
      ? (eoRetired ? 'debt-accepted' : 'debt')
      : 'ok'
  const state = {
    checkedAt: new Date().toISOString(),
    uin: balance.Uin,
    balance: bal,
    owe,
    baseline,
    delta,
    status,
  }
  writeJson(STATE_FILE, state)

  if (status === 'debt' || status === 'charged') {
    writeJson(ALERT_FILE, {
      ...state,
      alert: status === 'debt'
        ? `腾讯云仍欠费 ${owe.toFixed(2)} 元`
        : `账户余额比基线下降 ${Math.abs(delta).toFixed(2)} 元（已发生扣费）`,
    })
    console.error(`ZERO-SPEND ${status}: owe=${owe} balance=${bal} baseline=${baseline} delta=${delta}`)
  } else {
    console.log(`ZERO-SPEND ${status}: owe=${owe} balance=${bal} baseline=${baseline} delta=${delta}`)
  }

  if (args.has('--status')) console.log(JSON.stringify(state, null, 2))
  if (args.has('--assert') && (status === 'debt' || status === 'charged')) process.exit(2)
}

main().catch((err) => {
  console.error(`ZERO-SPEND unjudged: ${err.message}`)
  process.exit(3)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
