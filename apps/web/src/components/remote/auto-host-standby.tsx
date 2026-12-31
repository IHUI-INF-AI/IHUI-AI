// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 桌面端登录后自动挂起被控端待命：手机或另一台电脑打开远程控制，就能在
// "同账号在线设备"里看到这台机器，点一下就进来，不需要有人在电脑前点按钮。
//
// 只在 Tauri 桌面端生效；浏览器里访问同一个页面不会把自己挂成被控端。
// 失败是静默的：没登录、后端没起来都只是这一轮不连，下一轮再说，不打扰用户。

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { invoke } from '@tauri-apps/api/core'

import { DESKTOP_COMMANDS } from '@/lib/desktop-commands'
import { isFastDirectWindow } from '@/lib/direct-route'
import { ensureRemoteHostEngine, getRemoteHostEngineStatus } from '@/lib/remote-host-engine'
import { isTauri } from '@/lib/tauri-bridge'

const DEVICE_ID_KEY = 'ihui.remote.deviceId'
/** 主机票 30 天有效：第 25 天提前续期，既留 5 天故障余量又把重启次数降到最低。 */
const ENGINE_TICKET_REFRESH_MS = 25 * 24 * 60 * 60 * 1000

function wsBaseUrl(): string {
  const { protocol, hostname, port, host } = window.location
  const scheme = protocol === 'https:' ? 'wss' : 'ws'
  // 2026-12-18:页面位于 IPv6 直连入口时,被控端待命信令也走同源直连
  if (isFastDirectWindow()) return `${scheme}://${host}`
  const explicit = process.env.NEXT_PUBLIC_WS_BASE_URL
  if (explicit) {
    // 环境里配的常是 http(s) 基址（NEXT_PUBLIC_WS_BASE_URL=http://127.0.0.1:8802），
    // 但 WebSocket 只认 ws/wss，原样传给 Rust 侧会得到 "URL scheme not supported"。
    return explicit
      .replace(/\/$/, '')
      .replace(/^http:/, 'ws:')
      .replace(/^https:/, 'wss:')
  }
  if (port === '3000') return `${scheme}://${hostname}:8080`
  return `${scheme}://${host}`
}

/** 本机身份：deviceId 持久化，重启不变；名字用平台 + 分辨率，方便人认。 */
function deviceIdentity(desktopSuffix: string) {
  let id = ''
  try {
    id = window.localStorage.getItem(DEVICE_ID_KEY) ?? ''
    if (!id) {
      id = window.crypto?.randomUUID?.() ?? `dev-${Date.now()}`
      window.localStorage.setItem(DEVICE_ID_KEY, id)
    }
  } catch {
    id = `dev-${Date.now()}`
  }
  const platform = navigator.platform || 'windows'
  const isWin = platform.includes('Win')
  return {
    id,
    name: `${isWin ? 'Windows' : platform} ${desktopSuffix}`,
    platform: isWin ? 'windows' : platform.toLowerCase(),
    width: window.screen?.width ?? 0,
    height: window.screen?.height ?? 0,
  }
}

export function AutoHostStandby() {
  const t = useTranslations('remote')
  // 产品语义：只要这台电脑在跑桌面端，就应当能被同账号其它端看到。
  // 因此这里**不拿 auth store 的登录态当闸门**（store 的恢复时机与 cookie 不同步，
  // 拿它当闸门会出现"cookie 明明有效、页面却一直不上线"）；换票本身就是鉴权，
  // 未登录必然拿不到票，退避重试即可，既无副作用也不会打扰用户。

  React.useEffect(() => {
    // 挂载即留痕：排障时一眼看出"组件到底跑没跑"。这是纯标记，不影响任何行为。
    document.documentElement.dataset.autoHostStandby = isTauri() ? 'tauri' : 'browser'
    if (!isTauri()) return
    let disposed = false
    let timer = 0
    let failures = 0

    /** 旧版本可能已把 Rust 待命连上：停掉它，避免同一台电脑重复上线。 */
    const dropLegacyRustTransport = async () => {
      try {
        const rust = await invoke<{ connected: boolean }>(DESKTOP_COMMANDS.remoteTransportStatus)
        if (rust?.connected) await invoke(DESKTOP_COMMANDS.remoteTransportDisconnect)
      } catch {
        // 旧桌面端没有 Rust 传输命令不影响内置引擎
      }
    }

    /** 优先走安装包内置的 Python 被控端（与高负载压测版同一份源码）。 */
    const engineRound = async (): Promise<boolean> => {
      const status = await getRemoteHostEngineStatus()
      if (!status?.available) return false
      // startedAt 来自 Rust 侧真实进程启动时刻，刷新页面/重挂载后仍准确，不会误重启。
      const age = status.startedAt ? Date.now() - status.startedAt : 0
      if (status.running && age < ENGINE_TICKET_REFRESH_MS) {
        await dropLegacyRustTransport()
        return true
      }
      const me = deviceIdentity(t('desktopSuffix'))
      const ensured = await ensureRemoteHostEngine({
        deviceId: me.id,
        name: me.name,
        apiBase: window.location.origin,
        wsBase: wsBaseUrl(),
        forceRefresh: true,
      })
      if (ensured?.running) {
        await dropLegacyRustTransport()
        return true
      }
      if (status.running) {
        // 续期换票/重启失败但旧进程仍活着：旧票还有 5 天余量，继续沿用，下轮再续；
        // 绝不能回落到 Rust 再挂一条同 deviceId 的连接。
        const after = await getRemoteHostEngineStatus()
        if (after?.running) {
          await dropLegacyRustTransport()
          return true
        }
      }
      return false
    }

    const rustStandbyRound = async () => {
      const status = await invoke<{ connected: boolean }>(DESKTOP_COMMANDS.remoteTransportStatus)
      if (!status?.connected) {
        // 换票必须带 X-Requested-With：后端 CSRF 防线认这个头，裸 POST 一律 403。
        // 同源相对路径，桌面 dev 壳与生产壳都靠 WebView 自带凭据（cookie）。
        const res = await fetch('/ws/ticket', {
          method: 'POST',
          credentials: 'include',
          headers: { 'X-Requested-With': 'XMLHttpRequest', 'content-type': 'application/json' },
        })
        const body = (await res.json().catch(() => null)) as {
          data?: { wsToken?: string }
        } | null
        const wsToken = body?.data?.wsToken
        if (wsToken) {
          const me = deviceIdentity(t('desktopSuffix'))
          const params = new URLSearchParams({
            role: 'host',
            token: wsToken,
            deviceId: me.id,
            name: me.name,
            platform: me.platform,
            width: String(me.width),
            height: String(me.height),
          })
          await invoke(DESKTOP_COMMANDS.remoteTransportConnect, {
            url: `${wsBaseUrl()}/ws/remote?${params.toString()}`,
          })
          failures = 0
        } else {
          // 没换到票 = 这台机器还没登录，按退避再来，不写登录态也不弹窗
          failures += 1
        }
      } else {
        failures = 0
      }
    }

    const round = async () => {
      try {
        if (await engineRound()) {
          failures = 0
        } else {
          // 内置引擎不可用/启动失败：回落到旧 Rust 待命，保证设备仍在线。
          await rustStandbyRound()
        }
      } catch {
        failures += 1
      }
      if (disposed) return
      const delay = failures ? Math.min(60_000, 5_000 * failures) : 15_000
      timer = window.setTimeout(round, delay)
    }

    timer = window.setTimeout(round, 1_500)
    return () => {
      disposed = true
      window.clearTimeout(timer)
    }
  }, [t])

  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
