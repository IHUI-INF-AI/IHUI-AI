// © 2026 IHUI AI (智汇AI) · 版权所有者: 李
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import {} from 'react-native'
import { appAlert } from '../components/BottomPops'
import { getAigcTasks, setAigcCover, type AigcTask } from '@ihui/api-client'
import { apiFailureToText } from '@ihui/shared/utils'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  AigcCoverScreen as SharedAigcCoverScreen,
  type AigcCoverFilter,
  type AigcCoverOption,
} from '@ihui/rn-app'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

type AigcCoverRouteParamList = {
  AigcCover: { id: string; title: string } | undefined
}
type Nav = NativeStackNavigationProp<RootStackParamList>
type Route = RouteProp<AigcCoverRouteParamList, 'AigcCover'>

interface AigcCoverResult {
  url?: string
  label?: string
  source?: 'work' | 'ai'
}

function readResult(raw: unknown): AigcCoverResult {
  if (typeof raw !== 'object' || raw === null) return {}
  const r = raw as Record<string, unknown>
  const url = typeof r.url === 'string' ? r.url : undefined
  const label = typeof r.label === 'string' ? r.label : undefined
  const source = r.source === 'work' || r.source === 'ai' ? r.source : undefined
  return { url, label, source }
}

function mapTaskToCover(task: AigcTask, tr: (key: string) => string): AigcCoverOption | null {
  const r = readResult(task.result)
  if (!r.url) return null
  return {
    id: task.taskId,
    url: r.url,
    source: r.source || 'work',
    label: r.label || tr('aigcCover.labelDefault'),
  }
}

export default function AigcCoverScreen() {
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<Nav>()
  const route = useRoute<Route>()
  const { t } = useI18n()
  const workTitle = (route.params?.title as string) ?? t('aigcCover.workTitleDefault')
  const workId = route.params?.id
  const [covers, setCovers] = useState<AigcCoverOption[]>([])
  const [selectedId, setSelectedId] = useState<string>('')
  const [filter, setFilter] = useState<AigcCoverFilter>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const reload = () => setReloadKey((key) => key + 1)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await getAigcTasks({ page: 1, pageSize: 20 })
        if (cancelled) return
        if (res.success) {
          const mapped = res.data.list
            .map((task) => mapTaskToCover(task, t))
            .filter((c): c is AigcCoverOption => c !== null)
          setCovers(mapped)
        } else {
          setError(apiFailureToText(res, t('aigcCover.loadFailed')))
        }
      } catch {
        if (!cancelled) setError(t('aigcCover.loadFailed'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [t, reloadKey])

  // 选中封面后写回作品任务；失败如实提示，不弹假「已应用」。
  const onConfirm = async (selected: AigcCoverOption) => {
    if (!workId) {
      appAlert(t('aigcCover.title'), t('aigcCover.saveFailed'))
      return
    }
    try {
      const res = await setAigcCover(workId, selected.url)
      if (!res.success) {
        appAlert(t('aigcCover.title'), apiFailureToText(res, t('aigcCover.saveFailed')))
        return
      }
      appAlert(t('aigcCover.title'), t('aigcCover.saved'), [
        { text: t('common.ok'), onPress: () => navigation.goBack() },
      ])
    } catch {
      appAlert(t('aigcCover.title'), t('aigcCover.saveFailed'))
    }
  }

  const onGenerateAi = () => {
    appAlert(t('aigcCover.aiGen.title'), t('aigcCover.aiGen.message'), [
      { text: t('common.gotIt') },
    ])
  }

  return (
    <SharedAigcCoverScreen
      t={t}
      workTitle={workTitle}
      covers={covers}
      selectedId={selectedId}
      filter={filter}
      loading={loading}
      error={error}
      onSelectCover={setSelectedId}
      onFilterChange={setFilter}
      onConfirm={onConfirm}
      onGenerateAi={onGenerateAi}
      onBack={() => navigation.goBack()}
      onRetry={reload}
      colorScheme={resolvedTheme}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
