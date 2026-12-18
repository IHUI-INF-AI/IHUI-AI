// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 管理后台「审批中心」（原生）。
 *
 * 审批段不再只读一张空表：这里按审批类型汇总入口，页面类审批跳到后台页复用通用列表，
 * 多标签页里的审批（考勤请假单、补卡审批、报销审批）在审批中心内直接列队列并点开处置。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { getTokens } from '@ihui/rn-app'
import { STROKE_WIDTH, FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { Button, Tappable } from '@ihui/ui-native'
import { AdminApprovalDetail } from './AdminApprovalDetail'
import {
  APPROVAL_HUB,
  ACTION_TITLES,
  actionListEndpointByKind,
  actionRowIdOf,
  actionRowKeysOf,
  asActionRows,
  type ActionRow,
  type AdminActionKind,
  type LegacyAdminActionKind,
} from './admin-approval-config'

type QueueKind = Exclude<AdminActionKind, LegacyAdminActionKind>

export interface AdminApprovalCenterProps {
  userId?: string
  colorScheme: 'light' | 'dark'
  onOpenPage: (pageKey: string) => void
}

function text(row: ActionRow, keys: readonly string[]): string {
  for (const key of keys) {
    const value = row[key]
    if (value === null || value === undefined || value === '') continue
    return String(value)
  }
  return '—'
}

export function AdminApprovalCenter({ userId, colorScheme, onOpenPage }: AdminApprovalCenterProps) {
  const tk = useMemo(() => getTokens(colorScheme), [colorScheme])
  const [queueKind, setQueueKind] = useState<QueueKind | null>(null)
  const [rows, setRows] = useState<ActionRow[]>([])
  const [total, setTotal] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<{ kind: QueueKind; row: ActionRow } | null>(null)

  const loadQueue = useCallback(
    async (kind: QueueKind) => {
      if (kind === 'hr-approval' && !userId) {
        setRows([])
        setTotal(null)
        setError('请先登录后再查看请假审批待办')
        return
      }
      setLoading(true)
      setError('')
      try {
        const res = await fetchApi<unknown>(actionListEndpointByKind(kind, userId))
        if (!res.success) throw new Error(res.error || '加载失败')
        const list = asActionRows(res.data)
        setRows(list)
        const box = res.data as { total?: number } | null
        setTotal(typeof box?.total === 'number' ? box.total : list.length)
      } catch (e) {
        setError(e instanceof Error ? e.message : '加载失败')
        setRows([])
        setTotal(null)
      } finally {
        setLoading(false)
      }
    },
    [userId],
  )

  useEffect(() => {
    if (queueKind) void loadQueue(queueKind)
  }, [loadQueue, queueKind])

  const card = {
    backgroundColor: tk.surface.card,
    borderColor: tk.stroke.default,
    borderWidth: STROKE_WIDTH.base,
  }
  const rowDivider = { borderTopWidth: STROKE_WIDTH.base, borderColor: tk.stroke.subtle }

  if (queueKind && selected && selected.kind === queueKind) {
    const rowId = actionRowIdOf(queueKind, selected.row)
    return (
      <AdminApprovalDetail
        key={`${queueKind}:${rowId}`}
        kind={queueKind}
        id={rowId === '—' ? '' : rowId}
        initialRow={selected.row}
        userId={userId}
        colorScheme={colorScheme}
        onBack={() => {
          setSelected(null)
          void loadQueue(queueKind)
        }}
        onChanged={() => void loadQueue(queueKind)}
      />
    )
  }

  if (queueKind) {
    const keys = actionRowKeysOf(queueKind)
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
              {ACTION_TITLES[queueKind]}
            </Text>
            <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
              {total === null ? '' : `共 ${total} 条`}
            </Text>
          </View>
          <Button variant="outline" size="sm" onPress={() => setQueueKind(null)}>
            返回审批中心
          </Button>
        </View>
        {error ? (
          <View style={styles.block}>
            <Text style={{ color: tk.danger.deepText, fontSize: rnType.bodySm.size }}>{error}</Text>
            <Button variant="outline" size="sm" onPress={() => void loadQueue(queueKind)}>
              重试
            </Button>
          </View>
        ) : loading ? (
          <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>加载中…</Text>
        ) : rows.length === 0 ? (
          <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
            当前没有待处理的审批。
          </Text>
        ) : (
          rows.slice(0, 80).map((row, index) => {
            const rowId = actionRowIdOf(queueKind, row)
            if (rowId === '—') {
              return (
                <View key={`${rowId}-${index}`} style={[styles.row, rowDivider]}>
                  <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>
                    {text(row, keys.primary)}
                  </Text>
                  <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                    {text(row, keys.secondary)}
                  </Text>
                </View>
              )
            }
            return (
              <Tappable
                key={`${rowId}-${index}`}
                onPress={() => setSelected({ kind: queueKind, row })}
                style={[styles.row, styles.actionRow, rowDivider]}
              >
                <View style={styles.flex1}>
                  <Text
                    numberOfLines={1}
                    style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}
                  >
                    {text(row, keys.primary)}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}
                  >
                    {text(row, keys.secondary)}
                  </Text>
                </View>
                <Text style={{ color: tk.brand.cta, fontSize: rnType.caption.size }}>点开处置</Text>
              </Tappable>
            )
          })
        )}
      </View>
    )
  }

  return (
    <View style={[styles.card, card]}>
      <Text
        style={{
          color: tk.text.primary,
          fontSize: rnType.body.size,
          fontWeight: FONT_WEIGHTS.semibold,
        }}
      >
        审批中心
      </Text>
      <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
        以下审批 /
        处置都能直接在手机端点开完成；点条目进入待办列表。只展示当前账号有权限、且有数据的记录。
      </Text>
      {APPROVAL_HUB.map((entry) => (
        <Tappable
          key={entry.kind}
          onPress={() => {
            if (entry.pageKey) {
              onOpenPage(entry.pageKey)
              return
            }
            setSelected(null)
            setQueueKind(entry.kind as QueueKind)
          }}
          style={[styles.hubRow, rowDivider]}
        >
          <View style={styles.flex1}>
            <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>
              {entry.label}
            </Text>
            <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
              {entry.description}
            </Text>
          </View>
          <Text style={{ color: tk.brand.cta, fontSize: rnType.caption.size }}>
            {entry.pageKey ? '进入列表' : '查看待办'}
          </Text>
        </Tappable>
      ))}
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
  block: { gap: rnSpacing.xs },
  row: { gap: rnSpacing['2xs'], paddingVertical: rnSpacing.sm },
  hubRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: rnSpacing.xs,
    paddingVertical: rnSpacing.sm,
  },
  actionRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: rnSpacing.xs,
  },
})
