// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * Playground 主客户端组件:组合消息编辑器 + 参数面板 + 响应展示。
 * 用当前用户 API Key 走 /v1/chat/completions 调用,stream 模式 SSE 实时渲染。
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { Send, Eraser } from 'lucide-react'
import { Loading, Button } from '@ihui/ui-react'
import { callPlayground } from '@/lib/playground-api'
import { usePlaygroundHistory } from '@/hooks/use-playground-history'
import { MessageEditor } from './MessageEditor'
import { ParameterPanel } from './ParameterPanel'

/** 响应查看器内含完整 Markdown 渲染栈,改为独立分包,首屏先出编辑区与参数区。 */
const ResponseViewer = dynamic(() => import('./ResponseViewer').then((m) => m.ResponseViewer), {
  loading: () => null,
})
import {
  DEFAULT_PLAYGROUND_PARAMS,
  type PlaygroundHistoryItem,
  type PlaygroundMessage,
  type PlaygroundParams,
  type PlaygroundResponse,
} from './PlaygroundTypes'
import { createClientId } from '@/lib/client-id'

function genId(): string {
  return createClientId('pg')
}

function createInitialMessages(): PlaygroundMessage[] {
  return [{ id: genId(), role: 'system', content: 'You are a helpful assistant.' }]
}

export function PlaygroundClient() {
  const t = useTranslations('playground')
  const tc = useTranslations('common')
  const [messages, setMessages] = React.useState<PlaygroundMessage[]>(createInitialMessages)
  const [params, setParams] = React.useState<PlaygroundParams>(DEFAULT_PLAYGROUND_PARAMS)
  const [apiKey, setApiKey] = React.useState('')
  const [response, setResponse] = React.useState<PlaygroundResponse | null>(null)
  const [streamingContent, setStreamingContent] = React.useState('')
  const [isStreaming, setIsStreaming] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const { history, addHistory, clearHistory, removeHistory } = usePlaygroundHistory()

  const updateParams = React.useCallback((patch: Partial<PlaygroundParams>) => {
    setParams((prev) => ({ ...prev, ...patch }))
  }, [])

  const handleSend = React.useCallback(async () => {
    setError(null)

    if (!apiKey.trim()) {
      setError(t('needApiKey'))
      return
    }
    if (!params.model.trim()) {
      setError(t('needModel'))
      return
    }
    const validMessages = messages.filter((m) => m.content.trim())
    if (validMessages.length === 0) {
      setError(t('needValidMessage'))
      return
    }

    setResponse(null)
    setStreamingContent('')
    setIsStreaming(true)

    try {
      const result = await callPlayground(
        validMessages,
        params,
        apiKey.trim(),
        params.stream ? (delta) => setStreamingContent((prev) => prev + delta) : undefined,
      )
      setResponse(result)
      addHistory({
        id: genId(),
        timestamp: Date.now(),
        messages: validMessages,
        params: { ...params },
        response: result,
      })
    } catch (e) {
      setError(toFriendlyOr(e, t('callFailed')))
    } finally {
      setIsStreaming(false)
    }
  }, [apiKey, params, messages, addHistory, t])

  const handleClear = React.useCallback(() => {
    setMessages(createInitialMessages())
    setResponse(null)
    setStreamingContent('')
    setError(null)
  }, [])

  const handleRestoreHistory = React.useCallback((item: PlaygroundHistoryItem) => {
    setMessages(item.messages.map((m) => ({ ...m, id: genId() })))
    setParams({ ...item.params })
    setResponse(item.response)
    setStreamingContent('')
    setError(null)
  }, [])

  return (
    <div className="mx-auto w-full space-y-4">
      {/* 顶部操作栏 */}
      <div className="flex items-center gap-2">
        <Button onClick={handleSend} disabled={isStreaming}>
          {isStreaming ? (
            <Loading iconOnly size="md" className="h-4 w-4" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          {t('send')}
        </Button>
        <Button variant="outline" onClick={handleClear} disabled={isStreaming}>
          <Eraser className="h-4 w-4" />
          {tc('clear')}
        </Button>
        <span className="ml-auto text-label text-muted-foreground">
          POST /v1/chat/completions {params.stream ? t('modeSse') : t('modeNonStream')}
        </span>
      </div>

      {/* 主体:左右分栏,移动端堆叠 */}
      <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-2">
        <div className="space-y-4">
          <MessageEditor messages={messages} onChange={setMessages} disabled={isStreaming} />
          <ParameterPanel
            params={params}
            onParamsChange={updateParams}
            apiKey={apiKey}
            onApiKeyChange={setApiKey}
            disabled={isStreaming}
          />
        </div>
        <div className="min-h-[400px] min-[768px]:min-h-[500px] min-[1024px]:min-h-[600px]">
          <ResponseViewer
            response={response}
            streamingContent={streamingContent}
            isStreaming={isStreaming}
            error={error}
            messages={messages.filter((m) => m.content.trim())}
            params={params}
            apiKey={apiKey}
            history={history}
            onRestoreHistory={handleRestoreHistory}
            onRemoveHistory={removeHistory}
            onClearHistory={clearHistory}
          />
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
