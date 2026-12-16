// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { rnType, FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnSpacingFor } from '@ihui/design-tokens'

import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'

import { Button, Refreshable, badgeBox, cardSurfaceRaised } from '@ihui/ui-native'
/**
 * ConnectorsScreen — 跨端共享「连接器管理屏」(G-921 第二枚,2026-10-21)。
 *
 * 为什么进共享层:守门 39(门体 `scripts/check-rn-app-migration.mjs`)在 G-922 后按四维判
 * 迁移 —— 其中「屏级共享(V2)」要求 RN 侧有 `@ihui/rn-app` import 的同时,`packages/app`
 * 里真有同名的那个屏。本文件就是该维的第二枚落地样本(与 `features/payment/PaymentScreen.tsx`
 * 同型:props 注入式,平台只留 API 调用 / 导航 / 二次确认弹层)。
 *
 * 平台无关边界(照既有共享屏的写法,不自立门户):
 *  - 导航:只收 `onBack` 回调,不 import 任何 router(与 PaymentScreen 同一条口径);
 *  - 数据:条目是平台注入的 `ConnectorItem` —— 共享层不依赖 `@ihui/api-client`(packages/app
 *    的依赖表里确实没有它),时间格式化由平台侧做完再注入 `lastSyncText`;
 *  - 二次确认:删除确认弹层属平台能力(`appAlert`),共享层只发 `onDelete(item)` —— 不把
 *    "要不要弹、弹什么"搬进共享层;
 *  - 文案:`connectors.*` / `common.*` 业务键由共享层直接 `t()`(先例:PaymentScreen 的
 *    `payment.*`),`t` 由平台注入。
 */
/** 连接器条目(平台注入;字段对齐 mobile-rn 侧 api-client 的 ConnectorEntry 子集) */
export interface ConnectorItem {
  /** 唯一标识(作为列表 key),格式 {type}:{slug} */
  key: string
  name: string
  /** 类型:yuque|feishu|wecom|dingtalk */
  type: string
  enabled: boolean
  /** 是否已配置(决定能否同步,见 canSyncConnector) */
  configured: boolean
  /** 已格式化的最近同步时间文本(平台注入);空串 = 从未同步(渲染时回落 neverSync) */
  lastSyncText: string
  /** 同步条目数;0 = 不渲染该行 */
  syncItemsCount: number
  /** 最近一次同步错误(可空) */
  lastError?: string | null
  /** 平台托管(凭据由平台提供) */
  managed?: boolean
  /** 声明式操作数量 */
  operationCount?: number
}

/** 平台一键接入候选(平台侧从 catalog 映射,共享层不依赖 api-client) */
export interface ManagedConnectorCandidate {
  type: string
  label: string
  description: string
  available: boolean
  connected: boolean
  missingKeys?: string[]
}

/**
 * 未配置的连接器不允许同步 —— 先配置再同步,不给假成功。
 *
 * 这条是**业务判据**而不是平台差异,所以随 UI 一起下沉:两端共用同一枚函数,改判据只改一处
 * (mobile-rn 原实现里它是屏内私有函数,web 侧若另写一份就会漂)。
 */
export function canSyncConnector(item: ConnectorItem): boolean {
  return item.configured && item.enabled
}

export interface ConnectorsScreenProps {
  t: TFunction
  items: ConnectorItem[]
  loading: boolean
  refreshing: boolean
  /** 错误态文案(非空则渲染错误态 + 重试钮) */
  error: string
  /** 正在操作的条目 key(置忙禁用);空串 = 无 */
  busyKey: string
  /** 启停切换回调(平台注入:setConnectorEnabled + reload) */
  onToggle: (item: ConnectorItem) => void
  /** 同步回调(平台注入:先按 canSyncConnector 判,再 syncConnector + reload) */
  onSync: (item: ConnectorItem) => void
  /** 删除回调(平台注入:二次确认弹层确认后 deleteConnector + reload) */
  onDelete: (item: ConnectorItem) => void
  /** 平台一键接入候选(可选;不注入就不渲染快捷区) */
  managedCandidates?: ManagedConnectorCandidate[]
  /** 一键接入回调 */
  onConnectManaged?: (candidate: ManagedConnectorCandidate) => void
  /** 正在接入的平台类型 */
  connectingType?: string
  /** 下拉刷新回调 */
  onRefresh: () => void
  /** 错误态重试回调(与下拉刷新分开:原实现重试不进刷新态) */
  onRetry: () => void
  /**
   * 返回回调(**可选**):不注入就不渲染返回键 —— mobile-rn 该屏下沉前的 NavBar 未接 onBack
   * (按路由表进,原生返回键兜底),本枚只搬 UI 不改交互,故 wrapper 默认不注入。
   * 后续要补返回键,wrapper 传 `navigation.goBack()` 即可,共享层已具备这一位。
   */
  onBack?: () => void
  colorScheme?: 'light' | 'dark'
}

