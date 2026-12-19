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
 *
 * 2026-12-10 O76 第十五刀：类型/取数封装、卡片与空态、取数 hook 三件分出去，本文件只做装配。
 */

import Link from 'next/link'
import { Loader2, PackageOpen, RefreshCw } from 'lucide-react'

import { Tooltip, TooltipProvider } from '@/components/feedback'
import { formatDateTimeFields } from '@/lib/format'
import { ArtifactCard, EmptyState } from './conversation-artifacts-card'
import { useConversationArtifacts } from './conversation-artifacts-feed'
import { MasterButton } from './master-button'
import { MasterInlineNotice } from './master-inline-notice'

interface MasterConversationArtifactsPanelProps {
  masterName?: string
  className?: string
}

export function MasterConversationArtifactsPanel({
  masterName = '总管',
  className = '',
}: MasterConversationArtifactsPanelProps) {
  const {
    error,
    items,
    load,
    loading,
    masterSessionId,
    preview,
    previewError,
    runCount,
    updatedAt,
  } = useConversationArtifacts()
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
            <MasterButton
              size="label"
              type="button"
              data-testid="master-artifact-refresh"
              onClick={() => void load(false)}
              disabled={loading || !masterSessionId}
              className="px-3"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              刷新
            </MasterButton>
            <Link
              href="/artifacts"
              className="inline-flex items-center gap-1.5 rounded-md border border-line-container bg-master-canvas px-3 py-2 text-size-label text-master-ink-muted transition hover:bg-master-surface hover:text-master-ink"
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
          <MasterInlineNotice
            tone="error"
            action={
              error ? (
                <button
                  type="button"
                  onClick={() => void load(false)}
                  className="shrink-0 underline underline-offset-2"
                >
                  重试
                </button>
              ) : undefined
            }
          >
            {error || previewError}
          </MasterInlineNotice>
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
                每 5 秒自动刷新 · 最近{' '}
                {formatDateTimeFields(
                  updatedAt,
                  { hour: 'numeric', minute: '2-digit', second: '2-digit' },
                  { locale: 'zh-CN' },
                )}
              </p>
            )}
          </>
        )}
      </div>
    </section>
  )
}
