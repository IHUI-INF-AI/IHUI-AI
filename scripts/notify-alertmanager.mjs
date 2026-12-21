#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * notify-alertmanager — 把一条告警推进本机 Alertmanager，由它按既有路由寄给人。
 *
 * 立因(2026-12-14):自治环的"连续降级"原先只写一份 jsonl 台账，而那东西只有人会主动
 * 去读。环最危险的失效不是报错，是**安静地不再交付** —— 每轮 exit 0、每轮留一条降级，
 * 直到某天要看代码才发现已经三天没上去过。通知必须走真的能到人的那条路。
 *
 * 为什么不自建邮件/短信：本机已有 Alertmanager(:9093) + 既有路由(`ALERT_EMAIL_TO`)，
 * 再造一套通知栈就是第二份真相，两边口径迟早不一致。这里只做"投递"，路由归 Alertmanager。
 *
 * 用法：
 *   node scripts/notify-alertmanager.mjs --name X --summary "…" [--description "…"]
 *        [--severity warning|critical] [--component autonomy-cycle] [--label k=v]…
 *        [--dry-run] [--json]
 *   node scripts/notify-alertmanager.mjs --self-test
 *
 * 退出码：0 投递成功（--dry-run 时=只构造不发送）；2 投递失败或参数不成立。
 */
import { readFileSync } from 'node:fs'
import { makeBoolCaseLogger } from './lib/selftest-registrant.mjs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** Alertmanager 地址：环境变量优先，其次项目 triage 配置（那份 12-09 起就是对的，别再假设它没配）。 */
export function resolveAlertmanagerUrl(env = process.env, root = ROOT) {
  const fromEnv = String(env.ALERTMANAGER_URL ?? '').trim()
  if (fromEnv) return fromEnv.replace(/\/+$/, '')
  try {
    const cfg = JSON.parse(readFileSync(join(root, 'scripts', 'data', 'auto-triage-config.json'), 'utf8'))
    const url = String(cfg?.grafanaAlerts?.url ?? '').trim()
    if (url) return url.replace(/\/+$/, '')
  } catch {
    /* 配置读不到就走下面的默认值，不在这里抛 */
  }
  return 'http://127.0.0.1:9093'
}

/** 构造 Alertmanager v2 的告警体（纯函数，便于自检）。 */
export function buildAlert({ name, summary, description, severity, component, labels }) {
  if (!name) throw new Error('缺 --name')
  if (!summary) throw new Error('缺 --summary')
  const labelMap = { alertname: name, severity: severity || 'warning' }
  if (component) labelMap.component = component
  for (const [k, v] of Object.entries(labels || {})) {
    if (k && v !== undefined && v !== null && String(v) !== '') labelMap[k] = String(v)
  }
  const alert = {
    labels: labelMap,
    annotations: { summary },
    // Alertmanager v2 的 generatorURL 按 URI 校验：相对路径会被 422 拒绝（"must be of type uri"）。
    generatorURL: 'https://www.aizhs.top/',
  }
  if (description) alert.annotations.description = description
  return alert
}

function parseArgs(argv) {
  const out = { labels: {} }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    const next = () => {
      const v = argv[i + 1]
      if (v === undefined || v.startsWith('--')) throw new Error(`${a} 缺值`)
      i += 1
      return v
    }
    if (a === '--name') out.name = next()
    else if (a === '--summary') out.summary = next()
    else if (a === '--description') out.description = next()
    else if (a === '--severity') out.severity = next()
    else if (a === '--component') out.component = next()
    else if (a === '--label') {
      const raw = next()
      const eq = raw.indexOf('=')
      if (eq <= 0) throw new Error(`--label 要 k=v 形状，收到 ${raw}`)
      out.labels[raw.slice(0, eq)] = raw.slice(eq + 1)
    } else if (a === '--dry-run') out.dryRun = true
    else if (a === '--json') out.json = true
    else if (a === '--self-test') out.selfTest = true
    else throw new Error(`不认识参数 ${a}`)
  }
  return out
}

async function send(url, alert, timeoutMs = 5000) {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), timeoutMs)
  try {
    const res = await fetch(`${url}/api/v2/alerts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([alert]),
      signal: ctl.signal,
    })
    return { ok: res.status >= 200 && res.status < 300, status: res.status }
  } catch (e) {
    return { ok: false, status: null, why: e?.name === 'AbortError' ? `timeout ${timeoutMs}ms` : String(e?.message ?? e) }
  } finally {
    clearTimeout(timer)
  }
}

function selfTest() {
  const cases = []
  const assert = makeBoolCaseLogger(cases)
  const a = buildAlert({ name: 'X', summary: 's', component: 'c', severity: 'critical', labels: { code: 'origin-behind', empty: '' } })
  assert('alertname 落在 labels', a.labels.alertname === 'X')
  assert('severity 透传', a.labels.severity === 'critical')
  assert('component 透传', a.labels.component === 'c')
  assert('自定义 label 透传', a.labels.code === 'origin-behind')
  assert('空值 label 被丢弃', !('empty' in a.labels))
  assert('summary 在 annotations', a.annotations.summary === 's')
  assert('generatorURL 是绝对 URI（否则 Alertmanager 422）', /^https?:\/\/\S+$/.test(a.generatorURL))
  assert('缺 name 抛错', (() => { try { buildAlert({ summary: 's' }); return false } catch { return true } })())
  assert('缺 summary 抛错', (() => { try { buildAlert({ name: 'X' }); return false } catch { return true } })())
  assert('默认地址读 env', resolveAlertmanagerUrl({ ALERTMANAGER_URL: 'http://127.0.0.1:9999/' }, ROOT) === 'http://127.0.0.1:9999')
  const cfgUrl = resolveAlertmanagerUrl({}, ROOT)
  assert('回退地址是 http 起点', /^https?:\/\//.test(cfgUrl))
  const bad = cases.filter((c) => !c.ok)
  console.log(`\nnotify-alertmanager self-test: ${bad.length ? `${bad.length} 红` : '全绿'} (${cases.length - bad.length}/${cases.length})`)
  return bad.length === 0 ? 0 : 1
}

async function main() {
  let args
  try {
    args = parseArgs(process.argv.slice(2))
  } catch (e) {
    console.error(`❌ ${e.message}`)
    return 2
  }
  if (args.selfTest) return selfTest()
  let alert
  try {
    alert = buildAlert(args)
  } catch (e) {
    console.error(`❌ ${e.message}`)
    return 2
  }
  const url = resolveAlertmanagerUrl()
  if (args.dryRun) {
    const out = { kind: 'notify-alertmanager/v1', dryRun: true, url, alert }
    console.log(args.json ? JSON.stringify(out, null, 2) : JSON.stringify(out))
    return 0
  }
  const r = await send(url, alert)
  const out = { kind: 'notify-alertmanager/v1', url, ok: r.ok, status: r.status, why: r.why ?? null }
  console.log(args.json ? JSON.stringify(out, null, 2) : `告警投递: ${r.ok ? '成功' : `失败(${r.why ?? r.status})`} ⇒ ${url}`)
  return r.ok ? 0 : 2
}

process.exitCode = await main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
