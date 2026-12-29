// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Plus } from 'lucide-react'
import { Button, StatusPill } from '@ihui/ui-react'

import { UnifiedAgentRow } from './created-agents-unified-row'
import { matchesUnifiedFilter } from './created-agents-unified-label'
import { UNIFIED_SOURCE_HINT_KEYS, UNIFIED_SOURCE_TITLE_KEYS } from './created-agents-unified-meta'
import type { CreatedAgentsCtx } from './created-agents-data'
import type { UnifiedAgentItem } from './master-types'

const PAGE_SIZE = 24

/**
 * 「全部（三套）」里按来源分组的一段（2026-12-19 拆分自 created-agents-unified）：
 * 组标题 + 能直接派活的计数 + 全选 / 新建入口 + 行网格 + 按需「再看 24 条」。
 */
export function UnifiedAgentGroup({
  source,
  group,
  ctx,
  keywordLc,
  extraPage,
  picked,
  pickableOf,
  onTogglePick,
  onSelectGroup,
  onShowMore,
}: {
  source: string
  group: UnifiedAgentItem[]
  ctx: CreatedAgentsCtx
  keywordLc: string
  extraPage: number
  picked: Set<string>
  pickableOf: (id: string) => boolean
  onTogglePick: (id: string) => void
  onSelectGroup: (ids: string[]) => void
  onShowMore: () => void
}) {
  const t = useTranslations('createdAgentsAll')
  // 工作台动辄上百条，一次全量铺开会把页面拉到两万像素；每组先给 24 条，按需再加。
  const shownCount = keywordLc
    ? group.length
    : Math.min(group.length, PAGE_SIZE + extraPage * PAGE_SIZE)
  const visibleGroup = group.slice(0, shownCount)
  const pickableIds = group.filter((item) => pickableOf(item.id)).map((item) => item.id)
  const allPicked = pickableIds.length > 0 && pickableIds.every((id) => picked.has(id))

  return (
    <section className="mb-6">
      <div className="mb-2 flex flex-wrap items-baseline gap-2">
        <h3 className="text-size-strong font-semibold text-master-ink">
          {UNIFIED_SOURCE_TITLE_KEYS[source as keyof typeof UNIFIED_SOURCE_TITLE_KEYS]
            ? t(UNIFIED_SOURCE_TITLE_KEYS[source as keyof typeof UNIFIED_SOURCE_TITLE_KEYS])
            : group[0]?.sourceLabel}
        </h3>
        <StatusPill className="rounded-md bg-master-soft-3 px-2 py-0.5 text-size-caption text-master-ink-subtle">
          {/* 2026-12-14 实测口径冲突：这一组标题写着「能直接派活的 11」，
              而上面「能派活」档给的是 10 —— 差的正是总管本人（不能派给自己）。
              两处数字并排却各算一套，用户不知道信哪个；这里与档位同一个判据。 */}
          {source === 'registry'
            ? group.filter((item) => matchesUnifiedFilter(item, 'dispatchable')).length
            : group.length}
        </StatusPill>
        <span className="text-size-caption text-master-ink-faint">
          {UNIFIED_SOURCE_HINT_KEYS[source as keyof typeof UNIFIED_SOURCE_HINT_KEYS]
            ? t(UNIFIED_SOURCE_HINT_KEYS[source as keyof typeof UNIFIED_SOURCE_HINT_KEYS])
            : ''}
        </span>
        {source === 'registry' && pickableIds.length > 0 ? (
          // 全选只覆盖「这一组能停用的」：总管本人与读不到详情的行不在其中。
          <Button
            variant="ghost"
            size="2xs"
            onClick={() => onSelectGroup(allPicked ? [] : pickableIds)}
            className="px-1.5 text-size-caption text-master-ink-subtle"
          >
            {allPicked ? t('clearGroup') : t('selectGroup')}
          </Button>
        ) : null}
        {source === 'workspace' && (
          <Link
            href="/agents/create"
            className="ml-auto inline-flex items-center gap-1 rounded-md border border-line-container bg-master-surface px-2 py-1 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
          >
            <Plus className="h-3 w-3" />
            {t('newAgent')}
          </Link>
        )}
      </div>
      {/* 用容器宽度而不是视口宽度分栏：这一栏可被中缝拖宽拖窄，
          视口够宽但面板只有 280px 时 md: 仍会挤成两列，名字全被截断。
          2026-12-15：门槛从 @md(448) 提到 @2xl(672)。1280 停靠对话后
          这一栏只剩约 626px，@md 会排两列、每列 271px，四个操作按钮
          被迫折成 3+1；提到 672 后这一档走单列（操作一行排完），
          拖宽到 672 以上才恢复两列。 */}
      <ul className="grid gap-2 @2xl:grid-cols-2">
        {visibleGroup.map((item) => (
          <UnifiedAgentRow
            key={`${item.source}:${item.id}`}
            item={item}
            ctx={ctx}
            pick={
              item.source === 'registry' && pickableOf(item.id)
                ? { checked: picked.has(item.id), onToggle: () => onTogglePick(item.id) }
                : undefined
            }
          />
        ))}
      </ul>
      {shownCount < group.length && (
        <Button
          variant="bare"
          type="button"
          onClick={onShowMore}
          className="h-auto mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-line-container bg-master-surface px-3 py-2 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
        >
          {t('showMore', { count: Math.min(PAGE_SIZE, group.length - shownCount) })}
          <span className="text-master-ink-faint">
            {t('shownProgress', { shown: shownCount, total: group.length })}
          </span>
        </Button>
      )}
    </section>
  )
}
