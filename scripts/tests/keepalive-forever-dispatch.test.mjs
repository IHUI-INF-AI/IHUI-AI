// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 永久保活派发腿接线锁(2026-11-01 立,§22c:判据 import 生产端,测试内零复制)。
 *
 * 钉的是这一族的失效形态 —— 它们全是安静的:
 *  T1 未到窗口 ⇒ 一次都不派生(多派 = 多打一轮上游,而机主把「别把号打爆」当成硬约束);
 *  T2 器物不在位 ⇒ 只报「未探测」,不得写成跑过(§0.3);
 *  T3/T4 ok 与 alert ⇒ 都不 notify —— 邮件已由器物经唯一出口发过,守护再发就是同一故障两封信(§5e-3);
 *  T5 结论行取不到 ⇒ 必须 notify(这条腿是 api 进程外唯一的续期承载体,它哑了没人兜);
 *  T6 state=undetermined ⇒ 同上,且身份与 T5 不同(两件事两种修法);
 *  T7 上一轮未判定 ⇒ 冷却缩短到 1 小时(一次 Redis 抖动不能把保活停摆六小时);
 *  T8 节流台账必须先写后跑(自愈配额写在阻塞调用之后 ⇒ 计数恒 0、每周期重犯);
 *  T9 上一轮「结论行取不到」(no-result-line)同样只冷却 1 小时 —— 2026-11-05 实测:派发器
 *     ETIMEDOUT 落的正是这个名,原判据只认 undetermined,于是兜底续票空窗 4.4 小时;
 *  T10 反向牙:state=alert(号掉线,器物已自行喊过人)仍按 6 小时,压成 1 小时就是拿坏票撞上游。
 *  T11 临期窗口必须跟得上节拍(2026-11-13):T10 保留了 6h 节流,而器物原把窗口钉死 90min
 *     (按 1h 节拍算)⇒ 6h 档两轮之间必然跨过到期点,短寿命号(token 寿命 10h 的 codearts
 *     实测漏刷约 2h)。修法不动节流,只把窗口按本轮真实 window + 余量传给器物。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { mkScratch, rmScratch } from '../lib/scratch-dir.mjs'
import { __test__ as guardian } from '../git-guardian.mjs'

const { sweepKeepAliveForever } = guardian

const HOUR = 60 * 60 * 1000
const NOW = Date.parse('2026-11-01T00:00:00Z')

function harness(t, out = 'KEEPALIVE-RESULT state=ok registered=1 refreshed=0 refreshFailed=0 keepalive=1 heartbeat=1 alerts=0 mailed=0') {
  const dir = mkScratch('keepalive-dispatch')
  t.after(() => rmScratch(dir))
  const calls = []
  const logs = []
  const mails = []
  const opts = {
    now: NOW,
    tickFile: join(dir, 'tick.json'),
    ownerFile: join(dir, 'pool-refresh-owner.json'),
    logger: (m) => logs.push(String(m)),
    notify: (title, body, o) => mails.push({ title, body, dedupKey: o?.dedupKey ?? '' }),
    runner: () => {
      calls.push({ tickWritten: existsSync(join(dir, 'tick.json')) })
      return { ok: true, out, status: 0 }
    },
  }
  return { dir, calls, logs, mails, opts }
}

test('T1 未到节流窗口 ⇒ 一次都不派生', (t) => {
  const h = harness(t)
  sweepKeepAliveForever(h.opts)
  assert.equal(h.calls.length, 1, '首次应派发')
  // 2026-11-10:成功间隔由 6h 降到 1h(minimax access token 实测仅 ~4h 寿命),窗口随之 1h
  h.opts.now = NOW + 30 * 60 * 1000 // 半小时 < 1 小时窗口
  const r = sweepKeepAliveForever(h.opts)
  assert.equal(r.ran, false)
  assert.equal(h.calls.length, 1, '未到窗口不得再派生')
})

