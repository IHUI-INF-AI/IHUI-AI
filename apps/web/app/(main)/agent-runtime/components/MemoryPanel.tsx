// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, Brain, Clock, Database, Workflow } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent } from '@ihui/ui-react'
import { getMemoryStatus } from '@ihui/api-client'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AiAssistButton } from '@/components/ai/ai-assist'

type MemoryLayerName = 'working' | 'episodic' | 'semantic' | 'procedural'

export interface MemoryEntry {
  id: string
  content: string
  createdAt: string
  importance: number
}

export interface LayerData {
  layer: MemoryLayerName
  count: number
  entries: MemoryEntry[]
}

interface MemoryStatusResp {
  layers: LayerData[]
}

interface MemoryPanelProps {
  agentId: string
  timeRange: string
  refreshKey: number
}

const LAYER_META: Record<
  MemoryLayerName,
  { labelKey: string; icon: React.ComponentType<{ className?: string }> }
> = {
  working: { labelKey: 'memWorking', icon: Brain },
  episodic: { labelKey: 'memEpisodic', icon: Clock },
  semantic: { labelKey: 'memSemantic', icon: Database },
  procedural: { labelKey: 'memProcedural', icon: Workflow },
}

const timeFmt = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

function truncate(s: string, max = 50): string {
  return s.length > max ? s.slice(0, max) + '…' : s
}

function importanceColor(v: number): string {
  if (v > 70) return 'bg-green-500'
  if (v >= 30) return 'bg-yellow-500'
  return 'bg-red-500'
}

function LayerCard({ data }: { data: LayerData }) {
  const t = useTranslations('agentRuntime')
  const meta = LAYER_META[data.layer]
  const Icon = meta.icon
  return (
    <Card>
      <CardHeader className="pb-2 pt-4">
        <CardTitle className="flex items-center gap-1.5 text-body">
          <Icon className="h-4 w-4 text-primary" />
          {t(meta.labelKey)}
          <span className="ml-auto text-label font-normal text-muted-foreground">
            {t('countUnit', { count: data.count })}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 pt-0">
        {data.entries.slice(0, 3).map((e) => (
          <div key={e.id} className="space-y-1">
            <p className="text-label leading-relaxed">{truncate(e.content)}</p>
            <div className="flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-xs bg-muted">
                <div
                  className={`h-full ${importanceColor(e.importance)}`}
                  style={{ width: `${e.importance}%` }}
                />
              </div>
              <span className="shrink-0 text-size-badge text-muted-foreground">
                {timeFmt.format(new Date(e.createdAt))}
              </span>
            </div>
          </div>
        ))}
        {data.entries.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-2 text-center">
            <p className="text-label text-muted-foreground">{t('noEntries')}</p>
            <AiAssistButton ctx={{ channel: 'list', errorCode: 'memory.entries_empty' }} />
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export function MemoryPanel({ agentId, timeRange, refreshKey }: MemoryPanelProps) {
  const t = useTranslations('agentRuntime')
  // 登录态门:未就绪/未登录不发注定 401 的记忆状态查询(登录态门 campaign)
  const { allow } = useAuthGate()
  const [layers, setLayers] = React.useState<LayerData[]>([])
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState(false)

  React.useEffect(() => {
    if (!allow) return
    if (!agentId) return
    let cancelled = false
    setLoading(true)
    getMemoryStatus<MemoryStatusResp>({ user_id: agentId, range: timeRange })
      .then((r) => {
        if (cancelled) return
        if (r.success && r.data) setLayers(r.data.layers ?? [])
        else {
          setLayers([])
          setError(true)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLayers([])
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

  const full: LayerData[] = (
    ['working', 'episodic', 'semantic', 'procedural'] as MemoryLayerName[]
  ).map((name) => {
    const found = layers.find((l) => l.layer === name)
    return found ?? { layer: name, count: 0, entries: [] }
  })

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{t('memoryState')}</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {t('loading')}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
              {full.map((l) => (
                <LayerCard key={l.layer} data={l} />
              ))}
            </div>
            {error && layers.length === 0 && (
              <p className="mt-3 text-center text-label text-muted-foreground">
                {t('memUnavailable')}
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
