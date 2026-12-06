// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { Link2, Link2Off } from 'lucide-react-native'
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'

import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'
import { BackChevron } from '../../components/BackChevron'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

/**
 * ConnectedAccountsScreen — 跨端共享「已连接账户屏」(门 39 六屏共享化第一批)。
 *
 * 为什么进共享层:守门 39 的屏级共享维(V2)要求 RN 有 `@ihui/rn-app` import 的同时
 * `packages/app` 有同名共享屏 —— 本文件是 `apps/mobile-rn/src/screens/ConnectedAccountsScreen.tsx`
 * 的 UI 下沉(照 `features/payment/PaymentScreen.tsx` 的 props 注入式,wrapper 只留
 * API 调用 / 打开浏览器 / 二次确认弹层 / i18n 与主题注入)。
 *
 * 平台无关边界:
 *  - 导航:只收 `onBack`;
 *  - 数据:`bindings` 由平台按 `GET /api/auth/bindings` 取回并**先做好时间格式化**
 *    (`createdAtText`)后注入,共享层不依赖 `@ihui/api-client`;
 *  - 未绑定时的「去网页绑定」是平台能力(打开外部浏览器),共享层只发 `onBindOnWeb`;
 *  - 解绑二次确认属平台能力(`appAlert`),共享层只发 `onUnbind(binding)`。
 */
/** 平台标识 → i18n 文案键(未知平台回落原值) */
function platformLabelKey(platform: string): string {
  if (platform === 'wechat') return 'connectedAccounts.platformWechat'
  if (platform === 'github') return 'connectedAccounts.platformGithub'
  if (platform === 'google') return 'connectedAccounts.platformGoogle'
  return ''
}

/** 已知平台档(固定顺序渲染;未在档内的绑定归入「其他」区)。 */
export const KNOWN_ACCOUNT_PLATFORMS = ['wechat', 'github', 'google'] as const

/** 绑定行(平台注入;时间已格式化为 `createdAtText`)。 */
export interface ConnectedAccountBinding {
  id: string
  platform: string
  /** 平台侧格式化好的绑定时间文本 */
  createdAtText: string
}

/** 平台显示名;未知平台回落原始标识。 */
export function accountPlatformLabel(t: TFunction, platform: string): string {
  const key = platformLabelKey(platform)
  return key ? t(key) : platform
}

export interface ConnectedAccountsScreenProps {
  t: TFunction
  bindings: ConnectedAccountBinding[]
  loading: boolean
  /** 错误态文案(非空则渲染错误态 + 重试钮) */
  error: string | null
  /** 正在解绑的绑定 id(置忙禁用);空值 = 无 */
  unbindingId: string | null
  onRefresh: () => void
  /** 解绑回调(平台注入:先弹二次确认,确认后调 DELETE /api/auth/bindings/:id) */
  onUnbind: (binding: ConnectedAccountBinding) => void
  /**
   * 「去绑定」回调(平台注入)。2026-12-06 起带 platform 参数:Web 三平台各自跳
   * `/api/auth/<platform>?redirect=...`,一处回调要能区分平台;RN 端无参函数仍可赋值。
   */
  onBindOnWeb: (platform: string) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  /**
   * 文案覆盖(可选,2026-12-06 增补)。
   * Web 的这页词条在 `settings.connectedAccounts*` 命名空间下(11 键),
   * mobile/miniapp 在顶层 `connectedAccounts.*`;两边键位不同源,若屏内硬取其中一套,
   * 另一套就会显示键名。故留覆盖槽,由宿主按自己词条注入,屏内保持原默认。
   */
  labels?: ConnectedAccountsLabels
  /** 平台显示名(可选,2026-12-06 增补;Web 三平台是硬编码中文名,不走 i18n 键) */
  platformLabelOf?: (platform: string) => string
}

export interface ConnectedAccountsLabels {
  title?: string
  subtitle?: string
  refresh?: string
  retry?: string
  unbound?: string
  boundAt?: string
  bind?: string
  unbind?: string
  webBindHint?: string
}

