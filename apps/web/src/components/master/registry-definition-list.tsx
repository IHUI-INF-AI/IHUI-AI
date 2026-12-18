// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 智能体库（非 embedded）：新建表单 + 搜索筛状态 + 卡片网格。
 * 从 registry-console-views.tsx 原样搬出（2026-12-10 O76 收口）。
 */
'use client'

import { LayoutTemplate, Plus } from 'lucide-react'

import { MasterAgentCreateForm } from './MasterAgentCreateForm'
import { MASTER_FOCUS_RING } from './master-form-fields'
import { masterRoleLabel } from './master-utils'
import type { RegistryConsoleData } from './registry-console-data'
import { statusText } from './registry-console-shared'
import { MasterButton } from '@/components/master/master-button'
import { Button, NativeSelect } from '@ihui/ui-react'

export function RegistryDefinitionList({ ctx }: { ctx: RegistryConsoleData }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 px-7 py-6">
        <div>
          <h2 className="text-size-headline font-semibold leading-8 text-master-ink">智能体库</h2>
          <p className="mt-1 text-size-label text-master-ink-subtle">
            挑一个角色，把活交给它。删除前会先找你确认。
          </p>
        </div>
        <MasterButton tone="inkSolid" size="label" onClick={ctx.toggleCreate}>
          <Plus className="h-3.5 w-3.5" />
          {ctx.showCreate ? '收起新建' : '新建智能体'}
        </MasterButton>
      </div>

      {ctx.showCreate && (
        <div className="shrink-0 px-7 py-4">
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

      <div className="flex shrink-0 flex-wrap gap-2 px-7 py-3">
        <input
          type="search"
          placeholder="搜名称、描述或能力，比如「写周报」"
          aria-label="搜索智能体"
          value={ctx.query}
          onChange={(event) => ctx.setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') ctx.setQuery('')
          }}
          className={`min-w-56 flex-1 rounded-md border border-stroke-default bg-master-canvas px-3 py-2 text-size-label text-master-ink placeholder:text-master-ink-faint ${MASTER_FOCUS_RING}`}
        />
        <NativeSelect
          value={ctx.status}
          onChange={(event) => ctx.setStatus(event.target.value)}
          aria-label="按状态筛选智能体"
          className={`rounded-md border border-stroke-default bg-master-canvas px-3 py-2 text-size-label text-master-ink-muted ${MASTER_FOCUS_RING}`}
        >
          <option value="active">可用</option>
          <option value="disabled">已停用</option>
          <option value="deleted">已删除</option>
          <option value="">全部</option>
        </NativeSelect>
        <Button
          variant="bare"
          type="button"
          onClick={() => void ctx.reload()}
          className="h-auto rounded-md border border-stroke-default bg-master-surface px-3 py-2 text-size-label text-master-ink-muted transition hover:bg-master-soft-2"
        >
          刷新
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-7 pb-6">
        {ctx.loading ? (
          <p className="py-14 text-center text-size-label text-master-ink-faint">加载中…</p>
        ) : ctx.visibleItems.length === 0 ? (
          <p className="rounded-lg border border-stroke-subtle bg-master-canvas py-14 text-center text-size-label text-master-ink-faint">
            这里还没有智能体
          </p>
        ) : (
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(280px,1fr))]">
            {ctx.visibleItems.map((item) => (
              <article
                key={item.id}
                className="ui-lift group flex min-h-[154px] flex-col rounded-lg border border-stroke-subtle bg-master-canvas p-4 transition hover:border-stroke-default hover:bg-master-surface"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-master-soft-3 text-master-ink-muted">
                    <LayoutTemplate className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="line-clamp-2 text-size-strong font-semibold leading-6 text-master-ink">
                      {item.displayName || '未命名智能体'}
                    </h3>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-size-caption text-master-ink-subtle">
                  <span className="rounded-md bg-master-soft-3 px-2 py-0.5">
                    {masterRoleLabel(item.role)}
                  </span>
                  <span>{item.scope === 'team' ? '团队' : '个人'}</span>
                  {item.isBuiltin && <span>内置</span>}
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
                    {statusText(item.status)}
                  </span>
                  <div className="flex items-center gap-2.5 text-size-label">
                    <button
                      type="button"
                      className="text-master-ink-muted transition hover:text-master-ink"
                      onClick={() => void ctx.inspect(item)}
                    >
                      详情
                    </button>
                    {item.status !== 'deleted' && (
                      <button
                        type="button"
                        className="text-master-ink-muted transition hover:text-master-ink"
                        onClick={() => void ctx.toggle(item)}
                      >
                        {item.status === 'active' ? '停用' : '启用'}
                      </button>
                    )}
                    {item.status !== 'deleted' && !item.isBuiltin && (
                      <button
                        type="button"
                        className="text-master-red transition hover:text-master-red"
                        onClick={() => void ctx.startDelete(item)}
                      >
                        删除
                      </button>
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
