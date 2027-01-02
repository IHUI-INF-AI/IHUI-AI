// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「网络加速 · 8K」本机托管（桌面端独占）—— Web 侧窄桥。
 *
 * 命令名来自统一注册表 `DESKTOP_COMMANDS`，与 Rust `net_accel_*`、native_bridge 清单三处同名。
 * 真正干活的是 Rust 侧 `net_accel.rs`（准备证书/WARP 身份 → 起内置内核与加速器 → 切系统代理），
 * 这里只负责调用与类型收口；普通浏览器里这些函数不会被调用（卡片本身不渲染）。
 */
import { fetchApi } from './api'
import { isTauriRuntime } from './api-base-url'
import { DESKTOP_COMMANDS } from './desktop-commands'

/** 登录账号专属手机订阅地址（按 userId 固定派生，每 4 小时自动更新最新节点） */
export interface NetAccelSubscription {
  url: string
  autoUpdateHours?: number
  permanent?: boolean
}

/** 从登录态接口取当前账号专属的永久订阅地址；不是写死的公共地址。 */
export async function getNetAccelSubscription(): Promise<NetAccelSubscription> {
  const res = await fetchApi<NetAccelSubscription>('/net-accel/subscription', {
    cache: 'no-store',
  })
  if (!res.success || !res.data?.url) {
    throw new Error(res.success ? '订阅地址为空' : res.error || '获取个人订阅地址失败')
  }
  return res.data
}

export type NetAccelPhase = 'idle' | 'preparing' | 'starting' | 'running' | 'stopping' | 'error'

export type NetAccel8kPhase =
  | 'idle'
  | 'enabling'
  | 'probing'
  | 'switching'
  | 'opening'
  | 'loading'
  | 'tuning'
  | 'playing'
  | 'rotating'
  | 'ready'
  | 'error'

export interface NetAccel8kStatus {
  active: boolean
  phase: NetAccel8kPhase
  message: string
  node: string
  quality: string
  width: number
  height: number
  droppedFrames: number
  totalFrames: number
  bufferedSecs: number
  playing: boolean
  tried: number
  cleanNodes: number
  tabId: number | null
  url: string
  updatedAtMs: number
}

export interface NetAccelStatus {
  supported: boolean
  /** 用户上次是否开启（跨启动保留） */
  enabled: boolean
  /** 链路是否真的在跑（子进程活着 + 系统代理指向本机端口） */
  running: boolean
  phase: NetAccelPhase
  /** 进度 / 错误的人话说明 */
  message: string
  mixedPort: number
  apiPort: number
  accelPort: number
  /** 系统代理当前是否指向本机加速端口 */
  systemProxy: boolean
  /** 一键看 8K 在线视频守护状态（老版本桌面端可能没有） */
  watch?: NetAccel8kStatus
  /** 节点名单自动更新：最近一次成功更新时间（毫秒时间戳；0/缺省 = 还没自动更新过，用随包名单） */
  nodesUpdatedAtMs?: number
  /** 当前生效的节点数量（自动更新名单优先） */
  nodesCount?: number
  /** 桌面端新版本：总开关已自动完成 8K 干净节点优选（旧版没有该字段，保留旧按钮兜底） */
  auto8k?: boolean
  /** 真实 8K 速度区间：最近一次 8K 加速池实测速率（旧版单值，保留兼容） */
  liveSpeedMbps?: number
  /** 最近 5 次 8K 加速池实测的区间下限（Mbps） */
  liveSpeedMinMbps?: number
  /** 最近 5 次 8K 加速池实测的区间上限（Mbps） */
  liveSpeedMaxMbps?: number
  /** 当前区间包含的真实样本次数 */
  liveSpeedSamples?: number
  /** 样本已足够且区间下限达到 8K 稳定线（≥50 Mbps） */
  liveSpeedStable?: boolean
  /** 实测来源（如 80路8K加速池） */
  liveSpeedNode?: string
  /** 最近一次池实测成功时间（毫秒时间戳） */
  liveSpeedUpdatedAtMs?: number
}

type TauriInvoke = <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>

async function invokeCmd<T>(cmd: string): Promise<T> {
  if (!isTauriRuntime()) throw new Error('仅桌面端可用')
  const mod = await import('@tauri-apps/api/core')
  return (mod.invoke as TauriInvoke)(cmd) as Promise<T>
}

export function getNetAccelStatus(): Promise<NetAccelStatus> {
  return invokeCmd<NetAccelStatus>(DESKTOP_COMMANDS.netAccelStatus)
}

export function enableNetAccel(): Promise<NetAccelStatus> {
  return invokeCmd<NetAccelStatus>(DESKTOP_COMMANDS.netAccelEnable)
}

export function disableNetAccel(): Promise<NetAccelStatus> {
  return invokeCmd<NetAccelStatus>(DESKTOP_COMMANDS.netAccelDisable)
}

/** 一键看 8K 在线视频：自动开启加速、筛干净节点并打开 YouTube 8K 播放页（返回即时状态，进度轮询） */
export function watchNetAccel8k(): Promise<NetAccelStatus> {
  return invokeCmd<NetAccelStatus>(DESKTOP_COMMANDS.netAccelWatch8k)
}

/** 是否处于「正在准备/启动/停止」的过渡态（界面需要轮询直到出结果） */
export function isNetAccelBusyPhase(phase: NetAccelPhase | undefined): boolean {
  return phase === 'preparing' || phase === 'starting' || phase === 'stopping'
}

/** 一键看 8K 是否还在推进/守护中（需要持续轮询刷新画质与丢帧） */
export function isNetAccelWatchBusy(phase: NetAccel8kPhase | undefined): boolean {
  return (
    phase === 'enabling' ||
    phase === 'probing' ||
    phase === 'switching' ||
    phase === 'opening' ||
    phase === 'loading' ||
    phase === 'tuning' ||
    phase === 'rotating'
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
