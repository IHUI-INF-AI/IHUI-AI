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
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState, ScrollView, Text, View } from 'react-native'
import { AppModal } from '../components/common/AppModal'
import { RemotePreview } from '../components/remote/RemotePreview'
import {
  Button,
  CARD_PADDING,
  Tappable,
  Refreshable,
  cardSurface,
} from '@ihui/ui-native'
import { useIsFocused, useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ChevronRight, KeyRound, Monitor, Power, RefreshCw, Smartphone } from 'lucide-react-native'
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
import { fetchApi } from '@ihui/api-client'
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

/** 与 GET /api/remote/devices 返回字段一致：同账号下正在待命、可被接管的设备。 */
type OnlineDevice = {
  deviceId: string
  name: string
  platform: string
  width: number | null
  height: number | null
  connectedAt: number
  viewers: number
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
  const [devices, setDevices] = useState<OnlineDevice[]>([])
  const [known, setKnown] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const aliveRef = useRef(true)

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
      setDevices([])
      return
    }
    try {
      // 走统一客户端而不是裸 fetch:401 时由 api-client 自动续期并重试。
      // 裸 fetch 的旧写法在 access token 过期时只会得到 401,页面笼统报「读取失败」,
      // 用户不知道是 token 过期还是网络坏(2026-12-06 模拟器实测)。
      const r = await fetchApi<OnlineDevice[]>('/api/remote/devices')
      if (!aliveRef.current) return
      if (r.success && Array.isArray(r.data)) {
        setDevices(r.data)
        setError('')
      } else if (r.status === 401 || r.status === 403) {
        setError('登录已过期：到「我的」重新登录一次就能看到电脑')
      } else {
        setError('设备列表读取失败，稍后自动重试')
      }
    } catch {
      if (aliveRef.current) setError('网络不通，检查手机与电脑是否在同一网络')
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
                  width: 40,
                  height: 40,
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
                    style={[faint, { fontSize: rnType.caption.size, flexShrink: 1, textAlign: 'left' }]}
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
          <View className="items-center gap-2 py-10">
            <Monitor size={ICON_SIZES['4xl']} color={tokens.text.tertiary} />
            <Text className="text-sm" style={dim}>
              同账号下还没有待命的电脑
            </Text>
            <Text className="text-center text-xs" style={faint}>
              桌面端开机并在后台自动待命后会自动出现在这里，每 3 秒刷新一次
            </Text>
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
              <Tappable
                key={device.deviceId}
                onPress={() => open(device)}
                accessibilityLabel={`连接 ${device.name}`}
                style={[cardSurface(tokens), { gap: rnSpacing.md, padding: CARD_PADDING }]}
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
                      width: 40,
                      height: 40,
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
            )
          })
        )}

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
              width: 40,
              height: 40,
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
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
