// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 后台单条处置面板（原生）。
 *
 * 承载台账里 3 条原桌面专属、2026-12-16 复核改判为原生承载的「单条详情 + 处置」路由：
 *  - demand-audit/[id]  需求/智能体审核：PUT /api/admin/examine/:id/pass | /reject
 *  - demand-square/[id] 需求广场处置：POST /api/admin/demand-square/:id/review、PUT /status、DELETE /:id
 *  - refund/[id]        退款详情审核：POST /api/refunds/:id/audit
 *
 * 以 AdminConsoleScreen 的 page 段内嵌面板形态呈现（不新开路由、不内嵌网页）；
 * 读/写端点、请求体与 Web 详情页逐项同源。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { getTokens } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { formatMoney } from '@ihui/shared/utils'
import { Button, Input, Tappable } from '@ihui/ui-native'

export type AdminActionKind = 'demand-audit' | 'demand-square' | 'refund'

export interface AdminActionDetailProps {
  kind: AdminActionKind
  id: string
  colorScheme: 'light' | 'dark'
  onBack: () => void
  onChanged?: () => void
}

type Row = Record<string, unknown>

const TITLES: Record<AdminActionKind, string> = {
  'demand-audit': '需求审核详情',
  'demand-square': '需求广场详情',
  refund: '退款详情',
}

const STATUS_LABELS: Record<string, string> = {
  pending: '待审核',
  approved: '已通过',
  rejected: '已驳回',
  published: '已发布',
  draft: '草稿',
  offline: '已下架',
  featured: '精选',
  processing: '处理中',
  completed: '已完成',
  failed: '失败',
}

function str(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—'
  return String(v)
}

