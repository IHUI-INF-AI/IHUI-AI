// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * OauthPlatformScreen — 开放平台（原生）。
 *
 * 对应 Web `/oauth/platform`：本站 OAuth2 开放平台的说明页（谁能接、怎么接、授权边界）。
 * Web 侧是纯静态内容页（`page.tsx` 的 features/steps 两段 + 「我的授权」链接），
 * 没有后端取数 —— 本屏照抄同一份文字，并把「我的授权」跳转指向 App 内的
 * 账号与安全屏（`SecurityCenter`），不引外部浏览器、不嵌 Web。
 */
import { useMemo } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { PageShell, getTokens } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnSpacing, rnType, rnRadiusFor, rnSpacingFor } from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

const FEATURES: readonly { title: string; desc: string }[] = [
  {
    title: '标准 OAuth2 授权码流程',
    desc: '第三方应用走 authorize → 回调换 token，与主流平台一致。',
  },
  {
    title: '按范围授权',
    desc: '只拿到你勾选过的能力（读资料、发内容等），可随时在「账号与安全」里撤销。',
  },
  { title: '令牌可轮换', desc: 'access token 短时有效，refresh token 可轮换，泄露面可控。' },
]

const STEPS: readonly { title: string; desc: string }[] = [
  { title: '① 登记应用', desc: '在开放平台登记应用名与回调地址，拿到 client_id / client_secret。' },
  { title: '② 引导授权', desc: '把用户送到 /oauth/authorize，用户确认后带 code 回跳你的地址。' },
  { title: '③ 换票调用', desc: '用 code 换 access_token，之后按 Bearer 调开放接口。' },
]

export function OauthPlatformScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  const card = { borderWidth: 1, backgroundColor: tk.surface.card, borderColor: tk.stroke.default }
  const caption = { color: tk.text.tertiary, fontSize: rnType.caption.size }
  const body = { color: tk.text.primary, fontSize: rnType.bodySm.size }

  return (
    <PageShell
      title="开放平台"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView contentContainerStyle={styles.body}>
        <Text
          style={{
            color: tk.text.primary,
            fontSize: rnType.title.size,
            lineHeight: rnType.title.lineHeight,
            fontWeight: FONT_WEIGHTS.semibold,
          }}
        >
          让别的应用安全地用你的授权
        </Text>
        <Text style={caption}>
          开放平台把本站能力以 OAuth2 方式开放给第三方；授权范围、撤销入口都在你自己手里。
        </Text>

        <View style={[styles.card, card]}>
          <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>平台特性</Text>
          {FEATURES.map((item) => (
            <View key={item.title} style={styles.item}>
              <Text style={body}>{item.title}</Text>
              <Text style={caption}>{item.desc}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.card, card]}>
          <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>接入三步</Text>
          {STEPS.map((item) => (
            <View key={item.title} style={styles.item}>
              <Text style={body}>{item.title}</Text>
              <Text style={caption}>{item.desc}</Text>
            </View>
          ))}
        </View>

        <Tappable
          onPress={() => navigation.navigate('SecurityCenter')}
          style={[styles.primary, { borderWidth: 1, backgroundColor: tk.brand.cta, borderColor: tk.brand.cta }]}
        >
          <Text style={{ color: tk.brand.ctaForeground }}>查看我的授权</Text>
        </Tappable>

        <Text style={caption}>{t('oauthPlatform.manageHint')}</Text>
        <Tappable
          onPress={() => navigation.navigate('AdminConsole', { route: 'admin/oauth/apps' })}
          style={[styles.secondary, { borderWidth: 1, borderColor: tk.stroke.default }]}
        >
          <Text style={{ color: tk.text.primary }}>{t('oauthPlatform.manageApps')}</Text>
        </Tappable>
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.sm,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  card: { borderRadius: rnRadiusFor.card, gap: rnSpacing.sm, padding: rnSpacing.md },
  item: { gap: rnSpacing['2xs'] },
  primary: {
    alignItems: 'center',
    borderRadius: rnRadiusFor.control,
    paddingVertical: rnSpacing.sm,
  },
  secondary: {
    alignItems: 'center',
    borderRadius: rnRadiusFor.control,
    paddingVertical: rnSpacing.sm,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
