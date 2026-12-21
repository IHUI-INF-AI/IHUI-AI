#!/usr/bin/env node
/**
 * 公网直连入口(fast.aizhs.top:8443)外网可达性定时巡检（零成本）。
 *
 * 由计划任务 IHUI-PublicEdgeExternalWatch 每 10 分钟以 SYSTEM 静默运行（无窗口）。
 * 探点逻辑复用 scripts/ops/check-public-edge-external.mjs（同一份真相源，零复算）：
 *   - 国内 2 + 海外 1 个公共探点访问 https://fast.aizhs.top:8443/api/health
 *   - 告警口径（遵守「生产告警只允许真实故障发信，禁止误报/错报/重复报」）：
 *       1) 只有「探点都跑完但全部失败」才算一次不可达；探点服务自身失败=未判定，
 *          不计入失败连击、不发告警；
 *       2) 连续 2 次不可达（约 20 分钟）才发一封告警信（经 scripts/notify-alertmanager.mjs
 *          投本机 Alertmanager 按既有路由寄出）；
 *       3) 同一次故障只发一封：恢复（出现一次可达）后才会重新武装；
 *       4) 告警正文带本机健康检查结果（127.0.0.1:8445），用来区分「本机服务挂了」还是
 *          「只有外网进不来(光猫/运营商)」。
 *
 * 用法：
 *   node scripts/ops/watch-public-edge-external.mjs               # 巡检一次（计划任务用的就是它）
 *   node scripts/ops/watch-public-edge-external.mjs --dry-run     # 只判定/写状态，告警调用加 --dry-run 不真发
 *   node scripts/ops/watch-public-edge-external.mjs --self-test   # 离线自检状态机（不联网）
 * 退出码：0 正常/可达或未判定；1 不可达（告警已按上面口径处理）；2 巡检自身异常。
 */
import process from 'node:process'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, appendFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { runExternalProbe } from './check-public-edge-external.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..', '..')
const STATE_FILE = process.env.IHUI_EDGE_EXTERNAL_WATCH_STATE || join(ROOT, 'logs', 'public-edge-external-watch.state.json')
const LOG_FILE = join(ROOT, 'logs', 'public-edge-external-watch.log')
const LOCAL_HEALTH_URL = process.env.IHUI_EDGE_LOCAL_HEALTH_URL || 'http://127.0.0.1:8445/api/health'
const NOTIFY_SCRIPT = join(ROOT, 'scripts', 'notify-alertmanager.mjs')

export const WATCH_ALERT_NAME = 'PublicEdgeExternalUnreachable'
export const DEFAULT_THRESHOLD = 2

/** 巡检用的探点位置：少而稳（2 国内 + 1 海外），够判断「外网是否可达」又不拖慢每轮。 */
export const WATCH_LOCATIONS = [{ magic: 'China', limit: 2 }, { magic: 'World', limit: 1 }]

/**
 * 巡检状态机（纯函数，便于自检）：
 *   verdict: 'ok' | 'unreachable' | 'undetermined'
 * 返回 { state, shouldAlert }。
 */
export function nextWatchState(prev, verdict, nowMs, opts = {}) {
  const threshold = Number(opts.threshold || DEFAULT_THRESHOLD)
  const p = { failStreak: 0, alertedForIncident: false, ...(prev || {}) }
  const nowIso = new Date(nowMs).toISOString()

  if (verdict === 'undetermined') {
    // 没判等于没判过：不计入失败连击，也不清掉既有连击
    return { state: { ...p, lastCheckAt: nowIso, lastVerdict: 'undetermined' }, shouldAlert: false }
  }
  if (verdict === 'ok') {
    const recovered = Number(p.failStreak || 0) > 0 || p.alertedForIncident === true
    return {
      state: {
        ...p,
        lastCheckAt: nowIso,
        lastVerdict: 'ok',
        failStreak: 0,
        alertedForIncident: false,
        lastOkAt: nowIso,
        ...(recovered ? { lastRecoveredAt: nowIso } : {}),
      },
      shouldAlert: false,
      recovered,
    }
  }
  // verdict === 'unreachable'
  const streak = Number(p.failStreak || 0) + 1
  const shouldAlert = streak >= threshold && p.alertedForIncident !== true
  const st = { ...p, lastCheckAt: nowIso, lastVerdict: 'unreachable', failStreak: streak }
  if (shouldAlert) st.alertedForIncident = true
  return { state: st, shouldAlert, recovered: false }
}

function readState(file) {
  try {
    if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    /* 读不到就按首次处理 */
  }
  return {}
}

function writeState(file, state) {
  mkdirSync(dirname(file), { recursive: true })
  const tmp = file + '.tmp'
  writeFileSync(tmp, JSON.stringify(state, null, 2) + '\n', 'utf8')
  renameSync(tmp, file)
}

function logLine(msg) {
  try {
    mkdirSync(dirname(LOG_FILE), { recursive: true })
    appendFileSync(LOG_FILE, `[${new Date().toISOString()}] ${msg}\n`, 'utf8')
  } catch {
    /* 写日志失败不影响巡检 */
  }
}

async function localHealth() {
  try {
    const res = await fetch(LOCAL_HEALTH_URL, { signal: AbortSignal.timeout(3000) })
    return `HTTP ${res.status}`
  } catch (e) {
    return '不可达(' + String(e?.message || e).slice(0, 60) + ')'
  }
}

function summarizeDetail(res) {
  const p = res.probes || []
  const ok = p.filter((x) => x.status === 'finished' && Number(x.statusCode || 0) >= 200 && Number(x.statusCode || 0) < 500).length
  const sample = p.find((x) => !(x.status === 'finished' && Number(x.statusCode || 0) >= 200 && Number(x.statusCode || 0) < 500))
  return `${ok}/${p.length} 探点成功${sample ? `；失败样例 ${sample.city}: ${sample.raw || sample.status}` : ''}`
}

