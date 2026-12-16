// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { BookOpen, ChevronRight, Sparkles } from 'lucide-react-native'
import type { AboutScreenProps } from '../../types'
import { getTokens } from '../../theme/tokens'
import { aboutIcon } from './about-icons'
import { createAboutStyles } from './about-styles'
import { loadAboutContent } from './about-content'
import type { AboutFeatureEntry } from '@ihui/shared/constants'
import { assertRequiredPort } from '../../host/ports'
import { PageShell } from '../../components/PageShell'

import { Button, Tappable } from '@ihui/ui-native'
import { ICON_SIZES } from '@ihui/design-tokens'
/**
 * 「关于我们」跨端共享屏 —— RN 端与小程序端的唯一渲染真相源。
 *
 * 段落构成与顺序(Hero → 故事 → 价值观 → 平台能力 → 数字见证 → CTA → 合规/帮助入口)
 * 取自分段表 `@ihui/shared/constants/about-sections`(两端同源,不再各抄一份)。
 * 平台侧只注入取词、取色与本端真实在册出口:`t` / `colorScheme` / `onBack` /
 * `onRegister` / `onOpenPortal` / `entries`。
 */
export interface AboutEntry {
  id: string
  label: string
  onPress: () => void
}

export interface SharedAboutScreenProps extends AboutScreenProps {
  colorScheme?: 'light' | 'dark'
  /** 主 CTA(注册);未给则不渲染该按钮(平台未必有注册屏) */
  onRegister?: () => void
  /** 次 CTA(开放平台门户):承载方式属平台侧,由调用方决定 */
  onOpenPortal?: () => void
  /** 合规/帮助入口:各端把 ABOUT_ENTRY_IDS 映射到本端在册出口后传入,顺序即渲染顺序 */
  entries?: readonly AboutEntry[]
  /** 版权页脚成品文案;缺省不渲染(各端取词面不同,屏内不猜键名) */
  copyrightText?: string
  /** header 标题成品文案;缺省取 t('menu.about')。Web 词包没有 menu.about,由承载器注入 about.title */
  titleText?: string
  /** 应用版本号;缺省不渲染 hero 版本行 */
  appVersion?: string
  /**
   * 官网营销页入口(2026-12-14):`/products` `/services` `/sponsor` `/resources/affiliates`
   * 四个 web 页面在 App 端已有原生屏,从关于页给一个可点入口,App 用户不用先去浏览器。
   * 空数组即整块不渲染(与 `entries` 同口径)。
   */
  marketingEntries?: readonly AboutEntry[]
}

type Styles = ReturnType<typeof createAboutStyles>

function Chip({
  label,
  tone,
  color,
  styles,
}: {
  label: string
  tone: 'accent' | 'plain'
  color: string
  styles: Styles
}) {
  const Icon = tone === 'accent' ? Sparkles : BookOpen
  return (
    <View style={styles.chip}>
      <Icon size={ICON_SIZES.xs} color={color} strokeWidth={2} />
      <Text style={styles.chipText}>{label}</Text>
    </View>
  )
}

function FeatureCard({
  feature,
  title,
  desc,
  color,
  styles,
}: {
  feature: AboutFeatureEntry
  title: string
  desc: string
  color: string
  styles: Styles
}) {
  const Icon = aboutIcon(feature.icon)
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View style={styles.iconBox}>
          <Icon size={ICON_SIZES.lg} color={color} strokeWidth={2} />
        </View>
        <Text style={styles.cardTitle}>{title}</Text>
      </View>
      <Text style={styles.cardDesc}>{desc}</Text>
    </View>
  )
}

