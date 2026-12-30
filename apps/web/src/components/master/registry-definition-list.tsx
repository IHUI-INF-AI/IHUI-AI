// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 智能体库（非 embedded）：新建表单 + 搜索筛状态 + 卡片网格。
 * 从 registry-console-views.tsx 原样搬出（2026-12-10 O76 收口）。
 */
'use client'

import { LayoutTemplate, Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { MasterAgentCreateForm } from './MasterAgentCreateForm'
import { MASTER_FOCUS_RING } from './master-form-fields'
import { masterRoleLabelKey } from './master-role-label-keys'
import type { RegistryConsoleData } from './registry-console-data'
import { MasterButton } from '@/components/master/master-button'
import { Button, NativeSelect, StatusPill } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'

export function RegistryDefinitionList({
  ctx,
  searchOpen,
  onSearchOpenChange,
}: {
  ctx: RegistryConsoleData
  /** 顶栏搜索按钮受控打开唯一搜索面板；不传时由搜索条自己管开合。 */
  searchOpen?: boolean
  onSearchOpenChange?: (open: boolean) => void
}) {
  const t = useTranslations('masterAgentList')
  const tForm = useTranslations('masterAgentForm')
  const filtersActive = ctx.query.trim().length > 0 || ctx.status !== 'active'
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 px-[calc(var(--spacing-2xl)_+_var(--spacing-xs))] py-6">
        <div>
          <h2 className="text-size-headline font-semibold leading-8 text-master-ink">
            {t('title')}
          </h2>
          <p className="mt-1 text-size-label text-master-ink-subtle">{t('subtitle')}</p>
        </div>
        <MasterButton tone="inkSolid" size="label" onClick={ctx.toggleCreate}>
          <Plus className="h-3.5 w-3.5" />
          {ctx.showCreate ? t('collapseCreate') : t('newAgent')}
        </MasterButton>
      </div>

      {ctx.showCreate && (
        <div className="shrink-0 px-[calc(var(--spacing-2xl)_+_var(--spacing-xs))] py-4">
          <MasterAgentCreateForm
            knownTools={ctx.knownTools}
            knownSkills={[]}
            busy={ctx.creating}
            error={ctx.createError}
            onSubmit={ctx.createAgent}
            onCancel={() => ctx.setShowCreate(false)}
          />
        </div>
      )}

      <div className="flex shrink-0 flex-wrap gap-2 px-[calc(var(--spacing-2xl)_+_var(--spacing-xs))] py-3">
        <SearchInput
          placeholder={t('searchPlaceholder')}
          aria-label={t('searchAria')}
          value={ctx.query}
          onChange={(event) => ctx.setQuery(event.target.value)}
          open={searchOpen}
          onOpenChange={onSearchOpenChange}
          onKeyDown={(event) => {
            if (event.key === 'Escape') ctx.setQuery('')
          }}
          wrapperClassName="min-w-56 flex-1"
        />
        <NativeSelect
          value={ctx.status}
          onChange={(event) => ctx.setStatus(event.target.value)}
          aria-label={t('filterAria')}
          className={`rounded-md border border-line-container bg-master-canvas px-3 py-2 text-size-label text-master-ink-muted ${MASTER_FOCUS_RING}`}
        >
          <option value="active">{t('statusActive')}</option>
          <option value="disabled">{t('statusDisabled')}</option>
          <option value="deleted">{t('statusDeleted')}</option>
          <option value="">{t('statusAll')}</option>
        </NativeSelect>
        <Button size="auto"
          variant="bare"
          type="button"
          onClick={() => void ctx.reload()}
          className="rounded-md border border-line-container bg-master-surface px-3 py-2 text-size-label text-master-ink-muted transition hover:bg-master-soft-2"
        >
          {t('refresh')}
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-[calc(var(--spacing-2xl)_+_var(--spacing-xs))] pb-6">
        {ctx.loading ? (
          <p className="py-[calc(var(--spacing-4xl)_+_var(--spacing-lg))] text-center text-size-label text-master-ink-faint">
            {t('loading')}
          </p>
        ) : ctx.visibleItems.length === 0 ? (
          <div className="rounded-lg border border-line-divider bg-master-canvas py-[calc(var(--spacing-4xl)_+_var(--spacing-lg))] text-center">
            <p className="text-size-label text-master-ink-faint">
              {filtersActive ? t('noMatch') : t('empty')}
            </p>
            {filtersActive && (
              <Button size="auto"
                variant="bare"
                type="button"
                onClick={() => {
                  ctx.setQuery('')
                  ctx.setStatus('active')
                }}
                className={`mt-3 inline-flex items-center rounded-md border border-line-container bg-master-surface px-3 py-1.5 text-size-label text-master-ink-muted transition hover:bg-master-soft-2 ${MASTER_FOCUS_RING}`}
              >
                {t('clearFilters')}
              </Button>
            )}
          </div>
        ) : (
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr))]">
            {ctx.visibleItems.map((item) => (
              <article
                key={item.id}
                className="ui-lift group flex min-h-[154px] flex-col rounded-lg border border-line-divider bg-master-canvas p-4 transition hover:border-line-container hover:bg-master-surface"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-master-soft-3 text-master-ink-muted">
                    <LayoutTemplate className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="line-clamp-2 text-size-strong font-semibold leading-6 text-master-ink">
                      {item.displayName || t('unnamed')}
                    </h3>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-size-caption text-master-ink-subtle">
                  <StatusPill toneClassName="bg-master-soft-3 font-normal whitespace-normal">
                    {tForm(masterRoleLabelKey(item.role))}
                  </StatusPill>
                  <span>{item.scope === 'team' ? t('scopeTeam') : t('scopePersonal')}</span>
                  {item.isBuiltin && <span>{t('builtin')}</span>}
                </div>

                <div className="mt-auto flex items-center justify-between pt-3">
                  <span className="inline-flex items-center gap-1.5 text-size-label text-master-ink-subtle">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        item.status === 'active'
                          ? 'bg-master-green'
                          : item.status === 'disabled'
                            ? 'bg-master-ink-faint'
                            : 'bg-master-line-3'
                      }`}
                    />
                    {item.status === 'active'
                      ? t('statusActive')
                      : item.status === 'disabled'
                        ? t('statusDisabled')
                        : item.status === 'deleted'
                          ? t('statusDeleted')
                          : item.status}
                  </span>
                  <div className="flex items-center gap-2.5 text-size-label">
                    <Button
                      variant="bare"
                      size="auto"
                      type="button"
                      className="text-master-ink-muted transition hover:text-master-ink"
                      onClick={() => void ctx.inspect(item)}
                    >
                      {t('details')}
                    </Button>
                    {item.status !== 'deleted' && (
                      <Button
                        variant="bare"
                        size="auto"
                        type="button"
                        className="text-master-ink-muted transition hover:text-master-ink"
                        onClick={() => void ctx.toggle(item)}
                      >
                        {item.status === 'active' ? t('disable') : t('enable')}
                      </Button>
                    )}
                    {item.status !== 'deleted' && !item.isBuiltin && (
                      <Button
                        variant="bare"
                        size="auto"
                        type="button"
                        className="text-master-red transition hover:text-master-red"
                        onClick={() => void ctx.startDelete(item)}
                      >
                        {t('delete')}
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/** 审批收件箱：待确认 / 已处理两档，含过期提示与「加载更多」。 */
