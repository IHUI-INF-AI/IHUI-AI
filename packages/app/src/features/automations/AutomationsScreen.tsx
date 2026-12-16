// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  type RnThemeTokens,
  rnSpacing,
  rnType,
  rnSpacingFor,
} from '@ihui/design-tokens'
import type { TFunction } from '@ihui/types'
import {
  deriveAutomationTerminalReason,
  type AutomationTerminalReason,
  type AutomationTerminalTone,
} from '@ihui/shared/utils/automation-terminal-reason'

import {
  badgeBox,
  cardSurface,
  Loading,
  Button,
  Tappable,
  Refreshable,
  badgeTextStyle,
} from '@ihui/ui-native'
import { BrandHero } from '../../components/BrandHero'
/** 自动化调度类型(字段对齐 @ihui/api-client AutomationScheduleType) */
export type AutomationScheduleType = 'once' | 'recurring'

/** 自动化项(平台预映射:日期/状态文案均由 wrapper 算好传入,共享层不做 toLocaleString) */
export interface AutomationItem {
  id: string
  name: string
  /** 是否启用中(决定徽章颜色档);状态/调度方式文案均由平台注入已翻译 */
  active: boolean
  statusText: string
  scheduleType: AutomationScheduleType
  scheduleText: string
  rrule: string | null
  /** 一次性调度时间文本(平台已格式化;null = 不展示该行) */
  scheduledAtText: string | null
  timezoneText: string
  /** 最近/下次运行时间文本(平台已格式化) */
  lastRunText: string
  nextRunText: string
  prompt: string
  lastResultSummary: string | null
  /**
   * G-241 终态成因(null = 无终态,仍在排或在跑)。
   * 徽章文案与色调档由 @ihui/shared 的 deriveAutomationTerminalReason 统一推导,
   * 本屏只负责渲染 —— 不各端各写一套 switch(单一真相源)。
   */
  terminalReason: AutomationTerminalReason | null
}

/**
 * 「上次运行」摘要的展示归一(纯展示,不改数据)。
 * 立因(2026-12-16 真机):后端 `lastResult.summary` 会原样带 ```json 围栏的整段 JSON,
 * 卡片上直接显示成「上次运行: ```json {」这种代码块残渣。这里只做三件事:
 * 1) 剥掉 ```lang 围栏与行内反引号;2) 若是 JSON 对象就按「人话优先」取字段 ——
 *    summary/message/text/output/result/content/detail/error 这类正文字段 → diagnosis/issues/
 *    next_steps 这类列表字段的第一条(后端失败诊断常常只有这个是人话) → 最后才退 reason 枚举;
 * 3) 折叠换行与连续空格,超长按 maxLen 截断加省略号。判不开(截断 JSON)就退化成紧凑原文裁剪。
 */
