// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// G1 跨设备互联用户面「设备管理」屏(2026-10-30 立)。
//
// 契约单源 @ihui/api-client 用户令牌面(packages/api-client/src/endpoints/devices.ts):
//  - listDevices()      → ApiResult<DeviceRow[]>      GET  /api/devices
//  - revokeDevice(id)   → DELETE /api/devices/:id     置 revoked_at
//  - issuePairCode()    → POST /api/devices/pair-code 6 位码,TTL 5 分钟、单次使用
//  - delegateSession(sessionId, deviceId) → POST /api/chat/sessions/:id/delegate(离线允许入队)
//  - getDeviceTasks(id) → GET /api/devices/:id/tasks  该设备的待办/历史任务
// 会话数据源复用移动端既有 listConversations(与 ChatScreen/HomeScreen 同一接口)。
// 屏体形态对齐 ApiKeysScreen:自包含 RN 组件 + tokens 样式表,不依赖共享层插槽。
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  Check,
  ChevronRight,
  ClipboardList,
  KeyRound,
  MonitorSmartphone,
  RotateCcw,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react-native'
import {
  cancelDeviceTask,
  decideDeviceTaskApproval,
  delegateSession,
  getDeviceTaskApproval,
  getDeviceTasks,
  issuePairCode,
  listConversations,
  listDevices,
  retryDeviceTask,
  revokeDevice,
  type ConversationDetail,
  type DeviceRow,
  type DeviceTaskRow,
} from '@ihui/api-client'
import {
  FONT_WEIGHTS,
  RN_FONT_FAMILIES,
  rnRadius,
  rnSpacing,
  rnType,
  rnControlHeight,
} from '@ihui/design-tokens'
import type { DeviceTaskExecutionPayload, DeviceTaskFileDiff } from '@ihui/types'
import { tokens } from '../theme/active-tokens'
import { NavBar } from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import { appAlert } from '../components/BottomPops'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** ISO → 本地可读时间;无效值回 '—'(与 ApiKeysScreen 的 fmt 同口径) */
function fmt(iso: string | null | undefined, locale: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

/** 剩余秒 → mm:ss(配对码倒计时展示) */
function mmss(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/** 任务状态 → i18n 键(键组织对齐 devices.status.*,与 notificationList.type.* 同型) */
const TASK_STATUS_KEY: Record<DeviceTaskRow['status'], string> = {
  queued: 'devices.statusQueued',
  claimed: 'devices.statusClaimed',
  running: 'devices.statusRunning',
  completed: 'devices.statusCompleted',
  failed: 'devices.statusFailed',
  expired: 'devices.statusExpired',
}

export default function DevicesScreen() {
  const { t, locale } = useI18n()
  const navigation = useNavigation<NavigationProp>()

  // —— 设备列表 ——
  const [devices, setDevices] = useState<DeviceRow[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [revoking, setRevoking] = useState<string | null>(null)

  // —— 配对码(TTL 5 分钟,前端只做剩余倒计时展示,过期即清回可重新生成) ——
  const [pair, setPair] = useState<{ code: string; expiresAt: number } | null>(null)
  const [pairRemaining, setPairRemaining] = useState(0)
  const [pairing, setPairing] = useState(false)
  const [pairError, setPairError] = useState<string | null>(null)

  // —— 委派会话(选中设备 → 拉会话列表 → 逐条委派) ——
  const [delegateFor, setDelegateFor] = useState<string | null>(null)
  const [conversations, setConversations] = useState<ConversationDetail[]>([])
  const [convLoading, setConvLoading] = useState(false)
  const [delegating, setDelegating] = useState<string | null>(null)
  // G2:委派指令(留空 = 服务端取该会话最后一条 user 消息)
  const [delegatePrompt, setDelegatePrompt] = useState('')
  const [promptFocused, setPromptFocused] = useState(false)
  // G4:改动先审(执行端跑完把文件级 diff 推上来,逐文件收下/回退)
  const [reviewDiff, setReviewDiff] = useState(false)
  /** 正在审阅的改动(taskId + 文件表 + 勾选集合 + 展开的 patch) */
  const [review, setReview] = useState<{
    taskId: string
    files: DeviceTaskFileDiff[]
    truncated: boolean
    selected: Record<string, boolean>
    expanded: string | null
  } | null>(null)
  // XUI-069:同一屏的三条异步链路共用一个请求序号,后到的旧响应一律丢弃。
  const reqSeqRef = useRef(0)

  // —— 任务状态(按设备展开) ——
  const [tasksFor, setTasksFor] = useState<string | null>(null)
  const [tasks, setTasks] = useState<DeviceTaskRow[]>([])
  const [tasksLoading, setTasksLoading] = useState(false)
  const [tasksError, setTasksError] = useState<string | null>(null)
  const [taskBusy, setTaskBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    const seq = (reqSeqRef.current += 1)
    setLoading(true)
    setLoadError(null)
    try {
      const res = await listDevices()
      if (seq !== reqSeqRef.current) return
      if (!res.success) setLoadError(res.error || t('devices.loadFailed'))
      else setDevices(res.data ?? [])
    } catch {
      if (seq !== reqSeqRef.current) return
      setLoadError(t('devices.loadFailed'))
    } finally {
      if (seq === reqSeqRef.current) setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  // 配对码倒计时:每秒重算剩余;归零后保留码值但标记过期,由用户重新签发
  useEffect(() => {
    if (!pair) return
    const tick = () =>
      setPairRemaining(Math.max(0, Math.round((pair.expiresAt - Date.now()) / 1000)))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [pair])

  const onPair = async () => {
    setPairing(true)
    setPairError(null)
    try {
      const res = await issuePairCode()
      if (!res.success || !res.data) {
        setPairError(res.error || t('devices.pairFailed'))
        return
      }
      const expiresAt = new Date(res.data.expires_at).getTime()
      setPair({ code: res.data.code, expiresAt })
    } catch {
      setPairError(t('devices.pairFailed'))
    } finally {
      setPairing(false)
    }
  }

  const onRevoke = (device: DeviceRow) => {
    appAlert(
      t('settings.devices.revokeConfirmTitle'),
      t('devices.revokeConfirm', { name: device.name }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('devices.revoke'),
          style: 'destructive',
          onPress: () => {
            setRevoking(device.id)
            void (async () => {
              try {
                const res = await revokeDevice(device.id)
                if (!res.success)
                  appAlert(t('common.error'), res.error || t('devices.revokeFailed'))
                else void load()
              } catch {
                appAlert(t('common.error'), t('devices.revokeFailed'))
              } finally {
                setRevoking(null)
              }
            })()
          },
        },
      ],
    )
  }

  const toggleDelegate = async (deviceId: string) => {
    if (delegateFor === deviceId) {
      setDelegateFor(null)
      return
    }
    const seq = (reqSeqRef.current += 1)
    setDelegateFor(deviceId)
    setConversations([])
    setConvLoading(true)
    try {
      const res = await listConversations({ page: 1, pageSize: 50 })
      if (seq !== reqSeqRef.current) return
      setConversations(res.success ? (res.data?.conversations ?? []) : [])
    } catch {
      if (seq !== reqSeqRef.current) return
      setConversations([])
    } finally {
      if (seq === reqSeqRef.current) setConvLoading(false)
    }
  }

  const onDelegate = async (conversationId: string, deviceId: string, deviceName: string) => {
    setDelegating(conversationId)
    try {
      // 载荷永远显式:mode 决定执行端是"只出方案"还是"真改文件";
      // reviewDiff 只对 execute 生效(plan 的审批位留给批方案)。
      const payload: Partial<DeviceTaskExecutionPayload> = {
        mode: 'execute',
        ...(delegatePrompt.trim() ? { prompt: delegatePrompt.trim() } : {}),
        ...(reviewDiff ? { reviewDiff: true } : {}),
      }
      const res = await delegateSession(conversationId, deviceId, payload)
      if (!res.success) {
        appAlert(t('common.error'), res.error || t('devices.delegateFailed'))
        return
      }
      setDelegateFor(null)
      setDelegatePrompt('')
      appAlert(t('devices.delegateDoneTitle'), t('devices.delegateDone', { name: deviceName }))
    } catch {
      appAlert(t('common.error'), t('devices.delegateFailed'))
    } finally {
      setDelegating(null)
    }
  }

  /** G2:取消/重排任务。取消只对 queued/claimed/running 生效,重排只对 failed/expired 生效(服务端把关)。 */
  const onTaskAction = async (taskId: string, action: 'cancel' | 'retry') => {
    const deviceId = tasksFor
    if (!deviceId) return
    setTaskBusy(taskId)
    try {
      const res =
        action === 'cancel' ? await cancelDeviceTask(taskId) : await retryDeviceTask(taskId)
      if (!res.success) {
        appAlert(t('common.error'), res.error || t('devices.tasksFailed'))
        return
      }
      const refreshed = await getDeviceTasks(deviceId)
      if (refreshed.success) setTasks(refreshed.data ?? [])
    } catch {
      appAlert(t('common.error'), t('devices.tasksFailed'))
    } finally {
      setTaskBusy(null)
    }
  }

  /**
   * 审批(G3 plan / G4 diff)。
   * 不传 decision = 先看:plan 弹正文;diff 展开文件表(默认全勾)。
   * 传 decision = 真的收下/退回;diff 的「收下选中」把勾选清单一起交服务端,
   * 未勾选且可回退的文件由执行端回退。
   */
  const onApproval = async (
    task: DeviceTaskRow,
    decision?: 'approved' | 'rejected',
    acceptedPaths?: string[],
  ) => {
    const deviceId = tasksFor
    if (!deviceId) return
    setTaskBusy(task.id)
    try {
      if (!decision) {
        const res = await getDeviceTaskApproval(task.id)
        if (!res.success) {
          appAlert(t('common.error'), res.error || t('devices.tasksFailed'))
          return
        }
        const request = res.data?.request
        if (request?.kind === 'diff' && request.diff) {
          const files = request.diff.files
          setReview({
            taskId: task.id,
            files,
            truncated: request.diff.truncated,
            selected: Object.fromEntries(files.map((f) => [f.path, true])) as Record<
              string,
              boolean
            >,
            expanded: null,
          })
          return
        }
        const plan = res.data?.plan ?? task.approvalRequest?.preview ?? t('devices.approvalEmpty')
        appAlert(t('devices.approvalTitle'), plan)
        return
      }
      const res = await decideDeviceTaskApproval(task.id, decision, acceptedPaths)
      if (!res.success) {
        appAlert(t('common.error'), res.error || t('devices.tasksFailed'))
        return
      }
      setReview(null)
      const refreshed = await getDeviceTasks(deviceId)
      if (refreshed.success) setTasks(refreshed.data ?? [])
    } catch {
      appAlert(t('common.error'), t('devices.tasksFailed'))
    } finally {
      setTaskBusy(null)
    }
  }

  const toggleTasks = async (deviceId: string) => {
    if (tasksFor === deviceId) {
      setTasksFor(null)
      return
    }
    const seq = (reqSeqRef.current += 1)
    setTasksFor(deviceId)
    setTasks([])
    setTasksError(null)
    setTasksLoading(true)
    try {
      const res = await getDeviceTasks(deviceId)
      if (seq !== reqSeqRef.current) return
      if (!res.success) setTasksError(res.error || t('devices.tasksFailed'))
      else setTasks(res.data ?? [])
    } catch {
      if (seq !== reqSeqRef.current) return
      setTasksError(t('devices.tasksFailed'))
    } finally {
      if (seq === reqSeqRef.current) setTasksLoading(false)
    }
  }

  const styles = makeStyles()
  const pairExpired = pair !== null && pairRemaining <= 0

  return (
    <View style={styles.container}>
      <NavChrome>
        <NavBar title={t('devices.title')} onBack={() => navigation.goBack()} />
      </NavChrome>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {/* 远程控制入口(2026-12-05)：手机接管同账号在线电脑的实时画面 */}
        <TouchableOpacity
          activeOpacity={0.6}
          style={styles.remoteEntry}
          onPress={() => navigation.navigate('Remote')}
          accessibilityLabel="远程控制电脑"
        >
          <MonitorSmartphone size={18} color={tokens.text.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>远程控制电脑</Text>
            <Text style={styles.muted}>接管同账号在线的电脑，手势、缩放、软键盘都能用</Text>
          </View>
          <ChevronRight size={16} color={tokens.text.secondary} />
        </TouchableOpacity>
        {/* 配对码卡片:大字展示 6 位码 + 剩余有效期(过期后提示重新生成) */}
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <KeyRound size={16} color={tokens.text.secondary} />
            <Text style={styles.cardTitle}>{t('devices.pairTitle')}</Text>
          </View>
          <Text style={styles.muted}>{t('devices.pairHint')}</Text>
          {pair ? (
            <View style={styles.pairBox}>
              <Text style={[styles.pairCode, pairExpired && styles.pairCodeExpired]}>
                {pair.code}
              </Text>
              <Text style={styles.meta}>
                {pairExpired
                  ? t('devices.pairExpired')
                  : t('devices.pairExpiresIn', { time: mmss(pairRemaining) })}
              </Text>
            </View>
          ) : null}
          {pairError ? <Text style={styles.error}>{pairError}</Text> : null}
          <TouchableOpacity
            style={[styles.button, pairing && styles.disabled]}
            onPress={() => void onPair()}
            disabled={pairing}
            activeOpacity={0.6}
          >
            {pairing ? (
              <ActivityIndicator color={tokens.brand.ctaForeground} />
            ) : (
              <Text style={styles.buttonText}>
                {pair ? t('devices.pairRegenerate') : t('devices.pairGenerate')}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* 设备列表:名称 / OS / 最后在线 / 在线徽章 / 撤销 / 委派 / 任务 */}
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <MonitorSmartphone size={16} color={tokens.text.secondary} />
            <Text style={styles.cardTitle}>{t('devices.listTitle')}</Text>
          </View>
          {loading ? (
            <ActivityIndicator style={styles.loading} color={tokens.text.secondary} />
          ) : loadError ? (
            <View style={styles.centerBox}>
              <Text style={styles.error}>{loadError}</Text>
              <TouchableOpacity
                style={styles.outlineButton}
                onPress={() => void load()}
                activeOpacity={0.6}
              >
                <Text style={styles.outlineText}>{t('devices.retry')}</Text>
              </TouchableOpacity>
            </View>
          ) : devices.length === 0 ? (
            <View style={styles.centerBox}>
              <Text style={styles.emptyTitle}>{t('devices.emptyTitle')}</Text>
              <Text style={styles.muted}>{t('devices.emptyHint')}</Text>
            </View>
          ) : (
            devices.map((device) => {
              const online = device.online === true
              return (
                <View key={device.id} style={styles.deviceRow}>
                  <View style={styles.rowHead}>
                    <Text style={styles.deviceName}>{device.name}</Text>
                    <View style={[styles.badge, online ? styles.badgeOn : styles.badgeOff]}>
                      <Text
                        style={[
                          styles.badgeText,
                          { color: online ? tokens.success.deep : tokens.text.secondary },
                        ]}
                      >
                        {online ? t('devices.online') : t('devices.offline')}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.meta}>
                    {device.os || '—'} · {t('devices.lastSeen')}: {fmt(device.lastSeenAt, locale)}
                  </Text>
                  <View style={styles.actions}>
                    <TouchableOpacity
                      onPress={() => void toggleDelegate(device.id)}
                      disabled={delegating !== null}
                      activeOpacity={0.6}
                    >
                      <View style={styles.actionRow}>
                        <Send size={13} color={tokens.text.primary} />
                        <Text style={styles.link}>{t('devices.delegate')}</Text>
                      </View>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => void toggleTasks(device.id)}
                      activeOpacity={0.6}
                    >
                      <View style={styles.actionRow}>
                        <ClipboardList size={13} color={tokens.text.primary} />
                        <Text style={styles.link}>{t('devices.tasks')}</Text>
                      </View>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => onRevoke(device)}
                      disabled={revoking === device.id}
                      activeOpacity={0.6}
                    >
                      <View style={styles.actionRow}>
                        <Trash2 size={13} color={tokens.danger.DEFAULT} />
                        <Text style={styles.dangerLink}>{t('devices.revoke')}</Text>
                      </View>
                    </TouchableOpacity>
                  </View>

                  {/* 委派面板:复用既有会话列表,点条目即 delegateSession(离线允许入队) */}
                  {delegateFor === device.id ? (
                    <View style={styles.panel}>
                      <Text style={styles.panelTitle}>
                        {t('devices.delegatePickHint', { name: device.name })}
                      </Text>
                      <TextInput
                        style={[styles.input, promptFocused ? styles.inputFocused : null]}
                        value={delegatePrompt}
                        onChangeText={setDelegatePrompt}
                        onFocus={() => setPromptFocused(true)}
                        onBlur={() => setPromptFocused(false)}
                        placeholder={t('devices.delegatePromptPlaceholder')}
                        placeholderTextColor={tokens.text.secondary}
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                      {/* G4:改动先审 —— 执行端跑完把文件级 diff 推上来,人逐文件收下/回退 */}
                      <TouchableOpacity
                        style={styles.checkRow}
                        activeOpacity={0.6}
                        onPress={() => setReviewDiff((v) => !v)}
                      >
                        <View style={[styles.checkBox, reviewDiff ? styles.checkBoxOn : null]}>
                          {reviewDiff ? (
                            <Check size={12} color={tokens.brand.ctaForeground} />
                          ) : null}
                        </View>
                        <View style={styles.checkTextWrap}>
                          <Text style={styles.checkLabel}>{t('devices.reviewDiffToggle')}</Text>
                          <Text style={styles.meta}>{t('devices.reviewDiffHint')}</Text>
                        </View>
                      </TouchableOpacity>
                      {convLoading ? (
                        <Text style={styles.muted}>{t('devices.delegateLoading')}</Text>
                      ) : conversations.length === 0 ? (
                        <Text style={styles.muted}>{t('devices.delegateEmpty')}</Text>
                      ) : (
                        conversations.map((conv) => (
                          <TouchableOpacity
                            key={conv.id}
                            style={styles.convRow}
                            disabled={delegating !== null}
                            onPress={() => void onDelegate(conv.id, device.id, device.name)}
                            activeOpacity={0.6}
                          >
                            <Text style={styles.convTitle} numberOfLines={1}>
                              {conv.title || t('devices.untitledConversation')}
                            </Text>
                            <Text style={styles.meta}>
                              {delegating === conv.id
                                ? t('devices.delegateBusy')
                                : fmt(conv.lastMessageAt ?? conv.updatedAt, locale)}
                            </Text>
                          </TouchableOpacity>
                        ))
                      )}
                    </View>
                  ) : null}

                  {/* 任务面板:该设备的待办/历史(queued/claimed/running/completed/failed/expired) */}
                  {tasksFor === device.id ? (
                    <View style={styles.panel}>
                      <Text style={styles.panelTitle}>{t('devices.tasksTitle')}</Text>
                      {tasksLoading ? (
                        <Text style={styles.muted}>{t('devices.tasksLoading')}</Text>
                      ) : tasksError ? (
                        <Text style={styles.error}>{tasksError}</Text>
                      ) : tasks.length === 0 ? (
                        <Text style={styles.muted}>{t('devices.tasksEmpty')}</Text>
                      ) : (
                        tasks.map((task) => (
                          <View key={task.id} style={styles.taskRow}>
                            <View style={styles.rowHead}>
                              <Text style={styles.taskSession} numberOfLines={1}>
                                {task.sessionId}
                              </Text>
                              <View style={styles.badge}>
                                <Text style={styles.badgeText}>
                                  {t(TASK_STATUS_KEY[task.status])}
                                </Text>
                              </View>
                            </View>
                            <Text style={styles.meta}>
                              {t('settings.devices.taskColCreated')}: {fmt(task.createdAt, locale)}
                              {task.finishedAt
                                ? ` · ${t('settings.devices.taskColFinished')}: ${fmt(task.finishedAt, locale)}`
                                : ''}
                            </Text>
                            {task.progress ? (
                              <Text style={styles.meta} numberOfLines={1}>
                                {task.progress.lastEvent?.trim() ||
                                  `${task.progress.stage} · ${Math.round(task.progress.percent)}%`}
                              </Text>
                            ) : null}
                            {task.error ? <Text style={styles.error}>{task.error}</Text> : null}
                            {taskBusy === task.id ? null : task.progress?.stage ===
                              'awaiting_approval' ? (
                              task.approvalRequest?.kind === 'diff' ? (
                                review && review.taskId === task.id ? (
                                  <View style={styles.reviewPanel}>
                                    <Text style={styles.panelTitle}>{t('devices.diffTitle')}</Text>
                                    <Text style={styles.muted}>{t('devices.diffHint')}</Text>
                                    {review.truncated ? (
                                      <Text style={styles.muted}>{t('devices.diffTruncated')}</Text>
                                    ) : null}
                                    {review.files.map((file) => {
                                      const checked = review.selected[file.path] === true
                                      const open = review.expanded === file.path
                                      return (
                                        <View key={file.path} style={styles.diffFile}>
                                          <TouchableOpacity
                                            style={styles.diffFileHead}
                                            activeOpacity={0.6}
                                            onPress={() =>
                                              setReview((prev) =>
                                                prev && prev.taskId === task.id
                                                  ? {
                                                      ...prev,
                                                      selected: {
                                                        ...prev.selected,
                                                        [file.path]: !checked,
                                                      },
                                                    }
                                                  : prev,
                                              )
                                            }
                                          >
                                            <View
                                              style={[
                                                styles.checkBox,
                                                checked ? styles.checkBoxOn : null,
                                              ]}
                                            >
                                              {checked ? (
                                                <Check
                                                  size={12}
                                                  color={tokens.brand.ctaForeground}
                                                />
                                              ) : null}
                                            </View>
                                            <View style={styles.diffFileMeta}>
                                              <Text style={styles.diffPath} numberOfLines={1}>
                                                {file.path}
                                              </Text>
                                              <Text style={styles.meta}>
                                                {t(`devices.diffStatus_${file.status}`)} · +
                                                {file.additions} −{file.deletions}
                                                {file.revertable
                                                  ? ''
                                                  : ` · ${t('devices.diffNotRevertable')}`}
                                              </Text>
                                            </View>
                                          </TouchableOpacity>
                                          {file.patch ? (
                                            <TouchableOpacity
                                              activeOpacity={0.6}
                                              onPress={() =>
                                                setReview((prev) =>
                                                  prev && prev.taskId === task.id
                                                    ? {
                                                        ...prev,
                                                        expanded: open ? null : file.path,
                                                      }
                                                    : prev,
                                                )
                                              }
                                            >
                                              <Text style={styles.link}>
                                                {open
                                                  ? t('devices.diffHidePatch')
                                                  : t('devices.diffShowPatch')}
                                              </Text>
                                            </TouchableOpacity>
                                          ) : null}
                                          {open && file.patch ? (
                                            <ScrollView horizontal style={styles.patchScroll}>
                                              <Text style={styles.patchText} selectable>
                                                {file.patch}
                                              </Text>
                                            </ScrollView>
                                          ) : null}
                                        </View>
                                      )
                                    })}
                                    <View style={styles.actions}>
                                      <TouchableOpacity
                                        activeOpacity={0.6}
                                        onPress={() => {
                                          const paths = review.files
                                            .filter((f) => review.selected[f.path])
                                            .map((f) => f.path)
                                          void onApproval(task, 'approved', paths)
                                        }}
                                      >
                                        <View style={styles.actionRow}>
                                          <Check size={13} color={tokens.text.primary} />
                                          <Text style={styles.link}>
                                            {t('devices.diffAcceptSelected', {
                                              count: review.files.filter(
                                                (f) => review.selected[f.path],
                                              ).length,
                                            })}
                                          </Text>
                                        </View>
                                      </TouchableOpacity>
                                      <TouchableOpacity
                                        activeOpacity={0.6}
                                        onPress={() => void onApproval(task, 'rejected')}
                                      >
                                        <View style={styles.actionRow}>
                                          <XCircle size={13} color={tokens.danger.deepText} />
                                          <Text style={styles.dangerLink}>
                                            {t('devices.diffRejectAll')}
                                          </Text>
                                        </View>
                                      </TouchableOpacity>
                                    </View>
                                  </View>
                                ) : (
                                  <TouchableOpacity
                                    onPress={() => void onApproval(task)}
                                    activeOpacity={0.6}
                                  >
                                    <View style={styles.actionRow}>
                                      <ClipboardList size={13} color={tokens.text.primary} />
                                      <Text style={styles.link}>{t('devices.diffReviewOpen')}</Text>
                                    </View>
                                  </TouchableOpacity>
                                )
                              ) : (
                                <View style={styles.actionRow}>
                                  <TouchableOpacity
                                    onPress={() => void onApproval(task)}
                                    activeOpacity={0.6}
                                  >
                                    <View style={styles.actionRow}>
                                      <ClipboardList size={13} color={tokens.text.primary} />
                                      <Text style={styles.link}>{t('devices.approvalView')}</Text>
                                    </View>
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    onPress={() => void onApproval(task, 'approved')}
                                    activeOpacity={0.6}
                                  >
                                    <View style={styles.actionRow}>
                                      <Check size={13} color={tokens.text.primary} />
                                      <Text style={styles.link}>
                                        {t('devices.approvalApprove')}
                                      </Text>
                                    </View>
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    onPress={() => void onApproval(task, 'rejected')}
                                    activeOpacity={0.6}
                                  >
                                    <View style={styles.actionRow}>
                                      <XCircle size={13} color={tokens.text.primary} />
                                      <Text style={styles.link}>{t('devices.approvalReject')}</Text>
                                    </View>
                                  </TouchableOpacity>
                                </View>
                              )
                            ) : task.status === 'queued' ||
                              task.status === 'claimed' ||
                              task.status === 'running' ? (
                              <TouchableOpacity
                                onPress={() => void onTaskAction(task.id, 'cancel')}
                                activeOpacity={0.6}
                              >
                                <View style={styles.actionRow}>
                                  <XCircle size={13} color={tokens.text.primary} />
                                  <Text style={styles.link}>{t('devices.taskCancel')}</Text>
                                </View>
                              </TouchableOpacity>
                            ) : task.status === 'failed' || task.status === 'expired' ? (
                              <TouchableOpacity
                                onPress={() => void onTaskAction(task.id, 'retry')}
                                activeOpacity={0.6}
                              >
                                <View style={styles.actionRow}>
                                  <RotateCcw size={13} color={tokens.text.primary} />
                                  <Text style={styles.link}>{t('devices.retry')}</Text>
                                </View>
                              </TouchableOpacity>
                            ) : null}
                          </View>
                        ))
                      )}
                    </View>
                  ) : null}
                </View>
              )
            })
          )}
        </View>
      </ScrollView>
    </View>
  )
}

function makeStyles() {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tokens.surface.bg },
    body: { padding: rnSpacing.md, gap: rnSpacing.md, paddingBottom: rnSpacing['3xl'] },
    remoteEntry: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      padding: rnSpacing.lg,
      borderRadius: rnRadius.lg,
      backgroundColor: tokens.surface.card,
    },
    card: {
      padding: rnSpacing.lg,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tokens.surface.card,
      gap: rnSpacing.sm,
    },
    cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
    cardTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    muted: { fontSize: rnType.bodySm.size, color: tokens.text.secondary, lineHeight: 19 },
    error: { fontSize: rnType.bodySm.size, color: tokens.danger.deepText },
    loading: { paddingVertical: rnSpacing.lg },
    centerBox: { alignItems: 'center', gap: rnSpacing.sm, paddingVertical: rnSpacing.lg },
    emptyTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    button: {
      height: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      backgroundColor: tokens.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: rnSpacing.xs,
    },
    disabled: { opacity: 0.5 },
    buttonText: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.brand.ctaForeground,
    },
    outlineButton: {
      height: rnControlHeight.regular,
      paddingHorizontal: rnSpacing.lg,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tokens.border.medium,
      alignItems: 'center',
      justifyContent: 'center',
    },
    outlineText: { fontSize: rnType.body.size, color: tokens.text.primary },
    pairBox: { alignItems: 'center', gap: rnSpacing.xs, paddingVertical: rnSpacing.sm },
    pairCode: {
      fontSize: rnType.displayLg.size,
      fontWeight: FONT_WEIGHTS.bold,
      letterSpacing: 8,
      color: tokens.brand.cta,
      fontVariant: ['tabular-nums'],
    },
    pairCodeExpired: { color: tokens.text.medium },
    deviceRow: {
      gap: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing['sm-loose'],
      paddingHorizontal: rnSpacing['sm-loose'],
      borderRadius: rnRadius.md,
      backgroundColor: tokens.surface.bg,
    },
    rowHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    deviceName: {
      flex: 1,
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    badge: {
      paddingHorizontal: rnSpacing['xs-loose'],
      paddingVertical: 1,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tokens.border.light,
    },
    badgeOn: { borderColor: tokens.success.deep },
    badgeOff: { borderColor: tokens.border.medium },
    badgeText: {
      fontSize: rnType.badge.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.secondary,
    },
    meta: { fontSize: rnType.label.size, color: tokens.text.medium },
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.lg,
      marginTop: rnSpacing['2xs'],
    },
    actionRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    link: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    dangerLink: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.danger.deepText,
    },
    panel: {
      marginTop: rnSpacing.xs,
      padding: rnSpacing['sm-loose'],
      borderRadius: rnRadius.xl,
      backgroundColor: tokens.surface.card,
      borderWidth: 1,
      borderColor: 'transparent',
      gap: rnSpacing.xs,
    },
    panelTitle: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    input: {
      height: rnControlHeight.regular,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tokens.border.medium,
      paddingHorizontal: rnSpacing.sm,
      fontSize: rnType.bodySm.size,
      color: tokens.text.primary,
    },
    // 聚焦换色不换宽(门 212):墨档是"描边不得取墨"的唯一例外位,只在此条件形态出现
    inputFocused: { borderColor: tokens.text.primary },
    convRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing['xs-loose'],
    },
    convTitle: { flex: 1, fontSize: rnType.bodySm.size, color: tokens.text.primary },
    taskRow: { gap: rnSpacing['2xs'], paddingVertical: rnSpacing['xs-loose'] },
    taskSession: {
      flex: 1,
      fontFamily: RN_FONT_FAMILIES.mono,
      fontSize: rnType.caption.size,
      color: tokens.text.secondary,
    },
    // —— G4 改动审查 ——
    reviewPanel: {
      marginTop: rnSpacing['2xs'],
      padding: rnSpacing['sm-loose'],
      borderRadius: rnRadius.xl,
      borderWidth: 1,
      borderColor: tokens.border.light,
      gap: rnSpacing.xs,
    },
    checkRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
    },
    checkTextWrap: { flex: 1, gap: rnSpacing['2xs'] },
    checkLabel: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    checkBox: {
      width: 18,
      height: 18,
      // 18×18 不是正圆盒(半边 9);4 已不在档表(2026-11-26 删 4px 档),最近档 2 与 6 等距,平手取小落 xs。
      borderRadius: rnRadius.xs,
      borderWidth: 1,
      borderColor: tokens.border.medium,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: rnSpacing['2xs'],
    },
    checkBoxOn: {
      backgroundColor: tokens.brand.cta,
      borderColor: tokens.brand.cta,
      color: tokens.brand.ctaForeground,
    },
    diffFile: { gap: rnSpacing['2xs'], paddingVertical: rnSpacing['2xs'] },
    diffFileHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    diffFileMeta: { flex: 1, gap: rnSpacing['2xs'] },
    diffPath: {
      fontSize: rnType.label.size,
      color: tokens.text.primary,
      fontFamily: RN_FONT_FAMILIES.mono,
    },
    patchScroll: {
      maxHeight: 220,
      marginTop: rnSpacing['2xs'],
      backgroundColor: tokens.surface.bg,
      borderRadius: rnRadius.md,
    },
    patchText: {
      fontFamily: RN_FONT_FAMILIES.mono,
      fontSize: rnType.caption.size,
      color: tokens.text.primary,
      padding: rnSpacing.xs,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
