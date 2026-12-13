// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「全部（三套）」视图（2026-12-10 O76 第八刀）：
 * 注册表/工作台/子智能体角色三处汇总与分组渲染；条目行见 unified-row。
 */
'use client'

import Link from 'next/link'
import { Plus } from 'lucide-react'
import { useState } from 'react'

import { EmptyState } from './created-agents-card-meta'
import { MasterOrgChart } from './MasterOrgChart'
import { UnifiedAgentRow } from './created-agents-unified-row'
import {
  DEGRADED_LABELS,
  UNIFIED_SOURCE_HINT,
  UNIFIED_SOURCE_ORDER,
  UNIFIED_SOURCE_TITLE,
} from './created-agents-unified-meta'
import type { CreatedAgentsCtx } from './created-agents-data'
import { TapTarget, Button } from '@ihui/ui-react'

export function CreatedAgentsUnified({ ctx }: { ctx: CreatedAgentsCtx }) {
  const unified = ctx.unified
  const unifiedLoading = ctx.unifiedLoading
  const unifiedError = ctx.unifiedError
  // 全部清单跨三套来源，条目会越攒越多；本地搜索只筛当前清单，不改任何接口口径。
  const [keyword, setKeyword] = useState('')
  // 工作台动辄上百条，一次全量铺开会把页面拉到两万像素；每组先给 24 条，按需再加。
  const [extraPages, setExtraPages] = useState<Record<string, number>>({})
  const keywordLc = keyword.trim().toLowerCase()
  const shownItems = keywordLc
    ? (unified?.items ?? []).filter((item) =>
        [item.displayName, item.name, item.description, item.sourceLabel]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(keywordLc),
      )
    : (unified?.items ?? [])
  return (
    <div className="pt-5">
      {unifiedLoading && !unified ? (
        <p className="py-16 text-center text-size-label text-master-ink-faint">
          正在把三套体系的智能体汇到一起…
        </p>
      ) : unifiedError ? (
        <div className="rounded-md border border-master-red-soft bg-master-red-soft px-4 py-2.5 text-size-label text-master-red">
          <p>三套体系这次没汇到一起：{unifiedError}</p>
          <p className="mt-1">
            可以先切到「日常」逐个看，修好后这里自动恢复；也可以
            <button
              type="button"
              onClick={() => void ctx.loadUnified(false)}
              className="ml-1 underline underline-offset-2"
            >
              重试
            </button>
            。
          </p>
        </div>
      ) : unified ? (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-master-line bg-master-soft px-3 py-2 text-size-label text-master-ink-muted">
            <span className="font-semibold text-master-ink">共 {unified.counts.total} 个</span>
            <span>注册表 {unified.counts.registry}</span>
            <span className="text-master-ink-faint">·</span>
            <span>工作台 {unified.counts.workspace}</span>
            <span className="text-master-ink-faint">·</span>
            <span>子智能体角色 {unified.counts.subagentRole}</span>
            {/* 两种看法：清单用来操作，组织用来看编制。 */}
            <div className="ml-auto inline-flex rounded-md border border-master-line bg-master-surface p-0.5">
              {(
                [
                  { key: 'list', label: '清单' },
                  { key: 'org', label: '组织' },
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
          {ctx.unifiedStale && (
            <p className="mb-4 rounded-md border border-master-orange-soft bg-master-orange-soft px-3 py-2 text-size-label text-master-orange">
              这次没刷新成功，下面是上次读到的清单；点右上角「刷新」再试。
            </p>
          )}
          {ctx.layout === 'list' && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') setKeyword('')
                }}
                placeholder="搜名字、描述或来源"
                aria-label="搜索全部智能体"
                className="h-8 w-full max-w-[260px] rounded-md border border-master-line bg-master-surface px-2.5 text-size-label text-master-ink placeholder:text-master-ink-faint focus:border-master-line-2 focus:outline-none"
              />
              {keywordLc && (
                <span className="text-size-caption text-master-ink-faint">
                  筛出 {shownItems.length}/{unified.items.length} 个
                </span>
              )}
            </div>
          )}
          {unified.degraded.length > 0 && (
            <p className="mb-4 rounded-md border border-master-orange-soft bg-master-orange-soft px-3 py-2 text-size-label text-master-orange">
              {unified.degraded.map((key) => DEGRADED_LABELS[key] ?? key).join('、')}{' '}
              暂时读不到，下面只显示读到的部分。
            </p>
          )}
          {unified.items.length === 0 ? (
            unified.degraded.length > 0 ? (
              // 有来源没读到、读到的部分又是空的：这时断言“三套都还没有”就是假话，
              // 用户会以为智能体丢了。只报事实，并指回上面的重试入口。
              <div className="rounded-md border border-master-line bg-master-soft px-4 py-6 text-center">
                <p className="text-size-label font-semibold text-master-ink">
                  读到的部分里还没有智能体
                </p>
                <p className="mt-1 text-size-label leading-5 text-master-ink-faint">
                  有来源暂时读不到，没法确认三套体系是不是真的都空；修好后这里会自动补全。
                </p>
              </div>
            ) : (
              <EmptyState
                title="三套体系里都还没有智能体"
                body="跟总管说一句“帮我建一个…”，或者去工作台上架一个；建好后这里会一次列全。"
                ctx={{ channel: 'list' }}
              />
            )
          ) : ctx.layout === 'org' ? (
            <MasterOrgChart items={unified.items} />
          ) : shownItems.length === 0 ? (
            <p className="py-10 text-center text-size-label leading-5 text-master-ink-faint">
              没有匹配「{keyword.trim()}」的智能体。换个词，或清空搜索看全部。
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
                      {UNIFIED_SOURCE_TITLE[source] ?? group[0]?.sourceLabel}
                    </h3>
                    <span className="rounded-md bg-master-soft-3 px-2 py-0.5 text-size-caption text-master-ink-subtle">
                      {group.length}
                    </span>
                    <span className="text-size-caption text-master-ink-faint">
                      {UNIFIED_SOURCE_HINT[source]}
                    </span>
                    {source === 'workspace' && (
                      <Link
                        href="/agents/create"
                        className="ml-auto inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2 py-1 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
                      >
                        <Plus className="h-3 w-3" />
                        新建智能体
                      </Link>
                    )}
                  </div>
                  {/* 用容器宽度而不是视口宽度分栏：这一栏可被中缝拖宽拖窄，
                      视口够宽但面板只有 280px 时 md: 仍会挤成两列，名字全被截断。 */}
                  <ul className="grid gap-2.5 @md:grid-cols-2">
                    {visibleGroup.map((item) => (
                      <UnifiedAgentRow key={`${item.source}:${item.id}`} item={item} ctx={ctx} />
                    ))}
                  </ul>
                  {shownCount < group.length && (
                    <Button
                      variant="bare"
                      type="button"
                      onClick={() =>
                        setExtraPages((prev) => ({ ...prev, [source]: (prev[source] ?? 0) + 1 }))
                      }
                      className="h-auto mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-master-line bg-master-surface px-3 py-2 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
                    >
                      再显示 {Math.min(pageSize, group.length - shownCount)} 个
                      <span className="text-master-ink-faint">
                        已显示 {shownCount}/{group.length}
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