test('T2 器物在位 ⇒ 不会静默落在「不在位」档(派生路径按脚本自身位置推,没写歪)', (t) => {
  // 器物不在位那一档要真把 scripts/relay-account-keepalive.mjs 移走才走得到,
  // 而实现按 import.meta.url 定位 ⇒ 没有注入面。这里反向锁:文件在 ⇒ 必须真派发一次,
  // 若哪天路径写歪(比如误指向仓根),就会落进「不在位」返回 ran:false,本用例当场红。
  const h = harness(t)
  const r = sweepKeepAliveForever(h.opts)
  assert.equal(r.ran, true, 'scripts/relay-account-keepalive.mjs 在位 ⇒ 不该报「器物不在位」')
  assert.equal(h.calls.length, 1, '首次必派发')
  assert.equal(h.mails.length, 0)
  assert.ok(existsSync(join(h.dir, 'tick.json')))
})

test('T3 ok ⇒ 静默,既不 notify 也不冒红', (t) => {
  const h = harness(t)
  const r = sweepKeepAliveForever(h.opts)
  assert.equal(r.ok, true)
  assert.equal(r.state, 'ok')
  assert.equal(h.mails.length, 0, 'ok 不该喊人')
})

test('T4 alert ⇒ 邮件已由器物发过,守护不得重复投递(§5e-3)', (t) => {
  const h = harness(
    t,
    'KEEPALIVE-RESULT state=alert registered=1 refreshed=0 refreshFailed=1 keepalive=1 heartbeat=0 alerts=1 mailed=1',
  )
  const r = sweepKeepAliveForever(h.opts)
  assert.equal(r.ok, false)
  assert.equal(r.state, 'alert')
  assert.equal(h.mails.length, 0, '守护侧再发就是同一故障两封信')
  assert.ok(h.logs.some((l) => l.includes('不重复投递')), '日志要写明为什么不喊人')
})

test('T5 结论行取不到 ⇒ 必须到人(这条腿哑了没人兜)', (t) => {
  const h = harness(t, '{"ok":true,"sweep":{"refreshed":0}}\n没有结论行\n')
  const r = sweepKeepAliveForever(h.opts)
  assert.equal(r.state, 'no-result-line')
  assert.equal(h.mails.length, 1)
  assert.equal(h.mails[0].dedupKey, 'keepalive-forever;no-result-line')
})

test('T6 state=undetermined ⇒ 到人,且身份与「取不到结论行」不同', (t) => {
  const h = harness(
    t,
    'KEEPALIVE-RESULT state=undetermined registered=? refreshed=? refreshFailed=? keepalive=? heartbeat=? alerts=? mailed=?',
  )
  const r = sweepKeepAliveForever(h.opts)
  assert.equal(r.state, 'undetermined')
  assert.equal(h.mails.length, 1)
  assert.equal(h.mails[0].dedupKey, 'keepalive-forever;undetermined')
})

test('T7 上一轮未判定 ⇒ 冷却压到 1 小时(一次抖动不停摆六小时)', (t) => {
  const h = harness(
    t,
    'KEEPALIVE-RESULT state=undetermined registered=1 refreshed=? refreshFailed=? keepalive=? heartbeat=? alerts=0 mailed=0',
  )
  sweepKeepAliveForever(h.opts)
  assert.equal(h.calls.length, 1)
  h.mails.length = 0
  h.opts.now = NOW + 2 * HOUR
  const r = sweepKeepAliveForever(h.opts)
  assert.equal(r.ran, true, '未判定后 2 小时应当重试,而不是等满 6 小时')
  assert.equal(h.calls.length, 2)
})

test('T8 节流台账先写后跑(写在阻塞调用之后 = 计数恒 0)', (t) => {
  const h = harness(t)
  sweepKeepAliveForever(h.opts)
  assert.equal(h.calls.length, 1)
  assert.equal(h.calls[0].tickWritten, true, '派生那一刻台账必须已经落笔')
  const rec = JSON.parse(readFileSync(join(h.dir, 'tick.json'), 'utf8'))
  assert.equal(rec.attemptAt, new Date(NOW).toISOString())
})

