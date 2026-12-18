// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * AnalyticsCapture — 全局行为埋点采集(2026-08-10 立)
 *
 * 自动采集以下行为事件并批量上报 /api/analytics/track:
 * - click:     带 data-analytics 属性元素的点击(如按钮/菜单项/卡片)
 * - search:    站内搜索框提交(keyword)
 * - download:  <a download> / 常见文档链接点击
 * - link_out:  站外链接点击(新窗口)
 * - form_submit: 表单提交(带 data-analytics-form 属性)
 *
 * 与 useRouteAnalytics(page_view/page_time/route_change)互补:
 * 页面级数据走 visit_logs + analytics_events,行为级数据走 analytics_events。
 *
 * 采样/防抖:同一元素 10s 内不重复上报,避免连点刷屏。
 * 失败静默:不上报错误,不打断用户。
 * opt-out:全部事件经 emit 入口的 isAnalyticsEnabled() 闸门(Do Not Track 或
 *   /settings/privacy 的 analyticsEnabled=false 时,连网络请求都不发),
 *   与 useAnalytics 共用同一套判定,见 @/hooks/use-analytics。
 */
import * as React from 'react'
import { usePathname } from 'next/navigation'
import { stripUrlCredentialSegments } from '@ihui/shared/utils/sanitize-url'
import { useAuthStore } from '@/stores/auth'
import { isAnalyticsEnabled, refreshAnalyticsConsent } from '@/hooks/use-analytics'

const REPORT_URL = '/api/analytics/track' // method: POST

