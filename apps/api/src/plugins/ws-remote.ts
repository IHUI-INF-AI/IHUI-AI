// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 远程控制转发：同账号的"被控端"与"控制端"配对，服务端只做双向搬运，不解析视频内容。
 *
 * 路由：GET /ws/remote?token=<ws ticket 或 access token>&role=host|viewer
 *
 * 角色：
 *   host   = 被控端（桌面应用），推视频帧、收输入事件；可带 deviceId/name/platform/width/height
 *   viewer = 控制端（浏览器/手机），收视频帧、发输入事件；可带 deviceId 指定连哪台
 *
 * 配对键是 userId + deviceId：同一账号下可以同时有多台被控端在线，互不顶替。
 * 控制端不指定 deviceId 时落到第一台在线设备；指定了但设备还没上线就先挂起，
 * 等那台设备上线再自动配过去 —— 这样"手机先开着等电脑登录"也能连上。
 */
import type { FastifyPluginAsync } from 'fastify'
import type { WebSocket } from '@fastify/websocket'
import {
  WS_CLOSE,
  WsUserConnectionLimiter,
  wsAuth,
  wsUpgradeRequiresCredential,
} from './ws-helpers.js'
import { normalizeRemoteMac } from '@ihui/shared/constants/remote-power'
import type {
  RemotePowerCapabilities,
  RemotePowerDeviceFields,
  RemotePowerDeviceView,
} from '@ihui/shared/constants/remote-power'
import { remotePowerManager, setRemotePowerTransport } from '../services/remote-power.js'

/** 一台在线被控端的对外画像，给控制端列表用（RP-65 起叠加远程电源字段）。 */
interface OnlineDevice extends RemotePowerDeviceView {}

interface DeviceRoom {
  socket: WebSocket
  deviceId: string
  name: string
  platform: string
  /** 被控端是否有真实系统鼠标：桌面系统由被控端叠真实光标，无系统光标设备才由控制端画虚拟光标 */
  hasSystemCursor: boolean
  width: number | null
  height: number | null
  connectedAt: number
  viewers: Set<WebSocket>
  /** 远程开机：本机网卡 MAC 与网段广播地址，由被控端连接参数带上来 */
  mac: string | null
  broadcast: string | null
  /**
   * 多连接（lane）支持（2026-12-06）：被控端可以把视频帧轮转从多条 WS 连接发来，
   * 服务端按 frameId 重排后再按原协议（9 字节头 + 整帧负载）转给控制端 ——
   * 这样控制端零改动，而总吞吐能绕开单条 TCP 的带宽时延积。
   * lanesCount <= 1 时全部走原直通路径，行为与改造前逐字节一致。
   */
  lanes: Map<number, WebSocket>
  lanesCount: number
  /** frameId -> 整帧（含 9 字节头）与到达时刻；frameId 单调递增，按序 flush */
  reorder: Map<number, { frame: Buffer; at: number }>
  nextFrameId: number
  reorderTimer: ReturnType<typeof setInterval> | null
}

interface ViewerBinding {
  userId: string
  /** null = 不挑设备，谁先在线连谁 */
  wantedDeviceId: string | null
  room: DeviceRoom | null
}

/** userId -> deviceId -> 在线设备 */
const devicesByUser = new Map<string, Map<string, DeviceRoom>>()
/** 还没配上设备的控制端 */
const pendingViewers = new Map<WebSocket, ViewerBinding>()
/** 控制端连接与其绑定（被控端断开时把活着的控制端转回 pending，主连接重启后自动挂回） */
const viewerBindings = new Map<WebSocket, ViewerBinding>()

/**
 * 免密协助连接码：被控端在自己屏幕上显示一组短码，控制端免登录输入这组码即可建立通道。
 * 码由被控端生成并通过 WS 上报，服务端只做校验：5 分钟有效、一次性消费。
 */
interface PairCodeEntry {
  userId: string
  deviceId: string
  expiresAt: number
}

const PAIR_CODE_TTL_MS = 5 * 60 * 1000
const pairCodes = new Map<string, PairCodeEntry>()

/**
 * 远程开机与电源能力已统一收口到 services/remote-power.ts 状态机；
 * ws-remote 只负责 WS 收发/房间生命周期并注入 transport。
 * 这里保留同名兼容出口：旧调用方仍可拿 ok/via/mac/online/reason，同时获得 requestId/status 等新字段。
 */
export function requestWake(
  userId: string,
  deviceId: string,
): {
  ok: boolean
  via: string | null
  mac: string | null
  online?: boolean
  reason?: string
  requestId: string
  status: string
  expiresAt: number | null
  relayDeviceId: string | null
  attempts: number
} {
  const result = remotePowerManager.requestWake(userId, deviceId)
  const failureReason = (result as { reason?: string }).reason
  return {
    ok: result.ok,
    via: result.via,
    mac: result.mac,
    online: result.online,
    ...(result.ok ? {} : { reason: failureReason || 'wake_failed' }),
    requestId: result.requestId,
    status: result.status,
    expiresAt: result.expiresAt,
    relayDeviceId: result.relayDeviceId ?? null,
    attempts: result.attempts ?? 0,
  }
}

