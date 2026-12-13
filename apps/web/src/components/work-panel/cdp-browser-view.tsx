// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * CDP 浏览器视图(2026-07-31 立,P0 WorkPanel CDP 升级)
 *
 * 对齐 主流 AI IDE 内置浏览器:canvas 渲染后端 Chromium 推送的画面帧,
 * 鼠标/键盘/滚轮事件回传 WebSocket → 后端转发到真实 Chromium。
 *
 * 数据流:
 * - 后端定时截图轮询 → WebSocket 推送 JPEG base64 帧
 * - 前端 Image 解码 → canvas drawImage
 * - 鼠标事件 → 坐标转换(显示→设备) → WebSocket → CDP Input.dispatchMouseEvent
 * - 键盘事件 → key 映射 → WebSocket → CDP Input.dispatchKeyEvent
 *
 * 2026-07-31 完美化:
 * - hover 支持:mouseMoved 不再限于拖拽,节流 60ms 推送(覆盖 CSS hover/dropdown)
 * - 右键菜单:Back/Forward/Reload/Copy URL/Open External(对齐 Chrome 右键菜单)
 */

import * as React from 'react'
import { Button } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { createPortal } from 'react-dom'
import {
  Loader2,
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Copy,
  ExternalLink,
  MousePointerClick,
  PictureInPicture2,
} from 'lucide-react'

import { AnnotationStylePanel, type PickedVisualElement } from './annotation-style-panel'

import { buildBrowserWsUrl, setBrowserWsToken } from '@ihui/api-client'
import { useAuthStore } from '@/stores/auth'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { MENU_ITEM_CLASS, MENU_ITEM_ICON_CLASS } from '@/lib/menu-item'
import { boundedAppend, droppedNotice } from '@/lib/bounded-append'
import {
  closeBrowserPip,
  isBrowserPipOpen,
  isDocumentPictureInPictureSupported,
  openBrowserPipMonitor,
} from '@/lib/browser-pip'
import { useBrowserPipLabels } from '@/hooks/use-browser-pip-labels'
import { isTauri, openAiPipWindow, closeAiPipWindow } from '@/lib/tauri-bridge'

/** 层栈 id(见 @/lib/overlay-stack):画布右键菜单浮层 */
const CDP_CTX_MENU_OVERLAY_ID = 'cdp-browser-view-ctx-menu'

export interface CdpBrowserViewProps {
  /** Browser Hub 会话 ID(后端 createBrowserSession 返回) */
  sessionId: string
  /** 页面导航完成回调(传递最终 url + title) */
  onNavigation?: (url: string, title: string) => void
  /** 首帧渲染成功回调(等价于 iframe 的 onLoad) */
  onLoaded?: () => void
  /** 连接失败回调(等价于 iframe 的 onError) */
  onFailed?: (error: string) => void
  /** 右键菜单 - 后退(不传则隐藏该项) */
  onBack?: () => void
  /** 右键菜单 - 前进(不传则隐藏该项) */
  onForward?: () => void
  /** 右键菜单 - 刷新(不传则隐藏该项) */
  onReload?: () => void
  /** 右键菜单 - 在外部浏览器打开(不传则隐藏该项) */
  onOpenExternal?: () => void
  /** 当前 URL(用于右键菜单"复制链接") */
  currentUrl?: string
}

/** 计算修饰键 bitmask(CDP 协议:Alt=1, Ctrl=2, Meta=4, Shift=8) */
function getModifiers(e: React.MouseEvent | React.KeyboardEvent): number {
  let mods = 0
  if (e.altKey) mods |= 1
  if (e.ctrlKey) mods |= 2
  if (e.metaKey) mods |= 4
  if (e.shiftKey) mods |= 8
  return mods
}

/** 浏览器 key → CDP key 映射(大部分 key 直接可用,少数需转换) */
const KEY_MAP: Record<string, string> = {
  ' ': 'Space',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  Delete: 'Delete',
  Escape: 'Escape',
  Enter: 'Enter',
  Tab: 'Tab',
  Backspace: 'Backspace',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  Control: 'Control',
  Shift: 'Shift',
  Alt: 'Alt',
  Meta: 'Meta',
}

function mapKey(key: string): string {
  return KEY_MAP[key] ?? key
}

// ---- D42 浏览器视觉标注(G-50):复用既有 execute/execute_result 通道注入点选 ----

