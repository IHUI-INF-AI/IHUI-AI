// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管 · 记忆面板（2026-12-09 立 O72；2026-12-13 换真实数据源 + 合并旧库）。
 *
 * 同时读两个源，谁也不丢：
 *  - `/api/memory/layers`：引擎四层（语义 / 情景 / 程序 / 用户画像），可标空话、可真删；
 *  - `/api/memory`：早期记忆库（Redis，按作用域），保留「旧版 · 用户画像」等分组。
 * 空话治理：后端逐条标 noise，面板给警示条 + 一键清批（只碰引擎侧空话）。
 *
 * 2026-12-18 拆长：数据与动作在 `use-master-memory.ts`，单条行在 `master-memory-item-row.tsx`，
 * 三个二次确认弹层在 `master-memory-dialogs.tsx`，壳与类型在 `master-memory-confirm-dialog.tsx` / `master-memory-model.ts`。
 */

import { Brain, LogIn, RefreshCw } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { CountBadge, Loading, Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { MasterInlineNotice } from './master-inline-notice'
import { MasterMemoryDialogs } from './master-memory-dialogs'
import { MasterMemoryItemRow } from './master-memory-item-row'
import { useMasterMemory } from './use-master-memory'

interface MasterMemoryPanelProps {
  /** 初始是否自动拉取（默认是） */
  autoLoad?: boolean
  /** 每层最多展示的条数（默认 8，避免长表） */
  perGroupLimit?: number
}

export function MasterMemoryPanel({ autoLoad = true, perGroupLimit = 8 }: MasterMemoryPanelProps) {
  const t = useTranslations('masterMemory')
  const m = useMasterMemory(autoLoad)

  return (
    <section className="rounded-xl bg-master-canvas p-3" aria-label={t('panelAria')}>
      <header className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Brain className="h-4 w-4 text-master-ink-muted" aria-hidden />
          <span className="text-body font-medium text-master-ink">{t('title')}</span>
          {m.total > 0 ? (
            <CountBadge count={m.total} toneClassName="bg-master-soft text-master-ink-muted" />
          ) : null}
        </div>
        {m.guest ? null : (
          <Button
            variant="icon-muted"
            size="icon-xs"
            type="button"
            onClick={() => void m.load()}
            className="flex"
            aria-label={t('refreshAria')}
          >
            {m.loading ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden />
            )}
          </Button>
        )}
      </header>

      {m.guest ? (
        <div className="rounded-lg bg-master-soft px-3 py-2.5">
          <p className="text-size-label leading-5 text-master-ink-muted">{t('guestDesc')}</p>
          <Button size="xs" onClick={() => openLoginDialogOnce('/master')} className="mt-2">
            <LogIn className="h-3 w-3" aria-hidden />
            {t('guestAction')}
          </Button>
        </div>
      ) : (
        <>
          {m.loaded > 12 ? (
            <SearchInput
              value={m.query}
              onChange={(event) => m.setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && m.query) {
                  event.stopPropagation()
                  m.setQuery('')
                }
              }}
              placeholder={t('searchPlaceholder', { loaded: m.loaded })}
              aria-label={t('searchAria')}
              wrapperClassName="mb-2"
            />
          ) : null}

          {m.total > m.loaded ? (
            <p className="px-1 pb-1 text-size-badge leading-snug text-master-ink-subtle">
              {t('partialLoaded', { loaded: m.loaded, total: m.total, rest: m.total - m.loaded })}
            </p>
          ) : null}

          {m.error ? (
            <MasterInlineNotice tone="error" className="mb-2">
              {t('loadFailed', { error: m.error })}
            </MasterInlineNotice>
          ) : null}

          {m.sweepError ? (
            <MasterInlineNotice tone="error" className="mb-2">
              {m.sweepError}
            </MasterInlineNotice>
          ) : null}

          {m.purgeError ? (
            <MasterInlineNotice tone="error" className="mb-2">
              {m.purgeError}
            </MasterInlineNotice>
          ) : null}

          {m.internalCount > 0 ? (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-muted-soft px-2 py-1.5">
              <span className="min-w-0 text-size-caption leading-snug text-master-ink-muted">
                {t('internalWarn', { count: m.internalCount })}
              </span>
              <Button variant="ghost" size="auto" padX="1.5" padY="0.5"
                type="button"
                className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal shrink-0 rounded-md .5 text-size-badge font-medium text-master-ink-muted hover:bg-master-soft"
                onClick={() => {
                  m.setPurgeError(null)
                  m.setPurgeOpen(true)
                }}
              >
                {t('clearBtn')}
              </Button>
            </div>
          ) : null}

          {m.noiseCount > 0 ? (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-muted-soft px-2 py-1.5">
              <span className="min-w-0 text-size-caption leading-snug text-master-ink-muted">
                {t('noiseWarn', { loaded: m.loaded, count: m.noiseCount })}
              </span>
              <Button variant="ghost" size="auto" padX="1.5" padY="0.5"
                type="button"
                className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal shrink-0 rounded-md .5 text-size-badge font-medium text-master-ink-muted hover:bg-master-soft"
                onClick={() => {
                  m.setSweepError(null)
                  m.setSweepOpen(true)
                }}
              >
                {t('clearBtn')}
              </Button>
            </div>
          ) : null}

          {!m.error && !m.loading && m.groups.length > 0 && m.total === 0 ? (
            <p className="px-1 py-2 text-size-caption text-master-ink-subtle">{t('emptyAll')}</p>
          ) : null}

          <div className="space-y-3">
            {m.query.trim() &&
            m.loaded > 0 &&
            m.sortedGroups.every((group) => group.items.length === 0) ? (
              <p className="px-1 py-2 text-size-caption text-master-ink-subtle">
                {t('noSearchMatch', { query: m.query.trim() })}
              </p>
            ) : null}
            {m.sortedGroups.map((group) => (
              <div key={group.key} className="rounded-lg bg-muted-soft p-2">
                <div className="mb-0.5 flex items-baseline justify-between gap-2">
                  <span className="text-size-label font-medium text-master-ink">{group.label}</span>
                  <span className="shrink-0 text-size-badge tabular-nums text-master-ink-subtle">
                    {group.total > 0 ? t('groupTotal', { total: group.total }) : t('groupNone')}
                  </span>
                </div>
                <p className="mb-1 text-size-badge leading-snug text-master-ink-subtle">
                  {group.hint}
                </p>
                {group.items.length === 0 ? (
                  <p className="text-size-caption text-master-ink-subtle">
                    {group.key === 'pg:semantic' ? t('semanticEmpty') : t('emptyContent')}
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {group.items
                      .slice(0, m.expanded[group.key] ? group.items.length : perGroupLimit)
                      .map((item) => {
                        const editing =
                          m.editTarget?.group.key === group.key && m.editTarget.item.id === item.id
                        return (
                          <MasterMemoryItemRow
                            key={item.id}
                            item={item}
                            editing={editing}
                            editBusy={m.editBusy}
                            editError={editing ? m.editError : null}
                            onForget={() => {
                              m.setForgetTarget({ group, item })
                              m.setForgetError(null)
                            }}
                            onEdit={
                              group.source === 'pg'
                                ? () => {
                                    m.setEditTarget({ group, item })
                                    m.setEditError(null)
                                  }
                                : undefined
                            }
                            onCancelEdit={() => {
                              m.setEditTarget(null)
                              m.setEditError(null)
                            }}
                            onSaveEdit={(text) => void m.saveEdit(text)}
                          />
                        )
                      })}
                  </ul>
                )}
                {group.items.length > perGroupLimit && !m.expanded[group.key] ? (
                  <Button variant="ghost" size="auto" padX="1" padY="0.5"
                    type="button"
                    className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal mt-1 rounded-md .5 text-size-badge font-medium text-master-ink-muted hover:bg-master-soft"
                    onClick={() => m.setExpanded((prev) => ({ ...prev, [group.key]: true }))}
                  >
                    {t('expandRest', { count: group.items.length - perGroupLimit })}
                  </Button>
                ) : null}
              </div>
            ))}
          </div>

          <MasterMemoryDialogs {...m} />
        </>
      )}
    </section>
  )
}