export function ConnectorsScreen({
  t,
  items,
  loading,
  refreshing,
  error,
  busyKey,
  onToggle,
  onSync,
  onDelete,
  managedCandidates,
  onConnectManaged,
  connectingType,
  onRefresh,
  onRetry,
  onBack,
  colorScheme = 'light',
}: ConnectorsScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header>
          {onBack ? (
            <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          ) : null}
          <Text style={onBack ? styles.title : styles.titleNoBack}>{t('connectors.title')}</Text>
        </PageShell.Header>
      }
    >
      {loading ? (
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      ) : (
        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {managedCandidates && managedCandidates.length > 0 ? (
            <View style={styles.quickBox}>
              <Text style={styles.quickTitle}>{t('connectors.quickTitle')}</Text>
              <Text style={styles.quickHint}>{t('connectors.quickHint')}</Text>
              {managedCandidates.map((candidate) => {
                const connecting = connectingType === candidate.type
                return (
                  <View key={candidate.type} style={styles.quickRow}>
                    <View style={styles.quickInfo}>
                      <Text style={styles.quickLabel}>{candidate.label}</Text>
                      <Text numberOfLines={2} style={styles.quickDesc}>
                        {candidate.description}
                      </Text>
                      {!candidate.available && candidate.missingKeys?.length ? (
                        <Text style={styles.quickMissing}>
                          {t('connectors.managedUnavailableHint')}
                        </Text>
                      ) : null}
                    </View>
                    <Button
                      variant="default"
                      className="h-auto px-0"
                      disabled={!candidate.available || candidate.connected || connecting}
                      onPress={() => onConnectManaged?.(candidate)}
                      style={[
                        styles.actionBtn,
                        styles.actionSolid,
                        (!candidate.available || candidate.connected) && styles.actionDisabled,
                      ]}
                      accessibilityLabel={t('connectors.connectNow')}
                    >
                      <Text style={styles.actionSolidText}>
                        {candidate.connected
                          ? t('connectors.connected')
                          : connecting
                            ? t('connectors.connecting')
                            : t('connectors.connectNow')}
                      </Text>
                    </Button>
                  </View>
                )
              })}
            </View>
          ) : null}
          {items.length === 0 ? (
            <EmptyState title={t('connectors.empty')} colorScheme={colorScheme} />
          ) : (
            items.map((item) => {
              const busy = busyKey === item.key
              return (
                <View key={item.key} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text numberOfLines={1} style={styles.cardName}>
                      {item.name}
                    </Text>
                    <View style={[styles.badge, item.enabled ? styles.badgeOn : styles.badgeOff]}>
                      <Text style={item.enabled ? styles.badgeOnText : styles.badgeOffText}>
                        {item.enabled ? t('connectors.enabled') : t('connectors.disabled')}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.meta}>
                    {item.type} ·{' '}
                    {item.configured ? t('connectors.configured') : t('connectors.notConfigured')}
                    {item.managed ? ` · ${t('connectors.managedBadge')}` : ''}
                  </Text>
                  {item.operationCount ? (
                    <Text style={styles.meta}>
                      {t('connectors.operationCount', { count: item.operationCount })}
                    </Text>
                  ) : null}
                  <Text style={styles.meta}>
                    {t('connectors.lastSyncAt')}: {item.lastSyncText || t('connectors.neverSync')}
                  </Text>
                  {item.syncItemsCount > 0 ? (
                    <Text style={styles.meta}>
                      {t('connectors.items')}: {item.syncItemsCount}
                    </Text>
                  ) : null}
                  {item.lastError ? <Text style={styles.itemError}>{item.lastError}</Text> : null}

                  <View style={styles.actions}>
                    <Button
                      variant="default"
                      className="h-auto px-0"
                      disabled={busy}
                      onPress={() => onToggle(item)}
                      style={[styles.actionBtn, styles.actionSolid]}
                      accessibilityLabel={
                        item.enabled ? t('connectors.disable') : t('connectors.enable')
                      }
                    >
                      <Text style={styles.actionSolidText}>
                        {item.enabled ? t('connectors.disable') : t('connectors.enable')}
                      </Text>
                    </Button>
                    <Button
                      variant="outline"
                      className="h-auto px-0"
                      disabled={busy}
                      onPress={() => onSync(item)}
                      style={[styles.actionBtn, styles.actionOutline]}
                      accessibilityLabel={t('connectors.sync')}
                    >
                      <Text style={styles.actionOutlineText}>{t('connectors.sync')}</Text>
                    </Button>
                    <Button
                      variant="outline"
                      className="h-auto px-0"
                      disabled={busy}
                      onPress={() => onDelete(item)}
                      style={[styles.actionBtn, styles.actionOutline]}
                      accessibilityLabel={t('connectors.delete')}
                    >
                      <Text style={styles.actionOutlineText}>{t('connectors.delete')}</Text>
                    </Button>
                  </View>
                </View>
              )
            })
          )}
        </ScrollView>
      )}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    /** 无返回键时标题自己顶到上边(否则多出 8 的空档,与原 NavBar 顶距不对齐) */
    titleNoBack: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    body: { flex: 1 },
    bodyContent: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },
    quickBox: {
      ...cardSurfaceRaised(tk),
      marginBottom: rnSpacing.md,
      paddingVertical: rnSpacing.md,
    },
    quickTitle: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    quickHint: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    quickRow: {
      marginTop: rnSpacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
    },
    quickInfo: { flex: 1, marginRight: rnSpacing.sm },
    quickLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    quickDesc: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    quickMissing: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.error.onBg,
    },
    card: {
      ...cardSurfaceRaised(tk, 'subtle'),
      marginBottom: rnSpacing.md,
      padding: rnSpacingFor.cardPad,
    },
    cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    cardName: {
      flex: 1,
      marginRight: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    badge: {
      ...badgeBox,
    },
    badgeOn: { backgroundColor: tk.brand.DEFAULT },
    badgeOff: { backgroundColor: tk.surface.muted },
    badgeOnText: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.brand.foreground },
    badgeOffText: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.secondary },
    meta: { marginTop: rnSpacing.xs, fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.medium },
    itemError: { marginTop: rnSpacing.sm, fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.error.onBg },
    actions: { marginTop: rnSpacing.md, flexDirection: 'row', alignItems: 'center' },
    actionBtn: {
      marginRight: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadiusFor.control,
    },
    actionSolid: { backgroundColor: tk.brand.DEFAULT },
    actionDisabled: { opacity: 0.5 },
    actionOutline: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.strong,
    },
    actionSolidText: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.brand.foreground },
    actionOutlineText: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.medium },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
