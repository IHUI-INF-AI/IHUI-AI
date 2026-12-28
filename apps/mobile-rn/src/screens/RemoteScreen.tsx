// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 手机→电脑 远程控制入口（2026-12-05）。
//
// 分工：设备列表与连接入口用原生渲染（够快、够省电），真正的远控画面复用 web 的
// /remote 页（WebView 承载）：手势、缩放、软键盘、键鼠回传只有一份实现，三端不会漂。
// 登录态走既有 SSO 通道（WebView 屏内自动换一次性 code），手机上不用再登一次。

import BlockLoading from '../components/common/Loading'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AppState, ScrollView, Text, View } from 'react-native'
import { AppModal } from '../components/common/AppModal'
import { RemotePreview } from '../components/remote/RemotePreview'
import {
  RemotePowerConfirmDialog,
  RemotePowerControls,
} from '../components/remote/RemotePowerPanel'
import { Button, CARD_PADDING, Tappable, Refreshable, cardSurface } from '@ihui/ui-native'
import { useIsFocused, useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ChevronRight, KeyRound, Monitor, Power, QrCode, RefreshCw, Smartphone } from 'lucide-react-native'
import {
  ICON_SIZES,
  rnRadius,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { useTheme } from '../context/ThemeContext'
import { tokens } from '../theme/active-tokens'
import { useAuthStore } from '../stores/auth-store'
import {
  cancelRemotePower,
  createRemotePowerIntent,
  executeRemotePower,
  listRemoteDevices,
  wakeRemoteDevice,
} from '@ihui/api-client'
import {
  remotePowerErrorMessageZh,
  REMOTE_POWER_ACTION_LABELS_ZH,
  REMOTE_WAKE_UNAVAILABLE_ZH,
  type RemotePowerAction,
  type RemotePowerDeviceView,
} from '@ihui/shared/constants/remote-power'
import { WEB_BASE_URL } from '../lib/config'
import { lockRemoteLandscape } from '../lib/remote-orientation'
import {
  hostingStatus,
  openAccessibilitySettings,
  openBatterySettings,
  remoteHostSupported,
  startHosting,
  stopHosting,
} from '../lib/remote-host'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { HeaderIconButton, PageShell, InlineAiAsk } from '@ihui/rn-app'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** 与 GET /api/remote/devices 返回字段一致（含远程电源能力，类型单一来源在共享常量）。 */
type OnlineDevice = RemotePowerDeviceView

function powerErrorText(error: unknown): string {
  if (error && typeof error === 'object') {
    const code = (error as { errorCode?: unknown }).errorCode
    if (typeof code === 'string' && code.trim()) return remotePowerErrorMessageZh(code)
    const status = (error as { status?: unknown }).status
    if (status === 401 || status === 403) return remotePowerErrorMessageZh('unauthorized')
  }
  const msg = error instanceof Error ? error.message : ''
  return msg && /[\u4e00-\u9fff]/.test(msg) ? msg : '操作失败，请稍后重试'
}

function wakeBlockedReason(device: OnlineDevice): string {
  if (device.wakeUnavailableReason) return REMOTE_WAKE_UNAVAILABLE_ZH[device.wakeUnavailableReason]
  if (device.powerCapabilities.powerMode === 'off' && !device.supportsWake)
    return '未开启远程电源/唤醒能力'
  if (!device.mac) return REMOTE_WAKE_UNAVAILABLE_ZH.no_mac
  if (!device.wakeRelayAvailable) return REMOTE_WAKE_UNAVAILABLE_ZH.no_relay
  if (!device.supportsWake) return REMOTE_WAKE_UNAVAILABLE_ZH.wol_not_supported
  return ''
}

function formatLastSeen(ts: number | null): string {
  if (!ts) return '暂无最近在线记录'
  const d = new Date(ts)
  return `最近在线：${d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}`
}

const PLATFORM_LABEL: Record<string, string> = {
  windows: 'Windows',
  macos: 'macOS',
  darwin: 'macOS',
  linux: 'Linux',
  android: 'Android',
  ios: 'iOS',
}

/**
 * 2026-12-14：国产 ROM（小米/HyperOS 的实测）会忽略 Android 14+ 的
 * MediaProjectionConfig.createConfigForDefaultDisplay()，投屏弹窗的「应用范围」照样
 * 默认停在「共享一个应用」——用户顺手点「下一步」，电脑端就只能看到这一个 App，
 * 看上去像"远控只会录屏自己"。系统弹窗不归我们管，所以授权前先在自家页面把话讲清，
 * 用户带着这个认知去点，才不会误选。同进程内只需提示一次。
 */
let captureGuideAcknowledged = false

export function RemoteScreen() {
  const navigation = useNavigation<NavigationProp>()
  const isFocused = useIsFocused()
  const { resolvedTheme } = useTheme()
  const token = useAuthStore((s) => s.token)
  const [allDevices, setAllDevices] = useState<OnlineDevice[]>([])
  const [known, setKnown] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [powerMsg, setPowerMsg] = useState('')
  const [powerBusyId, setPowerBusyId] = useState('')
  const [cancellingId, setCancellingId] = useState('')
  const [wakingId, setWakingId] = useState('')
  const [confirm, setConfirm] = useState<{
    device: OnlineDevice
    action: RemotePowerAction
  } | null>(null)
  const aliveRef = useRef(true)
  const devices = useMemo(() => allDevices.filter((d) => d.online), [allDevices])
  const offlineDevices = useMemo(
    () => allDevices.filter((d) => !d.online).slice(0, 6),
    [allDevices],
  )

  // 总览页预览小窗只在「页面在前台 + App 在前台 + 没点进控制页」时拉流；
  // 点卡片进全屏远控先把预览断掉，把被控端推流让给控制页，避免两路 start 抢管线。
  const [appActive, setAppActive] = useState(AppState.currentState === 'active')
  const [leaving, setLeaving] = useState(false)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => setAppActive(next === 'active'))
    return () => sub.remove()
  }, [])
  useEffect(() => {
    if (isFocused) setLeaving(false)
  }, [isFocused])
  const previewActive = isFocused && appActive && !leaving

  const pull = useCallback(async () => {
    if (!token) {
      setKnown(true)
      setAllDevices([])
      return
    }
    try {
      // 走统一客户端共享端点（Web/RN/小程序同源）:401 自动续期并重试，列表同时带回离线设备与电源能力。
      const list = await listRemoteDevices({ includeOffline: true })
      if (!aliveRef.current) return
      setAllDevices(list)
      setError('')
    } catch (e) {
      if (!aliveRef.current) return
      const status = e && typeof e === 'object' ? (e as { status?: number }).status : undefined
      if (status === 401 || status === 403) {
        setError('登录已过期：到「我的」重新登录一次就能看到电脑')
      } else {
        setError('设备列表读取失败，稍后自动重试')
      }
    } finally {
      if (aliveRef.current) setKnown(true)
    }
  }, [token])

  useEffect(() => {
    aliveRef.current = true
    void pull()
    // 3 秒一轮与 web 控制台一致：电脑刚上线就能看见
    const timer = setInterval(() => void pull(), 3000)
    return () => {
      aliveRef.current = false
      clearInterval(timer)
    }
  }, [pull])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await pull()
    setRefreshing(false)
  }, [pull])

  // —— 这台手机作为被控端 ——
  // 只有 prebuild 已注入原生模块的 Android 包才支持；其它情况整张卡片不渲染。
  const [hostRunning, setHostRunning] = useState(false)
  const [hostText, setHostText] = useState('')
  const [hostAuto, setHostAuto] = useState(false)
  const [a11yReady, setA11yReady] = useState(false)
  const [hostBusy, setHostBusy] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)
  const autoRestoreTriedRef = useRef(false)

  useEffect(() => {
    if (!remoteHostSupported) return
    let alive = true
    const tick = async () => {
      const st = await hostingStatus()
      if (!alive) return
      setHostRunning(st.running)
      setHostText(st.text)
      setHostAuto(Boolean(st.autoHost))
      setA11yReady(st.accessibilityReady)
    }
    void tick()
    const timer = setInterval(() => void tick(), 3000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [])

  // 2026-12-21：开启过「后台常驻」的手机重启后，MediaProjection 授权会被系统吊销，
  // 无法静默续采；用户点开机通知或手动进入本页时自动重新拉起系统授权弹窗，少点一次「开启」。
  useEffect(() => {
    if (!remoteHostSupported || !token || autoRestoreTriedRef.current) return
    let alive = true
    autoRestoreTriedRef.current = true
    void (async () => {
      const st = await hostingStatus()
      if (!alive || st.running || !st.autoHost) return
      setHostBusy(true)
      try {
        const ok = await startHosting(token)
        if (!alive) return
        if (ok) {
          setHostRunning(true)
          setHostAuto(true)
          setHostText('正在准备画面…')
        } else {
          setHostText('后台常驻已开启：需要你允许一次屏幕录制授权才能上线')
        }
      } catch (e) {
        if (alive) setHostText(toFriendlyOr(e, '自动恢复共享失败，点开启重试'))
      } finally {
        if (alive) setHostBusy(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [token])

  const startOrStopHost = useCallback(async () => {
    if (!token || hostBusy) return
    setHostBusy(true)
    try {
      if (hostRunning) {
        await stopHosting()
        setHostRunning(false)
        setHostText('已停止共享')
      } else {
        const ok = await startHosting(token)
        if (!ok) {
          setHostText('你拒绝了屏幕录制授权，别的设备看不到这台手机')
        } else {
          setHostRunning(true)
          setHostText('正在准备画面…')
        }
      }
    } catch (e) {
      setHostText(toFriendlyOr(e, '开启失败，稍后重试'))
    } finally {
      setHostBusy(false)
    }
  }, [hostBusy, hostRunning, token])

  const toggleHost = useCallback(async () => {
    if (!token || hostBusy) return
    if (!hostRunning && !captureGuideAcknowledged) {
      setGuideOpen(true)
      return
    }
    await startOrStopHost()
  }, [hostBusy, hostRunning, token, startOrStopHost])

  const confirmGuide = useCallback(async () => {
    captureGuideAcknowledged = true
    setGuideOpen(false)
    await startOrStopHost()
  }, [startOrStopHost])

  const open = useCallback(
    (device: OnlineDevice) => {
      const url = `${WEB_BASE_URL}/remote?device=${encodeURIComponent(device.deviceId)}`
      // 先进全屏远控前停掉总览预览，别和 WebView 里的控制端抢被控端的同一条推流管线
      setLeaving(true)
      // 进入远控画面即锁横屏（2026-12-21 李总定规：只要进入远控电脑就必须横屏，
      // 不接受竖屏）；先锁向再导航，避免远控首帧先以竖屏出现。
      lockRemoteLandscape()
      // immersive：远控画面要独占屏幕，不能留一层标题栏压着画面
      navigation.navigate('RemoteControl', { url, title: device.name, immersive: true })
    },
    [navigation],
  )

  // 手机与电脑不是同一账号时，走免密协助码通道（web /remote 已有输入框，三端共用一份实现）
  const openPairCode = useCallback(() => {
    setLeaving(true)
    lockRemoteLandscape()
    navigation.navigate('RemoteControl', {
      url: `${WEB_BASE_URL}/remote`,
      title: '协助码连接',
      immersive: true,
    })
  }, [navigation])

  const openPairScan = useCallback(() => {
    navigation.navigate('RemoteAssistScan')
  }, [navigation])

  const openPowerConfirm = useCallback((device: OnlineDevice, action: RemotePowerAction) => {
    setPowerMsg('')
    setConfirm({ device, action })
  }, [])

  const closePowerConfirm = useCallback(() => {
    if (!powerBusyId) setConfirm(null)
  }, [powerBusyId])

  const submitPower = useCallback(
    async (delaySec: number) => {
      if (!confirm || powerBusyId) return
      const { device, action } = confirm
      setPowerBusyId(device.deviceId)
      setPowerMsg('')
      try {
        const intent = await createRemotePowerIntent(device.deviceId, action)
        const exec = await executeRemotePower(device.deviceId, {
          intentId: intent.intentId,
          action,
          delaySec: action === 'lock' ? 0 : delaySec,
        })
        setConfirm(null)
        setAllDevices((prev) =>
          prev.map((d) => {
            if (d.deviceId !== device.deviceId) return d
            if (action === 'lock') {
              return {
                ...d,
                powerState: 'online',
                lastPowerAction: action,
                activePowerRequest: null,
              }
            }
            return {
              ...d,
              powerState: exec.state,
              lastPowerAction: action,
              activePowerRequest: {
                requestId: exec.requestId,
                action,
                state: exec.state,
                delaySec: exec.delaySec,
                expiresAt: exec.expiresAt,
                issuedAt: Date.now(),
                cancellable: true,
              },
            }
          }),
        )
        setPowerMsg(`已下发${REMOTE_POWER_ACTION_LABELS_ZH[action]}指令`)
      } catch (e) {
        setPowerMsg(powerErrorText(e))
      } finally {
        setPowerBusyId('')
      }
    },
    [confirm, powerBusyId],
  )

  const cancelPower = useCallback(async (deviceId: string, requestId: string) => {
    setCancellingId(requestId)
    setPowerMsg('')
    try {
      await cancelRemotePower(deviceId, requestId)
      setAllDevices((prev) =>
        prev.map((d) =>
          d.deviceId === deviceId && d.activePowerRequest?.requestId === requestId
            ? { ...d, activePowerRequest: null, powerState: 'online' }
            : d,
        ),
      )
      setPowerMsg('已发送取消指令，正在等待被控端确认')
    } catch (e) {
      setPowerMsg(powerErrorText(e))
    } finally {
      setCancellingId('')
    }
  }, [])

  const wakeDevice = useCallback(async (device: OnlineDevice) => {
    setWakingId(device.deviceId)
    setPowerMsg('')
    try {
      const result = await wakeRemoteDevice(device.deviceId)
      if (result.online) {
        setPowerMsg(`「${device.name}」已经在线了，直接点它连接就行`)
      } else {
        setPowerMsg(
          `已通知「${result.via || '同局域网设备'}」向「${device.name}」发送唤醒包，请稍候…`,
        )
      }
    } catch (e) {
      setPowerMsg(powerErrorText(e))
    } finally {
      setWakingId('')
    }
  }, [])

  // 文本色走令牌(亮/暗两档由 active-tokens 决定),不写 text-white/xx 这类手搓档
  const dim = { color: tokens.text.secondary }
  const faint = { color: tokens.text.tertiary }

  return (
    <PageShell
      style={{ flex: 1 }}
      title="远程控制"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
      actions={
        <HeaderIconButton
          icon={RefreshCw}
          onPress={() => void onRefresh()}
          accessibilityLabel="刷新设备"
          colorScheme={resolvedTheme}
        />
      }
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingTop: rnSpacingFor.pagePadTop,
          paddingBottom: rnSpacingFor.pageBottom,
          gap: rnSpacingFor.cardGap,
        }}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={() => void onRefresh()} />}
      >
        <Text className="text-xs" style={faint}>
          电脑开机后会在后台自动待命（不用打开桌面端窗口），同一账号的在线电脑都会出现在下面；点一下即可接管键鼠。
        </Text>

        {/* 反向能力：让这台手机被别的设备接管（只有装好原生模块的 Android 包才显示） */}
        {remoteHostSupported ? (
          <View style={[cardSurface(tokens), { gap: rnSpacing.sm, padding: CARD_PADDING }]}>
            <View className="flex-row items-center gap-3">
              <View
                className="items-center justify-center"
                style={{
                  width: rnSpacing['4xl'],
                  height: rnSpacing['4xl'],
                  borderRadius: rnRadius.lg,
                  backgroundColor: tokens.surface.muted,
                }}
              >
                <Power size={ICON_SIZES.lg} color={tokens.text.secondary} />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-medium" style={{ color: tokens.text.primary }}>
                  让这台手机被接管
                </Text>
                <Text className="text-xs" style={faint} numberOfLines={2}>
                  {hostRunning
                    ? hostText || (hostAuto ? '后台常驻待命中，等电脑连接' : '待命，等电脑连接')
                    : '当前关闭：别的设备看不到这台手机的画面'}
                </Text>
              </View>
              <Button
                variant={hostRunning ? 'destructive' : 'default'}
                size="sm"
                disabled={hostBusy}
                accessibilityLabel={hostRunning ? '停止共享这台手机' : '开启共享这台手机'}
                onPress={() => void toggleHost()}
              >
                {hostBusy ? '处理中' : hostRunning ? '停止' : '开启'}
              </Button>
            </View>
            {hostRunning && !a11yReady ? (
              <Button
                variant="ghost"
                size="mini"
                onPress={() => void openAccessibilitySettings()}
                style={{
                  alignSelf: 'stretch',
                  height: 'auto',
                  paddingHorizontal: 0,
                  paddingVertical: 0,
                  justifyContent: 'flex-start',
                }}
              >
                <Text
                  className="text-xs"
                  style={{ color: tokens.warning.amberText, flexShrink: 1, textAlign: 'left' }}
                >
                  无障碍服务还没开：电脑能看画面但点不动屏幕，点这里去开启
                </Text>
              </Button>
            ) : null}
            {hostRunning ? (
              <>
                <Text style={[faint, { fontSize: rnType.caption.size }]}>
                  {hostAuto
                    ? '后台常驻已开启：关闭 App 界面也会保持待命；手机重启后点系统通知重新允许一次屏幕共享即可恢复上线。'
                    : '推流期间保持屏幕常亮；电脑可远程点按、滑动与输入文字（密码框与组合键除外）'}
                </Text>
                <Button
                  variant="ghost"
                  size="mini"
                  onPress={() => void openBatterySettings()}
                  style={{
                    alignSelf: 'stretch',
                    height: 'auto',
                    paddingHorizontal: 0,
                    paddingVertical: 0,
                    justifyContent: 'flex-start',
                  }}
                >
                  <Text
                    style={[
                      faint,
                      { fontSize: rnType.caption.size, flexShrink: 1, textAlign: 'left' },
                    ]}
                  >
                    息屏后系统可能掐断共享：点这里把智汇AI 加进电池后台白名单
                  </Text>
                </Button>
              </>
            ) : null}
          </View>
        ) : null}

        {!known ? (
          <BlockLoading />
        ) : devices.length === 0 ? (
          <View className="w-full gap-2 py-10">
            <View className="items-center gap-2">
              <Monitor size={ICON_SIZES['4xl']} color={tokens.text.tertiary} />
              <Text className="text-sm" style={dim}>
                当前没有在线电脑
              </Text>
            </View>
            <View
              style={[
                cardSurface(tokens),
                { gap: rnSpacing.sm, padding: CARD_PADDING, alignSelf: 'stretch' },
              ]}
            >
              <Text className="text-xs" style={dim}>
                第一次连接？按这三步来
              </Text>
              <Text className="text-xs" style={faint}>
                1. 在要控制的电脑上打开智汇AI桌面端并登录同一账号，保持联网。
              </Text>
              <Text className="text-xs" style={faint}>
                2. 等这台电脑出现在列表里，点一下设备卡片就能直接连接，不需要改任何设置。
              </Text>
              <Text className="text-xs" style={faint}>
                3.
                如果电脑登录的不是同一账号，请在那台电脑打开协助码，再回到本页点「用协助码连接」。
              </Text>
              <Button
                variant="outline"
                size="sm"
                accessibilityLabel="刷新在线设备列表"
                onPress={() => void onRefresh()}
              >
                刷新在线设备列表
              </Button>
            </View>
            <InlineAiAsk
              prompt="我的账号下还没有待命的电脑,远程控制该怎么用、桌面端要怎么登录待命"
              colorScheme={resolvedTheme}
            />
          </View>
        ) : (
          devices.map((device) => {
            const ratio =
              device.width && device.height
                ? Math.min(2.2, Math.max(1.3, device.width / device.height))
                : 16 / 9
            return (
              <View
                key={device.deviceId}
                style={[cardSurface(tokens), { gap: rnSpacing.md, padding: CARD_PADDING }]}
              >
                <Tappable
                  onPress={() => open(device)}
                  accessibilityLabel={`连接 ${device.name}`}
                  style={{ gap: rnSpacing.md }}
                >
                  <View
                    style={{
                      width: '100%',
                      aspectRatio: ratio,
                      borderRadius: rnRadiusFor.card,
                      overflow: 'hidden',
                      backgroundColor: tokens.surface.dark,
                    }}
                  >
                    <RemotePreview deviceId={device.deviceId} active={previewActive} />
                  </View>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: rnSpacing.md,
                    }}
                  >
                    <View
                      className="items-center justify-center"
                      style={{
                        width: rnSpacing['4xl'],
                        height: rnSpacing['4xl'],
                        borderRadius: rnRadius.lg,
                        backgroundColor: tokens.surface.muted,
                      }}
                    >
                      {device.platform === 'android' || device.platform === 'ios' ? (
                        <Smartphone size={ICON_SIZES.xl} color={tokens.text.secondary} />
                      ) : (
                        <Monitor size={ICON_SIZES.xl} color={tokens.text.secondary} />
                      )}
                    </View>
                    <View className="flex-1">
                      <Text
                        className="text-sm font-medium"
                        style={{ color: tokens.text.primary }}
                        numberOfLines={1}
                      >
                        {device.name}
                      </Text>
                      <Text className="text-xs" style={faint}>
                        {PLATFORM_LABEL[device.platform] ?? device.platform}
                        {device.width && device.height ? ` · ${device.width}×${device.height}` : ''}
                        {device.viewers > 0 ? ` · ${device.viewers} 人在看` : ''}
                      </Text>
                    </View>
                    <ChevronRight size={ICON_SIZES.lg} color={tokens.text.tertiary} />
                  </View>
                </Tappable>
                <RemotePowerControls
                  device={device}
                  busy={powerBusyId === device.deviceId}
                  cancelling={
                    Boolean(cancellingId) && device.activePowerRequest?.requestId === cancellingId
                  }
                  onAction={(action) => openPowerConfirm(device, action)}
                  onCancel={(requestId) => void cancelPower(device.deviceId, requestId)}
                />
              </View>
            )
          })
        )}

        {offlineDevices.length > 0 ? (
          <View style={{ gap: rnSpacingFor.cardGap }}>
            <Text className="text-xs font-medium" style={{ color: tokens.text.secondary }}>
              离线设备
            </Text>
            {offlineDevices.map((device) => {
              const blocked = wakeBlockedReason(device)
              const waking = wakingId === device.deviceId
              return (
                <View
                  key={device.deviceId}
                  style={[
                    cardSurface(tokens),
                    { padding: CARD_PADDING, gap: rnSpacingFor.cardGap },
                  ]}
                >
                  <View className="flex-row items-center gap-3">
                    <View
                      className="items-center justify-center"
                      style={{
                        width: rnSpacing['4xl'],
                        height: rnSpacing['4xl'],
                        borderRadius: rnRadius.lg,
                        backgroundColor: tokens.surface.muted,
                      }}
                    >
                      <Monitor size={ICON_SIZES.xl} color={tokens.text.secondary} />
                    </View>
                    <View className="flex-1">
                      <Text
                        className="text-sm font-medium"
                        style={{ color: tokens.text.primary }}
                        numberOfLines={1}
                      >
                        {device.name}
                      </Text>
                      <Text className="text-xs" style={faint}>
                        {formatLastSeen(device.lastSeenAt)}
                      </Text>
                      {blocked ? (
                        <Text className="text-xs" style={faint}>
                          {blocked}
                        </Text>
                      ) : null}
                    </View>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={Boolean(blocked) || waking}
                      accessibilityLabel={`唤醒 ${device.name}`}
                      onPress={() => void wakeDevice(device)}
                    >
                      {waking ? '唤醒中…' : '唤醒'}
                    </Button>
                  </View>
                </View>
              )
            })}
          </View>
        ) : null}

        <Tappable
          onPress={openPairCode}
          accessibilityLabel="用协助码连接另一账号的电脑"
          style={[
            cardSurface(tokens),
            {
              flexDirection: 'row',
              alignItems: 'center',
              gap: rnSpacing.md,
              padding: CARD_PADDING,
            },
          ]}
        >
          <View
            className="items-center justify-center"
            style={{
              width: rnSpacing['4xl'],
              height: rnSpacing['4xl'],
              borderRadius: rnRadius.lg,
              backgroundColor: tokens.surface.muted,
            }}
          >
            <KeyRound size={ICON_SIZES.xl} color={tokens.text.secondary} />
          </View>
          <View className="flex-1">
            <Text className="text-sm font-medium" style={{ color: tokens.text.primary }}>
              用协助码连接
            </Text>
            <Text className="text-xs" style={faint} numberOfLines={2}>
              手机和电脑登录的不是同一账号时，输入电脑端显示的 8 位协助码即可临时接管
            </Text>
          </View>
          <ChevronRight size={ICON_SIZES.lg} color={tokens.text.tertiary} />
        </Tappable>

        <Tappable
          onPress={openPairScan}
          accessibilityLabel="扫一扫协助码二维码"
          style={[
            cardSurface(tokens),
            {
              flexDirection: 'row',
              alignItems: 'center',
              gap: rnSpacing.md,
              padding: CARD_PADDING,
            },
          ]}
        >
          <View
            className="items-center justify-center"
            style={{
              width: rnSpacing['4xl'],
              height: rnSpacing['4xl'],
              borderRadius: rnRadius.lg,
              backgroundColor: tokens.surface.muted,
            }}
          >
            <QrCode size={ICON_SIZES.xl} color={tokens.text.secondary} />
          </View>
          <View className="flex-1">
            <Text className="text-sm font-medium" style={{ color: tokens.text.primary }}>
              扫一扫协助码
            </Text>
            <Text className="text-xs" style={faint} numberOfLines={2}>
              对准电脑端「本机协助码」卡片上的二维码，识别后自动连接，不用手动输入
            </Text>
          </View>
          <ChevronRight size={ICON_SIZES.lg} color={tokens.text.tertiary} />
        </Tappable>

        {powerMsg ? (
          <Text className="text-xs" style={dim}>
            {powerMsg}
          </Text>
        ) : null}

        {error ? (
          <Text className="text-xs" style={{ color: tokens.warning.amberText }}>
            {error}
          </Text>
        ) : null}
      </ScrollView>

      {/* 授权前把「应用范围」讲清楚：系统弹窗默认是「共享一个应用」，选错电脑只能看到这一个 App */}
      <AppModal visible={guideOpen} variant="fade" onRequestClose={() => setGuideOpen(false)}>
        <View className="flex-1 items-center justify-center bg-black/40 px-6">
          <View
            style={[
              cardSurface(tokens),
              { width: '100%', gap: rnSpacing.md, padding: rnSpacing.xl },
            ]}
          >
            <Text className="text-base font-semibold" style={{ color: tokens.text.primary }}>
              下一步请选「共享整个屏幕」
            </Text>
            <Text className="text-xs leading-5" style={dim}>
              系统马上会弹出屏幕录制授权。里面有一项「应用范围」，默认停在「共享一个应用」——
              如果就这样点下一步，电脑上只能看到这一个 App，看不到桌面、也切不了别的应用。
            </Text>
            <Text className="text-xs leading-5" style={dim}>
              正确做法：把「应用范围」改成「共享整个屏幕」，再点「共享屏幕」。
            </Text>
            <View className="mt-1 flex-row justify-end gap-4">
              <Button variant="ghost" size="sm" onPress={() => setGuideOpen(false)}>
                先不开
              </Button>
              <Button variant="default" size="sm" onPress={() => void confirmGuide()}>
                我知道了，去授权
              </Button>
            </View>
          </View>
        </View>
      </AppModal>

      <RemotePowerConfirmDialog
        visible={Boolean(confirm)}
        deviceName={confirm?.device.name ?? ''}
        deviceId={confirm?.device.deviceId ?? ''}
        action={confirm?.action ?? null}
        colorScheme={resolvedTheme}
        busy={Boolean(powerBusyId) && powerBusyId === confirm?.device.deviceId}
        errorMsg={powerMsg}
        onClose={closePowerConfirm}
        onSubmit={(delaySec) => void submitPower(delaySec)}
      />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
