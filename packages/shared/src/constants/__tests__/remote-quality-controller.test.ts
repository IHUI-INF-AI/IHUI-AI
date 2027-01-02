// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  REMOTE_BITRATE_CONGESTION_HOLD_MS,
  REMOTE_BITRATE_EVAL_INTERVAL_MS,
  REMOTE_BITRATE_HIGH_JITTER_MS,
  REMOTE_BITRATE_HIGH_RTT_MS,
  REMOTE_BITRATE_LOW_RTT_MS,
  REMOTE_BITRATE_MIN_MBPS,
  REMOTE_BITRATE_RECOVERY_COOLDOWN_MS,
  REMOTE_BITRATE_WARMUP_MS,
  REMOTE_QUALITY_COOLDOWN_MS,
  REMOTE_QUALITY_PRESETS,
  REMOTE_RELAY_SAFE_BITRATE_MBPS,
  createRemoteBitrateState,
  createRemoteQualityState,
  evaluateRemoteBitrate,
  evaluateRemoteQuality,
  lockRemoteQuality,
  reduceRemoteBitrateNow,
  remoteEffectiveBitrateMbps,
} from '../remote-quality-controller'

describe('remote-quality-controller 自适应画质策略', () => {
  it('连续两个低帧窗口才降档，并进入 8 秒冷却', () => {
    let state = createRemoteQualityState('hd', 'hd')
    const low = { fps: 8, rttMs: 100 }
    let out = evaluateRemoteQuality(state, low, 1000)
    expect(out.action).toBe('none')
    state = out.state
    out = evaluateRemoteQuality(state, low, 2000)
    expect(out.action).toBe('down')
    expect(out.key).toBe('smooth')
    expect(out.state.lastSwitchAtMs).toBe(2000)
    state = out.state
    // 冷却期内即使继续低帧也不会再切（已经最低档）
    out = evaluateRemoteQuality(state, low, 3000)
    expect(out.action).toBe('none')
  })

  it('高 RTT 也判定为低质量，两个窗口后降档', () => {
    let state = createRemoteQualityState('uhd', 'uhd')
    state = evaluateRemoteQuality(state, { fps: 60, rttMs: 300 }, 1000).state
    const out = evaluateRemoteQuality(state, { fps: 60, rttMs: 280 }, 2000)
    expect(out.action).toBe('down')
    expect(out.key).toBe('hd')
  })

  it('连续三个健康窗口才升档，默认上限为 hd，冷却期内不升', () => {
    let state = createRemoteQualityState('smooth', 'hd')
    const good = { fps: 60, rttMs: 60 }
    state = evaluateRemoteQuality(state, good, 1000).state
    state = evaluateRemoteQuality(state, good, 2000).state
    const out = evaluateRemoteQuality(state, good, 3000)
    expect(out.action).toBe('up')
    expect(out.key).toBe('hd')
    // 已到 ceiling，继续健康也不再升档
    let next = out.state
    for (let t = 11000; t <= 15000; t += 1000) {
      const r = evaluateRemoteQuality(next, good, t)
      expect(r.action).toBe('none')
      next = r.state
    }
    expect(next.current).toBe('hd')
  })

  it('冷却期内不立即反向切换，手动锁定后所有自动评估失效', () => {
    let state = createRemoteQualityState('smooth', 'hd')
    for (const t of [1000, 2000, 3000])
      state = evaluateRemoteQuality(state, { fps: 60, rttMs: 50 }, t).state
    expect(state.current).toBe('hd')
    expect(state.lastSwitchAtMs).toBe(3000)
    // 刚升档后马上连续低帧：两个窗口内降档条件成立，但冷却未过 => 先不切
    state = evaluateRemoteQuality(state, { fps: 5, rttMs: 500 }, 4000).state
    const blocked = evaluateRemoteQuality(state, { fps: 5, rttMs: 500 }, 5000)
    expect(blocked.action).toBe('none')
    expect(blocked.state.current).toBe('hd')
    // 冷却结束后下一次仍满足条件就降档
    const allowed = evaluateRemoteQuality(
      blocked.state,
      { fps: 5, rttMs: 500 },
      3000 + REMOTE_QUALITY_COOLDOWN_MS,
    )
    expect(allowed.action).toBe('down')
    expect(allowed.key).toBe('smooth')
    const locked = lockRemoteQuality(createRemoteQualityState('smooth', 'hd'), 'hd')
    const lockedOut = evaluateRemoteQuality(locked, { fps: 1, rttMs: 900 }, 99999)
    expect(lockedOut.action).toBe('none')
    expect(lockedOut.key).toBe('hd')
  })

  it('非法采样不改变状态，中间态清空连续计数', () => {
    const state = createRemoteQualityState('smooth', 'hd')
    expect(evaluateRemoteQuality(state, { fps: Number.NaN }, 1000).action).toBe('none')
    let next = evaluateRemoteQuality(state, { fps: 8, rttMs: 50 }, 1000).state
    expect(next.lowStreak).toBe(1)
    next = evaluateRemoteQuality(next, { fps: 57, rttMs: 180 }, 2000).state
    expect(next.lowStreak).toBe(0)
    expect(next.highStreak).toBe(0)
  })

  it('60 帧基线：30fps 不再算健康，连续 40fps 会降档且锁定上限不反弹', () => {
    let state = createRemoteQualityState('smooth', 'hd')
    for (const t of [1000, 2000, 3000]) {
      const r = evaluateRemoteQuality(state, { fps: 30, rttMs: 50 }, t)
      expect(r.action).toBe('none')
      state = r.state
    }
    expect(state.current).toBe('smooth')

    let hd = createRemoteQualityState('hd', 'hd')
    let out = evaluateRemoteQuality(hd, { fps: 40, rttMs: 50 }, 1000)
    expect(out.action).toBe('none')
    hd = out.state
    out = evaluateRemoteQuality(hd, { fps: 40, rttMs: 50 }, 2000)
    expect(out.action).toBe('down')
    expect(out.key).toBe('smooth')
    expect(out.state.ceiling).toBe('smooth')

    // 冷却结束后即使持续 60 帧也不自动反弹回撑不住的高档位
    let lowered = out.state
    for (const t of [12000, 13000, 14000]) {
      const r = evaluateRemoteQuality(lowered, { fps: 60, rttMs: 50 }, t)
      expect(r.action).toBe('none')
      lowered = r.state
    }
    expect(lowered.current).toBe('smooth')
    // 手动选档仍可切回高清
    expect(lockRemoteQuality(lowered, 'hd').current).toBe('hd')
  })

  it('floor=uhd 时持续低帧与高 RTT 都不再自动降档，手动选档不受影响', () => {
    let state = createRemoteQualityState('uhd', 'uhd', false, 'uhd')
    for (const t of [1000, 2000, 3000, 4000]) {
      const out = evaluateRemoteQuality(state, { fps: 40, rttMs: 900 }, t)
      expect(out.action).toBe('none')
      expect(out.key).toBe('uhd')
      state = out.state
    }
    expect(state.current).toBe('uhd')
    expect(state.ceiling).toBe('uhd')
    expect(lockRemoteQuality(state, 'hd').current).toBe('hd')
  })
})