export function ConnectedAccountsScreen({
  t,
  bindings,
  loading,
  error,
  unbindingId,
  onRefresh,
  onUnbind,
  onBindOnWeb,
  onBack,
  colorScheme = 'light',
  labels,
  platformLabelOf,
}: ConnectedAccountsScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  // 文案取值:宿主覆盖优先,否则回落 mobile/miniapp 的 connectedAccounts.* 默认键
  const L = {
    title: labels?.title ?? t('connectedAccounts.title'),
    subtitle: labels?.subtitle ?? t('connectedAccounts.subtitle'),
    refresh: labels?.refresh ?? t('connectedAccounts.refresh'),
    retry: labels?.retry ?? t('connectedAccounts.retry'),
    unbound: labels?.unbound ?? t('connectedAccounts.unbound'),
    boundAt: labels?.boundAt ?? t('settings.connectedAccountsBoundAt'),
    bind: labels?.bind ?? t('connectedAccounts.bindOnWeb'),
    unbind: labels?.unbind ?? t('settings.connectedAccountsUnbind'),
    webBindHint: labels?.webBindHint ?? t('connectedAccounts.webBindHint'),
  }
  const platformName = (platform: string) =>
    platformLabelOf ? platformLabelOf(platform) : accountPlatformLabel(t, platform)

  const extraBindings = bindings.filter(
    (b) => !KNOWN_ACCOUNT_PLATFORMS.some((p) => p === b.platform),
  )

  return (
    <GlassScreen
      style={styles.container}
      header={
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{L.title}</Text>
        </GlassHeader>
      }
    >
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Link2 size={16} color={tk.text.secondary} />
            <Text style={styles.cardTitle}>{L.title}</Text>
            {L.refresh ? (
              <TouchableOpacity
                style={styles.refresh}
                onPress={onRefresh}
                disabled={loading}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={L.refresh}
              >
                <Text style={styles.link}>{L.refresh}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          {L.subtitle ? <Text style={styles.muted}>{L.subtitle}</Text> : null}

          {loading ? (
            <ActivityIndicator style={styles.loading} color={tk.text.secondary} />
          ) : error ? (
            <View style={styles.centerBox}>
              <Text style={styles.error}>{error}</Text>
              {L.retry ? (
                <TouchableOpacity
                  style={styles.outlineButton}
                  onPress={onRefresh}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={L.retry}
                >
                  <Text style={styles.outlineText}>{L.retry}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : (
            <>
              {KNOWN_ACCOUNT_PLATFORMS.map((platform) => {
                const binding = bindings.find((b) => b.platform === platform)
                return (
                  <View key={platform} style={styles.row}>
                    <View style={styles.rowMain}>
                      <Text style={styles.platformName}>{platformName(platform)}</Text>
                      <Text style={styles.meta}>
                        {binding
                          ? `${L.boundAt}: ${binding.createdAtText}`
                          : L.unbound}
                      </Text>
                    </View>
                    {binding ? (
                      <TouchableOpacity
                        style={styles.outlineButtonSmall}
                        onPress={() => onUnbind(binding)}
                        disabled={unbindingId === binding.id}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityLabel={L.unbind}
                      >
                        <Link2Off size={13} color={tk.danger.deepText} />
                        <Text style={styles.dangerLink}>
                          {L.unbind}
                        </Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={styles.button}
                        onPress={() => onBindOnWeb(platform)}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityLabel={L.bind}
                      >
                        <Link2 size={13} color={tk.brand.ctaForeground} />
                        <Text style={styles.buttonText}>{L.bind}</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )
              })}
              {extraBindings.map((binding) => (
                <View key={binding.id} style={styles.row}>
                  <View style={styles.rowMain}>
                    <Text style={styles.platformName}>
                      {platformName(binding.platform)}
                    </Text>
                    <Text style={styles.meta}>
                      {L.boundAt}: {binding.createdAtText}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.outlineButtonSmall}
                    onPress={() => onUnbind(binding)}
                    disabled={unbindingId === binding.id}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={L.unbind}
                  >
                    <Link2Off size={13} color={tk.danger.deepText} />
                    <Text style={styles.dangerLink}>{L.unbind}</Text>
                  </TouchableOpacity>
                </View>
              ))}
              {L.webBindHint ? <Text style={styles.hint}>{L.webBindHint}</Text> : null}
            </>
          )}
        </View>
      </ScrollView>
    </GlassScreen>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: { paddingHorizontal: rnSpacing['sm-loose'], paddingBottom: rnSpacing.sm },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.display.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    body: { padding: rnSpacing.md, gap: rnSpacing.md, paddingBottom: rnSpacing['3xl'] },
    card: {
      padding: rnSpacing.lg,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.card,
      gap: rnSpacing['sm-loose'],
    },
    cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
    cardTitle: {
      flex: 1,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    refresh: { paddingVertical: rnSpacing['2xs'], paddingHorizontal: rnSpacing.xs },
    link: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    muted: { fontSize: rnType.bodySm.size, color: tk.text.secondary, lineHeight: 19 },
    hint: {
      fontSize: rnType.label.size,
      color: tk.text.medium,
      lineHeight: 17,
      marginTop: rnSpacing['2xs'],
    },
    error: { fontSize: rnType.bodySm.size, color: tk.danger.deepText },
    loading: { paddingVertical: rnSpacing.lg },
    centerBox: { alignItems: 'center', gap: rnSpacing.sm, paddingVertical: rnSpacing.lg },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['sm-loose'],
      padding: rnSpacing.md,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.bg,
    },
    rowMain: { flex: 1, gap: rnSpacing['2xs'] },
    platformName: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    meta: { fontSize: rnType.label.size, color: tk.text.medium },
    button: {
      height: rnControlHeight.compact,
      paddingHorizontal: rnSpacing['sm-loose'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.xs,
    },
    buttonText: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    outlineButtonSmall: {
      height: rnControlHeight.compact,
      paddingHorizontal: rnSpacing['sm-loose'],
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.danger.DEFAULT,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.xs,
    },
    dangerLink: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.danger.deepText,
    },
    outlineButton: {
      height: rnControlHeight.regular,
      paddingHorizontal: rnSpacing.lg,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.medium,
      alignItems: 'center',
      justifyContent: 'center',
    },
    outlineText: { fontSize: rnType.body.size, color: tk.text.primary },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