export function summarizeLastResult(raw: string | null | undefined, maxLen = 60): string | null {
  if (!raw) return null
  let text = String(raw)
  const fenced = /```[a-zA-Z]*\n?([\s\S]*?)```/.exec(text)
  if (fenced && typeof fenced[1] === 'string') text = fenced[1]
  text = text
    .replace(/^\s*```[a-zA-Z]*\s*/, '')
    .replace(/```/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return null
  /** 取「人话」候选:字符串直接用,字符串数组取第一条非空(后端 diagnosis 就是数组) */
  const firstText = (value: unknown): string | null => {
    if (typeof value === 'string') return value.trim() ? value : null
    if (Array.isArray(value)) {
      const hit = value.find((v): v is string => typeof v === 'string' && v.trim().length > 0)
      return hit ?? null
    }
    return null
  }
  if (text.startsWith('{') || text.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(text)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const box = parsed as Record<string, unknown>
        /** 正文字段优先(后端给的是给人看的一句话) */
        const TEXT_KEYS = [
          'summary',
          'message',
          'text',
          'output',
          'result',
          'content',
          'detail',
          'error',
        ]
        /** 列表字段次之:失败诊断里往往只有 diagnosis[0] 是中文人话,reason 是英文枚举 */
        const LIST_KEYS = ['diagnosis', 'issues', 'next_steps', 'steps', 'errors']
        const hit =
          TEXT_KEYS.map((k) => firstText(box[k])).find((v): v is string => !!v) ??
          LIST_KEYS.map((k) => firstText(box[k])).find((v): v is string => !!v) ??
          firstText(box.reason)
        if (hit) text = hit
      }
    } catch {
      // 截断的 JSON 解不开(后端 summary 只存了前若干字符)—— 退化为「只留字符串值」,
      // 至少不把花括号、字段名、引号糊在卡片上:{"status":"failed","reason":"xxx…
      const values = Array.from(text.matchAll(/:\s*"([^"]*)"/g), (m) => (m[1] ?? '').trim()).filter(
        Boolean,
      )
      const tail = /:\s*"([^"]*)$/.exec(text)
      if (tail && (tail[1] ?? '').trim()) values.push((tail[1] ?? '').trim())
      if (values.length > 0) text = values.join(' · ')
      else
        text = text
          .replace(/[{}[\]"]/g, ' ')
          .replace(/\s*[:,]\s*/g, ' ')
          .trim()
    }
  }
  if (!text) return null
  // Markdown 行内 `代码` 记号不该糊在卡片上:去掉反引号只留内容
  text = text
    .replace(/`([^`]*)`/g, '$1')
    .replace(/`/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return null
  if (text.length <= maxLen) return text
  // 英文/数字串按词边界截,避免把 external_dependencies_unava 这种词切成半截口号
  const cut = text.slice(0, maxLen)
  const atSpace = cut.lastIndexOf(' ')
  const body = atSpace > maxLen * 0.6 ? cut.slice(0, atSpace) : cut
  return `${body.trimEnd()}…`
}

/** AutomationsScreen props(注入式:wrapper 保留 API/导航/主题与 RN 专属空态组件) */
export interface AutomationsScreenProps {
  /** 亮暗主题,用于品牌主卡 */
  colorScheme?: 'light' | 'dark'
  t: TFunction
  tk: RnThemeTokens
  /** 列表形态数据(detail 为空时渲染);详情形态数据(带 id 进入时非空) */
  items: AutomationItem[]
  detail: AutomationItem | null
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  /** 列表卡片点击下钻(平台注入导航) */
  onOpen: (id: string) => void
  /** 平台加载态/空态/错误态组件注入(如 mobile-rn Loading、Empty);缺省用共享层内联形态 */
  renderLoading?: (text: string) => ReactNode
  renderEmpty?: (options: { text: string; actionText: string; onAction: () => void }) => ReactNode
  /** 列表卡片尾部追加内容(平台专属块) */
  cardExtra?: (item: AutomationItem) => ReactNode
}

/**
 * 只读「自动化」共享屏(原 mobile-rn AutomationsScreen 的纯 UI 层,props 注入式跨端组件)。
 * detail 非空 → 单条详情卡,否则 → 列表卡片(可下钻);加载/刷新/错误/空态与展示块平台无关,平台特定(API/导航/主题/RN 组件)由 wrapper 注入。
 */
