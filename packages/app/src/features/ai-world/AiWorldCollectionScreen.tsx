// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, type ReactNode } from 'react'
import { Clock, Star } from 'lucide-react-native'
import {
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import type { AppThemeTokens } from '../../theme/tokens'
import { getTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { GlassPage } from '../../components/GlassPage'

/** 收藏/历史列表行 — 由 wrapper 从 GET /api/ai-world/{favorites|history} 的 list 行映射 */
export interface AiWorldCollectionRow {
  id: string
  title: string
  coverImage: string | null
  viewCount: number
  /** ISO 时间串;收藏页传 createdAt,历史页传 updatedAt(与 web 两页取数口径一致) */
  date: string
}

export interface AiWorldCollectionScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  /** 视觉变体:favorites=星标,history=时钟(文案由 wrapper 经 t() 传入,两页命名空间不同) */
  variant: 'favorites' | 'history'
  title: string
  subtitle: string
  emptyText: string
  /** 未登录门:非空时不取数,展示登录引导(web AuthGatePrompt 同口径) */
  loginRequiredText: string
  loginLabel: string
  onLogin: () => void
  loading: boolean
  refreshing: boolean
  error: string
  onRetry: () => void
  items: AiWorldCollectionRow[]
  onPressItem: (id: string) => void
  onRefresh: () => void
  /** 空态下方自定义区(可选;web 传 AiAssistButton,共享屏不依赖 web 组件) */
  renderEmptyExtra?: () => ReactNode
}

function formatDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '-'
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/**
 * AiWorldCollectionScreen AI 世界收藏/历史列表(共享层,单组件双变体)
 *
 * 2026-10-26 Wave2 补屏立,承载 web `/ai-world/favorites` 与 `/ai-world/history`
 * (apps/web/app/(main)/ai-world/{favorites,history}/page.tsx)。两页结构同构
 * (标题+副标题→登录门/加载/错误/空态→条目列表),仅端点、文案与图标不同,
 * 故收口为一个共享组件由 variant 分派,避免域内重复实现。
 * 取数、登录态、导航与文案(t())全部由 wrapper 注入。
 */
export function AiWorldCollectionScreen({
  t,
  colorScheme = 'light',
  onBack,
  variant,
  title,
  subtitle,
  emptyText,
  loginRequiredText,
  loginLabel,
  onLogin,
  loading,
  refreshing,
  error,
  onRetry,
  items,
  onPressItem,
  onRefresh,
  renderEmptyExtra,
}: AiWorldCollectionScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createAiWorldCollectionStyles(tk), [tk])

  const header = (
    <GlassPage.Header>
      <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
      <Text>{title}</Text>
    </GlassPage.Header>
  )

  if (loginRequiredText) {
    return (
      <GlassPage style={styles.container} header={header}>
        {/* EmptyState 的 glyph 只收字符串(共享组件 API),字符当图标违反 §4「图标一律图标库」;
            本态不传 glyph 走默认中性标记 —— 与 web 同态对齐(web 登录门用 AuthGatePrompt,
            内部只有 LogIn 图标,同样没有星/钟)。收藏/历史的身份图标在列表头 hero 行(Icon)。 */}
        <EmptyState
          title={loginRequiredText}
          actionLabel={loginLabel}
          onAction={onLogin}
          colorScheme={colorScheme}
        />
      </GlassPage>
    )
  }

  if (loading) {
    return (
      <GlassPage style={styles.container} header={header}>
        <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />
      </GlassPage>
    )
  }

  if (error) {
    return (
      <GlassPage style={styles.container} header={header}>
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      </GlassPage>
    )
  }

  const Icon = variant === 'favorites' ? Star : Clock

  return (
    <GlassPage style={styles.container} header={header}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colorScheme === 'dark' ? tk.text.secondary : tk.text.secondary}
          />
        }
        ListHeaderComponent={
          <View style={styles.hero}>
            <View style={styles.heroTitleRow}>
              <Icon size={22} color={tk.brand.DEFAULT} strokeWidth={2} />
              <Text style={styles.heroTitle}>{title}</Text>
            </View>
            <Text style={styles.heroSubtitle}>{subtitle}</Text>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <EmptyState title={emptyText} colorScheme={colorScheme} />
            {renderEmptyExtra ? renderEmptyExtra() : null}
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.rowCard}
            activeOpacity={0.7}
            accessibilityRole="button"
            onPress={() => onPressItem(item.id)}
          >
            {item.coverImage ? (
              <Image source={{ uri: item.coverImage }} style={styles.rowCover} />
            ) : (
              <View style={styles.rowCoverFallback}>
                <Icon size={18} color={tk.text.secondary} strokeWidth={2} />
              </View>
            )}
            <View style={styles.rowBody}>
              <Text style={styles.rowTitle} numberOfLines={2}>
                {item.title}
              </Text>
              <View style={styles.rowMeta}>
                <Text style={styles.rowMetaText}>
                  {item.viewCount} {t('aiWorld.viewCount')}
                </Text>
                <Text style={styles.rowMetaText}>{formatDate(item.date)}</Text>
              </View>
            </View>
          </TouchableOpacity>
        )}
      />
    </GlassPage>
  )
}

function createAiWorldCollectionStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    headerTitle: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      flexShrink: 1,
    },
    listContent: { padding: rnSpacing.lg, paddingBottom: rnSpacing['3xl'], gap: rnSpacing.sm },
    emptyWrap: { alignItems: 'center', paddingTop: rnSpacing.xl },
    hero: { gap: rnSpacing.xs, paddingBottom: rnSpacing.md },
    heroTitleRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    heroTitle: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    heroSubtitle: { fontSize: rnType.label.size, color: tk.text.secondary },
    rowCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.card,
      padding: rnSpacing.md,
      marginBottom: rnSpacing.sm,
    },
    rowCover: {
      width: 48,
      height: 48,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
    },
    rowCoverFallback: {
      width: 48,
      height: 48,
      borderRadius: rnRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    rowBody: { flex: 1, gap: rnSpacing.xs },
    rowTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    rowMeta: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.md },
    rowMetaText: { fontSize: rnType.label.size, color: tk.text.medium },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
