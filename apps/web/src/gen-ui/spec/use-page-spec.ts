// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * usePageSpec：先渲染代码里的 fallback，再异步升级成配置库里的版本。
 *
 * 与 use-home-schema.ts 同一口径（P3-4.3 / P3-4.6）：
 *  - 首帧用 fallback，零回归、不阻塞首屏；
 *  - URL 带 ?preview=draft 时优先读草稿，草稿缺失/损坏自动回退生产；
 *  - 库里没有 / JSON 坏了 / 校验不过，都保持 fallback，并把错误暴露出来；
 *  - 请求失败只留痕不抛，页面永远有东西可渲染。
 */

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { loadPageSpecWithFallback } from './store'
import { webSpecStore } from './store-web'

interface PageSpecState {
  spec: unknown
  source: 'fallback' | 'config' | 'draft'
  errors: string[]
  loading: boolean
}

/** 仅在 client 端读一次查询串，避免服务端/客户端首帧不一致 */
function isPreviewDraft(): boolean {
  if (typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).get('preview') === 'draft'
}

export function usePageSpec(id: string, fallback: unknown): PageSpecState {
  const [state, setState] = React.useState<PageSpecState>({
    spec: fallback,
    source: 'fallback',
    errors: [],
    loading: true,
  })

  React.useEffect(() => {
    let cancelled = false

    // 空 id（如路由参数异常）不发请求，直接停在 fallback
    if (!id) {
      setState({ spec: fallback, source: 'fallback', errors: [], loading: false })
      return
    }

    const preferDraft = isPreviewDraft()
    setState((prev) => ({ ...prev, loading: true }))

    loadPageSpecWithFallback(id, webSpecStore, { preferDraft })
      .then((loaded) => {
        if (cancelled) return
        if (loaded.spec) {
          setState({
            spec: loaded.spec,
            source: loaded.source === 'draft' ? 'draft' : 'config',
            errors: loaded.errors,
            loading: false,
          })
          return
        }
        if (loaded.errors.length > 0) {
          console.warn(`[gen-ui] page spec ${id} 校验失败，已回退代码 fallback`, loaded.errors)
        }
        setState({ spec: fallback, source: 'fallback', errors: loaded.errors, loading: false })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        const message = toUserFriendlyMessage(error)
        console.warn(`[gen-ui] page spec ${id} 读取失败，已回退代码 fallback`, message)
        setState({ spec: fallback, source: 'fallback', errors: [message], loading: false })
      })

    return () => {
      cancelled = true
    }
  }, [id, fallback])

  return state
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