test('T9 上一轮结论行取不到(no-result-line)⇒ 同样只冷却 1 小时(2026-11-05 实测事故型)', (t) => {
  // 派发器超时/输出被截时,器物交出的是「根本没有 KEEPALIVE-RESULT 这行」,落笔形态是
  // no-result-line,而不是器物自己报的 undetermined。原判据只认后者,于是这一格按 6 小时
  // 冷却:实测 07:13 哑一次,直到 13:13 才可能再试 —— 头注却写着"失败只冷却 1 小时"。
  const h = harness(t, '巡检完成: refreshed=0 keepalive=0 心跳=0')
  const first = sweepKeepAliveForever(h.opts)
  assert.equal(first.ran, true)
  assert.equal(first.state, 'no-result-line')
  assert.equal(
    h.mails[0]?.dedupKey,
    'keepalive-forever;no-result-line',
    '哑了这件事必须归守护喊人,且身份与 undetermined 不同',
  )
  h.mails.length = 0
  h.opts.now = NOW + 2 * HOUR
  const r = sweepKeepAliveForever(h.opts)
  assert.equal(r.ran, true, '结论行取不到后 2 小时就该重试,而不是等满 6 小时')
})

test('T10 alert 反向牙:号掉线仍按 6 小时,不许压成每小时撞一次上游', (t) => {
  const h = harness(
    t,
    'KEEPALIVE-RESULT state=alert registered=1 refreshed=0 refreshFailed=1 keepalive=1 heartbeat=0 alerts=1 mailed=1',
  )
  const first = sweepKeepAliveForever(h.opts)
  assert.equal(first.state, 'alert')
  h.opts.now = NOW + 2 * HOUR
  const early = sweepKeepAliveForever(h.opts)
  assert.equal(early.ran, false, 'alert 是「号掉线」不是「尺子哑」,压到 1 小时就是拿坏票撞鉴权点')
  h.opts.now = NOW + 7 * HOUR
  const late = sweepKeepAliveForever(h.opts)
  assert.equal(late.ran, true, '满 6 小时窗口仍要给下一次机会')
})

test('T11 临期窗口跟得上节拍:6h 档必须把 ahead 放大到 ≥6h(否则短寿命号漏刷)', (t) => {
  const dir = mkScratch('keepalive-ahead')
  t.after(() => rmScratch(dir))
  const seen = []
  const alertOut =
    'KEEPALIVE-RESULT state=alert registered=1 refreshed=1 refreshFailed=0 keepalive=1 heartbeat=0 alerts=1 mailed=1'
  let out = alertOut
  const opts = {
    now: NOW,
    tickFile: join(dir, 'tick.json'),
    ownerFile: join(dir, 'pool-refresh-owner.json'),
    logger: () => {},
    notify: () => {},
    runner: (ctx) => {
      seen.push(ctx)
      return { ok: true, out, status: 0 }
    },
  }
  // 第一轮:无台账 ⇒ 1h 窗口 ⇒ ahead 至少覆盖 1 小时、且远小于 6 小时
  sweepKeepAliveForever(opts)
  assert.equal(seen[0].windowMs, HOUR)
  assert.ok(seen[0].refreshAheadMs >= HOUR, `1h 节拍窗口不足(${seen[0].refreshAheadMs})`)
  assert.ok(seen[0].refreshAheadMs < 6 * HOUR, '1h 档不该无谓放大窗口(多刷好票)')
  // 上一轮 alert ⇒ 下一轮按 6h 节流,窗口必须跟着放大到覆盖整轮
  out = alertOut
  opts.now = NOW + 7 * HOUR
  const r = sweepKeepAliveForever(opts)
  assert.equal(r.ran, true)
  assert.equal(seen[1].windowMs, 6 * HOUR)
  assert.ok(
    seen[1].refreshAheadMs >= 6 * HOUR,
    `6h 节流下窗口仍小于节拍 ⇒ 到期点落在两轮之间(${seen[1].refreshAheadMs})`,
  )
})

test('T12 刷新所有权在生产 ⇒ 本机一次都不派发(两端同刷会互相顶掉 refresh token)', (t) => {
  const h = harness(t)
  writeFileSync(h.opts.ownerFile, JSON.stringify({ owner: 'production' }), 'utf8')
  const r = sweepKeepAliveForever(h.opts)
  assert.equal(r.ran, false)
  assert.equal(r.why, '刷新所有权在生产')
  assert.equal(h.calls.length, 0, '本机只读时不得再向上游换票')
  assert.ok(h.logs.some((l) => l.includes('刷新所有权在生产')), '日志要写明为什么停手')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
