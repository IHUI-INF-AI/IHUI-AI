// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​

'use client'

import * as React from 'react'
import { invoke } from '@tauri-apps/api/core'
import { fetchApi } from '@/lib/api'
import { DESKTOP_COMMANDS } from '@/lib/desktop-commands'
import {
  WOL_CACHE_KEY,
  deviceIdentity,
  friendlyError,
  wsBaseUrl,
  type HostStatus,
  type KnownDevice,
  type OnlineDevice,
} from './remote-shared'

export interface RemoteHostContext {
  tr: (key: string, values?: Record<string, string | number>) => string
  setMessage: (value: string) => void
}

export function useRemoteHostDevices(ctx: RemoteHostContext) {
  const { tr, setMessage } = ctx
  const [hostState, setHostState] = React.useState<'off' | 'connecting' | 'online'>('off')
  const [hostInfo, setHostInfo] = React.useState<HostStatus | null>(null)

  const hostOnline = React.useCallback(async (silent = false) => {
    setHostState('connecting')
    if (!silent) setMessage('')
    try {
      const res = await fetchApi<{ wsToken: string; expiresIn: number }>('/ws/ticket', {
        method: 'POST',
      })
      const ticket = res.success ? res.data?.wsToken : undefined
      if (!ticket) {
        throw new Error(
          res.success ? tr('ticketNeedsLoginHost') : res.error || tr('ticketFailed'),
        )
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
      const detail = typeof e === 'string' ? e : e instanceof Error ? e.message : String(e)
      setMessage(detail || tr('hostOnlineFailed'))
    }
  }, [])

  const hostOffline = React.useCallback(async () => {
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


  // 控制端设备列表：3 秒一轮，展示同账号下正在待命的电脑。
  const [devices, setDevices] = React.useState<OnlineDevice[]>([])
  const [devicesKnown, setDevicesKnown] = React.useState(false)
  // 最近一次拉设备列表失败（限流/断网/未登录）：此时"没有在线电脑"只是没拿到，不是真的没有
  const [devicesError, setDevicesError] = React.useState(false)
  // 远程开机：记住曾经在线过的设备（含 MAC），关机后仍能从这里发唤醒包
  const [knownDevices, setKnownDevices] = React.useState<KnownDevice[]>([])
  const [wakeMsg, setWakeMsg] = React.useState('')
  const [wakingId, setWakingId] = React.useState('')
  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(WOL_CACHE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as KnownDevice[]
      if (Array.isArray(parsed)) {
        setKnownDevices(parsed.filter((k) => k && k.deviceId && typeof k.mac === 'string' && k.mac))
      }
    } catch {
      // 缓存坏了就当没有
    }
  }, [])
  React.useEffect(() => {
    try {
      window.localStorage.setItem(WOL_CACHE_KEY, JSON.stringify(knownDevices.slice(0, 20)))
    } catch {
      // 隐私模式写不进 localStorage 也不影响在线功能
    }
  }, [knownDevices])
  React.useEffect(() => {
    let alive = true
    // 2026-12-14：原来固定 3 秒硬拉一次设备列表，被接口限流时页面只会一直写
    // 「请求过于频繁，请稍后再试」（多标签页 + 多设备一起轮询时尤其明显）。
    // 改成失败即指数退避（3→6→12→24→30 秒封顶），成功一次立刻回到 3 秒；
    // 页面切到后台就不拉，回到前台立即补一次。
    let delay = 3000
    let timer = 0
    const pull = async () => {
      if (document.hidden) {
        delay = 3000
        schedule()
        return
      }
      try {
        const res = await fetchApi<OnlineDevice[]>('/remote/devices')
        if (!alive) return
        delay = 3000
        if (res.success) {
          const list = Array.isArray(res.data) ? res.data : []
          setDevices(list)
          // 在线设备的 MAC/广播顺手记进缓存：等它关机，开机按钮才有据可依
          if (list.some((d) => d.mac)) {
            setKnownDevices((prev) => {
              const map = new Map(prev.map((k) => [k.deviceId, k]))
              for (const d of list) {
                if (d.mac) {
                  map.set(d.deviceId, {
                    deviceId: d.deviceId,
                    name: d.name,
                    mac: d.mac,
                    broadcast: d.broadcast || '255.255.255.255',
                    lastSeen: Date.now(),
                  })
                }
              }
              return [...map.values()].sort((a, b) => b.lastSeen - a.lastSeen)
            })
          }
        }
        setDevicesKnown(true)
        setDevicesError(false)
      } catch {
        // 未登录、网络抖动或被限流：保留上一轮结果，不清空卡片，下次拉取往后推
        setDevicesError(true)
        delay = Math.min(delay * 2, 30000)
      }
      schedule()
    }
    const schedule = () => {
      if (!alive) return
      timer = window.setTimeout(() => void pull(), delay)
    }
    const onVisible = () => {
      if (document.hidden) return
      window.clearTimeout(timer)
      delay = 3000
      schedule()
    }
    document.addEventListener('visibilitychange', onVisible)
    void pull()
    return () => {
      alive = false
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])


  const offlineKnown = React.useMemo(
    () => knownDevices.filter((k) => !devices.some((d) => d.deviceId === k.deviceId)).slice(0, 6),
    [knownDevices, devices],
  )


  const wakeDevice = React.useCallback(async (k: KnownDevice) => {
    setWakingId(k.deviceId)
    setWakeMsg(tr('wakeSending', { name: k.name }))
    try {
      const res = await fetchApi<{ via: string | null; mac: string | null; online: boolean }>(
        '/remote/wake',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId: k.deviceId }),
        },
      )
      if (res.success) {
        if (res.data?.online) {
          setWakeMsg(tr('wakeOnline', { name: k.name }))
        } else {
          setWakeMsg(
            tr('wakeBroadcast', { via: res.data?.via ?? tr('sameLanDevice'), mac: k.mac }),
          )
        }
      } else {
        setWakeMsg(
          res.error ? friendlyError(res.error) : tr('wakeFailHint'),
        )
      }
    } catch (e) {
      setWakeMsg(tr('wakeRequestFailed', { error: friendlyError(e) }))
    } finally {
      setWakingId('')
    }
  }, [])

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
    offlineKnown,
    wakeDevice,
    wakeMsg,
    wakingId,
  }
}
