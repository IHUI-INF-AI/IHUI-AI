// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 派单详情屏(2026-12-07 立,补移动端断层)。
 *
 * 起因:RN 的 SubagentsScreen 只有概览/活跃派单/拓扑三 Tab,点不进单条派单看
 * 「这条到底跑成什么样、中间说了什么」;web 有 MasterDispatchInspector 全量详情,
 * 移动端却是黑盒。本屏补齐同一条链路的移动端入口:
 *   - 状态徽章(十态单源,`subagents-status.ts` 共用)
 *   - 目标 / 角色 / 发起时间 / 编号
 *   - 实况消息流(GET /subagents/:id/messages,非终态 3s 轮询,终态停止)
 *   - 取消(POST /subagents/:id/cancel,二次确认)
 *
 * 数据面与 web 同契约;失败一律可重试,不做"半成品假装完成"(加载失败给重试按钮)。
 */
import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import { BrandHero } from '@ihui/rn-app'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button, Refreshable } from '@ihui/ui-native'
import {
  cancelSubagentDispatch,
  getAllSubagentDispatches,
  getSubagentDispatchMessages,
  type SubagentDispatch,
  type SubagentDispatchMessage,
} from '@ihui/api-client/endpoints/subagents'
import { isDispatchTerminalStatus } from '@ihui/shared/subagents'
import { toFriendlyOr } from '@ihui/shared/utils'
import NavBar from '../components/NavBar'
import { appAlert } from '../components/BottomPops'
import { NavChrome } from '../components/NavChrome'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { statusBadgeClass, statusLabel } from './subagents-status'
import Loading from '../components/common/Loading'
import { rnSpacing, rnSpacingFor } from '@ihui/design-tokens'

/** 轮询间隔(毫秒):只给未终态派单,终态不再打后端 */
const POLL_MS = 3000

