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

import { Brain, Loader2, RefreshCw, Search, X } from 'lucide-react'

import { TapTarget } from '@ihui/ui-react'
import { MASTER_FOCUS_RING } from './master-form-fields'
import { MasterInlineNotice } from './master-inline-notice'
import { MasterMemoryDialogs } from './master-memory-dialogs'
import { MasterMemoryItemRow } from './master-memory-item-row'
import { useMasterMemory } from './use-master-memory'

export interface MasterMemoryPanelProps {
  /** 初始是否自动拉取（默认是） */
  autoLoad?: boolean
  /** 每层最多展示的条数（默认 8，避免长表） */
  perGroupLimit?: number
}

export function MasterMemoryPanel({ autoLoad = true, perGroupLimit = 8 }: MasterMemoryPanelProps) {
  const m = useMasterMemory(autoLoad)

  return (
    <section className="rounded-xl bg-master-canvas p-3" aria-label="总管记忆">
      <header className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Brain className="h-4 w-4 text-master-ink-muted" aria-hidden />
          <span className="text-body font-medium text-master-ink">记忆</span>
          {m.total > 0 ? (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-master-soft px-1 text-[10px] font-semibold leading-none tabular-nums text-master-ink-muted">
              {m.total}
            </span>
          ) : null}
        </div>
        <TapTarget
          type="button"
          onClick={() => void m.load()}
          className="flex h-7 w-7 items-center justify-center rounded-md text-master-ink-muted hover:bg-master-soft"
          aria-label="刷新记忆"
        >
          {m.loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <RefreshCw className="h-4 w-4" aria-hidden />
          )}
        </TapTarget>
      </header>

      {m.loaded > 12 ? (
        <div className="mb-2 flex items-center gap-1.5 rounded-md bg-master-soft/60 px-2 py-1">
          <Search className="h-3 w-3 shrink-0 text-master-ink-subtle" aria-hidden />
          <input
            type="search"
            value={m.query}
            onChange={(event) => m.setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && m.query) {
                event.stopPropagation()
                m.setQuery('')
              }
            }}
            placeholder={`在 ${m.loaded} 条记忆里找…`}
            aria-label="搜索记忆"
            className={`min-w-0 flex-1 rounded-xs bg-transparent text-size-caption text-master-ink placeholder:text-master-ink-subtle ${MASTER_FOCUS_RING}`}
          />
          {m.query ? (
            <TapTarget
              type="button"
              onClick={() => m.setQuery('')}
              className="shrink-0 rounded p-0.5 text-master-ink-subtle"
              aria-label="清空搜索"
            >
              <X className="h-3 w-3" aria-hidden />
            </TapTarget>
          ) : null}
        </div>
      ) : null}

      {m.total > m.loaded ? (
        <p className="px-1 pb-1 text-size-badge leading-snug text-master-ink-subtle">
          这次只载入了 {m.loaded} 条（共 {m.total} 条），另有 {m.total - m.loaded}{' '}
          条更早的还没载入。
        </p>
      ) : null}

      {m.error ? (
        <MasterInlineNotice tone="error" className="mb-2">
          读取失败：{m.error}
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
        <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-master-soft/60 px-2 py-1.5">
          <span className="min-w-0 text-size-caption leading-snug text-master-ink-muted">
            有 {m.internalCount} 条是跑分/自检脚本写进来的，不是你说过的话，会干扰对你的判断
          </span>
          <TapTarget
            type="button"
            className="shrink-0 rounded-md px-1.5 py-0.5 text-size-badge font-medium text-master-ink-muted hover:bg-master-soft"
            onClick={() => {
              m.setPurgeError(null)
              m.setPurgeOpen(true)
            }}
          >
            清掉
          </TapTarget>
        </div>
      ) : null}

      {m.noiseCount > 0 ? (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-master-soft/60 px-2 py-1.5">
          <span className="min-w-0 text-size-caption leading-snug text-master-ink-muted">
            已载入 {m.loaded} 条，其中 {m.noiseCount} 条是「模型没提炼出内容也算记住」的空话
          </span>
          <TapTarget
            type="button"
            className="shrink-0 rounded-md px-1.5 py-0.5 text-size-badge font-medium text-master-ink-muted hover:bg-master-soft"
            onClick={() => {
              m.setSweepError(null)
              m.setSweepOpen(true)
            }}
          >
            清掉
          </TapTarget>
        </div>
      ) : null}

      {!m.error && !m.loading && m.groups.length > 0 && m.total === 0 ? (
        <p className="px-1 py-2 text-size-caption text-master-ink-subtle">
          总管还没沉淀记忆。对话里被你确认的偏好与事实会自动落到语义层。
        </p>
      ) : null}

      <div className="space-y-3">
        {m.query.trim() &&
        m.loaded > 0 &&
        m.sortedGroups.every((group) => group.items.length === 0) ? (
          <p className="px-1 py-2 text-size-caption text-master-ink-subtle">
            没有包含「{m.query.trim()}」的记忆。
          </p>
        ) : null}
        {m.sortedGroups.map((group) => (
          <div key={group.key} className="rounded-lg bg-master-soft/60 p-2">
            <div className="mb-0.5 flex items-baseline justify-between gap-2">
              <span className="text-size-label font-medium text-master-ink">{group.label}</span>
              <span className="shrink-0 text-size-badge tabular-nums text-master-ink-subtle">
                {group.total > 0 ? `共 ${group.total} 条` : '暂无'}
              </span>
            </div>
            <p className="mb-1 text-size-badge leading-snug text-master-ink-subtle">{group.hint}</p>
            {group.items.length === 0 ? (
              <p className="text-size-caption text-master-ink-subtle">
                {group.key === 'pg:semantic'
                  ? '对话里被确认的偏好与事实会沉淀到这里。'
                  : '暂无内容。'}
              </p>
            ) : (
              <ul className="space-y-1">
                {group.items
                  .slice(0, m.expanded[group.key] ? group.items.length : perGroupLimit)
                  .map((item) => (
                    <MasterMemoryItemRow
                      key={item.id}
                      item={item}
                      onForget={() => {
                        m.setForgetTarget({ group, item })
                        m.setForgetError(null)
                      }}
                    />
                  ))}
              </ul>
            )}
            {group.items.length > perGroupLimit && !m.expanded[group.key] ? (
              <TapTarget
                type="button"
                className="mt-1 rounded-md px-1 py-0.5 text-size-badge font-medium text-master-ink-muted hover:bg-master-soft"
                onClick={() => m.setExpanded((prev) => ({ ...prev, [group.key]: true }))}
              >
                展开剩余 {group.items.length - perGroupLimit} 条
              </TapTarget>
            ) : null}
          </div>
        ))}
      </div>

      <MasterMemoryDialogs {...m} />
    </section>
  )
}
