// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TeamDetailScreenProps } from '../../types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

/** TeamDetailScreen props re-export(单一来源 @ihui/types) */
export type { TeamDetailScreenProps }

/**
 * 团队成员详情共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染成员信息卡片 + 贡献统计 + 操作按钮。
 * 平台特定(导航/拨号/跳转)由 wrapper 通过 props 注入。
 * 2026-08-21:支持 loading/error 态(member 为 null 时按加载/失败分支渲染)。
 */
export function TeamDetailScreen({
  t,
  onBack,
  member,
  loading = false,
  error = '',
  onRetry,
  onContact,
  onViewOrders,
  colorScheme = 'light',
}: TeamDetailScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  // 统计卡(空态时不渲染;hooks 必须在所有分支相同顺序调用,故放条件 return 之前,
  // 内部用可选链避免访问空对象)
  const stats = useMemo(
    () =>
      member
        ? [
            {
              label: t('teamDetail.transactionVolume') || '成交额',
              value: '¥' + (member.transactionVolume / 100).toFixed(2),
            },
            {
              label: t('teamDetail.commission') || '获取佣金',
              value: '¥' + (member.commission / 100).toFixed(2),
            },
            { label: t('teamDetail.orderNum') || '成交订单数', value: String(member.orderNum) },
          ]
        : [],
    [member, t],
  )

  const initials = member?.nickname ? member.nickname.slice(0, 1).toUpperCase() : '?'

  // 加载中/失败/空态(不渲染 member 卡片,避免访问空对象字段)
  if (!member) {
    return (
      <View style={styles.root}>
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('teamDetail.title') || '团队成员详情'}</Text>
        </GlassHeader>
        {loading ? (
          <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
        ) : error ? (
          <ErrorState
            message={error}
            onRetry={onRetry}
            retryLabel={t('common.retry')}
            colorScheme={colorScheme}
          />
        ) : (
          <EmptyState
            title={t('teamDetail.empty') || '暂无成员信息'}
            actionLabel={t('common.retry')}
            onAction={onRetry}
            colorScheme={colorScheme}
          />
        )}
      </View>
    )
  }

  return (
    <GlassScreen
      style={styles.root}
      header={
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('teamDetail.title') || '团队成员详情'}</Text>
        </GlassHeader>
      }
    >
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.memberCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.memberMeta}>
            <Text style={styles.nickname}>{member.nickname}</Text>
            <Text style={styles.metaText}>
              {t('teamDetail.phone')}:{member.phone}
            </Text>
            <Text style={styles.metaText}>
              {t('teamDetail.joinedAt')}:{member.joinedAt}
            </Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          {stats.map((s) => (
            <View key={s.label} style={styles.statItem}>
              <Text style={styles.statValue}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actionRow}>
          {/* 同上(守门 131):flex/height 是外层在 actionRow 里占槽位的**布局档**,必须留在外层;
              视觉档(底色/圆角/居中)随 pressed 一起落到撑满的内层 ⇒ 两个按钮各占一半、等高 44 不变。 */}
          <Pressable
            style={styles.actionBtnBox}
            onPress={onContact}
            accessibilityRole="button"
            accessibilityLabel={t('teamDetail.contact') || '联系成员'}
          >
            {({ pressed }) => (
              <View
                style={[styles.actionBtn, styles.actionBtnPrimary, pressed ? styles.pressed : null]}
              >
                <Text style={styles.actionBtnPrimaryText}>{t('teamDetail.contact') || '联系'}</Text>
              </View>
            )}
          </Pressable>
          <Pressable
            style={styles.actionBtnBox}
            onPress={onViewOrders}
            accessibilityRole="button"
            accessibilityLabel={t('teamDetail.viewOrders') || '查看订单'}
          >
            {({ pressed }) => (
              <View style={[styles.actionBtn, pressed ? styles.pressed : null]}>
                <Text style={styles.actionBtnText}>{t('teamDetail.viewOrders') || '查看订单'}</Text>
              </View>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </GlassScreen>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.md,
    },
    title: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    scroll: { flex: 1 },
    scrollContent: { padding: rnSpacing['md-loose'], gap: rnSpacing.md },
    memberCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: tk.surface.light,
      borderRadius: rnRadius.lg,
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.md,
    },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: rnRadius['2xl'],
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: {
      fontSize: rnType.headline.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.surface.light,
    },
    memberMeta: { flex: 1, gap: rnSpacing.xs },
    nickname: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    metaText: { fontSize: rnType.body.size, color: tk.text.secondary },
    statsRow: {
      flexDirection: 'row',
      backgroundColor: tk.surface.light,
      borderRadius: rnRadius.xl,
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.sm,
    },
    statItem: { flex: 1, alignItems: 'center', gap: rnSpacing.xs },
    statValue: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.DEFAULT,
    },
    statLabel: { fontSize: rnType.body.size, color: tk.text.secondary },
    actionRow: { flexDirection: 'row', gap: rnSpacing.md },
    // 外层 = 在 actionRow 里占一半 + 定高的布局档;视觉档在下面的 actionBtn(内层面)。
    // 拆两层是为了把按压态从 Pressable 的 style 上摘下来(守门 131 那一型),数值逐字搬移未新增。
    actionBtnBox: {
      flex: 1,
      height: rnControlHeight.touch,
    },
    actionBtn: {
      width: '100%',
      height: '100%',
      borderRadius: rnRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.card,
    },
    actionBtnPrimary: { backgroundColor: tk.brand.cta },
    actionBtnText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    actionBtnPrimaryText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.surface.light,
    },
    pressed: { opacity: 0.85 },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
