// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { listAutomations, type UserAutomation } from '@ihui/api-client'
import {
  getTokens,
  PageShell,
  WorkflowsScreen as SharedWorkflowsScreen,
  type WorkflowItem,
} from '@ihui/rn-app'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { toFriendlyOr } from '@ihui/shared/utils'
import { createDateFormatter } from '@ihui/shared/utils/date-format'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** 下次运行时间文本:无效/空值统一显示 "—"(§3 时间用 Intl.DateTimeFormat) */
function formatNextRun(value: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  // XUI-061:模块级 formatter 会在加载时冻结默认时区/语言;按调用时默认值创建。
  return createDateFormatter(undefined, 'default').format(d)
}

/**
 * 「工作流」wrapper:保留 hooks/API/导航/主题,展示文本在此算好后注入共享层
 * WorkflowsScreen(packages/app/src/features/workflows)。
 */
export function WorkflowsScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const [raw, setRaw] = useState<UserAutomation[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setRefreshing(true)
    setError('')
    try {
      const res = await listAutomations({ limit: 50 })
      setRaw(res.items)
    } catch (e) {
      setError(toFriendlyOr(e, t('workflows.loadFailed')))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const items = useMemo<WorkflowItem[]>(
    () =>
      raw.map((a) => ({
        id: a.id,
        name: a.name,
        status: a.status === 'active' ? 'active' : 'paused',
        statusText: a.status === 'active' ? t('automations.active') : t('automations.paused'),
        scheduleText:
          a.scheduleType === 'recurring'
            ? t('automations.scheduleRecurring')
            : t('automations.scheduleOnce'),
        nextRunText: formatNextRun(a.nextRunAt),
        lastResultText: a.lastResult?.summary ?? '',
      })),
    [raw, t],
  )

  const handleOpen = useCallback(
    (id: string) => {
      navigation.navigate('Automations', { id })
    },
    [navigation],
  )

  return (
    // 2026-12-10 真机:RootStack 全局 headerShown:false,共享屏不画页头 => 进去出不来。包 PageShell。
    <PageShell
      embedded
      style={{ flex: 1 }}
      title={t('workflows.title')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <SharedWorkflowsScreen
        t={t}
        tk={getTokens(resolvedTheme)}
        items={items}
        loading={loading}
        refreshing={refreshing}
        error={error}
        onOpen={handleOpen}
        onRefresh={load}
        onRetry={load}
      />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
