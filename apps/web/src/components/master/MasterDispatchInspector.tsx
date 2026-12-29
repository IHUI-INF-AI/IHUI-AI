// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · 派单实况抽屉（2026-12-06 新增）。
 *
 * 为什么在总管里再做一个入口：/subagents 页和 /subagents/detail 页其实早已消费
 * DAG / 配额 / 消息三组接口，但用户从总管的「我的任务」看不到它们，必须跳页。
 * 这里做成右侧抽屉：左边列出当前账号的派单，点一条就地看 DAG、配额和消息，
 * 不离开总管工作区。数据仍走原接口，不新建后端路由。
 */
'use client'

import { useCallback, useId, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { ChevronLeft, Network, RefreshCw, X } from 'lucide-react'

import { getAllSubagentDispatches } from '@ihui/api-client'
import { describeMasterError } from './master-error-text'
import { MasterInlineNotice } from './master-inline-notice'
import { useSmartPoll } from './master-poll'
import { masterRoleLabelKey } from './master-role-label-keys'
import { DispatchDetail } from './dispatch-inspector-detail'
import {
  STATUS_FALLBACK,
  STATUS_STYLES,
  dispatchStatusText,
  dispatchTitle,
  timeText,
} from './dispatch-inspector-meta'
import type { SubagentDispatch } from '@ihui/shared/subagents'
import { useMasterOverlayTrap } from './use-master-overlay-trap'
import { Button, TapTarget } from '@ihui/ui-react'

interface MasterDispatchInspectorProps {
  onClose: () => void
}

export function MasterDispatchInspector({ onClose }: MasterDispatchInspectorProps) {
  const t = useTranslations('masterDispatch')
  const roleT = useTranslations('masterAgentForm')
  const listFailedText = t('listFailed')
  const locale = useLocale()
  const [dispatches, setDispatches] = useState<SubagentDispatch[]>([])
  const [listLoading, setListLoading] = useState(false)
  const [listError, setListError] = useState('')
  const [selected, setSelected] = useState<SubagentDispatch | null>(null)

  // 派单实况是盖住整页的模态抽屉：Esc 只退栈顶这层，Tab 不跑到背后，关掉后焦点还回去。
  const panelRef = useRef<HTMLDivElement | null>(null)
  const stackId = `dispatch-inspector:${useId()}`
  useMasterOverlayTrap(stackId, panelRef, onClose)

  const loadList = useCallback(
    async (silent = false) => {
      if (!silent) setListLoading(true)
      try {
        const result = await getAllSubagentDispatches({ limit: 100 })
        setDispatches(result.dispatches ?? [])
        setListError('')
      } catch (err) {
        setListError(describeMasterError(err, listFailedText))
      } finally {
        if (!silent) setListLoading(false)
      }
    },
    [listFailedText],
  )

  // 有在跑的单就 2.5 秒一拍，静止 12 秒；页面隐藏不跑，切回来立即补一拍。
  const hasActive = dispatches.some(
    (dispatch) => dispatch.status === 'running' || dispatch.status === 'pending',
  )
  useSmartPoll(
    useCallback(() => loadList(true), [loadList]),
    { active: hasActive, activeMs: 2500, idleMs: 12000 },
  )

  return (
    <div className="fixed inset-0 z-modal flex justify-end" data-testid="master-dispatch-inspector">
      <Button
        variant="bare"
        size="auto"
        type="button"
        aria-label={t('closeAria')}
        className="absolute inset-0 rounded-none bg-black/30"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('inspectorTitle')}
        className="relative flex h-full w-full max-w-[620px] flex-col bg-master-surface shadow-elevation-xl"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 px-5 py-4">
          <div className="flex min-w-0 items-center gap-2">
            {selected && (
              <Button
                variant="bare"
                size="icon-sm"
                type="button"
                onClick={() => setSelected(null)}
                aria-label={t('backToListAria')}
                className="text-master-ink-muted transition hover:bg-master-soft-2"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-size-subtitle font-semibold text-master-ink">
                {selected ? dispatchTitle(selected, t) : t('inspectorTitle')}
              </h2>
              <p className="truncate text-size-caption text-master-ink-faint">
                {selected
                  ? t('detailSubtitle', {
                      status: dispatchStatusText(selected.status, t),
                      time: timeText(selected.createdAt, locale),
                    })
                  : t('listSubtitle')}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              size="icon"
              onClick={() => void loadList(false)}
              disabled={listLoading}
              aria-label={t('refreshAria')}
              className="border border-line-container bg-master-surface text-master-ink-muted hover:bg-master-soft-2"
              variant="icon-muted"
            >
              <RefreshCw className={listLoading ? 'animate-spin' : ''} />
            </Button>
            <Button
              size="icon"
              onClick={onClose}
              aria-label={t('closeAria')}
              className="border border-line-container bg-master-surface text-master-ink-muted hover:bg-master-soft-2"
              variant="icon-muted"
            >
              <X />
            </Button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
          {selected ? (
            <DispatchDetail dispatch={selected} />
          ) : listError ? (
            <MasterInlineNotice
              tone="error"
              action={
                <Button
                  variant="bare"
                  size="auto"
                  type="button"
                  onClick={() => void loadList(false)}
                  className="underline underline-offset-2"
                >
                  {t('retry')}
                </Button>
              }
            >
              {listError}
            </MasterInlineNotice>
          ) : listLoading && dispatches.length === 0 ? (
            <p className="py-16 text-center text-size-label text-master-ink-faint">
              {t('loadingList')}
            </p>
          ) : dispatches.length === 0 ? (
            <p className="py-16 text-center text-size-label text-master-ink-faint">
              {t('emptyList')}
            </p>
          ) : (
            <ul className="space-y-1.5">
              {dispatches.map((dispatch) => (
                <li key={dispatch.id}>
                  <TapTarget
                    type="button"
                    onClick={() => setSelected(dispatch)}
                    className="w-full rounded-lg border border-line-divider bg-master-canvas px-3 py-2.5 text-left transition hover:border-line-container hover:bg-master-surface"
                  >
                    <div className="flex items-center gap-2">
                      <Network className="h-3.5 w-3.5 shrink-0 text-master-gold" />
                      <span className="min-w-0 flex-1 truncate text-size-label font-semibold text-master-ink">
                        {dispatchTitle(dispatch, t)}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-size-badge ${
                          STATUS_STYLES[dispatch.status] ?? STATUS_FALLBACK
                        }`}
                      >
                        {dispatchStatusText(dispatch.status, t)}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-size-caption text-master-ink-faint">
                      {dispatch.agentRole && (
                        <span>{roleT(masterRoleLabelKey(dispatch.agentRole))}</span>
                      )}
                      <span>
                        · {t('dispatchedAt', { time: timeText(dispatch.createdAt, locale) })}
                      </span>
                      <span>{t('dispatchNumber', { id: dispatch.id.slice(0, 8) })}</span>
                    </div>
                  </TapTarget>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
