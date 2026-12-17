// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react-native'
import { ScrollView, Text, View } from 'react-native'

import {
  RICH_USE_CASES,
  SIMPLE_USE_CASES,
  USE_CASES,
  USE_CASE_INDEX,
  type UseCase,
  type UseCaseIndexItem,
} from '@ihui/shared/data/use-cases'
import { Tappable } from '@ihui/ui-native'

import type { TFunction } from '../../types'
import { useDetailBack } from '../../hooks/use-detail-back'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { iconOfUseCase } from './use-case-icons'
import { createUseCaseStyles } from './use-case-styles'
import { ICON_SIZES, rnSpacing } from '@ihui/design-tokens'

export interface UseCaseScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  /** 路由参数：指定用例时直达详情（对齐 web `/use-cases/<slug>`）。 */
  useCaseId?: string
}

type Styles = ReturnType<typeof createUseCaseStyles>

/**
 * AI 用例共享屏（2026-12-14 新增，对齐 web `/use-cases` 索引与各用例子页）。
 * 目录、标题、场景徽标、图标名全部来自 `@ihui/shared/data/use-cases`（与 web 同一份）；
 * 富用例（4 条，痛点/方案/步骤/收益）与标准用例（6 条，能力/步骤）分两种详情形态渲染。
 */
