'use client'

import * as React from 'react'
import { useSearchParams } from 'next/navigation'

import { useAiPanelStore } from '@/stores/ai-panel'

/** 服务端把裸 /chat 307 到 /?open-ai=1，这里负责展开 AI 面板并清掉一次性参数。 */
export const OPEN_AI_QUERY_KEY = 'open-ai'

export function ChatLaunchListener() {
  const searchParams = useSearchParams()

  React.useEffect(() => {
    if (searchParams.get(OPEN_AI_QUERY_KEY) !== '1') return
    useAiPanelStore.getState().openPanel()
    const url = new URL(window.location.href)
    url.searchParams.delete(OPEN_AI_QUERY_KEY)
    window.history.replaceState(null, '', url.pathname + (url.search || '') + url.hash)
  }, [searchParams])

  return null
}