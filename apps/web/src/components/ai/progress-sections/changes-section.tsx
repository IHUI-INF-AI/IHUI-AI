// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { streamKindIcon } from '@/components/chat/stream/stream-ui'
import { FileEdit, FilePlus, ChevronRight } from 'lucide-react'
import { useTranslations } from 'next-intl'
// b76-13 票7(2026-09-30 立):消费侧集合裁尾唯一出口 —— 裁尾与"少列了多少"原子产出,
// 淘汰的条数必须渲染成「N more」露出,不许静默截断(判据见 scripts/check-list-cap-honesty.mjs)。
import { tailWithOmittedCount } from '@ihui/api-client/client'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { FoldableSection } from './foldable-section'
import { CopyButton } from './copy-button'
import { truncateForDisplay } from './truncate-for-display'
import type { AgentChange } from '@/hooks/use-agent-progress'
import { TapTarget } from '@ihui/ui-react'

interface ChangesSectionProps {
  changes: AgentChange[]
}

/** 从文件路径提取 basename */
function basename(filePath: string): string {
  const parts = filePath.split(/[\\/]/)
  return parts[parts.length - 1] || filePath
}

/** 从文件路径提取短目录(最后 2 级) */
function shortDir(filePath: string): string {
  const parts = filePath.split(/[\\/]/)
  if (parts.length <= 2) return filePath
  return '…/' + parts.slice(-2).join('/')
}

