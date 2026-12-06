// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { getTokens, type AppThemeMode, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '@ihui/types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { TextField } from '../../components/TextField'
import { Tappable } from '@ihui/ui-native'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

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

export type SelfMediaTab = 'skills' | 'records'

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
}: SelfMediaScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <GlassScreen
      style={styles.container}
      header={
        <Header
          title={t('selfMedia.title')}
          onBack={onBack}
          label={t('common.back')}
          colorScheme={colorScheme}
          styles={styles}
        />
      }
    >
      {/* tab 切换 */}
      <View style={styles.tabRow}>
        {(['skills', 'records'] as const).map((key) => {
          const active = tab === key
          return (
            // 按压态样式**不得写在 Pressable 的 style 上**(守门 131 那一型):Pressable 注册过
            // cssInterop,函数形态声明被 `{ ...declaration }` 清成 `{}`,选中态底色/圆角/内边距
            // 静默消失。flex:1 是外层在 tabRow 里占槽位的布局档 ⇒ 留外层;面档与 active/pressed
            // 一起落内层(外层是 column 且 alignItems 默认 stretch ⇒ 内层横向撑满,tab 宽度不变)。
            <Pressable
              key={key}
              onPress={() => onTabChange(key)}
              style={styles.tabBtnBox}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              {({ pressed }) => (
                <View
                  style={[
                    styles.tabBtn,
                    { backgroundColor: active ? tk.brand.DEFAULT : tk.surface.muted },
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Text style={[styles.tabBtnText, active ? styles.tabBtnTextActive : null]}>
                    {t(key === 'skills' ? 'selfMedia.tabSkills' : 'selfMedia.tabRecords')}
                  </Text>
                </View>
              )}
            </Pressable>
          )
        })}
      </View>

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
                        {/* 同上(守门 131):marginTop 是外层在 skillBody(column)里排下一块的布局档,
                            故留外层;禁用态与按压淡出随面档一起落内层 —— 原本两层样式就叠在同一
                            元素上,淡出的像素集合不变。 */}
                        <Pressable
                          onPress={() => onInvoke(skill)}
                          disabled={invokeDisabled}
                          style={styles.invokeBtnBox}
                          accessibilityRole="button"
                          accessibilityLabel={t('selfMedia.invoke')}
                        >
                          {({ pressed }) => (
                            <View
                              style={[
                                styles.invokeBtn,
                                invokeDisabled ? styles.invokeBtnDisabled : null,
                                pressed && !invokeDisabled ? styles.pressed : null,
                              ]}
                            >
                              <Text style={styles.invokeBtnText}>
                                {invoking ? t('selfMedia.invoking') : t('selfMedia.invoke')}
                              </Text>
                            </View>
                          )}
                        </Pressable>
                        {result ? (
                          <View style={styles.resultCard}>
                            <View style={styles.resultHeadRow}>
                              <Text style={styles.resultDuration}>
                                {t('selfMedia.duration', { ms: result.duration_ms })}
                              </Text>
                              <Tappable onPress={onShare} hitSlop={6}>
                                <Text style={styles.resultShare}>{t('selfMedia.share')}</Text>
                              </Tappable>
                            </View>
                            <Text selectable style={styles.resultOutput}>
                              {result.output || result.error}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                )
              })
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
    </GlassScreen>
  )
}

// ── 私有:顶部导航行(返回箭头 + 标题,对齐共享层 Header 范式) ──

function Header({
  title,
  onBack,
  label,
  colorScheme,
  styles,
}: {
  title: string
  onBack: () => void
  label: string
  colorScheme: AppThemeMode
  styles: ReturnType<typeof createStyles>
}) {
  return (
    <GlassHeader>
      <BackChevron onPress={onBack} label={label} colorScheme={colorScheme} />
      <Text style={styles.headerTitle} numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.headerSidePlaceholder} />
    </GlassHeader>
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
    headerTitle: {
      flex: 1,
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.DEFAULT,
      textAlign: 'center',
    },
    headerSidePlaceholder: {
      width: 32,
    },
    /* tab 切换 */
    tabRow: {
      flexDirection: 'row',
      gap: rnSpacing.sm, // gap-2
      marginHorizontal: rnSpacing.lg, // mx-4
    },
    // 外层只留"在 tabRow 里各占一半"的布局档(守门 131:按压态不得写在 Pressable 的 style 上);
    // 面档在下面的 tabBtn,由内层 View 承载。数值逐字搬移、未新增。
    tabBtnBox: {
      flex: 1,
    },
    tabBtn: {
      borderRadius: rnRadius.md, // rounded-md
      paddingVertical: rnSpacing.sm, // py-2
      alignItems: 'center',
    },
    tabBtnText: {
      fontSize: rnType.label.size, // text-xs
      textAlign: 'center',
      color: tk.text.secondary, // text-gray-600 dark:text-neutral-300
    },
    tabBtnTextActive: {
      fontWeight: FONT_WEIGHTS.medium, // font-medium
      color: tk.surface.light, // text-white
    },
    /* 滚动区 */
    scrollContent: {
      padding: rnSpacing.lg,
    },
    stackGapLg: {
      gap: rnSpacing.md, // gap-3
    },
    stackGapMd: {
      gap: rnSpacing['sm-loose'], // gap-2.5
    },
    /* 卡片(技能/记录通用) */
    card: {
      borderRadius: rnRadius.lg, // rounded-lg
      borderWidth: 1,
      borderColor: 'transparent', // border-gray-200
      padding: rnSpacing.md, // p-3
      backgroundColor: tk.surface.card,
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
      borderRadius: rnRadius.md, // rounded
      paddingHorizontal: rnSpacing['xs-loose'], // px-1.5
      paddingVertical: rnSpacing['2xs'], // py-0.5
    },
    categoryBadgeText: {
      fontSize: rnType.badge.size, // text-[10px]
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
      borderWidth: 1,
      borderColor: tk.border.light, // border-gray-200
      padding: rnSpacing['sm-loose'], // p-2.5
      fontSize: rnType.label.size, // text-xs
      color: tk.text.primary, // dark:text-neutral-100
      textAlignVertical: 'top',
    } satisfies TextStyle & ViewStyle,
    // 同上:marginTop 留外层(排下一块的布局档),钮面档落内层。
    invokeBtnBox: {
      marginTop: rnSpacing.sm, // mt-2
    },
    invokeBtn: {
      alignItems: 'center',
      borderRadius: rnRadius.md, // rounded-md
      paddingVertical: rnSpacing['sm-loose'], // py-2.5
      backgroundColor: tk.brand.cta, // bg-orange-600 → 共享层品牌主色
    },
    invokeBtnDisabled: {
      opacity: 0.5, // bg-orange-400 降级的等价禁用态
    },
    invokeBtnText: {
      fontSize: rnType.label.size, // text-xs
      fontWeight: FONT_WEIGHTS.medium, // font-medium
      color: tk.brand.ctaForeground, // text-white
    },
    /* 结果卡 */
    resultCard: {
      marginTop: rnSpacing.sm, // mt-2
      borderRadius: rnRadius.lg, // rounded-md
      padding: rnSpacing['sm-loose'], // p-2.5
      backgroundColor: tk.surface.inputBg, // bg-gray-50 dark:bg-neutral-800
    },
    resultHeadRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    resultDuration: {
      fontSize: rnType.badge.size, // text-[10px]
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
      fontSize: rnType.badge.size, // text-[10px]
      marginTop: rnSpacing.xs, // mt-1
      color: tk.text.medium, // text-gray-400
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
