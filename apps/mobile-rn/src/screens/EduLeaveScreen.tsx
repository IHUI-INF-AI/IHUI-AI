// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { View } from 'react-native'
import { eduLeaveApprove, eduLeaveDelete, eduLeaveList } from '@ihui/api-client'
import { EduLeaveScreen as SharedEduLeaveScreen, type EduLeaveItem } from '@ihui/rn-app'
import { appAlert } from '../components/BottomPops'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface LeaveRow {
  id: string
  studentId: string
  classId: string
  leaveType: string
  startDate: string
  endDate: string
  reason: string
  status: string
}

function toItem(row: LeaveRow): EduLeaveItem {
  return {
    id: row.id,
    studentName: row.studentId,
    className: row.classId,
    leaveType: row.leaveType,
    startDate: row.startDate,
    endDate: row.endDate,
    reason: row.reason,
    status: row.status,
  }
}

/** 教师请假审批(RN 壳)—— 对齐 web attendance「请假」Tab 的列表/通过/驳回/删除 */
export default function EduLeaveScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const [items, setItems] = useState<EduLeaveItem[]>([])
  const [filter, setFilter] = useState<'pending' | 'all'>('pending')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const res = await eduLeaveList<{ list: LeaveRow[] }>({
      status: filter === 'pending' ? 'pending' : undefined,
      page: 1,
      pageSize: 100,
    })
    if (!res.success) {
      setError(res.error || t('eduAttendance.leaveLoadFailed'))
      setItems([])
      setLoading(false)
      return
    }
    setItems((res.data.list ?? []).map(toItem))
    setLoading(false)
  }, [filter, t])

  useEffect(() => {
    void load()
  }, [load])

  const onApprove = useCallback(
    async (id: string, status: 'approved' | 'rejected') => {
      const res = await eduLeaveApprove(id, { status })
      if (!res.success) {
        appAlert(t('home.pubTip'), res.error || t('eduAttendance.leaveOpFailed'))
        return
      }
      setItems((prev) =>
        filter === 'pending'
          ? prev.filter((it) => it.id !== id)
          : prev.map((it) => (it.id === id ? { ...it, status } : it)),
      )
    },
    [filter, t],
  )

  const onDelete = useCallback(
    (id: string) => {
      appAlert(t('eduAttendance.leaveTitle'), t('eduAttendance.leaveDeleteConfirm'), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('eduAttendance.leaveDelete'),
          style: 'destructive',
          onPress: () => {
            void (async () => {
              const res = await eduLeaveDelete(id)
              if (!res.success) {
                appAlert(t('home.pubTip'), res.error || t('eduAttendance.leaveOpFailed'))
                return
              }
              setItems((prev) => prev.filter((it) => it.id !== id))
            })()
          },
        },
      ])
    },
    [t],
  )

  return (
    <View style={{ flex: 1 }}>
      <SharedEduLeaveScreen
        t={t}
        items={items}
        loading={loading}
        error={error}
        filter={filter}
        onFilterChange={setFilter}
        onApprove={(id, status) => void onApprove(id, status)}
        onDelete={onDelete}
        onBack={() => navigation.goBack()}
        onRetry={() => void load()}
        askAiLabel="问 AI"
        onAskAi={() =>
          navigation.navigate('Chat', {
            autoSendPrompt: '请假审批列表里没有记录，帮我看看怎么发起请假或怎么审批。',
          })
        }
        colorScheme={resolvedTheme}
      />
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
