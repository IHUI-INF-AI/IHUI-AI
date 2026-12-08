// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '@ihui/types'

import { FONT_WEIGHTS, rnGeometry, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { BackChevron } from '../../components/BackChevron'
import { GlassPage } from '../../components/GlassPage'

import { Tappable } from '@ihui/ui-native'

/**
 * SpecScreen 规范模板库(共享层)
 *
 * 2026-09-15 承接 mobile-rn SpecScreen 1:1 迁移(M3 web /spec 移动端原生入口):
 * - 结构:顶部导航行(返回 + 标题 + 刷新)→ 提示条(可选生成入口)
 *   → 模板卡(名称/id 徽章/描述/章节 tags)→ footer 扩展区
 * - 平台无关:API(listSpecTemplates)、Alert、导航由 wrapper 注入;
 *   2026-12-06 起 RN/小程序把原生 SpecGeneratePanel 放进 footer,直接调
 *   POST /api/spec/generate,与 Web 共用同一接口和默认工作区,不再跳 WebView。
 *   onGenerate 仅保留给有独立生成入口的宿主,缺省时不渲染入口。
 * - 样式:getTokens(colorScheme) 语义 token(零 hex),对齐原屏 tailwind 间距(dp)
 * - i18n:复用 spec 与 common 既有 key
 */

/** 规格模板展示项(结构对齐 @ihui/api-client SpecTemplate,wrapper 直接传入) */
export interface SpecTemplateItem {
  id: string
  name: string
  description: string
  sections: string[]
}

export interface SpecScreenProps {
  t: TFunction
  templates: SpecTemplateItem[]
  loading: boolean
  /** 头部刷新(重新拉取模板列表) */
  onReload: () => void
  /** 独立生成入口(可选;RN 已改用 footer 原生面板,不再传此回调) */
  onGenerate?: () => void
  /**
   * 模板列表之后的扩展区(2026-12-06):RN/小程序把原生 Spec 生成面板放这里,
   * 与模板库共用同一个 ScrollView,不另起一张嵌套滚动页。
   */
  footer?: ReactNode
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** SpecScreen 规范模板库(props 注入式跨端组件) */
export function SpecScreen({
  t,
  templates,
  loading,
  onReload,
  onGenerate,
  footer,
  onBack,
  colorScheme = 'light',
}: SpecScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <GlassPage
      style={styles.container}
      header={
        <Header
          title={t('spec.title')}
          onBack={onBack}
          backLabel={t('common.back')}
          colorScheme={colorScheme}
          styles={styles}
          right={
            <Tappable
              onPress={onReload}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('common.retry')}
            >
              <Text style={styles.headerAction}>{t('common.retry')}</Text>
            </Tappable>
          }
        />
      }
    >
      {/* 说明条:生成已原生接入;onGenerate 仅给需要独立入口的宿主 */}
      <View style={styles.hintBar}>
        <Text style={styles.hintText}>{t('spec.desktopHint')}</Text>
        {onGenerate ? (
          <Tappable
            onPress={onGenerate}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('spec.generateEntry')}
          >
            <Text style={styles.hintAction}>{t('spec.generateEntry')}</Text>
          </Tappable>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {loading ? (
          <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
        ) : templates.length === 0 ? (
          <EmptyState title={t('spec.empty')} colorScheme={colorScheme} />
        ) : (
          <View style={styles.stackGapLg}>
            {templates.map((tpl) => (
              <View key={tpl.id} style={styles.card}>
                <View style={styles.headRow}>
                  <Text style={styles.tplName}>{tpl.name}</Text>
                  <View style={styles.idBadge}>
                    <Text style={styles.idBadgeText}>{tpl.id}</Text>
                  </View>
                </View>
                <Text style={styles.tplDesc}>{tpl.description}</Text>
                {tpl.sections.length > 0 ? (
                  <View style={styles.tagRow}>
                    {tpl.sections.map((sec) => (
                      <View key={sec} style={styles.tag}>
                        <Text style={styles.tagText}>{sec}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        )}
        {footer}
      </ScrollView>
    </GlassPage>
  )
}

// ── 私有:顶部导航行(返回箭头 + 标题 + 右侧动作,对齐共享层 Header 范式) ──

function Header({
  title,
  onBack,
  backLabel,
  colorScheme,
  right,
  styles,
}: {
  title: string
  onBack: () => void
  backLabel: string
  colorScheme: 'light' | 'dark'
  right?: ReactNode
  styles: ReturnType<typeof createStyles>
}) {
  return (
    <GlassPage.Header>
      <BackChevron onPress={onBack} label={backLabel} colorScheme={colorScheme} />
      <Text numberOfLines={1}>{title}</Text>
      <View style={styles.headerSide}>{right}</View>
    </GlassPage.Header>
  )
}

/**
 * 样式:对齐原屏 tailwind 间距(数值即 dp)。
 * 全部颜色走 AppThemeTokens 语义 token,零 hex。
 */
function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    },
    pressed: {
      opacity: 0.7,
    },
    /* 顶部导航行 */
    headerBar: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 44,
      paddingHorizontal: rnSpacing['sm-loose'],
    },
    headerBackBtn: {
      width: rnGeometry.tapBox,
      height: rnGeometry.tapBox,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerIcon: {
      color: tk.brand.DEFAULT,
    },
    headerTitle: {
      flex: 1,
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.DEFAULT,
      textAlign: 'center',
    },
    headerSide: {
      minWidth: 32,
      alignItems: 'flex-end',
    },
    headerAction: {
      fontSize: rnType.body.size, // text-sm
      color: tk.brandAccent.deep, // text-orange-600 dark:text-orange-400 → 共享层强调色
    },
    /* 桌面提示条 */
    hintBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginHorizontal: rnSpacing.lg, // mx-4
      borderRadius: rnRadius.md, // rounded-md
      paddingHorizontal: rnSpacing.md, // px-3
      paddingVertical: rnSpacing.sm, // py-2
      backgroundColor: tk.warning.orangeLight, // bg-amber-50 dark:bg-amber-900/20
    },
    hintText: {
      flex: 1,
      fontSize: rnType.label.size, // text-xs
      color: tk.warning.amberText, // text-amber-700 dark:text-amber-300
    },
    hintAction: {
      fontSize: rnType.label.size, // text-xs
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brandAccent.deep,
    },
    /* 滚动区 */
    scrollContent: {
      padding: rnSpacing.lg,
    },
    stackGapLg: {
      gap: rnSpacing.md, // gap-3
    },
    /* 模板卡 */
    card: {
      borderRadius: rnRadius.lg, // rounded-lg
      borderWidth: 1,
      borderColor: 'transparent', // border-gray-200
      padding: rnSpacing.md, // p-3
      backgroundColor: tk.surface.card,
    },
    headRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm, // gap-2
    },
    tplName: {
      fontSize: rnType.body.size, // text-sm
      fontWeight: FONT_WEIGHTS.medium, // font-medium
      color: tk.text.primary, // dark:text-neutral-100
    },
    idBadge: {
      borderRadius: rnRadius.md, // rounded-md
      paddingHorizontal: rnSpacing['xs-loose'], // px-1.5
      paddingVertical: rnSpacing['2xs'], // py-0.5
      backgroundColor: tk.surface.muted, // bg-gray-100 dark:bg-neutral-800
    },
    idBadgeText: {
      fontSize: rnType.badge.size, // text-[10px]
      color: tk.text.secondary, // text-gray-500 dark:text-neutral-400
    },
    tplDesc: {
      fontSize: rnType.label.size, // text-xs
      marginTop: rnSpacing.xs, // mt-1
      color: tk.text.secondary, // text-gray-500 dark:text-neutral-400
    },
    tagRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginTop: rnSpacing.sm, // mt-2
      gap: rnSpacing['xs-loose'], // gap-1.5
    },
    tag: {
      borderRadius: rnRadius.md, // rounded-md
      paddingHorizontal: rnSpacing['xs-loose'], // px-1.5
      paddingVertical: rnSpacing['2xs'], // py-0.5
      backgroundColor: tk.brandAccent.light, // bg-orange-50 dark:bg-orange-900/30 → 共享层强调色浅底
    },
    tagText: {
      fontSize: rnType.badge.size, // text-[10px]
      color: tk.brandAccent.deep, // text-orange-600 dark:text-orange-300
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
