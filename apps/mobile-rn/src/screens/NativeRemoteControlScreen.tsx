// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { NativeRemoteControlScreen as SharedNativeRemoteControlScreen } from '@ihui/rn-app'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import { StatusBar } from 'expo-status-bar'
import { useCallback, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { NativeRemoteControlHud } from '../components/remote/NativeRemoteControlHud'
import { NativeRemoteControlView } from '../components/remote/NativeRemoteControlView'
import { reportNativeRemoteWsFailure, resolveNativeRemoteWsBase } from '../lib/direct-ws'
import { lockRemoteLandscape, restorePortraitOrientation } from '../lib/remote-orientation'
import { tokens } from '../theme/active-tokens'

/**
 * 手机 → 电脑 原生全屏远控（2027-12-31）。
 *
 * RN 端薄壳：共享屏负责票据/重连/ABR/HUD 状态，这里只注入 MediaCodec 原生视图与原生 HUD，
 * 并管理横屏锁定、状态栏隐藏和返回导航。文件传输、终端等高级功能仍可从
 * 「工具 → 高级功能（网页版）」回退。
 */
export function NativeRemoteControlScreen({
  deviceId,
  onOpenWebFallback,
}: {
  deviceId: string
  onOpenWebFallback: () => void
}) {
  const navigation = useNavigation()
  const [focused, setFocused] = useState(false)

  const handleExit = useCallback(() => {
    restorePortraitOrientation()
    if (navigation.canGoBack()) navigation.goBack()
  }, [navigation])

  useFocusEffect(
    useCallback(() => {
      setFocused(true)
      lockRemoteLandscape()
      return () => {
        setFocused(false)
        restorePortraitOrientation()
      }
    }, []),
  )

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      <SharedNativeRemoteControlScreen
        deviceId={deviceId}
        wsBaseUrl={resolveNativeRemoteWsBase}
        onConnectionError={reportNativeRemoteWsFailure}
        focused={focused}
        onOpenWebFallback={onOpenWebFallback}
        onExit={handleExit}
        renderView={(props) =>
          NativeRemoteControlView ? (
            <NativeRemoteControlView
              style={StyleSheet.absoluteFill}
              active={focused}
              interactive
              streamMonitor={0}
              {...props}
            />
          ) : null
        }
        renderHud={(props) => <NativeRemoteControlHud {...props} />}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: tokens.surface.dark,
  },
})
