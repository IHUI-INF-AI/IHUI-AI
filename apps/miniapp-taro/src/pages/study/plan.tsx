// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 对齐目标(RN 共享屏): packages/app/src/features/study-plan/StudyPlanScreen.tsx
//
// 薄壳:列表卡片、新增计划底栏与新增表单弹层全部由共享 StudyPlanScreen 承载;
// 本端只保留平台职责:① 取数 GET /study/plan + 新建 POST;② AI 操控通道 useUiField 登记;③ 轻提示。
import { useI18n } from '@/i18n'
import { useDidShow } from '@tarojs/taro'
import { useState, useCallback } from 'react'
import { useUiField } from '@/lib/ui-field-registry'
import { getStudyPlan, post } from '@/api'
import { useAuthReadyGate } from '@/hooks/use-auth-ready-gate'
import ThemeRoot from '@/components/ThemeRoot'
import { StudyPlanScreen } from '@ihui/rn-app/features/study-plan/StudyPlanScreen'
import { useAppTheme } from '@/lib/theme'
import { deadlineOf, statusOf, type PlanItem } from './plan-card'
import { onToast } from '@/host/on-toast'

export default function StudyPlan() {
  const { t } = useI18n()
  const { resolved } = useAppTheme()
  const gate = useAuthReadyGate()
  const [list, setList] = useState<PlanItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newTarget, setNewTarget] = useState('30')
  const [saving, setSaving] = useState(false)
  // AI 操控通道(2026-09-21):新增计划弹层的两个输入框,只在弹层展开时登记(收起即摘除,
  // 旧 id 如实失败),避免快照里出现界面上看不见的控件。
  useUiField(
    showAdd
      ? {
          kind: 'input',
          label: t('study.publish.titlePlaceholder'),
          maxLength: 50,
          readValue: () => newTitle,
          setValue: setNewTitle,
        }
      : null,
  )
  useUiField(
    showAdd
      ? {
          kind: 'number',
          label: t('study.planPage.target', { n: 30 }),
          inputType: 'number',
          readValue: () => newTarget,
          setValue: setNewTarget,
        }
      : null,
  )

  const load = useCallback(async () => {
    try {
      const res = (await getStudyPlan()) as { list?: PlanItem[] }
      setList(res.list || [])
    } catch {
      onToast(t('common.failed'), { kind: 'error' })
    } finally {
      setLoading(false)
    }
  }, [t])

  const onAdd = useCallback(() => {
    setNewTitle('')
    setNewTarget('30')
    setShowAdd(true)
  }, [])

  const submitAdd = useCallback(async () => {
    const title = newTitle.trim()
    if (!title) {
      onToast(t('study.publish.enterTitle'), { kind: 'info' })
      return
    }
    const target = Number(newTarget) || 30
    setSaving(true)
    try {
      await post('/study/plan', { title, target })
      setShowAdd(false)
      onToast(t('common.success'), { kind: 'success' })
      setLoading(true)
      await load()
    } catch {
      onToast(t('study.planPage.addFailed'), { kind: 'error' })
    } finally {
      setSaving(false)
    }
  }, [newTitle, newTarget, load, t])

  // G-933 冷启动抢跑门控:GET /api/study/plan 由 `miniapp-compat-routes.ts:2397`
  // 的 inline checkAuth 守 ⇒ 需鉴权。新增计划的 POST /api/study/plan 是用户动作,不经这一道门。
  useDidShow(() => {
    gate.waitUntilReady(load)
  })

  return (
    <ThemeRoot>
      <StudyPlanScreen
        t={t}
        items={list.map((p) => ({
          id: p.id,
          title: p.title,
          courseName: t('study.planPage.target', { n: p.target }),
          totalLessons: 0,
          completedLessons: 0,
          progress: p.progress,
          status: statusOf(p),
          deadline: deadlineOf(p),
          dailyCompletedLabel: t('study.planPage.completed', { n: p.minutes ?? 0 }),
        }))}
        loading={loading}
        refreshing={false}
        error=""
        onRefresh={load}
        onPressItem={() => undefined}
        onBack={() => undefined}
        colorScheme={resolved}
        onToast={onToast}
        cardVariant="daily"
        footerAction={{
          label: t('study.planPage.add'),
          onPress: onAdd,
        }}
        addPlanModal={{
          visible: showAdd,
          title: t('study.planPage.add'),
          titlePlaceholder: t('study.publish.titlePlaceholder'),
          titleValue: newTitle,
          onTitleChange: setNewTitle,
          targetPlaceholder: t('study.planPage.target', { n: 30 }),
          targetValue: newTarget,
          onTargetChange: setNewTarget,
          cancelLabel: t('common.cancel'),
          confirmLabel: t('common.confirm'),
          saving,
          onCancel: () => setShowAdd(false),
          onConfirm: submitAdd,
        }}
      />
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
