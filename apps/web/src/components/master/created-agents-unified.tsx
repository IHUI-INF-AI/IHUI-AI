// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 「全部（三套）」视图（2026-12-10 O76 第八刀）：
 * 注册表/工作台/子智能体角色三处汇总与分组渲染；条目行见 unified-row。
 * 2026-12-19 拆分：看法/状态/搜索条进 created-agents-unified-toolbar，
 * 勾选批量条进 created-agents-unified-bulk-bar，分组区进 created-agents-unified-group。
 */

import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'

import {
  CreatedAgentsLoadingSkeleton,
  CreatedAgentsNoMatch,
  EmptyState,
} from './created-agents-card-meta'
import { MasterButton } from './master-button'
import { MasterInlineNotice } from './master-inline-notice'
import { MasterOrgChart } from './MasterOrgChart'
import { UnifiedAgentGroup } from './created-agents-unified-group'
import { UnifiedBulkBar } from './created-agents-unified-bulk-bar'
import {
  UnifiedLayoutToggle,
  UnifiedSearchRow,
  UnifiedStatusFilters,
} from './created-agents-unified-toolbar'
import {
  isMasterAgent,
  matchesUnifiedFilter,
  matchesUnifiedKeyword,
} from './created-agents-unified-label'
import type { UnifiedStatusFilter } from './created-agents-unified-label'
import { masterRoleLabelKey } from './master-role-label-keys'
import { DEGRADED_LABEL_KEYS, UNIFIED_SOURCE_ORDER } from './created-agents-unified-meta'
import type { CreatedAgentsCtx } from './created-agents-data'
import { toggleSetValue } from '@ihui/shared/utils/toggle-set'