export function AutomationsScreen({
  t,
  tk,
  colorScheme = 'light',
  items,
  detail,
  loading,
  refreshing,
  error,
  onRefresh,
  onOpen,
  renderLoading,
  renderEmpty,
  cardExtra,
}: AutomationsScreenProps) {
  const { styles, terminalBadgeBg, terminalBadgeText } = useMemo(() => createStyles(tk), [tk])

  const titleRow = (item: AutomationItem) => {
    // 终态成因 ⇒ 徽章视图模型(文案键后缀 + 色调档),判据单源在 @ihui/shared
    const terminal = deriveAutomationTerminalReason(item.terminalReason)
    return (
      <View style={styles.cardHeaderRow}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {item.name}
        </Text>
        <View style={styles.badgeRow}>
          <View style={[styles.badge, item.active ? styles.badgeActive : styles.badgePaused]}>
            <Text style={styles.badgeText}>{item.statusText}</Text>
          </View>
          {terminal ? (
            <View style={[styles.badge, terminalBadgeBg[terminal.tone]]}>
              <Text style={[styles.badgeText, terminalBadgeText[terminal.tone]]}>
                {t(`automations.terminalReason.${terminal.i18nSuffix}`)}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    )
  }

  const rowOf = (label: string, value: string) => (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  )

  const miniRow = (label: string, value: string) => (
    <View style={styles.miniRow}>
      <Text style={styles.miniLabel}>{label}</Text>
      <Text style={styles.miniValue}>{value}</Text>
    </View>
  )
  const notice = (text: string) =>
    renderEmpty ? (
      renderEmpty({ text, actionText: t('common.retry'), onAction: onRefresh })
    ) : (
      <View style={styles.stateWrap}>
        <Text style={styles.errorText}>{text}</Text>
        <Button variant="outline" size="regular" onPress={onRefresh}>
          <Text style={styles.outlineBtnText}>{t('common.retry')}</Text>
        </Button>
      </View>
    )

  if (loading) {
    return (
      renderLoading?.(t('common.loading')) ?? (
        <View style={styles.stateWrap}>
          <Loading size={ICON_SIZES.xl} color={tk.brand.DEFAULT} />
          <Text style={styles.stateText}>{t('common.loading')}</Text>
        </View>
      )
    )
  }
  if (error) return notice(error)

  const refreshControl = <Refreshable refreshing={refreshing} onRefresh={onRefresh} />

  if (detail) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.body}
        refreshControl={refreshControl}
      >
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('automations.title')}
          style={{ marginBottom: rnSpacing.sm }}
        />
        <View style={styles.card}>
          {titleRow(detail)}
          {rowOf(t('automations.schedule'), detail.scheduleText)}
          {detail.scheduleType === 'recurring' && detail.rrule
            ? rowOf(t('automations.rrule'), detail.rrule)
            : null}
          {detail.scheduleType === 'once' && detail.scheduledAtText
            ? rowOf(t('automations.nextRun'), detail.scheduledAtText)
            : null}
          {rowOf(t('automations.timezone'), detail.timezoneText)}
          {rowOf(t('automations.lastRunAt'), detail.lastRunText)}
          {rowOf(t('automations.nextRun'), detail.nextRunText)}
          <View style={styles.block}>
            <Text style={styles.blockLabel}>{t('automations.prompt')}</Text>
            <Text style={styles.blockValue}>{detail.prompt}</Text>
          </View>
          {detail.lastResultSummary ? (
            <View style={styles.block}>
              <Text style={styles.blockLabel}>{t('automations.lastRunAt')}</Text>
              <Text style={styles.blockValue}>
                {summarizeLastResult(detail.lastResultSummary, 400)}
              </Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
    )
  }

  if (items.length === 0) return notice(t('automations.empty'))

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.body}
      refreshControl={refreshControl}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('automations.title')}
        style={{ marginBottom: rnSpacing.sm }}
      />
      {items.map((item) => {
        const lastSummary = summarizeLastResult(item.lastResultSummary)
        return (
          <Tappable
            key={item.id}
            style={styles.card}
            onPress={() => onOpen(item.id)}
            accessibilityRole="button"
            accessibilityLabel={item.name}
          >
            {titleRow(item)}
            {miniRow(`${t('automations.schedule')}:`, item.scheduleText)}
            {miniRow(`${t('automations.nextRun')}:`, item.nextRunText)}
            <Text style={styles.summary} numberOfLines={2}>
              {lastSummary
                ? `${t('automations.lastRunAt')}: ${lastSummary}`
                : t('automations.noResult')}
            </Text>
            {cardExtra?.(item)}
          </Tappable>
        )
      })}
    </ScrollView>
  )
}

