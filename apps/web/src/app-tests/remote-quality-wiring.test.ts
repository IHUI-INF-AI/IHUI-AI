import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const remoteDir = path.resolve(__dirname, '../../app/(main)/remote')
const read = (rel: string) => fs.readFileSync(path.join(remoteDir, rel), 'utf8')
const repoRoot = path.resolve(__dirname, '../../../..')
const readRepo = (rel: string) => fs.readFileSync(path.join(repoRoot, rel), 'utf8')

describe('Web 远程自适应画质接线锁', () => {
  it('远程页使用共享画质控制器并保留手动锁档', () => {
    const src = read('page.tsx')
    expect(src).toContain('createRemoteQualityState')
    expect(src).toContain('evaluateRemoteQuality')
    expect(src).toContain('lockRemoteQuality')
    expect(src).toContain("if (phase !== 'streaming')")
    expect(src).toContain('if (document.hidden) return')
    expect(src).toContain('applyPreset(evaluated.key, false)')
    expect(src).toContain('applyPreset(key, true)')
  })

  it('Web 远程页接入共享同档 ABR，弱网在超清档内收放码率而不降清晰度', () => {
    const src = read('page.tsx')
    expect(src).toContain('createRemoteBitrateState')
    expect(src).toContain('evaluateRemoteBitrate')
    expect(src).toContain('REMOTE_BITRATE_WARMUP_MS')
    expect(src).toContain('REMOTE_BITRATE_EVAL_INTERVAL_MS')
    expect(src).toContain('applyBitrateCap(evaluated.capMbps)')
    expect(src).toContain("createRemoteQualityState('uhd', 'uhd', false, 'uhd')")
  })

  it('同档调码率命中被控端原地换编码器契约，不拆采集管线', () => {
    const page = read('page.tsx')
    const host = readRepo('apps/desktop/remote-host/host.py')
    expect(page).toContain('sendStart(true, true)')
    expect(host).toContain('def request_bitrate(self, bitrate_mbps: float)')
    expect(host).toContain('bitrate_only = (')
    expect(host).toContain('cur_pipe.request_bitrate(req_bitrate)')
    expect(host).toContain('原地换编码器不重建采集管线')
  })

  it('viewer_congested 进入控制消息分发并触发共享即时降码率', () => {
    const src = read('page.tsx')
    const handler = read('use-remote-control-handler.ts')
    expect(src).toContain('reduceRemoteBitrateNow')
    expect(src).toContain('onViewerCongested: reduceBitrateNow')
    expect(handler).toContain('onViewerCongested: () => void')
    expect(handler).toContain("kind === 'viewer_congested'")
    expect(handler).toContain('onViewerCongested()')
  })

  it('中继码率按共享安全档 8Mbps 封顶，仅 P2P 直连放开原画 30Mbps', () => {
    const page = read('page.tsx')
    const signaling = read('use-remote-p2p-signaling.ts')
    expect(page).toContain('remoteEffectiveBitrateMbps')
    expect(page).toContain("next === 'p2p'")
    expect(page).toContain('qualityPresetMaxRef')
    expect(signaling).toContain('remoteEffectiveBitrateMbps')
    expect(signaling).toContain(
      "bitrateMbps: remoteEffectiveBitrateMbps(q.bitrateMbps, linkRef.current === 'p2p')",
    )
    expect(signaling).toContain("direct: linkRef.current === 'p2p'")
  })

  it('四档画质仍复用既有预设单一真相源', () => {
    const src = read('page.tsx')
    expect(src).toContain('QUALITY_PRESETS[key]')
    expect(src).not.toContain('bitrateMbps: 3,')
  })

  it('帧率/码率按真实墙钟耗时归一化，避免定时器延迟误报并误触发降档', () => {
    const src = read('page.tsx')
    expect(src).toContain('lastStatsTickAtRef')
    expect(src).toContain('(nowTick - prevTick) / 1000')
    expect(src).toContain('framesRef.current / elapsedSec')
    expect(src).toContain('/ 1000 / elapsedSec')
  })

  it('60 帧基线：解码队列容忍公网突发，优先硬解并降低画布合成延迟', () => {
    const receiver = read('use-remote-video-receiver.ts')
    expect(receiver).toContain('DECODE_QUEUE_MAX = 240')
    expect(receiver).toContain('DECODE_QUEUE_RESUME = 60')
    expect(receiver).not.toContain('DECODE_QUEUE_MAX = 30')
    expect(receiver).not.toContain('decoder.decodeQueueSize > 8')
    expect(read('use-remote-control-handler.ts')).toContain(
      "hardwareAcceleration: 'prefer-hardware'",
    )
    expect(read('use-remote-mse-decoder.ts')).toContain('desynchronized: true')
  })

  it('沉浸式黑色顶栏上的帧率/状态读数必须用浅色字，不能被浅色主题黑字吞掉', () => {
    const header = read('components/remote-header-bar.tsx')
    expect(header).toContain('bg-[#0b0e14] px-3 py-2 text-white')
    expect(header).toContain('text-white/75 max-md:text-label max-md:text-white/75')
    expect(header).toContain('text-label tabular-nums text-white/80 xl:hidden')
  })
})
