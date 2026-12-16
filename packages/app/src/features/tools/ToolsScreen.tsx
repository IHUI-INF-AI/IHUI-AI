// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { AlertTriangle, ArrowRight, Code, Wrench, Zap } from 'lucide-react-native'
import { ScrollView, Text, View } from 'react-native'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { BackChevron } from '../../components/BackChevron'
import { BrandHero } from '../../components/BrandHero'
import { SectionHeader } from '../../components/SectionHeader'
import { createToolsStyles } from './tools-styles'
import { PageShell } from '../../components/PageShell'
import { EmptyState } from '../../components/ScreenStates'

import { Button, Tappable, Refreshable } from '@ihui/ui-native'
import { ICON_SIZES } from '@ihui/design-tokens'
/** 工具分类(与 web /api/tools 的 category 字段同枚举)。 */
export type ToolCategory = 'ai' | 'dev' | 'efficiency'

/** 工具行(形状对齐 @ihui/api-client ToolItem,共享层独立声明不依赖 api-client)。 */
export interface ToolRow {
  id: string
  name: string
  description: string
  url: string
  category: ToolCategory
}

export interface ToolsScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  loading?: boolean
  error?: string | null
  tools?: ToolRow[]
  onRefresh?: () => void
  /** 点卡片打开工具(web 端 <Link href={tool.url}>;RN 薄壳落 Linking/站内路由)。 */
  onOpenTool: (tool: ToolRow) => void
  /**
   * 分类内每行卡片数。移动端不传（1 列）；
   * Web 端传 3 对齐原页面 min-[640px]:2 / min-[1024px]:3。
   */
  numColumns?: number
  /** Web 承载器自带页头时置真,屏不画返回键与标题(2026-12-07 收编)。 */
  hideHeader?: boolean
  /** Web 承载器自带页面底色与内衬时置真:屏不铺 surface.bg、滚动内衬归零(2026-12-07 逐像素收尾)。 */
  hideBackground?: boolean
}

/** 按每行 n 个切行,供 flex 行布局使用(n<=1 时每项独占一行)。 */
function chunkRows<T>(arr: readonly T[], n: number): T[][] {
  if (n <= 1) return arr.map((x) => [x])
  const out: T[][] = []
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n))
  return out
}

/** 三分类渲染序与图标(按行为规格 web CATEGORIES:ai/dev/efficiency + Zap/Code/Wrench)。 */
const CATEGORIES: {
  key: ToolCategory
  labelKey: 'toolsPage.categoryAi' | 'toolsPage.categoryDev' | 'toolsPage.categoryEfficiency'
  Icon: typeof Zap
}[] = [
  { key: 'ai', labelKey: 'toolsPage.categoryAi', Icon: Zap },
  { key: 'dev', labelKey: 'toolsPage.categoryDev', Icon: Code },
  { key: 'efficiency', labelKey: 'toolsPage.categoryEfficiency', Icon: Wrench },
]

/**
 * 工具中心共享屏(Wave2 2026-10-26,tools 域;对齐 web apps/web/app/(main)/tools/page.tsx)。
 *
 * 结构:页头(返回 + 标题)+ hero(标题/副题)+ 三分类区块,每区块按 category 过滤渲染
 * 卡片(图标块 + 名称 + 描述 + 右箭头),点卡片经 onOpenTool 打开 tool.url;
 * loading/error/empty 三态与 status 样板屏同构。取数(GET /api/tools)由平台薄壳承担。
 */
