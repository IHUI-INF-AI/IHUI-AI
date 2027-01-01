// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const source = readFileSync(
  resolve(process.cwd(), 'plugins/templates/remotehost/android/RemotePreviewView.kt'),
  'utf8',
)
const screenSource = readFileSync(
  resolve(process.cwd(), '../../packages/app/src/features/remote-control/NativeRemoteControlScreen.tsx'),
  'utf8',
)

describe('原生远控公网中继卡流恢复', () => {
  it('短暂卡流先请求关键帧原地恢复，持续 10 秒才重连', () => {
    expect(source).toContain('STALL_KEYFRAME_AFTER_MS = 2500L')
    expect(source).toContain('STALL_RECONNECT_AFTER_MS = 10000L')
    expect(source).toContain('keyframe_req')
    expect(source).toContain('checkFrameStall(SystemClock.elapsedRealtime())')
    expect(source).not.toContain('STALL_TIMEOUT_MS')
  })

  it('输入队列按 4 秒突发缓冲，与 Web 端追帧能力一致', () => {
    expect(source).toContain('MAX_QUEUE_FRAMES = 240')
  })

  it('看门狗按解码上屏时间计时，收包正常但解码卡死也能恢复', () => {
    expect(source).toContain('@Volatile private var lastRenderedAt = 0L')
    expect(source).not.toContain('lastFrameReceivedAt')
    expect(source).toMatch(/val last = lastRenderedAt/)
    expect(source).toMatch(
      /fun onRendered\(\)\s*\{[\s\S]*?val now = SystemClock\.elapsedRealtime\(\)[\s\S]*?lastRenderedAt = now/,
    )
    // 收包线程不得刷新看门狗时间，否则解码线程卡死时会被误判为仍在出帧。
    const handleBinary = source.slice(
      source.indexOf('private fun handleBinary'),
      source.indexOf('private fun cueOverflowLocked'),
    )
    expect(handleBinary).not.toContain('lastRenderedAt')
    // 还没画面表面时不攒帧（回前台会清队列重新要关键帧），避免后台白耗流量和内存。
    expect(handleBinary).toContain('!surfaceReady')
  })

  it('画面表面重建时重置宽限，退到后台销毁表面时不空转重连', () => {
    const available = source.slice(
      source.indexOf('override fun onSurfaceTextureAvailable'),
      source.indexOf('override fun onSurfaceTextureDestroyed'),
    )
    expect(available).toContain('lastRenderedAt = now')
    expect(available).toContain('readyAtMs = now')
    expect(available).toContain('stallReported = false')
    expect(available).toContain('keyframe_req')

    const destroyed = source.slice(
      source.indexOf('override fun onSurfaceTextureDestroyed'),
      source.indexOf('// —— WebSocket 控制面 ——'),
    )
    expect(destroyed).toContain('lastRenderedAt = 0L')
    expect(destroyed).toContain('readyAtMs = 0L')
  })

  it('WebSocket 连上就开始等 ready 计时，被控端漏回 ready 时能超时重连', () => {
    const onOpen = source.slice(
      source.indexOf('override fun onOpen('),
      source.indexOf('override fun onMessage('),
    )
    expect(onOpen).toMatch(/readyAtMs = SystemClock\.elapsedRealtime\(\)/)
    expect(onOpen.indexOf('readyAtMs = SystemClock.elapsedRealtime()')).toBeLessThan(
      onOpen.indexOf('sendStart(webSocket)'),
    )
  })

  it('卡流 0 帧时保持 streaming 并让 ABR 把 0 帧当低帧窗口计数，而不是清空降码率统计', () => {
    const publishFps = source.slice(
      source.indexOf('fun publishFps'),
      source.indexOf('fun drain('),
    )
    expect(publishFps).toContain('emitFromAny("streaming", fps)')
    expect(publishFps).not.toContain('if (fps > 0) "streaming" else "waiting"')
    expect(screenSource).not.toContain('current.fps <= 0')
    expect(screenSource).toContain('if (current.state !== \'streaming\') return')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
