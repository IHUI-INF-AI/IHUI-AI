// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ReactNode } from 'react'
import { useMemo, useState } from 'react'
import { ActivityIndicator, Image, Modal, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Package, ShoppingCart } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import {
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnCssLight,
  rnControlHeight,
} from '@ihui/design-tokens'
import { EmptyState, ErrorState } from '../../components/ScreenStates'
import { Tappable } from '@ihui/ui-native'
import { GlassPage } from '../../components/GlassPage'

/**
 * 教育商城共享屏 —— 渲染真相源(web 基准 = apps/web/app/(main)/edu/shop/page.tsx)。
 *
 * 双 Tab:课程商品(封面/标题/讲师/课时/价格或免费,购买 CTA)· 我的订单
 * (标题/单号/金额/状态,取消确认模态)。分页 loadMore。
 *
 * 平台侧注入取数与副作用:GET /api/edu/courses、GET /api/edu/orders/my、
 * POST /api/edu/orders、POST /api/edu/orders/:id/cancel 全留在各端薄壳。
 */
export interface EduShopCourseView {
  id: string
  title: string
  coverImage?: string | null
  intro?: string | null
  price?: string | null
  originalPrice?: string | null
  isFree?: boolean
  lecturerName?: string | null
  lessonCount?: number | null
}

export interface EduShopOrderView {
  id: string
  orderNo: string
  targetTitle?: string | null
  quantity: number
  payAmount?: string | null
  status: string
  createdAt?: string | null
}

export interface EduShopScreenProps {
  t: (key: string, params?: Record<string, string | number>) => string
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  courses: EduShopCourseView[]
  coursesLoading: boolean
  coursesError: string | null
  hasMoreCourses: boolean
  onLoadMoreCourses: () => void
  onRetryCourses: () => void
  orders: EduShopOrderView[]
  ordersLoading: boolean
  ordersError: string | null
  hasMoreOrders: boolean
  onLoadMoreOrders: () => void
  onRetryOrders: () => void
  onBuy: (course: EduShopCourseView) => void
  onCancelOrder: (id: string) => void
  actionPending: boolean
  formatDate?: (iso: string | null) => string
  /** 订单状态显示词(薄壳注入 t('eduShop.status.<status>'),键缺失回退原值) */
  orderStatusLabel?: (status: string) => string
  /** 不画屏内页头(Web 用统一子功能页外壳时传 true,避免双返回键) */
  hideHeader?: boolean
  /** 课程网格列数(默认 1;Web 桌面端传 3) */
  numColumns?: number
  /** 底部翻页槽(Web 传页码条;RN 不传走 loadMore) */
  renderPager?: (tab: 'courses' | 'orders') => ReactNode
  /** Tab 级门槽(返回非 null 时该 tab 只渲染它;Web 未登录看订单时传 AuthGatePrompt) */
  renderTabGate?: (tab: 'courses' | 'orders') => ReactNode
  /** 订单卡片额外操作槽(Web 传待支付订单的「立即支付」;RN 不传) */
  renderOrderExtra?: (order: EduShopOrderView) => ReactNode
}

