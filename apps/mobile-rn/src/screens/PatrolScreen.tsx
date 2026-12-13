// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 主动巡逻 Agent 屏(mobile-rn 宿主壳)。
 *
 * 平台说明:
 * - 展示层由 @ihui/rn-app 的共享 PatrolScreen 同源渲染(RN 与 Web 共用一份),本文件只做宿主职责:
 *   数据编排(listPatrolTasks / create / update / delete / runNow / listPatrolRuns)、NavBar、
 *   危险动作二次确认(appAlert)、/chat 深链。
 * - 共享屏内部已对每个动作 try/catch 并落行内错误文案,故这里只要把失败往上抛,不重复弹窗。
 * - 端点内部已 assertOk 收敛:成功直接返回载荷、失败抛 Error ⇒ 一律 try/catch 取 e.message。
 * - 样式与暗色适配由共享屏用设计令牌统一渲染,宿主只负责页面底色。
 */
import {
  PatrolScreen as SharedPatrolScreen,
  type PatrolFormValues,
  type PatrolRunView,
  type PatrolTaskView,
} from '@ihui/rn-app/features/patrol/PatrolScreen'
import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import {
  createPatrolTask,
  deletePatrolTask,
  listPatrolRuns,
  listPatrolTasks,
  runPatrolTaskNow,
  updatePatrolTask,
  type PatrolRun,
  type PatrolStatus,
  type PatrolTask,
} from '@ihui/api-client/endpoints/patrol'
import { appAlert } from '../components/BottomPops'
import NavBar from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { toFriendlyOr } from '@ihui/shared/utils'

type NavLike = { navigate: (name: string, params?: object) => void }

export function PatrolScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavLike>()

  const [tasks, setTasks] = useState<PatrolTask[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      const data = await listPatrolTasks({ limit: 100 })
      setTasks(data.items ?? [])
    } catch (e) {
      setError(toFriendlyOr(e, t('patrol.toast.loadFailed')))
      setTasks([])
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const onSave = useCallback(
    async (values: PatrolFormValues, id?: string) => {
      if (id) {
        await updatePatrolTask(id, {
          name: values.name,
          patrolType: values.patrolType,
          target: values.target || null,
          prompt: values.prompt || null,
          rrule: values.rrule,
        })
      } else {
        await createPatrolTask({
          name: values.name,
          patrolType: values.patrolType,
          rrule: values.rrule,
          ...(values.target ? { target: values.target } : {}),
          ...(values.prompt ? { prompt: values.prompt } : {}),
        })
      }
      await load()
    },
    [load],
  )

  const onRunNow = useCallback(
    async (id: string) => {
      await runPatrolTaskNow(id)
      await load()
    },
    [load],
  )

  const onToggleStatus = useCallback(
    async (id: string, next: PatrolStatus) => {
      await updatePatrolTask(id, { status: next })
      await load()
    },
    [load],
  )

  const onDelete = useCallback(
    async (id: string) => {
      await deletePatrolTask(id)
      await load()
    },
    [load],
  )

  const onLoadRuns = useCallback(async (id: string): Promise<PatrolRunView[]> => {
    const data = await listPatrolRuns(id, { limit: 20 })
    return (data.items ?? []).map((run: PatrolRun) => ({
      id: run.id,
      status: run.status,
      summary: run.summary,
      conversationId: run.conversationId,
      createdAt: run.createdAt,
    }))
  }, [])

  const onConfirm = useCallback(
    (options: { title: string; message: string; destructive?: boolean }) =>
      new Promise<boolean>((resolve) => {
        appAlert(options.title, options.message, [
          { text: t('common.cancel'), style: 'cancel', onPress: () => resolve(false) },
          {
            text: options.destructive ? t('common.delete') : t('common.confirm'),
            style: options.destructive ? 'destructive' : 'default',
            onPress: () => resolve(true),
          },
        ])
      }),
    [t],
  )

  const views: PatrolTaskView[] = tasks.map((task) => ({
    id: task.id,
    name: task.name,
    patrolType: task.patrolType,
    target: task.target,
    prompt: task.prompt,
    rrule: task.rrule,
    status: task.status,
    nextRunAt: task.nextRunAt,
    lastResult: task.lastResult,
  }))

  return (
    <View className={`flex-1 ${resolvedTheme === 'dark' ? 'bg-neutral-950' : 'bg-neutral-50'}`}>
      <NavChrome>
        <NavBar title={t('patrol.title')} subtitle={t('patrol.subtitle')} />
      </NavChrome>
      <SharedPatrolScreen
        t={t}
        colorScheme={resolvedTheme}
        tasks={views}
        loading={loading}
        error={error}
        onRefresh={async () => {
          await load()
        }}
        onSave={onSave}
        onRunNow={onRunNow}
        onToggleStatus={onToggleStatus}
        onDelete={onDelete}
        onLoadRuns={onLoadRuns}
        onOpenConversation={(conversationId) => {
          navigation.navigate('Chat', { conversationId })
        }}
        onConfirm={onConfirm}
      />
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
