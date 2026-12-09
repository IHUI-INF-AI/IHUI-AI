// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管 · 当前对话产物(2026-11-29 用户定档)。
 *
 * 右侧工作区不再用「今日」空工作台顶替对话上下文:点击 AI总管后,这里只显示
 * **当前这次总管对话**真正落盘的交付物。归属链:
 *   masterSessionId → 总管派出的父/子 run → 各 run 的 sessionId → artifact.json
 *
 * 数据源唯一:GET /api/master/artifacts?sessionId=...
 * 只有当前 owner 的 run 会被列出,子 run 通过 parentRunId 补齐;不信任前端传 owner。
 */

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Download,
  FileText,
  Loader2,
  PackageOpen,
  Presentation,
  RefreshCw,
  Table2,
  Video,
} from 'lucide-react'

import type { ArtifactStatus, DeliverableKind } from '@ihui/shared/artifact'
import { fetchAiServiceJson } from '@ihui/api-client'

import { useAiPanelStore } from '@/stores/ai-panel'
import { Tooltip, TooltipProvider } from '@/components/feedback'

interface ConversationArtifact {
  id: string
  kind: DeliverableKind
  name: string
  version: number
  created_at: string
  /** v2 更新后的真实时间；缺省兼容旧数据时回退 created_at。 */
  updated_at?: string
  status?: ArtifactStatus
  session_id: string
  payload_ref: string
  agent_name: string
  run_id: string | null
  run_status: string | null
  parent_run_id: string | null
}

interface ApiBody<T> {
  code: number
  message: string
  errorCode?: string
  data?: T
}

const KIND_LABELS: Record<DeliverableKind, string> = {
  html_report: '网页报告',
  slides: '演示稿',
  sheet: '表格',
  doc: '文档',
  video_ref: '视频引用',
}

const KIND_ICONS = {
  html_report: FileText,
  slides: Presentation,
  sheet: Table2,
  doc: FileText,
  video_ref: Video,
} as const

const KIND_CLASSES: Record<DeliverableKind, string> = {
  html_report: 'bg-master-violet-soft text-master-violet',
  slides: 'bg-master-blue-soft text-master-blue',
  sheet: 'bg-master-green-soft text-master-green',
  doc: 'bg-master-soft-3 text-master-ink-muted',
  video_ref: 'bg-master-orange-soft text-master-gold',
}