/** v11: 单个文件变更项(可点击展开 diff 预览) */
const ChangeItem = React.memo(function ChangeItem({ change }: { change: AgentChange }) {
  const t = useTranslations('ai.pane')
  const [expanded, setExpanded] = React.useState(false)
  const isNew = change.diffInfo.is_new_file
  const Icon = isNew ? FilePlus : FileEdit
  const hasDiff = !!change.diffInfo.new_content || !!change.diffInfo.old_content
  const toggleExpand = () => {
    if (hasDiff) setExpanded((v) => !v)
  }

  return (
    <div className="rounded-md transition-colors hover:bg-accent/40">
      <TapTarget asChild><div
        className={cn('flex items-center gap-1.5 px-1 py-0.5', hasDiff && 'cursor-pointer')}
        onClick={toggleExpand}
        role={hasDiff ? 'button' : undefined}
        aria-expanded={hasDiff ? expanded : undefined}
        tabIndex={hasDiff ? 0 : undefined}
        onKeyDown={(e) => {
          if (hasDiff && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            toggleExpand()
          }
        }}
        data-testid={`change-item-${change.id}`}
      >
        {hasDiff && (
          <ChevronRight
            className={cn(
              'h-2 w-2 shrink-0 text-muted-foreground/60 transition-transform duration-150',
              expanded && 'rotate-90',
            )}
          />
        )}
        {!hasDiff && <span className="w-2 shrink-0" />}
        <Icon
          className={cn('h-2.5 w-2.5 shrink-0', isNew ? 'text-emerald-500' : 'text-amber-500')}
        />
        <Tooltip content={change.filePath}>
          <span className="flex-1 break-all font-mono text-size-badge text-muted-foreground">
            {basename(change.filePath)}
          </span>
        </Tooltip>
        <span className="shrink-0 text-size-badge text-muted-foreground/60">
          {shortDir(change.filePath)}
        </span>
        {(change.additions > 0 || change.deletions > 0) && (
          <span className="shrink-0 font-mono text-size-badge leading-none tabular-nums">
            {change.additions > 0 && <span className="text-emerald-500">+{change.additions}</span>}
            {change.additions > 0 && change.deletions > 0 && ' '}
            {change.deletions > 0 && <span className="text-red-500">-{change.deletions}</span>}
          </span>
        )}
      </div></TapTarget>
      {hasDiff && (
        <div
          className="grid transition-[grid-template-rows] duration-150 ease-out"
          style={{ gridTemplateRows: expanded ? '1fr' : '0fr' }}
        >
          <div className="overflow-hidden">
            <div className="space-y-1 px-3 pb-1 pt-0.5 text-size-badge leading-relaxed">
              {!isNew && change.diffInfo.old_content && (
                <div>
                  <div className="flex items-center gap-1">
                    <span className="font-medium text-red-500/60">{t('changes.oldContent')}</span>
                    <CopyButton
                      text={change.diffInfo.old_content}
                      aria-label={t('changes.copyOldContent')}
                      data-testid={`change-copy-old-${change.id}`}
                    />
                  </div>
                  <pre className="mt-0.5 max-h-16 overflow-auto whitespace-pre-wrap break-all rounded-md bg-danger-tint p-1 font-mono text-size-badge text-red-500/80">
                    {truncateForDisplay(change.diffInfo.old_content, 500, (total) =>
                      t('terminal.truncated', { total }),
                    )}
                  </pre>
                </div>
              )}
              {change.diffInfo.new_content && (
                <div>
                  <div className="flex items-center gap-1">
                    <span className="font-medium text-emerald-500/60">
                      {isNew ? t('changes.newFile') : t('changes.newContent')}
                    </span>
                    <CopyButton
                      text={change.diffInfo.new_content}
                      aria-label={t('changes.copyNewContent')}
                      data-testid={`change-copy-new-${change.id}`}
                    />
                  </div>
                  <pre className="mt-0.5 max-h-16 overflow-auto whitespace-pre-wrap break-all rounded-md bg-success-tint p-1 font-mono text-size-badge text-emerald-500/80">
                    {truncateForDisplay(change.diffInfo.new_content, 500, (total) =>
                      t('terminal.truncated', { total }),
                    )}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
})

/**
 * ChangesSection — 文件变更折叠子区
 *
 * v11: 点击文件行展开 diff 预览(原内容 vs 新内容 + 复制按钮)
 * v10 memo:React.memo 包装,changes 引用稳定时跳过重渲染
 */
export const ChangesSection = React.memo(function ChangesSection({ changes }: ChangesSectionProps) {
  const t = useTranslations('ai.pane')
  if (changes.length === 0) return null

  const newCount = changes.filter((c) => c.diffInfo.is_new_file).length
  const modifyCount = changes.length - newCount

  const summaryParts: string[] = []
  if (newCount > 0) summaryParts.push(t('changes.added', { n: newCount }))
  if (modifyCount > 0) summaryParts.push(t('changes.modified', { n: modifyCount }))
  const summary = summaryParts.join(' · ')
  const totalAdditions = changes.reduce((sum, c) => sum + c.additions, 0)
  const totalDeletions = changes.reduce((sum, c) => sum + c.deletions, 0)

  // b76-13 票7:裁尾走唯一出口,omittedCount 是「还有 N 项」的唯一事实来源(0 时无占位)
  const { items: recentChanges, omittedCount } = tailWithOmittedCount(changes)

  return (
    <FoldableSection
      title={t('changes.title')}
      count={changes.length}
      icon={streamKindIcon('diff')}
      data-testid="changes-section"
    >
      <div className="space-y-0.5 text-size-caption leading-relaxed">
        {(summary || totalAdditions > 0 || totalDeletions > 0) && (
          <div className="flex flex-wrap items-center gap-1 text-size-badge text-muted-foreground/60">
            {summary && <span>{summary}</span>}
            {(totalAdditions > 0 || totalDeletions > 0) && (
              <span className="font-mono leading-none tabular-nums">
                {totalAdditions > 0 && <span className="text-emerald-500">+{totalAdditions}</span>}
                {totalAdditions > 0 && totalDeletions > 0 && ' '}
                {totalDeletions > 0 && <span className="text-red-500">-{totalDeletions}</span>}
              </span>
            )}
          </div>
        )}
        {recentChanges.map((change) => (
          <ChangeItem key={change.id} change={change} />
        ))}
        {omittedCount > 0 && (
          <div className="text-size-badge text-muted-foreground/60">
            {t('changes.moreItems', { n: omittedCount })}
          </div>
        )}
      </div>
    </FoldableSection>
  )
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