function sweepPairCodes(now = Date.now()): void {
  for (const [code, entry] of pairCodes) {
    if (entry.expiresAt <= now) pairCodes.delete(code)
  }
}

/** 被控端上报连接码后登记；格式不合法直接忽略，避免脏码占位。 */
function registerPairCode(code: string, userId: string, deviceId: string): boolean {
  const key = code.trim().toUpperCase()
  if (!/^[A-Z0-9]{6,10}$/.test(key)) return false
  sweepPairCodes()
  pairCodes.set(key, { userId, deviceId, expiresAt: Date.now() + PAIR_CODE_TTL_MS })
  return true
}

/** 控制端用码换设备；命中即作废（一次性），码过期或已被用掉都返回 null。 */
function redeemPairCode(code: string): { userId: string; deviceId: string } | null {
  const key = (code || '').trim().toUpperCase()
  if (!key) return null
  sweepPairCodes()
  const entry = pairCodes.get(key)
  if (!entry) return null
  pairCodes.delete(key)
  return { userId: entry.userId, deviceId: entry.deviceId }
}

/** 取当前账号最新生成的有效协助码，仅供已登录本人页面展示；不暴露给其他账号。 */
export function getLatestActivePairCode(
  userId: string,
): { code: string; deviceId: string; expiresAt: number } | null {
  sweepPairCodes()
  let best: { code: string; deviceId: string; expiresAt: number } | null = null
  for (const [code, entry] of pairCodes) {
    if (entry.userId !== userId) continue
    if (!best || entry.expiresAt > best.expiresAt) {
      best = { code, deviceId: entry.deviceId, expiresAt: entry.expiresAt }
    }
  }
  return best
}

function userDeviceMap(userId: string): Map<string, DeviceRoom> {
  let map = devicesByUser.get(userId)
  if (!map) {
    map = new Map()
    devicesByUser.set(userId, map)
  }
  return map
}

function text(value: unknown, fallback: string): string {
  const s = typeof value === 'string' ? value.trim() : ''
  return s ? s.slice(0, 64) : fallback
}

function num(value: unknown): number | null {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null
}

function sendJson(socket: WebSocket, payload: unknown): void {
  if (socket.readyState === 1) {
    try {
      socket.send(JSON.stringify(payload))
    } catch {
      // 对端正在断开，close 事件会负责清理
    }
  }
}

function emptyPowerCapabilities(): RemotePowerCapabilities {
  return {
    actions: [],
    cancellable: false,
    sleepAvailable: false,
    hibernationEnabled: false,
    sessionState: 'unknown',
    powerMode: 'off',
    wol: {
      supported: false,
      mac: null,
      broadcast: null,
      ipv4: null,
      adapter: null,
      relayEligible: false,
    },
    probedAt: 0,
  }
}

function emptyPowerFields(online: boolean): RemotePowerDeviceFields {
  return {
    powerState: online ? 'online' : 'offline',
    powerCapabilities: emptyPowerCapabilities(),
    supportsWake: false,
    wakeRelayAvailable: false,
    wakeUnavailableReason: online ? null : 'wol_not_supported',
    lastSeenAt: null,
    lastPowerAction: null,
    lastPowerErrorCode: null,
    lastPowerFinishedAt: null,
    activePowerRequest: null,
  }
}

function powerFieldsFor(
  userId: string,
  deviceId: string,
  online: boolean,
): RemotePowerDeviceFields {
  return remotePowerManager.getDeviceFields(userId, deviceId) || emptyPowerFields(online)
}

/** 控制端列表接口用；只读快照，不改任何连接状态。includeOffline 时返回管理器里已知的离线设备。 */
export function listOnlineDevices(
  userId: string,
  options: { includeOffline?: boolean } = {},
): OnlineDevice[] {
  const map = devicesByUser.get(userId)
  const onlineIds = new Set<string>()
  const list: OnlineDevice[] = [...(map?.values() ?? [])].map((d) => {
    onlineIds.add(d.deviceId)
    const fields = powerFieldsFor(userId, d.deviceId, true)
    return {
      deviceId: d.deviceId,
      name: d.name,
      platform: d.platform,
      width: d.width,
      height: d.height,
      connectedAt: d.connectedAt,
      viewers: d.viewers.size,
      mac: d.mac ?? fields.powerCapabilities.wol.mac,
      broadcast: d.broadcast ?? fields.powerCapabilities.wol.broadcast,
      ...fields,
      online: true,
    }
  })
  if (options.includeOffline) {
    for (const known of remotePowerManager.listKnownHosts(userId)) {
      if (onlineIds.has(known.deviceId)) continue
      const fields = known.fields
      list.push({
        deviceId: known.deviceId,
        name: known.name,
        platform: known.platform,
        width: null,
        height: null,
        connectedAt: known.lastSeenAt ?? 0,
        viewers: 0,
        mac: fields.powerCapabilities.wol.mac,
        broadcast: fields.powerCapabilities.wol.broadcast,
        ...fields,
        online: false,
      })
    }
  }
  return list
}

function hasSystemCursorForPlatform(platform: string, declared?: string): boolean {
  const raw = String(declared ?? '')
    .trim()
    .toLowerCase()
  if (raw) return !['0', 'false', 'no', 'off'].includes(raw)
  const p = platform.trim().toLowerCase()
  return p === 'windows' || p === 'win32' || p === 'darwin' || p === 'macos' || p === 'linux'
}

