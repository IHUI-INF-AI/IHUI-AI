// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「全部（三套）」视图（2026-12-10 O76 第八刀）：
 * 注册表/工作台/子智能体角色三处汇总与分组渲染；条目行见 unified-row。
 */
'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { PauseCircle, PlayCircle, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'

import { EmptyState } from './created-agents-card-meta'
import { MasterButton } from './master-button'
import { MasterInlineNotice } from './master-inline-notice'
import { MasterOrgChart } from './MasterOrgChart'
import { UnifiedAgentRow } from './created-agents-unified-row'
import { isMasterAgent, matchesUnifiedFilter } from './created-agents-unified-label'
import type { UnifiedStatusFilter } from './created-agents-unified-label'
import {
  DEGRADED_LABEL_KEYS,
  UNIFIED_SOURCE_HINT_KEYS,
  UNIFIED_SOURCE_ORDER,
  UNIFIED_SOURCE_TITLE_KEYS,
} from './created-agents-unified-meta'
import type { CreatedAgentsCtx } from './created-agents-data'
import { TapTarget, Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'

export function CreatedAgentsUnified({ ctx }: { ctx: CreatedAgentsCtx }) {
  const t = useTranslations('createdAgentsAll')
  const unified = ctx.unified
  const unifiedLoading = ctx.unifiedLoading
  const unifiedError = ctx.unifiedError
  // 搜索词与「在用的 / 回收站」共用 ctx.keyword（2026-12-16）：在另一个页签打好的词，
  // 切过来不该丢失；它只筛当前清单，不改任何接口口径。
  const keyword = ctx.keyword
  const setKeyword = ctx.setKeyword
  // 工作台动辄上百条，一次全量铺开会把页面拉到两万像素；每组先给 24 条，按需再加。
  const [extraPages, setExtraPages] = useState<Record<string, number>>({})
  /**
   * 批量启停的勾选（2026-12-14）：只对注册表定义生效 —— 工作台智能体与子智能体角色
   * 没有定义可停用，给它们画勾只会点出一个必然失败的按钮。
   * 这份勾选是「全部」视图自己的，不跟「日常」那套 selectableDefinitions 混用。
   */
  const [picked, setPicked] = useState<Set<string>>(() => new Set())
  // 批量结束后回执会说“没成的仍保持勾选”：这里跟着把勾选收窄到失败项，
  // 成功的自动摘勾，避免数字还停在「已选 N 个」让人以为没生效。
  useEffect(() => {
    if (!ctx.bulkReceipt) return
    setPicked(new Set(ctx.bulkReceipt.items.filter((item) => !item.ok).map((item) => item.id)))
  }, [ctx.bulkReceipt])
  const pickableOf = (id: string) => {
    const reg = ctx.defById.get(id)
    return Boolean(reg) && !isMasterAgent({ name: reg?.name ?? '' })
  }
  const pickedIds = [...picked]
  const pickedActiveCount = pickedIds.filter(
    (id) => ctx.defById.get(id)?.status === 'active',
  ).length
  const pickedStoppedCount = pickedIds.filter((id) => {
    const def = ctx.defById.get(id)
    return Boolean(def) && def?.status !== 'active'
  }).length
  const togglePicked = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const keywordLc = keyword.trim().toLowerCase()
  /**
   * 状态档（2026-12-14）：137 条平铺时，「现在谁能派活 / 哪只我给停了 / 哪只最近跑挂」
   * 只能下眼扫。档位与关键字叠加生效；计数按全量算（不随关键字变），
   * 否则点了档位看到 0 会以为是「这一档空了」。
   */
  const [statusFilter, setStatusFilter] = useState<UnifiedStatusFilter>('all')
  const matchedByStatus = (unified?.items ?? []).filter((item) =>
    matchesUnifiedFilter(item, statusFilter),
  )
  const shownItems = keywordLc
    ? matchedByStatus.filter((item) =>
        [
          item.displayName,
          item.name,
          item.description,
          item.sourceLabel,
          (item.tools ?? []).join(' '),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(keywordLc),
      )
    : matchedByStatus
  const filterCounts = {
    all: (unified?.items ?? []).length,
    dispatchable: (unified?.items ?? []).filter((item) =>
      matchesUnifiedFilter(item, 'dispatchable'),
    ).length,
    stopped: (unified?.items ?? []).filter((item) => matchesUnifiedFilter(item, 'stopped')).length,
    failed: (unified?.items ?? []).filter((item) => matchesUnifiedFilter(item, 'failed')).length,
  }
  return (
    <div className="pt-5">
      {unifiedLoading && !unified ? (
        <p className="py-16 text-center text-size-label text-master-ink-faint">
          {t('loading')}
        </p>
      ) : unifiedError ? (
        <MasterInlineNotice
          tone="error"
          className="mb-4"
          action={
            <MasterButton size="caption" type="button" onClick={() => void ctx.loadUnified(false)}>
              {t('retry')}
            </MasterButton>
          }
        >
          <p>{t('mergeError', { reason: unifiedError })}</p>
          <p className="mt-1">
            {t('mergeHint')}
          </p>
        </MasterInlineNotice>
      ) : unified ? (
        <>
          {/* 总账三套读数已提到页头常驻（created-agents-header 的 master-counts-line），
              这里不再重复列一遍，只留「清单 / 组织」两种看法切换。 */}
          <div className="mb-3 flex justify-end">
            <div className="inline-flex rounded-md bg-master-surface p-0.5">
              {(
                [
                  { key: 'list', label: t('layoutList') },
                  { key: 'org', label: t('layoutOrg') },
                ] as const
              ).map((option) => (
                <TapTarget
                  key={option.key}
                  type="button"
                  onClick={() => ctx.setLayout(option.key)}
                  aria-pressed={ctx.layout === option.key}
                  className={`rounded px-2.5 py-0.5 text-size-caption transition ${
                    ctx.layout === option.key
                      ? 'bg-master-soft-3 text-master-ink'
                      : 'text-master-ink-muted hover:text-master-ink'
                  }`}
                >
                  {option.label}
                </TapTarget>
              ))}
            </div>
          </div>
          {/* 状态档：一份清单三种看法（2026-12-14）。计数按全量给，不随关键字变。
              只在「清单」布局出现：组织视图看编制、不按状态筛，摆着点了没反应就是骗点击。 */}
          {ctx.layout === 'list' && (
            <div className="mb-3 flex flex-wrap items-center gap-1">
              {(
                [
                  { key: 'all', label: t('filterAll') },
                  { key: 'dispatchable', label: t('filterDispatchable') },
                  { key: 'stopped', label: t('filterStopped') },
                  { key: 'failed', label: t('filterFailed') },
                ] as const
              ).map((option) => (
                <TapTarget
                  key={option.key}
                  type="button"
                  onClick={() => setStatusFilter(option.key)}
                  aria-pressed={statusFilter === option.key}
                  className={`rounded-md border px-2 py-0.5 text-size-caption transition ${
                    statusFilter === option.key
                      ? 'border-line-selected bg-master-soft-3 text-master-ink'
                      : 'border-line-container bg-master-surface text-master-ink-muted hover:text-master-ink'
                  }`}
                >
                  {option.label}
                  <span className="ml-1 text-master-ink-faint tabular-nums">
                    {filterCounts[option.key]}
                  </span>
                </TapTarget>
              ))}
            </div>
          )}
          {picked.size > 0 ? (
            <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-md bg-master-soft px-3 py-2">
              <span className="text-size-label font-semibold text-master-ink">
                {t('picked', { count: picked.size })}
              </span>
              <span className="text-size-caption text-master-ink-subtle">
                {t('pickedHint')}
              </span>
              <div className="ml-auto flex items-center gap-1.5">
                {pickedStoppedCount > 0 && (
                  <Button
                    variant="ghost"
                    size="2xs"
                    disabled={ctx.bulkBusy}
                    onClick={() =>
                      void ctx.bulkApplyByIds(
                        pickedIds.filter((id) => ctx.defById.get(id)?.status !== 'active'),
                        'enable',
                      )
                    }
                    className="px-1.5 text-size-caption"
                  >
                    <PlayCircle className="h-3 w-3" aria-hidden />
                    {t('enableAll', { count: pickedStoppedCount })}
                  </Button>
                )}
                {pickedActiveCount > 0 && (
                  <Button
                    variant="ghost"
                    size="2xs"
                    disabled={ctx.bulkBusy}
                    onClick={() =>
                      void ctx.bulkApplyByIds(
                        pickedIds.filter((id) => ctx.defById.get(id)?.status === 'active'),
                        'disable',
                      )
                    }
                    className="px-1.5 text-size-caption"
                  >
                    <PauseCircle className="h-3 w-3" aria-hidden />
                    {t('disableAll', { count: pickedActiveCount })}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="2xs"
                  disabled={ctx.bulkBusy}
                  onClick={() => setPicked(new Set())}
                  className="px-1.5 text-size-caption text-master-ink-subtle"
                >
                  {ctx.bulkBusy ? t('processing', { done: ctx.bulkDone, total: picked.size }) : t('clearPick')}
                </Button>
              </div>
            </div>
          ) : null}
          {ctx.unifiedStale && (
            <MasterInlineNotice tone="warning" className="mb-4">
              {t('stale')}
            </MasterInlineNotice>
          )}
          {ctx.layout === 'list' && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <SearchInput
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape' && keyword) {
                    event.stopPropagation()
                    setKeyword('')
                  }
                }}
                placeholder={t('searchPlaceholder')}
                aria-label={t('searchAria')}
                wrapperClassName="w-full max-w-[260px]"
              />
              {keywordLc && (
                <span className="text-size-caption text-master-ink-faint">
                  {t('hitCount', { shown: shownItems.length, total: unified.items.length })}
                </span>
              )}
            </div>
          )}
          {unified.degraded.length > 0 && (
            <MasterInlineNotice tone="warning" className="mb-4">
              {unified.degraded.map((key) => (DEGRADED_LABEL_KEYS[key] ? t(DEGRADED_LABEL_KEYS[key]) : key)).join('、')}
              {t('degradedSuffix')}
            </MasterInlineNotice>
          )}
          {unified.items.length === 0 ? (
            unified.degraded.length > 0 ? (
              // 有来源没读到、读到的部分又是空的：这时断言“三套都还没有”就是假话，
              // 用户会以为智能体丢了。只报事实，并指回上面的重试入口。
              <div className="rounded-md bg-master-soft px-4 py-6 text-center">
                <p className="text-size-label font-semibold text-master-ink">
                  {t('partialEmptyTitle')}
                </p>
                <p className="mt-1 text-size-label leading-5 text-master-ink-faint">
                  {t('partialEmptyBody')}
                </p>
              </div>
            ) : (
              <EmptyState
                title={t('emptyTitle')}
                body={t('emptyBody')}
                ctx={{ channel: 'list' }}
              />
            )
          ) : ctx.layout === 'org' ? (
            <MasterOrgChart items={unified.items} ctx={ctx} />
          ) : shownItems.length === 0 ? (
            <p className="py-10 text-center text-size-label leading-5 text-master-ink-faint">
              {keywordLc
                ? t('noMatch', { keyword: keyword.trim() })
                : statusFilter === 'all'
                  ? t('noneAtAll')
                   : t('noneInFilter')}
            </p>
          ) : (
            UNIFIED_SOURCE_ORDER.map((source) => {
              const group = shownItems.filter((item) => item.source === source)
              if (group.length === 0) return null
              const pageSize = 24
              const shownCount = keywordLc
                ? group.length
                : Math.min(group.length, pageSize + (extraPages[source] ?? 0) * pageSize)
              const visibleGroup = group.slice(0, shownCount)
              return (
                <section key={source} className="mb-6">
                  <div className="mb-2 flex flex-wrap items-baseline gap-2">
                    <h3 className="text-size-strong font-semibold text-master-ink">
                      {UNIFIED_SOURCE_TITLE_KEYS[source] ? t(UNIFIED_SOURCE_TITLE_KEYS[source]) : group[0]?.sourceLabel}
                    </h3>
                    <span className="rounded-md bg-master-soft-3 px-2 py-0.5 text-size-caption text-master-ink-subtle">
                      {/* 2026-12-14 实测口径冲突：这一组标题写着「能直接派活的 11」，
                          而上面「能派活」档给的是 10 —— 差的正是总管本人（不能派给自己）。
                          两处数字并排却各算一套，用户不知道信哪个；这里与档位同一个判据。 */}
                      {source === 'registry'
                        ? group.filter((item) => matchesUnifiedFilter(item, 'dispatchable')).length
                        : group.length}
                    </span>
                    <span className="text-size-caption text-master-ink-faint">
                      {UNIFIED_SOURCE_HINT_KEYS[source] ? t(UNIFIED_SOURCE_HINT_KEYS[source]) : ''}
                    </span>
                    {source === 'registry'
                      ? // 全选只覆盖「这一组能停用的」：总管本人与读不到详情的行不在其中。
                        (() => {
                          const pickableIds = group
                            .filter((item) => pickableOf(item.id))
                            .map((item) => item.id)
                          const allPicked =
                            pickableIds.length > 0 && pickableIds.every((id) => picked.has(id))
                          if (pickableIds.length === 0) return null
                          return (
                            <Button
                              variant="ghost"
                              size="2xs"
                              onClick={() =>
                                setPicked(() =>
                                  allPicked ? new Set<string>() : new Set(pickableIds),
                                )
                              }
                              className="px-1.5 text-size-caption text-master-ink-subtle"
                            >
                              {allPicked ? t('clearGroup') : t('selectGroup')}
                            </Button>
                          )
                        })()
                      : null}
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
                            ? {
                                checked: picked.has(item.id),
                                onToggle: () => togglePicked(item.id),
                              }
                            : undefined
                        }
                      />
                    ))}
                  </ul>
                  {shownCount < group.length && (
                    <Button
                      variant="bare"
                      type="button"
                      onClick={() =>
                        setExtraPages((prev) => ({ ...prev, [source]: (prev[source] ?? 0) + 1 }))
                      }
                      className="h-auto mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-line-container bg-master-surface px-3 py-2 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
                    >
                      {t('showMore', { count: Math.min(pageSize, group.length - shownCount) })}
                      <span className="text-master-ink-faint">
                        {t('shownProgress', { shown: shownCount, total: group.length })}
                      </span>
                    </Button>
                  )}
                </section>
              )
            })
          )}
        </>
      ) : null}
    </div>
  )
}