export function CreatedAgentsUnified({ ctx }: { ctx: CreatedAgentsCtx }) {
  const t = useTranslations('createdAgentsAll')
  const masterT = useTranslations('masterReport')
  const roleT = useTranslations('masterAgentForm')
  const unified = ctx.unified
  const unifiedLoading = ctx.unifiedLoading
  const unifiedError = ctx.unifiedError
  // 搜索词与「在用的 / 回收站」共用 ctx.keyword（2026-12-16）：在另一个页签打好的词，
  // 切过来不该丢失；它只筛当前清单，不改任何接口口径。
  const keyword = ctx.keyword
  const setKeyword = ctx.setKeyword
  const searchInputRef = useRef<HTMLInputElement>(null)
  const clearSearch = () => {
    setKeyword('')
    searchInputRef.current?.focus()
  }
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
  const togglePicked = (id: string) =>
    setPicked((prev) => {
      return toggleSetValue(prev, id)
    })
  const keywordLc = keyword.trim().toLowerCase()
  /**
   * 状态档（2026-12-14）：137 条平铺时，「现在谁能派活 / 哪只我给停了 / 哪只最近跑挂」
   * 只能下眼扫。档位与关键字叠加生效；计数按全量算（不随关键字变），
   * 否则点了档位看到 0 会以为是「这一档空了」。
   */
  const [statusFilter, setStatusFilter] = useState<UnifiedStatusFilter>('all')
  const allItems = unified?.items ?? []
  const matchedByStatus = allItems.filter((item) => matchesUnifiedFilter(item, statusFilter))
  // 组织视图同样能搜（2026-12-19）：按「体系 → 角色」分组后，有人想找的正是某个角色
  // （如“写作”“编程”），所以命中范围比清单多带角色与已翻译角色名；组织视图不吃状态档，
  // 只按关键字收窄，避免切过去发现清单里筛掉的人不见了却不知道为什么。
  const filterByKeyword = (items: typeof allItems) =>
    keywordLc
      ? items.filter((item) =>
          matchesUnifiedKeyword(item, keyword, roleT(masterRoleLabelKey(item.role))),
        )
      : items
  const shownItems = filterByKeyword(matchedByStatus)
  const orgItems = filterByKeyword(allItems)
  const filterCounts: Record<UnifiedStatusFilter, number> = {
    all: allItems.length,
    dispatchable: allItems.filter((item) => matchesUnifiedFilter(item, 'dispatchable')).length,
    stopped: allItems.filter((item) => matchesUnifiedFilter(item, 'stopped')).length,
    failed: allItems.filter((item) => matchesUnifiedFilter(item, 'failed')).length,
  }
  const pickedIds = [...picked]
  const pickedActiveCount = pickedIds.filter(
    (id) => ctx.defById.get(id)?.status === 'active',
  ).length
  const pickedStoppedCount = pickedIds.filter((id) => {
    const def = ctx.defById.get(id)
    return Boolean(def) && def?.status !== 'active'
  }).length

  return (
    <div className="pt-5">
      {unifiedLoading && !unified ? (
        <CreatedAgentsLoadingSkeleton label={t('loading')} />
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
          <p className="mt-1">{t('mergeHint')}</p>
        </MasterInlineNotice>
      ) : unified ? (
        <>
          {/* 总账三套读数已提到页头常驻（created-agents-header 的 master-counts-line），
              这里不再重复列一遍，只留「清单 / 组织」两种看法切换。 */}
          <UnifiedLayoutToggle layout={ctx.layout} onLayout={ctx.setLayout} />
          {/* 只在「清单」布局出现：组织视图看编制、不按状态筛，摆着点了没反应就是骗点击。 */}
          {ctx.layout === 'list' && (
            <UnifiedStatusFilters
              value={statusFilter}
              onChange={setStatusFilter}
              counts={filterCounts}
            />
          )}
          <UnifiedBulkBar
            pickedIds={pickedIds}
            pickedActiveCount={pickedActiveCount}
            pickedStoppedCount={pickedStoppedCount}
            ctx={ctx}
            onClear={() => setPicked(new Set())}
          />
          {ctx.unifiedStale && (
            <MasterInlineNotice tone="warning" className="mb-4">
              {t('stale')}
            </MasterInlineNotice>
          )}
          {/* 搜索框两种看法都给（2026-12-19）：组织视图按「体系 → 角色」分组，角色组里
              十几二十条，没有搜索只能一路下翻。计数随当前看法切换，状态档仍只在清单显示。 */}
          <UnifiedSearchRow
            keyword={keyword}
            onChangeKeyword={setKeyword}
            inputRef={searchInputRef}
            shownCount={ctx.layout === 'org' ? orgItems.length : shownItems.length}
            totalCount={unified.items.length}
          />
          {unified.degraded.length > 0 && (
            <MasterInlineNotice tone="warning" className="mb-4">
              {unified.degraded
                .map((key) => (DEGRADED_LABEL_KEYS[key] ? t(DEGRADED_LABEL_KEYS[key]) : key))
                .join('、')}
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
              <EmptyState title={t('emptyTitle')} body={t('emptyBody')} ctx={{ channel: 'list' }} />
            )
          ) : ctx.layout === 'org' ? (
            orgItems.length === 0 ? (
              <CreatedAgentsNoMatch
                message={t('noMatch', { keyword: keyword.trim() })}
                actionLabel={keywordLc ? masterT('clearSearch') : undefined}
                onAction={keywordLc ? clearSearch : undefined}
              />
            ) : (
              <MasterOrgChart items={orgItems} ctx={ctx} queryActive={Boolean(keywordLc)} />
            )
          ) : shownItems.length === 0 ? (
            <CreatedAgentsNoMatch
              message={
                keywordLc
                  ? t('noMatch', { keyword: keyword.trim() })
                  : statusFilter === 'all'
                    ? t('noneAtAll')
                    : t('noneInFilter')
              }
              actionLabel={
                keywordLc
                  ? masterT('clearSearch')
                  : statusFilter === 'all'
                    ? undefined
                    : t('filterAll')
              }
              onAction={
                keywordLc
                  ? clearSearch
                  : statusFilter === 'all'
                    ? undefined
                    : () => setStatusFilter('all')
              }
            />
          ) : (
            UNIFIED_SOURCE_ORDER.map((source) => {
              const group = shownItems.filter((item) => item.source === source)
              if (group.length === 0) return null
              return (
                <UnifiedAgentGroup
                  key={source}
                  source={source}
                  group={group}
                  ctx={ctx}
                  keywordLc={keywordLc}
                  extraPage={extraPages[source] ?? 0}
                  picked={picked}
                  pickableOf={pickableOf}
                  onTogglePick={togglePicked}
                  onSelectGroup={(ids) => setPicked(new Set(ids))}
                  onShowMore={() =>
                    setExtraPages((prev) => ({ ...prev, [source]: (prev[source] ?? 0) + 1 }))
                  }
                />
              )
            })
          )}
        </>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
