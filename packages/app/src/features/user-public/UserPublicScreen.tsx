// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { MessageCircle, User, UserCheck, UserPlus } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadius,
} from '@ihui/design-tokens'
import { EmptyState, ErrorState } from '../../components/ScreenStates'
import { cardSurface, Button, buttonForeground, AppImage, Loading } from '@ihui/ui-native'
import { avatarInitial } from '@ihui/shared'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

/**
 * 他人主页共享屏 —— 渲染真相源(web 基准 = apps/web/app/(main)/user/[id]/PageClient.tsx)。
 *
 * 结构(逐元素,基准 = web 版):页头(BackChevron + userPublic.title)→ ScrollView:
 *   四态分支 = loading(ActivityIndicator)/ failed(ErrorState + common.retry,平台注入)
 *   / 用户不存在(EmptyState userPublic.notFound)/ 数据态:
 *   头像行(80 方形圆角 2xl,Image 或首字兜底)+ 昵称(heading 档)+ bio(body 档,可空)
 *   + 加入时间(label 档,formatDate 由平台注入)+ 三统计卡(following/followers/favorites,
 *   rounded-lg border bg-card 契约同 web)→ 操作行(关注/已关注 CTA + 发消息;isSelf 不渲染)。
 *
 * 平台侧只注入取数与副作用:本屏不触网、不导航 ——
 * GET /api/users/:id、GET /api/follows/:id/status、POST/DELETE /api/follows/:id、
 * POST /api/messages/conversations 全留在各端薄壳(与 UserFansScreen 同模式)。
 */
export interface UserPublicView {
  id: string
  nickname: string
  avatar?: string | null
  bio?: string | null
  createdAt?: string | null
}

export interface UserPublicStats {
  followingCount: number
  followersCount: number
  favoritesCount: number
}

export interface UserPublicScreenProps {
  t: (key: string) => string
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  loading: boolean
  error: string | null
  /** null 且 !loading && !error = 用户不存在(EmptyState) */
  user: UserPublicView | null
  stats: UserPublicStats | null
  /** null = 关注态未知(隐藏按钮态差异,仅禁用) */
  following: boolean | null
  followPending: boolean
  isSelf: boolean
  onRetry: () => void
  onToggleFollow: () => void
  onMessage: () => void
  formatDate?: (iso: string | null) => string
}

export function UserPublicScreen({
  t,
  colorScheme = 'light',
  onBack,
  loading,
  error,
  user,
  stats,
  following,
  followPending,
  isSelf,
  onRetry,
  onToggleFollow,
  onMessage,
  formatDate,
}: UserPublicScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const initials = avatarInitial(user?.nickname)

  return (
    <PageShell
      style={styles.container}
      title={t('userPublic.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('userPublic.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="user-public-hero"
      />
      <ScrollView contentContainerStyle={styles.body}>
        {loading ? (
          <View style={styles.center}>
            <Loading size={ICON_SIZES.xl} color={tk.brand.cta} />
          </View>
        ) : error ? (
          <ErrorState
            message={error}
            onRetry={onRetry}
            retryLabel={t('common.retry')}
            colorScheme={colorScheme}
          />
        ) : !user ? (
          <EmptyState
            icon={<User size={ICON_SIZES['3xl']} color={tk.text.secondary} />}
            title={t('userPublic.notFound')}
            colorScheme={colorScheme}
          />
        ) : (
          <View style={styles.card}>
            <View style={styles.profileRow}>
              {user.avatar ? (
                <AppImage source={{ uri: user.avatar }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarFallback]}>
                  <Text style={styles.avatarFallbackText}>{initials}</Text>
                </View>
              )}
              <View style={styles.profileMeta}>
                <Text style={styles.nickname}>{user.nickname}</Text>
                {user.bio ? <Text style={styles.bio}>{user.bio}</Text> : null}
                {user.createdAt ? (
                  <Text style={styles.joined}>
                    {t('userPublic.joined')}{' '}
                    {(formatDate ?? ((iso: string | null) => iso ?? ''))(user.createdAt)}
                  </Text>
                ) : null}
              </View>
            </View>

            {stats ? (
              <View style={styles.statsRow}>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{stats.followingCount}</Text>
                  <Text style={styles.statLabel}>{t('userPublic.followingCount')}</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{stats.followersCount}</Text>
                  <Text style={styles.statLabel}>{t('userPublic.followersCount')}</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{stats.favoritesCount}</Text>
                  <Text style={styles.statLabel}>{t('userPublic.favoritesCount')}</Text>
                </View>
              </View>
            ) : null}

            {!isSelf ? (
              <View style={styles.actions}>
                <Button
                  variant={following ? 'secondary' : 'default'}
                  size="lg"
                  onPress={onToggleFollow}
                  disabled={followPending || following === null}
                  style={[
                    styles.followBtn,
                    (followPending || following === null) && styles.btnDisabled,
                  ]}
                >
                  {followPending ? (
                    <Loading size={ICON_SIZES.xl} color={tk.brand.ctaForeground} />
                  ) : following ? (
                    <UserCheck size={ICON_SIZES.md} color={tk.text.secondary} />
                  ) : (
                    <UserPlus size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
                  )}
                  <Text style={following ? styles.followBtnTextOn : styles.followBtnText}>
                    {following ? t('userPublic.following') : t('userPublic.follow')}
                  </Text>
                </Button>
                <Button variant="tertiary" size="lg" onPress={onMessage} style={styles.messageBtn}>
                  <MessageCircle size={ICON_SIZES.md} color={tk.text.primary} />
                  <Text style={styles.messageBtnText}>{t('userPublic.message')}</Text>
                </Button>
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: { ...rnType.heading, color: tk.text.primary },
    body: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },
    center: { alignItems: 'center', justifyContent: 'center', paddingVertical: rnSpacing['3xl'] },
    card: {
      ...cardSurface(tk),
      paddingVertical: rnSpacing.lg,
      gap: rnSpacing.md,
    },
    profileRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.lg,
    },
    avatar: {
      width: 80,
      height: 80,
      borderRadius: rnRadius['2xl'],
      backgroundColor: tk.surface.muted,
    },
    avatarFallback: { alignItems: 'center', justifyContent: 'center' },
    avatarFallbackText: { ...rnType.display, color: tk.text.medium },
    profileMeta: { flex: 1, minWidth: 0, gap: rnSpacing.xs },
    nickname: { ...rnType.heading, color: tk.text.primary },
    bio: { ...rnType.body, color: tk.text.secondary },
    joined: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    statsRow: { flexDirection: 'row', gap: rnSpacing.md },
    statCard: {
      ...cardSurface(tk),
      flex: 1,
      alignItems: 'center',
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.xs,
    },
    statValue: { ...rnType.title, color: tk.text.primary },
    statLabel: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    actions: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.xs,
    },
    followBtn: {
      flex: 1,
      gap: rnSpacing.sm,
    },
    followBtnText: {
      ...rnType.body,
      color: buttonForeground(tk, 'primary'),
      fontWeight: FONT_WEIGHTS.semibold,
    },
    followBtnTextOn: {
      ...rnType.body,
      color: tk.text.secondary,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    messageBtn: {
      flex: 1,
      gap: rnSpacing.sm,
    },
    messageBtnText: {
      ...rnType.body,
      color: buttonForeground(tk, 'tertiary'),
      fontWeight: FONT_WEIGHTS.semibold,
    },
    btnDisabled: { opacity: 0.6 },
    btnPressed: { opacity: 0.6 },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
