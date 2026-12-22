// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 拍照批改共享屏(RN 端,2026-12-10)。
 *
 * 承载 web `/edu-ai/marking`(拍照一键批改)的移动形态:学科/满分设置 + 批改结果
 * (总分/评语/逐题明细/优缺点/改进建议)。**不含任何手工填分入口**——分数只能由
 * ai-service 多模态批改产生,与"不要手工批改"的产品定案一致。
 *
 * 输入条由宿主注入(composer):RN 端是 `apps/mobile-rn/src/components/InputArea.tsx`
 * 这份全端共用 AI 输入框(拍照/相册/模型选择都在它身上),共享层只负责排版与结果,
 * 平台能力(相机、上传、请求)一律留在薄壳。
 */
import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { ImagePlus, Sparkles } from 'lucide-react-native'
import { ICON_SIZES, FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'
import type { ReactNode } from 'react'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { TextField } from '../../components/TextField'
import { PageShell } from '../../components/PageShell'
import { EmptyState } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { createEduAiStyles, EDU_AI_PALETTE } from './edu-ai-styles'

/** 逐题明细(与 api 代理 AiMarkingItem 同形) */
interface EduAiMarkingItem {
  question: string
  studentAnswer: string
  correctAnswer: string
  verdict: string
  score: number
  comment: string
  errorType: string
}

/** 批改结果(与 api 代理 AiMarkingResult 同形) */
export interface EduAiMarkingResult {
  score: number
  comment: string
  strengths: string[]
  weaknesses: string[]
  suggestions: string[]
  maxScore: number
  items: EduAiMarkingItem[]
  model: string
  modelFallback?: boolean
  error?: string
}

export type EduAiMarkingTab = 'grade' | 'history' | 'analysis' | 'report'

interface EduAiMarkingScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  subject: string
  onSubjectChange: (value: string) => void
  maxScore: string
  onMaxScoreChange: (value: string) => void
  grading: boolean
  result: EduAiMarkingResult | null
  error: string | null
  /** 底部输入条(RN 共用 InputArea),由宿主注入 */
  composer: ReactNode
  /** 输入条实测高度,用于给滚动体留出让位 */
  bottomInset?: number
  /** 当前页签(2026-12-22 批改闭环:批改 / 记录 / 学情分析 / 学业报告) */
  tab?: EduAiMarkingTab
  onTabChange?: (tab: EduAiMarkingTab) => void
  /** 非「批改」页签的内容,由宿主注入(RN 数据获取留在薄壳) */
  extraContent?: ReactNode
}

type Styles = ReturnType<typeof createEduAiStyles> & ReturnType<typeof createMarkingStyles>

/** 逐题判定 → 语义色 + 文案键(后端 verdict 为自由文本,未知值一律按"待复核") */
const VERDICT_TONE: Record<string, 'emerald' | 'amber' | 'rose' | 'slate'> = {
  correct: 'emerald',
  partial: 'amber',
  wrong: 'rose',
  unknown: 'slate',
}

const VERDICT_LABEL_KEY: Record<string, string> = {
  correct: 'eduMarking.verdictCorrect',
  partial: 'eduMarking.verdictPartial',
  wrong: 'eduMarking.verdictWrong',
  unknown: 'eduMarking.verdictUnknown',
}

function normalizeVerdict(verdict: string): string {
  return verdict in VERDICT_LABEL_KEY ? verdict : 'unknown'
}

