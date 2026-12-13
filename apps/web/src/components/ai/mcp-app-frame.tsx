// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { fetchApi } from '@/lib/api'

/**
 * MCP Apps 渲染壳（2026-12-07）。
 *
 * 协议位置：工具在 `_meta.ui.resourceUri` 声明一个 `ui://` 资源，宿主读取该资源得到
 * HTML，在隔离 iframe 里渲染，再把工具结果 postMessage 进去。
 *
 * 边界：
 * - 只读展示，iframe 只给 `allow-scripts`（不给同源），HTML 里不含任何调用能力。
 * - 工具名 → 资源 URI 的映射只在后端 `ui_apps.TOOL_UI_MAP` 维护一份；前端通过
 *   `/api/mcp/ui-apps` 拿"哪些工具可渲染"，不在本地硬编码第二份名单。
 * - HTML 壳按工具名缓存；一次会话内同一工具只拉一次，失败静默（回落到原始 JSON）。
 */

interface UiAppRegistry {
  tools: string[]
}

interface UiAppPayload {
  tool: string
  uri: string
  mimeType: string
  html: string
}

let registryPromise: Promise<Set<string>> | null = null
const htmlCache = new Map<string, string>()

function loadRegistry(): Promise<Set<string>> {
  if (!registryPromise) {
    registryPromise = fetchApi<UiAppRegistry>('/api/mcp/ui-apps')
      .then((res) => new Set(res.success ? res.data.tools : []))
      .catch(() => new Set<string>())
  }
  return registryPromise
}

/** 当前会话可渲染 MCP App 的工具名集合；未加载完时返回空集（不阻塞消息渲染）。 */
export function useMcpAppTools(): ReadonlySet<string> {
  const [tools, setTools] = React.useState<ReadonlySet<string>>(() => new Set<string>())
  React.useEffect(() => {
    let alive = true
    void loadRegistry().then((next) => {
      if (alive) setTools(next)
    })
    return () => {
      alive = false
    }
  }, [])
  return tools
}

function parseResult(result: unknown): unknown {
  if (typeof result !== 'string') return result
  try {
    return JSON.parse(result)
  } catch {
    return result
  }
}

export function McpAppFrame({ toolName, result }: { toolName: string; result: unknown }) {
  const [html, setHtml] = React.useState<string | null>(() => htmlCache.get(toolName) ?? null)
  const frameRef = React.useRef<HTMLIFrameElement | null>(null)
  const payload = React.useMemo(() => parseResult(result), [result])

  React.useEffect(() => {
    if (html) return
    let alive = true
    fetchApi<UiAppPayload>(`/api/mcp/ui-app?tool=${encodeURIComponent(toolName)}`)
      .then((res) => {
        if (!alive || !res.success) return
        htmlCache.set(toolName, res.data.html)
        setHtml(res.data.html)
      })
      .catch(() => {
        /* 静默：渲染失败不改变原始 JSON 结果的可读性 */
      })
    return () => {
      alive = false
    }
  }, [toolName, html])

  const postResult = React.useCallback(() => {
    // srcDoc iframe 的 origin 是 null，只能以 '*' 投递；接收方是本组件自己的 iframe。
    frameRef.current?.contentWindow?.postMessage({ type: 'tool-result', payload }, '*')
  }, [payload])

  if (!html) return null

  return (
    <div data-testid="tool-call-mcp-app" className="min-w-0">
      <iframe
        ref={frameRef}
        title={`MCP App: ${toolName}`}
        sandbox="allow-scripts"
        srcDoc={html}
        onLoad={postResult}
        className="h-[260px] w-full rounded-md border border-stroke-subtle bg-background"
      />
    </div>
  )
}