export function EduShopScreen({
  t,
  colorScheme = 'light',
  onBack,
  courses,
  coursesLoading,
  coursesError,
  hasMoreCourses,
  onLoadMoreCourses,
  onRetryCourses,
  orders,
  ordersLoading,
  ordersError,
  hasMoreOrders,
  onLoadMoreOrders,
  onRetryOrders,
  onBuy,
  onCancelOrder,
  actionPending,
  formatDate,
  orderStatusLabel,
  hideHeader,
  numColumns,
  renderPager,
  renderTabGate,
  renderOrderExtra,
}: EduShopScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [tab, setTab] = useState<'courses' | 'orders'>('courses')
  const [cancelTarget, setCancelTarget] = useState<EduShopOrderView | null>(null)
  const fmt = formatDate ?? ((iso: string | null) => iso ?? '')
  const cols = numColumns ?? 1
  const tabGate = renderTabGate?.(tab) ?? null

  return (
    <GlassPage
      style={styles.container}
      title={t('eduShop.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
      hideHeader={hideHeader}
    >
      <View style={styles.tabRow}>
        <Tappable
          onPress={() => setTab('courses')}
          style={[styles.tab, tab === 'courses' && styles.tabOn]}
          accessibilityRole="tab"
        >
          <Text style={tab === 'courses' ? styles.tabOnText : styles.tabText}>
            {t('eduShop.courses')}
          </Text>
        </Tappable>
        <Tappable
          onPress={() => setTab('orders')}
          style={[styles.tab, tab === 'orders' && styles.tabOn]}
          accessibilityRole="tab"
        >
          <Text style={tab === 'orders' ? styles.tabOnText : styles.tabText}>
            {t('eduShop.orders')}
          </Text>
        </Tappable>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        {tabGate ? (
          tabGate
        ) : tab === 'courses' ? (
          coursesError ? (
            <ErrorState
              message={coursesError}
              onRetry={onRetryCourses}
              retryLabel={t('common.retry')}
              colorScheme={colorScheme}
            />
          ) : courses.length === 0 && !coursesLoading ? (
            <EmptyState
              icon={<Package size={26} color={tk.text.secondary} />}
              title={t('eduShop.emptyCourses')}
              colorScheme={colorScheme}
            />
          ) : (
            <>
              <View style={[styles.list, cols > 1 && styles.listGrid]}>
                {courses.map((c) => (
                  <View key={c.id} style={[styles.card, cols > 1 && styles.gridCard]}>
                    {c.coverImage ? (
                      <Image source={{ uri: c.coverImage }} style={styles.cover} />
                    ) : null}
                    <View style={styles.cardBody}>
                      <Text style={styles.courseTitle}>{c.title}</Text>
                      {c.lecturerName || c.lessonCount ? (
                        <Text style={styles.meta}>
                          {[
                            c.lecturerName,
                            (c.lessonCount ?? 0) > 0
                              ? t('eduShop.lessons', { n: c.lessonCount ?? 0 })
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </Text>
                      ) : null}
                      <View style={styles.priceRow}>
                        {c.isFree ? (
                          <Text style={styles.freeBadge}>{t('eduShop.free')}</Text>
                        ) : (
                          <>
                            <Text style={styles.price}>{c.price ?? '—'}</Text>
                            {c.originalPrice ? (
                              <Text style={styles.originalPrice}>{c.originalPrice}</Text>
                            ) : null}
                          </>
                        )}
                        <Tappable
                          onPress={() => onBuy(c)}
                          disabled={actionPending}
                          style={[styles.buyBtn, actionPending && styles.btnDisabled]}
                          pressedStyle={styles.btnPressed}
                          accessibilityRole="button"
                        >
                          <ShoppingCart size={14} color={tk.brand.ctaForeground} />
                          <Text style={styles.buyBtnText}>{t('eduShop.buy')}</Text>
                        </Tappable>
                      </View>
                    </View>
                  </View>
                ))}
                {coursesLoading ? <ActivityIndicator color={tk.brand.cta} /> : null}
                {hasMoreCourses && !coursesLoading ? (
                  <Tappable
                    onPress={onLoadMoreCourses}
                    style={styles.moreBtn}
                    pressedStyle={styles.btnPressed}
                    accessibilityRole="button"
                  >
                    <Text style={styles.moreBtnText}>{t('eduShop.loadMore')}</Text>
                  </Tappable>
                ) : null}
              </View>
              {renderPager?.('courses')}
            </>
          )
        ) : ordersError ? (
          <ErrorState
            message={ordersError}
            onRetry={onRetryOrders}
            retryLabel={t('common.retry')}
            colorScheme={colorScheme}
          />
        ) : orders.length === 0 && !ordersLoading ? (
          <EmptyState title={t('eduShop.emptyOrders')} colorScheme={colorScheme} />
        ) : (
          <>
            <View style={styles.list}>
              {orders.map((o) => (
                <View key={o.id} style={styles.card}>
                  <View style={styles.cardHeadRow}>
                    <Text style={styles.courseTitle} numberOfLines={1}>
                      {o.targetTitle ?? o.orderNo}
                    </Text>
                    <Text style={styles.statusBadge}>
                      {orderStatusLabel ? orderStatusLabel(o.status) : o.status}
                    </Text>
                  </View>
                  <Text style={styles.meta}>
                    {o.orderNo} · x{o.quantity} · {fmt(o.createdAt ?? null)}
                  </Text>
                  <View style={styles.priceRow}>
                    <Text style={styles.price}>{o.payAmount ?? '—'}</Text>
                    {renderOrderExtra?.(o)}
                    {o.status === 'pending' ? (
                      <Tappable
                        onPress={() => setCancelTarget(o)}
                        style={styles.minorBtn}
                        pressedStyle={styles.btnPressed}
                        accessibilityRole="button"
                      >
                        <Text style={styles.minorBtnText}>{t('eduShop.cancelOrder')}</Text>
                      </Tappable>
                    ) : null}
                  </View>
                </View>
              ))}
              {ordersLoading ? <ActivityIndicator color={tk.brand.cta} /> : null}
              {hasMoreOrders && !ordersLoading ? (
                <Tappable
                  onPress={onLoadMoreOrders}
                  style={styles.moreBtn}
                  pressedStyle={styles.btnPressed}
                  accessibilityRole="button"
                >
                  <Text style={styles.moreBtnText}>{t('eduShop.loadMore')}</Text>
                </Tappable>
              ) : null}
            </View>
            {renderPager?.('orders')}
          </>
        )}
      </ScrollView>

      <Modal
        visible={cancelTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelTarget(null)}
      >
        <View
          style={styles.modalOverlay}
          accessibilityViewIsModal
          onAccessibilityEscape={() => setCancelTarget(null)}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t('eduShop.cancelConfirmTitle')}</Text>
            <Text style={styles.modalDesc}>
              {t('eduShop.cancelConfirmDesc')} {cancelTarget?.targetTitle ?? ''}
            </Text>
            <View style={styles.modalActions}>
              <Tappable
                onPress={() => setCancelTarget(null)}
                style={styles.minorBtn}
                pressedStyle={styles.btnPressed}
                accessibilityRole="button"
              >
                <Text style={styles.minorBtnText}>{t('common.cancel')}</Text>
              </Tappable>
              <Tappable
                onPress={() => {
                  if (cancelTarget) onCancelOrder(cancelTarget.id)
                  setCancelTarget(null)
                }}
                style={styles.dangerBtn}
                pressedStyle={styles.btnPressed}
                accessibilityRole="button"
              >
                <Text style={styles.dangerBtnText}>{t('eduShop.cancelOrder')}</Text>
              </Tappable>
            </View>
          </View>
        </View>
      </Modal>
    </GlassPage>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: { ...rnType.heading, color: tk.text.primary },
    tabRow: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.lg,
      paddingBottom: rnSpacing.md,
    },
    tab: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    tabOn: { backgroundColor: tk.brand.cta, borderColor: tk.brand.cta },
    tabText: { fontSize: rnType.body.size, color: tk.text.secondary },
    tabOnText: {
      fontSize: rnType.body.size,
      color: tk.brand.ctaForeground,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    body: { padding: rnSpacing.lg },
    list: { gap: rnSpacing.md },
    listGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 0,
      rowGap: rnSpacing.md,
      justifyContent: 'space-between',
    },
    gridCard: { width: '32%' },
    card: {
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.card,
      overflow: 'hidden',
      gap: rnSpacing.sm,
    },
    cover: { width: '100%', height: 140, backgroundColor: tk.surface.muted },
    cardBody: { padding: rnSpacing.lg, gap: rnSpacing.xs },
    cardHeadRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    courseTitle: { flex: 1, ...rnType.title, color: tk.text.primary },
    meta: { fontSize: rnType.label.size, color: tk.text.medium },
    priceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: rnSpacing.xs,
    },
    price: { ...rnType.title, color: tk.brand.cta },
    originalPrice: {
      fontSize: rnType.label.size,
      color: tk.text.medium,
      textDecorationLine: 'line-through',
      marginLeft: rnSpacing.sm,
    },
    freeBadge: { ...rnType.body, color: tk.success.deepText, fontWeight: FONT_WEIGHTS.semibold },
    statusBadge: { fontSize: rnType.label.size, color: tk.text.secondary },
    buyBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      height: rnControlHeight.compact,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
    },
    buyBtnText: {
      fontSize: rnType.body.size,
      color: tk.brand.ctaForeground,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    moreBtn: {
      alignItems: 'center',
      height: rnControlHeight.regular,
      justifyContent: 'center',
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    moreBtnText: { fontSize: rnType.body.size, color: tk.text.primary },
    minorBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      height: rnControlHeight.regular,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    minorBtnText: { fontSize: rnType.body.size, color: tk.text.primary },
    dangerBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      height: rnControlHeight.regular,
      paddingHorizontal: rnSpacing.lg,
      borderRadius: rnRadius.md,
      backgroundColor: tk.danger.DEFAULT,
    },
    dangerBtnText: {
      fontSize: rnType.body.size,
      color: tk.surface.onBrand,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: rnCssLight.black50,
      alignItems: 'center',
      justifyContent: 'center',
      padding: rnSpacing['2xl'],
    },
    modalCard: {
      width: '100%',
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.card,
      padding: rnSpacing.lg,
      gap: rnSpacing.md,
    },
    modalTitle: { ...rnType.title, color: tk.text.primary },
    modalDesc: { ...rnType.body, color: tk.text.secondary },
    modalActions: { flexDirection: 'row', gap: rnSpacing.sm, justifyContent: 'flex-end' },
    btnDisabled: { opacity: 0.6 },
    btnPressed: { opacity: 0.8 },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