/** 把控制端挂到某台设备；返回是否挂上。 */
function attachViewer(binding: ViewerBinding, socket: WebSocket, room: DeviceRoom): void {
  room.viewers.add(socket)
  binding.room = room
  pendingViewers.delete(socket)
  sendJson(socket, {
    type: 'paired',
    hostOnline: true,
    deviceId: room.deviceId,
    hasSystemCursor: room.hasSystemCursor,
  })
  sendJson(room.socket, { type: 'viewer_joined' })
}

/** 设备上线时，把一直挂着的控制端一次性配过去。 */
function drainPendingViewers(userId: string, room: DeviceRoom): void {
  for (const [socket, binding] of pendingViewers) {
    if (binding.userId !== userId) continue
    if (binding.wantedDeviceId && binding.wantedDeviceId !== room.deviceId) continue
    if (socket.readyState !== 1) {
      pendingViewers.delete(socket)
      continue
    }
    attachViewer(binding, socket, room)
  }
}

/** 只有被控端自己断开时才允许从表里摘掉；控制端走光不代表设备下线。 */
function forgetDevice(userId: string, room: DeviceRoom): void {
  const map = devicesByUser.get(userId)
  if (!map) return
  if (map.get(room.deviceId) === room) map.delete(room.deviceId)
  if (map.size === 0) devicesByUser.delete(userId)
}

/**
 * 控制端发送背压预算（低延迟优先）：AVCC 只允许积压当前码率约 0.2 秒的字节数
 * （下限 32KB、上限 512KB，恢复阈值取半水位）。
 * 2027-01-02 真机根因：旧值 2.5 秒（5.5~8Mbps 时 1.7~2.5MB）会让服务端把 1~2 秒的画面
 * 排在发送队列里，5G/中继一时变慢时 HUD 延迟直接冲到 900~2500ms，且 pong 也被压在
 * 同一队列后面。收紧到 200ms 后，网络抖动时中继立即按整段 GOP 跳帧并索要关键帧，
 * 用偶发丢帧换端到端稳定低延迟；真正持续拥塞仍会进入拥塞态并通知控制端降码率。
 */
const VIEWER_SEND_BUFFER_MIN = 32 * 1024
const VIEWER_SEND_BUFFER_MAX = 512 * 1024
const VIEWER_SEND_BUFFER_SECONDS = 0.2
const VIEWER_SEND_BUFFER_DEFAULT_BITRATE_MBPS = 5.5
/**
 * 拥塞通知防抖：发送缓冲超限后要持续超过 1.2 秒才告知控制端降码率，且两次通知至少间隔 8 秒。
 * 单次 GC/蓝绿切换抖动不应触发 ABR 降档循环（旧逻辑首次超限立即通知，几次抖动就把 8Mbps
 * 一路打到 1.5Mbps，码率越低预算越小，形成死亡螺旋）。
 */
const VIEWER_CONGESTION_NOTIFY_DELAY_MS = 1200
const VIEWER_CONGESTION_NOTIFY_COOLDOWN_MS = 8000
/** fMP4 分片保持原逐片 64KB 背压约定，避免改变移动端 MSE 行为。 */
const VIEWER_FMP4_SEND_BUFFER_LIMIT = 64 * 1024

export function viewerSendBufferLimits(
  transport: 'avcc' | 'fmp4',
  bitrateMbps?: number,
): { enter: number; resume: number } {
  if (transport === 'fmp4') {
    return { enter: VIEWER_FMP4_SEND_BUFFER_LIMIT, resume: VIEWER_FMP4_SEND_BUFFER_LIMIT }
  }
  const mbps =
    typeof bitrateMbps === 'number' && Number.isFinite(bitrateMbps) && bitrateMbps > 0
      ? bitrateMbps
      : VIEWER_SEND_BUFFER_DEFAULT_BITRATE_MBPS
  const budget = Math.round(((mbps * 1_000_000) / 8) * VIEWER_SEND_BUFFER_SECONDS)
  const enter = Math.max(VIEWER_SEND_BUFFER_MIN, Math.min(VIEWER_SEND_BUFFER_MAX, budget))
  return { enter, resume: Math.round(enter / 2) }
}

/** 控制端 start 消息声明的传输类型；默认按 AVCC 处理，收到 fmp4 后切换。 */
const viewerTransports = new WeakMap<WebSocket, 'avcc' | 'fmp4'>()
// 新版控制端声明 p2pOnly：平台服务器只转发信令/控制 JSON，绝不下发视频二进制帧，
// 视频只走控制端与被控端之间的 P2P DataChannel，避免平台承担媒体带宽。
const viewerP2POnly = new WeakSet<WebSocket>()
/** 控制端 start 消息声明的码率（Mbps），用于按码率计算发送缓冲预算。 */
const viewerBitrates = new WeakMap<WebSocket, number>()
/** 控制端最近一次 start 原始消息：被控端重连接管时原样补发，避免旧控制端不发 start 导致永久等待画面。 */
const viewerStartPayloads = new WeakMap<WebSocket, string>()
/** AVCC 因发送缓冲超限进入「等下一个关键帧」状态的控制端。 */
const viewerCongestedUntilKey = new WeakSet<WebSocket>()
/** 每个控制端本次拥塞进入时刻与最近一次下发 viewer_congested 的时刻，用于持续拥塞防抖。 */
const viewerCongestedSince = new WeakMap<WebSocket, number>()
const viewerCongestionNotifiedAt = new WeakMap<WebSocket, number>()
/** 每个被控端房间最近一次由中继主动索要关键帧的时间，避免多控制端同时拥塞时风暴式重复请求。 */
const hostKeyframeRequestAt = new WeakMap<WebSocket, number>()
const HOST_KEYFRAME_REQUEST_INTERVAL_MS = 500