function fmtDate(v: unknown): string {
  if (!v) return '—'
  const d = new Date(String(v))
  if (Number.isNaN(d.getTime())) return String(v)
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

function moneyYuan(v: unknown): string {
  const n = Number(v)
  return Number.isFinite(n) ? `¥${formatMoney(n)}` : '—'
}

function priceRange(lowest: unknown, peak: unknown): string {
  const lo = Number(lowest)
  const hi = Number(peak)
  if (!Number.isFinite(lo) && !Number.isFinite(hi)) return '—'
  const loText = Number.isFinite(lo) ? `¥${formatMoney(lo)}` : '面议'
  const hiText = Number.isFinite(hi) ? `¥${formatMoney(hi)}` : '面议'
  return `${loText} ~ ${hiText}`
}

export function actionKindOfPage(pageKey: string): AdminActionKind | null {
  if (pageKey === 'demand-audit' || pageKey === 'demand-audit/[id]') return 'demand-audit'
  if (pageKey === 'demand-square' || pageKey === 'demand-square/[id]') return 'demand-square'
  if (pageKey === 'refund' || pageKey === 'refund/[id]') return 'refund'
  return null
}

/** 这 3 页列表走 Web 列表页同一端点（生成表里记的是 stats / 无参入口，列表需带分页） */
export function actionListEndpointOf(pageKey: string): string | null {
  if (pageKey === 'demand-audit' || pageKey === 'demand-audit/[id]')
    return '/api/admin/examine?page=1&pageSize=30'
  if (pageKey === 'demand-square' || pageKey === 'demand-square/[id]')
    return '/api/admin/demand-square?page=1&pageSize=30'
  if (pageKey === 'refund' || pageKey === 'refund/[id]') return '/api/refunds?page=1&pageSize=30'
  return null
}

/**
 * 从深链/路由参数原值里取出真实单条 id（`demand-audit/123` → kind=demand-audit, id=123）。
 * 只认这 3 种处置页；列表页/未带 id/[id] 占位一律返回 null。
 */
export function actionDetailFromPath(
  pageKey: string,
  rawPath: string | null | undefined,
): { kind: AdminActionKind; id: string } | null {
  const kind = actionKindOfPage(pageKey)
  if (!kind || !rawPath) return null
  const clean = rawPath
    .trim()
    .replace(/^\/+/, '')
    .replace(/^admin\//, '')
    .replace(/\/+$/, '')
  const prefix = `${kind}/`
  if (!clean.startsWith(prefix)) return null
  const rest = clean.slice(prefix.length)
  if (!rest || rest.includes('/') || rest === '[id]') return null
  try {
    return { kind, id: decodeURIComponent(rest) }
  } catch {
    return { kind, id: rest }
  }
}

export function AdminActionDetail({
  kind,
  id,
  colorScheme,
  onBack,
  onChanged,
}: AdminActionDetailProps) {
  const tk = useMemo(() => getTokens(colorScheme), [colorScheme])
  const [row, setRow] = useState<Row | null>(null)
  const [order, setOrder] = useState<Row | null>(null)
  const [records, setRecords] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState('')
  const [actionError, setActionError] = useState('')
  const [actionOk, setActionOk] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      if (kind === 'demand-audit') {
        const res = await fetchApi<{ list?: Row[] }>('/api/admin/examine?page=1&pageSize=100')
        if (!res.success) throw new Error(res.error || '加载失败')
        const found = (res.data?.list ?? []).find((r) => String(r.id) === id) ?? null
        if (!found) throw new Error('未找到该审核记录（可能已被删除）')
        setRow(found)
        setOrder(null)
        setRecords([])
      } else if (kind === 'demand-square') {
        const res = await fetchApi<{ demand?: Row }>(
          `/api/admin/demand-square/${encodeURIComponent(id)}`,
        )
        if (!res.success || !res.data?.demand) throw new Error(res.error || '未找到该需求')
        setRow(res.data.demand)
        setOrder(null)
        setRecords([])
      } else {
        const res = await fetchApi<{
          refund?: Row
          order?: Row | null
          auditRecords?: Row[]
        }>(`/api/admin/refunds/${encodeURIComponent(id)}`)
        if (!res.success || !res.data?.refund) throw new Error(res.error || '未找到该退款记录')
        setRow(res.data.refund)
        setOrder(res.data.order ?? null)
        setRecords(res.data.auditRecords ?? [])
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
      setRow(null)
    } finally {
      setLoading(false)
    }
  }, [id, kind])

  useEffect(() => {
    void load()
  }, [load])

  const run = useCallback(
    async (key: string, path: string, method: string, body?: unknown, okText?: string) => {
      setBusy(key)
      setActionError('')
      setActionOk('')
      try {
        const res = await fetchApi(path, {
          method,
          ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        })
        if (!res.success) throw new Error(res.error || '操作失败')
        setActionOk(okText ?? '操作成功')
        setReason('')
        setConfirmDelete(false)
        await load()
        onChanged?.()
      } catch (e) {
        setActionError(e instanceof Error ? e.message : '操作失败')
      } finally {
        setBusy('')
      }
    },
    [load, onChanged],
  )

  const deleteDemand = useCallback(async () => {
    setBusy('delete')
    setActionError('')
    setActionOk('')
    try {
      const res = await fetchApi(`/api/admin/demand-square/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (!res.success) throw new Error(res.error || '删除失败')
      setActionOk('已删除')
      onChanged?.()
      onBack()
    } catch (e) {
      setActionError(e instanceof Error ? e.message : '删除失败')
    } finally {
      setBusy('')
    }
  }, [id, onBack, onChanged])

  const card = { backgroundColor: tk.surface.card, borderColor: tk.stroke.default, borderWidth: 1 }
  const rowDivider = { borderTopWidth: 1, borderColor: tk.stroke.subtle }
  const inputStyle = [
    styles.input,
    {
      backgroundColor: tk.surface.inputBg,
      borderColor: tk.stroke.field,
      borderWidth: 1,
      color: tk.text.primary,
    },
  ]

  const status = row ? String(row.status ?? '') : ''
  const opinion = row ? String(row.remark || row.follow || row.reason || '') : ''
  const field = (label: string, value: string) => (
    <View key={label} style={styles.field}>
      <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>{label}</Text>
      <Text
        style={{
          color: tk.text.primary,
          fontSize: rnType.bodySm.size,
          lineHeight: rnType.bodySm.lineHeight,
        }}
      >
        {value}
      </Text>
    </View>
  )

  const reasonInput = (
    <View style={styles.block}>
      <Text style={{ color: tk.text.secondary, fontSize: rnType.caption.size }}>
        处置原因（驳回必填）
      </Text>
      <Input
        plain
        multiline
        value={reason}
        onChangeText={setReason}
        placeholder="填写原因，便于申请人知道怎么改"
        placeholderTextColor={tk.text.tertiary}
        maxLength={500}
        style={[...inputStyle, styles.textarea]}
      />
    </View>
  )

  return (
    <View style={[styles.card, card]}>
      <View style={styles.head}>
        <View style={styles.flex1}>
          <Text
            style={{
              color: tk.text.primary,
              fontSize: rnType.body.size,
              fontWeight: FONT_WEIGHTS.semibold,
            }}
          >
            {TITLES[kind]}
          </Text>
        </View>
        <Button variant="outline" size="sm" onPress={onBack}>
          返回列表
        </Button>
      </View>

      {loading ? (
        <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>加载中…</Text>
      ) : error ? (
        <View style={styles.block}>
          <Text style={{ color: tk.danger.deepText, fontSize: rnType.bodySm.size }}>{error}</Text>
          <Button variant="outline" size="sm" onPress={() => void load()}>
            重试
          </Button>
        </View>
      ) : !row ? (
        <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>没有数据。</Text>
      ) : (
        <>
          {actionOk ? (
            <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>
              ✓ {actionOk}
            </Text>
          ) : null}
          {actionError ? (
            <Text style={{ color: tk.danger.deepText, fontSize: rnType.bodySm.size }}>
              {actionError}
            </Text>
          ) : null}

          {kind === 'demand-audit' ? (
            <>
              <Text
                style={{
                  color: tk.text.primary,
                  fontSize: rnType.bodySm.size,
                  fontWeight: FONT_WEIGHTS.semibold,
                }}
              >
                {str(row.agentName)}
              </Text>
              {field('状态', STATUS_LABELS[status] ?? (status || '—'))}
              {field('提交人', str(row.startName))}
              {field('提交时间', fmtDate(row.startTime))}
              {field('审核时间', fmtDate(row.examineTime))}
              {field('需求描述', str(row.desc))}
              {opinion ? field('审批意见', opinion) : null}
              {status === 'pending' ? (
                <>
                  {reasonInput}
                  <View style={styles.actions}>
                    <View style={styles.flex1}>
                      <Button
                        size="sm"
                        loading={busy === 'pass'}
                        disabled={busy !== ''}
                        onPress={() =>
                          void run(
                            'pass',
                            `/api/admin/examine/${encodeURIComponent(id)}/pass`,
                            'PUT',
                            undefined,
                            '已通过',
                          )
                        }
                      >
                        通过
                      </Button>
                    </View>
                    <View style={styles.flex1}>
                      <Button
                        variant="destructive"
                        size="sm"
                        loading={busy === 'reject'}
                        disabled={busy !== ''}
                        onPress={() => {
                          if (!reason.trim()) {
                            setActionError('驳回必须填写原因')
                            return
                          }
                          void run(
                            'reject',
                            `/api/admin/examine/${encodeURIComponent(id)}/reject`,
                            'PUT',
                            { reason: reason.trim() },
                            '已驳回',
                          )
                        }}
                      >
                        驳回
                      </Button>
                    </View>
                  </View>
                </>
              ) : null}
            </>
          ) : null}

          {kind === 'demand-square' ? (
            <>
              <Text
                style={{
                  color: tk.text.primary,
                  fontSize: rnType.bodySm.size,
                  fontWeight: FONT_WEIGHTS.semibold,
                }}
              >
                {str(row.title)}
              </Text>
              {field('状态', STATUS_LABELS[status] ?? (status || '—'))}
              {field('类型', str(row.type))}
              {field('提交人', str(row.userId))}
              {field('预算区间', priceRange(row.lowestPrice, row.peakPrice))}
              {field('联系方式', str(row.contact))}
              {field('创建时间', fmtDate(row.createdAt))}
              {field('审核时间', fmtDate(row.reviewedAt))}
              {field('审核人', str(row.reviewedBy))}
              {field('需求描述', str(row.description))}
              {row.rejectReason ? field('驳回原因', str(row.rejectReason)) : null}
              {status === 'pending' ? (
                <>
                  {reasonInput}
                  <View style={styles.actions}>
                    <View style={styles.flex1}>
                      <Button
                        size="sm"
                        loading={busy === 'approve'}
                        disabled={busy !== ''}
                        onPress={() =>
                          void run(
                            'approve',
                            `/api/admin/demand-square/${encodeURIComponent(id)}/review`,
                            'POST',
                            { action: 'approve' },
                            '已通过',
                          )
                        }
                      >
                        通过
                      </Button>
                    </View>
                    <View style={styles.flex1}>
                      <Button
                        variant="destructive"
                        size="sm"
                        loading={busy === 'reject'}
                        disabled={busy !== ''}
                        onPress={() => {
                          if (!reason.trim()) {
                            setActionError('驳回必须填写原因')
                            return
                          }
                          void run(
                            'reject',
                            `/api/admin/demand-square/${encodeURIComponent(id)}/review`,
                            'POST',
                            { action: 'reject', reason: reason.trim() },
                            '已驳回',
                          )
                        }}
                      >
                        驳回
                      </Button>
                    </View>
                  </View>
                </>
              ) : null}
              {status === 'approved' || status === 'featured' ? (
                <Button
                  variant="outline"
                  size="sm"
                  loading={busy === 'offline'}
                  disabled={busy !== ''}
                  onPress={() =>
                    void run(
                      'offline',
                      `/api/admin/demand-square/${encodeURIComponent(id)}/status`,
                      'PUT',
                      { status: 'offline' },
                      '已下架',
                    )
                  }
                >
                  下架
                </Button>
              ) : null}
              {status === 'offline' ? (
                <Button
                  variant="outline"
                  size="sm"
                  loading={busy === 'online'}
                  disabled={busy !== ''}
                  onPress={() =>
                    void run(
                      'online',
                      `/api/admin/demand-square/${encodeURIComponent(id)}/status`,
                      'PUT',
                      { status: 'approved' },
                      '已上架',
                    )
                  }
                >
                  上架
                </Button>
              ) : null}
              <View style={rowDivider}>
                {!confirmDelete ? (
                  <Tappable
                    style={styles.deleteLink}
                    onPress={() => setConfirmDelete(true)}
                    accessibilityRole="button"
                  >
                    <Text style={{ color: tk.danger.deepText, fontSize: rnType.caption.size }}>
                      删除该需求
                    </Text>
                  </Tappable>
                ) : (
                  <View style={styles.block}>
                    <Text style={{ color: tk.text.secondary, fontSize: rnType.caption.size }}>
                      确认删除后不可恢复。
                    </Text>
                    <View style={styles.actions}>
                      <Button
                        variant="destructive"
                        size="sm"
                        loading={busy === 'delete'}
                        disabled={busy !== ''}
                        onPress={() => void deleteDemand()}
                      >
                        确认删除
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busy !== ''}
                        onPress={() => setConfirmDelete(false)}
                      >
                        取消
                      </Button>
                    </View>
                  </View>
                )}
              </View>
            </>
          ) : null}

          {kind === 'refund' ? (
            <>
              {field('订单号', str(row.orderNo))}
              {field('退款金额', moneyYuan(row.refundAmount))}
              {field('状态', STATUS_LABELS[status] ?? (status || '—'))}
              {field(
                '退款类型',
                row.refundType === 'original'
                  ? '原路退回'
                  : row.refundType === 'balance'
                    ? '退回余额'
                    : str(row.refundType),
              )}
              {field('退款原因', str(row.reason))}
              {field('申请时间', fmtDate(row.applyTime))}
              {field('处理时间', fmtDate(row.processTime))}
              {field('完成时间', fmtDate(row.completeTime))}
              {field('创建时间', fmtDate(row.createdAt))}
              {row.processMessage ? field('处理说明', str(row.processMessage)) : null}
              {row.handleMessage ? field('审核说明', str(row.handleMessage)) : null}
              {order ? (
                <View style={[styles.block, rowDivider]}>
                  <Text
                    style={{
                      color: tk.text.secondary,
                      fontSize: rnType.caption.size,
                      fontWeight: FONT_WEIGHTS.semibold,
                    }}
                  >
                    关联订单
                  </Text>
                  {field('订单号', str(order.orderNo))}
                  {field('订单类型', str(order.orderType))}
                  {field('实付金额', moneyYuan(order.payAmount))}
                </View>
              ) : null}
              {records.length > 0 ? (
                <View style={[styles.block, rowDivider]}>
                  <Text
                    style={{
                      color: tk.text.secondary,
                      fontSize: rnType.caption.size,
                      fontWeight: FONT_WEIGHTS.semibold,
                    }}
                  >
                    审核记录
                  </Text>
                  {records.map((record, index) => (
                    <View key={`${str(record.id)}-${index}`} style={styles.recordRow}>
                      <Text style={{ color: tk.text.primary, fontSize: rnType.caption.size }}>
                        {record.action === 'approve' ? '通过' : '驳回'} ·{' '}
                        {fmtDate(record.createdAt)}
                      </Text>
                      {record.reason ? (
                        <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                          {str(record.reason)}
                        </Text>
                      ) : null}
                    </View>
                  ))}
                </View>
              ) : null}
              {status === 'pending' ? (
                <>
                  {reasonInput}
                  <View style={styles.actions}>
                    <View style={styles.flex1}>
                      <Button
                        size="sm"
                        loading={busy === 'approve'}
                        disabled={busy !== ''}
                        onPress={() =>
                          void run(
                            'approve',
                            `/api/refunds/${encodeURIComponent(id)}/audit`,
                            'POST',
                            { action: 'approve', reason: reason.trim() || undefined },
                            '已通过',
                          )
                        }
                      >
                        通过
                      </Button>
                    </View>
                    <View style={styles.flex1}>
                      <Button
                        variant="destructive"
                        size="sm"
                        loading={busy === 'reject'}
                        disabled={busy !== ''}
                        onPress={() =>
                          void run(
                            'reject',
                            `/api/refunds/${encodeURIComponent(id)}/audit`,
                            'POST',
                            { action: 'reject', reason: reason.trim() || undefined },
                            '已驳回',
                          )
                        }
                      >
                        驳回
                      </Button>
                    </View>
                  </View>
                </>
              ) : null}
            </>
          ) : null}
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: rnRadiusFor.card,
    gap: rnSpacing.xs,
    padding: rnSpacing.md,
  },
  head: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: rnSpacing.xs,
  },
  flex1: { flex: 1 },
  field: { gap: rnSpacing['2xs'] },
  block: { gap: rnSpacing.xs },
  actions: { flexDirection: 'row', gap: rnSpacing.xs },
  recordRow: { gap: rnSpacing['2xs'] },
  input: {
    borderRadius: rnRadiusFor.control,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  textarea: { minHeight: 72, textAlignVertical: 'top' },
  deleteLink: { paddingVertical: rnSpacing.xs },
})
