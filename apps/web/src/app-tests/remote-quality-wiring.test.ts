import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const remoteDir = path.resolve(__dirname, '../../app/(main)/remote')
const read = (rel: string) => fs.readFileSync(path.join(remoteDir, rel), 'utf8')

describe('Web 远程自适应画质接线锁', () => {
  it('远程页使用共享画质控制器并保留手动锁档', () => {
    const src = read('page.tsx')
    expect(src).toContain('createRemoteQualityState')
    expect(src).toContain('evaluateRemoteQuality')
    expect(src).toContain('lockRemoteQuality')
    expect(src).toContain("phase !== 'streaming' || document.hidden")
    expect(src).toContain('applyPreset(evaluated.key, false)')
    expect(src).toContain('applyPreset(key, true)')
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
    expect(read('use-remote-control-handler.ts')).toContain("hardwareAcceleration: 'prefer-hardware'")
    expect(read('use-remote-mse-decoder.ts')).toContain('desynchronized: true')
  })

  it('沉浸式黑色顶栏上的帧率/状态读数必须用浅色字，不能被浅色主题黑字吞掉', () => {
    const header = read('components/remote-header-bar.tsx')
    expect(header).toContain('bg-black/60 px-3 py-2 text-white')
    expect(header).toContain("? 'text-white/75 max-md:hidden'")
    expect(header).toContain("? 'text-white/75 font-[weight:inherit]")
  })
})
