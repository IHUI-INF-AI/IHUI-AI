// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 分销中心 4 页 + SaaS 租户详情/备份 2 页（全部原生）。 */
import { rnSpacing } from '@ihui/design-tokens'
import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'
import {
  adminBackupTenant,
  adminDeleteBackup,
  adminDeleteTenant,
  adminGetTenant,
  adminListBackups,
  adminPauseTenant,
  adminResumeTenant,
  adminRestoreTenant,
  fetchApi,
} from '@ihui/api-client'
import { EmptyState, ErrorState } from '@ihui/rn-app'
import { formatMoney } from '@ihui/shared/utils'
import {
  ActionButton,
  ActionRow,
  CardBox,
  FieldLine,
  InputInline,
  LabeledInput,
  LoadingLine,
  Notice,
  PageTitle,
  asList,
  fmtDate,
  str,
  useAdminUi,
  type AdminPageProps,
} from './admin-extra-ui'

type Row = Record<string, unknown>

async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchApi<T>(path, init)
  if (!res.success) throw new Error(res.error || '请求失败')
  return res.data as T
}

function fmtYuan(v: unknown): string {
  const n = Number(v)
  return Number.isFinite(n) ? `¥${formatMoney(n)}` : '—'
}

function rowsBox(data: unknown): { list: Row[]; total: number } {
  const box = data as { list?: unknown; items?: unknown; total?: unknown } | null
  const list = asList(box?.list ?? box?.items ?? data)
  const total = typeof box?.total === 'number' ? box.total : list.length
  return { list, total }
}

