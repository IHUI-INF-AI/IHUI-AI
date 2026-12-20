// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { ICON_SIZES, FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'

import { useMemo } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { ChevronRight } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { SecuritySettingsScreenProps } from '../../types'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { cardSurface, Button, Switch, Tappable } from '@ihui/ui-native'
/** 安全设置共享屏 — props 注入式跨端组件 */
export type {
  SecuritySettingsItem,
  SecuritySettingsRow,
  SecuritySettingsSection,
} from '../../types'

export function SecuritySettingsScreen(
  props: SecuritySettingsScreenProps & { onRetry?: () => void },
) {
  const { t, sections, loading, error, onBack, onRetry } = props
  const footerLink = props.footerLink
  // 页内标题/返回条由端侧决定:小程序隐私页没有 header（showHeader=false），RN 有（true）。
  const showHeader = props.showHeader ?? true
  const colorScheme = props.colorScheme ?? 'light'
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return (
      <PageShell
        style={styles.container}
        hideHeader={!showHeader}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        {showHeader ? (
          <BrandHero
            colorScheme={colorScheme}
            eyebrow="IHUI AI"
            title={t('securitySettings.title')}
            style={{ marginBottom: rnSpacing.sm }}
            testID="security-settings-hero"
          />
        ) : null}
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      </PageShell>
    )
  }

  if (error || !sections || sections.length === 0) {
    return (
      <PageShell
        style={styles.container}
        hideHeader={!showHeader}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        {showHeader ? (
          <BrandHero
            colorScheme={colorScheme}
            eyebrow="IHUI AI"
            title={t('securitySettings.title')}
            style={{ marginBottom: rnSpacing.sm }}
            testID="security-settings-hero"
          />
        ) : null}
        <ErrorState
          message={error || t('common.empty')}
          onRetry={onRetry}
          colorScheme={colorScheme}
        />
      </PageShell>
    )
  }

  return (
    <PageShell
      style={styles.container}
      hideHeader={!showHeader}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      {showHeader ? (
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('securitySettings.title')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="security-settings-hero"
        />
      ) : null}
      <View style={styles.body}>
        {sections.map((section) => (
          <View key={section.key}>
            {section.title ? <Text style={styles.sectionTitle}>{section.title}</Text> : null}
            {section.desc || section.hint ? (
              <View style={styles.card}>
                {section.desc ? <Text style={styles.desc}>{section.desc}</Text> : null}
                {section.hint ? (
                  <Text style={[styles.desc, styles.readOnlyHint]}>{section.hint}</Text>
                ) : null}
              </View>
            ) : null}
            <View style={styles.card}>
              {section.items.map((row) => {
                const label = <Text style={styles.label}>{row.label}</Text>
                const desc = row.desc ? <Text style={styles.rowDesc}>{row.desc}</Text> : null
                // 只读形态渲染真实读数,绝不造"关掉再进来会回原值"的假开关;色调由端侧给。
                const tone =
                  row.stateTone === 'success'
                    ? tk.success.deepText
                    : row.stateTone === 'danger'
                      ? tk.danger.DEFAULT
                      : tk.text.secondary
                const stateText = (
                  <Text style={[styles.stateText, { color: tone }]}>{row.stateText ?? ''}</Text>
                )
                if (row.action) {
                  return (
                    <View key={row.key} style={styles.row}>
                      <View style={styles.rowMain}>
                        {label}
                        {desc}
                      </View>
                      {stateText}
                      <Button
                        variant="outline"
                        style={styles.actionBtn}
                        onPress={row.action.onPress}
                      >
                        <Text style={styles.actionText}>{row.action.label}</Text>
                      </Button>
                    </View>
                  )
                }
                // 整行入口(如「两步验证」→ 端内安全中心):一行只留一个意图,不与开关并存。
                if (row.onPress) {
                  return (
                    <Tappable
                      key={row.key}
                      style={styles.row}
                      onPress={row.onPress}
                      accessibilityRole="button"
                      accessibilityLabel={row.label}
                    >
                      {label}
                      <View style={styles.rowTrailing}>
                        {stateText}
                        <ChevronRight size={ICON_SIZES.md} color={tk.text.secondary} />
                      </View>
                    </Tappable>
                  )
                }
                if (row.onToggle) {
                  return (
                    <View key={row.key} style={styles.row}>
                      <View style={styles.rowMain}>
                        {label}
                        {desc}
                      </View>
                      <Switch checked={row.value} onCheckedChange={row.onToggle} />
                    </View>
                  )
                }
                return (
                  <View key={row.key} style={styles.row}>
                    <View style={styles.rowMain}>
                      {label}
                      {desc}
                    </View>
                    {stateText}
                  </View>
                )
              })}
            </View>
          </View>
        ))}
        {footerLink ? (
          <Tappable
            style={styles.footerLink}
            onPress={footerLink.onPress}
            accessibilityRole="button"
          >
            <Text style={styles.footerLinkText}>{footerLink.label}</Text>
          </Tappable>
        ) : null}
      </View>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacing.lg,
      marginBottom: rnSpacingFor.cardGap,
    },
    desc: { ...rnType.body, color: tk.text.secondary },
    readOnlyHint: { marginTop: rnSpacing.sm, color: tk.text.medium },
    stateText: { ...rnType.body, fontWeight: FONT_WEIGHTS.semibold },
    sectionTitle: {
      ...rnType.label,
      color: tk.text.secondary,
      marginBottom: rnSpacing.sm,
    },
    rowMain: { flexShrink: 1, gap: rnSpacing.xs },
    rowDesc: { ...rnType.caption, color: tk.text.medium },
    actionBtn: { flexShrink: 0 },
    actionText: { ...rnType.caption, color: tk.brand.DEFAULT },
    footerLink: { alignItems: 'center', paddingVertical: rnSpacing.lg },
    footerLinkText: { ...rnType.body, color: tk.brand.DEFAULT },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: rnSpacing.md,
    },
    // 仅「有跳转入口」的那一行使用:space-between 行里的读数默认 flexShrink:1,
    // 行宽不够时先压读数(守门 241)⇒ 读数与箭头这一组必须自己不缩。
    rowTrailing: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm, flexShrink: 0 },
    label: { ...rnType.body, color: tk.text.medium },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
