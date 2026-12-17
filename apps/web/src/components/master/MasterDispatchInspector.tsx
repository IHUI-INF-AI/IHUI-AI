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

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { ChevronLeft, Network, RefreshCw, X } from 'lucide-react'

import { getAllSubagentDispatches } from '@ihui/api-client'
import { describeMasterError } from './master-error-text'
import { useSmartPoll } from './master-poll'
import { masterRoleLabel } from './master-utils'
import { DispatchDetail } from './dispatch-inspector-detail'
import {
  STATUS_FALLBACK,
  STATUS_LABELS,
  STATUS_STYLES,
  dispatchTitle,
  timeText,
} from './dispatch-inspector-meta'
import type { SubagentDispatch } from '@ihui/shared/subagents'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { Button, TapTarget } from '@ihui/ui-react'

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'

interface MasterDispatchInspectorProps {
  onClose: () => void
}

export function MasterDispatchInspector({ onClose }: MasterDispatchInspectorProps) {
  const [dispatches, setDispatches] = useState<SubagentDispatch[]>([])
  const [listLoading, setListLoading] = useState(false)
  const [listError, setListError] = useState('')
  const [selected, setSelected] = useState<SubagentDispatch | null>(null)

  // 派单实况是盖住整页的模态抽屉：Esc 只退栈顶这层，Tab 不跑到背后，关掉后焦点还回去。
  const panelRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const stackId = `dispatch-inspector:${useId()}`
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    pushOverlay(stackId)
    triggerRef.current = document.activeElement as HTMLElement | null
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (!isTopOverlay(stackId)) return
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab' || !panelRef.current) return
      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      )
      if (focusable.length === 0) return
      const first = focusable[0]!
      const last = focusable[focusable.length - 1]!
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    panelRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)?.focus()
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      popOverlay(stackId)
      triggerRef.current?.focus()
    }
  }, [stackId])

  const loadList = useCallback(async (silent = false) => {
    if (!silent) setListLoading(true)
    try {
      const result = await getAllSubagentDispatches({ limit: 100 })
      setDispatches(result.dispatches ?? [])
      setListError('')
    } catch (err) {
      setListError(describeMasterError(err, '派单列表读取失败'))
    } finally {
      if (!silent) setListLoading(false)
    }
  }, [])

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
      <button
        type="button"
        aria-label="关闭派单实况"
        className="absolute inset-0 bg-black/30"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="派单实况"
        className="relative flex h-full w-full max-w-[620px] flex-col bg-master-surface shadow-elevation-xl"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 px-5 py-4">
          <div className="flex min-w-0 items-center gap-2">
            {selected && (
              <TapTarget
                type="button"
                onClick={() => setSelected(null)}
                aria-label="返回派单列表"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-master-ink-muted transition hover:bg-master-soft-2"
              >
                <ChevronLeft className="h-4 w-4" />
              </TapTarget>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-size-subtitle font-semibold text-master-ink">
                {selected ? dispatchTitle(selected) : '派单实况'}
              </h2>
              <p className="truncate text-size-caption text-master-ink-faint">
                {selected
                  ? `${STATUS_LABELS[selected.status] ?? selected.status} · ${timeText(selected.createdAt)} 派出`
                  : '当前账号的子智能体派单，点开看 DAG、配额与消息'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              size="icon"
              onClick={() => void loadList(false)}
              disabled={listLoading}
              aria-label="刷新派单列表"
              className="border border-stroke-default bg-master-surface text-master-ink-muted hover:bg-master-soft-2"
              variant="icon-muted"
            >
              <RefreshCw className={listLoading ? 'animate-spin' : ''} />
            </Button>
            <Button
              size="icon"
              onClick={onClose}
              aria-label="关闭派单实况"
              className="border border-stroke-default bg-master-surface text-master-ink-muted hover:bg-master-soft-2"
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
            <div className="rounded-md border border-stroke-danger/25 bg-master-red-soft px-4 py-2.5 text-size-label text-master-red">
              {listError}
              <button
                type="button"
                onClick={() => void loadList(false)}
                className="ml-2 underline underline-offset-2"
              >
                重试
              </button>
            </div>
          ) : listLoading && dispatches.length === 0 ? (
            <p className="py-16 text-center text-size-label text-master-ink-faint">正在读取派单…</p>
          ) : dispatches.length === 0 ? (
            <p className="py-16 text-center text-size-label text-master-ink-faint">
              当前没有子智能体派单。跟总管说一句要并行做的事，派单后会出现在这里。
            </p>
          ) : (
            <ul className="space-y-1.5">
              {dispatches.map((dispatch) => (
                <li key={dispatch.id}>
                  <TapTarget
                    type="button"
                    onClick={() => setSelected(dispatch)}
                    className="w-full rounded-lg border border-stroke-subtle bg-master-canvas px-3 py-2.5 text-left transition hover:border-stroke-default hover:bg-master-surface"
                  >
                    <div className="flex items-center gap-2">
                      <Network className="h-3.5 w-3.5 shrink-0 text-master-gold" />
                      <span className="min-w-0 flex-1 truncate text-size-label font-semibold text-master-ink">
                        {dispatchTitle(dispatch)}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-size-badge ${
                          STATUS_STYLES[dispatch.status] ?? STATUS_FALLBACK
                        }`}
                      >
                        {STATUS_LABELS[dispatch.status] ?? dispatch.status}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-size-caption text-master-ink-faint">
                      {dispatch.agentRole && <span>{masterRoleLabel(dispatch.agentRole)}</span>}
                      <span>· {timeText(dispatch.createdAt)} 派出</span>
                      <span>· 编号 {dispatch.id.slice(0, 8)}</span>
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