export function UseCaseScreen({ t, colorScheme, onBack, useCaseId }: UseCaseScreenProps) {
  const tk = getTokens(colorScheme ?? 'light')
  const styles = useMemo(() => createUseCaseStyles(tk), [tk])
  const [activeId, setActiveId] = useState<string | null>(useCaseId ?? null)

  const active = activeId ? USE_CASE_INDEX.find((i) => i.id === activeId) : undefined

  const handleBack = useDetailBack(activeId, setActiveId, onBack)

  return (
    <PageShell
      style={styles.container}
      title={t('useCase.title')}
      onBack={handleBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        {active ? (
          active.kind === 'simple' ? (
            <SimpleCaseDetail
              item={active}
              styles={styles}
              tk={tk}
              t={t}
              colorScheme={colorScheme}
              onPickAll={() => setActiveId(null)}
            />
          ) : active.kind === 'extended' ? (
            <ExtendedCaseDetail
              item={active}
              styles={styles}
              tk={tk}
              t={t}
              colorScheme={colorScheme}
              onPickAll={() => setActiveId(null)}
            />
          ) : (
            <RichCaseDetail
              item={active}
              styles={styles}
              tk={tk}
              t={t}
              colorScheme={colorScheme}
              onPickAll={() => setActiveId(null)}
            />
          )
        ) : (
          <UseCaseDirectory styles={styles} tk={tk} t={t} onPick={setActiveId} />
        )}
      </ScrollView>
    </PageShell>
  )
}

function UseCaseDirectory({
  styles,
  tk,
  t,
  onPick,
}: {
  styles: Styles
  tk: AppThemeTokens
  t: TFunction
  onPick: (id: string) => void
}) {
  return (
    <>
      <Text style={styles.intro}>{t('useCase.intro')}</Text>
      <View style={styles.listCard}>
        {USE_CASE_INDEX.map((item) => {
          const Icon = iconOfUseCase(item.iconName)
          return (
            <Tappable
              key={item.id}
              onPress={() => onPick(item.id)}
              accessibilityRole="button"
              accessibilityLabel={item.title}
              style={styles.listRow}
            >
              <View style={styles.listIcon}>
                <Icon size={ICON_SIZES.lg} color={tk.brandAccent.deep} />
              </View>
              <View style={styles.listBody}>
                <Text style={styles.listTitle}>{item.title}</Text>
                <Text style={styles.listBadge}>{item.badge}</Text>
              </View>
              <ChevronRight size={ICON_SIZES.md} color={tk.text.medium} />
            </Tappable>
          )
        })}
      </View>
    </>
  )
}

function RichCaseDetail({
  item,
  styles,
  tk,
  t,
  colorScheme,
  onPickAll,
}: {
  item: UseCaseIndexItem
  styles: Styles
  tk: AppThemeTokens
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onPickAll: () => void
}) {
  const useCase: UseCase | undefined = USE_CASES[item.id as UseCase['id']]
  const Icon = iconOfUseCase(item.iconName)
  if (!useCase) return null

  return (
    <>
      <BrandHero
        colorScheme={colorScheme}
        eyebrow={item.badge}
        title={item.title}
        subtitle="基于 IHUI AI 全栈 AI 操作系统搭建,Apache 2.0 开源,支持私有化。"
        icon={<Icon size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
        style={{ marginBottom: rnSpacing.sm }}
        testID="use-case-hero"
      />
      <View style={styles.metricRow}>
        {useCase.metrics.map((m) => (
          <View key={m.label} style={styles.metricItem}>
            <Text style={styles.metricValue}>{m.value}</Text>
            <Text style={styles.metricLabel}>{m.label}</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{useCase.problemTitle}</Text>
        {useCase.problems.map((p) => (
          <View key={p} style={styles.bulletRow}>
            <Text style={styles.bulletDot}>•</Text>
            <Text style={styles.bulletText}>{p}</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{useCase.solutionTitle}</Text>
        {useCase.solutionPoints.map((p) => (
          <View key={p.title} style={styles.pointCard}>
            <Text style={styles.pointTitle}>{p.title}</Text>
            <Text style={styles.pointText}>{p.desc}</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('useCase.howItWorks')}</Text>
        {useCase.howItWorks.map((s) => (
          <View key={s.step} style={styles.stepRow}>
            <Text style={styles.stepIndex}>{s.step}</Text>
            <View style={styles.stepBody}>
              <Text style={styles.pointTitle}>{s.title}</Text>
              <Text style={styles.pointText}>{s.desc}</Text>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('useCase.benefits')}</Text>
        <View style={styles.benefitWrap}>
          {useCase.benefits.map((b) => {
            const BIcon = iconOfUseCase(b.iconName)
            return (
              <View key={b.title} style={styles.benefitCard}>
                <View style={styles.benefitIcon}>
                  <BIcon size={ICON_SIZES.sm} color={tk.brandAccent.deep} />
                </View>
                <Text style={styles.benefitTitle}>{b.title}</Text>
                <Text style={styles.benefitText}>{b.desc}</Text>
              </View>
            )
          })}
        </View>
      </View>

      <Tappable onPress={onPickAll} accessibilityRole="button" style={styles.backLink}>
        <Text style={styles.backText}>{t('useCase.allUseCases')}</Text>
      </Tappable>
    </>
  )
}

function SimpleCaseDetail({
  item,
  styles,
  tk,
  t,
  colorScheme,
  onPickAll,
}: {
  item: UseCaseIndexItem
  styles: Styles
  tk: AppThemeTokens
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onPickAll: () => void
}) {
  const config = SIMPLE_USE_CASES[item.id]
  const Icon = iconOfUseCase(item.iconName)
  if (!config) return null

  return (
    <>
      <BrandHero
        colorScheme={colorScheme}
        eyebrow={config.scenario}
        title={config.title}
        subtitle={t('useCase.subtitle')}
        icon={<Icon size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
        style={{ marginBottom: rnSpacing.sm }}
        testID="use-case-hero"
      />
      <View style={styles.metricRow}>
        {config.metrics.map((m) => (
          <View key={m.label} style={styles.metricItem}>
            <Text style={styles.metricValue}>{m.value}</Text>
            <Text style={styles.metricLabel}>{m.label}</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          {config.capabilities.length} {t('useCase.capabilities')}
        </Text>
        {config.capabilities.map((c, i) => (
          <View key={c.title} style={styles.pointCard}>
            <View style={styles.stepRow}>
              <Text style={styles.stepIndex}>{i + 1}</Text>
              <View style={styles.stepBody}>
                <Text style={styles.pointTitle}>{c.title}</Text>
                <Text style={styles.pointText}>{c.desc}</Text>
              </View>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          {config.steps.length} {t('useCase.steps')}
        </Text>
        {config.steps.map((s) => (
          <View key={s.step} style={styles.stepRow}>
            <Text style={styles.stepIndex}>{s.step}</Text>
            <View style={styles.stepBody}>
              <Text style={styles.pointTitle}>{s.title}</Text>
              <Text style={styles.pointText}>{s.desc}</Text>
            </View>
          </View>
        ))}
      </View>

      <Tappable onPress={onPickAll} accessibilityRole="button" style={styles.backLink}>
        <Text style={styles.backText}>{t('useCase.allUseCases')}</Text>
      </Tappable>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
function ExtendedCaseDetail({
  item,
  styles,
  tk,
  t,
  colorScheme,
  onPickAll,
}: {
  item: UseCaseIndexItem
  styles: Styles
  tk: AppThemeTokens
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onPickAll: () => void
}) {
  const config = RICH_USE_CASES[item.id]
  const Icon = iconOfUseCase(item.iconName)
  if (!config) return null

  return (
    <>
      <BrandHero
        colorScheme={colorScheme}
        eyebrow={config.heroBadge}
        title={config.title}
        subtitle={config.subtitle}
        icon={<Icon size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
        style={{ marginBottom: rnSpacing.sm }}
        testID="use-case-hero"
      />
      <View style={styles.metricRow}>
        {config.metrics.map((m) => (
          <View key={m.label} style={styles.metricItem}>
            <Text style={styles.metricValue}>{m.value}</Text>
            <Text style={styles.metricLabel}>{m.label}</Text>
          </View>
        ))}
      </View>

      {config.problems?.length ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{config.problemTitle}</Text>
          {config.problems.map((p) => (
            <View key={p} style={styles.bulletRow}>
              <Text style={styles.bulletDot}>•</Text>
              <Text style={styles.bulletText}>{p}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {config.capabilities?.length ? (
        <>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              {config.capabilitiesTitle ?? t('useCase.capabilities')}
            </Text>
            {config.capabilities.map((c, i) => (
              <View key={c.title} style={styles.stepRow}>
                <Text style={styles.stepIndex}>{i + 1}</Text>
                <View style={styles.stepBody}>
                  <Text style={styles.pointTitle}>{c.title}</Text>
                  <Text style={styles.pointText}>{c.desc}</Text>
                </View>
              </View>
            ))}
          </View>
        </>
      ) : null}

      {config.cases?.length ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{config.casesTitle ?? t('useCase.cases')}</Text>
          {config.cases.map((c) => (
            <View key={c.title} style={styles.pointCard}>
              <Text style={styles.pointTitle}>{c.title}</Text>
              <Text style={styles.pointText}>{c.desc}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {config.toolchain?.length ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{config.toolchainTitle ?? t('useCase.toolchain')}</Text>
          {config.toolchainDescription ? (
            <Text style={styles.pointText}>{config.toolchainDescription}</Text>
          ) : null}
          {config.toolchain.map((tool) => (
            <View key={tool.name} style={styles.pointCard}>
              <Text style={styles.pointTitle}>{tool.name}</Text>
              <Text style={styles.pointText}>{tool.purpose}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {config.ctaTitle ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{config.ctaTitle}</Text>
          {config.ctaDescription ? (
            <Text style={styles.pointText}>{config.ctaDescription}</Text>
          ) : null}
          {(config.contacts ?? []).map((c) => {
            const CIcon = iconOfUseCase(c.iconName)
            return (
              <View key={c.label} style={styles.stepRow}>
                <CIcon size={ICON_SIZES.sm} color={tk.brandAccent.deep} />
                <Text style={styles.pointText}>{c.label}</Text>
              </View>
            )
          })}
        </View>
      ) : null}

      <Tappable onPress={onPickAll} accessibilityRole="button" style={styles.backLink}>
        <Text style={styles.backText}>{t('useCase.allUseCases')}</Text>
      </Tappable>
    </>
  )
}
