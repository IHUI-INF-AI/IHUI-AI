// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { useCallback, useEffect, useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import {
  financeWorkflowView,
  hrOverviewView,
  pickPrimaryFinanceClient,
  workflowTodoSummaryView,
} from '@ihui/shared/utils/company-ai-workflow'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { cardSurface, Tappable } from '@ihui/ui-native'
import { useAuth } from '../context/AuthContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { tokens as tk } from '../theme/active-tokens'

/**
 * 公司页 AI 流程总览（RN 端，2026-12-26，与 Web CompanyAiWorkflows 同批）。
 * 只读取现有财务 AI 流程与人事总览接口，不复制部门页逻辑；
 * 有数据就显示最需要处理的事项，无数据时给出下一步入口。
 */
export function CompanyAiWorkflowsCard(): React.JSX.Element | null {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>()
  const { token, user } = useAuth()
  const isAdmin = user?.roleId === 1

  const [loading, setLoading] = useState(true)
  const [financeDesc, setFinanceDesc] = useState('')
  const [financePeriod, setFinancePeriod] = useState<string | null>(null)
  const [financeDue, setFinanceDue] = useState<string | null>(null)
  const [hrDesc, setHrDesc] = useState('')
  const [todoDesc, setTodoDesc] = useState('')

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      let clientsRes: unknown = null
      let financeReadFailed = false
      try {
        clientsRes = await fetchApi<unknown>('/api/fin-accounting/clients?limit=50')
      } catch {
        financeReadFailed = true
      }

      if (financeReadFailed) {
        setFinancePeriod(null)
        setFinanceDue(null)
        setFinanceDesc('暂时无法读取，进入页面查看')
      } else {
        const client = pickPrimaryFinanceClient(clientsRes)
        if (!client) {
          setFinancePeriod(null)
          setFinanceDue(null)
          setFinanceDesc('还没有客户档案，先建立公司和账套')
        } else {
          try {
            const wf = financeWorkflowView(
              await fetchApi<unknown>(`/api/fin-accounting/clients/${client.id}/ai-workflow`),
            )
            setFinancePeriod(wf.period)
            setFinanceDue(wf.dueDate)
            setFinanceDesc(
              wf.headline ||
                (wf.nextStepTitle ? `当前先做：${wf.nextStepTitle}` : '尚未设置账期'),
            )
          } catch {
            setFinancePeriod(null)
            setFinanceDue(null)
            setFinanceDesc('暂时无法读取，进入页面查看')
          }
        }
      }

      if (!isAdmin) {
        setHrDesc('考勤、请假、工资条、绩效、培训、报销统一入口')
        setTodoDesc('')
      } else {
        try {
          const hr = hrOverviewView(await fetchApi<unknown>('/api/hr-lifecycle/overview'))
          const alerts: string[] = []
          if (hr.expiredContracts > 0) alerts.push(`合同已过期 ${hr.expiredContracts} 份`)
          if (hr.expiringContracts > 0) alerts.push(`合同即将到期 ${hr.expiringContracts} 份`)
          if (hr.probationDue > 0) alerts.push(`试用期待转正 ${hr.probationDue} 人`)
          if (hr.hiringGap > 0) alerts.push(`招聘缺口 ${hr.hiringGap} 人`)
          setHrDesc(alerts.length > 0 ? alerts.join('；') : '暂无紧急人事事项')
        } catch {
          setHrDesc('暂时无法读取，进入页面查看')
        }
        try {
          const todo = workflowTodoSummaryView(
            await fetchApi<unknown>('/api/workflow-todos/summary'),
          )
          if (todo.open > 0) {
            const parts = [`当前有 ${todo.open} 项待处理流程待办`]
            if (todo.blocker > 0) parts.push(`其中阻断 ${todo.blocker} 项`)
            setTodoDesc(parts.join('，'))
          } else {
            setTodoDesc('暂无待处理流程待办')
          }
        } catch {
          setTodoDesc('暂时无法读取，进入页面查看')
        }
      }
    } finally {
      setLoading(false)
    }
  }, [token, isAdmin])

  useEffect(() => {
    if (!token) return
    void load()
  }, [token, isAdmin, load])

  const takeoverPrompt = useMemo(() => {
    if (loading) {
      return '请以我的公司 OPC 的总管身份，接手当前跨部门流程：按紧要程度说明今天先做什么、需要我准备什么或确认什么，并从对应的现有部门流程开始；涉及提交申报、扣款或对外发送前先征得我确认。'
    }
    const lines: string[] = ['公司当前真实进度：']
    const financeParts: string[] = []
    if (financePeriod) financeParts.push(`账期 ${financePeriod}`)
    if (financeDue) financeParts.push(`最近截止 ${financeDue}`)
    financeParts.push(financeDesc || '尚未设置账期')
    lines.push(`- 财务报税：${financeParts.join('；')}`)
    if (isAdmin) {
      lines.push(`- 人事全周期：${hrDesc || '暂未读取到数据'}`)
      lines.push(`- 流程待办：${todoDesc || '暂未读取到数据'}`)
    }
    lines.push(
      '',
      '请以我的公司 OPC 的总管身份，基于以上真实进度接手当前跨部门流程：按紧要程度说明今天先做什么、需要我准备什么或确认什么，并从对应的现有部门流程开始；涉及提交申报、扣款或对外发送前先征得我确认。',
    )
    return lines.join('\n')
  }, [financeDesc, financeDue, financePeriod, hrDesc, isAdmin, loading, todoDesc])

  const openAiTakeover = useCallback(() => {
    navigation.navigate('Chat', { autoSendPrompt: takeoverPrompt })
  }, [navigation, takeoverPrompt])

  if (!token) return null

  const muted = { color: tk.text.secondary }
  const faint = { color: tk.text.tertiary }

  return (
    <View style={[cardSurface(tk), styles.wrap]}>
      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={[styles.title, { color: tk.text.primary }]}>AI 公司流程总览</Text>
          <Text style={[styles.subtitle, muted]}>
            自动汇总当前最需要处理的跨部门事项。
          </Text>
        </View>
        <Tappable
          onPress={() => void load()}
          accessibilityRole="button"
          accessibilityLabel="刷新公司流程进度"
          style={[styles.refresh, { borderColor: tk.line.container }]}
        >
          <Text style={[styles.refreshText, muted]}>刷新</Text>
        </Tappable>
      </View>

      <Tappable
        onPress={() => navigation.navigate('FinanceAi')}
        accessibilityRole="button"
        accessibilityLabel="打开财务报税流程"
        style={[styles.row, { borderTopColor: tk.line.container }]}
      >
        <View style={styles.rowMain}>
          <View style={styles.rowHead}>
            <Text style={[styles.rowTitle, { color: tk.text.primary }]}>财务报税</Text>
            {financePeriod ? (
              <Text style={[styles.chip, faint]}>{financePeriod}</Text>
            ) : null}
          </View>
          <Text style={[styles.rowDesc, muted]} numberOfLines={3}>
            {loading ? '正在汇总最新进度…' : financeDesc}
          </Text>
          {financeDue ? (
            <Text style={[styles.meta, faint]}>最近截止 {financeDue}</Text>
          ) : null}
        </View>
        <Text style={[styles.arrow, faint]}>›</Text>
      </Tappable>

      <Tappable
        onPress={() =>
          isAdmin
            ? navigation.navigate('AdminConsole', { section: 'lifecycle' })
            : navigation.navigate('HrSelfService')
        }
        accessibilityRole="button"
        accessibilityLabel={isAdmin ? '打开人事全周期' : '打开我的事务'}
        style={[styles.row, { borderTopColor: tk.line.container }]}
      >
        <View style={styles.rowMain}>
          <Text style={[styles.rowTitle, { color: tk.text.primary }]}>人事全周期</Text>
          <Text style={[styles.rowDesc, muted]} numberOfLines={3}>
            {loading ? '正在汇总最新进度…' : hrDesc}
          </Text>
        </View>
        <Text style={[styles.arrow, faint]}>›</Text>
      </Tappable>

      <Tappable
        onPress={() => navigation.navigate('Workflows')}
        accessibilityRole="button"
        accessibilityLabel="打开工作流画布"
        style={[styles.row, { borderTopColor: tk.line.container }]}
      >
        <View style={styles.rowMain}>
          <Text style={[styles.rowTitle, { color: tk.text.primary }]}>自定义自动化</Text>
          <Text style={[styles.rowDesc, muted]} numberOfLines={2}>
            把重复工作串成自动化流程，也可让 AI 总管按角色分派待办与跟进。
          </Text>
          {isAdmin ? (
            <Text style={[styles.meta, muted]} numberOfLines={2}>
              {loading ? '正在汇总最新进度…' : todoDesc}
            </Text>
          ) : null}
        </View>
        <Text style={[styles.arrow, faint]}>›</Text>
      </Tappable>

      <Tappable
        onPress={openAiTakeover}
        accessibilityRole="button"
        accessibilityLabel="让 AI 总管接手当前流程"
        style={[styles.row, { borderTopColor: tk.line.container }]}
      >
        <View style={styles.rowMain}>
          <Text style={[styles.rowTitle, { color: tk.text.primary }]}>让 AI 总管接手</Text>
          <Text style={[styles.rowDesc, muted]} numberOfLines={2}>
            带上当前真实进度，按紧要程度直接开始处理；提交申报、扣款或外发前先向你确认。
          </Text>
        </View>
        <Text style={[styles.arrow, faint]}>›</Text>
      </Tappable>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: rnRadiusFor.card,
    paddingHorizontal: rnSpacing.md,
    paddingTop: rnSpacing.md,
    marginBottom: rnSpacing.md,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
    paddingBottom: rnSpacing.sm,
  },
  headText: { flex: 1 },
  title: {
    fontSize: rnType.strong.size,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  subtitle: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    marginTop: rnSpacing.xs,
  },
  refresh: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: rnRadiusFor.chip,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  refreshText: {
    fontSize: rnType.caption.size,
    fontWeight: FONT_WEIGHTS.medium,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: rnSpacing.sm,
  },
  rowMain: { flex: 1 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
  rowTitle: {
    fontSize: rnType.label.size,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  chip: {
    fontSize: rnType.caption.size,
    fontVariant: ['tabular-nums'],
  },
  rowDesc: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    marginTop: rnSpacing.xs,
  },
  meta: {
    fontSize: rnType.caption.size,
    marginTop: rnSpacing.xs,
  },
  arrow: {
    fontSize: rnType.strong.size,
  },
})