export async function runOnce({ dryRun = false, nowMs = Date.now(), stateFile = STATE_FILE } = {}) {
  const prev = readState(stateFile)
  const res = await runExternalProbe({ locations: WATCH_LOCATIONS })
  const { state, shouldAlert, recovered } = nextWatchState(prev, res.verdict, nowMs)
  state.lastDetail = res.error || summarizeDetail(res)
  if (res.id) state.lastMeasurementId = res.id

  if (shouldAlert) {
    const h = await localHealth()
    const summary = `直连快线 fast.aizhs.top:8443 外网不可达（连续 ${state.failStreak} 次外网探点失败）`
    const description =
      `外网探点: ${state.lastDetail}；本机健康检查 ${LOCAL_HEALTH_URL}: ${h}。` +
      ` 若本机正常而仅外网进不来：检查光猫 IPv6 防火墙(Ipv6spi)是否被重置/运营商是否封了 TCP 8443；` +
      ` 复验命令 node scripts/ops/check-public-edge-external.mjs 。`
    state.notify = { at: new Date(nowMs).toISOString(), alertName: WATCH_ALERT_NAME, ok: false, dryRun }
    if (!existsSync(NOTIFY_SCRIPT)) {
      state.notify.error = '缺少 scripts/notify-alertmanager.mjs'
    } else {
      const args = [
        NOTIFY_SCRIPT,
        '--name', WATCH_ALERT_NAME,
        '--severity', 'critical',
        '--component', 'public-edge',
        '--summary', summary,
        '--description', description,
      ]
      if (dryRun) args.push('--dry-run')
      const r = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 25000 })
      state.notify.ok = r.status === 0
      state.notify.exitCode = r.status
      if (r.status !== 0) state.notify.error = String(r.stderr || r.stdout || '').slice(0, 200)
    }
    logLine(`ALERT streak=${state.failStreak} ${state.lastDetail} notifyOk=${state.notify.ok}${dryRun ? ' (dry-run)' : ''}`)
  } else if (res.verdict === 'unreachable') {
    logLine(`unreachable streak=${state.failStreak} ${state.lastDetail} (${state.alertedForIncident ? '本故障已告警过，不重复发' : '未到阈值'})`)
  } else if (recovered) {
    logLine(`RECOVERED 外网探点恢复可达（${state.lastDetail}）`)
  }

  writeState(stateFile, state)
  return { res, state, shouldAlert, recovered }
}

function selfTest() {
  const assert = (cond, msg) => {
    if (!cond) throw new Error('self-test 失败: ' + msg)
  }
  const t0 = Date.parse('2026-12-21T12:00:00Z')
  // 1) 第一次不可达：不到阈值，不告警
  let r = nextWatchState({}, 'unreachable', t0)
  assert(r.shouldAlert === false && r.state.failStreak === 1, '首败不告警且连击=1')
  // 2) 第二次连续不可达：告警且只此一次
  r = nextWatchState(r.state, 'unreachable', t0 + 600000)
  assert(r.shouldAlert === true && r.state.failStreak === 2 && r.state.alertedForIncident === true, '二连败告警')
  // 3) 第三次不可达：同一次故障不重复告警
  r = nextWatchState(r.state, 'unreachable', t0 + 1200000)
  assert(r.shouldAlert === false && r.state.failStreak === 3, '同故障不重发')
  // 4) 未判定：不清连击、不告警
  r = nextWatchState(r.state, 'undetermined', t0 + 1800000)
  assert(r.shouldAlert === false && r.state.failStreak === 3 && r.state.lastVerdict === 'undetermined', '未判定不改连击')
  // 5) 恢复：清零并重新武装
  r = nextWatchState(r.state, 'ok', t0 + 2400000)
  assert(r.recovered === true && r.state.failStreak === 0 && r.state.alertedForIncident === false, '恢复清零')
  // 6) 下一次故障：再连败 2 次可以再告警（新故障新信）
  r = nextWatchState(r.state, 'unreachable', t0 + 3000000)
  assert(r.shouldAlert === false && r.state.failStreak === 1, '新故障第一次不告')
  r = nextWatchState(r.state, 'unreachable', t0 + 3600000)
  assert(r.shouldAlert === true, '新故障二连败再告警')
  // 7) 单次抖动（失败后立刻恢复）不告警
  let q = nextWatchState({}, 'unreachable', t0)
  q = nextWatchState(q.state, 'ok', t0 + 600000)
  assert(q.recovered === true && q.shouldAlert === false && q.state.failStreak === 0, '单次抖动不告警')
  console.log('watch-public-edge-external self-test: 全绿 (7/7)')
}

async function main() {
  if (process.argv.includes('--self-test')) {
    selfTest()
    process.exit(0)
  }
  const dryRun = process.argv.includes('--dry-run')
  const { res, state, shouldAlert } = await runOnce({ dryRun })
  console.log(
    `verdict=${res.verdict}${res.error ? ' error=' + res.error : ''} failStreak=${state.failStreak} alerted=${state.alertedForIncident}${shouldAlert ? (dryRun ? ' => 已触发告警(dry-run)' : ' => 已触发告警') : ''} detail=${state.lastDetail || ''}`,
  )
  if (res.verdict === 'unreachable') process.exit(1)
  if (res.verdict === 'undetermined') process.exit(2)
  process.exit(0)
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main().catch((e) => {
    console.error('巡检自身异常:', String(e?.message || e).slice(0, 300))
    process.exit(2)
  })
}