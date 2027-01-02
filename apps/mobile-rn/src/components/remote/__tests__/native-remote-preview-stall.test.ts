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
const p2pSource = readFileSync(
  resolve(process.cwd(), 'plugins/templates/remotehost/android/RemoteP2P.kt'),
  'utf8',
)
const screenSource = readFileSync(
  resolve(
    process.cwd(),
    '../../packages/app/src/features/remote-control/NativeRemoteControlScreen.tsx',
  ),
  'utf8',
)
const hudSource = readFileSync(
  resolve(process.cwd(), 'src/components/remote/NativeRemoteControlHud.tsx'),
  'utf8',
)
const previewSource = readFileSync(
  resolve(process.cwd(), 'src/components/remote/RemotePreview.tsx'),
  'utf8',
)
const shellScreenSource = readFileSync(
  resolve(process.cwd(), 'src/screens/NativeRemoteControlScreen.tsx'),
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
    // 等关键帧/无表面等丢弃路径必须在整帧拷贝前返回；正常帧也只拷贝一次，负载偏移记在 Frame.offset。
    expect(handleBinary).not.toContain('copyOfRange(9')
    expect(handleBinary).toContain('Frame(bytes.toByteArray(), 9, key, nextPtsUs)')
    expect(source).toContain('toAnnexB(f.payload, f.offset, f.key, csd)')
  })

  it('ABR 重建管线/画面表面重建后重置出流状态，首帧立即上报 streaming', () => {
    const recreate = source.slice(
      source.indexOf('if (newSps != null && newPps != null)'),
      source.indexOf('val c = codec'),
    )
    expect(recreate).toContain('streaming = false')
    expect(recreate).toContain('framesInWindow = 0')
    expect(recreate).toContain('windowStart = SystemClock.elapsedRealtime()')
  })

  it('取新票据前旧连接已拆掉，状态必须回到 connecting 且帧率清零，旧流不驱动 ABR', () => {
    const requestTicket = screenSource.slice(
      screenSource.indexOf('const requestTicket = useCallback'),
      screenSource.indexOf('// 票据获取 + 重连'),
    )
    expect(requestTicket).toContain('streamingSinceRef.current = 0')
    expect(requestTicket).toContain("state: 'connecting'")
    expect(requestTicket).toContain('fps: 0')
    expect(requestTicket).not.toContain("prev.state === 'streaming' ? prev.state : 'connecting'")
  })

  it('连续两次连接失败/首帧超时也按 0 帧计入 ABR 降码率，避免弱网起播固定码率死循环', () => {
    const failed = screenSource.slice(
      screenSource.indexOf('const evaluateFailedAttempt'),
      screenSource.indexOf('const scheduleRetry'),
    )
    expect(failed).toContain(
      'evaluateRemoteBitrate(bitrateStateRef.current, { fps: 0 }, Date.now())',
    )
    expect(failed).toContain('setBitrateMbps(evaluated.capMbps)')
    const onStats = screenSource.slice(
      screenSource.indexOf('const onStats = useCallback'),
      screenSource.indexOf('// ABR 独立按 1 秒采样'),
    )
    expect(onStats.indexOf('evaluateFailedAttempt()')).toBeGreaterThan(-1)
    expect(onStats.indexOf('evaluateFailedAttempt()')).toBeLessThan(
      onStats.indexOf('scheduleRetry()'),
    )
    // 同一次故障的多条 error 不能重复计 ABR 失败样本（重连定时器已在时只保留首条）。
    expect(onStats).toContain('if (!retryTimerRef.current)')
    // 错误后画面若在被控端晚到恢复，进入 streaming 必须撤销待执行的重连定时器，不能拆掉已恢复的好流。
    const streamingBranch = onStats.slice(
      onStats.indexOf("if (next.state === 'streaming')"),
      onStats.indexOf('} else {', onStats.indexOf("if (next.state === 'streaming')")),
    )
    expect(streamingBranch).toContain('clearTimeout(retryTimerRef.current)')
    expect(streamingBranch).toContain('retryTimerRef.current = null')
  })

  it('画面表面重建时重置宽限，退到后台销毁表面时不空转重连', () => {
    const available = source.slice(
      source.indexOf('private fun activateSurface'),
      source.indexOf('private fun deactivateSurface'),
    )
    expect(available).toContain('lastRenderedAt = now')
    expect(available).toContain('readyAtMs = now')
    expect(available).toContain('stallReported = false')
    expect(available).toContain('requestKeyframeFromAnyThread(0L)')
    // 已断线/失败（ws 为空）时重建画面表面必须保留 error 状态，不能把旧解码线程的 streaming(0) 放出去取消重连。
    expect(available).toContain('if (connected)')
    expect(available).toContain('streamErrored = false')

    const destroyed = source.slice(
      source.indexOf('private fun deactivateSurface'),
      source.indexOf('// —— WebSocket 控制面 ——'),
    )
    expect(destroyed).toContain('lastRenderedAt = 0L')
    expect(destroyed).toContain('readyAtMs = 0L')
    // 旧 Surface 不在主线程直接 release：先交给解码线程停掉 MediaCodec，再释放，避免释放后仍被解码器使用。
    expect(destroyed).not.toContain('surface?.release()')
    expect(destroyed).toContain('staleSurfaces.add(old)')
    expect(destroyed).toContain('releaseNow?.release()')
    expect(source).toContain('releaseForNoSurface = true')
    expect(source).toContain('old?.let { releaseCodec(it) }')
    expect(source).toContain('releaseStaleSurfaces()')
  })

  it('全屏原生远控切 SurfaceView 硬件合成，列表预览保留 TextureView，旧表面回调晚到不覆盖新表面', () => {
    expect(source).toContain('private val surfaceView = SurfaceView(reactCtx)')
    expect(source).toContain('SurfaceHolder.Callback')
    expect(source).toContain('usingSurfaceView = value')
    expect(source).toContain('override fun surfaceCreated(holder: SurfaceHolder)')
    expect(source).toContain('override fun surfaceDestroyed(holder: SurfaceHolder)')
    // 旧 TextureView/离开全屏后的旧 SurfaceView 回调晚到，必须按 expected 身份守卫，不能把新表面清空或提前释放
    expect(source).toContain('if (expected == null || surface !== expected) return')
    expect(source).toContain('if (usingSurfaceView) {')
    expect(source).toContain('surfaceView.holder.setFormat(PixelFormat.OPAQUE)')
  })

  it('WebSocket 握手被弱网黑洞时 12 秒看门狗报错，不会永久停在正在连接', () => {
    expect(source).toContain('CONNECT_TIMEOUT_MS = 12000L')
    const tick = source.slice(
      source.indexOf('private val connectTimeoutTick'),
      source.indexOf('override fun onAttachedToWindow'),
    )
    expect(tick).toContain('preview websocket connect timeout')
    expect(tick).toContain('disconnect(false)')
    expect(tick).toContain('dead?.cancel()')
    expect(tick).toContain('emitFromAny("error", 0)')
    const connect = source.slice(
      source.indexOf('private fun connect()'),
      source.indexOf('private fun disconnect('),
    )
    expect(connect).toContain('main.postDelayed(connectTimeoutTick, CONNECT_TIMEOUT_MS)')
    const destroy = source.slice(
      source.indexOf('private fun disconnect('),
      source.indexOf('private fun sendStart'),
    )
    expect(destroy).toContain('main.removeCallbacks(connectTimeoutTick)')
    expect(destroy).toContain('wsOpened = false')
    expect(destroy).toContain('private fun disconnect(sendStop: Boolean)')
  })

  it('WebSocket 连上就开始等 ready 计时，冷启动宽限 45 秒，ready 后首帧超时 12 秒', () => {
    expect(source).toContain('READY_TIMEOUT_MS = 45000L')
    expect(source).toContain('FIRST_FRAME_TIMEOUT_MS = 12000L')
    const onOpen = source.slice(
      source.indexOf('override fun onOpen('),
      source.indexOf('override fun onMessage('),
    )
    expect(onOpen).toMatch(/readyAtMs = SystemClock\.elapsedRealtime\(\)/)
    expect(onOpen.indexOf('readyAtMs = SystemClock.elapsedRealtime()')).toBeLessThan(
      onOpen.indexOf('sendStart(webSocket, true)'),
    )
    // 重连时必须带 rebuild=true：房间 15 秒宽限里残留的旧码率/Web 高码率管线才会被重建为新码率。
    expect(onOpen).not.toContain('sendStart(webSocket)\n')
  })

  it('等关键帧期间非关键帧到达时主动补要 IDR，重连不干等周期关键帧', () => {
    const binary = source.slice(
      source.indexOf('private fun handleBinary'),
      source.indexOf('private fun cueOverflowLocked'),
    )
    expect(binary).toContain('wantKeyframe = true')
    expect(binary).toContain('requestKeyframeFromAnyThread(WAIT_KEYFRAME_REQ_INTERVAL_MS)')
    const ready = source.slice(source.indexOf('"ready" ->'), source.indexOf('"paired"'))
    expect(ready).toContain('requestKeyframeFromAnyThread(0L)')
    expect(source).toContain('WAIT_KEYFRAME_REQ_INTERVAL_MS = 250L')
    const helper = source.slice(
      source.indexOf('private fun requestKeyframeFromAnyThread'),
      source.indexOf('// 交互远控独立卡流看门狗'),
    )
    expect(helper).toContain('keyframe_req')
    expect(helper).toContain('synchronized(keyframeReqLock)')
  })

  it('卡流 0 帧时保持 streaming 并让 ABR 把 0 帧当低帧窗口计数，而不是清空降码率统计', () => {
    const publishFps = source.slice(source.indexOf('fun publishFps'), source.indexOf('fun drain('))
    expect(publishFps).toContain('emitFromAny("streaming", fps)')
    expect(publishFps).not.toContain('if (fps > 0) "streaming" else "waiting"')
    expect(screenSource).not.toContain('current.fps <= 0')
    expect(screenSource).toContain("if (current.state !== 'streaming') return")
  })

  it('看门狗上报 error 后停发每秒 streaming(0)，避免把共享屏刚排上的重连定时器误取消', () => {
    const publishFps = source.slice(source.indexOf('fun publishFps'), source.indexOf('fun drain('))
    expect(publishFps).toContain('if (streaming && !streamErrored && !awaitingReady)')
    const stallTimeout = source.slice(
      source.indexOf('if (idle > STALL_RECONNECT_AFTER_MS)'),
      source.indexOf('// 交互远控独立卡流看门狗'),
    )
    expect(stallTimeout).toContain('streamErrored = true')
    expect(stallTimeout.indexOf('streamErrored = true')).toBeLessThan(
      stallTimeout.indexOf('emitFromAny("error", 0)'),
    )
    const rendered = source.slice(
      source.indexOf('fun onRendered()'),
      source.indexOf('fun publishFps('),
    )
    expect(rendered).toContain('val recoveredFromError = streamErrored')
    expect(rendered).toContain('if (!streaming || recoveredFromError || signalNow)')
    // 连接失败后残留队列帧仍会被解码：连接不在线时不能当恢复，必须继续压住 streaming。
    expect(rendered).toContain('if (streamErrored && (ws == null || !wsOpened)) return')
    // WS 关闭/失败时也必须先封口每秒 streaming(0)，否则共享屏的重连定时器会被旧解码线程取消。
    const closed = source.slice(
      source.indexOf('override fun onClosed('),
      source.indexOf('override fun onFailure('),
    )
    expect(closed).toContain('streamErrored = true')
    expect(closed.indexOf('streamErrored = true')).toBeLessThan(
      closed.indexOf('emitFromAny("error", 0)'),
    )
    const failed = source.slice(
      source.indexOf('override fun onFailure('),
      source.indexOf('private fun disconnect('),
    )
    expect(failed).toContain('streamErrored = true')
    expect(failed.indexOf('streamErrored = true')).toBeLessThan(
      failed.indexOf('emitFromAny("error", 0)'),
    )
    // pong 只更新延迟；error 期间不得回放旧状态（重复计失败样本或取消重连）。
    const pong = source.slice(
      source.indexOf('"pong" ->'),
      source.indexOf('private fun handleBinary'),
    )
    expect(pong).toContain('if (!streamErrored)')
    expect(pong.indexOf('if (!streamErrored)')).toBeLessThan(pong.indexOf('emit(lastState'))
    // paired/host_online 补发 start 也带 rebuild=true，避免沿用房间里的旧码率管线。
    expect(source).toMatch(/ws\?\.let \{[^}]*sendStart\(it, true\) \}/)
  })

  it('连上并 ready 后迟迟等不到首帧时也先索要关键帧，不在 8 秒内空等，非交互预览同样有看门狗', () => {
    const stall = source.slice(
      source.indexOf('private fun checkFrameStall'),
      source.indexOf('private fun requestKeyframeFromAnyThread'),
    )
    expect(stall).toContain('preview waiting first frame')
    expect(stall).toContain('requestKeyframeFromAnyThread(KEYFRAME_REQ_INTERVAL_MS)')
    expect(stall.indexOf('preview waiting first frame')).toBeLessThan(
      stall.indexOf('preview ready timeout'),
    )
    // codec 尚未建立（还没 ready）时解码线程也必须走看门狗：小窗预览没有主线程 stallTick 兜底。
    expect(source).toMatch(
      /val c = codec\s*\n\s*if \(c == null\) \{[\s\S]{0,220}?checkFrameStall\(SystemClock\.elapsedRealtime\(\)\)/,
    )
  })

  it('HUD 文案按真实线路区分直连与中继，不把中继写成原生直连', () => {
    expect(hudSource).not.toContain('原生直连')
    expect(hudSource).not.toContain('直接连接被控电脑')
    expect(hudSource).toContain("const linkLabel = direct ? '直连' : '中继'")
    expect(hudSource).toContain('{linkLabel} · 原生硬解')
    expect(hudSource).toContain('`${linkLabel}已连接 · 延迟 ${latency}`')
    expect(hudSource).toContain('经公网中继传输')
    expect(hudSource).toContain('已建立点对点直连，不经过服务器中转')
  })

  it('切档或电脑离线等待 ready 期间不再每秒回放 streaming(0)，ready 才解除等待', () => {
    const restart = source.slice(
      source.indexOf('private val restartTick'),
      source.indexOf('init {'),
    )
    expect(restart).toContain('beginAwaitingReady()')
    const helper = source.slice(
      source.indexOf('private fun beginAwaitingReady()'),
      source.indexOf('private fun checkFrameStall'),
    )
    expect(helper).toContain('awaitingReady = true')
    expect(helper.indexOf('awaitingReady = true')).toBeLessThan(
      helper.indexOf('emitFromAny("waiting", 0)'),
    )
    const hostOffline = source.slice(
      source.indexOf('"host_offline" ->'),
      source.indexOf('"viewer_congested"'),
    )
    expect(hostOffline).toContain('hostOffline = true')
    expect(hostOffline).toContain('beginAwaitingReady()')
    const ready = source.slice(source.indexOf('"ready" ->'), source.indexOf('"paired"'))
    expect(ready).toContain('awaitingReady = false')
    expect(source).toContain('@Volatile private var awaitingReady = false')
  })

  it('单帧超出解码器输入缓冲时清队列并立刻补要关键帧，不干等 4 秒周期 IDR', () => {
    const decode = source.slice(
      source.indexOf('if (buf == null || buf.capacity() < annex.size)'),
      source.indexOf('buf.clear()'),
    )
    expect(decode).toContain('cueOverflowLocked()')
    expect(decode).toContain('requestKeyframeFromAnyThread(WAIT_KEYFRAME_REQ_INTERVAL_MS)')
  })

  it('小窗预览重试前摘掉旧连接，恢复出流时撤销重连定时器', () => {
    expect(previewSource).toContain('别让旧原生视图在重试等待期继续上报 error')
    expect(previewSource).toContain("setPreviewUrl('')")
    const stats = previewSource.slice(
      previewSource.indexOf('const onStats = useCallback'),
      previewSource.indexOf('const streaming = state'),
    )
    expect(stats).toContain('clearTimeout(retryTimerRef.current)')
    expect(stats).toContain('retryTimerRef.current = null')
  })

  it('冷启动宽限覆盖媒体库导入耗时，电脑离线不算超时，ready 后才有 12 秒首帧上限', () => {
    const stall = source.slice(
      source.indexOf('private fun checkFrameStall'),
      source.indexOf('private fun requestKeyframeFromAnyThread'),
    )
    expect(stall).toContain('if (hostOffline) {')
    expect(stall).toContain('OFFLINE_LINK_TIMEOUT_MS')
    expect(stall).toContain('preview offline link timed out')
    expect(stall).toContain('lastInboundAt')
    expect(source).toContain('lastInboundAt = SystemClock.elapsedRealtime()')
    const keepalive = source.slice(
      source.indexOf('private val keepaliveTick'),
      source.indexOf('private val pingTick'),
    )
    expect(keepalive).toContain(
      'if (active && gen == connectionGen) main.postDelayed(this, 10_000)',
    )
    expect(stall).toContain(
      'val timeout = if (readyConfigured) FIRST_FRAME_TIMEOUT_MS else READY_TIMEOUT_MS',
    )
    expect(stall).toContain('preview first frame timeout')
    const paired = source.slice(source.indexOf('"paired"'), source.indexOf('"host_offline"'))
    expect(paired).toContain('hostOnline')
    expect(paired).toContain('beginAwaitingReady()')
  })

  it('换票据/重试不清被控端热管线，只有用户退出/失焦才发 stop', () => {
    const previewUrl = source.slice(
      source.indexOf('fun setPreviewUrl'),
      source.indexOf('fun setActive'),
    )
    expect(previewUrl).toContain('disconnect(false)')
    expect(previewUrl).not.toContain('disconnect(true)')
    const active = source.slice(
      source.indexOf('fun setActive'),
      source.indexOf('fun setInteractive'),
    )
    expect(active).toContain('disconnect(false)')
    expect(active).toContain('disconnect(true)')
    const tick = source.slice(
      source.indexOf('private val connectTimeoutTick'),
      source.indexOf('private val restartTick'),
    )
    expect(tick).toContain('disconnect(false)')
  })

  it('同参数重复 ready 不重建正在出流的解码器，等 ready 后靠首帧补发 streaming', () => {
    const ready = source.slice(source.indexOf('"ready" ->'), source.indexOf('"paired"'))
    expect(ready).toContain('val sameCfg')
    expect(ready).toContain('if (!sameCfg || awaitingBefore)')
    expect(ready).toContain('cfgSerial += 1')
    expect(ready).toContain('pendingStreamingSignal = true')
    expect(ready).toContain('if (cfgChanged || awaitingBefore) requestKeyframeFromAnyThread(0L)')
    const rendered = source.slice(
      source.indexOf('fun onRendered()'),
      source.indexOf('fun publishFps('),
    )
    expect(rendered).toContain('if (awaitingReady || hostOffline) return')
    expect(rendered).toContain('val signalNow = pendingStreamingSignal')
    expect(rendered).toContain('if (!streaming || recoveredFromError || signalNow)')
  })

  it('同解码形状的码率切换 ready 原地更新 CSD，不拆正在出流的解码器', () => {
    const ready = source.slice(source.indexOf('"ready" ->'), source.indexOf('"paired"'))
    expect(ready).toContain('canHotSwapDecoderConfig(cfgSps, cfgPps, cfgW, cfgH')
    expect(ready).toContain('hotSwappedCfg = true')
    expect(ready).toContain('if (hotSwappedCfg) requestKeyframeFromAnyThread(0L)')
    expect(source).toContain('private fun canHotSwapDecoderConfig(')
    expect(source).toContain('!oldPps.contentEquals(newPps)')
  })

  it('解码器重建后主动补要 IDR，连续超大关键帧交给重连与 ABR 而不是无限死循环', () => {
    expect(source).toContain('4 * 1024 * 1024')
    const recreate = source.slice(
      source.indexOf('if (newSps != null && newPps != null)'),
      source.indexOf('val c = codec'),
    )
    expect(recreate).toContain('requestKeyframeFromAnyThread(WAIT_KEYFRAME_REQ_INTERVAL_MS)')
    const tiny = source.slice(
      source.indexOf('if (buf == null || buf.capacity() < annex.size)'),
      source.indexOf('buf.clear()'),
    )
    expect(tiny).toContain('oversizedKeyframes >= 2')
    expect(tiny).toContain('decoder keyframe repeatedly exceeds input buffer')
    expect(tiny).toContain('emitFromAny("error", 0)')
    expect(tiny).toContain('break')
  })

  it('视图摘下只断连接不改 active，重新挂回能按 active 自动重连；回调早到不写回死 socket', () => {
    const attached = source.slice(
      source.indexOf('override fun onAttachedToWindow'),
      source.indexOf('override fun onDetachedFromWindow'),
    )
    expect(attached).toContain('attached = true')
    expect(attached).toContain('if (active && wsUrl.isNotEmpty() && ws == null) connect()')
    const detached = source.slice(
      source.indexOf('override fun onDetachedFromWindow'),
      source.indexOf('override fun onTouchEvent'),
    )
    expect(detached).toContain('attached = false')
    expect(detached).not.toContain('active = false')
    expect(detached).toContain('disconnect(active)')
    const connect = source.slice(
      source.indexOf('private fun connect()'),
      source.indexOf('private fun disconnect('),
    )
    expect(connect.indexOf('ws = socket')).toBeLessThan(
      connect.indexOf('if (terminalGen == myGen)'),
    )
    expect(source).toContain('@Volatile private var terminalGen = 0')
    expect(source).toContain('terminalGen = myGen')
  })

  it('失焦暂停取票/重连并让原生视图失活，重复点当前档位不重置 ABR', () => {
    expect(shellScreenSource).toContain('active={focused}')
    expect(screenSource).toContain('if (!focusedRef.current) return')
    expect(screenSource).toContain('if (!focused) {')
    expect(screenSource).toContain("prev.state === 'idle'")
    expect(screenSource).toContain('if (qualityRef.current === key) return')
  })

  it('中继上报发送缓冲拥塞时原生立即转发给共享屏做即时降码率', () => {
    const congested = source.slice(
      source.indexOf('"viewer_congested" ->'),
      source.indexOf('"pong" ->'),
    )
    expect(congested).toContain('Log.i(TAG, "viewer_congested at')
    expect(congested).toContain('emitControlEvent("network_congested")')
    expect(screenSource).toContain("type === 'network_congested'")
    expect(screenSource).toContain('reduceRemoteBitrateNow(bitrateStateRef.current, now)')
  })

  it('pong 样本带递增序号并强制上报，共享屏按序号平滑 RTT/抖动并交给 ABR', () => {
    // 值未变时也要让 JS 收到每个新 pong 样本，否则平滑 RTT 会停在旧值、抖动无法回落。
    expect(source).toContain('@Volatile private var latencySeq = 0')
    const pong = source.slice(
      source.indexOf('"pong" ->'),
      source.indexOf('private fun handleBinary'),
    )
    expect(pong).toContain('latencySeq += 1')
    expect(pong).toContain(
      'emit(lastState.ifEmpty { "streaming" }, lastFps.coerceAtLeast(0), true)',
    )
    const emit = source.slice(
      source.indexOf('private fun emit(state: String, fps: Int'),
      source.indexOf('private fun emitFromAny'),
    )
    expect(emit).toContain('force: Boolean = false')
    expect(emit).toContain('if (!force && state == lastState')
    expect(emit).toContain('map.putInt("latencySeq", latencySeq)')
    // 共享屏：按 latencySeq 去重、EWMA 平滑、算抖动，并把平滑 RTT/抖动传给共享 ABR。
    expect(screenSource).toContain('lastLatencySeqRef')
    expect(screenSource).toContain('smoothedLatencyRef')
    expect(screenSource).toContain('latencyJitterRef')
    expect(screenSource).toContain('latencySeq')
    expect(screenSource).toContain('rttMs: smoothedLatencyRef.current ?? undefined')
    expect(screenSource).toContain('jitterMs: latencyJitterRef.current ?? undefined')
    // 超清↔原画在公网中继下起播码率相同，切档不得把已自适应码率和拥塞观察窗重置回 8Mbps。
    expect(screenSource).toContain('const prevStartMbps = nativeStartBitrateMbps')
    expect(screenSource).toContain('if (startMbps === prevStartMbps) return')
  })

  it('pong 延迟连续 3 次高于 600ms 主动拆链重连，换干净通道清掉半死/积压连接', () => {
    expect(source).toContain('HIGH_LATENCY_RECONNECT_MS = 600')
    expect(source).toContain('HIGH_LATENCY_RECONNECT_STREAK = 3')
    const pong = source.slice(
      source.indexOf('"pong" ->'),
      source.indexOf('private fun handleBinary'),
    )
    expect(pong).toContain(
      'lastState == "streaming" && lastLatencyMs >= HIGH_LATENCY_RECONNECT_MS',
    )
    expect(pong).toContain('highLatencyStreak += 1')
    expect(pong).toContain('highLatencyStreak >= HIGH_LATENCY_RECONNECT_STREAK')
    expect(pong).toContain('reconnectForPersistentHighLatency(genAtRequest)')
    const recover = source.slice(
      source.indexOf('private fun reconnectForPersistentHighLatency'),
      source.indexOf('private fun disconnect('),
    )
    expect(recover).toContain(
      'if (!active || !interactive || expectedGen != connectionGen || streamErrored) return',
    )
    expect(recover).toContain('disconnect(false)')
    expect(recover).toContain('emitFromAny("error", 0)')
    expect(recover.indexOf('disconnect(false)')).toBeLessThan(
      recover.indexOf('emitFromAny("error", 0)'),
    )
    expect(source).toContain('@Volatile private var highLatencyStreak = 0')
    const onOpen = source.slice(
      source.indexOf('override fun onOpen'),
      source.indexOf('override fun onMessage(webSocket: WebSocket, text: String)'),
    )
    expect(onOpen).toContain('highLatencyStreak = 0')
  })

  it('P2P 视频通道无序不重传、丢片跳帧补 IDR，解码器按开源低延迟方案择优与私有键降延迟', () => {
    expect(p2pSource).toContain('ordered = false')
    expect(p2pSource).toContain('maxRetransmits = 0')
    expect(p2pSource).toContain('onP2PFrameGap')
    expect(p2pSource).toContain('lastDeliveredFid')
    expect(source).toContain('FEATURE_LowLatency')
    expect(source).toContain('vdec-lowlatency')
    expect(source).toContain('KEY_PRIORITY')
    expect(source).toContain('LATENCY_HIGH_FRAMES = 6')
    expect(source).toContain('LATENCY_LOW_FRAMES = 1')
    expect(source).toContain('__keyframe_req')
    // 解码完成立刻上屏，不再用应用层 parkNanos 60Hz 节拍攒出几十毫秒队列
    expect(source).not.toContain('LockSupport.parkNanos')
    expect(source).toContain('c.releaseOutputBuffer(outIdx, true)\n          onRendered()')
    // 把实际显示画面高度带给被控端，让手机 720p 屏按 1280x720 编解码而不是 1080p 再缩回
    expect(source).toContain('private fun currentViewHeight(): Int')
    expect(source).toContain('json.put("viewHeight", viewHeight)')
    expect(source).toContain('lastSentViewHeight = viewHeight')
    expect(source).toContain('sentViewHeight == currentViewHeight()')
    // 解码输出最多阻塞等 6ms（有输出立即醒），不再先睡固定 4ms 再回来收帧
    expect(source).not.toContain('drain(c, 0)')
    expect(source.match(/drain\(c, 6_000\)/g)?.length ?? 0).toBeGreaterThanOrEqual(3)
    expect(source).toContain('THREAD_PRIORITY_URGENT_DISPLAY')
    // 90 帧档：支持 90Hz 的手机自动 90 帧（60Hz 屏自动回落 60 帧），解码器/显示帧率跟随目标帧率
    expect(source).toContain('MAX_STREAM_FPS = 90')
    expect(source).toContain('effectiveStreamFps()')
    expect(source).toContain('supportsHighRefresh()')
    expect(source).toContain('surf.setFrameRate(codecFps.toFloat()')
    expect(source).not.toContain('nextPtsUs += 16_667L')
    expect(screenSource).toContain('streamFps: 90')
    // 平台服务器只做信令：列表预览与全屏原生远控都只走 P2P，视频永不回落 WS 中继
    expect(source).toContain('.put("p2pOnly", true)')
    expect(source).not.toContain('p2p fallback to relay')
    expect(source).toContain('if (hostOffline || ws == null || !wsOpened) return')
    expect(source).toContain('不回落服务器中继')
    expect(p2pSource).not.toContain('if (wasConnected) callback.onP2PState("relay", reason)')
    expect(p2pSource).toContain('callback.onP2PState("relay", reason)')
    // ANR 回归：WebRTC 原生对象销毁必须走后台 teardown 线程，禁止在主线程持锁同步 unregisterObserver
    expect(p2pSource).toContain('teardownExecutor')
    expect(p2pSource).toContain('ihui-p2p-teardown')
    expect(p2pSource).not.toContain('oldVideo?.unregisterObserver()')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