/* datetime-exempt: `M/D HH:mm` 是窄列时间戳,全年省略年份;出口模板只有 YYYY/MM/DD,硬套会把列撑破 */
function formatTime(iso: string | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes(),
  ).padStart(2, '0')}`
}

export function SubagentDispatchDetailScreen() {
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>()
  const route = useRoute<RouteProp<RootStackParamList, 'SubagentDispatchDetail'>>()
  // 深链 subagents/detail 不带 :id 参数时 route.params 为空;缺参不能直接解构崩掉整棵导航树,
  // 按「未找到该派单」空态呈现(2026-12-16 真机巡检实测)。
  const id = (route.params as { id?: string } | undefined)?.id ?? ''
  const { t } = useI18n()
  const [dispatch, setDispatch] = useState<SubagentDispatch | null>(null)
  const [messages, setMessages] = useState<SubagentDispatchMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const aliveRef = useRef(true)

  const bgClass = 'bg-background'
  const cardClass = 'bg-card'
  const textPrimary = 'text-foreground'
  const textSecondary = 'text-muted-foreground'
  const textTertiary = 'text-muted-foreground'

  const load = useCallback(
    async (silent = false) => {
      if (!id) {
        if (!silent) setError(null)
        setDispatch(null)
        setMessages([])
        setLoading(false)
        setRefreshing(false)
        return
      }
      if (!silent) setError(null)
      try {
        const [all, msg] = await Promise.all([
          getAllSubagentDispatches({ limit: 200 }),
          getSubagentDispatchMessages(id),
        ])
        if (!aliveRef.current) return
        setDispatch(all.dispatches.find((d) => d.id === id) ?? null)
        setMessages(msg.messages ?? [])
      } catch (e) {
        if (!aliveRef.current) return
        if (!silent) setError(errorMessageOr(e, String(e)))
      } finally {
        if (aliveRef.current) {
          setLoading(false)
          setRefreshing(false)
        }
      }
    },
    [id],
  )

  useEffect(() => {
    aliveRef.current = true
    void load()
    return () => {
      aliveRef.current = false
    }
  }, [load])

  // 自适应轮询:未终态才拉,终态自然停;卸载即清
  useEffect(() => {
    const status = dispatch?.status
    if (!status || isDispatchTerminalStatus(status)) return
    const timer = setInterval(() => void load(true), POLL_MS)
    return () => clearInterval(timer)
  }, [dispatch?.status, load])

  const onRefresh = useCallback(() => {
    setRefreshing(true)
    void load()
  }, [load])

  const onCancel = useCallback(() => {
    if (!dispatch) return
    appAlert(t('subagents.cancelTitle'), t('subagents.cancelBody', { goal: dispatch.goal }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.confirm'), style: 'destructive', onPress: () => void doCancel() },
    ])
    async function doCancel() {
      setCancelling(true)
      try {
        await cancelSubagentDispatch(id)
        await load(true)
      } catch (e) {
        appAlert(t('common.loadFailed'), toFriendlyOr(e, t('subagents.cancelFail')), [
          { text: t('common.ok') },
        ])
      } finally {
        if (aliveRef.current) setCancelling(false)
      }
    }
  }, [dispatch, id, load, t])

  const status = dispatch?.status ?? ''
  const canCancel = Boolean(dispatch) && !isDispatchTerminalStatus(status) && status !== 'paused'

  return (
    <View className={`flex-1 ${bgClass}`}>
      <NavChrome>
        <NavBar title={t('subagents.detailTitle')} onBack={() => navigation.goBack()} />
      </NavChrome>
      {loading ? (
        // 首屏骨架:派单详情是「状态卡 + 消息流」两段版式,骨架按卡档占位
        <Loading variant="skeleton" skeleton="card" skeletonCount={3} />
      ) : error ? (
        <View className="flex-1 items-center justify-center px-8">
          <Text className={`mb-3 text-center text-sm ${textSecondary}`}>{error}</Text>
          <Button variant="default" size="sm" onPress={() => void load()}>
            {t('common.retry')}
          </Button>
        </View>
      ) : !dispatch ? (
        <View className="flex-1 items-center justify-center px-8">
          <Text className={`text-center text-sm ${textSecondary}`}>
            {t('subagents.detailNotFound')}
          </Text>
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingTop: rnSpacingFor.pagePadTop,
            paddingHorizontal: rnSpacingFor.pagePadX,
            paddingBottom: rnSpacingFor.pageBottom,
          }}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <BrandHero
            colorScheme={resolvedTheme}
            eyebrow="IHUI AI"
            title={t('subagents.detailTitle')}
            style={{ marginBottom: rnSpacing.sm }}
          />

          {/* 状态 + 目标 */}
          <View className={`rounded-lg p-4 ${cardClass}`}>
            <View className="mb-2 flex-row items-center">
              <View className={`mr-2 rounded-md px-2 py-0.5 ${statusBadgeClass(status)}`}>
                <Text className="text-caption font-medium">{statusLabel(status, t)}</Text>
              </View>
              <Text className={`text-xs ${textTertiary}`}>
                {dispatch.agentRole ?? 'subagent'} · {formatTime(dispatch.createdAt)}
              </Text>
            </View>
            <Text className={`text-sm leading-5 ${textPrimary}`}>{dispatch.goal}</Text>
            <Text className={`mt-2 text-caption ${textTertiary}`}>
              {t('subagents.detailId')}: {id}
            </Text>
          </View>

          {/* 实况消息 */}
          <Text className={`mb-2 mt-4 text-xs font-medium ${textSecondary}`}>
            {t('subagents.detailMessages')}
          </Text>
          {messages.length === 0 ? (
            <View className={`rounded-lg p-4 ${cardClass}`}>
              <Text className={`text-xs ${textTertiary}`}>{t('subagents.detailNoMessages')}</Text>
            </View>
          ) : (
            messages.map((m) => (
              <View key={m.id} className={`mb-2 rounded-lg p-3 ${cardClass}`}>
                <Text className={`mb-1 text-caption ${textTertiary}`}>
                  {m.fromAgent} → {m.toAgent} · {formatTime(m.timestamp)}
                </Text>
                <Text className={`text-sm leading-5 ${textPrimary}`}>{m.content}</Text>
              </View>
            ))
          )}

          {/* 取消 */}
          {canCancel ? (
            <Button variant="destructive" className="mt-4" disabled={cancelling} onPress={onCancel}>
              {cancelling ? t('common.loading') : t('subagents.detailCancel')}
            </Button>
          ) : null}
        </ScrollView>
      )}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
