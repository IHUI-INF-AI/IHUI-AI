// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 设备与派单屏(mobile-rn 宿主壳)。
 *
 * 渲染、取数、配对码、委派、任务审核、diff 逐文件收下/回退全部委托共享屏
 * `@ihui/rn-app/features/devices/DevicesScreen`(与小程序 pkg-user/devices 同一份实现)。
 * 本文件只保留平台侧四件事:
 * - 轻提示:走端内 host-toast 通道(useHostPorts().onToast),与其它共享屏壳同一条腿
 * - 不可逆动作确认:撤销设备用原生 appAlert 包成 Promise<boolean>
 * - 返回:react-navigation 的 goBack(共享屏自带 PageShell 页头与 BackChevron)
 * - 远程控制电脑入口:该路由只有原生端有,走共享屏 renderTopSlot 注入,不传则共享屏不渲染
 *
 * 此前本屏自带一份 916 行实现(自建 StyleSheet + 自取 api-client),与共享屏 760 行同题两份;
 * 端内版唯一多出来的能力就是上面第四件(远程控制入口),已用注入位保留。
 */
import { useCallback } from 'react'
import { Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ChevronRight, MonitorSmartphone } from 'lucide-react-native'
import { ICON_SIZES, FONT_WEIGHTS, rnSpacing, rnType } from '@ihui/design-tokens'
import { Tappable, cardSurfaceRaised } from '@ihui/ui-native'
import { DevicesScreen as SharedDevicesScreen } from '@ihui/rn-app/features/devices/DevicesScreen'
import { appAlert } from '../components/BottomPops'
import { useHostPorts } from '../host/use-host-ports'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { tokens } from '../theme/active-tokens'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

// 卡片表面走唯一出口:此前这里手写「surface.card + 圆角 + 1px 描边」三件套(padding 14 / marginBottom 12
// 也是裸值),正是 cardSurface 收编要清掉的那一型;入口卡是首屏首个动作,取 raised 的 default 描边档
// (暗色下 subtle 白 8% 在近黑页底上几乎不可见)。
const CARD_STYLE = {
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  gap: rnSpacing['sm-loose'],
  marginBottom: rnSpacing.md,
  padding: rnSpacing.md,
  ...cardSurfaceRaised(tokens, 'default'),
}

export function DevicesScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const { onNavigate, onToast } = useHostPorts()

  /** 共享屏只负责问(题/文/确认词),弹窗形态由宿主决定 —— 原生用 appAlert */
  const onConfirm = useCallback(
    (title: string, message: string, confirmText: string) =>
      new Promise<boolean>((resolve) => {
        appAlert(title, message, [
          { text: t('common.cancel'), style: 'cancel', onPress: () => resolve(false) },
          { text: confirmText, style: 'destructive', onPress: () => resolve(true) },
        ])
      }),
    [t],
  )

  /** 远程控制入口:只有原生端有该路由(手机接管同账号在线电脑的实时画面) */
  const renderTopSlot = useCallback(
    () => (
      <Tappable
        accessibilityRole="button"
        accessibilityLabel={t('devices.remoteA11y')}
        onPress={() => onNavigate('Remote')}
        style={CARD_STYLE}
      >
        <MonitorSmartphone size={ICON_SIZES.lg} color={tokens.text.primary} />
        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontSize: rnType.body.size,
              lineHeight: rnType.body.lineHeight,
              fontWeight: FONT_WEIGHTS.semibold,
              color: tokens.text.primary,
            }}
          >
            {t('devices.remoteTitle')}
          </Text>
          <Text
            style={{
              marginTop: rnSpacing['2xs'],
              fontSize: rnType.label.size,
              lineHeight: rnType.label.lineHeight,
              color: tokens.text.secondary,
            }}
          >
            {t('devices.remoteHint')}
          </Text>
        </View>
        <ChevronRight size={ICON_SIZES.md} color={tokens.text.secondary} />
      </Tappable>
    ),
    [onNavigate, t],
  )

  return (
    <SharedDevicesScreen
      t={t}
      colorScheme={resolvedTheme}
      onBack={() => navigation.goBack()}
      onToast={onToast}
      onConfirm={onConfirm}
      renderTopSlot={renderTopSlot}
    />
  )
}

// 导航器与既有测试按默认导出接(改具名会连带改 RootNavigator 与 devices-screen.test,
// 那两处不在本笔范围);具名导出同时保留,供共享屏壳同族统一写法使用。
export default DevicesScreen
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