/** 同一被控端 500ms 内最多补要一帧 IDR，拥塞与乱序缺口共用这一个节流入口。 */
function requestHostKeyframe(room: DeviceRoom, nowMs: number): boolean {
  if (room.socket.readyState !== 1) return false
  const lastRequestAt = hostKeyframeRequestAt.get(room.socket) ?? 0
  if (lastRequestAt > 0 && nowMs - lastRequestAt < HOST_KEYFRAME_REQUEST_INTERVAL_MS) return false
  hostKeyframeRequestAt.set(room.socket, nowMs)
  try {
    // 被控端主循环识别 keyframe_req：下一帧编码为 IDR，缓冲回落后马上有可放行的关键帧。
    room.socket.send(JSON.stringify({ type: 'keyframe_req' }))
    return true
  } catch {
    // 被控端正在断开，close 事件会负责收尾
    return false
  }
}

/**
 * 中继需要向被控端要一帧 IDR 的时机（AVCC）：
 * 1. 刚进入拥塞态时先要一次（网络突发可能很快排空）；
 * 2. 仍处拥塞但发送缓冲已回落到半水位以内时马上再要：此时关键帧到达就能立即放行，
 *    不必干等被控端 4 秒一次的周期关键帧（拥塞刚发生时点名的那帧通常还卡在高水位里被丢掉）。
 */
export function shouldRequestHostKeyframeForCongestion(params: {
  transport: 'avcc' | 'fmp4'
  wasCongested: boolean
  congested: boolean
  bufferedBelowResume: boolean
  lastRequestAt: number
  nowMs: number
}): boolean {
  if (params.transport !== 'avcc') return false
  if (!params.congested) return false
  if (params.wasCongested && !params.bufferedBelowResume) return false
  return (
    params.lastRequestAt <= 0 ||
    params.nowMs - params.lastRequestAt >= HOST_KEYFRAME_REQUEST_INTERVAL_MS
  )
}

/** 多连接乱序重排等待上限：丢帧缺口最多等 160ms 就跳过，绝不再冻屏 0.8~1.8 秒。 */
const REORDER_TIMEOUT_MS = 160
/** 重排超时扫描间隔：旧实现 1000ms 扫一次，实际冻屏可达 1.8 秒。 */
const REORDER_SWEEP_INTERVAL_MS = 50

/**
 * 单个控制端的帧转发决策（纯函数，便于单测锁死背压语义）。
 * AVCC 进入拥塞后必须等到「缓冲回落 + 关键帧」才恢复整段发送，避免半截 GOP 破坏参考链；
 * fMP4 维持原逐片背压行为，不改移动端 MSE 约定。
 */
export function decideViewerFrameForward(params: {
  transport: 'avcc' | 'fmp4'
  keyframe: boolean
  overLimit: boolean
  congested: boolean
}): { send: boolean; congested: boolean } {
  if (params.transport === 'fmp4') {
    return { send: !params.overLimit, congested: false }
  }
  if (params.congested) {
    if (params.overLimit || !params.keyframe) return { send: false, congested: true }
    return { send: true, congested: false }
  }
  if (params.overLimit) return { send: false, congested: true }
  return { send: true, congested: false }
}

