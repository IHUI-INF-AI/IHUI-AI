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
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useCallback, useEffect, useRef, useState } from 'react'
import { RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native'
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
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { statusBadgeClass, statusLabel } from './subagents-status'
import { rnSpacing } from '@ihui/design-tokens'

/** 轮询间隔(毫秒):只给未终态派单,终态不再打后端 */
const POLL_MS = 3000

function formatTime(iso: string | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes(),
  ).padStart(2, '0')}`
}

export function SubagentDispatchDetailScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>()
  const route = useRoute<RouteProp<RootStackParamList, 'SubagentDispatchDetail'>>()
  const { id } = route.params
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const [dispatch, setDispatch] = useState<SubagentDispatch | null>(null)
  const [messages, setMessages] = useState<SubagentDispatchMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const aliveRef = useRef(true)

  const bgClass = resolvedTheme === 'dark' ? 'bg-neutral-900' : 'bg-white'
  const cardClass =
    resolvedTheme === 'dark' ? 'border-neutral-700 bg-neutral-800' : 'border-gray-200 bg-white'
  const textPrimary = resolvedTheme === 'dark' ? 'text-white' : 'text-gray-900'
  const textSecondary = resolvedTheme === 'dark' ? 'text-neutral-400' : 'text-gray-500'
  const textTertiary = resolvedTheme === 'dark' ? 'text-neutral-500' : 'text-gray-400'

  const load = useCallback(
    async (silent = false) => {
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
        if (!silent) setError(e instanceof Error ? e.message : String(e))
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
        <View className="flex-1 items-center justify-center">
          <Text className={`text-sm ${textSecondary}`}>{t('common.loading')}</Text>
        </View>
      ) : error ? (
        <View className="flex-1 items-center justify-center px-8">
          <Text className={`mb-3 text-center text-sm ${textSecondary}`}>{error}</Text>
          <TouchableOpacity
            activeOpacity={0.6}
            className="rounded-lg bg-orange-500 px-4 py-2"
            onPress={() => void load()}
          >
            <Text className="text-sm font-medium text-white">{t('common.retry')}</Text>
          </TouchableOpacity>
        </View>
      ) : !dispatch ? (
        <View className="flex-1 items-center justify-center px-8">
          <Text className={`text-center text-sm ${textSecondary}`}>
            {t('subagents.detailNotFound')}
          </Text>
        </View>
      ) : (
        <ScrollView
          className="flex-1 px-4"
          contentContainerStyle={{ paddingBottom: rnSpacing['3xl'] }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {/* 状态 + 目标 */}
          <View className={`mt-3 rounded-xl border p-4 ${cardClass}`}>
            <View className="mb-2 flex-row items-center">
              <View className={`mr-2 rounded-full px-2 py-0.5 ${statusBadgeClass(status)}`}>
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
            <View className={`rounded-xl border p-4 ${cardClass}`}>
              <Text className={`text-xs ${textTertiary}`}>{t('subagents.detailNoMessages')}</Text>
            </View>
          ) : (
            messages.map((m) => (
              <View key={m.id} className={`mb-2 rounded-xl border p-3 ${cardClass}`}>
                <Text className={`mb-1 text-caption ${textTertiary}`}>
                  {m.fromAgent} → {m.toAgent} · {formatTime(m.timestamp)}
                </Text>
                <Text className={`text-sm leading-5 ${textPrimary}`}>{m.content}</Text>
              </View>
            ))
          )}

          {/* 取消 */}
          {canCancel ? (
            <TouchableOpacity
              activeOpacity={0.6}
              className={`mt-4 items-center rounded-xl border py-3 ${
                resolvedTheme === 'dark' ? 'border-red-800 bg-red-950' : 'border-red-200 bg-red-50'
              }`}
              disabled={cancelling}
              onPress={onCancel}
            >
              <Text className="text-sm font-medium text-red-600">
                {cancelling ? t('common.loading') : t('subagents.detailCancel')}
              </Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>
      )}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