export function AboutScreen({
  t,
  onBack,
  colorScheme = 'light',
  onRegister,
  onOpenPortal,
  entries = [],
  copyrightText,
  titleText,
  appVersion,
  onNavigate,
  onToast,
  marketingEntries,
}: SharedAboutScreenProps) {
  assertRequiredPort('onNavigate', onNavigate)
  assertRequiredPort('onToast', onToast)

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createAboutStyles(tk), [tk])
  const content = loadAboutContent()
  const accent = tk.brandAccent.deep

  return (
    <PageShell
      style={styles.container}
      title={titleText ?? t('menu.about')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          <Chip label={t('about.heroBadge')} tone="accent" color={accent} styles={styles} />
          <Text style={styles.heroTitle}>{t('about.heroTitle')}</Text>
          <Text style={styles.bodyText}>{t('about.heroSubtitle')}</Text>
          {/* 版本行(2026-11-14 从 miniapp pkg-about/about 上移):原先只在该端渲染,
              而两端 hero 段其余内容完全同源 ⇒ 缺此槽位就只能整页手抄。appVersion 缺省不渲染。 */}
          {appVersion ? (
            <Text style={styles.versionText}>{t('about.version', { version: appVersion })}</Text>
          ) : null}
        </View>

        <View style={styles.card}>
          <Chip label={t('about.storyBadge')} tone="plain" color={accent} styles={styles} />
          <Text style={styles.sectionTitle}>{t('about.storyTitle')}</Text>
          <Text style={styles.bodyText}>{t('about.storyP1')}</Text>
          <Text style={styles.bodyText}>{t('about.storyP2')}</Text>
        </View>

        <View style={styles.grid}>
          {content.values.map((f) => (
            <View key={f.titleKey} style={styles.gridCell}>
              <FeatureCard
                feature={f}
                title={t(f.titleKey)}
                desc={t(f.descKey)}
                color={accent}
                styles={styles}
              />
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>{t('about.platformTitle')}</Text>
        <View style={styles.grid}>
          {content.platforms.map((f) => (
            <View key={f.titleKey} style={styles.gridCell}>
              <FeatureCard
                feature={f}
                title={t(f.titleKey)}
                desc={t(f.descKey)}
                color={accent}
                styles={styles}
              />
            </View>
          ))}
        </View>

        <View style={[styles.card, styles.statsCard]}>
          <Text style={styles.sectionTitle}>{t('about.numbersTitle')}</Text>
          <View style={styles.statsGrid}>
            {content.stats.map((s) => (
              <View key={s.valueKey} style={styles.statCell}>
                <Text style={styles.statValue}>{t(s.valueKey)}</Text>
                <Text style={styles.bodyText}>{t(s.descKey)}</Text>
              </View>
            ))}
          </View>
        </View>

        {onRegister || onOpenPortal ? (
          <View style={[styles.card, styles.ctaCard]}>
            <Text style={styles.sectionTitle}>{t('about.ctaTitle')}</Text>
            <Text style={styles.bodyText}>{t('about.ctaDesc')}</Text>
            {onRegister ? (
              <Button
                variant="default"
                className="h-auto px-0"
                style={styles.ctaPrimary}
                accessibilityLabel={t('about.ctaPrimary')}
                onPress={onRegister}
              >
                <Text style={styles.ctaPrimaryText}>{t('about.ctaPrimary')}</Text>
              </Button>
            ) : null}
            {onOpenPortal ? (
              <Button
                variant="outline"
                className="h-auto px-0"
                style={styles.ctaSecondary}
                accessibilityLabel={t('about.ctaSecondary')}
                onPress={onOpenPortal}
              >
                <Text style={styles.ctaSecondaryText}>{t('about.ctaSecondary')}</Text>
              </Button>
            ) : null}
          </View>
        ) : null}

        {/* 合规/帮助入口:entries 空即整块不渲染(2026-12-06 Web 收编)。
            Web 关于页没有这张入口表,若照旧无条件渲染标题,会多出一个没有条目的空标题,
            且 Web 词包本就没有 about.complianceTitle 键 ⇒ 条件渲染同时避免取词即抛。 */}
        {entries.length > 0 ? (
          <>
            <Text style={styles.sectionTitle}>{t('about.complianceTitle')}</Text>
            <View style={styles.card}>
              {entries.map((entry) => (
                <Tappable
                  key={entry.id}
                  style={styles.entryRow}
                  accessibilityRole="button"
                  accessibilityLabel={entry.label}
                  onPress={entry.onPress}
                >
                  <Text style={styles.itemLabel}>{entry.label}</Text>
                  <ChevronRight size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
                </Tappable>
              ))}
            </View>
          </>
        ) : null}

        {/* 官网营销页入口(2026-12-14):四个营销页在 App 已有原生屏,这里给可点入口。 */}
        {marketingEntries && marketingEntries.length > 0 ? (
          <>
            <Text style={styles.sectionTitle}>{t('about.marketingTitle')}</Text>
            <View style={styles.card}>
              {marketingEntries.map((entry) => (
                <Tappable
                  key={entry.id}
                  style={styles.entryRow}
                  accessibilityRole="button"
                  accessibilityLabel={entry.label}
                  onPress={entry.onPress}
                >
                  <Text style={styles.itemLabel}>{entry.label}</Text>
                  <ChevronRight size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
                </Tappable>
              ))}
            </View>
          </>
        ) : null}

        {/* 版权页脚(2026-11-14 从 miniapp pkg-about/about 上移):原先只在小程序页有,
            而该页的 about.copyright 键在全部词包里都不存在 ⇒ 实际渲染的是裸键。
            承载改由调用方传 copyrightText(已解析的成品文案),屏内不猜键名。 */}
        {copyrightText ? (
          <View style={styles.footer}>
            <Text style={styles.footerText}>{copyrightText}</Text>
          </View>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