/** 把整帧发给所有控制端（原协议：9 字节头 + 负载），控制端无需感知分片。 */
function broadcastFrame(room: DeviceRoom, frame: Buffer): void {
  // AVCC 帧头第 1 字节 bit0 是关键帧标记（多连接标记位在 handleHostBinary 已清掉）。
  // 只有关键帧能独立重建参考链，非 AVCC/过短数据按旧逻辑处理。
  const keyframe = frame.length >= 9 && (frame[0]! & 1) === 1
  for (const viewer of room.viewers) {
    if (viewer.readyState !== 1) continue
    // 平台不做视频中继：p2pOnly 控制端只通过 P2P 收帧，服务器即使收到旧被控端的
    // 二进制帧也直接丢弃，不占平台公网出口带宽。
    if (viewerP2POnly.has(viewer)) continue
    const transport = viewerTransports.get(viewer) ?? 'avcc'
    const congested = viewerCongestedUntilKey.has(viewer)
    const limits = viewerSendBufferLimits(transport, viewerBitrates.get(viewer))
    const decision = decideViewerFrameForward({
      transport,
      keyframe,
      // 拥塞态用半水位恢复阈值，避免同一批积压缓冲刚放行一个关键帧又被顶回拥塞。
      overLimit: viewer.bufferedAmount > (congested ? limits.resume : limits.enter),
      congested,
    })
    const nowMs = Date.now()
    if (decision.congested) {
      if (!viewerCongestedUntilKey.has(viewer)) viewerCongestedSince.set(viewer, nowMs)
      viewerCongestedUntilKey.add(viewer)
    } else {
      viewerCongestedUntilKey.delete(viewer)
      viewerCongestedSince.delete(viewer)
    }
    if (decision.congested && transport === 'avcc') {
      const since = viewerCongestedSince.get(viewer) ?? nowMs
      const lastNotified = viewerCongestionNotifiedAt.get(viewer) ?? 0
      // 持续拥塞（超过防抖窗口）才通知控制端降码率，且通知后至少冷却 8 秒再发下一次，
      // 避免生产边缘一次 GC/蓝绿抖动把手机 ABR 一路打到最低档。
      if (
        nowMs - since >= VIEWER_CONGESTION_NOTIFY_DELAY_MS &&
        nowMs - lastNotified >= VIEWER_CONGESTION_NOTIFY_COOLDOWN_MS
      ) {
        viewerCongestionNotifiedAt.set(viewer, nowMs)
        try {
          viewer.send(JSON.stringify({ type: 'viewer_congested' }), { binary: false })
        } catch {
          // 控制端正在断开，交给 close 清理
        }
      }
    }
    if (
      shouldRequestHostKeyframeForCongestion({
        transport,
        wasCongested: congested,
        congested: decision.congested,
        bufferedBelowResume: viewer.bufferedAmount <= limits.resume,
        lastRequestAt: hostKeyframeRequestAt.get(room.socket) ?? 0,
        nowMs,
      }) &&
      room.socket.readyState === 1
    ) {
      requestHostKeyframe(room, nowMs)
    }
    if (!decision.send) continue
    try {
      viewer.send(frame, { binary: true })
    } catch {
      // 对端正在断开，close 事件会负责清理
    }
  }
}

/** 按 frameId 单调顺序把已到达的整帧排出去。 */
function flushReorder(room: DeviceRoom): void {
  for (;;) {
    const entry = room.reorder.get(room.nextFrameId)
    if (!entry) return
    room.reorder.delete(room.nextFrameId)
    broadcastFrame(room, entry.frame)
    room.nextFrameId = room.nextFrameId >= 0xffffffff ? 1 : room.nextFrameId + 1
  }
}

/** 在途帧超时（丢包/断连）时跳过它，避免整条流被一帧卡死。 */
function sweepReorder(room: DeviceRoom): void {
  if (room.reorder.size === 0) return
  let minId = Number.POSITIVE_INFINITY
  let minAt = Date.now()
  for (const [id, entry] of room.reorder) {
    if (id < minId) {
      minId = id
      minAt = entry.at
    }
  }
  // 多 lane 偶发乱序/丢帧时，等太久等于整条流被一帧卡死，控制端表现就是
  // 「画面突然停住」；160ms 还没补到就跳过丢帧继续放行后面的帧。
  if (minId <= room.nextFrameId || Date.now() - minAt <= REORDER_TIMEOUT_MS) return
  for (const id of [...room.reorder.keys()]) {
    if (id < minId) room.reorder.delete(id)
  }
  room.nextFrameId = minId
  const nextEntry = room.reorder.get(minId)
  const nextIsKeyframe =
    nextEntry !== undefined && nextEntry.frame.length >= 9 && (nextEntry.frame[0]! & 1) === 1
  if (!nextIsKeyframe) {
    // 缺口跳过后放行的后续 P 帧缺少参考帧会花屏，补要一帧 IDR 尽快恢复干净画面。
    requestHostKeyframe(room, Date.now())
  }
  flushReorder(room)
}

/** 收到一条 lane 上的整帧：普通帧直通；带分片标记的按 frameId 重排保序。 */
function handleHostBinary(room: DeviceRoom, data: Buffer): void {
  // 分片帧标记：9 字节原头的最高位（原协议只用 bit0 表关键帧，bit7 空闲）。
  // 这样 fMP4 直通帧与被控端多连接帧可以安全共存在同一房间，不靠连接数猜。
  const tag = data.length > 0 ? data[0] : undefined
  if (tag === undefined || (tag & 0x80) === 0) {
    broadcastFrame(room, data)
    return
  }
  // 多连接帧头 = 原 9 字节头（清除标记位）+ frameId(uint32 LE) + 负载
  if (data.length < 13) return
  const frameId = data.readUInt32LE(9)
  if (frameId === 0) return
  // 超时跳过后迟到的旧帧直接丢弃，避免留在 reorder 里永远挡住后续清理。
  if (frameId < room.nextFrameId) return
  const header = Buffer.from(data.subarray(0, 9))
  header[0] = (header[0] ?? 0) & 0x7f
  room.reorder.set(frameId, {
    frame: Buffer.concat([header, data.subarray(13)]),
    at: Date.now(),
  })
  flushReorder(room)
}

