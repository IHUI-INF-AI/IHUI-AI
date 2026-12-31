// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { remotePowerErrorMessageZh } from '@ihui/shared/constants/remote-power'
import type { RemotePowerAction, RemotePowerDeviceView } from '@ihui/shared/constants/remote-power'
import {
  cancelRemotePower,
  createRemotePowerIntent,
  executeRemotePower,
  listRemoteDevices,
  wakeRemoteDevice,
} from '@ihui/api-client'
import * as React from 'react'
import { invoke } from '@tauri-apps/api/core'
import {
  ensureRemoteHostEngine,
  getRemoteHostEngineStatus,
  stopRemoteHostEngine,
} from '@/lib/remote-host-engine'
import { fetchApi } from '@/lib/api'
import { DESKTOP_COMMANDS } from '@/lib/desktop-commands'
import {
  deviceIdentity,
  friendlyError,
  wsBaseUrl,
  type HostStatus,
  type KnownDevice,
  type OnlineDevice,
} from './remote-shared'

interface RemoteHostContext {
  tr: (key: string, values?: Record<string, string | number>) => string
  setMessage: (value: string) => void
}

function errorCodeOf(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined
  const code = (error as { errorCode?: unknown }).errorCode
  return typeof code === 'string' && code.trim() ? code : undefined
}

/** 电源错误统一用共享业务中文兜底；无错误码时退回友好网络错误，不暴露内部参数名/堆栈。 */
function powerErrorText(error: unknown, tr: RemoteHostContext['tr']): string {
  const code = errorCodeOf(error)
  if (code) return remotePowerErrorMessageZh(code)
  if (error && typeof error === 'object' && (error as { status?: unknown }).status === 401) {
    return remotePowerErrorMessageZh('unauthorized')
  }
  const detail = friendlyError(error)
  return detail || tr('powerGenericFailed')
}

