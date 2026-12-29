// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { SkipForward, ChevronRight } from 'lucide-react'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { Button, Loading, Card, CardHeader, CardTitle, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AiAssistButton } from '@/components/ai/ai-assist'

interface ToolCallNode {
  id: string
  tool: string
  status: 'pending' | 'success' | 'failed' | 'skipped'
  duration?: number
  params?: Record<string, unknown>
  children?: ToolCallNode[]
}

interface ToolCallTreeProps {
  agentId: string
  timeRange: string
  refreshKey: number
}

const STATUS_META: Record<
  ToolCallNode['status'],
  { icon: React.ComponentType<{ className?: string }>; color: string; labelKey: string }
> = {
  // skipped 域专属保留 SkipForward;其余 1:1 通用语义走真相源。
  pending: {
    icon: semanticIconComponent('loading'),
    color: 'text-blue-500',
    labelKey: 'statusPending',
  },
  success: {
    icon: semanticIconComponent('success'),
    color: 'text-green-600',
    labelKey: 'statusSuccess',
  },
  failed: { icon: semanticIconComponent('error'), color: 'text-red-600', labelKey: 'statusFailed' },
  skipped: { icon: SkipForward, color: 'text-muted-foreground', labelKey: 'statusSkipped' },
}

function TreeRow({
  node,
  prefix,
  isLast,
  depth,
}: {
  node: ToolCallNode
  prefix: string
  isLast: boolean
  depth: number
}) {
  const t = useTranslations('agentRuntime')
  const [expanded, setExpanded] = React.useState(true)
  const [paramsOpen, setParamsOpen] = React.useState(false)
  const meta = STATUS_META[node.status]
  const hasChildren = !!node.children && node.children.length > 0
  const branch = depth === 0 ? '' : isLast ? '└── ' : '├── '
  const childPrefix = depth === 0 ? '' : prefix + (isLast ? '    ' : '│   ')

  return (
    <div>
      <div className="flex items-center gap-1 px-1 py-0.5 font-mono text-label hover:bg-muted/40 rounded-md">
        <span className="select-none whitespace-pre text-muted-foreground">{prefix + branch}</span>
        {hasChildren ? (
          <Button
            variant="icon-muted"
            size="icon-3xs"
            onClick={() => setExpanded(!expanded)}
            className="shrink-0 text-muted-foreground hover:text-foreground"
            aria-label={expanded ? t('collapse') : t('expand')}
          >
            {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          </Button>
        ) : (
          <span className="inline-block w-3 shrink-0" />
        )}
        <meta.icon className={`h-3 w-3 ${meta.color}`} />
        <span className="font-medium">{node.tool}</span>
        {node.duration !== null && node.duration !== undefined && (
          <span className="text-muted-foreground">{node.duration}ms</span>
        )}
        {node.params && Object.keys(node.params).length > 0 && (
          <Button
            variant="bare"
            size="auto"
            onClick={() => setParamsOpen(!paramsOpen)}
            className="text-muted-foreground underline-offset-2 hover:underline"
          >
            {paramsOpen ? t('hideParams') : t('params')}
          </Button>
        )}
      </div>
      {paramsOpen && node.params && (
        <pre className="mb-1 ml-12 overflow-auto rounded bg-muted p-2 text-label">
          {JSON.stringify(node.params, null, 2)}
        </pre>
      )}
      {expanded &&
        hasChildren &&
        node.children!.map((child, i) => (
          <TreeRow
            key={child.id}
            node={child}
            prefix={childPrefix}
            isLast={i === node.children!.length - 1}
            depth={depth + 1}
          />
        ))}
    </div>
  )
}

export function ToolCallTree({ agentId, timeRange, refreshKey }: ToolCallTreeProps) {
  const t = useTranslations('agentRuntime')
  // 登录态门:未就绪/未登录不发注定 401 的工具调用查询(登录态门 campaign)
  const { allow } = useAuthGate()
  const [data, setData] = React.useState<ToolCallNode[]>([])
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState(false)

  React.useEffect(() => {
    if (!allow) return
    if (!agentId) return
    let cancelled = false
    setLoading(true)
    fetchApi<ToolCallNode[]>(`/api/agents/${agentId}/tool-calls?range=${timeRange}`)
      .then((r) => {
        if (cancelled) return
        if (r.success && r.data) setData(r.data)
        else {
          setData([])
          setError(true)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setData([])
          setError(true)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [agentId, timeRange, refreshKey, allow])

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{t('toolFlow')}</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="empty-state-center">
            <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            {t('loading')}
          </div>
        ) : data.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-body text-muted-foreground">
            <p>{error ? t('apiUnavailable') : t('noToolCalls')}</p>
            <AiAssistButton
              ctx={{
                channel: 'list',
                errorCode: 'agent_runtime.tool_calls_empty',
                errorText: error ? t('apiUnavailable') : undefined,
              }}
            />
          </div>
        ) : (
          <div className="max-h-[420px] space-y-0.5 overflow-auto">
            {data.map((node, i) => (
              <TreeRow
                key={node.id}
                node={node}
                prefix=""
                isLast={i === data.length - 1}
                depth={0}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