export function AdminDistributionHome({ colorScheme, onOpenPage }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [ov, setOv] = useState<Record<string, unknown> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await apiJson<unknown>('/api/distribution/overview')
      setOv(data && typeof data === 'object' ? (data as Record<string, unknown>) : {})
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
      setOv(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const stats = [
    { label: '总佣金', value: fmtYuan(ov?.totalCommission ?? ov?.availableCommission) },
    { label: '已结算', value: fmtYuan(ov?.settledCommission ?? ov?.withdrawnCommission) },
    { label: '待结算', value: fmtYuan(ov?.pendingCommission ?? ov?.frozenCommission) },
    { label: '本月新增', value: fmtYuan(ov?.monthNew) },
  ]
  const entries: { key: string; label: string; desc: string }[] = [
    { key: 'distribution/orders', label: '分销订单', desc: '查看佣金订单明细与状态' },
    { key: 'distribution/settlements', label: '结算记录', desc: '佣金结算单与周期记录' },
    { key: 'distribution/rules', label: '佣金规则', desc: '配置分级佣金比例' },
    { key: 'distribution/withdrawals', label: '提现申请', desc: '审核用户提现请求' },
  ]

  return (
    <>
      <CardBox tk={tk} card={card}>
        <PageTitle tk={tk} title="分销中心" subtitle="佣金概览、订单、结算、规则与提现审核" />
        {loading ? (
          <LoadingLine tk={tk} />
        ) : error ? (
          <ErrorState colorScheme={colorScheme} dense message={error} onRetry={() => void load()} />
        ) : (
          <View style={{ gap: rnSpacing.sm }}>
            {stats.map((s) => (
              <FieldLine key={s.label} tk={tk} label={s.label} value={s.value} />
            ))}
          </View>
        )}
      </CardBox>
      <CardBox tk={tk} card={card}>
        {entries.map((item) => (
          <View key={item.key} style={{ gap: rnSpacing['xs-loose'] }}>
            <PageTitle tk={tk} title={item.label} subtitle={item.desc} />
            <ActionRow>
              <ActionButton label={`进入${item.label}`} onPress={() => onOpenPage(item.key)} />
            </ActionRow>
          </View>
        ))}
      </CardBox>
    </>
  )
}

export function AdminDistributionOrders({ colorScheme }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [keyword, setKeyword] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(
    async (nextPage = page, kw = keyword) => {
      setLoading(true)
      setError('')
      try {
        const qs = new URLSearchParams({ page: String(nextPage), pageSize: '20' })
        if (kw.trim()) qs.set('keyword', kw.trim())
        const data = await apiJson<unknown>(`/api/distribution/orders?${qs.toString()}`)
        const box = rowsBox(data)
        setRows(box.list)
        setTotal(box.total)
        setPage(nextPage)
      } catch (e) {
        setError(e instanceof Error ? e.message : '加载失败')
        setRows([])
      } finally {
        setLoading(false)
      }
    },
    [keyword, page],
  )

  useEffect(() => {
    void load(1, '')
  }, [load])

  return (
    <CardBox tk={tk} card={card}>
      <PageTitle tk={tk} title="分销订单" subtitle={`共 ${total} 条`} />
      <View style={{ flexDirection: 'row', gap: rnSpacing.sm }}>
        <InputInline
          tk={tk}
          value={keyword}
          onChangeText={setKeyword}
          placeholder="按用户 / 订单搜索"
          onSubmitEditing={() => void load(1, keyword)}
        />
        <ActionButton label="搜索" onPress={() => void load(1, keyword)} />
      </View>
      <Notice tk={tk} text={error} />
      {loading ? (
        <LoadingLine tk={tk} />
      ) : rows.length === 0 ? (
        <EmptyState
          colorScheme={colorScheme}
          dense
          askAiLabel={false}
          title="暂无分销订单"
          desc="换个关键词再试"
        />
      ) : (
        rows.map((row, i) => (
          <View key={String(row.id ?? i)} style={{ gap: rnSpacing.xs }}>
            <FieldLine
              tk={tk}
              label="订单 / 用户"
              value={`${str(row.orderNo ?? row.title ?? row.id)} · ${str(row.userName ?? row.nickname ?? row.userId)}`}
            />
            <FieldLine
              tk={tk}
              label="金额 / 佣金"
              value={`${fmtYuan(row.amount ?? row.orderAmount)} / ${fmtYuan(row.commission ?? row.commissionAmount)}`}
            />
            <FieldLine
              tk={tk}
              label="状态 / 时间"
              value={`${str(row.status)} · ${fmtDate(row.createdAt)}`}
            />
            <Notice tk={tk} tone="muted" text={str(row.goodsName ?? row.productName ?? '')} />
          </View>
        ))
      )}
      {rows.length > 0 ? (
        <ActionRow>
          <ActionButton
            label="上一页"
            variant="outline"
            disabled={page <= 1 || loading}
            onPress={() => void load(page - 1)}
          />
          <ActionButton
            label="下一页"
            variant="outline"
            disabled={rows.length < 20 || loading}
            onPress={() => void load(page + 1)}
          />
        </ActionRow>
      ) : null}
    </CardBox>
  )
}

interface RuleRow extends Row {
  id?: string | number
  name?: string
  level?: number
  rate?: number
  description?: string
  status?: string
}

export function AdminDistributionRules({ colorScheme }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [rows, setRows] = useState<RuleRow[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [okText, setOkText] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [ratePercent, setRatePercent] = useState('')
  const [description, setDescription] = useState('')
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await apiJson<unknown>('/api/distribution/rules')
      setRows(rowsBox(data).list as RuleRow[])
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const resetForm = () => {
    setEditingId(null)
    setName('')
    setRatePercent('')
    setDescription('')
  }

  const save = async () => {
    if (!name.trim()) return setError('请填写规则名称')
    const rateNum = Number(ratePercent)
    if (!Number.isFinite(rateNum) || rateNum < 0) return setError('佣金比例必须是数字')
    setBusy('save')
    setError('')
    setOkText('')
    try {
      const path = editingId
        ? `/api/distribution/rules/${encodeURIComponent(editingId)}`
        : '/api/distribution/rules'
      await apiJson(path, {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify({
          name: name.trim(),
          rate: rateNum * 100,
          description: description.trim(),
        }),
      })
      setOkText('规则已保存')
      resetForm()
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败')
    } finally {
      setBusy('')
    }
  }

  const remove = async (id: string) => {
    if (confirmDelete !== id) {
      setConfirmDelete(id)
      return
    }
    setBusy(`del-${id}`)
    setError('')
    try {
      await apiJson(`/api/distribution/rules/${encodeURIComponent(id)}`, { method: 'DELETE' })
      setConfirmDelete(null)
      setOkText('规则已删除')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : '删除失败')
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <CardBox tk={tk} card={card}>
        <PageTitle
          tk={tk}
          title={editingId ? '编辑佣金规则' : '新增佣金规则'}
          subtitle="比例按百分数填写，例如 12.5 表示 12.5%"
        />
        <LabeledInput
          tk={tk}
          label="规则名称"
          value={name}
          onChangeText={setName}
          placeholder="如：一级分销"
        />
        <LabeledInput
          tk={tk}
          label="佣金比例（%）"
          value={ratePercent}
          onChangeText={setRatePercent}
          placeholder="如 12.5"
          keyboardType="numeric"
        />
        <LabeledInput
          tk={tk}
          label="说明"
          value={description}
          onChangeText={setDescription}
          placeholder="可选"
          multiline
        />
        <Notice tk={tk} text={error} />
        <Notice tk={tk} tone="ok" text={okText} />
        <ActionRow>
          <ActionButton
            label={editingId ? '保存修改' : '创建规则'}
            loading={busy === 'save'}
            onPress={() => void save()}
          />
          {editingId ? (
            <ActionButton label="取消编辑" variant="outline" onPress={resetForm} />
          ) : null}
          <ActionButton label="刷新" variant="outline" onPress={() => void load()} />
        </ActionRow>
      </CardBox>
      <CardBox tk={tk} card={card}>
        <PageTitle tk={tk} title="佣金规则列表" subtitle={`共 ${rows.length} 条`} />
        {loading ? (
          <LoadingLine tk={tk} />
        ) : rows.length === 0 ? (
          <EmptyState
            colorScheme={colorScheme}
            dense
            askAiLabel={false}
            title="暂无佣金规则"
            desc="上方表单可直接创建"
          />
        ) : (
          rows.map((row) => {
            const id = String(row.id ?? '')
            return (
              <View key={id || str(row.name)} style={{ gap: rnSpacing['xs-loose'] }}>
                {/* money-exempt: 费率百分比换算（非金额分转元） */}
                <FieldLine
                  tk={tk}
                  label={str(row.name)}
                  value={`等级 ${str(row.level)} · ${(Number(row.rate ?? 0) / 100).toFixed(2)}% · ${row.status === 'disabled' ? '已停用' : '启用中'}`}
                />
                {row.description ? (
                  <Notice tk={tk} tone="muted" text={str(row.description)} />
                ) : null}
                <ActionRow>
                  <ActionButton
                    label="编辑"
                    variant="outline"
                    onPress={() => {
                      setEditingId(id || null)
                      setName(String(row.name ?? ''))
                      setRatePercent(String(Number(row.rate ?? 0) / 100))
                      setDescription(String(row.description ?? ''))
                    }}
                  />
                  <ActionButton
                    label={confirmDelete === id ? '再次点击确认删除' : '删除'}
                    variant="destructive"
                    loading={busy === `del-${id}`}
                    onPress={() => void remove(id)}
                  />
                </ActionRow>
              </View>
            )
          })
        )}
      </CardBox>
    </>
  )
}

export function AdminDistributionSettlements({ colorScheme }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [rows, setRows] = useState<Row[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async (nextPage: number) => {
    setLoading(true)
    setError('')
    try {
      const qs = new URLSearchParams({ page: String(nextPage), pageSize: '20' })
      const data = await apiJson<unknown>(`/api/distribution/settlements?${qs.toString()}`)
      const box = rowsBox(data)
      setRows(box.list)
      setTotal(box.total)
      setPage(nextPage)
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(1)
  }, [load])

  return (
    <CardBox tk={tk} card={card}>
      <PageTitle tk={tk} title="分销结算记录" subtitle={`共 ${total} 条`} />
      <Notice tk={tk} text={error} />
      {loading ? (
        <LoadingLine tk={tk} />
      ) : rows.length === 0 ? (
        <EmptyState
          colorScheme={colorScheme}
          dense
          askAiLabel={false}
          title="暂无结算记录"
          desc="结算单生成后会显示在这里"
        />
      ) : (
        rows.map((row, i) => (
          <View key={String(row.id ?? row.settleNo ?? i)} style={{ gap: rnSpacing.xs }}>
            <FieldLine tk={tk} label="结算单号" value={str(row.settleNo ?? row.id)} />
            <FieldLine
              tk={tk}
              label="周期 / 金额"
              value={`${str(row.period ?? row.periodStart ?? '—')} · ${fmtYuan(row.amount)}`}
            />
            <FieldLine
              tk={tk}
              label="状态 / 操作时间"
              value={`${str(row.status)} · ${fmtDate(row.processedAt ?? row.createdAt)}`}
            />
          </View>
        ))
      )}
      {rows.length > 0 ? (
        <ActionRow>
          <ActionButton
            label="上一页"
            variant="outline"
            disabled={page <= 1 || loading}
            onPress={() => void load(page - 1)}
          />
          <ActionButton
            label="下一页"
            variant="outline"
            disabled={rows.length < 20 || loading}
            onPress={() => void load(page + 1)}
          />
        </ActionRow>
      ) : null}
    </CardBox>
  )
}

export function AdminTenantDetail({ colorScheme, params, onOpenPage }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [slugInput, setSlugInput] = useState(params.slug ?? '')
  const slug = slugInput.trim()
  const [tenant, setTenant] = useState<Record<string, unknown> | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [okText, setOkText] = useState('')
  const [busy, setBusy] = useState('')
  const [confirmDelete, setConfirmDelete] = useState('')

  const load = useCallback(async () => {
    if (!slug) return setError('缺少租户标识 slug')
    setLoading(true)
    setError('')
    try {
      const res = await adminGetTenant(slug)
      if (!res.success) throw new Error(res.error || '加载失败')
      setTenant((res.data ?? {}) as unknown as Record<string, unknown>)
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
      setTenant(null)
    } finally {
      setLoading(false)
    }
  }, [slug])

  useEffect(() => {
    void load()
  }, [load])

  const run = async (
    key: string,
    fn: () => Promise<{ success: boolean; error?: string }>,
    ok: string,
  ) => {
    setBusy(key)
    setError('')
    setOkText('')
    try {
      const res = await fn()
      if (!res.success) throw new Error(res.error || '操作失败')
      setOkText(ok)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : '操作失败')
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <CardBox tk={tk} card={card}>
        <PageTitle
          tk={tk}
          title={`租户 ${slug || '—'}`}
          subtitle="SaaS 租户运行状态与生命周期操作"
        />
        <View style={{ flexDirection: 'row', gap: rnSpacing.sm, alignItems: 'center' }}>
          <InputInline
            tk={tk}
            value={slugInput}
            onChangeText={setSlugInput}
            placeholder="租户 slug"
            onSubmitEditing={() => void load()}
          />
          <ActionButton label="加载" variant="outline" onPress={() => void load()} />
        </View>
        {loading ? (
          <LoadingLine tk={tk} />
        ) : tenant ? (
          <>
            <FieldLine tk={tk} label="状态" value={str(tenant.state)} />
            <FieldLine tk={tk} label="域名" value={str(tenant.domain)} />
            <FieldLine
              tk={tk}
              label="容器"
              value={`${str(tenant.containersRunning)} / ${str(tenant.containersTotal)} 运行中`}
            />
            <FieldLine
              tk={tk}
              label="内存 / CPU"
              value={`${str(tenant.memory)} / ${str(tenant.cpu)}`}
            />
            <FieldLine tk={tk} label="状态变更" value={fmtDate(tenant.stateChangedAt)} />
          </>
        ) : null}
        <Notice tk={tk} text={error} />
        <Notice tk={tk} tone="ok" text={okText} />
        <ActionRow>
          <ActionButton label="刷新" variant="outline" onPress={() => void load()} />
          <ActionButton
            label="暂停"
            variant="outline"
            loading={busy === 'pause'}
            onPress={() => void run('pause', () => adminPauseTenant(slug), '已暂停')}
          />
          <ActionButton
            label="恢复"
            loading={busy === 'resume'}
            onPress={() => void run('resume', () => adminResumeTenant(slug), '已恢复')}
          />
          <ActionButton
            label="立即备份"
            variant="outline"
            loading={busy === 'backup'}
            onPress={() => void run('backup', () => adminBackupTenant(slug), '备份已触发')}
          />
          <ActionButton
            label="备份列表"
            variant="outline"
            onPress={() => onOpenPage(`saas/${slug}/backups`)}
          />
        </ActionRow>
      </CardBox>
      <CardBox tk={tk} card={card}>
        <PageTitle tk={tk} title="危险操作" subtitle={`删除租户前请输入 slug「${slug}」确认`} />
        <LabeledInput
          tk={tk}
          label="确认 slug"
          value={confirmDelete}
          onChangeText={setConfirmDelete}
          placeholder={slug}
        />
        <ActionButton
          label="删除租户"
          variant="destructive"
          loading={busy === 'delete'}
          disabled={!slug || confirmDelete.trim() !== slug}
          onPress={() => void run('delete', () => adminDeleteTenant(slug), '租户已删除')}
        />
      </CardBox>
    </>
  )
}

export function AdminTenantBackups({ colorScheme, params, onOpenPage }: AdminPageProps) {
  const { tk, card } = useAdminUi(colorScheme)
  const [slugInput, setSlugInput] = useState(params.slug ?? '')
  const slug = slugInput.trim()
  const [backups, setBackups] = useState<Record<string, unknown>[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [okText, setOkText] = useState('')
  const [busy, setBusy] = useState('')
  const [confirmTimestamp, setConfirmTimestamp] = useState('')
  const [targetTimestamp, setTargetTimestamp] = useState('')

  const load = useCallback(async () => {
    if (!slug) return setError('缺少租户标识 slug')
    setLoading(true)
    setError('')
    try {
      const res = await adminListBackups(slug)
      if (!res.success) throw new Error(res.error || '加载失败')
      const box = res.data as { backups?: unknown } | undefined
      setBackups(asList(box?.backups ?? res.data))
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
      setBackups([])
    } finally {
      setLoading(false)
    }
  }, [slug])

  useEffect(() => {
    void load()
  }, [load])

  const restore = async (timestamp: string) => {
    if (!timestamp) return
    if (confirmTimestamp.trim() !== timestamp) {
      setTargetTimestamp(timestamp)
      setError('恢复备份前请先在下方输入完整时间戳确认')
      return
    }
    setBusy(`restore-${timestamp}`)
    setError('')
    setOkText('')
    try {
      const res = await adminRestoreTenant(slug, { timestamp })
      if (!res.success) throw new Error(res.error || '恢复失败')
      setOkText('恢复已触发')
      setConfirmTimestamp('')
    } catch (e) {
      setError(e instanceof Error ? e.message : '恢复失败')
    } finally {
      setBusy('')
    }
  }

  const remove = async (timestamp: string) => {
    if (confirmTimestamp.trim() !== timestamp) {
      setTargetTimestamp(timestamp)
      setError('删除备份前请先在下方输入完整时间戳确认')
      return
    }
    setBusy(`delete-${timestamp}`)
    setError('')
    setOkText('')
    try {
      const res = await adminDeleteBackup(slug, timestamp)
      if (!res.success) throw new Error(res.error || '删除失败')
      setOkText('备份已删除')
      setConfirmTimestamp('')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : '删除失败')
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <CardBox tk={tk} card={card}>
        <PageTitle
          tk={tk}
          title={`${slug || '租户'} 的备份`}
          subtitle="恢复或删除前需输入上方对应的时间戳确认"
          right={
            <ActionButton
              label="返回租户"
              variant="outline"
              onPress={() => onOpenPage(`saas/${slug}`)}
            />
          }
        />
        <View style={{ flexDirection: 'row', gap: rnSpacing.sm, alignItems: 'center' }}>
          <InputInline
            tk={tk}
            value={slugInput}
            onChangeText={setSlugInput}
            placeholder="租户 slug"
            onSubmitEditing={() => void load()}
          />
          <ActionButton label="加载备份" variant="outline" onPress={() => void load()} />
        </View>
        <LabeledInput
          tk={tk}
          label="确认时间戳"
          value={confirmTimestamp}
          onChangeText={setConfirmTimestamp}
          placeholder="复制要操作的备份时间戳"
        />
        <Notice tk={tk} text={error} />
        <Notice tk={tk} tone="ok" text={okText} />
        {loading ? (
          <LoadingLine tk={tk} />
        ) : backups.length === 0 ? (
          <EmptyState
            colorScheme={colorScheme}
            dense
            askAiLabel={false}
            title="暂无备份"
            desc="可在租户详情页点「立即备份」创建"
          />
        ) : (
          backups.map((b) => {
            const ts = String(b.timestamp ?? '')
            return (
              <View key={ts} style={{ gap: rnSpacing['xs-loose'] }}>
                <FieldLine tk={tk} label="时间戳" value={ts} />
                <FieldLine
                  tk={tk}
                  label="大小 / 文件数"
                  value={`${str(b.size)}（${str(b.sizeKb)} KB） · ${str(b.fileCount)} 个文件`}
                />
                <FieldLine
                  tk={tk}
                  label="时间 / 年龄"
                  value={`${fmtDate(b.mtime)} · ${str(b.age)}`}
                />
                <ActionRow>
                  <ActionButton
                    label={
                      targetTimestamp === ts && confirmTimestamp.trim() !== ts
                        ? '再次点击恢复'
                        : '恢复此备份'
                    }
                    loading={busy === `restore-${ts}`}
                    onPress={() => void restore(ts)}
                  />
                  <ActionButton
                    label={targetTimestamp === ts ? '再次点击删除' : '删除备份'}
                    variant="destructive"
                    loading={busy === `delete-${ts}`}
                    onPress={() => void remove(ts)}
                  />
                </ActionRow>
              </View>
            )
          })
        )}
        <ActionRow>
          <ActionButton label="刷新" variant="outline" onPress={() => void load()} />
        </ActionRow>
      </CardBox>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