function createStyles(tk: RnThemeTokens) {
  /**
   * 终态徽章的色调档 → RN theme token 色值。
   * 档名集合(neutral/danger/warning/success)归 @ihui/shared 的判据单源,
   * 具体色值留在本端 theme token(同 badge-spec 规则 6:色值不下沉,允许两端不同形)。
   */
  const terminalBadgeBg: Record<AutomationTerminalTone, ViewStyle> = {
    neutral: { backgroundColor: tk.surface.muted },
    danger: { backgroundColor: tk.danger.light },
    warning: { backgroundColor: tk.warning.amberLight },
    success: { backgroundColor: tk.success.light },
  }
  const terminalBadgeText: Record<AutomationTerminalTone, TextStyle> = {
    neutral: { color: tk.text.secondary },
    danger: { color: tk.danger.deepText },
    warning: { color: tk.warning.amberText },
    success: { color: tk.success.deepText },
  }
  return {
    styles: StyleSheet.create({
      screen: {
        flex: 1,
        backgroundColor: tk.surface.bg,
        paddingHorizontal: rnSpacingFor.pagePadX,
        paddingTop: rnSpacingFor.pagePadTop,
      },
      body: { gap: rnSpacing.md, paddingBottom: rnSpacingFor.pageBottom },
      card: {
        ...cardSurface(tk),
        padding: rnSpacingFor.cardPad,
      },
      cardHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: rnSpacing.sm,
      },
      cardTitle: {
        flex: 1,
        fontSize: rnType.title.size,
        lineHeight: rnType.title.lineHeight,
        fontWeight: FONT_WEIGHTS.semibold,
        color: tk.text.primary,
      },
      badge: {
        ...badgeBox,
        marginLeft: rnSpacing.sm,
      },
      badgeActive: { backgroundColor: tk.success.light },
      badgePaused: { backgroundColor: tk.surface.muted },
      badgeRow: { flexDirection: 'row', alignItems: 'center' },
      badgeText: {
        ...badgeTextStyle,
        color: tk.text.primary,
      },
      row: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: rnSpacing.sm,
        marginBottom: rnSpacing.sm,
      },
      rowLabel: {
        width: 80,
        fontSize: rnType.label.size,
        lineHeight: rnType.label.lineHeight,
        color: tk.text.secondary,
      },
      rowValue: {
        flex: 1,
        fontSize: rnType.label.size,
        lineHeight: rnType.label.lineHeight,
        color: tk.text.primary,
      },
      miniRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: rnSpacing.sm,
        marginBottom: rnSpacing.xs,
      },
      miniLabel: {
        fontSize: rnType.label.size,
        lineHeight: rnType.label.lineHeight,
        color: tk.text.secondary,
      },
      miniValue: {
        fontSize: rnType.label.size,
        lineHeight: rnType.label.lineHeight,
        color: tk.text.primary,
      },
      block: { marginTop: rnSpacing.sm },
      blockLabel: {
        marginBottom: rnSpacing.xs,
        fontSize: rnType.label.size,
        color: tk.text.secondary,
      },
      blockValue: {
        fontSize: rnType.body.size,
        lineHeight: rnType.body.lineHeight,
        color: tk.text.primary,
      },
      summary: {
        fontSize: rnType.label.size,
        lineHeight: rnType.label.lineHeight,
        color: tk.text.secondary,
      },
      stateWrap: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: rnSpacing['5xl'],
        paddingHorizontal: rnSpacing['2xl'],
        gap: rnSpacing.md,
      },
      stateText: {
        fontSize: rnType.body.size,
        lineHeight: rnType.body.lineHeight,
        color: tk.text.secondary,
      },
      errorText: {
        fontSize: rnType.body.size,
        lineHeight: rnType.body.lineHeight,
        color: tk.danger.deepText,
      },
      outlineBtnText: {
        fontSize: rnType.body.size,
        lineHeight: rnType.body.lineHeight,
        color: tk.text.primary,
      },
    }),
    terminalBadgeBg,
    terminalBadgeText,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
