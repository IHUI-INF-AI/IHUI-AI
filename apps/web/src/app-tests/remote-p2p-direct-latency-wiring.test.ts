import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const remoteDir = path.resolve(__dirname, '../../app/(main)/remote')
const read = (rel: string) => fs.readFileSync(path.join(remoteDir, rel), 'utf8')

describe('远程控制 P2P 直连真实延迟接线锁', () => {
  it('P2P 数据通道用往返探针测量真实直连延迟', () => {
    const src = read('use-remote-p2p-signaling.ts')
    expect(src).toContain("type: '__rtt_ping'")
    expect(src).toContain("msg.type === '__rtt_pong'")
    expect(src).toContain('setInterval(probeRtt, 1000)')
    expect(src).toContain('rttSamples')
    expect(src).toContain('setLatency')
  })

  it('同网段快连优先不带 STUN，超时再回退国内可达 STUN 公网打洞', () => {
    const src = read('use-remote-p2p-signaling.ts')
    expect(src).toContain('runAttempt(true)')
    expect(src).toContain('iceServers: fastLan')
    expect(src).toContain('fast: true')
    expect(src).toContain("type: 'p2p_offer'")
    expect(src).toContain('}, 1200)')
    expect(src).toContain('upgradeToWan()')
    expect(src).toContain('stun:stun.chat.bilibili.com:3478')
    expect(src).not.toContain('stun.cloudflare.com')
    expect(src).not.toContain('stun.l.google.com')
    expect(src).toContain('fastLan ? 120 : 1500')
    const host = fs.readFileSync(
      path.resolve(__dirname, '../../../desktop/remote-host/host.py'),
      'utf8',
    )
    expect(host).toContain('p2p_stun_urls(fast_lan)')
    expect(host).toContain('asyncio.to_thread(p2p_stun_urls, fast_lan)')
    expect(host).toContain('event.get("fast")')
    expect(host).toContain('https://dns.alidns.com/resolve?name=')
    expect(host).not.toContain('stun.cloudflare.com')
    expect(host).toContain('198.18.0.0/15')
    expect(host).toContain('stun-route-warm')
  })

  it('直连接管后中继心跳的 pong 不覆盖真实直连延迟', () => {
    const handler = read('use-remote-control-handler.ts')
    expect(handler).toContain("if (linkRef.current === 'p2p') return")
    const page = read('page.tsx')
    expect(page).toContain('linkRef,')
    expect(page).toContain('setLatency,')
  })

  it('同网段快连就绪时只按直连高码率启动一条管线，不再先起 8Mbps 再拆掉重建', () => {
    const handler = read('use-remote-control-handler.ts')
    expect(handler).toContain('relayStartTimerRef')
    expect(handler).toContain('}, 500)')
    expect(handler).toContain('startSession()')
    expect(handler).toContain("if (linkRef.current !== 'trying') sendStart()")
    const host = fs.readFileSync(
      path.resolve(__dirname, '../../../desktop/remote-host/host.py'),
      'utf8',
    )
    expect(host).toContain('def pipeline_direct_cap_active')
    expect(host).toContain('or req_bitrate <= RELAY_SAFE_BITRATE_MBPS')
  })

  it('P2P 视频分片接收走零拷贝，不在每个 4KB 分片上额外复制一次', () => {
    const receiver = read('use-remote-video-receiver.ts')
    expect(receiver).toContain('new Uint8Array(buffer, 8)')
    expect(receiver).not.toContain('new Uint8Array(buffer.slice(8))')
  })

  it('AVCC 帧内刷新后新旧解码器都按需请求关键帧，P2P 走 input 通道、回退走 WS', () => {
    const receiver = read('use-remote-video-receiver.ts')
    expect(receiver).toContain("type: '__keyframe_req'")
    expect(receiver).toContain("type: 'keyframe_req'")
    expect(receiver).toContain('lastDecoderRef.current !== decoder')
    expect(receiver).toContain('requestKeyframe()')
    const host = fs.readFileSync(
      path.resolve(__dirname, '../../../desktop/remote-host/host.py'),
      'utf8',
    )
    expect(host).toContain('"intra-refresh": "1"')
    expect(host).toContain('"forced-idr": "1"')
    expect(host).toContain('event.get("keyframeReq")')
    expect(host).toContain('keyframe_request=want_keyframe_req')
    expect(host).toContain('def request_keyframe')
    expect(host).toContain('self._consume_keyframe_request(vf)')
    expect(host).toContain('event.get("type") == "__keyframe_req"')
    expect(host).toContain('kind == "keyframe_req"')
    // 老控制端没有关键帧请求能力时被控端保留周期 IDR，新控制端才声明 keyframeReq 启用帧内刷新。
    const signaling = read('use-remote-p2p-signaling.ts')
    expect(signaling).toContain('{ keyframeReq: true }')
    expect(signaling).not.toContain("transportRef.current === 'fmp4' ? { keyframeReq: true }")
  })

  it('直连首次失败或偶发断开后自动退避重打洞，不永久滞留在低帧率 WS 单通道中继', () => {
    const src = read('use-remote-p2p-signaling.ts')
    expect(src).toContain('scheduleP2PRetry')
    // 不能只在曾直连成功后才重试：首次打洞失败也要 2s→4s→8s→15s 自动重试。
    expect(src).not.toContain('hasDirectConnectedRef')
    expect(src).toContain('noteDirectConnected()')
    expect(src).toContain('p2pRetryDelayRef.current = Math.min(delay * 2, 15000)')
    expect(src).toContain("if (linkRef.current !== 'relay') return")
    expect(src).toContain('startP2PRef.current()')
    // 回落前先排重试，再判断 pc 归属：假死看门狗先清空 p2pRef 也必须能恢复打洞。
    expect(src).toMatch(/scheduleP2PRetry\(\)\s+if \(p2pRef\.current\?\.pc !== pc\) return/)
  })

  it('HUD 收到过首帧后即使帧率掉到 0 也保留文字，不整段消失只剩图标', () => {
    const bar = read('components/remote-header-bar.tsx')
    expect(bar).toContain("phase === 'streaming' && stats.width > 0")
    expect(bar).not.toContain('stats.width > 0 && stats.fps > 0')
  })

  it('重复 ready 同一配置不重建解码器且不重置冻屏看门狗基准，真冻死 8 秒后仍会整条重连', () => {
    const handler = read('use-remote-control-handler.ts')
    expect(handler).not.toMatch(
      /if \(kind === 'ready'\) \{\s*lastFrameAtRef\.current = Date\.now\(\)/,
    )
    // 只有真正重建解码管线（fMP4 或新解码器）的两个分支才刷新 lastFrameAtRef。
    expect((handler.match(/lastFrameAtRef\.current = Date\.now\(\)/g) ?? []).length).toBe(2)
  })

  it('重复 ready 同配置不重建解码器，冻屏补发 start 有节流，避免自锁等关键帧', () => {
    const handler = read('use-remote-control-handler.ts')
    expect(handler).toContain('decoderConfigRef')
    expect(handler).toContain("existingDecoder.state === 'configured'")
    expect(handler).toContain('decoderConfigRef.current === decoderConfig')
    const page = read('page.tsx')
    expect(page).toContain('lastFrozenRestartAtRef')
    expect(page).toContain('now - lastFrozenRestartAtRef.current > 4000')
    expect(page).toContain("linkRef.current !== 'p2p'")
    // 解码追帧突发可能超过 60 帧，HUD 按目标帧率封顶显示。
    expect(page).toContain('Math.min(targetFps, Math.round(medianFps))')
  })

  it('公网打洞长时间停在 connecting 有超时回落，link 状态不会永久卡在 trying', () => {
    const src = read('use-remote-p2p-signaling.ts')
    expect(src).toContain('connectTimer')
    expect(src).toContain('clearConnectTimer()')
    expect(src).toContain('}, 6000)')
    expect(src).toContain('if (!settled && !everConnected) fallback()')
  })

  it('fMP4 MSE 实时播放目标缓冲压到 60 毫秒，降低手机端显示延迟', () => {
    const mse = read('use-remote-mse-decoder.ts')
    expect(mse).toContain('> 0.14')
    expect(mse).toContain('end - 0.06')
    expect(mse).not.toContain('end - 0.15')
  })
})