describe('remote-quality-controller 档内自适应码率', () => {
  it('连续三个低帧窗口才收缩码率，单次网络停顿不误降档，冷却期内不连续收缩', () => {
    let state = createRemoteBitrateState(8)
    let out = evaluateRemoteBitrate(state, { fps: 40 }, 1000)
    expect(out.action).toBe('none')
    out = evaluateRemoteBitrate(out.state, { fps: 40 }, 2000)
    expect(out.action).toBe('none')
    out = evaluateRemoteBitrate(out.state, { fps: 40 }, 3000)
    expect(out.action).toBe('down')
    expect(out.capMbps).toBe(5.76)
    expect(out.state.lastChangeAtMs).toBe(3000)
    // 冷却期内继续低帧不收缩
    state = out.state
    out = evaluateRemoteBitrate(state, { fps: 40 }, 4000)
    expect(out.action).toBe('none')
    expect(out.capMbps).toBe(5.76)
  })

  it('码率不会低于下限，且上限不超过档位起播码率', () => {
    let state = createRemoteBitrateState(3)
    let t = 0
    let lastDown = 0
    for (let i = 0; i < 40; i++) {
      t += 1000
      const out = evaluateRemoteBitrate(state, { fps: 20 }, t)
      if (out.action === 'down') lastDown = t
      state = out.state
      t = Math.max(t, lastDown + REMOTE_QUALITY_COOLDOWN_MS)
    }
    expect(state.capMbps).toBe(REMOTE_BITRATE_MIN_MBPS)
    expect(state.capMbps).toBeLessThanOrEqual(state.maxMbps)
  })

  it('恢复稳定后要连续四个健康窗口且过冷却期才逐级抬回，不超过原上限', () => {
    let state = evaluateRemoteBitrate(createRemoteBitrateState(8), { fps: 40 }, 1000).state
    state = evaluateRemoteBitrate(state, { fps: 40 }, 2000).state
    state = evaluateRemoteBitrate(state, { fps: 40 }, 2500).state
    expect(state.capMbps).toBe(5.76)
    // 冷却期内 60 帧不抬
    for (const t of [3000, 4000, 5000, 6000, 7000, 8000, 9000]) {
      const out = evaluateRemoteBitrate(state, { fps: 60 }, t)
      expect(out.action).toBe('none')
      state = out.state
    }
    state = { ...state, lowStreak: 0, highStreak: 0 }
    let t = 2500 + REMOTE_BITRATE_RECOVERY_COOLDOWN_MS
    let out = { action: 'none' as string, state, capMbps: state.capMbps }
    for (let i = 0; i < 4; i++) {
      out = evaluateRemoteBitrate(state, { fps: 60 }, t)
      state = out.state
      if (i < 3) expect(out.action).toBe('none')
      t += 1000
    }
    expect(out.action).toBe('up')
    expect(state.capMbps).toBe(7.2)
    expect(state.capMbps).toBeLessThanOrEqual(8)
  })

  it('非法 fps 不改变状态，中间帧率清空连续计数', () => {
    const state = createRemoteBitrateState(8)
    expect(evaluateRemoteBitrate(state, { fps: Number.NaN }, 1000).action).toBe('none')
    let next = evaluateRemoteBitrate(state, { fps: 30 }, 1000).state
    expect(next.lowStreak).toBe(1)
    next = evaluateRemoteBitrate(next, { fps: 55 }, 2000).state
    expect(next.lowStreak).toBe(0)
    expect(next.highStreak).toBe(0)
  })

  it('0 帧卡流也按连续低帧窗口降码率，不被当作非法样本忽略', () => {
    let out = evaluateRemoteBitrate(createRemoteBitrateState(8), { fps: 0 }, 1000)
    expect(out.action).toBe('none')
    expect(out.state.lowStreak).toBe(1)
    out = evaluateRemoteBitrate(out.state, { fps: 0 }, 2000)
    expect(out.action).toBe('none')
    expect(out.state.lowStreak).toBe(2)
    out = evaluateRemoteBitrate(out.state, { fps: 0 }, 3000)
    expect(out.action).toBe('down')
    expect(out.capMbps).toBe(5.76)
  })

  it('中继上报发送缓冲拥塞时不受预热与冷却阻挡，立即收一档且守住下限', () => {
    let out = reduceRemoteBitrateNow(createRemoteBitrateState(8), 1000)
    expect(out.action).toBe('down')
    expect(out.capMbps).toBe(5.76)
    // 冷却期内再次拥塞仍可继续立即收缩（网络持续顶不住时快速让出带宽）
    out = reduceRemoteBitrateNow(out.state, 2000)
    expect(out.action).toBe('down')
    expect(out.capMbps).toBe(4.15)
    let state = out.state
    let last = out
    for (let t = 3000; t < 20000; t += 1000) {
      last = reduceRemoteBitrateNow(state, t)
      state = last.state
      if (state.capMbps === REMOTE_BITRATE_MIN_MBPS) break
    }
    expect(state.capMbps).toBe(REMOTE_BITRATE_MIN_MBPS)
    expect(last.action).toBe('down')
    const floor = reduceRemoteBitrateNow(state, 30000)
    expect(floor.action).toBe('none')
    expect(floor.capMbps).toBe(REMOTE_BITRATE_MIN_MBPS)
    expect(floor.state.lastChangeAtMs).toBe(state.lastChangeAtMs)
  })

  it('平滑 RTT 持续超过高水位才降码率，迟滞带内既不降也不再抬', () => {
    let out = evaluateRemoteBitrate(
      createRemoteBitrateState(8),
      { fps: 60, rttMs: REMOTE_BITRATE_HIGH_RTT_MS, jitterMs: 5 },
      1000,
    )
    expect(out.action).toBe('none')
    out = evaluateRemoteBitrate(
      out.state,
      { fps: 60, rttMs: REMOTE_BITRATE_HIGH_RTT_MS, jitterMs: 5 },
      2000,
    )
    expect(out.action).toBe('none')
    out = evaluateRemoteBitrate(
      out.state,
      { fps: 60, rttMs: REMOTE_BITRATE_HIGH_RTT_MS, jitterMs: 5 },
      3000,
    )
    expect(out.action).toBe('down')
    expect(out.capMbps).toBe(5.76)
    expect(out.state.lastCongestionAtMs).toBe(3000)
    // 迟滞带中间值不触发降码率，也不会累计抬码率健康窗口。
    const mid = evaluateRemoteBitrate(
      out.state,
      { fps: 60, rttMs: (REMOTE_BITRATE_LOW_RTT_MS + REMOTE_BITRATE_HIGH_RTT_MS) / 2, jitterMs: 5 },
      4000,
    )
    expect(mid.action).toBe('none')
    expect(mid.state.highStreak).toBe(0)
  })

  it('抖动持续超阈值也降码率，拥塞后至少 45 秒观察窗内不抬回', () => {
    const jitter = REMOTE_BITRATE_HIGH_JITTER_MS
    let out = evaluateRemoteBitrate(
      createRemoteBitrateState(8),
      { fps: 60, rttMs: 40, jitterMs: jitter },
      1000,
    )
    out = evaluateRemoteBitrate(out.state, { fps: 60, rttMs: 40, jitterMs: jitter }, 2000)
    out = evaluateRemoteBitrate(out.state, { fps: 60, rttMs: 40, jitterMs: jitter }, 3000)
    expect(out.action).toBe('down')
    expect(out.capMbps).toBe(5.76)
    const holdEnd = 3000 + REMOTE_BITRATE_CONGESTION_HOLD_MS
    let state = out.state
    for (let t = 4000; t < holdEnd; t += 1000) {
      const hold = evaluateRemoteBitrate(state, { fps: 60, rttMs: 40, jitterMs: 5 }, t)
      expect(hold.action).toBe('none')
      state = hold.state
    }
    const afterHold = evaluateRemoteBitrate(state, { fps: 60, rttMs: 40, jitterMs: 5 }, holdEnd)
    expect(afterHold.action).toBe('up')
    expect(afterHold.capMbps).toBe(7.2)
  })

  it('RTT 高于低水位时即使帧率满 60 也不累计抬码率窗口', () => {
    let out = evaluateRemoteBitrate(
      createRemoteBitrateState(8),
      { fps: 60, rttMs: 95, jitterMs: 5 },
      1000,
    )
    out = evaluateRemoteBitrate(out.state, { fps: 60, rttMs: 95, jitterMs: 5 }, 2000)
    out = evaluateRemoteBitrate(out.state, { fps: 60, rttMs: 95, jitterMs: 5 }, 3000)
    expect(out.action).toBe('down')
    let state = out.state
    for (
      let t = 3000 + REMOTE_BITRATE_CONGESTION_HOLD_MS;
      t < 3000 + REMOTE_BITRATE_CONGESTION_HOLD_MS + 8000;
      t += 1000
    ) {
      const outMid = evaluateRemoteBitrate(state, { fps: 60, rttMs: 80, jitterMs: 5 }, t)
      expect(outMid.action).toBe('none')
      expect(outMid.state.highStreak).toBe(0)
      state = outMid.state
    }
    expect(state.capMbps).toBe(5.76)
  })

  it('预热窗口与评估节拍由共享层统一，Web 与 RN 不再各写一份', () => {
    expect(REMOTE_BITRATE_WARMUP_MS).toBe(10000)
    expect(REMOTE_BITRATE_EVAL_INTERVAL_MS).toBe(1000)
  })

  it('流畅档起播码率低于 1.5Mbps 下限时按档位值起播，不被强行抬高或继续下调', () => {
    const smooth = createRemoteBitrateState(REMOTE_QUALITY_PRESETS.smooth.bitrateMbps)
    expect(smooth.capMbps).toBe(1.2)
    expect(smooth.maxMbps).toBe(1.2)
    let out = evaluateRemoteBitrate(smooth, { fps: 0 }, 1000)
    expect(out.action).toBe('none')
    out = evaluateRemoteBitrate(out.state, { fps: 0 }, 2000)
    expect(out.action).toBe('none')
    expect(out.capMbps).toBe(1.2)
    const congested = reduceRemoteBitrateNow(smooth, 3000)
    expect(congested.action).toBe('none')
    expect(congested.capMbps).toBe(1.2)
  })

  it('中继链路封顶 5.5Mbps、P2P 直连才放开原画 30Mbps，且两端口径一致', () => {
    const origin = REMOTE_QUALITY_PRESETS.origin.bitrateMbps
    expect(REMOTE_RELAY_SAFE_BITRATE_MBPS).toBe(5.5)
    expect(remoteEffectiveBitrateMbps(origin, false)).toBe(5.5)
    expect(remoteEffectiveBitrateMbps(origin, true)).toBe(30)
    expect(remoteEffectiveBitrateMbps(REMOTE_QUALITY_PRESETS.uhd.bitrateMbps, true)).toBe(8)
    expect(remoteEffectiveBitrateMbps(REMOTE_QUALITY_PRESETS.hd.bitrateMbps, false)).toBe(3)
    expect(remoteEffectiveBitrateMbps(REMOTE_QUALITY_PRESETS.smooth.bitrateMbps, false)).toBe(1.2)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
