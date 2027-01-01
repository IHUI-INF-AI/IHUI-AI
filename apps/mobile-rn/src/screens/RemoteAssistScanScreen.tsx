// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

// 平台特有:依赖 expo-camera 相机与条码扫描 API,不进共享层。
import { useCallback, useEffect, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useIsFocused, useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { CameraView, useCameraPermissions } from '@/platform/camera'
import {
  isValidRemotePairCode,
  normalizeRemotePairCode,
} from '@ihui/shared/constants/remote-pairing'
import { Button, openAppSettings } from '@ihui/ui-native'
import { BackChevron } from '@ihui/rn-app'
import {
  FONT_WEIGHTS,
  STROKE_WIDTH,
  rnCssLight,
  rnRadiusFor,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'
import { useTheme } from '../context/ThemeContext'
import { tokens } from '../theme/active-tokens'
import { appAlert } from '../components/BottomPops'
import { WEB_BASE_URL } from '../lib/config'
import { lockRemoteLandscape } from '../lib/remote-orientation'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** 从二维码文本里提取协助码：支持纯 8 位码，也兼容 ?pairCode=XXX / ?code=XXX 链接。 */
function extractPairCode(data: string): string {
  const direct = normalizeRemotePairCode(data)
  if (isValidRemotePairCode(direct)) return direct
  try {
    const url = new URL(data)
    const fromQuery = normalizeRemotePairCode(
      url.searchParams.get('pairCode') ?? url.searchParams.get('code'),
    )
    if (isValidRemotePairCode(fromQuery)) return fromQuery
  } catch {
    // 不是链接，按普通文本继续判断
  }
  return ''
}

/**
 * 扫描电脑端「本机协助码」二维码：识别出 8 位协助码后进入远控页并自动连接，
 * 让不是同一账号的手机用户不必手工输入。
 */
export function RemoteAssistScanScreen() {
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const isFocused = useIsFocused()
  const [permission, requestPermission] = useCameraPermissions()
  const [hint, setHint] = useState('')
  const busyRef = useRef(false)
  const autoRequestedRef = useRef(false)
  // 已扫到有效码后页面即将替换成远控屏，保持相机释放前的忙碌锁
  const lockedRef = useRef(false)

  useEffect(() => {
    if (!permission) return
    if (permission.status === 'undetermined' && permission.canAskAgain !== false) {
      if (autoRequestedRef.current) return
      autoRequestedRef.current = true
      void requestPermission()
    }
  }, [permission, requestPermission])

  const handleScanned = useCallback(
    ({ data }: { data: string }) => {
      if (busyRef.current || lockedRef.current) return
      const code = extractPairCode(data)
      if (!code) {
        busyRef.current = true
        setHint('这不是有效的协助码，请对准电脑端「本机协助码」卡片上的二维码')
        appAlert('无法识别协助码', '请对准电脑端「本机协助码」卡片上的二维码重试', [
          {
            text: '继续扫描',
            onPress: () => {
              busyRef.current = false
              setHint('')
            },
          },
        ])
        return
      }
      lockedRef.current = true
      lockRemoteLandscape()
      navigation.replace('RemoteControl', {
        url: `${WEB_BASE_URL}/remote?pairCode=${encodeURIComponent(code)}`,
        title: '协助码连接',
        immersive: true,
      })
    },
    [navigation],
  )

  if (!permission) {
    return (
      <View style={styles.root}>
        <SafeAreaView style={styles.center}>
          <Text style={styles.titleWhite}>正在准备相机…</Text>
        </SafeAreaView>
      </View>
    )
  }

  if (!permission.granted) {
    const denied = permission.status === 'denied'
    return (
      <View style={styles.root}>
        <SafeAreaView style={styles.center}>
          <Text style={styles.titleWhite}>扫一扫协助码</Text>
          <Text style={styles.hintWhite}>
            {denied
              ? '相机权限已被拒绝，请到系统设置中允许智汇AI使用相机后再来扫码。'
              : '需要使用相机扫描电脑端显示的协助码二维码，只用于识别协助码。'}
          </Text>
          {denied ? (
            <Button
              variant="default"
              size="default"
              style={styles.cta}
              onPress={() => void openAppSettings()}
              accessibilityRole="button"
            >
              去系统设置开启
            </Button>
          ) : (
            <Button
              variant="default"
              size="default"
              style={styles.cta}
              onPress={() => void requestPermission()}
              accessibilityRole="button"
            >
              允许使用相机
            </Button>
          )}
          <Button variant="ghost" size="default" onPress={() => navigation.goBack()}>
            取消
          </Button>
        </SafeAreaView>
      </View>
    )
  }

  return (
    <View style={styles.root}>
      {isFocused ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={lockedRef.current ? undefined : handleScanned}
        />
      ) : null}
      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        <View style={styles.topBar}>
          <BackChevron
            onPress={() => navigation.goBack()}
            label="取消扫码"
            colorScheme={resolvedTheme}
            color={tokens.surface.light}
          />
          <Text style={styles.titleWhite}>扫一扫协助码</Text>
          <View style={styles.topSpacer} />
        </View>
        <View style={styles.frame} />
        <Text style={styles.hintWhite}>
          {hint || '把电脑端「本机协助码」卡片上的二维码放进框里，识别后会自动连接'}
        </Text>
      </SafeAreaView>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: tokens.gray.black },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: rnSpacing['2xl'],
    gap: rnSpacing['md-loose'],
  },
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: rnSpacing.lg,
  },
  topBar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: rnSpacing.lg,
  },
  topSpacer: { width: rnSpacing['4xl'] },
  titleWhite: {
    ...rnType.titleLg,
    color: tokens.surface.light,
    fontWeight: FONT_WEIGHTS.bold,
    textAlign: 'center',
  },
  hintWhite: {
    ...rnType.bodySm,
    color: tokens.surface.light,
    textAlign: 'center',
    paddingHorizontal: rnSpacing['2xl'],
    textShadowColor: rnCssLight.black75,
    textShadowOffset: { width: rnSpacing.none, height: rnSpacing['2xs'] / 2 },
    textShadowRadius: 3,
  },
  frame: {
    width: rnSpacing['2xs'] * 120,
    height: rnSpacing['2xs'] * 120,
    borderRadius: rnRadiusFor.hero,
    borderWidth: STROKE_WIDTH.emphasis,
    borderColor: tokens.surface.light, // stroke-exempt: 相机取景框装饰白线(固定白线,非主题语义描边)
  },
  cta: { minWidth: rnSpacing['2xs'] * 95 },
})