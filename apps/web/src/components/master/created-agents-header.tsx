// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的智能体」页头与提示条（2026-12-10 O76 第九刀）：
 * 三档页签、新建表单、批量条、通知与「建好即派活」成功条，从 MasterCreatedAgentsPanel.tsx 原样搬出。
 */
'use client'

import Link from 'next/link'
import { ArrowRight, Loader2, Plus, RefreshCw, Sparkles, X } from 'lucide-react'

import { MasterButton } from './master-button'
import { MasterInlineNotice } from './master-inline-notice'
import { MasterAgentCreateForm } from './MasterAgentCreateForm'
import type { CreatedAgentsCtx } from './created-agents-data'
import { MasterDispatchButton } from './master-dispatch-composer'
import { CreatedAgentsTransfer } from './CreatedAgentsTransfer'
import { useTranslations } from 'next-intl'
import { TapTarget } from '@ihui/ui-react'

export function CreatedAgentsHeader({ ctx }: { ctx: CreatedAgentsCtx }) {
  const t = useTranslations('createdAgents')
  // 批量动作名来自数据层的中文枚举，这里只做展示映射，不改数据口径。
  const bulkLabel = (action: string) =>
    action === 'restore'
      ? t('bulkRestore')
      : action === 'disable'
        ? t('bulkDisable')
        : action === 'enable'
          ? t('bulkEnable')
          : action
  // 批量条按勾选条目的当前状态分开展示（2026-12-18）：只勾了已停用的智能体时
  // 不能再只摆一个「停用所选」，要给出「启用所选」；混合勾选时两组按钮都在，
  // 各自动自己那一拨，不把不需要改状态的条目也送去接口。
  const selectedItems = ctx.selectableDefinitions.filter((item) => ctx.selected.has(item.id))
  const activeSelectedCount = selectedItems.filter((item) => item.status === 'active').length
  const stoppedSelectedCount = selectedItems.length - activeSelectedCount
  return (
    <>
      <header className="flex shrink-0 flex-wrap items-start justify-between gap-3 px-7 py-6">
        <div className="min-w-[240px] flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="whitespace-nowrap text-size-headline font-semibold leading-8 text-master-ink">
              {t('title')}
            </h2>
            <div className="flex shrink-0 whitespace-nowrap rounded-md bg-master-surface p-0.5">
              <TapTarget
                type="button"
                onClick={() => {
                  ctx.setView('active')
                  ctx.setSelected(new Set())
                  ctx.setBulkReceipt(null)
                }}
                aria-pressed={ctx.view === 'active'}
                className={`shrink-0 whitespace-nowrap rounded-md px-2 py-1 text-size-caption transition ${
                  ctx.view === 'active'
                    ? 'bg-master-soft-3 text-master-ink'
                    : 'text-master-ink-subtle hover:text-master-ink'
                }`}
              >
                {t('tabActive')}
              </TapTarget>
              <TapTarget
                type="button"
                onClick={() => {
                  ctx.setView('deleted')
                  ctx.setSelected(new Set())
                  ctx.setBulkReceipt(null)
                }}
                aria-pressed={ctx.view === 'deleted'}
                className={`shrink-0 whitespace-nowrap rounded-md px-2 py-1 text-size-caption transition ${
                  ctx.view === 'deleted'
                    ? 'bg-master-soft-3 text-master-ink'
                    : 'text-master-ink-subtle hover:text-master-ink'
                }`}
              >
                {t('tabDeleted')}
              </TapTarget>
              <TapTarget
                type="button"
                onClick={() => {
                  ctx.setView('all')
                  ctx.setSelected(new Set())
                  ctx.setBulkReceipt(null)
                }}
                aria-pressed={ctx.view === 'all'}
                className={`shrink-0 whitespace-nowrap rounded-md px-2 py-1 text-size-caption transition ${
                  ctx.view === 'all'
                    ? 'bg-master-soft-3 text-master-ink'
                    : 'text-master-ink-subtle hover:text-master-ink'
                }`}
              >
                {t('tabAll')}
              </TapTarget>
            </div>
          </div>
          {/* 2026-12-11：中间栏被拖到 300px 时这段说明会被压成每行 4 个字。
              两行封顶比"竖排一大坨"可读，完整语义仍可从可见的两行读出来。 */}
          <p className="mt-1 line-clamp-2 max-w-[680px] text-size-label leading-5 text-master-ink-subtle">
            {ctx.view === 'deleted'
              ? t('hintDeleted')
              : ctx.view === 'all'
                ? t('hintAll')
                : t('hintActive')}
          </p>
          {/* 总账读数常驻（2026-12-16）：原来这行只长在「全部（三套）」页签里，
              人在「在用的 / 回收站」就不知道三套体系一共多少只手。数据仍只取 /unified 一份。 */}
          {ctx.unified?.counts ? (
            <p
              data-testid="master-counts-line"
              className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-size-caption text-master-ink-subtle"
            >
              <span className="font-semibold text-master-ink-muted">
                {t('totalCount', { count: ctx.unified.counts.total })}
              </span>
              <span>{t('registry', { count: ctx.unified.counts.registry })}</span>
              <span className="text-master-ink-faint">·</span>
              <span>{t('workspace', { count: ctx.unified.counts.workspace })}</span>
              <span className="text-master-ink-faint">·</span>
              <span>{t('subagentRole', { count: ctx.unified.counts.subagentRole })}</span>
            </p>
          ) : null}
          {/* 说明文字在 390px 宽的中间栏里会被两行截断，把「我的任务」放在段尾
              等于永远点不到；单独一行常驻，窄栏宽栏都能看见。 */}
          {ctx.view === 'active' && (
            <Link
              href="/master?view=tasks"
              className="mt-1 inline-flex items-center gap-1 text-size-caption text-master-ink-subtle underline underline-offset-2 transition hover:text-master-ink"
            >
              {t('tasksHint')}
              <ArrowRight className="h-3 w-3" />
            </Link>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {ctx.view !== 'deleted' && <CreatedAgentsTransfer ctx={ctx} />}
          {ctx.view !== 'deleted' && (
            <MasterButton
              tone="inkSolid"
              size="label"
              onClick={() => {
                ctx.setCreateError('')
                ctx.setJustCreated(null)
                ctx.setCreateOpen((open) => !open)
              }}
              aria-expanded={ctx.createOpen}
            >
              <Plus className={`h-3.5 w-3.5 transition ${ctx.createOpen ? 'rotate-45' : ''}`} />
              {ctx.createOpen ? t('collapseCreate') : t('newAgent')}
            </MasterButton>
          )}
          <MasterButton
            size="label"
            type="button"
            onClick={() => {
              // 「全部（三套）」的清单来自 /unified，定义明细来自 /definitions；
              // 只刷后者会出现“按钮转了一圈，页面还是旧的”。两腿都刷才叫刷新。
              // 头部总账读数也取自 /unified，其它页签同样静默补一拍。
              void ctx.load(false)
              void ctx.loadUnified(ctx.view !== 'all')
            }}
            disabled={ctx.loading || (ctx.view === 'all' && ctx.unifiedLoading)}
            className="px-3"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${ctx.loading ? 'animate-spin' : ''}`} />
            {t('refresh')}
          </MasterButton>
        </div>
      </header>

      {ctx.createOpen && ctx.view !== 'deleted' && (
        <div className="shrink-0 px-7 pt-4">
          <MasterAgentCreateForm
            knownTools={ctx.knownTools}
            knownSkills={ctx.knownSkills}
            busy={ctx.creating}
            error={ctx.createError}
            onSubmit={ctx.createAgent}
            onCancel={() => ctx.setCreateOpen(false)}
          />
        </div>
      )}

      {ctx.selectedCount > 0 && (
        <div className="shrink-0 px-7 pt-4">
          <div className="flex flex-wrap items-center gap-2 rounded-md bg-master-soft-2 px-3 py-2 text-size-label text-master-ink-muted">
            <span>{t('selected', { count: ctx.selectedCount })}</span>
            {ctx.bulkBusy ? (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {t('processing', { done: ctx.bulkDone, total: ctx.selectedCount })}
              </span>
            ) : (
              <>
                {ctx.view === 'deleted' ? (
                  <MasterButton
                    size="caption"
                    type="button"
                    onClick={() => void ctx.bulkAction('restore')}
                    className="py-1 text-master-ink hover:bg-master-soft-3"
                  >
                    {t('restoreSelected')}
                  </MasterButton>
                ) : (
                  <>
                    {activeSelectedCount > 0 && (
                      <MasterButton
                        size="caption"
                        type="button"
                        onClick={() => void ctx.bulkAction('disable')}
                        className="py-1 text-master-ink hover:bg-master-soft-3"
                      >
                        {t('disableSelected')}
                      </MasterButton>
                    )}
                    {stoppedSelectedCount > 0 && (
                      <MasterButton
                        size="caption"
                        type="button"
                        onClick={() => void ctx.bulkAction('enable')}
                        className="py-1 text-master-ink hover:bg-master-soft-3"
                      >
                        {t('enableSelected')}
                      </MasterButton>
                    )}
                  </>
                )}
                <TapTarget
                  type="button"
                  onClick={() => ctx.setSelected(new Set())}
                  className="rounded-md px-2 py-1 text-size-caption text-master-ink-subtle transition hover:bg-master-soft-3"
                >
                  {t('clearSelection')}
                </TapTarget>
              </>
            )}
            <span className="text-size-caption text-master-ink-faint">{t('bulkNote')}</span>
          </div>
        </div>
      )}

      {ctx.bulkReceipt && (
        <div className="shrink-0 px-7 pt-4">
          <div
            data-testid="created-agents-bulk-receipt"
            className="rounded-md bg-master-canvas px-4 py-2.5 text-size-label text-master-ink-muted"
          >
            <div className="flex items-start gap-2">
              <p className="min-w-0 flex-1">
                {t('receiptTitle', {
                  label: bulkLabel(ctx.bulkReceipt.action),
                  succeeded: ctx.bulkReceipt.succeeded,
                })}
                {ctx.bulkReceipt.failed > 0
                  ? t('receiptFailed', { failed: ctx.bulkReceipt.failed })
                  : t('receiptAllDone')}
                {t('receiptTotal', { total: ctx.bulkReceipt.total })}
              </p>
              <TapTarget
                type="button"
                aria-label={t('closeReceipt')}
                onClick={() => ctx.setBulkReceipt(null)}
                className="-mr-1 shrink-0 rounded-md p-1 text-master-ink-faint transition hover:bg-master-soft-2 hover:text-master-ink"
              >
                <X className="h-3.5 w-3.5" />
              </TapTarget>
            </div>
            <ul className="mt-1.5 space-y-1">
              {ctx.bulkReceipt.items.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-baseline gap-x-1.5 text-size-caption"
                >
                  <span className="font-medium text-master-ink">{item.name}</span>
                  <span className={item.ok ? 'text-master-green' : 'text-master-red'}>
                    {item.ok
                      ? t('doneLabel', { label: bulkLabel(ctx.bulkReceipt?.action ?? '') })
                      : t('failedLabel', {
                          label: bulkLabel(ctx.bulkReceipt?.action ?? ''),
                          reason: item.reason || t('unknownReason'),
                        })}
                  </span>
                </li>
              ))}
            </ul>
            {ctx.bulkReceipt.failed > 0 ? (
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                <MasterButton
                  size="caption"
                  type="button"
                  disabled={ctx.bulkBusy}
                  onClick={() => void ctx.retryFailedBulk()}
                >
                  {t('retryFailed', { count: ctx.bulkReceipt.failed })}
                </MasterButton>
                <p className="text-size-caption text-master-ink-faint">{t('retryHint')}</p>
              </div>
            ) : ctx.bulkReceipt.action !== 'restore' && ctx.bulkReceipt.undoable !== false ? (
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                <MasterButton
                  size="caption"
                  type="button"
                  disabled={ctx.bulkBusy}
                  onClick={() => void ctx.undoLastBulk()}
                >
                  {t('undo', {
                    label: bulkLabel(ctx.bulkReceipt.action),
                    count: ctx.bulkReceipt.succeeded,
                  })}
                </MasterButton>
                <p className="text-size-caption text-master-ink-faint">{t('undoHint')}</p>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* 2026-12-14：「在用的」一只自建都没有时，这份清单本来就没有东西可失败 ——
          限流/断网把整条红条糊在主区顶部，反而盖掉了「现成能派活的」那块。
          这种情况把错误下沉到空态里的一行淡提示（空态自带重试），不在这里抢视线。 */}
      {(ctx.notice || (ctx.error && (ctx.hasDefinitions || ctx.view === 'deleted'))) && (
        <div className="flex shrink-0 flex-col gap-2 px-7 pt-4">
          {ctx.notice && (
            <MasterInlineNotice
              tone="success"
              onDismiss={() => ctx.setNotice('')}
              dismissLabel={t('dismissNotice')}
            >
              {ctx.notice}
            </MasterInlineNotice>
          )}
          {ctx.error && (
            <MasterInlineNotice
              tone="error"
              action={
                <MasterButton size="caption" type="button" onClick={() => void ctx.load(false)}>
                  {t('retry')}
                </MasterButton>
              }
            >
              {ctx.error}
            </MasterInlineNotice>
          )}
        </div>
      )}

      {/* 建完即派活（2026-12-16 再改一步）：按钮旁就地弹输入框，写完「要它做什么」
          回车直接交给总管派发（`@名字 任务`）；不再是只预填「@名字 」让人再补一路。
          想先单独聊聊的，卡片上有「对话」入口。 */}
      {ctx.justCreated && ctx.view !== 'deleted' && (
        <div className="shrink-0 px-7 pt-4">
          <div className="flex flex-wrap items-center gap-2 rounded-md bg-master-green-soft px-4 py-2.5 text-size-label text-master-ink">
            <Sparkles className="h-4 w-4 shrink-0 text-master-green" />
            <span className="min-w-0 flex-1">
              {t('createdNotice', { name: ctx.justCreated.displayName ?? '' })}
            </span>
            <MasterDispatchButton
              agentName={ctx.justCreated.displayName ?? ''}
              tone="inkSolid"
              size="compact"
              onSubmitted={() => ctx.setJustCreated(null)}
              className="text-size-label"
            />
            <TapTarget
              type="button"
              aria-label={t('closeCreated')}
              onClick={() => ctx.setJustCreated(null)}
              className="rounded-md px-2 py-1 text-size-caption text-master-ink-subtle transition hover:bg-master-soft-3"
            >
              {t('later')}
            </TapTarget>
          </div>
        </div>
      )}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