export function useRemoteHostDevices(ctx: RemoteHostContext) {
  const { tr, setMessage } = ctx
  const [hostState, setHostState] = React.useState<'off' | 'connecting' | 'online'>('off')
  const [hostInfo, setHostInfo] = React.useState<HostStatus | null>(null)

  const hostOnline = React.useCallback(async (silent = false) => {
    setHostState('connecting')
    if (!silent) setMessage('')
    try {
      const engine = await getRemoteHostEngineStatus()
      if (engine?.available) {
        const me = deviceIdentity()
        const ensured = await ensureRemoteHostEngine({
          deviceId: me.id,
          name: me.name,
          apiBase: window.location.origin,
          wsBase: wsBaseUrl(),
        })
        if (ensured?.running) {
          setHostInfo(null)
          setHostState('online')
          return
        }
      }
      const res = await fetchApi<{ wsToken: string; expiresIn: number }>('/ws/ticket', {
        method: 'POST',
      })
      const ticket = res.success ? res.data?.wsToken : undefined
      if (!ticket) {
        throw new Error(res.success ? tr('ticketNeedsLoginHost') : res.error || tr('ticketFailed'))
      }
      const me = deviceIdentity()
      const params = new URLSearchParams({
        role: 'host',
        token: ticket,
        deviceId: me.id,
        name: me.name,
        platform: me.platform,
        width: String(me.width),
        height: String(me.height),
      })
      const url = `${wsBaseUrl()}/ws/remote?${params.toString()}`
      await invoke(DESKTOP_COMMANDS.remoteTransportConnect, { url })
      setHostState('online')
    } catch (e) {
      setHostState('off')
      // 2026-12-04 修: Tauri invoke 的 reject 是字符串不是 Error,原写法一律落到兜底文案,
      // 真实原因(如 ws 连不上 / 票据过期)被吞掉,联调时无法定位。
      if (silent) return
      const detail = typeof e === 'string' ? e : toFriendlyOr(e, '加载失败')
      setMessage(detail || tr('hostOnlineFailed'))
    }
  }, [])

  const hostOffline = React.useCallback(async () => {
    await stopRemoteHostEngine()
    try {
      await invoke(DESKTOP_COMMANDS.remoteTransportDisconnect)
    } catch {
      // 桌面端不在或通道已断，状态照常回落
    }
    setHostState('off')
    setHostInfo(null)
  }, [])

  React.useEffect(() => {
    if (hostState !== 'online') return
    const tick = async () => {
      try {
        const engine = await getRemoteHostEngineStatus()
        if (engine?.running) {
          setHostInfo(null)
          return
        }
        const s = await invoke<HostStatus>(DESKTOP_COMMANDS.remoteTransportStatus)
        setHostInfo(s)
        if (!s?.connected) setHostState('off')
      } catch {
        setHostState('off')
      }
    }
    const timer = window.setInterval(tick, 2000)
    return () => window.clearInterval(timer)
  }, [hostState])

  // 自动挂起待命由全局组件 AutoHostStandby 负责（任何页面登录后都会上线），
  // 这里不再重复触发，否则两处同时 invoke 会让被控端连了又断。

  // 自动待命可能已在内置 Python 被控端上线：进入远控页时把面板状态对齐，
  // 避免实际在线却显示“未开启”。
  React.useEffect(() => {
    let alive = true
    void getRemoteHostEngineStatus().then((engine) => {
      if (alive && engine?.available && engine.running) setHostState('online')
    })
    return () => {
      alive = false
    }
  }, [])

  // 控制端设备列表：3 秒一轮，在线 + 服务端已知离线设备一起拉取（不再从 localStorage 缓存 MAC）。
  const [devices, setDevices] = React.useState<OnlineDevice[]>([])
  const [offlineDevices, setOfflineDevices] = React.useState<KnownDevice[]>([])
  const [devicesKnown, setDevicesKnown] = React.useState(false)
  // 最近一次拉设备列表失败（限流/断网/未登录）：此时"没有在线电脑"只是没拿到，不是真的没有
  const [devicesError, setDevicesError] = React.useState(false)
  const [wakeMsg, setWakeMsg] = React.useState('')
  const [wakingId, setWakingId] = React.useState('')
  const [powerMsg, setPowerMsg] = React.useState('')
  const [powerBusyId, setPowerBusyId] = React.useState('')
  const [cancellingId, setCancellingId] = React.useState('')

  const refreshDevicesRef = React.useRef<() => void>(() => {})

  React.useEffect(() => {
    let alive = true
    let inFlight = false
    // 失败即指数退避（3→6→12 秒封顶），成功一次回到 3 秒；页面切回前台立即补拉一次，
    // 避免首屏偶发失败后用户长时间看到空白，也避免手动刷新只能干等下一轮计时。
    let delay = 3000
    let timer = 0
    const schedule = () => {
      if (!alive || inFlight) return
      timer = window.setTimeout(() => void pull(), delay)
    }
    const pull = async () => {
      if (inFlight) return
      if (document.hidden) {
        delay = 3000
        schedule()
        return
      }
      inFlight = true
      window.clearTimeout(timer)
      try {
        const list = await listRemoteDevices({ includeOffline: true })
        if (!alive) return
        delay = 3000
        const offline: RemotePowerDeviceView[] = []
        const online: RemotePowerDeviceView[] = []
        for (const item of list) {
          if (item.online) online.push(item)
          else offline.push(item)
        }
        setDevices(online)
        setOfflineDevices(offline.slice(0, 6))
        setDevicesKnown(true)
        setDevicesError(false)
      } catch {
        // 未登录、网络抖动或被限流：保留上一轮结果，不清空卡片，下次拉取往后推
        if (!alive) return
        setDevicesError(true)
        delay = Math.min(delay * 2, 12000)
      } finally {
        inFlight = false
        if (alive) schedule()
      }
    }
    const refresh = () => {
      if (document.hidden) return
      delay = 3000
      void pull()
    }
    refreshDevicesRef.current = refresh
    const onVisible = () => {
      if (document.hidden) return
      delay = 3000
      void pull()
    }
    document.addEventListener('visibilitychange', onVisible)
    void pull()
    return () => {
      alive = false
      refreshDevicesRef.current = () => {}
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  const refreshDevices = React.useCallback(() => {
    refreshDevicesRef.current()
  }, [])

  const offlineKnown = offlineDevices

  const wakeDevice = React.useCallback(
    async (k: KnownDevice) => {
      setWakingId(k.deviceId)
      setWakeMsg(tr('wakeSending', { name: k.name }))
      try {
        const result = await wakeRemoteDevice(k.deviceId)
        if (result.online) {
          setWakeMsg(tr('wakeOnline', { name: k.name }))
        } else {
          setWakeMsg(tr('wakeRequested', { name: k.name, via: result.via || tr('sameLanDevice') }))
        }
      } catch (e) {
        const code = errorCodeOf(e)
        setWakeMsg(
          code
            ? remotePowerErrorMessageZh(code)
            : tr('wakeRequestFailed', { error: powerErrorText(e, tr) }),
        )
      } finally {
        setWakingId('')
      }
    },
    [tr],
  )

  const submitPower = React.useCallback(
    async (deviceId: string, action: RemotePowerAction, delaySec: number): Promise<boolean> => {
      setPowerBusyId(deviceId)
      setPowerMsg('')
      try {
        const intent = await createRemotePowerIntent(deviceId, action)
        const exec = await executeRemotePower(deviceId, {
          intentId: intent.intentId,
          action,
          delaySec: action === 'lock' ? 0 : delaySec,
        })
        setDevices((prev) =>
          prev.map((d) => {
            if (d.deviceId !== deviceId) return d
            if (action === 'lock') {
              return {
                ...d,
                powerState: 'online',
                lastPowerAction: action,
                activePowerRequest: null,
              }
            }
            return {
              ...d,
              powerState: exec.state,
              lastPowerAction: action,
              activePowerRequest: {
                requestId: exec.requestId,
                action,
                state: exec.state,
                delaySec: exec.delaySec,
                expiresAt: exec.expiresAt,
                issuedAt: Date.now(),
                cancellable: true,
              },
            }
          }),
        )
        setPowerMsg(
          tr('powerRequested', {
            action: tr(`powerAction${action.charAt(0).toUpperCase()}${action.slice(1)}`),
          }),
        )
        return true
      } catch (e) {
        setPowerMsg(tr('powerRequestFailed', { error: powerErrorText(e, tr) }))
        return false
      } finally {
        setPowerBusyId('')
      }
    },
    [tr],
  )

  const cancelPower = React.useCallback(
    async (deviceId: string, requestId: string): Promise<void> => {
      setCancellingId(requestId)
      setPowerMsg('')
      try {
        await cancelRemotePower(deviceId, requestId)
        setDevices((prev) =>
          prev.map((d) =>
            d.deviceId === deviceId && d.activePowerRequest?.requestId === requestId
              ? { ...d, activePowerRequest: null, powerState: 'online' }
              : d,
          ),
        )
        setPowerMsg(tr('powerCancelRequested'))
      } catch (e) {
        setPowerMsg(tr('powerCancelFailed', { error: powerErrorText(e, tr) }))
      } finally {
        setCancellingId('')
      }
    },
    [tr],
  )

  // 手机 App 点某台设备进来时会带 ?device=<id>：列表一拉到就直接连，
  // 不用在手机上再点一次卡片；同一台只自动连一次，避免掉线后被反复重连。

  return {
    hostState,
    hostInfo,
    hostOnline,
    hostOffline,
    devices,
    setDevices,
    devicesKnown,
    setDevicesKnown,
    devicesError,
    refreshDevices,
    offlineKnown,
    wakeDevice,
    wakeMsg,
    wakingId,
    powerMsg,
    powerBusyId,
    cancellingId,
    submitPower,
    cancelPower,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
