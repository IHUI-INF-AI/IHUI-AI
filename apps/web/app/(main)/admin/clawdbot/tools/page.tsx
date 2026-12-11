// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Wrench, Loader2, Play } from 'lucide-react'
import { fetchApi } from '@/lib/api'
import { cn } from '@/lib/utils'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { Button, CloseButton, Input, Label } from '@ihui/ui-react'

import { BackButton } from '@/components/common'
import { AiAlert } from '@/components/ai/ai-assist'

interface ToolItem {
  name: string
  description: string
  category: string
  timeout: number
  requiredPermissions: string[]
  enabled: boolean
}

type ToolsData = { list: ToolItem[] } | ToolItem[]

interface ToolExecResult {
  success: boolean
  output?: unknown
  error?: string
  durationMs: number
  timedOut: boolean
}

/** 层栈 id(见 @/lib/overlay-stack):工具执行结果遮罩的 Esc 只在栈顶时被消费 */
const TOOL_RESULT_OVERLAY_ID = 'admin-clawdbot-tools-result'

export default function ClawdbotToolsPage() {
  const [tools, setTools] = React.useState<ToolItem[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [testing, setTesting] = React.useState<string | null>(null)
  const [result, setResult] = React.useState<ToolExecResult | null>(null)
  const [paramsText, setParamsText] = React.useState('{}')

  const load = React.useCallback(async () => {
    const res = await fetchApi<ToolsData>('/api/admin/clawdbot/tools')
    if (res.success && res.data) {
      const d = res.data
      setTools(Array.isArray(d) ? d : (d.list ?? []))
    } else if (!res.success) {
      setError(res.error)
    }
    setLoading(false)
  }, [])

  React.useEffect(() => {
    void load()
  }, [load])

  // 层栈:结果遮罩打开即入栈为栈顶,Esc 只由栈顶消费(多层同开时不再一起关)
  React.useEffect(() => {
    if (!result) return
    pushOverlay(TOOL_RESULT_OVERLAY_ID)
    return () => {
      popOverlay(TOOL_RESULT_OVERLAY_ID)
    }
  }, [result])

  const testTool = async (name: string) => {
    setTesting(name)
    let params = {}
    try {
      params = JSON.parse(paramsText)
    } catch {
      params = {}
    }
    const res = await fetchApi<ToolExecResult>(`/api/admin/clawdbot/tools/${name}/execute`, {
      method: 'POST',
      body: JSON.stringify({ params }),
    })
    setTesting(null)
    if (!res.success) {
      setResult({ success: false, error: res.error, durationMs: 0, timedOut: false })
    } else if (res.data) {
      setResult(res.data)
    } else {
      setResult({ success: false, error: '无数据', durationMs: 0, timedOut: false })
    }
  }

  if (loading) {
    return (
      <div className="px-4 flex items-center justify-center py-8 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> 加载中...
      </div>
    )
  }
  if (error) {
    return (
      <div className="p-3">
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.clawdbot.tools.error' }}
          variant="danger"
          title="加载失败"
          description={error}
        />
      </div>
    )
  }

  return (
    <div className="space-y-4 px-4 py-4">
      <BackButton />
      <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
        <Wrench className="h-6 w-6 text-primary" /> 工具管理
      </h1>

      <div className="rounded-lg border bg-card">
        <div className="space-y-2">
          {tools.length === 0 ? (
            <div className="flex items-center justify-center py-10 text-body text-muted-foreground">
              暂无工具
            </div>
          ) : (
            tools.map((t) => (
              <div key={t.name} className="flex items-center justify-between px-4 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 truncate text-body font-medium">{t.name}</p>
                    <span className="rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                      {t.category}
                    </span>
                    <span
                      className={cn(
                        'rounded px-1.5 py-0.5 text-label',
                        t.enabled
                          ? 'bg-emerald-500/10 text-emerald-600'
                          : 'bg-muted text-muted-foreground',
                      )}
                    >
                      {t.enabled ? '启用' : '禁用'}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-label text-muted-foreground">
                    {t.description} · 超时 {t.timeout}ms
                  </p>
                  {t.requiredPermissions.length > 0 && (
                    <p className="mt-0.5 text-label text-muted-foreground">
                      权限: {t.requiredPermissions.join(', ')}
                    </p>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => testTool(t.name)}
                  disabled={testing === t.name}
                >
                  {testing === t.name ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                </Button>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="space-y-2 rounded-lg border bg-card p-3">
        <Label>测试参数 (JSON)</Label>
        <Input
          value={paramsText}
          onChange={(e) => setParamsText(e.target.value)}
          placeholder='{"key": "value"}'
        />
      </div>

      {result && (
        <div
          className="fixed inset-0 z-modal flex items-center justify-center bg-black/50 p-3"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setResult(null)
          }}
        >
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- 弹窗容器统一承接 Escape 关闭，交互由内部控件冒泡至此 */}
          <div
            role="dialog"
            aria-modal="true"
            tabIndex={-1}
            className="w-full max-w-lg overflow-hidden rounded-lg border bg-card"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                if (!isTopOverlay(TOOL_RESULT_OVERLAY_ID)) return
                setResult(null)
              }
            }}
          >
            <div className="flex items-center justify-between px-4 py-2.5">
              <p className="text-body font-medium">执行结果</p>
              <CloseButton aria-label="关闭" onClick={() => setResult(null)} />
            </div>
            <div className="space-y-3 p-3 text-body">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'rounded px-2 py-0.5 text-label',
                    result.success
                      ? 'bg-emerald-500/10 text-emerald-600'
                      : 'bg-red-500/10 text-red-600',
                  )}
                >
                  {result.success ? '成功' : '失败'}
                </span>
                <span className="text-label text-muted-foreground">{result.durationMs}ms</span>
                {result.timedOut && <span className="text-label text-amber-600">超时</span>}
              </div>
              {result.error && <div className="text-red-600">{result.error}</div>}
              {result.output !== undefined && (
                <div>
                  <span className="text-muted-foreground">输出:</span>
                  <pre className="mt-1 max-h-60 overflow-auto rounded bg-muted/50 p-2 text-label">
                    {typeof result.output === 'string'
                      ? result.output
                      : JSON.stringify(result.output, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
