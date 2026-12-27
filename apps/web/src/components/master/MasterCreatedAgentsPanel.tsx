// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的智能体（2026-11-29 用户定档拆分）：
 *
 * 这里只放“可复用的智能体定义”，按 created_by = 当前账号收口，不按会话裁剪。
 * 一次派发/一次运行属于“任务”，统一放到「我的任务」，避免把任务流水叫成智能体。
 *
 * 总管对自建定义有管理权：停用/启用，删除走预检 → 审批 → 输入标识确认。
 */
'use client'

import { useEffect } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { formatDateTimeFields } from '@/lib/format'
import { Skeleton } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'

import { CreatedAgentsDialogs } from './created-agents-dialogs'
import { AgentDefinitionCard, EmptyState } from './created-agents-card'
import { CreatedAgentsHeader } from './created-agents-header'
import { useCreatedAgents } from './created-agents-data'
import { CreatedAgentsUnified } from './created-agents-unified'
import { CreatedAgentsEmptyStart } from './created-agents-empty-starters'
import { matchesUnifiedKeyword } from './created-agents-unified-label'
import { masterRoleLabelKey } from './master-role-label-keys'
import { MasterButton } from './master-button'

interface MasterCreatedAgentsPanelProps {
  className?: string
}

export function MasterCreatedAgentsPanel({ className = '' }: MasterCreatedAgentsPanelProps) {
  const t = useTranslations('createdAgents')
  const roleT = useTranslations('masterAgentForm')
  const locale = useLocale()
  const ctx = useCreatedAgents(className)
  const setNotice = ctx.setNotice
  // 2026-12-13 真实页面：删除提示从 02:35 一直挂到 02:41，切页也不走。
  // 成功提示只负责「刚才那一下」的确认，6 秒后自动收起；错误仍常驻等处理。
  useEffect(() => {
    if (!ctx.notice) return
    const timer = window.setTimeout(() => setNotice(''), 6000)
    return () => window.clearTimeout(timer)
  }, [ctx.notice, setNotice])
  const {
    loading,
    error,
    updatedAt,
    busyId,
    view,
    selected,
    copyingId,
    toggleDefinition,
    openDelete,
    visibleDefinitions,
    hasDefinitions,
    toggleSelect,
    restoreDefinition,
    copyDefinition,
    setChatTarget,
    setEditingId,
    keyword,
    setKeyword,
  } = ctx

  // 搜索只在本地过滤（2026-12-11）：两份视图各握整份清单，边打边滤比远程搜索快。
  // 2026-12-20：命中范围改用与「全部（三套）」共用的 matchesUnifiedKeyword，
  // 名字/描述/工具/角色（含已翻译角色名）口径一处维护；搜「审查」「写作」也能命中。
  const keywordLc = keyword.trim().toLowerCase()
  const shownDefinitions = keywordLc
    ? visibleDefinitions.filter((item) =>
        matchesUnifiedKeyword(item, keyword, roleT(masterRoleLabelKey(item.role))),
      )
    : visibleDefinitions
  // 当前筛选结果里能批量操作的（内置定义不属于个人，不能停用/恢复）；全选按钮只动这一批，
  // 搜索后词变了按新清单算，避免把没看见的智能体一起勾上。
  const selectableShown = shownDefinitions.filter((item) => !item.isBuiltin)
  const allShownSelected =
    selectableShown.length > 0 && selectableShown.every((item) => selected.has(item.id))

  return (
    <section className={`@container flex h-full min-h-0 flex-col bg-transparent ${className}`}>
      <CreatedAgentsHeader ctx={ctx} />

      <div className="min-h-0 flex-1 overflow-y-auto px-7 pb-8">
        {view === 'all' ? (
          <CreatedAgentsUnified ctx={ctx} />
        ) : loading && !hasDefinitions ? (
          <div role="status" aria-busy="true">
            <span className="sr-only">{t('loadingList')}</span>
            <div className="grid gap-2.5 pt-5 @md:grid-cols-2" aria-hidden="true">
              {Array.from({ length: 4 }, (_, index) => (
                <div
                  key={index}
                  className="rounded-lg border border-line-container bg-master-canvas px-4 py-3.5"
                >
                  <div className="flex items-start gap-3">
                    <Skeleton className="h-10 w-10 shrink-0 rounded-md" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-center gap-2">
                        <Skeleton className="h-5 w-28 rounded" />
                        <Skeleton className="h-5 w-12 rounded" />
                      </div>
                      <Skeleton className="h-4 w-full rounded-xs" />
                      <Skeleton className="h-4 w-2/3 rounded-xs" />
                      <Skeleton className="h-3 w-1/2 rounded-xs" />
                      <div className="flex gap-2 pt-1">
                        <Skeleton className="h-8 w-16 rounded" />
                        <Skeleton className="h-8 w-16 rounded" />
                        <Skeleton className="h-8 w-16 rounded" />
                        <Skeleton className="h-8 w-16 rounded" />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : !hasDefinitions ? (
          view === 'deleted' ? (
            <EmptyState title={t('recycleEmptyTitle')} body={t('recycleEmptyBody')} />
          ) : (
            // 2026-12-14：这里不再用 `!error` 卡住空态。清单读失败（常见 429）时
            // 过去整块空态会被换成一条红条，主区又回到大片空白；而「能派活的」那份
            // 清单跟这次失败无关，本来就该照常摆出来。
            <CreatedAgentsEmptyStart ctx={ctx} listError={error} />
          )
        ) : (
          <>
            {hasDefinitions && (
              <section className="pt-5">
                <div className="mb-3 flex flex-wrap items-baseline gap-2">
                  <h3 className="text-size-strong font-semibold text-master-ink">
                    {view === 'deleted' ? t('deletedSectionTitle') : t('createdSectionTitle')}
                  </h3>
                  <span className="rounded-md bg-master-soft-3 px-2 py-0.5 text-size-caption text-master-ink-subtle">
                    {keywordLc
                      ? `${shownDefinitions.length}/${visibleDefinitions.length}`
                      : visibleDefinitions.length}
                  </span>
                  <span className="text-size-caption text-master-ink-faint">
                    {t('ownershipHint')}
                  </span>
                  {selectableShown.length > 0 && (
                    <MasterButton
                      size="caption"
                      type="button"
                      onClick={() =>
                        ctx.selectMany(
                          selectableShown.map((item) => item.id),
                          !allShownSelected,
                        )
                      }
                    >
                      {allShownSelected
                        ? t('cancelSelectAll')
                        : t('selectAllCurrent', { count: selectableShown.length })}
                    </MasterButton>
                  )}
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
                    wrapperClassName="ml-auto w-full max-w-[220px]"
                  />
                </div>
                {shownDefinitions.length === 0 ? (
                  <p className="py-10 text-center text-size-label leading-5 text-master-ink-faint">
                    {t('noMatch', { keyword: keyword.trim() })}
                  </p>
                ) : (
                  <ul className="grid gap-2.5 @md:grid-cols-2">
                    {shownDefinitions.map((item) => (
                      <AgentDefinitionCard
                        key={item.id}
                        item={item}
                        busy={busyId === item.id}
                        copying={copyingId === item.id}
                        deleted={view === 'deleted'}
                        selected={selected.has(item.id)}
                        onToggleSelect={() => toggleSelect(item.id)}
                        onToggle={() => void toggleDefinition(item)}
                        onDelete={() => openDelete(item)}
                        onRestore={() => void restoreDefinition(item)}
                        onEdit={() => setEditingId(item.id)}
                        onCopy={() => void copyDefinition(item)}
                        onChat={() => setChatTarget(item)}
                      />
                    ))}
                  </ul>
                )}
              </section>
            )}
          </>
        )}
        {view !== 'all' && updatedAt && hasDefinitions && (
          <p className="mt-5 text-center text-size-caption text-master-ink-faint">
            {t('autoRefresh', {
              time: formatDateTimeFields(
                updatedAt,
                { hour: 'numeric', minute: '2-digit', second: '2-digit' },
                { locale },
              ),
            })}
          </p>
        )}
      </div>

      <CreatedAgentsDialogs ctx={ctx} />
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