export const wsRemote: FastifyPluginAsync = async (server) => {
  // 同一账号允许若干条连接。12 = 一台被控端最多 4 条 lane（多连接分片）
  // + 手机/电脑/平板等多个控制端各一条；纯单连接模式仍只用 2 条。
  const limiter = new WsUserConnectionLimiter(12)

  // RP-63/65：把真实 WS 房间收发注入远程电源管理器（单一 transport，避免循环依赖）。
  setRemotePowerTransport({
    sendToHost(userId, deviceId, message) {
      const room = userDeviceMap(userId).get(deviceId)
      if (!room || room.socket.readyState !== 1) return false
      try {
        room.socket.send(JSON.stringify(message))
        return true
      } catch {
        return false
      }
    },
    broadcastToViewers(userId, deviceId, message) {
      const room = userDeviceMap(userId).get(deviceId)
      if (!room) return
      for (const viewer of room.viewers) sendJson(viewer, message)
    },
  })

  server.get(
    '/ws/remote',
    { websocket: true, preValidation: wsUpgradeRequiresCredential(['token', 'pair']) },
    async (socket, request) => {
      const query = request.query as Record<string, string | undefined>
      const role = query.role === 'host' ? 'host' : 'viewer'
      // 免密协助：控制端可以不登录，用被控端屏幕上的连接码换到目标设备所在账号
      let pairTarget: { userId: string; deviceId: string } | null = null
      let userId: string | null = null
      if (role === 'viewer' && query.pair) {
        pairTarget = redeemPairCode(query.pair)
        if (!pairTarget) {
          socket.close(WS_CLOSE.INVALID_TOKEN, '连接码无效或已过期')
          return
        }
        userId = pairTarget.userId
      } else {
        userId = await wsAuth(socket, query.token, undefined, { allowHostToken: true })
        if (!userId) return
      }
      if (!limiter.acquire(userId)) {
        socket.close(WS_CLOSE.TOO_MANY_CONNECTIONS, '连接数超限')
        return
      }

      if (role === 'host') {
        const deviceId = text(query.deviceId, 'default')
        // lane = 第几条物理连接（0 为主连接），lanes = 本次分了几条
        const lane = Math.max(0, Math.min(7, Math.trunc(Number(query.lane) || 0)))
        const lanesCount = Math.max(1, Math.min(8, Math.trunc(Number(query.lanes) || 1)))

        if (lane > 0) {
          // 分流连接：只登记到已有房间，不新建房间、不重复发配对通知
          const room = userDeviceMap(userId).get(deviceId)
          if (!room) {
            socket.close(4001, '主连接尚未就绪')
            return
          }
          room.lanes.set(lane, socket)
          socket.on('message', (data: Buffer, isBinary: boolean) => {
            if (isBinary) handleHostBinary(room, data)
          })
          socket.on('close', () => {
            room.lanes.delete(lane)
            limiter.release(userId)
          })
          socket.on('error', () => {
            // close 紧随其后，清理只在 close 里做一次
          })
          sendJson(socket, { type: 'lane_ready', lane, deviceId })
          // Cloudflare 对「源站→被控端」方向无数据帧的 WebSocket 约 100 秒会断开，
          // 协议级 ping/pong 不算数。分流连接只上行发视频，必须由服务端主动下发文本心跳保活。
          const laneKeepalive = setInterval(() => {
            if (socket.readyState === 1) {
              try {
                sendJson(socket, { type: 'keepalive', ts: Date.now() })
              } catch {
                // 连接刚断，交给 close 清理
              }
            }
          }, 15_000)
          ;(laneKeepalive as { unref?: () => void }).unref?.()
          socket.on('close', () => {
            clearInterval(laneKeepalive)
          })
          return
        }

        const name = text(query.name, '桌面端')
        const platform = text(query.platform, 'windows')
        const hasSystemCursor = hasSystemCursorForPlatform(platform, text(query.systemCursor, ''))
        const map = userDeviceMap(userId)
        const prev = map.get(deviceId)
        if (prev && prev.socket !== socket) {
          // 2026-12-29 加固：旧连接可能已僵死（中间层断链不回 Close 帧）。close() 要等
          // 对端回 Close 帧，旧端不在时默认拖 30 秒，反复重连几轮就把每用户 12 条
          // 连接配额吃满，新连接全被拒；接管时直接 terminate 立刻释放配额。
          for (const oldWs of prev.lanes.values()) {
            try {
              oldWs.terminate()
            } catch {
              // 旧连接已死
            }
          }
          if (prev.reorderTimer) {
            clearInterval(prev.reorderTimer)
            prev.reorderTimer = null
          }
        }
        const room: DeviceRoom = {
          socket,
          deviceId,
          name,
          platform,
          hasSystemCursor,
          width: num(query.width),
          height: num(query.height),
          connectedAt: Date.now(),
          viewers: prev ? new Set(prev.viewers) : new Set(),
          mac: normalizeRemoteMac(text(query.mac, '')),
          broadcast: text(query.broadcast, '').trim() || null,
          lanes: new Map([[0, socket]]),
          lanesCount,
          reorder: new Map(),
          nextFrameId: 1,
          reorderTimer: null,
        }
        if (lanesCount > 1) {
          const timer = setInterval(() => sweepReorder(room), REORDER_SWEEP_INTERVAL_MS)
          ;(timer as { unref?: () => void }).unref?.()
          room.reorderTimer = timer
        }
        map.set(deviceId, room)
        remotePowerManager.hostOnline(userId, deviceId, name, platform, room.connectedAt)
        // 被控端断线重连/新连接接管时，旧房间里挂着的控制端被原样带入新房间；
        // 它们的 binding.room 仍指向旧房间会把 start/input 发到已关闭的旧连接上
        // （实测新被控端收不到 start，预览小窗永远等不到画面）。这里统一改绑到新房间。
        for (const viewerSocket of room.viewers) {
          const viewerBinding = viewerBindings.get(viewerSocket)
          if (viewerBinding) {
            viewerBinding.room = room
            pendingViewers.delete(viewerSocket)
          }
          // 新被控端接管后旧房间的拥塞等关键帧状态与内容已经不对应，清掉避免误丢新流前几帧。
          viewerCongestedUntilKey.delete(viewerSocket)
        }
        sendJson(socket, {
          type: 'host_ready',
          viewers: room.viewers.size,
          deviceId,
          lanes: lanesCount,
        })
        // 已经在等的控制端立刻配过来（否则它们以为对面一直不在，永远不发 start）
        // 记下原本就在房间里的控制端：它们需要 host_online；刚 drain 进来的已经收到
        // paired(hostOnline:true)，再补一条 host_online 会让客户端连发两次 start、画面闪一下。
        const existingViewers = new Set(room.viewers)
        drainPendingViewers(userId, room)
        for (const viewer of existingViewers) {
          if (viewer.readyState === 1) {
            sendJson(viewer, {
              type: 'host_online',
              deviceId,
              hasSystemCursor: room.hasSystemCursor,
            })
          }
        }
        if (room.viewers.size > 0) sendJson(socket, { type: 'viewer_joined' })
        // 被控端断线重连时，原控制端仍挂在房间里；它不会因为被控端换连接而重新发 start。
        // 这里把每个在房控制端最近一次 start 原样补发给新被控端，避免双方互相等（画面冻结直到控制端手动重连）。
        for (const viewer of room.viewers) {
          const startPayload = viewerStartPayloads.get(viewer)
          if (!startPayload) continue
          try {
            socket.send(startPayload, { binary: false })
          } catch {
            // 新被控端正在断开，close 事件会负责清理
          }
        }
        const hostKeepalive = setInterval(() => {
          if (socket.readyState === 1) {
            try {
              sendJson(socket, { type: 'keepalive', ts: Date.now() })
            } catch {
              // 连接刚断，交给 close 清理
            }
          }
        }, 15_000)
        ;(hostKeepalive as { unref?: () => void }).unref?.()
        socket.on('close', () => {
          clearInterval(hostKeepalive)
        })

        socket.on('message', (data: Buffer, isBinary: boolean) => {
          if (isBinary) {
            handleHostBinary(room, data)
            return
          }
          const raw = data.toString()
          let hostMsgType: string | undefined
          if (raw.startsWith('{')) {
            try {
              const msg = JSON.parse(raw) as { type?: string; code?: string } & Record<
                string,
                unknown
              >
              hostMsgType = typeof msg.type === 'string' ? msg.type : undefined
              if (msg.type === 'pair_code' && typeof msg.code === 'string') {
                const ok = registerPairCode(msg.code, userId, deviceId)
                sendJson(socket, { type: 'pair_code_ack', ok, code: msg.code })
                return
              }
              // 远程电源协议消息由管理器消费，不下发给控制端（控制端只收 remote_device_power 状态事件）。
              if (
                msg.type === 'host_caps' ||
                msg.type === 'power_ack' ||
                msg.type === 'power_countdown' ||
                msg.type === 'power_cancelled' ||
                msg.type === 'wol_ack'
              ) {
                remotePowerManager.handleHostMessage(userId, deviceId, msg)
                return
              }
            } catch {
              // 不是合法 JSON 就当普通控制帧继续转发
            }
          }
          for (const viewer of room.viewers) {
            if (
              viewer.readyState !== 1 ||
              (hostMsgType === 'audio' && viewerP2POnly.has(viewer))
            ) {
              continue
            }
            try {
              viewer.send(data, { binary: false })
            } catch {
              // 控制端正在断开，close 事件会负责清理
            }
          }
        })

        socket.on('close', () => {
          limiter.release(userId)
          for (const [n, ws] of room.lanes) {
            try {
              // 主连接都没了，分流连接已无意义；直接 terminate 释放连接配额，
              // 不给僵死对端留 30 秒 Close 握手超时窗口。
              if (n !== 0) ws.terminate()
            } catch {
              // 已死
            }
          }
          room.lanes.clear()
          if (room.reorderTimer) {
            clearInterval(room.reorderTimer)
            room.reorderTimer = null
          }
          room.reorder.clear()
          // 同一设备的新连接接管时，旧房间已经被替换：控制端此刻挂在新房间里，
          // 再给它们发 host_offline 会把好好的画面打断（重启被控端时正好撞上）。
          const stillCurrent = userDeviceMap(userId).get(deviceId) === room
          forgetDevice(userId, room)
          if (!stillCurrent) return
          remotePowerManager.hostOffline(userId, deviceId)
          for (const viewer of room.viewers) {
            sendJson(viewer, { type: 'host_offline', deviceId })
            // 被控端重启（更新/断网重连）时，活着的控制端转回等待队列：
            // 新主连接上线后 drainPendingViewers 自动挂回并补发 paired(hostOnline=true)，
            // 页面无需手动重新连接就能恢复画面。
            const binding = viewerBindings.get(viewer)
            if (binding && viewer.readyState === 1) {
              binding.room = null
              pendingViewers.set(viewer, binding)
            }
          }
          for (const [pendingSocket, binding] of pendingViewers) {
            if (binding.userId === userId && binding.wantedDeviceId === deviceId) {
              sendJson(pendingSocket, { type: 'host_offline', deviceId })
            }
          }
        })

        socket.on('error', () => {
          // close 紧随其后，清理只在 close 里做一次
        })
        return
      }

      // 控制端
      const binding: ViewerBinding = {
        userId,
        wantedDeviceId: pairTarget
          ? pairTarget.deviceId
          : query.deviceId
            ? text(query.deviceId, '') || null
            : null,
        room: null,
      }
      const map = userDeviceMap(userId)
      const target = binding.wantedDeviceId ? map.get(binding.wantedDeviceId) : [...map.values()][0]
      if (target) {
        attachViewer(binding, socket, target)
      } else {
        pendingViewers.set(socket, binding)
        sendJson(socket, {
          type: 'paired',
          hostOnline: false,
          deviceId: binding.wantedDeviceId,
        })
      }
      viewerBindings.set(socket, binding)

      // 控制端下行保活：等待被控端上线时房间没有帧也没有回包，反代会把
      // 「服务端→客户端」方向的静默连接判死（Cloudflare 约 100 秒），表现就是
      // 一直「等待电脑上线」却反复重连。15 秒一条文本心跳成本可忽略。
      const viewerKeepalive = setInterval(() => {
        if (socket.readyState === 1) sendJson(socket, { type: 'keepalive', ts: Date.now() })
      }, 15_000)
      ;(viewerKeepalive as { unref?: () => void }).unref?.()

      socket.on('message', (data: Buffer, isBinary: boolean) => {
        // 手机原生预览纯下行收帧，反代会按「客户端→服务端」无数据帧约 100 秒断开；
        // 客户端每 10 秒发一条文本保活，服务端原路回执，两个方向都有数据帧。
        if (!isBinary && data[0] === 0x7b) {
          try {
            const msg = JSON.parse(data.toString()) as {
              type?: string
              t?: number
              transport?: string
              bitrateMbps?: number
              p2pOnly?: boolean
            }
            if (msg.type === 'start') {
              if (msg.p2pOnly === true) viewerP2POnly.add(socket)
              else viewerP2POnly.delete(socket)
              viewerTransports.set(socket, msg.transport === 'fmp4' ? 'fmp4' : 'avcc')
              viewerStartPayloads.set(socket, data.toString())
              if (
                typeof msg.bitrateMbps === 'number' &&
                Number.isFinite(msg.bitrateMbps) &&
                msg.bitrateMbps > 0
              ) {
                viewerBitrates.set(socket, msg.bitrateMbps)
              }
            }
            if (msg.type === 'stop') {
              // 控制端主动停流后不再需要补发：被控端重连不该把已停的流重新拉起。
              viewerStartPayloads.delete(socket)
            }
            if (msg.type === 'audio_start' && viewerP2POnly.has(socket)) {
              // 新版控制端只走点对点：音频同样不占平台带宽，直接在服务端拒绝开声。
              sendJson(socket, {
                type: 'audio_error',
                message: '平台不转发音频媒体，已关闭声音回传',
              })
              return
            }
            if (msg.type === 'viewer_keepalive') {
              sendJson(socket, { type: 'viewer_keepalive_ack', t: msg.t ?? Date.now() })
              return
            }
            if (msg.type === 'ping' && !binding.room) {
              // 被控端还没上线时由服务端先回 pong，保证「客户端→服务端→客户端」双向都有数据，
              // 不被中间层当空闲连接掐掉；真连上后被控端会回端到端延迟。
              sendJson(socket, { type: 'pong', t: msg.t ?? 0, waiting: true })
              return
            }
          } catch {
            // 不是合法 JSON 就当普通控制帧转发
          }
        }
        const room = binding.room
        if (room && room.socket.readyState === 1) {
          try {
            room.socket.send(data, { binary: isBinary })
          } catch {
            // 被控端正在断开，close 事件会负责收尾
          }
        }
      })

      socket.on('close', () => {
        clearInterval(viewerKeepalive)
        limiter.release(userId)
        pendingViewers.delete(socket)
        viewerBindings.delete(socket)
        const room = binding.room
        if (room) {
          room.viewers.delete(socket)
          // 只有最后一个控制端离开才通知被控端停流；多端同看（手机总览预览 + 电脑控制台）
          // 时先走的一方不能把剩下那方的画面掐断（2026-12-21）。
          if (room.viewers.size === 0 && room.socket.readyState === 1) {
            sendJson(room.socket, { type: 'viewer_left' })
          }
        }
      })

      socket.on('error', () => {
        // close 紧随其后，清理只在 close 里做一次
      })
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
