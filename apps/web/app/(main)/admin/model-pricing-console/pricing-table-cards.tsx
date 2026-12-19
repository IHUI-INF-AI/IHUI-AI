// 模型定价控制台：快速改价表与调价历史卡片(2026-12-19 页面治理：自 page.tsx 拆出)
'use client'

import * as React from 'react'
import { Loader2 } from 'lucide-react'

import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  NativeSelect,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { DataTable } from '@/components/data/DataTable'

import { fmt, tierLabel, type AuditRow, type Item } from './pricing-shared'

export function PricingQuickEditCard({
  q,
  onQChange,
  provider,
  onProviderChange,
  providers,
  onlyProblems,
  onOnlyProblemsChange,
  total,
  items,
  loading,
  editingId,
  setEditingId,
  editIn,
  setEditIn,
  editOut,
  setEditOut,
  saving,
  onSave,
  onAudit,
}: {
  q: string
  onQChange: (v: string) => void
  provider: string
  onProviderChange: (v: string) => void
  providers: Array<{ providerCode: string; zero: number; total: number }>
  onlyProblems: boolean
  onOnlyProblemsChange: (v: boolean) => void
  total: number
  items: Item[]
  loading: boolean
  editingId: number | null
  setEditingId: (id: number | null) => void
  editIn: string
  setEditIn: (v: string) => void
  editOut: string
  setEditOut: (v: string) => void
  saving: boolean
  onSave: (item: Item) => void
  onAudit: (modelId: string) => void
}) {
  // 保持原表格 JSX 不变：将入参适配为原来的局部变量名
  const setQ = onQChange
  const setProvider = onProviderChange
  const setOnlyProblems = onOnlyProblemsChange
  const ov = { byProvider: providers }
  const list = { data: { total }, isLoading: loading }
  const save = { mutate: onSave, isPending: saving }
  const setAuditModel = onAudit

  return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="font-[weight:inherit] text-body">模型价目（快速修价）</CardTitle>
          <p className="font-[weight:inherit] text-label text-muted-foreground">
            这里只内联改 token 输入/输出单价；新增模型、按次/按张/按视频计费走「全量价目维护」。
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="搜模型名"
              wrapperClassName="w-56"
            />
            <NativeSelect
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="font-[weight:inherit] h-8 rounded-md border border-line-container bg-transparent px-2 text-label"
            >
              <option value="">全部渠道</option>
              {(ov?.byProvider ?? []).map((p) => (
                <option key={p.providerCode} value={p.providerCode}>
                  {p.providerCode}({p.zero}零/{p.total})
                </option>
              ))}
            </NativeSelect>
            <label className="font-[weight:inherit] inline-flex items-center gap-1 text-label">
              <input
                type="checkbox"
                checked={onlyProblems}
                onChange={(e) => setOnlyProblems(e.target.checked)}
              />
              只看问题行
            </label>
            <span className="font-[weight:inherit] text-label text-muted-foreground">
              共 {list.data?.total ?? 0} 行{onlyProblems ? '(仅问题)' : ''}
            </span>
          </div>

          <DataTable<(typeof items)[number]>
            columns={[
              {
                key: 'model',
                title: '模型',
                render: (m) => (
                  <>
                    <div className="truncate font-medium" title={m.modelId}>
                      {m.displayName || m.modelId}
                    </div>
                    <div className="truncate text-size-badge text-muted-foreground/70">
                      {m.modelId}
                    </div>
                  </>
                ),
              },
              { key: 'providerCode', title: '渠道', render: (m) => m.providerCode },
              {
                key: 'input',
                title: '输入',
                align: 'right',
                render: (m) =>
                  editingId === m.id ? (
                    <input
                      value={editIn}
                      onChange={(e) => setEditIn(e.target.value)}
                      className="h-7 w-24 rounded-md border border-line-container bg-transparent px-1 text-right"
                    />
                  ) : (
                    <>
                      {fmt(m.inputPricePer1k)}
                      <span className="block text-size-badge text-muted-foreground/70">
                        ¥{fmt(m.inputPerMillion)}/M
                      </span>
                    </>
                  ),
              },
              {
                key: 'output',
                title: '输出',
                align: 'right',
                render: (m) =>
                  editingId === m.id ? (
                    <input
                      value={editOut}
                      onChange={(e) => setEditOut(e.target.value)}
                      className="h-7 w-24 rounded-md border border-line-container bg-transparent px-1 text-right"
                    />
                  ) : (
                    <>
                      {fmt(m.outputPricePer1k)}
                      <span className="block text-size-badge text-muted-foreground/70">
                        ¥{fmt(m.outputPerMillion)}/M
                      </span>
                    </>
                  ),
              },
              {
                key: 'tier',
                title: '档位',
                render: (m) => (
                  <span
                    className={
                      m.tier === 'global-fallback' || m.tier === 'provider-fallback'
                        ? 'text-amber-600 dark:text-amber-500'
                        : 'text-muted-foreground'
                    }
                  >
                    {m.tier ? (tierLabel[m.tier] ?? m.tier) : '未标注'}
                  </span>
                ),
              },
              {
                key: 'status',
                title: '状态',
                render: (m) =>
                  m.isZeroPriced ? (
                    <span className="text-red-600 dark:text-red-400">零价</span>
                  ) : m.enabled ? (
                    <span className="text-emerald-600 dark:text-emerald-400">已上架</span>
                  ) : (
                    <span className="text-muted-foreground">已下架</span>
                  ),
              },
              {
                key: 'actions',
                title: '操作',
                align: 'right',
                render: (m) =>
                  editingId === m.id ? (
                    <span className="flex justify-end gap-1">
                      <Button
                        variant="outline"
                        type="button"
                        onClick={() => save.mutate(m)}
                        disabled={save.isPending}
                        className="rounded-md border border-line-container px-2 py-0.5 hover:bg-muted"
                      >
                        保存
                      </Button>
                      <Button
                        variant="outline"
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-md border border-line-container px-2 py-0.5 hover:bg-muted"
                      >
                        取消
                      </Button>
                    </span>
                  ) : (
                    <span className="flex justify-end gap-1">
                      <Button
                        variant="outline"
                        type="button"
                        onClick={() => {
                          setEditingId(m.id)
                          setEditIn(String(m.inputPricePer1k))
                          setEditOut(String(m.outputPricePer1k))
                        }}
                        className="rounded-md border border-line-container px-2 py-0.5 hover:bg-muted"
                      >
                        改价
                      </Button>
                      <Button
                        variant="outline"
                        type="button"
                        onClick={() => setAuditModel(m.modelId)}
                        className="rounded-md border border-line-container px-2 py-0.5 hover:bg-muted"
                      >
                        历史
                      </Button>
                    </span>
                  ),
              },
            ]}
            data={items}
            rowKey={(m) => `${m.configId}:${m.id}`}
            rowClassName="align-top even:bg-muted/30"
            loading={list.isLoading}
            emptyState={onlyProblems ? '没有问题行,全部模型都已定价且有来源' : '没有匹配的模型'}
          />
        </CardContent>
      </Card>
  )
}

