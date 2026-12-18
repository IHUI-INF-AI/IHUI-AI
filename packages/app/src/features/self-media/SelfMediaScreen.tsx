// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, type ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'
import type { TFunction } from '@ihui/types'

import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { TextField } from '../../components/TextField'
import { badgeTextStyle, badgeBox, cardSurface, Button, Tappable } from '@ihui/ui-native'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { ErrorToast } from '../../components/ErrorToast'

/**
 * SelfMediaScreen 自媒体助手(共享层)
 *
 * 2026-09-15 承接 mobile-rn SelfMediaScreen 1:1 迁移(M3 web /self-media 移动端原生入口):
 * - 结构:顶部导航行 → Tab 切换(技能/记录)
 *   → 技能卡(名称/分类徽章/描述,展开后 prompt 输入 + 调用 + 结果卡含耗时/分享)
 *   → 记录卡(标题/状态徽章/分类·关键词·时间)
 * - 平台无关:API(listSelfMediaSkills/invoke/listSelfMediaRecords)、Alert、
 *   Share 分享、导航由 wrapper 注入;tab/展开态/prompt/结果全部受控 props
 * - 样式:getTokens(colorScheme) 语义 token(零 hex),对齐原屏 tailwind 间距(dp)
 * - i18n:全部复用 selfMedia 与 spec.empty 既有 key
 */

export type SelfMediaTab = 'skills' | 'records' | 'wechat' | 'koubo'

/** 技能展示项(结构对齐 @ihui/api-client SelfMediaSkill,wrapper 直接传入) */
export interface SelfMediaSkillItem {
  id: string
  name: string
  description: string
  category: string
  directory: string
  /** 目录是否存在(可调用) */
  available: boolean
  /** 可调用的脚本名 */
  entryPoints: string[]
  /** 示例调用提示(供输入框 placeholder) */
  examples: string[]
  tags: string[]
}

/** 记录展示项(结构对齐 @ihui/api-client SelfMediaRecord 的展示子集,wrapper 直接传入) */
export interface SelfMediaRecordItem {
  id: string
  title: string
  category: string
  status: string
  topicKeyword: string | null
  createdAt: string
}

/** 技能调用结果(结构对齐 @ihui/api-client SelfMediaInvokeResult) */
export interface SelfMediaResultItem {
  skillId: string
  ok: boolean
  output: string
  duration_ms: number
  error?: string | null
}

/**
 * 渠道历史项：公众号 / 口播共用展示子集
 * （结构对齐 /api/self-media/wechat/history 与 /api/self-media/koubo/history 的 items）。
 * - 生成 / 校验 / 发布操作面板由宿主通过 channelExtra 注入原生表单(共享层不依赖 API/平台组件);
 *   未注入时仍可浏览历史与进度状态。
 */
export interface SelfMediaChannelItem {
  id: string
  title: string
  status: string
  topicKeyword?: string | null
  createdAt?: string
}

export interface SelfMediaScreenProps {
  t: TFunction
  tab: SelfMediaTab
  skills: SelfMediaSkillItem[]
  records: SelfMediaRecordItem[]
  loading: boolean
  /** 当前展开的技能 id(null = 全部收起) */
  activeSkillId: string | null
  /** 技能 prompt 输入(受控) */
  prompt: string
  invoking: boolean
  /** 最近一次技能调用结果(展示于展开卡内) */
  result: SelfMediaResultItem | null
  onTabChange: (tab: SelfMediaTab) => void
  /** 展开/收起技能卡(wrapper 侧需联动清空 prompt/result) */
  onSelectSkill: (skillId: string | null) => void
  onPromptChange: (text: string) => void
  /** 调用技能(prompt 校验 + API + Alert 由 wrapper 处理) */
  onInvoke: (skill: SelfMediaSkillItem) => void
  /** 分享结果(RN Share API 由 wrapper 处理) */
  onShare: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  /** 公众号历史(仅 tab='wechat' 时消费;不传按空列表渲染) */
  wechatHistory?: SelfMediaChannelItem[]
  /** 口播历史(仅 tab='koubo' 时消费;不传按空列表渲染) */
  kouboHistory?: SelfMediaChannelItem[]
  /** 渠道历史加载态(与技能列表 loading 分开,wrapper 各自维护) */
  channelLoading?: boolean
  /** 渠道生成/校验/发布操作面板(宿主注入;不传则只读历史) */
  channelExtra?: ReactNode
}