/** 注入:点选模式安装脚本(捕获态 hover 高亮 + click 采集,幂等;重复安装零副作用) */
const PICK_INSTALL_SCRIPT = `(() => {
  const w = window
  if (w.__ihuiPickInstalled) { w.__ihuiPick = null; return 'ok' }
  w.__ihuiPickInstalled = true
  const style = document.createElement('style')
  style.id = 'ihui-pick-style'
  // 该样式表注入的是**用户正在浏览的外部页面**,站方自己的 cursor/outline 规则
  // 特异度不可知,不加 !important 则点选态高亮会被静默吃掉(功能不可用而非样式微差)。
  style.textContent = '*{cursor:crosshair!important;/*!ihui-allow-important:压过被点选外部页面自带的cursor*/}.ihui-pick-hl{outline:2px solid #6366f1!important;outline-offset:-1px!important;/*!ihui-allow-important:压过被点选外部页面自带的outline*/}' // -- ihui-allow-important: 注入外部页面的点选态高亮,必须压过站方自带 cursor/outline
  document.head.appendChild(style)
  let prev = null
  const clearHl = () => { if (prev) { prev.classList.remove('ihui-pick-hl'); prev = null } }
  document.addEventListener('mouseover', (e) => {
    if (!document.getElementById('ihui-pick-style')) return
    clearHl()
    prev = e.target
    prev.classList.add('ihui-pick-hl')
  }, true)
  document.addEventListener('click', (e) => {
    if (!document.getElementById('ihui-pick-style')) return
    e.preventDefault()
    e.stopPropagation()
    const el = e.target
    if (!(el instanceof Element)) return
    let s = el.tagName.toLowerCase()
    if (el.id) s += '#' + el.id
    else {
      const c = typeof el.className === 'string' ? el.className.trim().split(/\\s+/)[0] : ''
      if (c) s += '.' + c
    }
    const text = (el.innerText || '').trim().slice(0, 80)
    const cs = getComputedStyle(el)
    w.__ihuiPick = {
      selector: s,
      textExcerpt: text,
      signature: s + '|' + text,
      styles: {
        color: cs.color,
        backgroundColor: cs.backgroundColor,
        border: cs.borderStyle === 'none' ? 'none' : cs.borderWidth + ' ' + cs.borderStyle + ' ' + cs.borderColor,
        borderRadius: cs.borderRadius,
        fontSize: cs.fontSize,
        margin: cs.margin,
        padding: cs.padding,
      },
    }
  }, true)
  return 'ok'
})()`

/** 注入:读取并清空点选结果(read-and-clear,轮询一次一取) */
const PICK_READ_SCRIPT = `(() => { const p = window.__ihuiPick || null; window.__ihuiPick = null; return p ? JSON.stringify(p) : 'null' })()`

/** 注入:退出点选模式(摘样式表,清结果;监听器保留但被 ihui-pick-style 哨兵短路) */
const PICK_REMOVE_SCRIPT = `(() => { const st = document.getElementById('ihui-pick-style'); if (st) st.remove(); window.__ihuiPick = null; return 'ok' })()`

/** ④ stale 重查脚本:selector 存在性 + 签名(选择器+文本指纹)比对 */
function buildRecheckScript(el: PickedVisualElement): string {
  const sel = JSON.stringify(el.selector)
  const sig = JSON.stringify(el.signature)
  return `(() => {
  const el = document.querySelector(${sel})
  if (!el) return JSON.stringify({ match: false })
  let s = el.tagName.toLowerCase()
  if (el.id) s += '#' + el.id
  else {
    const c = typeof el.className === 'string' ? el.className.trim().split(/\\s+/)[0] : ''
    if (c) s += '.' + c
  }
  const text = (el.innerText || '').trim().slice(0, 80)
  return JSON.stringify({ match: s + '|' + text === ${sig} })
})()`
}