function timeText(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

async function api<T>(path: string): Promise<T> {
  const response = await fetch(path, {
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  })
  const body = (await response.json()) as ApiBody<T>
  if (!response.ok || body.code !== 0) {
    throw new Error(body.errorCode ? `${body.errorCode}: ${body.message}` : body.message)
  }
  return body.data as T
}

interface MasterConversationArtifactsPanelProps {
  masterName?: string
  className?: string
}

export function MasterConversationArtifactsPanel({
  masterName = '总管',
  className = '',
}: MasterConversationArtifactsPanelProps) {
  const masterSessionId = useAiPanelStore((state) => state.masterSessionId)
  const [items, setItems] = useState<ConversationArtifact[]>([])
  const [runCount, setRunCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [previewError, setPreviewError] = useState('')
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)

  const load = useCallback(
    async (silent = false) => {
      if (!masterSessionId) {
        setItems([])
        setRunCount(0)
        setError('')
        setLoading(false)
        return
      }
      if (!silent) setLoading(true)
      try {
        const result = await api<{
          items?: ConversationArtifact[]
          total?: number
          run_count?: number
        }>(`/api/master/artifacts?sessionId=${encodeURIComponent(masterSessionId)}`)
        setItems(result.items ?? [])
        setRunCount(result.run_count ?? 0)
        setError('')
        setUpdatedAt(new Date())
      } catch (err) {
        setError(err instanceof Error ? err.message : '产物加载失败')
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [masterSessionId],
  )

  useEffect(() => {
    void load(false)
    if (!masterSessionId) return
    const timer = window.setInterval(() => void load(true), 5_000)
    return () => window.clearInterval(timer)
  }, [load, masterSessionId])

  const preview = useCallback(async (item: ConversationArtifact) => {
    setPreviewError('')
    try {
      const res = await fetchAiServiceJson<{ token: string; url: string; expires_in: number }>(
        '/api/artifacts/token',
        { params: { file: item.payload_ref } },
      )
      if (res.success && res.data?.url) {
        window.open(res.data.url, '_blank', 'noopener')
      } else {
        setPreviewError('预览失败：AI 服务暂不可用')
      }
    } catch {
      setPreviewError('预览失败：AI 服务暂不可用')
    }
  }, [])

  return (
    <section
      data-testid="master-conversation-artifacts"
      className={`flex h-full min-h-0 flex-col bg-transparent ${className}`}
    >
      <header className="shrink-0 px-7 py-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-size-caption font-medium tracking-[0.16em] text-master-ink-subtle">
              AI总管 · 当前对话产物
            </p>
            <h2 className="mt-1 text-size-headline font-semibold leading-8 text-master-ink">
              这次对话产出了什么
            </h2>
            <p className="mt-1 max-w-[680px] text-size-label leading-5 text-master-ink-subtle">
              只显示左边这次总管对话里，{masterName}
              和它派出的智能体真正落盘的文件。生成后自动出现，不用手动刷新。
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="master-artifact-refresh"
              onClick={() => void load(false)}
              disabled={loading || !masterSessionId}
              className="inline-flex items-center gap-1.5 rounded-md border border-master-line bg-master-surface px-3 py-2 text-size-label text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              刷新
            </button>
            <Link
              href="/artifacts"
              className="inline-flex items-center gap-1.5 rounded-md border border-master-line bg-master-canvas px-3 py-2 text-size-label text-master-ink-muted transition hover:bg-master-surface hover:text-master-ink"
            >
              <PackageOpen className="h-3.5 w-3.5" />
              产物中心
            </Link>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-size-caption text-master-ink-subtle">
          <span
            data-testid="master-artifact-count"
            className="rounded-md bg-master-soft-3 px-2 py-1"
          >
            产物 <strong className="font-medium text-master-ink-muted">{items.length}</strong>
          </span>
          <span className="rounded-md bg-master-soft-3 px-2 py-1">
            参与运行 <strong className="font-medium text-master-ink-muted">{runCount}</strong>
          </span>
          {masterSessionId ? (
            <TooltipProvider>
              <Tooltip content={masterSessionId}>
                <span className="max-w-[360px] truncate px-1 py-1 text-master-ink-faint">
                  会话 {masterSessionId.slice(0, 8)}
                </span>
              </Tooltip>
            </TooltipProvider>
          ) : (
            <span className="px-1 py-1 text-master-ink-faint">等待本次对话建立会话</span>
          )}
        </div>
      </header>

      {(error || previewError) && (
        <div className="shrink-0 px-7 pt-4">
          <div className="rounded-md border border-master-red-soft bg-master-red-soft px-4 py-2.5 text-size-label text-master-red">
            {error || previewError}
            {error && (
              <button
                type="button"
                onClick={() => void load(false)}
                className="ml-2 underline underline-offset-2"
              >
                重试
              </button>
            )}
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-7 pb-8">
        {loading && items.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-16 text-size-label text-master-ink-faint">
            <Loader2 className="h-4 w-4 animate-spin" />
            正在读这次对话的产物…
          </div>
        ) : !masterSessionId ? (
          <EmptyState
            title="还没有开始本次对话"
            body="在左边给总管发一句话。总管派出去的智能体生成文件后，会自动出现在这里。"
          />
        ) : items.length === 0 ? (
          <EmptyState
            title="这次对话还没有产物"
            body={`${masterName}派出的智能体真正落盘交付物后，这里会自动出现；不用手动刷新，也不会混入其它对话。`}
          />
        ) : (
          <>
            <ul className="grid grid-cols-1 gap-3 pt-5 xl:grid-cols-2">
              {items.map((item) => (
                <ArtifactCard key={item.id} item={item} onPreview={() => void preview(item)} />
              ))}
            </ul>
            {updatedAt && (
              <p className="mt-5 text-center text-size-caption text-master-ink-faint">
                每 5 秒自动刷新 · 最近 {updatedAt.toLocaleTimeString('zh-CN')}
              </p>
            )}
          </>
        )}
      </div>
    </section>
  )
}

function ArtifactCard({ item, onPreview }: { item: ConversationArtifact; onPreview: () => void }) {
  const Icon = KIND_ICONS[item.kind] ?? FileText
  const previewable = item.kind === 'html_report' || item.kind === 'slides'
  return (
    <li
      data-testid={`master-artifact-row-${item.id}`}
      className="rounded-lg border border-master-soft-4 bg-master-canvas p-4 transition hover:border-master-line-2 hover:bg-master-surface"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-master-soft-3">
          <Icon className="h-5 w-5 text-master-gold" />
        </span>
        <div className="min-w-0 flex-1">
          <TooltipProvider>
            <Tooltip content={item.name}>
              <h3 className="truncate text-size-body font-semibold text-master-ink">{item.name}</h3>
            </Tooltip>
          </TooltipProvider>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-md px-2 py-0.5 text-size-caption ${KIND_CLASSES[item.kind] ?? 'bg-master-soft-3 text-master-ink-muted'}`}
            >
              {KIND_LABELS[item.kind] ?? item.kind}
            </span>
            <span className="rounded-md bg-master-soft-3 px-1.5 py-0.5 text-size-caption tabular-nums text-master-ink-muted">
              v{item.version}
            </span>
            <span
              className={`rounded-md px-1.5 py-0.5 text-size-caption ${
                item.status === 'final'
                  ? 'bg-master-green-soft text-master-green'
                  : 'bg-master-gold-soft text-master-gold'
              }`}
            >
              {item.status === 'final' ? '定稿' : '草稿'}
            </span>
            <span className="text-size-caption text-master-ink-faint">
              {timeText(item.updated_at ?? item.created_at)}
            </span>
          </div>
          <TooltipProvider>
            <Tooltip content={item.agent_name}>
              <p className="mt-2 truncate text-size-caption text-master-ink-subtle">
                由 {item.agent_name} 产出
                {item.parent_run_id ? ' · 对话任务' : ''}
              </p>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 pt-3">
        {previewable && (
          <button
            type="button"
            onClick={onPreview}
            className="inline-flex items-center gap-1.5 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
          >
            预览
          </button>
        )}
        <a
          href={`/api/artifacts/${item.id}/download`}
          className="inline-flex items-center gap-1.5 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
        >
          <Download className="h-3.5 w-3.5" />
          下载
        </a>
        {item.run_id ? (
          <TooltipProvider>
            <Tooltip content={item.run_id}>
              <span className="ml-auto truncate text-size-badge text-master-ink-faint">
                {`运行 ${item.run_id.slice(0, 8)}`}
              </span>
            </Tooltip>
          </TooltipProvider>
        ) : (
          <span className="ml-auto truncate text-size-badge text-master-ink-faint">总管直出</span>
        )}
      </div>
    </li>
  )
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div
      data-testid="master-artifact-empty"
      className="flex flex-col items-center justify-center py-20 text-center"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-master-soft-2">
        <PackageOpen className="h-5 w-5 text-master-gold" />
      </span>
      <h3 className="mt-4 text-size-strong font-semibold text-master-ink">{title}</h3>
      <p className="mt-1.5 max-w-[420px] text-size-label leading-5 text-master-ink-subtle">
        {body}
      </p>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