// 常见文档/下载扩展名
const DOWNLOAD_RE =
  /\.(pdf|docx?|xlsx?|pptx?|zip|rar|7z|tar|gz|mp4|mp3|wav|png|jpe?g|webp|gif)(\?|#|$)/i

function getSessionId(): string {
  try {
    let sid = sessionStorage.getItem('ihui_visit_sid')
    if (!sid) {
      sid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
      sessionStorage.setItem('ihui_visit_sid', sid)
    }
    return sid
  } catch {
    return ''
  }
}

/** 图标按钮 aria-label 的最长采信长度:超过它的是"把整份清单塞进 aria-label"的那类
 * (如直达面板 trigger 的 Intl.ListFormat 全量项),截断后仍是长串噪声,宁可不采信。 */
const ARIA_LABEL_MAX = 80

/** 从事件冒泡路径找最近的可追踪目标 */
function findTrackable(el: Element | null): { label: string; category?: string } | null {
  let node: Element | null = el
  let depth = 0
  while (node && depth < 6) {
    const label = node.getAttribute?.('data-analytics')
    if (label) {
      return {
        label,
        category: node.getAttribute?.('data-analytics-category') ?? undefined,
      }
    }
    if (node.tagName === 'BUTTON' || node.tagName === 'A') {
      const text = node.textContent?.trim().slice(0, 50)
      if (text) return { label: text }
      // 2026-10-27 覆盖缺口收口:纯图标按钮(无文本)此前结构性不可见 ——
      // clickTop 里"用了哪些功能"对它们恒盲。守门 18 要求这类按钮一律带
      // aria-label,它是图标按钮唯一的可读名,取来当点击标签(有长度上限,见上)。
      const aria = node.getAttribute?.('aria-label')?.trim()
      if (aria && aria.length <= ARIA_LABEL_MAX) return { label: aria }
    }
    node = node.parentElement
    depth++
  }
  return null
}

export function AnalyticsCapture() {
  const pathname = usePathname()
  const userId = useAuthStore((s) => s.user?.id)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const bufferRef = React.useRef<Array<Record<string, unknown>>>([])
  const lastReportRef = React.useRef<Record<string, number>>({})
  const flushTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  const flushRef = React.useRef<() => void>(() => {})

  const flush = React.useCallback(async () => {
    if (bufferRef.current.length === 0) return
    // 已 opt-out:丢弃缓冲,不发请求(与 use-analytics 的 flush 同一语义)
    if (!isAnalyticsEnabled()) {
      bufferRef.current.length = 0
      return
    }
    const batch = bufferRef.current.splice(0, bufferRef.current.length)
    try {
      // 2026-09-09 0-5-f 豁免确认:埋点批量上报需 keepalive(页面卸载仍送达),
      // 失败静默;不走 fetchApi 的 JSON 包装解析与 401 刷新重试链路。
      await fetch(REPORT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events: batch }),
        keepalive: true,
        credentials: 'include',
      })
    } catch {
      // 失败静默
    }
  }, [])

  // 保持 ref 指向最新 flush,queue 通过 ref 调用避免循环依赖
  React.useEffect(() => {
    flushRef.current = () => void flush()
  }, [flush])

  const queue = React.useCallback((events: Array<Record<string, unknown>>) => {
    bufferRef.current.push(...events)
    // 批量满 30 或 8s 定时上报
    if (bufferRef.current.length >= 30) {
      flushRef.current()
    } else if (!flushTimerRef.current) {
      flushTimerRef.current = setTimeout(() => {
        flushTimerRef.current = null
        flushRef.current()
      }, 8000)
    }
  }, [])

  // opt-out 偏好拉取(2026-10-03 合规整改):仅在已登录时拉取 /settings/privacy。
  // 未登录不发该请求 —— 否则触发 401 控制台噪声(2026-10-14 控制台清零整改);
  // 按合规默认保持「开启」(null → 允许),判定逻辑在 use-analytics 内。
  // 依赖 isAuthenticated:登录后自动补拉一次用户偏好;登出后不再拉取。
  React.useEffect(() => {
    if (!isAuthenticated) return
    void refreshAnalyticsConsent()
  }, [isAuthenticated])

  React.useEffect(() => {
    if (typeof window === 'undefined') return
    const sid = getSessionId()
    const path = pathname ?? window.location.pathname

    const emit = (name: string, label: string, extra: Record<string, unknown> = {}) => {
      // opt-out 闸门:click / search / download / link_out / form_submit 全部经此收敛。
      // 放在 emit 入口(而非各 handler 内)是为了不给后续新增事件留绕过口子。
      if (!isAnalyticsEnabled()) return
      const key = `${name}:${label}`
      const now = Date.now()
      // 防抖:同元素 10s 内不重复
      if (lastReportRef.current[key] && now - lastReportRef.current[key] < 10000) return
      lastReportRef.current[key] = now
      queue([
        {
          name,
          category: extra.category ?? 'ui',
          label,
          props: { path, sessionId: sid, userId: userId ?? null, ...extra },
        },
      ])
    }

    const onClick = (e: MouseEvent) => {
      const target = e.target as Element
      if (!target || typeof target.closest !== 'function') return
      // 下载链接
      const anchor = target.closest('a')
      if (anchor) {
        const href = anchor.getAttribute('href') ?? ''
        // 埋点落 analytics_events 前先剥凭据段:签名下载链接(`.mp4?sig=` 正落这一支)不得带原文进上报面
        const safeHref = stripUrlCredentialSegments(href)
        const download = anchor.getAttribute('download')
        if (download || DOWNLOAD_RE.test(href)) {
          emit('download', download || safeHref.split('/').pop() || safeHref, {
            category: 'download',
            url: safeHref.slice(0, 200),
          })
          return
        }
        if (anchor.target === '_blank' && /^https?:\/\//.test(href)) {
          emit('link_out', safeHref.slice(0, 100), {
            category: 'navigation',
            url: safeHref.slice(0, 200),
          })
          return
        }
      }
      // data-analytics 标记元素
      const trackable = findTrackable(target)
      if (trackable) {
        emit('click', trackable.label, {
          category: trackable.category ?? 'ui',
          tag: target.closest('button, a, [role="button"]')?.tagName ?? 'element',
        })
      }
    }

    const onSubmit = (e: Event) => {
      const form = e.target as HTMLFormElement
      if (!form) return
      if (form.hasAttribute('data-analytics-form')) {
        const label = form.getAttribute('data-analytics-form') || 'form'
        // 取搜索类表单的 input 值作为关键词
        const keyword = form
          .querySelector<HTMLInputElement>(
            'input[data-search-input], input[type="search"], input[name="q"], input[name="keyword"], input[name="search"]',
          )
          ?.value?.trim()
        emit('form_submit', label, { category: 'form', keyword: keyword ?? undefined })
      } else if (form.closest('form[role="search"], form[class*="search"]')) {
        const keyword = form
          .querySelector<HTMLInputElement>(
            'input[data-search-input], input[type="search"], input[name="q"], input[name="keyword"]',
          )
          ?.value?.trim()
        if (keyword)
          emit('search', keyword.slice(0, 100), {
            category: 'search',
            keyword: keyword.slice(0, 100),
          })
      }
    }

    document.addEventListener('click', onClick, true)
    document.addEventListener('submit', onSubmit, true)

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') void flush()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('submit', onSubmit, true)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current)
    }
  }, [pathname, userId, queue, flush])

  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