function createMarkingStyles(tk: ReturnType<typeof getTokens>) {
  return StyleSheet.create({
    scoreRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: rnSpacing['2xs'],
    },
    scoreValue: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    scoreMax: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    modelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      paddingTop: rnSpacing.xs,
    },
    modelText: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    fallbackText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: EDU_AI_PALETTE.amber.fg,
    },
    itemCard: {
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing.xs,
    },
    itemHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    itemIndex: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    itemScore: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    itemField: {
      fontSize: rnType.bodySm.size,
      color: tk.text.primary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    itemLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    itemComment: {
      fontSize: rnType.bodySm.size,
      color: tk.text.secondary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    fieldRow: { flexDirection: 'row', gap: rnSpacing['sm-loose'] },
    fieldHalf: { flex: 1, gap: rnSpacing['2xs'] },
    sectionTitle: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    sectionLine: {
      fontSize: rnType.bodySm.size,
      color: tk.text.secondary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    photoHintBox: { gap: rnSpacing['2xs'] },
    tabRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
      padding: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.surface.inputBg,
    },
    tabItem: {
      flexGrow: 1,
      alignItems: 'center',
      paddingVertical: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
      borderRadius: rnRadiusFor.chip,
    },
    tabItemActive: { backgroundColor: tk.brand.cta },
    tabLabel: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
    },
    tabLabelActive: {
      color: tk.brand.ctaForeground,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}

function BulletList({
  title,
  items,
  styles,
}: {
  title: string
  items: string[]
  styles: Pick<Styles, 'sectionTitle' | 'sectionLine'>
}) {
  if (items.length === 0) return null
  return (
    <View style={{ gap: rnSpacing['2xs'] }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {items.map((line, i) => (
        <Text key={`${i}-${line}`} style={styles.sectionLine}>
          {`· ${line}`}
        </Text>
      ))}
    </View>
  )
}

export function EduAiMarkingScreen({
  t,
  colorScheme = 'light',
  onBack,
  subject,
  onSubjectChange,
  maxScore,
  onMaxScoreChange,
  grading,
  result,
  error,
  composer,
  bottomInset = 0,
  tab = 'grade',
  onTabChange,
  extraContent,
}: EduAiMarkingScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(
    () => ({ ...createEduAiStyles(tk), ...createMarkingStyles(tk) }) as Styles,
    [tk],
  )

  return (
    <PageShell
      style={styles.container}
      title={t('eduMarking.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: rnSpacing['3xl'] + bottomInset }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.tabRow}>
          {(['grade', 'history', 'analysis', 'report'] as const).map((key) => {
            const active = tab === key
            return (
              <Tappable
                key={key}
                style={[styles.tabItem, active ? styles.tabItemActive : null]}
                onPress={() => onTabChange?.(key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.tabLabel, active ? styles.tabLabelActive : null]}>
                  {t(`eduMarking.tab${key.charAt(0).toUpperCase()}${key.slice(1)}`)}
                </Text>
              </Tappable>
            )
          })}
        </View>

        {tab !== 'grade' ? (
          extraContent
        ) : (
        <>
        {/* 批改口径:学科 + 满分(没有手工打分入口) */}
        <View style={styles.card}>
          <View style={styles.fieldRow}>
            <View style={styles.fieldHalf}>
              <Text style={styles.fieldLabel}>{t('eduMarking.subject')}</Text>
              <TextField
                colorScheme={colorScheme}
                style={styles.input}
                value={subject}
                onChangeText={onSubjectChange}
                placeholder={t('eduMarking.subjectPlaceholder')}
                placeholderTextColor={tk.text.medium}
                accessibilityLabel={t('eduMarking.subject')}
                editable={!grading}
              />
            </View>
            <View style={styles.fieldHalf}>
              <Text style={styles.fieldLabel}>{t('eduMarking.maxScore')}</Text>
              <TextField
                colorScheme={colorScheme}
                style={styles.input}
                value={maxScore}
                onChangeText={onMaxScoreChange}
                placeholder="100"
                placeholderTextColor={tk.text.medium}
                accessibilityLabel={t('eduMarking.maxScore')}
                keyboardType="number-pad"
                editable={!grading}
              />
            </View>
          </View>
          <Text style={styles.cardBody}>{t('eduMarking.photoHint')}</Text>
        </View>

        <ErrorToast message={error ? `${t('eduMarking.failed')}: ${error}` : null} />

        {result ? (
          <>
            <View style={styles.card}>
              <View style={styles.scoreRow}>
                <Text style={styles.scoreValue}>{String(result.score)}</Text>
                <Text style={styles.scoreMax}>{`/ ${result.maxScore}`}</Text>
              </View>
              <Text style={styles.cardBody}>{result.comment || t('eduMarking.noComment')}</Text>
              <View style={styles.modelRow}>
                <Sparkles size={ICON_SIZES.xs} color={tk.text.medium} strokeWidth={2} />
                <Text style={styles.modelText} numberOfLines={1}>
                  {`${t('eduMarking.modelUsed')}: ${result.model || t('eduMarking.modelAuto')}`}
                </Text>
              </View>
              {result.modelFallback ? (
                <Text style={styles.fallbackText}>{t('eduMarking.modelFallback')}</Text>
              ) : null}
            </View>

            {result.items.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{t('eduMarking.itemsTitle')}</Text>
                {result.items.map((item, index) => {
                  const verdict = normalizeVerdict(item.verdict)
                  const tone = EDU_AI_PALETTE[VERDICT_TONE[verdict] ?? 'slate']
                  const verdictLabel = VERDICT_LABEL_KEY[verdict] ?? 'eduMarking.verdictUnknown'
                  return (
                    <View key={`${index}-${item.question}`} style={styles.itemCard}>
                      <View style={styles.itemHead}>
                        <Text style={styles.itemIndex}>
                          {`${t('eduMarking.itemIndex')}${index + 1}`}
                        </Text>
                        <View style={[styles.badge, { backgroundColor: tone.bg }]}>
                          <Text style={[styles.badgeText, { color: tone.fg }]}>
                            {t(verdictLabel)}
                          </Text>
                        </View>
                        <Text style={styles.itemScore}>
                          {`${item.score}${t('eduMarking.scoreUnit')}`}
                        </Text>
                      </View>
                      {item.question ? <Text style={styles.itemField}>{item.question}</Text> : null}
                      {item.studentAnswer ? (
                        <Text style={styles.itemComment}>
                          {`${t('eduMarking.itemStudent')}: ${item.studentAnswer}`}
                        </Text>
                      ) : null}
                      {item.correctAnswer ? (
                        <Text style={styles.itemComment}>
                          {`${t('eduMarking.itemCorrect')}: ${item.correctAnswer}`}
                        </Text>
                      ) : null}
                      {item.errorType ? (
                        <Text style={styles.itemLabel}>
                          {`${t('eduMarking.itemErrorType')}: ${item.errorType}`}
                        </Text>
                      ) : null}
                      {item.comment ? <Text style={styles.itemComment}>{item.comment}</Text> : null}
                    </View>
                  )
                })}
              </View>
            ) : null}

            {result.strengths.length + result.weaknesses.length + result.suggestions.length > 0 ? (
              <View style={styles.card}>
                <BulletList
                  title={t('eduMarking.strengths')}
                  items={result.strengths}
                  styles={styles}
                />
                <BulletList
                  title={t('eduMarking.weaknesses')}
                  items={result.weaknesses}
                  styles={styles}
                />
                <BulletList
                  title={t('eduMarking.suggestions')}
                  items={result.suggestions}
                  styles={styles}
                />
              </View>
            ) : null}
          </>
        ) : (
          <View style={styles.card}>
            <EmptyState
              colorScheme={colorScheme}
              icon={ImagePlus}
              title={t('eduMarking.emptyHint')}
            />
            <View style={styles.photoHintBox}>
              <Text style={styles.sectionLine}>{t('eduMarking.tipOne')}</Text>
              <Text style={styles.sectionLine}>{t('eduMarking.tipTwo')}</Text>
            </View>
          </View>
        )}
        </>
        )}
      </ScrollView>

      {composer}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
