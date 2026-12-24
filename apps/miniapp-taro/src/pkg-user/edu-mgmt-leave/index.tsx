// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 教师请假审批(小程序壳)—— 与 RN `EduLeaveScreen` 共用
 * `packages/app/src/features/edu/EduLeaveScreen.tsx` 的筛选/通过/驳回/删除渲染,
 * 本页只保留取数、写动作与平台提示。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import {
  eduLeaveApprove,
  eduLeaveDelete,
  eduLeaveList,
} from '@ihui/api-client'
import {
  EduLeaveScreen,
  type EduLeaveItem,
} from '@ihui/rn-app/features/edu/EduLeaveScreen'
import { useI18n } from '@/i18n'
import ThemeRoot from '@/components/ThemeRoot'
import { useTheme } from '@/rn-compat/theme'
import { onToast } from '@/host/on-toast'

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

export default function EduLeavePage() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const [items, setItems] = useState<EduLeaveItem[]>([])
  const [filter, setFilter] = useState<'pending' | 'all'>('pending')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const firstShowRef = useRef(true)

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

  useDidShow(() => {
    // 首次展示由 useEffect 取数;从审批详情/其他页返回时再刷新一次
    if (firstShowRef.current) {
      firstShowRef.current = false
      return
    }
    void load()
  })

  const onApprove = useCallback(
    async (id: string, status: 'approved' | 'rejected') => {
      const res = await eduLeaveApprove(id, { status })
      if (!res.success) {
        onToast(res.error || t('eduAttendance.leaveOpFailed'), { kind: 'error' })
        return
      }
      onToast(status === 'approved' ? t('eduAttendance.leaveApprove') : t('eduAttendance.leaveReject'), {
        kind: 'success',
      })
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
      void (async () => {
        const confirm = await Taro.showModal({
          title: t('eduAttendance.leaveTitle'),
          content: t('eduAttendance.leaveDeleteConfirm'),
          showCancel: true,
          cancelText: t('common.cancel'),
          confirmText: t('eduAttendance.leaveDelete'),
        })
        if (!confirm.confirm) return
        const res = await eduLeaveDelete(id)
        if (!res.success) {
          onToast(res.error || t('eduAttendance.leaveOpFailed'), { kind: 'error' })
          return
        }
        setItems((prev) => prev.filter((it) => it.id !== id))
        onToast(t('eduAttendance.leaveDelete'), { kind: 'success' })
      })()
    },
    [t],
  )

  return (
    <ThemeRoot>
      <View style={{ flex: 1 }}>
        <EduLeaveScreen
          t={t}
          items={items}
          loading={loading}
          error={error}
          filter={filter}
          onFilterChange={setFilter}
          onApprove={(id, status) => void onApprove(id, status)}
          onDelete={onDelete}
          onBack={() => Taro.navigateBack()}
          onRetry={() => void load()}
          colorScheme={resolvedTheme}
        />
      </View>
    </ThemeRoot>
  )
}
