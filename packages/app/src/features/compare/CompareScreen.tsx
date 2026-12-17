// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Rocket, Sparkles } from 'lucide-react-native'
import { ScrollView, Text, View } from 'react-native'

import {
  COMPARE_GROUPS,
  COMPETITORS,
  countIhuiCovered,
  type CellValue,
  type CompetitorConfig,
} from '@ihui/shared/data/compare-content'

import type { TFunction } from '../../types'
import { useDetailBack } from '../../hooks/use-detail-back'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { Tappable } from '@ihui/ui-native'
import { createCompareStyles } from './compare-styles'
import { ICON_SIZES, rnSpacing } from '@ihui/design-tokens'

export interface CompareScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  /** 路由参数：指定竞品时直达详情（对齐 web `/compare/ihui-vs-<id>`）。 */
  competitor?: string
}

/** 单元格取值 → 展示文案（true/false 走支持与不支持，字符串原样展示）。 */
function valueText(value: CellValue, t: TFunction): string {
  if (value === true) return t('comparePage.supported')
  if (value === false) return t('comparePage.unsupported')
  return value
}

function isSupported(value: CellValue): boolean {
  return value === true || (typeof value === 'string' && value !== '不支持' && value !== '否')
}

/**
 * 产品对比共享屏（2026-12-14 新增，对齐 web `/compare` 与 `/compare/ihui-vs-*` 35 条路由）。
 * 数据源与 web 完全同源：`@ihui/shared/data/compare-content` 的 COMPETITORS / COMPARE_GROUPS。
 * 目录模式列分组竞品，详情模式按维度并列 IHUI 与竞品，结论与免责口径与 web 逐字一致。
 */
export function CompareScreen({ t, colorScheme, onBack, competitor }: CompareScreenProps) {
  const tk = getTokens(colorScheme ?? 'light')
  const styles = useMemo(() => createCompareStyles(tk), [tk])
  const [activeId, setActiveId] = useState<string | null>(competitor ?? null)

  const config: CompetitorConfig | undefined = activeId
    ? COMPETITORS[activeId as CompetitorConfig['id']]
    : undefined

  const handleBack = useDetailBack(activeId, setActiveId, onBack)

  return (
    <PageShell
      style={styles.container}
      title={t('comparePage.title')}
      onBack={handleBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        {config ? (
          <CompareDetail
            config={config}
            styles={styles}
            tk={tk}
            t={t}
            colorScheme={colorScheme}
            onPickOther={() => setActiveId(null)}
          />
        ) : (
          <CompareDirectory styles={styles} tk={tk} t={t} onPick={setActiveId} />
        )}
      </ScrollView>
    </PageShell>
  )
}

function CompareDetail({
  config,
  styles,
  tk,
  t,
  colorScheme,
  onPickOther,
}: {
  config: CompetitorConfig
  styles: ReturnType<typeof createCompareStyles>
  tk: AppThemeTokens
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onPickOther: () => void
}) {
  const yesCount = countIhuiCovered(config.rows)
  const competitorYesCount = config.rows.filter((r) => r.competitor === true).length
  const competitorLimitedCount = config.rows.filter(
    (r) =>
      r.competitor === '基础' ||
      r.competitor === '有限' ||
      r.competitor === '受限' ||
      r.competitor === '部分' ||
      (typeof r.competitor === 'string' && r.competitor.includes('only')),
  ).length

  return (
    <>
      <BrandHero
        colorScheme={colorScheme}
        eyebrow={t('comparePage.deepCompare')}
        title={`IHUI AI vs ${config.name}`}
        subtitle={config.tagline}
        icon={<Sparkles size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
        style={{ marginBottom: rnSpacing.sm }}
        testID="compare-hero"
      />
      <View style={styles.statRow}>
        <Text style={styles.statText}>
          <Text style={styles.statStrong}>IHUI AI：</Text>
          {t('comparePage.covered', { count: yesCount, total: config.rows.length })}
        </Text>
        <Text style={styles.statText}>
          <Text style={styles.statStrong}>{config.name}：</Text>
          {competitorLimitedCount > 0
            ? t('comparePage.competitorStatLimited', {
                count: competitorYesCount,
                total: config.rows.length,
                limited: competitorLimitedCount,
              })
            : t('comparePage.competitorStat', {
                count: competitorYesCount,
                total: config.rows.length,
              })}
        </Text>
      </View>

      {config.rows.map((row) => (
        <View key={row.dimension} style={styles.dimCard}>
          <Text style={styles.dimName}>{row.dimension}</Text>
          <View style={styles.vsRow}>
            <View style={styles.vsCell}>
              <Text style={styles.vsLabel}>IHUI AI</Text>
              <Text
                style={[
                  styles.vsValue,
                  isSupported(row.ihui)
                    ? { color: tk.brandAccent.deep }
                    : { color: tk.text.medium },
                ]}
              >
                {valueText(row.ihui, t)}
              </Text>
            </View>
            <View style={styles.vsCell}>
              <Text style={styles.vsLabel}>{config.name}</Text>
              <Text
                style={[
                  styles.vsValue,
                  isSupported(row.competitor) ? undefined : { color: tk.text.medium },
                ]}
              >
                {valueText(row.competitor, t)}
              </Text>
            </View>
          </View>
          {row.ihuiDetail || row.competitorDetail ? (
            <Text style={styles.dimDetail}>
              {row.ihuiDetail ? `IHUI：${row.ihuiDetail}` : ''}
              {row.ihuiDetail && row.competitorDetail ? '\n' : ''}
              {row.competitorDetail ? `${config.name}：${row.competitorDetail}` : ''}
            </Text>
          ) : null}
        </View>
      ))}

      <Text style={styles.footnote}>{t('comparePage.footnote')}</Text>

      <View style={styles.verdictCard}>
        <Rocket size={ICON_SIZES.xl} color={tk.brandAccent.deep} />
        <View style={styles.verdictMain}>
          <Text style={styles.verdictTitle}>{t('comparePage.verdict')}</Text>
          <Text style={styles.verdictText}>{config.verdict}</Text>
        </View>
      </View>

      <Tappable style={styles.backLink} onPress={onPickOther}>
        <ChevronLeft size={ICON_SIZES.sm} color={tk.brandAccent.deep} />
        <Text style={styles.backText}>{t('comparePage.pickOther')}</Text>
      </Tappable>
    </>
  )
}

function CompareDirectory({
  styles,
  tk,
  t,
  onPick,
}: {
  styles: ReturnType<typeof createCompareStyles>
  tk: AppThemeTokens
  t: TFunction
  onPick: (id: string) => void
}) {
  return (
    <>
      <Text style={styles.intro}>{t('comparePage.intro')}</Text>
      {COMPARE_GROUPS.map((group) => (
        <View key={group.group} style={{ gap: rnSpacing.sm }}>
          <Text style={styles.groupTitle}>{group.group}</Text>
          <View style={styles.card}>
            {group.items.map((id) => {
              const cfg = COMPETITORS[id as CompetitorConfig['id']]
              if (!cfg) return null
              return (
                <Tappable key={id} style={styles.itemRow} onPress={() => onPick(id)}>
                  <View style={styles.itemMain}>
                    <Text style={styles.itemName}>{cfg.name}</Text>
                    <Text style={styles.itemDesc} numberOfLines={1}>
                      {cfg.tagline}
                    </Text>
                  </View>
                  <ChevronRight size={ICON_SIZES.md} color={tk.text.medium} />
                </Tappable>
              )
            })}
          </View>
        </View>
      ))}
      <Text style={styles.footnote}>{t('comparePage.footnote')}</Text>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
