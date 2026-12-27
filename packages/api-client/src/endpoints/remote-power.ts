// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 远程设备与远程电源端点（RP-64，Web / RN / 小程序共用）。
 * 本包零依赖约束：以下类型与 @ihui/shared/constants/remote-power 保持同形移植，消费侧不得再抄第三份。
 */
import type { ApiResult } from '@ihui/types'
import { fetchApi } from '../client.js'

export type RemotePowerAction = 'lock' | 'sleep' | 'hibernate' | 'shutdown' | 'reboot'
export type RemotePowerState =
  | 'online'
  | 'power_pending'
  | 'power_countdown'
  | 'shutting_down'
  | 'rebooting'
  | 'sleeping'
  | 'waking'
  | 'offline'
  | 'wake_failed'
export type RemotePowerMode = 'off' | 'simulate' | 'live'
export type RemotePowerSessionState = 'logged_in' | 'locked' | 'logged_out' | 'unknown'

export interface RemotePowerWolInfo {
  supported: boolean
  mac: string | null
  broadcast: string | null
  ipv4: string | null
  adapter: string | null
  relayEligible: boolean
}

export interface RemotePowerCapabilities {
  actions: RemotePowerAction[]
  cancellable: boolean
  sleepAvailable: boolean
  hibernationEnabled: boolean
  sessionState: RemotePowerSessionState
  powerMode: RemotePowerMode
  wol: RemotePowerWolInfo
  probedAt: number
}

export interface RemotePowerActiveRequest {
  requestId: string
  action: RemotePowerAction
  state: RemotePowerState
  delaySec: number
  expiresAt: number
  issuedAt: number
  cancellable: boolean
}

export interface RemotePowerDeviceView {
  deviceId: string
  name: string
  platform: string
  width: number | null
  height: number | null
  connectedAt: number
  viewers: number
  mac: string | null
  broadcast: string | null
  online: boolean
  powerState: RemotePowerState
  powerCapabilities: RemotePowerCapabilities
  supportsWake: boolean
  wakeRelayAvailable: boolean
  wakeUnavailableReason: 'no_mac' | 'no_relay' | 'wol_not_supported' | null
  lastSeenAt: number | null
  lastPowerAction: RemotePowerAction | null
  lastPowerErrorCode: string | null
  lastPowerFinishedAt: number | null
  activePowerRequest: RemotePowerActiveRequest | null
}

export interface RemotePowerIntentResult {
  intentId: string
  deviceId: string
  action: RemotePowerAction
  expiresAt: number
  confirmPhrase: string
}

export interface RemotePowerExecuteResult {
  requestId: string
  deviceId: string
  action: RemotePowerAction
  state: RemotePowerState
  delaySec: number
  expiresAt: number
  duplicate?: boolean
}

export interface RemotePowerCancelResult {
  requestId: string
  deviceId: string
  state: RemotePowerState
  status: 'cancelling' | 'cancelled'
}

export interface RemoteWakeResult {
  requestId: string
  deviceId: string
  via: string | null
  mac: string | null
  online: boolean
  status: 'online' | 'waking' | 'wake_failed'
  expiresAt: number | null
  relayDeviceId?: string | null
  attempts?: number
}

export class RemotePowerApiError extends Error {
  status?: number
  errorCode?: string

  constructor(message: string, status?: number, errorCode?: string) {
    super(message)
    this.name = 'RemotePowerApiError'
    this.status = status
    this.errorCode = errorCode
  }
}

type FailureLike = { error?: string; status?: number; errorCode?: string }

function unwrap<T>(result: ApiResult<T>, fallback: string): T {
  if (!result.success) {
    const failure = result as unknown as FailureLike
    throw new RemotePowerApiError(failure.error || fallback, failure.status, failure.errorCode)
  }
  return result.data
}

/** 设备列表（含远程电源字段）；includeOffline=true 时带上已知离线设备。 */
export async function listRemoteDevices(options: { includeOffline?: boolean } = {}): Promise<RemotePowerDeviceView[]> {
  const data = unwrap(
    await fetchApi<RemotePowerDeviceView[]>('/remote/devices', {
      params: options.includeOffline ? { includeOffline: '1' } : undefined,
    }),
    '获取远程设备列表失败',
  )
  return Array.isArray(data) ? data : []
}

/** 申请一次性电源操作凭证（60 秒有效，绑定设备与动作）。 */
export async function createRemotePowerIntent(
  deviceId: string,
  action: RemotePowerAction,
): Promise<RemotePowerIntentResult> {
  return unwrap(
    await fetchApi<RemotePowerIntentResult>(`/remote/devices/${encodeURIComponent(deviceId)}/power-intents`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),
    '申请电源操作确认失败',
  )
}

/** 提交已确认的电源操作；服务端下发倒计时并返回请求状态。 */
export async function executeRemotePower(
  deviceId: string,
  input: { intentId: string; action: RemotePowerAction; delaySec?: number },
): Promise<RemotePowerExecuteResult> {
  return unwrap(
    await fetchApi<RemotePowerExecuteResult>(`/remote/devices/${encodeURIComponent(deviceId)}/power`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
    '提交电源操作失败',
  )
}

/** 在倒计时内取消尚未执行的电源操作。 */
export async function cancelRemotePower(deviceId: string, requestId: string): Promise<RemotePowerCancelResult> {
  return unwrap(
    await fetchApi<RemotePowerCancelResult>(`/remote/devices/${encodeURIComponent(deviceId)}/power/cancel`, {
      method: 'POST',
      body: JSON.stringify({ requestId }),
    }),
    '取消电源操作失败',
  )
}

/** 请求同局域网中继代发远程开机魔术包。 */
export async function wakeRemoteDevice(deviceId: string): Promise<RemoteWakeResult> {
  return unwrap(
    await fetchApi<RemoteWakeResult>('/remote/wake', {
      method: 'POST',
      body: JSON.stringify({ deviceId }),
    }),
    '远程开机请求失败',
  )
}