export function ToolsScreen({
  t,
  onBack,
  colorScheme = 'light',
  loading = false,
  error = null,
  tools,
  onRefresh,
  onOpenTool,
  numColumns = 1,
  hideHeader = false,
  hideBackground = false,
}: ToolsScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createToolsStyles(tk), [tk])

  const header = (
    <PageShell.Header>
      <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
      <Text>{t('toolsPage.title')}</Text>
    </PageShell.Header>
  )

  if (error && !loading) {
    return (
      <PageShell
        style={[styles.container, hideBackground && styles.bgTransparent]}
        header={hideHeader ? null : header}
      >
        <View style={[styles.card, styles.errorBox]}>
          <AlertTriangle size={ICON_SIZES['3xl']} color={tk.danger.DEFAULT} strokeWidth={2} />
          <Text style={styles.errorText}>{error}</Text>
          {onRefresh ? (
            <Button
              variant="default"
              className="h-auto px-0"
              style={styles.refreshBtn}
              accessibilityLabel={t('toolsPage.refresh')}
              onPress={onRefresh}
            >
              <Text style={styles.refreshText}>{t('toolsPage.refresh')}</Text>
            </Button>
          ) : null}
        </View>
      </PageShell>
    )
  }

  if (loading && !tools) {
    return (
      <PageShell
        style={[styles.container, hideBackground && styles.bgTransparent]}
        header={hideHeader ? null : header}
      >
        <ScrollView contentContainerStyle={hideBackground ? styles.scrollFlush : styles.scroll}>
          <View style={styles.skeletonTitle} />
          <View style={styles.skeletonRow} />
          <View style={styles.skeletonRow} />
          <View style={styles.skeletonRow} />
        </ScrollView>
      </PageShell>
    )
  }

  const list = tools ?? []

  return (
    <PageShell
      style={[styles.container, hideBackground && styles.bgTransparent]}
      header={hideHeader ? null : header}
    >
      <ScrollView
        contentContainerStyle={hideBackground ? styles.scrollFlush : styles.scroll}
        refreshControl={
          onRefresh ? <Refreshable refreshing={loading} onRefresh={onRefresh} /> : undefined
        }
      >
        {hideHeader ? null : (
          <BrandHero
            colorScheme={colorScheme}
            eyebrow="IHUI TOOLS"
            title={t('toolsPage.title')}
            subtitle={t('toolsPage.subtitle')}
            metric={{ value: String(list.length), label: t('toolsPage.heroCountLabel') }}
            icon={<Wrench size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
            testID="tools-hero"
          />
        )}

        {CATEGORIES.map(({ key, labelKey, Icon }) => {
          const items = list.filter((item) => item.category === key)
          return (
            <View key={key} style={styles.section}>
              <SectionHeader
                accent
                colorScheme={colorScheme}
                title={t(labelKey)}
                leading={
                  <View style={styles.sectionLeading}>
                    <Icon size={ICON_SIZES.xl} color={tk.brandAccent.deep} strokeWidth={2} />
                  </View>
                }
                testID={`tools-section-${key}`}
              />
              {items.length === 0 ? (
                /* 2026-12-15:原「虚线框 + 一行字」自绘空态收编到 EmptyState 紧凑完整档
                   (44 图标砖 + 13 标题),与全站空态同源;虚线框属另一套空态语言,不再保留。 */
                <EmptyState dense colorScheme={colorScheme} title={t('toolsPage.empty')} />
              ) : (
                <View style={styles.cardGrid}>
                  {chunkRows(items, numColumns).map((row, rowIndex) => (
                    <View key={`${key}-row-${rowIndex}`} style={styles.cardRow}>
                      {row.map((tool) => (
                        <Tappable
                          key={tool.id}
                          testID={`tool-card-${tool.id}`}
                          style={[styles.card, numColumns > 1 ? styles.cardInRow : null]}
                          accessibilityRole="button"
                          accessibilityLabel={tool.name}
                          onPress={() => onOpenTool(tool)}
                        >
                          <View style={styles.iconChip}>
                            <Icon
                              size={ICON_SIZES.lg}
                              color={tk.brandAccent.deep}
                              strokeWidth={2}
                            />
                          </View>
                          <View style={styles.cardMain}>
                            <Text style={styles.cardTitle}>{tool.name}</Text>
                            <Text style={styles.cardDesc} numberOfLines={2}>
                              {tool.description}
                            </Text>
                          </View>
                          <ArrowRight
                            size={ICON_SIZES.md}
                            color={tk.text.secondary}
                            strokeWidth={2}
                          />
                        </Tappable>
                      ))}
                      {row.length < numColumns
                        ? Array.from({ length: numColumns - row.length }).map((_, i) => (
                            <View key={`${key}-ph-${i}`} style={styles.cardPlaceholder} />
                          ))
                        : null}
                    </View>
                  ))}
                </View>
              )}
            </View>
          )
        })}
      </ScrollView>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
