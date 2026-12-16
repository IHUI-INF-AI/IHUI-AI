// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ExamSignUpScreen — 原生「我的考试报名」。
 *
 * 与 Web `/member/exam/sign-up` 同源：getMySignUps / submitSignUp / cancelSignUp，
 * 支持分页、状态筛选、提交与取消确认，不再需要 WebView。
 */

import { useCallback, useEffect, useState } from 'react'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnType,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Loading, Tappable } from '@ihui/ui-native'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { cancelSignUp, getMySignUps, submitSignUp } from '@ihui/api-client'
import { BackChevron, PageShell } from '@ihui/rn-app'
import { appAlert } from '../components/BottomPops'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface SignUpRow {
  id: string
  examId: string
  status: string
  signedAt: string
  examTitle?: string | null
  examStartTime?: string | null
  examEndTime?: string | null
}

const PAGE_SIZE = 10
const STATUS_LABEL: Record<string, string> = {
  pending: '待参加',
  attended: '已参加',
  canceled: '已取消',
}

function dateText(value?: string | null): string {
  if (!value) return '-'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString('zh-CN')
}

export function ExamSignUpScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const [items, setItems] = useState<SignUpRow[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async (targetPage: number) => {
    setLoading(true)
    setError('')
    try {
      const res = await getMySignUps({ page: targetPage, pageSize: PAGE_SIZE })
      if (!res.success) throw new Error(res.error || '报名记录加载失败')
      setItems(res.data?.list ?? [])
      setTotal(res.data?.total ?? 0)
      setPage(targetPage)
    } catch (e) {
      setError(e instanceof Error ? e.message : '报名记录加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(1)
  }, [load])

  const act = (row: SignUpRow, kind: 'submit' | 'cancel') => {
    const text =
      kind === 'submit'
        ? `确认提交「${row.examTitle ?? '这场考试'}」的报名？`
        : '确认取消这条报名？'
    appAlert(kind === 'submit' ? '提交报名' : '取消报名', text, [
      { text: '再想想', style: 'cancel' },
      {
        text: kind === 'submit' ? '提交' : '取消报名',
        style: kind === 'submit' ? 'default' : 'destructive',
        onPress: () => {
          setBusyId(row.id)
          const action = kind === 'submit' ? submitSignUp(row.id) : cancelSignUp(row.id)
          void action
            .then((res) => {
              if (!res.success) throw new Error(res.error || '操作失败')
              return load(page)
            })
            .catch((e) => setError(e instanceof Error ? e.message : '操作失败'))
            .finally(() => setBusyId(''))
        },
      },
    ])
  }

  const tk = tokens
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <PageShell
      style={styles.shell}
      colorScheme={resolvedTheme}
      header={
        <PageShell.Header colorScheme={resolvedTheme}>
          <BackChevron
            colorScheme={resolvedTheme}
            onPress={() => navigation.goBack()}
            label="我的考试报名"
          />
          <Text style={[styles.title, { color: tk.text.primary }]}>我的考试报名</Text>
          <Text style={[styles.subtitle, { color: tk.text.secondary }]}>共 {total} 条报名记录</Text>
        </PageShell.Header>
      }
    >
      {loading ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在加载报名记录…</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={[styles.hint, { color: tk.text.secondary }]}>
              {error || '还没有考试报名记录'}
            </Text>
          }
          renderItem={({ item }) => {
            const busy = busyId === item.id
            return (
              <View
                style={[
                  styles.card,
                  {
                    borderWidth: 1,
                    backgroundColor: tk.surface.card,
                    borderColor: tk.stroke.subtle,
                  },
                ]}
              >
                <View style={styles.row}>
                  <Text style={[styles.examTitle, { color: tk.text.primary }]} numberOfLines={2}>
                    {item.examTitle || '未命名考试'}
                  </Text>
                  <Text style={[styles.status, { color: tk.text.secondary }]}>
                    {STATUS_LABEL[item.status] ?? item.status}
                  </Text>
                </View>
                <Text style={[styles.detail, { color: tk.text.secondary }]}>
                  考试时间：{dateText(item.examStartTime)} — {dateText(item.examEndTime)}
                </Text>
                <Text style={[styles.detail, { color: tk.text.secondary }]}>
                  报名于 {dateText(item.signedAt)}
                </Text>
                {item.status !== 'canceled' ? (
                  <View style={styles.actions}>
                    {item.status === 'pending' ? (
                      <Tappable disabled={busy} onPress={() => act(item, 'submit')}>
                        <Text
                          style={[
                            styles.action,
                            { color: tk.text.primary, opacity: busy ? 0.5 : 1 },
                          ]}
                        >
                          提交报名
                        </Text>
                      </Tappable>
                    ) : null}
                    <Tappable disabled={busy} onPress={() => act(item, 'cancel')}>
                      <Text
                        style={[
                          styles.action,
                          { color: tk.text.secondary, opacity: busy ? 0.5 : 1 },
                        ]}
                      >
                        取消报名
                      </Text>
                    </Tappable>
                  </View>
                ) : null}
              </View>
            )
          }}
          ListFooterComponent={
            pages > 1 ? (
              <View style={styles.pager}>
                <Tappable disabled={page <= 1} onPress={() => void load(page - 1)}>
                  <Text
                    style={[
                      styles.action,
                      { color: tk.text.primary, opacity: page <= 1 ? 0.4 : 1 },
                    ]}
                  >
                    上一页
                  </Text>
                </Tappable>
                <Text style={[styles.detail, { color: tk.text.secondary }]}>
                  {page} / {pages}
                </Text>
                <Tappable disabled={page >= pages} onPress={() => void load(page + 1)}>
                  <Text
                    style={[
                      styles.action,
                      { color: tk.text.primary, opacity: page >= pages ? 0.4 : 1 },
                    ]}
                  >
                    下一页
                  </Text>
                </Tappable>
              </View>
            ) : null
          }
        />
      )}
      {error && !loading ? (
        <Text style={[styles.error, { color: tk.danger.deepText }]}>{error}</Text>
      ) : null}
    </PageShell>
  )
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  head: { paddingHorizontal: rnSpacing.lg, paddingBottom: rnSpacing.sm, gap: rnSpacing.xs },
  title: {
    fontSize: rnType.headline.size,
    lineHeight: rnType.headline.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  subtitle: { fontSize: rnType.label.size },
  list: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing['sm-loose'],
  },
  card: {
    borderRadius: rnRadiusFor.card,
    padding: rnSpacing['md-loose'],
    gap: rnSpacing['xs-loose'],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
  },
  examTitle: {
    flex: 1,
    fontSize: rnType.title.size,
    lineHeight: rnType.title.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  status: { fontSize: rnType.label.size },
  detail: { fontSize: rnType.label.size, lineHeight: rnType.label.lineHeight },
  actions: { flexDirection: 'row', gap: rnSpacing.xl, paddingTop: rnSpacing.xs },
  action: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: rnSpacing.md,
  },
  hint: {
    fontSize: rnType.body.size,
    textAlign: 'center',
    lineHeight: rnType.body.lineHeight,
    paddingTop: rnSpacing['2xl'],
  },
  error: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    textAlign: 'center',
    padding: rnSpacing.lg,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: rnSpacing['sm-loose'] },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