/** SelfMediaScreen 自媒体助手(props 注入式跨端组件) */
export function SelfMediaScreen({
  t,
  tab,
  skills,
  records,
  loading,
  activeSkillId,
  prompt,
  invoking,
  result,
  onTabChange,
  onSelectSkill,
  onPromptChange,
  onInvoke,
  onShare,
  onBack,
  colorScheme = 'light',
  wechatHistory = [],
  kouboHistory = [],
  channelLoading = false,
  channelExtra,
}: SelfMediaScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <PageShell
      style={styles.container}
      title={t('selfMedia.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('selfMedia.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="self-media-hero"
      />
      {/* 页签:技能 / 记录 / 公众号 / 口播 —— 走唯一分段页签组件,外观由组件自带 */}
      <SegmentedTabs
        items={[
          { id: 'skills', label: t('selfMedia.tabSkills') },
          { id: 'records', label: t('selfMedia.tabRecords') },
          { id: 'wechat', label: '公众号' },
          { id: 'koubo', label: '口播' },
        ]}
        value={tab}
        onChange={(id) => onTabChange(id as SelfMediaTab)}
        colorScheme={colorScheme}
        testID="self-media-tab-switch"
      />

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {loading ? (
          <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />
        ) : tab === 'skills' ? (
          <View style={styles.stackGapLg}>
            {skills.length === 0 ? (
              <EmptyState title={t('spec.empty')} colorScheme={colorScheme} />
            ) : (
              skills.map((skill) => {
                const expanded = activeSkillId === skill.id
                const invokeDisabled = invoking || !skill.available
                return (
                  <View key={skill.id} style={styles.card}>
                    <Tappable
                      onPress={() => onSelectSkill(expanded ? null : skill.id)}
                      accessibilityRole="button"
                      accessibilityLabel={skill.name}
                    >
                      <View style={styles.skillHeadRow}>
                        <Text style={styles.skillName}>{skill.name}</Text>
                        <View
                          style={[
                            styles.categoryBadge,
                            {
                              backgroundColor: skill.available
                                ? tk.success.lightest
                                : tk.surface.muted,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.categoryBadgeText,
                              { color: skill.available ? tk.success.deep : tk.text.secondary },
                            ]}
                          >
                            {skill.category}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.skillDesc} numberOfLines={2}>
                        {skill.description}
                      </Text>
                    </Tappable>

                    {expanded ? (
                      <View style={styles.skillBody}>
                        <TextField
                          colorScheme={colorScheme}
                          value={prompt}
                          onChangeText={onPromptChange}
                          placeholder={skill.examples[0] || t('selfMedia.promptPlaceholder')}
                          placeholderTextColor={tk.text.secondary}
                          multiline
                          textAlignVertical="top"
                          style={styles.promptInput}
                        />
                        <Button
                          variant="default"
                          size="lg"
                          onPress={() => onInvoke(skill)}
                          disabled={invokeDisabled}
                          style={styles.invokeBtnBox}
                          accessibilityLabel={t('selfMedia.invoke')}
                        >
                          {invoking ? t('selfMedia.invoking') : t('selfMedia.invoke')}
                        </Button>
                        <ErrorToast message={result?.error} />
                        {result && (result.output || !result.error) ? (
                          <View style={styles.resultCard}>
                            <View style={styles.resultHeadRow}>
                              <Text style={styles.resultDuration}>
                                {t('selfMedia.duration', { ms: result.duration_ms })}
                              </Text>
                              <Tappable onPress={onShare} hitSlop={6}>
                                <Text style={styles.resultShare}>{t('selfMedia.share')}</Text>
                              </Tappable>
                            </View>
                            {result.output ? (
                              <Text selectable style={styles.resultOutput}>
                                {result.output}
                              </Text>
                            ) : null}
                          </View>
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                )
              })
            )}
          </View>
        ) : tab === 'wechat' || tab === 'koubo' ? (
          <View style={styles.stackGapLg}>
            <View style={styles.card}>
              <Text style={styles.skillName}>{tab === 'wechat' ? '公众号助手' : '口播助手'}</Text>
              <Text style={styles.skillDesc}>
                {tab === 'wechat'
                  ? '这里可生成、校验与发布公众号稿件，下方同时保留最近处理的稿件与状态。'
                  : '这里可生成口播稿并校验，下方同时保留最近处理的项目与结果。'}
              </Text>
            </View>
            {channelExtra}
            {channelLoading ? (
              <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
            ) : (tab === 'wechat' ? wechatHistory : kouboHistory).length === 0 ? (
              <EmptyState title={t('selfMedia.empty')} colorScheme={colorScheme} />
            ) : (
              <View style={styles.stackGapMd}>
                {(tab === 'wechat' ? wechatHistory : kouboHistory).map((item) => (
                  <View key={item.id} style={styles.card}>
                    <View style={styles.recordHeadRow}>
                      <Text style={styles.recordTitle} numberOfLines={2}>
                        {item.title}
                      </Text>
                      <View style={[styles.categoryBadge, { backgroundColor: tk.surface.muted }]}>
                        <Text style={[styles.categoryBadgeText, { color: tk.text.secondary }]}>
                          {item.status}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.recordMeta}>
                      {item.topicKeyword ? `${item.topicKeyword} · ` : ''}
                      {item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        ) : records.length === 0 ? (
          <EmptyState title={t('selfMedia.empty')} colorScheme={colorScheme} />
        ) : (
          <View style={styles.stackGapMd}>
            {records.map((rec) => {
              const published = rec.status === 'published'
              const failed = rec.status === 'failed'
              return (
                <View key={rec.id} style={styles.card}>
                  <View style={styles.recordHeadRow}>
                    <Text style={styles.recordTitle} numberOfLines={1}>
                      {rec.title}
                    </Text>
                    <View
                      style={[
                        styles.categoryBadge,
                        {
                          backgroundColor: published
                            ? tk.success.lightest
                            : failed
                              ? tk.danger.light
                              : tk.surface.muted,
                        },
                      ]}
                    >
                      {/* error-presentation-exempt: 自媒体记录卡片的状态徽标词（成功/失败），属于记录状态数据 */}
                      <Text
                        style={[
                          styles.categoryBadgeText,
                          {
                            color: published
                              ? tk.success.deep
                              : failed
                                ? tk.danger.DEFAULT
                                : tk.text.secondary,
                          },
                        ]}
                      >
                        {rec.status}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.recordMeta}>
                    {rec.category}
                    {rec.topicKeyword ? ` · ${rec.topicKeyword}` : ''}
                    {` · ${new Date(rec.createdAt).toLocaleString()}`}
                  </Text>
                </View>
              )
            })}
          </View>
        )}
      </ScrollView>
    </PageShell>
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
    /* 顶部导航行 */
    headerBar: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 44,
      paddingHorizontal: rnSpacing['sm-loose'],
    },
    /* tab 切换:外观全由 SegmentedTabs 自带,水平留白由 PageFrame 统一给 */
    /* 滚动区 */
    scrollContent: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    stackGapLg: {
      gap: rnSpacingFor.cardGap, // gap-3
    },
    stackGapMd: {
      gap: rnSpacingFor.cardGap, // gap-2.5
    },
    /* 卡片(技能/记录通用) */
    card: {
      ...cardSurface(tk),
      borderRadius: rnRadiusFor.card, // rounded-lg
      borderColor: 'transparent', // border-line-container
      padding: rnSpacing.md, // p-3
    },
    /* 技能卡 */
    skillHeadRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm, // gap-2
    },
    skillName: {
      fontSize: rnType.body.size, // text-sm
      fontWeight: FONT_WEIGHTS.medium, // font-medium
      color: tk.text.primary, // dark:text-neutral-100
    },
    categoryBadge: {
      ...badgeBox,
    },
    categoryBadgeText: {
      ...badgeTextStyle,
    },
    skillDesc: {
      fontSize: rnType.label.size, // text-xs
      marginTop: rnSpacing.xs, // mt-1
      color: tk.text.secondary, // text-gray-500 dark:text-neutral-400
    },
    skillBody: {
      marginTop: rnSpacing.sm, // mt-2
    },
    promptInput: {
      minHeight: 64, // min-h-[64px]
      borderRadius: rnRadius.md, // rounded-md
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container, // border-line-container
      padding: rnSpacing['sm-loose'], // p-2.5
      fontSize: rnType.label.size, // text-xs
      color: tk.text.primary, // dark:text-neutral-100
      backgroundColor: tk.surface.inputBg,
      textAlignVertical: 'top',
    } satisfies TextStyle & ViewStyle,
    invokeBtnBox: {
      marginTop: rnSpacing.sm, // mt-2
    },
    /* 结果卡 */
    resultCard: {
      ...cardSurface(tk),
      marginTop: rnSpacingFor.cardGap, // mt-2
      borderRadius: rnRadiusFor.card, // rounded-md
      padding: rnSpacing['sm-loose'], // p-2.5
    },
    resultHeadRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    resultDuration: {
      fontSize: rnType.badge.size, // text-badge
      color: tk.text.medium, // text-gray-400
    },
    resultShare: {
      fontSize: rnType.label.size, // text-xs
      color: tk.brandAccent.deep, // text-orange-600 dark:text-orange-400 → 共享层强调色
    },
    resultOutput: {
      marginTop: rnSpacing.xs, // mt-1
      fontSize: rnType.label.size, // text-xs
      lineHeight: rnType.label.lineHeight, // leading-4
      color: tk.text.primary, // text-gray-700 dark:text-neutral-200
    },
    /* 记录卡 */
    recordHeadRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    recordTitle: {
      flex: 1,
      fontSize: rnType.body.size, // text-sm
      fontWeight: FONT_WEIGHTS.medium, // font-medium
      color: tk.text.primary, // dark:text-neutral-100
    },
    recordMeta: {
      fontSize: rnType.badge.size, // text-badge
      marginTop: rnSpacing.xs, // mt-1
      color: tk.text.medium, // text-gray-400
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
