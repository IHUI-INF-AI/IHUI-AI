#!/usr/bin/env node
/**
 * 公网直连入口(fast.aizhs.top:8443)外网可达性定时巡检（零成本）。
 *
 * 由计划任务 IHUI-PublicEdgeExternalWatch 每 10 分钟以 SYSTEM 静默运行（无窗口）。
 * 探点逻辑复用 scripts/ops/check-public-edge-external.mjs（同一份真相源，零复算）：
 *   - 国内 2 + 海外 1 个公共探点，分别走 IPv4 与 IPv6 访问 https://fast.aizhs.top:8443/api/health
 *   - 告警口径（遵守「生产告警只允许真实故障发信，禁止误报/错报/重复报」）：
 *       1) 双栈都成功=ok；一栈失败/两栈都失败=真实故障（degraded/unreachable）；探点服务自身
 *          失败=未判定，不计入失败连击、不发告警；
 *       2) 连续 2 次故障（约 20 分钟）才发一封告警信（经 scripts/notify-alertmanager.mjs
 *          投本机 Alertmanager 按既有路由寄出）；
 *       3) 同一次故障只发一封：恢复（两栈都可达）后才会重新武装；
 *       4) 告警正文带本机健康检查结果（127.0.0.1:8445），用来区分「本机服务挂了」还是
 *          「只有外网进不来(光猫/运营商/单栈链路)」。
 *
 * 用法：
 *   node scripts/ops/watch-public-edge-external.mjs               # 巡检一次（计划任务用的就是它）
 *   node scripts/ops/watch-public-edge-external.mjs --dry-run     # 只判定/写状态，告警调用加 --dry-run 不真发
 *   node scripts/ops/watch-public-edge-external.mjs --self-test   # 离线自检状态机（不联网）
 * 退出码：0 巡检已完成判定或未判定（含不可达——本脚本自己负责告警，不让调度健康巡检再重复报一次）；2 脚本自身异常。
 */
import process from 'node:process'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, appendFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { runDualStackProbe } from './check-public-edge-external.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..', '..')
const STATE_FILE = process.env.IHUI_EDGE_EXTERNAL_WATCH_STATE || join(ROOT, 'logs', 'public-edge-external-watch.state.json')
const LOG_FILE = join(ROOT, 'logs', 'public-edge-external-watch.log')
const LOCAL_HEALTH_URL = process.env.IHUI_EDGE_LOCAL_HEALTH_URL || 'http://127.0.0.1:8445/api/health'
const NOTIFY_SCRIPT = join(ROOT, 'scripts', 'notify-alertmanager.mjs')

const WATCH_ALERT_NAME = 'PublicEdgeExternalUnreachable'
const DEFAULT_THRESHOLD = 2
// 同一入口故障跨恢复反复抖动时，首报后 24h 内只提醒一次；真实恢复降级仍照常判，不丢判据。
const ALERT_COOLDOWN_MS = 24 * 3600 * 1000

/** 巡检用的探点位置：少而稳（2 国内 + 1 海外），够判断「外网是否可达」又不拖慢每轮。 */
const WATCH_LOCATIONS = [{ magic: 'China', limit: 2 }, { magic: 'World', limit: 1 }]

/**
 * 巡检状态机（纯函数，便于自检）：
 *   verdict: 'ok' | 'degraded' | 'unreachable' | 'undetermined'
 * 返回 { state, shouldAlert }。
 */