export function AuditHistoryCard({
  model,
  loading,
  items,
  onClose,
}: {
  model: string
  loading: boolean
  items: AuditRow[]
  onClose: () => void
}) {
  const auditModel = model
  const audits = { isLoading: loading, data: { items } }
  const setAuditModel = onClose

  return (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="font-[weight:inherit] text-body">
              调价历史 · {auditModel}
            </CardTitle>
            <Button
              variant="outline"
              type="button"
              onClick={() => setAuditModel(null)}
              className="font-[weight:inherit] rounded-md border border-line-container px-2 py-0.5 text-label hover:bg-muted"
            >
              关闭
            </Button>
          </CardHeader>
          <CardContent>
            {audits.isLoading ? (
              <div className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground">
                <Loader2 className="size-3 animate-spin" /> 加载中…
              </div>
            ) : (audits.data?.items.length ?? 0) === 0 ? (
              <div className="font-[weight:inherit] text-label text-muted-foreground">
                暂无调价记录(首次改价后开始记录)
              </div>
            ) : (
              <ul className="font-[weight:inherit] space-y-1 text-label">
                {audits.data!.items.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-2 py-1">
                    <span className="text-muted-foreground">
                      {new Date(a.created_at).toLocaleString('zh-CN')}
                    </span>
                    <span className="tabular-nums">
                      {a.old_input_per_1k ?? '—'}/{a.old_output_per_1k ?? '—'} →{' '}
                      {a.new_input_per_1k}/{a.new_output_per_1k}
                    </span>
                    <span className="rounded bg-muted px-1.5 py-0.5 text-size-badge">
                      {a.change_source}
                    </span>
                    {a.change_tier ? (
                      <span className="text-size-badge text-muted-foreground">
                        {tierLabel[a.change_tier] ?? a.change_tier}
                      </span>
                    ) : null}
                    {a.note ? (
                      <span className="text-size-badge text-muted-foreground">{a.note}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
  )
}
