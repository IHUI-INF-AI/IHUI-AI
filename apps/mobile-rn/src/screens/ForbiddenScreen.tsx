// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ForbiddenScreen — 原生 403 状态页。
 *
 * Web `/forbidden` 是权限不足时的落地页；App 内保留同语义原生屏，
 * 不把状态页塞进 WebView，也不留死链。
 */

import { ShieldAlert } from 'lucide-react-native'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { StyleSheet, Text, View } from 'react-native'
import { Tappable } from '@ihui/ui-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { tokens } from '../theme/active-tokens'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

export function ForbiddenScreen() {
  const navigation = useNavigation<NavigationProp>()
  const insets = useSafeAreaInsets()
  const tk = tokens
  return (
    <View style={[styles.shell, { backgroundColor: tk.surface.bg, paddingTop: insets.top }]}>
      <View style={styles.center}>
        <ShieldAlert size={48} color={tk.text.secondary} />
        <Text style={[styles.title, { color: tk.text.primary }]}>没有访问权限</Text>
        <Text style={[styles.hint, { color: tk.text.secondary }]}>
          当前账号无权访问这个页面。请联系管理员开通权限，或返回首页继续使用其他功能。
        </Text>
        <Tappable
          onPress={() => navigation.reset({ index: 0, routes: [{ name: 'Main' }] })}
          style={[styles.button, { backgroundColor: tk.brand.cta }]}
        >
          <Text style={{ color: tk.brand.ctaForeground }}>回到首页</Text>
        </Tappable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  // 2026-12-14:以下由裸字面量收编到档位(gap 12 / paddingHorizontal 32 / fontSize 20·14 /
  // fontWeight '700' / borderRadius 8 / paddingHorizontal 20 / paddingVertical 10 / marginTop 8),
  // 此前是不接 design-tokens 的端壳屏,手写数字不随字号缩放档联动。
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing.md,
    paddingHorizontal: rnSpacingFor.pagePadX,
  },
  title: { fontSize: rnType.heading.size, lineHeight: rnType.heading.lineHeight, fontWeight: FONT_WEIGHTS.bold },
  hint: { fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight, textAlign: 'center' },
  button: {
    borderRadius: rnRadiusFor.control,
    paddingHorizontal: rnSpacing.xl,
    paddingVertical: rnSpacing['sm-loose'],
    marginTop: rnSpacing.sm,
  },
})