export function CdpBrowserView({
  sessionId,
  onNavigation,
  onLoaded,
  onFailed,
  onBack,
  onForward,
  onReload,
  onOpenExternal,
  currentUrl,
}: CdpBrowserViewProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const wsRef = React.useRef<WebSocket | null>(null)
  const imgRef = React.useRef<HTMLImageElement | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const hasFirstFrame = React.useRef(false)
  // 视口容器 ref(2026-08-17):ResizeObserver 将容器尺寸同步给后端 → 1:1 无缩放
  const containerRef = React.useRef<HTMLDivElement>(null)

  // hover 节流:last mouseMoved 发送时间(ms),60ms 节流覆盖 CSS hover/dropdown
  const lastMoveRef = React.useRef(0)
  const MOUSE_MOVE_THROTTLE_MS = 60

  // 右键菜单状态
  const [ctxMenu, setCtxMenu] = React.useState<{ x: number; y: number } | null>(null)
  const [copied, setCopied] = React.useState(false)
  // 2026-08-17:交互受限提示条(扫码登录只需展示二维码,用户用手机扫;避免误以为可随意点击)
  const [hintDismissed, setHintDismissed] = React.useState(false)
  const t = useTranslations('workPanel')
  const ta = useTranslations('a11y')
  const tv = useTranslations('visualAnnotation')

  // D42 浏览器视觉标注(2026-09-24):点选模式开关 + 注入/轮询 + 选中元素
  const [pickMode, setPickMode] = React.useState(false)
  const [picked, setPicked] = React.useState<PickedVisualElement | null>(null)
  // execute 串行队列:execute_result 按 ws 连接广播,并发 execute 会串结果 → 链式排队
  const execQueueRef = React.useRef<Promise<unknown>>(Promise.resolve())
  const executeJson = React.useCallback((script: string): Promise<string | null> => {
    const run = (): Promise<string | null> => {
      const ws = wsRef.current
      if (!ws || ws.readyState !== WebSocket.OPEN) return Promise.resolve(null)
      return new Promise((resolve) => {
        const onMsg = (e: MessageEvent) => {
          try {
            const m = JSON.parse(e.data as string) as { type?: string; data?: unknown }
            if (m.type === 'execute_result') {
              ws.removeEventListener('message', onMsg)
              window.clearTimeout(fallback)
              resolve(typeof m.data === 'string' ? m.data : JSON.stringify(m.data))
            }
          } catch {
            /* ignore */
          }
        }
        const fallback = window.setTimeout(() => {
          ws.removeEventListener('message', onMsg)
          resolve(null)
        }, 3000)
        ws.addEventListener('message', onMsg)
        ws.send(JSON.stringify({ type: 'execute', script }))
      })
    }
    const next = execQueueRef.current.then(run, run)
    execQueueRef.current = next.catch(() => null)
    return next
  }, [])

  // 点选模式:注入安装脚本 + 600ms 轮询 read-and-clear;退出时摘除样式表
  React.useEffect(() => {
    if (!pickMode) return
    const ws = wsRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN) return
    void executeJson(PICK_INSTALL_SCRIPT)
    let busy = false
    const timer = window.setInterval(() => {
      if (busy) return
      busy = true
      void executeJson(PICK_READ_SCRIPT).then((out) => {
        busy = false
        if (out && out !== 'null') {
          try {
            setPicked(JSON.parse(out) as PickedVisualElement)
          } catch {
            /* ignore */
          }
        }
      })
    }, 600)
    return () => {
      window.clearInterval(timer)
      void executeJson(PICK_REMOVE_SCRIPT)
    }
  }, [pickMode, executeJson, sessionId])

  // ④ stale 重查:注入比对脚本,selector 不存在或签名不一致 → 已失效
  const recheckStale = React.useCallback(
    async (el: PickedVisualElement): Promise<boolean> => {
      const out = await executeJson(buildRecheckScript(el))
      try {
        const m = JSON.parse(out ?? '') as { match?: boolean }
        return m.match === false
      } catch {
        return false
      }
    },
    [executeJson],
  )

  // 开发者工具(2026-08-17):控制台日志 + JS 执行(类似 F12)
  const [devToolsOpen, setDevToolsOpen] = React.useState(false)
  // 2026-11-24:画中画监看 —— 只读浮窗,独立 WS 收帧,不抢主窗口输入
  const [pipSupported, setPipSupported] = React.useState(false)
  const [pipOn, setPipOn] = React.useState(false)
  const pipSessionRef = React.useRef<string | null>(null)
  const nativePipSessionsRef = React.useRef<Set<string>>(new Set())
  const currentSessionRef = React.useRef(sessionId)
  currentSessionRef.current = sessionId
  const pipLabels = useBrowserPipLabels()
  React.useEffect(() => {
    pipSessionRef.current = null
    // Tauri 内 Document PiP 不支持,但独立 AI 画中画窗支持;两次能力探测合并,
    // 按钮不再因为浏览器 API 缺失而消失。
    setPipSupported(isTauri() || isDocumentPictureInPictureSupported())
  }, [])
  React.useEffect(() => {
    if (!isTauri()) return
    let disposed = false
    const unlisteners: Array<() => void> = []
    void Promise.all([
      import('@tauri-apps/api/event').then(({ listen }) =>
        listen<{ sessionId?: string }>('browser-pip://closed', (event) => {
          const closed = event.payload?.sessionId
          if (closed) nativePipSessionsRef.current.delete(closed)
          setPipOn(nativePipSessionsRef.current.has(currentSessionRef.current))
        }),
      ),
      import('@tauri-apps/api/event').then(({ listen }) =>
        listen<{ sessionId?: string }>('browser-pip://handover', (event) => {
          const closed = event.payload?.sessionId
          if (closed) nativePipSessionsRef.current.delete(closed)
          setPipOn(nativePipSessionsRef.current.has(currentSessionRef.current))
          canvasRef.current?.focus()
        }),
      ),
    ]).then((listeners) => {
      if (disposed) {
        listeners.forEach((unlisten) => unlisten())
      } else {
        unlisteners.push(...listeners)
      }
    })
    return () => {
      disposed = true
      unlisteners.forEach((unlisten) => unlisten())
    }
  }, [])
  // 切 tab(sessionId 变更)只复位当前会话的按钮态;不再关掉其他会话的监看窗。
  // 多窗后 A 会话的浮窗要能在用户切到 B 时继续看,这是 TRAE 单例浮窗没有的。
  React.useEffect(() => {
    if (pipSessionRef.current && pipSessionRef.current !== sessionId) {
      closeBrowserPip()
      pipSessionRef.current = null
    }
    setPipOn(nativePipSessionsRef.current.has(sessionId))
  }, [sessionId])
  const [jsCode, setJsCode] = React.useState('')
  const [jsResult, setJsResult] = React.useState('')
  const [consoleBuf, setConsoleBuf] = React.useState<{ logs: string[]; dropped: number }>({
    logs: [],
    dropped: 0,
  })
  const consoleLogs = consoleBuf.logs
  const droppedLogs = consoleBuf.dropped
  const runJs = React.useCallback(() => {
    const ws = wsRef.current
    if (!ws || !jsCode.trim()) return
    const script = jsCode.trim()
    const onResult = (e: MessageEvent) => {
      try {
        const m = JSON.parse(e.data as string)
        if (m.type === 'execute_result') {
          setJsResult(typeof m.data === 'string' ? m.data : JSON.stringify(m.data, null, 2))
          ws.removeEventListener('message', onResult)
          window.clearTimeout(fallback)
        } else if (m.type === 'error' && m.event === 'execute') {
          setJsResult(t('jsExecFailed', { message: m.message ?? ta('unknownError') }))
          ws.removeEventListener('message', onResult)
          window.clearTimeout(fallback)
        }
      } catch {
        /* ignore */
      }
    }
    // BUG-58:与 executeJson 同形态的 3s 兜底 —— 远端不回包时必须主动摘除监听,
    // 否则该 listener 永久挂在 socket 上,下次执行多个 listener 会同时命中同一条
    // execute_result,把旧结果写进本次。超时不静默,复用既有失败文案通道给可见结果。
    const fallback = window.setTimeout(() => {
      ws.removeEventListener('message', onResult)
      setJsResult(t('jsExecFailed', { message: ta('unknownError') }))
    }, 3000)
    ws.addEventListener('message', onResult)
    ws.send(JSON.stringify({ type: 'execute', script }))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- next-intl 4.13.4 的 t 每次渲染换新引用(实测 same=false),补进依赖会让本 effect 每渲染重跑
  }, [jsCode])

  // 回调 ref(避免 effect 依赖变化导致 WebSocket 重连)
  const cbRefs = React.useRef({ onNavigation, onLoaded, onFailed })
  React.useEffect(() => {
    cbRefs.current = { onNavigation, onLoaded, onFailed }
  })

  // 视口同步(2026-08-17 1:1 无缩放):前端容器尺寸 → 后端 Playwright 视口。
  // 关键:仅当 WS 处于 OPEN **且实际发送**后才记录 key —— 否则 mount 时 WS 未连接
  // 首帧 set_viewport 静默丢失(若提前记录 key,连接后不再补发 → 缩放/letterbox 复现)。
  // WS onopen 时由连接 effect 调用补发,容器 resize 时由 ResizeObserver 调用。
  const viewportSentRef = React.useRef('')
  const syncViewport = React.useCallback(() => {
    const container = containerRef.current
    const ws = wsRef.current
    if (!container || !ws || ws.readyState !== WebSocket.OPEN) return
    const w = container.clientWidth
    const h = container.clientHeight
    if (w <= 0 || h <= 0) return
    const key = `${w}x${h}`
    if (viewportSentRef.current === key) return
    viewportSentRef.current = key
    ws.send(JSON.stringify({ type: 'set_viewport', width: w, height: h }))
  }, [])

  // 建立 WebSocket 连接 + 接收画面帧
  // disposed flag:防止 React StrictMode 双渲染(dev 模式 mount→unmount→mount)
  // 导致第一个 WebSocket 被 cleanup 关闭后,onerror/onclose 仍触发 store.onFailed
  // → onFailed 又创建新 CDP 会话 → 竞态条件 → 显示"浏览器连接失败"
  React.useEffect(() => {
    setLoading(true)
    setError(null)
    hasFirstFrame.current = false
    // 新会话 → 重置已同步视口标记(后端新会话默认视口可能 ≠ 容器尺寸)
    viewportSentRef.current = ''

    // P0-4(2026-08-05):ai-service WS 握手要求 access token,连接前注入当前 token
    setBrowserWsToken(useAuthStore.getState().token ?? '')
    const wsUrl = buildBrowserWsUrl(sessionId)
    let ws: WebSocket
    try {
      ws = new WebSocket(wsUrl)
    } catch (e) {
      const msg = e instanceof Error ? e.message : t('wsCreateFailed')
      setError(msg)
      cbRefs.current.onFailed?.(msg)
      return
    }
    wsRef.current = ws

    // disposed=true 后所有 ws 回调静默 return,不触发 setState / onFailed
    let disposed = false

    // 2026-08-17:连接建立后再同步视口(mount 时 WS 未 OPEN,syncViewport 跳过且不记录 key)
    ws.onopen = () => {
      if (disposed) return
      syncViewport()
    }

    ws.onmessage = (event) => {
      if (disposed) return
      try {
        const msg = JSON.parse(event.data as string) as {
          type: string
          data?: string
          metadata?: { device_width?: number; device_height?: number }
          url?: string
          title?: string
          message?: string
        }
        if (msg.type === 'frame' && msg.data) {
          // 复用 Image 对象(设置新 src 会取消旧加载,自动节流到最新帧)
          const img = imgRef.current ?? new Image()
          img.onload = () => {
            if (disposed) return
            const canvas = canvasRef.current
            if (!canvas) return
            const ctx = canvas.getContext('2d')
            if (!ctx) return
            const dw = msg.metadata?.device_width ?? 1280
            const dh = msg.metadata?.device_height ?? 720
            if (canvas.width !== dw) canvas.width = dw
            if (canvas.height !== dh) canvas.height = dh
            ctx.drawImage(img, 0, 0, dw, dh)
            if (!hasFirstFrame.current) {
              hasFirstFrame.current = true
              setLoading(false)
              cbRefs.current.onLoaded?.()
            }
          }
          img.src = `data:image/jpeg;base64,${msg.data}`
          imgRef.current = img
        } else if (msg.type === 'navigation' && msg.url) {
          if (disposed) return
          cbRefs.current.onNavigation?.(msg.url, msg.title ?? '')
        }
      } catch {
        // 静默处理解析错误
      }
    }

    ws.onerror = () => {
      if (disposed) return
      // 检查 ai-service 是否在线(给用户更有用的错误提示)
      const msg = t('connectFailed')
      setError(msg)
      cbRefs.current.onFailed?.(msg)
    }

    ws.onclose = (e) => {
      if (disposed) return
      if (e.code !== 1000 && !hasFirstFrame.current) {
        const msg = e.reason || t('connectionClosed')
        setError(msg)
        cbRefs.current.onFailed?.(msg)
      }
    }

    return () => {
      disposed = true
      ws.close()
      wsRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- next-intl 4.13.4 的 t 每次渲染换新引用(实测 same=false),补进依赖会让本 effect 每渲染重跑
  }, [sessionId, syncViewport])

  // 坐标转换:canvas 显示坐标 → 设备坐标(后端 Chromium 视口)
  // 2026-08-17 重构:视口实时同步为前端容器尺寸(WS set_viewport) → 截图 = 容器 = canvas,
  // **1:1 无缩放、无 letterbox** —— 像正常浏览器一样,点哪打哪(device = clientX)。
  // 容器 resize 时通过 WS 通知后端调整 Playwright 视口,截图帧按新尺寸推送。
  React.useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const ro = new ResizeObserver(syncViewport)
    ro.observe(container)
    return () => ro.disconnect()
  }, [syncViewport])

  const toDeviceCoords = React.useCallback((clientX: number, clientY: number) => {
    // 视口 = 容器(canvas 1:1),CSS 坐标 = 设备坐标
    return { x: clientX, y: clientY }
  }, [])

  const sendMouse = React.useCallback(
    (
      e: React.MouseEvent<HTMLCanvasElement>,
      eventType: 'mousePressed' | 'mouseReleased' | 'mouseMoved',
      clickCount: number,
    ) => {
      e.preventDefault()
      const { x, y } = toDeviceCoords(e.clientX, e.clientY)
      const button = e.button === 2 ? 'right' : e.button === 1 ? 'middle' : 'left'
      // 2026-08-17 调试:扫码登录"点不了按钮"排查 — 记录点击坐标与 WS 状态(控制台可见)
      const log = `[cdp-browser-view] ${eventType} client=(${Math.round(e.clientX)},${Math.round(e.clientY)}) device=(${Math.round(x)},${Math.round(y)}) ws=${wsRef.current ? 'connected' : 'NULL'}`
      console.info(log)
      // G-641:控制台日志上限 60 条,溢出丢最旧的条数必须入账(静默变短 = 伪造完整性),
      // 渲染面在 droppedLogs>0 时追加 "…(dropped N)" 计数行。
      setConsoleBuf((prev) => {
        const { items, dropped } = boundedAppend(prev.logs, log, 60)
        return { logs: items, dropped: prev.dropped + dropped }
      })
      wsRef.current?.send(
        JSON.stringify({
          type: 'mouse',
          x,
          y,
          button: eventType === 'mouseMoved' ? 'none' : button,
          event_type: eventType,
          click_count: clickCount,
          modifiers: getModifiers(e),
        }),
      )
    },
    [toDeviceCoords],
  )

  const handleMouseDown = React.useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      // 点击 canvas 获取焦点(键盘事件需要)
      e.currentTarget.focus()
      sendMouse(e, 'mousePressed', 1)
    },
    [sendMouse],
  )

  const handleMouseUp = React.useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => sendMouse(e, 'mouseReleased', 1),
    [sendMouse],
  )

  const handleMouseMove = React.useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      // 2026-07-31 完美化:hover 支持
      // 原实现仅拖拽时发送 mouseMoved(buttons===0 跳过),导致 CSS hover/dropdown 无法触发
      // 现改为:始终发送,但节流 60ms(~16fps),避免高频 mouseMoved 淹没 WebSocket
      // 拖拽时(buttons>0)不节流,保证拖拽轨迹流畅
      const now = Date.now()
      if (e.buttons === 0) {
        // 纯 hover:节流
        if (now - lastMoveRef.current < MOUSE_MOVE_THROTTLE_MS) return
        lastMoveRef.current = now
      }
      sendMouse(e, 'mouseMoved', 0)
    },
    [sendMouse],
  )

  const handleWheel = React.useCallback(
    (e: React.WheelEvent<HTMLCanvasElement>) => {
      e.preventDefault()
      const { x, y } = toDeviceCoords(e.clientX, e.clientY)
      wsRef.current?.send(
        JSON.stringify({
          type: 'wheel',
          x,
          y,
          delta_x: e.deltaX,
          delta_y: e.deltaY,
        }),
      )
    },
    [toDeviceCoords],
  )

  const handleKeyDown = React.useCallback((e: React.KeyboardEvent<HTMLCanvasElement>) => {
    // 阻止浏览器快捷键(Ctrl+R/F5 等)干扰 CDP 浏览器
    const key = (e.key ?? '').toLowerCase() // WebView2 偶发 key 为 undefined(IME/合成事件)
    if (e.ctrlKey && ['r', 'w', 'n', 't', 'f'].includes(key)) {
      e.preventDefault()
    } else if (e.key === 'F12') {
      // 2026-08-17:F12 切换开发者工具(代替原生 DevTools,与浮动 </> 按钮等价)
      e.preventDefault()
      setDevToolsOpen((o) => !o)
    } else if (['F5', 'F11'].includes(e.key)) {
      e.preventDefault()
    } else {
      e.preventDefault()
    }
    wsRef.current?.send(
      JSON.stringify({
        type: 'key',
        key: mapKey(e.key),
        event_type: 'keyDown',
        modifiers: getModifiers(e),
        text: e.key.length === 1 ? e.key : undefined,
      }),
    )
  }, [])

  const handleKeyUp = React.useCallback((e: React.KeyboardEvent<HTMLCanvasElement>) => {
    e.preventDefault()
    wsRef.current?.send(
      JSON.stringify({
        type: 'key',
        key: mapKey(e.key),
        event_type: 'keyUp',
        modifiers: getModifiers(e),
      }),
    )
  }, [])

  // 右键菜单:阻止默认 + 弹出自定义菜单
  const handleContextMenu = React.useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      e.preventDefault()
      // 先发送右键点击到 CDP(让页面触发 contextmenu 事件)
      sendMouse(e, 'mousePressed', 1)
      // 弹出菜单(fixed 定位,避免 overflow 裁剪)
      setCtxMenu({ x: e.clientX, y: e.clientY })
    },
    [sendMouse],
  )

  // 右键菜单:点击外部/ESC 关闭
  React.useEffect(() => {
    if (!ctxMenu) return
    const close = () => setCtxMenu(null)
    pushOverlay(CDP_CTX_MENU_OVERLAY_ID)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!isTopOverlay(CDP_CTX_MENU_OVERLAY_ID)) return
        setCtxMenu(null)
      }
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      popOverlay(CDP_CTX_MENU_OVERLAY_ID)
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [ctxMenu])

  // 右键菜单:复制链接
  const handleCopyUrl = React.useCallback(async () => {
    if (!currentUrl) return
    try {
      await navigator.clipboard.writeText(currentUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard 不可用时静默
    }
    setCtxMenu(null)
  }, [currentUrl])

  // 右键菜单项
  const menuItems = React.useMemo(() => {
    const items: Array<{
      key: string
      label: string
      icon: typeof ArrowLeft
      onClick: () => void
      disabled?: boolean
    }> = []
    if (onBack) {
      items.push({
        key: 'back',
        label: t('back'),
        icon: ArrowLeft,
        onClick: () => {
          onBack()
          setCtxMenu(null)
        },
      })
    }
    if (onForward) {
      items.push({
        key: 'forward',
        label: t('forward'),
        icon: ArrowRight,
        onClick: () => {
          onForward()
          setCtxMenu(null)
        },
      })
    }
    if (onReload) {
      items.push({
        key: 'reload',
        label: t('reload'),
        icon: RotateCw,
        onClick: () => {
          onReload()
          setCtxMenu(null)
        },
      })
    }
    if (currentUrl) {
      items.push({
        key: 'copy',
        label: copied ? t('linkCopied') : t('copyLink'),
        icon: Copy,
        onClick: handleCopyUrl,
      })
    }
    if (onOpenExternal) {
      items.push({
        key: 'external',
        label: t('openExternal'),
        icon: ExternalLink,
        onClick: () => {
          onOpenExternal()
          setCtxMenu(null)
        },
      })
    }
    return items
    // eslint-disable-next-line react-hooks/exhaustive-deps -- next-intl 4.13.4 的 t 每次渲染换新引用(实测 same=false),补进依赖会让本 effect 每渲染重跑
  }, [onBack, onForward, onReload, onOpenExternal, currentUrl, copied, handleCopyUrl])

  const handleTogglePip = React.useCallback(() => {
    if (isTauri()) {
      // 桌面端:Document PiP 在 WebView2 内不可用,改开独立 AI 画中画窗。
      // 该窗口加载 /browser-pip?session=<id>,自己连 Browser Hub,任务条/检查点/
      // 「已处理,继续」都在;主窗按钮只负责开/关。
      if (nativePipSessionsRef.current.has(sessionId)) {
        void closeAiPipWindow(sessionId)
          .then(() => {
            nativePipSessionsRef.current.delete(sessionId)
            setPipOn(nativePipSessionsRef.current.has(currentSessionRef.current))
          })
          .catch(() => {
            /* 窗口已不在时保持按钮原态,由 closed 事件兜底 */
          })
      } else {
        void openAiPipWindow(sessionId, useAuthStore.getState().token ?? '')
          .then(() => {
            nativePipSessionsRef.current.add(sessionId)
            setPipOn(nativePipSessionsRef.current.has(currentSessionRef.current))
          })
          .catch(() => {
            /* 打开失败不置 active;主面板继续可用 */
          })
      }
      return
    }
    if (isBrowserPipOpen()) {
      closeBrowserPip()
      pipSessionRef.current = null
      setPipOn(false)
      return
    }
    void openBrowserPipMonitor({
      sessionId,
      labels: pipLabels,
      onHandover: () => {
        pipSessionRef.current = null
        setPipOn(false)
        canvasRef.current?.focus()
      },
      onClose: () => {
        pipSessionRef.current = null
        setPipOn(false)
      },
    }).then((handle) => {
      if (handle) {
        pipSessionRef.current = sessionId
        setPipOn(true)
      }
    })
  }, [pipLabels, sessionId])

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-background">
      <canvas
        ref={canvasRef}
        data-testid="cdp-canvas"
        className="h-full w-full cursor-default object-cover"
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onMouseMove={handleMouseMove}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onContextMenu={handleContextMenu}
        tabIndex={0}
      />
      {loading && !error && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/60">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      )}
      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/90 p-3 text-center">
          <p className="font-[weight:inherit] text-body text-destructive">{error}</p>
        </div>
      )}
      {/* 2026-08-17:交互受限提示条 —— 诚实告知这是自动化截图视图,扫码用手机、完整操作走外部浏览器 */}
      {!hintDismissed && !error && (
        <div className="absolute inset-x-2 bottom-2 z-10 flex items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1.5 shadow-elevation-sm">
          <span className="flex-1 text-size-badge leading-relaxed text-muted-foreground">
            {t('interactionHint')}
          </span>
          <button
            type="button"
            onClick={() => setHintDismissed(true)}
            className="shrink-0 text-size-badge text-muted-foreground hover:text-foreground"
            aria-label={ta('closeAlert')}
          >
            {t('gotIt')}
          </button>
        </div>
      )}
      {/* 开发者工具(F12):浮动按钮 + 控制台日志 + JS 执行(2026-08-17) */}
      <Button
        variant="bare"
        type="button"
        onClick={() => setDevToolsOpen((o) => !o)}
        className="h-auto absolute right-2 top-2 z-20 inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-size-badge text-muted-foreground shadow-elevation-sm transition-colors hover:bg-accent hover:text-foreground"
        aria-label={t('devTools')}
      >
        <span className="font-mono font-semibold">{'</>'}</span>
        {t('devTools')}
      </Button>
      {/* D42 点选元素开关:开启后注入采集脚本,点中元素 → 样式面板 */}
      <Button
        variant="bare"
        type="button"
        onClick={() => setPickMode((o) => !o)}
        aria-pressed={pickMode}
        data-testid="pick-element-toggle"
        className={`h-auto absolute right-2 top-9 z-20 inline-flex items-center gap-1 rounded-md border px-2 py-1 text-size-badge shadow-elevation-sm transition-colors ${
          pickMode
            ? 'border-stroke-selected bg-cta text-cta-foreground'
            : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
        }`}
      >
        <MousePointerClick className="h-3 w-3 shrink-0" />
        {tv('pickElement')}
      </Button>
      {/* 2026-11-24:画中画监看 —— 浮窗只读,点「接管」回主面板操作 */}
      {pipSupported && (
        <Button
          type="button"
          onClick={handleTogglePip}
          aria-pressed={pipOn}
          aria-label={pipOn ? t('pipMonitorActive') : t('pipMonitor')}
          data-testid="cdp-pip-toggle"
          className={`absolute right-2 top-[68px] z-20 inline-flex items-center gap-1 rounded-md border px-2 py-1 text-size-badge shadow-elevation-sm transition-colors ${
            pipOn
              ? 'border-stroke-selected bg-cta text-cta-foreground'
              : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
          }`}
        >
          <PictureInPicture2 className="h-3 w-3 shrink-0" />
          {pipOn ? t('pipMonitorActive') : t('pipMonitor')}
        </Button>
      )}
      {picked && (
        <AnnotationStylePanel
          element={picked}
          recheckStale={recheckStale}
          onDismiss={() => setPicked(null)}
          className="absolute inset-x-2 bottom-2 z-30"
        />
      )}
      {devToolsOpen && (
        <div className="absolute inset-x-2 bottom-2 top-10 z-20 flex flex-col overflow-hidden rounded-md border border-border bg-background shadow-elevation-lg">
          <div className="flex items-center justify-between px-2 py-1">
            <span className="text-size-badge font-semibold">{t('devTools')}</span>
            <button
              type="button"
              onClick={() => setDevToolsOpen(false)}
              className="text-size-badge text-muted-foreground hover:text-foreground"
            >
              {ta('close')}
            </button>
          </div>
          <div className="flex-1 overflow-auto p-1.5">
            <div className="mb-1.5 text-size-badge font-medium text-muted-foreground">
              {t('consoleLogs')}
            </div>
            <pre className="thin-scroll max-h-32 overflow-auto rounded bg-muted/40 p-1.5 font-mono text-size-badge leading-relaxed text-muted-foreground">
              {consoleLogs.length === 0 ? t('noLogsHint') : consoleLogs.join('\n')}
            </pre>
            {droppedLogs > 0 ? (
              // G-641:溢出丢弃必须可见 —— 残缺的控制台日志不得伪装成完整
              <div
                data-testid="cdp-console-dropped"
                className="text-size-badge text-muted-foreground"
              >
                {droppedNotice(droppedLogs)}
              </div>
            ) : null}
            <div className="mb-1 mt-2 text-size-badge font-medium text-muted-foreground">
              {t('runJs')}
            </div>
            <textarea
              value={jsCode}
              onChange={(e) => setJsCode(e.target.value)}
              placeholder={t('runJsPlaceholder')}
              className="h-14 w-full resize-none rounded-md border border-input bg-background p-1.5 font-mono text-size-badge focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus"
              spellCheck={false}
            />
            <Button
              type="button"
              onClick={runJs}
              disabled={!jsCode.trim()}
              className="mt-1 rounded-md bg-cta px-2 py-1 text-size-badge font-medium text-cta-foreground disabled:opacity-50"
            >
              {t('run')}
            </Button>
            {jsResult && (
              <pre className="thin-scroll mt-1.5 max-h-24 overflow-auto rounded bg-muted/40 p-1.5 font-mono text-size-badge leading-relaxed text-foreground">
                {jsResult}
              </pre>
            )}
          </div>
        </div>
      )}
      {/* 右键菜单(portal 到 body,避免 overflow 裁剪;坐标 clamp 进视口,
          避免在屏幕右/下边缘右键时菜单溢出视口) */}
      {ctxMenu &&
        menuItems.length > 0 &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="menu"
            tabIndex={-1}
            className="fixed z-popover min-w-[180px] rounded-md border border-stroke-strong bg-popover p-1 shadow-elevation-md animate-in fade-in-0 zoom-in-95 duration-(--duration-unified) ease-unified focus:outline-none"
            style={{
              left: Math.min(ctxMenu.x, window.innerWidth - 188),
              top: Math.min(ctxMenu.y, window.innerHeight - menuItems.length * 30 - 16),
            }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {menuItems.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.key}
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  onClick={item.onClick}
                  className={MENU_ITEM_CLASS}
                >
                  <Icon className={MENU_ITEM_ICON_CLASS} />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                </button>
              )
            })}
          </div>,
          document.body,
        )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