function nextWatchState(prev, verdict, nowMs, opts = {}) {
  const threshold = Number(opts.threshold || DEFAULT_THRESHOLD)
  const recoveryThreshold = Math.max(1, Number(opts.recoveryThreshold ?? 3))
  const cooldownMs = Number(opts.cooldownMs ?? ALERT_COOLDOWN_MS)
  const p = { failStreak: 0, okStreak: 0, alertedForIncident: false, ...(prev || {}) }
  const sinceLastAlert = nowMs - Number(p.lastAlertAtMs || 0)
  const nowIso = new Date(nowMs).toISOString()

  if (verdict === 'undetermined') {
    // 没判等于没判过：不计入失败连击，也不清掉既有连击
    return { state: { ...p, lastCheckAt: nowIso, lastVerdict: 'undetermined' }, shouldAlert: false }
  }
  if (verdict === 'ok') {
    // 恢复迟滞：一次可达探点不算恢复，必须连续 3 次（约 30 分钟）都可达才结束本次故障，
    // 防止「偶尔 1/3 探点成功→清零复位→下一次又失败」造成同一故障反复发信。
    const okStreak = Number(p.okStreak || 0) + 1
    const wasDown = Number(p.failStreak || 0) > 0 || p.alertedForIncident === true
    const recovered = wasDown && okStreak >= recoveryThreshold
    if (recovered) {
      return {
        state: {
          ...p,
          lastCheckAt: nowIso,
          lastVerdict: 'ok',
          failStreak: 0,
          okStreak: 0,
          alertedForIncident: false,
          lastOkAt: nowIso,
          lastRecoveredAt: nowIso,
        },
        shouldAlert: false,
        recovered: true,
      }
    }
    return {
      state: { ...p, lastCheckAt: nowIso, lastVerdict: 'ok', okStreak, lastOkAt: nowIso },
      shouldAlert: false,
      recovered: false,
    }
  }
  // verdict === 'unreachable' 或 'degraded'（任一栈真实不可达）
  // 同一类故障在 24 小时冷静期内只发一封：单栈偶发抖动恢复后很快再失败时不重复轰炸邮箱。
  const streak = Number(p.failStreak || 0) + 1
  const shouldAlert = streak >= threshold && p.alertedForIncident !== true && sinceLastAlert >= cooldownMs
  const st = { ...p, lastCheckAt: nowIso, lastVerdict: verdict, lastFailKind: verdict, failStreak: streak, okStreak: 0 }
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

function summarizeFamily(label, fam) {
  const p = fam?.probes || []
  const ok = p.filter((x) => x.status === 'finished' && Number(x.statusCode || 0) >= 200 && Number(x.statusCode || 0) < 500).length
  const sample = p.find((x) => !(x.status === 'finished' && Number(x.statusCode || 0) >= 200 && Number(x.statusCode || 0) < 500))
  return `${label} ${ok}/${p.length}${sample ? `(${sample.city}: ${sample.raw || sample.status})` : ''}`
}

function summarizeDetail(res) {
  if (res.error && res.verdict === 'undetermined') return res.error
  const parts = [
    summarizeFamily('IPv4', res.families?.[4]),
    summarizeFamily('IPv6', res.families?.[6]),
  ]
  return `${res.verdict}；${parts.join('；')}`
}

async function runOnce({ dryRun = false, nowMs = Date.now(), stateFile = STATE_FILE } = {}) {
  const prev = readState(stateFile)
  const res = await runDualStackProbe({ locations: WATCH_LOCATIONS })
  const { state, shouldAlert, recovered } = nextWatchState(prev, res.verdict, nowMs)
  state.lastDetail = res.error && res.verdict === 'undetermined' ? res.error : summarizeDetail(res)
  state.lastVerdict = res.verdict
  const measurementIds = [res.families?.[4]?.id, res.families?.[6]?.id].filter(Boolean)
  if (measurementIds.length) state.lastMeasurementIds = measurementIds

  if (shouldAlert) {
    const h = await localHealth()
    const kindLabel = state.lastFailKind === 'degraded' ? '双栈部分不可达（一栈故障）' : '外网不可达'
    const summary = `直连快线 fast.aizhs.top:8443 ${kindLabel}（连续 ${state.failStreak} 次外网探点失败）`
    const description =
      `外网探点: ${state.lastDetail}；本机健康检查 ${LOCAL_HEALTH_URL}: ${h}。` +
      ` 若本机正常而仅外网进不来：检查光猫 IPv4/IPv6 防火墙与端口转发(8443)、运营商链路或单栈地址同步是否异常；` +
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
    // 真正发信失败（如 Alertmanager 422/不可达）不能把本次故障标成“已告警”，否则整次故障静默丢信；
    // 清回未告警状态，下轮巡检继续重试，直到投递成功后才不再重复发送。
    if (state.notify.ok) state.lastAlertAtMs = nowMs
    if (!state.notify.ok) state.alertedForIncident = false
    logLine(`ALERT streak=${state.failStreak} verdict=${res.verdict} ${state.lastDetail} notifyOk=${state.notify.ok}${dryRun ? ' (dry-run)' : ''}`)
  } else if (res.verdict === 'unreachable' || res.verdict === 'degraded') {
    const inCooldown = Number(state.lastAlertAtMs || 0) > 0 && Date.now() - Number(state.lastAlertAtMs) < ALERT_COOLDOWN_MS
    logLine(`${res.verdict} streak=${state.failStreak} ${state.lastDetail} (${state.alertedForIncident ? '本故障已告警过，不重复发' : state.failStreak >= DEFAULT_THRESHOLD ? (inCooldown ? '距上次告警不足24小时，冷静期内不重复发' : '上次告警未投递成功，下轮重试') : '未到阈值'})`)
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
  // 5) 恢复迟滞：单次可达不算恢复，连续 3 次可达才清零并重新武装
  r = nextWatchState(r.state, 'ok', t0 + 2400000)
  assert(r.recovered === false && r.shouldAlert === false && r.state.alertedForIncident === true, '单次可达不算恢复')
  r = nextWatchState(r.state, 'ok', t0 + 2700000)
  r = nextWatchState(r.state, 'ok', t0 + 3000000)
  assert(r.recovered === true && r.state.failStreak === 0 && r.state.alertedForIncident === false, '连续三次可达才恢复清零')
  // 6) 下一次故障：再连败 2 次可以再告警（新故障新信）
  r = nextWatchState(r.state, 'unreachable', t0 + 3300000)
  assert(r.shouldAlert === false && r.state.failStreak === 1, '新故障第一次不告')
  r = nextWatchState(r.state, 'unreachable', t0 + 3600000)
  assert(r.shouldAlert === true, '新故障二连败再告警')
  // 7) 单次抖动（失败后单次可达）不告警且不误清故障，连续三次可达才恢复
  let q = nextWatchState({}, 'unreachable', t0)
  q = nextWatchState(q.state, 'ok', t0 + 600000)
  assert(q.recovered === false && q.shouldAlert === false && q.state.failStreak === 1, '单次抖动不清连击')
  q = nextWatchState(q.state, 'ok', t0 + 1200000)
  q = nextWatchState(q.state, 'ok', t0 + 1800000)
  assert(q.recovered === true && q.state.failStreak === 0, '连续三次可达才清零')
  // 8) 双栈部分降级（一栈真实不可达）：同样二连败才告警，连续三次可达才恢复清零
  let d = nextWatchState({}, 'degraded', t0)
  assert(d.shouldAlert === false && d.state.failStreak === 1 && d.state.lastFailKind === 'degraded', '单栈首次降级不告警')
  d = nextWatchState(d.state, 'degraded', t0 + 600000)
  assert(d.shouldAlert === true && d.state.failStreak === 2 && d.state.lastVerdict === 'degraded', '单栈二连败告警')
  d = nextWatchState(d.state, 'ok', t0 + 1200000)
  assert(d.recovered === false && d.state.alertedForIncident === true, '单栈单次可达仍按未恢复处理')
  d = nextWatchState(d.state, 'ok', t0 + 1500000)
  d = nextWatchState(d.state, 'ok', t0 + 1800000)
  assert(d.recovered === true && d.state.failStreak === 0 && d.state.alertedForIncident === false, '单栈连续三次可达才恢复清零')
  // 9) 24 小时冷静期内再次抖动恢复又失败：不重复发信，冷静期过后才重新允许告警
  const cd = { failStreak: 0, alertedForIncident: false, lastAlertAtMs: t0 }
  let c = nextWatchState(cd, 'degraded', t0 + 600000)
  c = nextWatchState(c.state, 'degraded', t0 + 1200000)
  assert(c.shouldAlert === false, '冷静期内二连败不重复告警')
  c = nextWatchState(c.state, 'degraded', t0 + 24 * 3600000 + 600000)
  assert(c.shouldAlert === true, '冷静期过后允许告警')
  console.log('watch-public-edge-external self-test: 全绿 (12/12)')
}

async function main() {
  if (process.argv.includes('--self-test')) {
    selfTest()
    process.exit(0)
  }
  const dryRun = process.argv.includes('--dry-run')
  const { res, state, shouldAlert } = await runOnce({ dryRun })
  console.log(
    `verdict=${res.verdict} ipv4=${res.v4Verdict || '-'} ipv6=${res.v6Verdict || '-'}${res.error ? ' error=' + res.error : ''} failStreak=${state.failStreak} alerted=${state.alertedForIncident}${shouldAlert ? (dryRun ? ' => 已触发告警(dry-run)' : ' => 已触发告警') : ''} detail=${state.lastDetail || ''}`,
  )
  // 巡检已完成：可达/降级/不可达由本脚本自己的状态机按口径告警，未判定=没判过不计故障；
  // 一律 exit 0，避免调度健康巡检把「正常判出降级」再当成一次任务失败重复告警。
  process.exit(0)
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main().catch((e) => {
    console.error('巡检自身异常:', String(e?.message || e).slice(0, 300))
    process.exit(2)
  })
}