// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 桌面端内置 Python 被控端引擎的 Web 侧薄封装（单一入口）。
 *
 * - 主机票由已登录的 Web 会话向 /remote/host-ticket 换取（30 天有效），
 *   Rust 侧只经 stdin 交给子进程，不落盘、不进命令行。
 * - 仅 Tauri 桌面端可用；浏览器访问时调用方先判 isTauri()。
 */

import { invoke } from '@tauri-apps/api/core'

import { fetchApi } from '@/lib/api'
import { DESKTOP_COMMANDS } from '@/lib/desktop-commands'

export interface RemoteHostEngineStatus {
  available: boolean
  running: boolean
  pid?: number | null
  /** Rust 侧记录的子进程启动时刻（Unix 毫秒）。 */
  startedAt?: number | null
  lastError?: string | null
}

export interface EnsureRemoteHostEngineParams {
  deviceId: string
  name: string
  wsBase: string
  apiBase?: string
  /** 强制换一张新票并重启内置被控端（用于临近 30 天有效期前的周期性续期）。 */
  forceRefresh?: boolean
}

/** 查询内置引擎状态；Tauri 命令不存在或调用失败返回 null（调用方回落 Rust 待命）。 */
export async function getRemoteHostEngineStatus(): Promise<RemoteHostEngineStatus | null> {
  try {
    return await invoke<RemoteHostEngineStatus>(DESKTOP_COMMANDS.remoteHostEngineStatus)
  } catch {
    return null
  }
}

/** 用当前登录会话换一枚长效主机票；未登录/网络失败返回 null，不弹窗不打扰。 */
export async function requestRemoteHostTicket(): Promise<string | null> {
  try {
    const res = await fetchApi<{ wsToken?: string }>('/remote/host-ticket', { method: 'POST' })
    return res.success && res.data?.wsToken ? res.data.wsToken : null
  } catch {
    return null
  }
}

/** 换票并确保内置被控端在跑；成功返回状态，失败返回 null（调用方回落 Rust 待命）。 */
export async function ensureRemoteHostEngine(
  params: EnsureRemoteHostEngineParams,
): Promise<RemoteHostEngineStatus | null> {
  if (!params.forceRefresh) {
    // 已在运行就直接复用：每次调用都换新票会让 Rust 侧发现指纹变化把被控端重启，
    // 手动点一次开关或进入远控页都可能让正在进行的远控闪断。
    const current = await getRemoteHostEngineStatus()
    if (current?.available && current.running) return current
  }
  const hostToken = await requestRemoteHostTicket()
  if (!hostToken) return null
  try {
    return await invoke<RemoteHostEngineStatus>(DESKTOP_COMMANDS.remoteHostEngineEnsure, {
      hostToken,
      deviceId: params.deviceId,
      name: params.name,
      apiBase: params.apiBase ?? window.location.origin,
      wsBase: params.wsBase,
    })
  } catch {
    return null
  }
}

/** 停掉内置被控端；失败静默（未启动或旧桌面端无此命令都按已停处理）。 */
export async function stopRemoteHostEngine(): Promise<void> {
  try {
    await invoke(DESKTOP_COMMANDS.remoteHostEngineStop)
  } catch {
    // 静默：调用方会继续尝试断开旧的 Rust 传输
  }
}
