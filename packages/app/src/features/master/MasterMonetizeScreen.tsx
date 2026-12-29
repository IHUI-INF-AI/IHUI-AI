// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * AI 总管 · 变现路径（共享屏，2026-12-17 立）。
 *
 * 一人公司路线：把「做出来的东西怎么变成钱」落成三步走 ——
 * ① 盘点（在编 / 交付物 / 已上架，这三格是真数，读不到写读不到不画 0）；
 * ② 让总管写变现方案或一键生成上架草案（可点一份产物设为主推；草案带检查清单，可复制、可带进上架页预填）；
 * ③ 四条落地入口 + 上架后每天 20:00 跟进提醒。
 * 对外动作不代按：上架、发送、收款都由用户自己在页面确认。
 * 所有纯逻辑（话术/折算/检查清单/预填映射）都在 `@ihui/shared/master`，Web 与 RN 共用一份。
 */
import { useEffect, useMemo, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import {
  Check,
  Clock,
  Coins,
  FileText,
  Info,
  RefreshCw,
  Sparkles,
  Store,
} from 'lucide-react-native'
import { ICON_SIZES } from '@ihui/design-tokens'
import { Button, Refreshable, Tappable } from '@ihui/ui-native'
import {
  applyListingMetric,
  buildFollowupPrompt,
  buildMetricsPrompt,
  buildMonetizePrompt,
  checkListingDraft,
  draftPriceRangeText,
  draftToText,
  marketCaption,
  metricsSummaryText,
  normalizeListingMetrics,
  removeListingMetric,
  type ArtifactSummary,
  type DraftState,
  type ListingDraft,
  type ListingMetricsStore,
  type LoadState,
  type MarketSummary,
  type MasterLedger,
} from '@ihui/shared/master'
import { PageShell } from '../../components/PageShell'
import { ErrorToast } from '../../components/ErrorToast'
import { HeaderIconButton } from '../../components/HeaderIconButton'
import { TextField } from '../../components/TextField'
import { EmptyState } from '../../components/ScreenStates'
import { getTokens } from '../../theme/tokens'
import { createMasterOpsStyles } from './master-ops-styles'
import { useMasterT } from './master-i18n'

interface MasterMonetizeScreenProps {
  colorScheme: 'light' | 'dark'
  ledger: MasterLedger
  artifacts: LoadState<ArtifactSummary>
  market: LoadState<MarketSummary>
  /** 上架后老板手工记的真实数据（曝光/咨询/成交/收入）；不传按读取中处理。 */
  metrics?: LoadState<ListingMetricsStore>
  loading?: boolean
  onRefresh?: () => void
  onBack?: () => void
  /** 保存整份真实数据（记一笔/删一条都由共享层先算好新 store）；失败返回 null。 */
  onSaveMetric?: (store: ListingMetricsStore) => Promise<ListingMetricsStore | null>
  onGenerateDraft: (input: {
    artifacts?: Array<{ name: string; kind?: string }>
    focusName?: string
    staffTotal?: number
    published?: number
    pending?: number
  }) => Promise<ListingDraft | null>
  onCopyDraft: (text: string) => Promise<boolean>
  onGoCreateWithDraft: (draft: ListingDraft) => void
  onAskMaster?: (text: string) => void
  onOpenArtifacts?: () => void
  onOpenAgents?: () => void
  onOpenPublish?: () => void
  onOpenEarnings?: () => void
  onOpenDistribution?: () => void
  testID?: string
}

export function MasterMonetizeScreen({
  colorScheme,
  ledger,
  artifacts,
  market,
  metrics: metricsProp,
  loading = false,
  onRefresh,
  onBack,
  onSaveMetric,
  onGenerateDraft,
  onCopyDraft,
  onGoCreateWithDraft,
  onAskMaster,
  onOpenArtifacts,
  onOpenAgents,
  onOpenPublish,
  onOpenEarnings,
  onOpenDistribution,
  testID,
}: MasterMonetizeScreenProps) {
  const t = useMasterT()
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createMasterOpsStyles(tk), [tk])
  const [draftState, setDraftState] = useState<DraftState>({ status: 'idle' })
  const [pinIndex, setPinIndex] = useState<number | null>(null)
  const [copyHint, setCopyHint] = useState<string | null>(null)
  const [metrics, setMetrics] = useState<LoadState<ListingMetricsStore>>(
    metricsProp ?? { status: 'loading' },
  )
  const [metricName, setMetricName] = useState('')
  const [metricNameTouched, setMetricNameTouched] = useState(false)
  const [metricExposure, setMetricExposure] = useState('')
  const [metricInquiries, setMetricInquiries] = useState('')
  const [metricOrders, setMetricOrders] = useState('')
  const [metricRevenue, setMetricRevenue] = useState('')
  const [metricSaving, setMetricSaving] = useState(false)
  const [metricMsg, setMetricMsg] = useState<string | null>(null)

  useEffect(() => {
    if (metricsProp) setMetrics(metricsProp)
  }, [metricsProp])

  const staffTotal = ledger.roster ? ledger.roster.total : null
  const artifactItems = artifacts.status === 'ok' ? artifacts.data.items : []
  const focusIndex =
    pinIndex !== null && pinIndex >= 0 && pinIndex < artifactItems.length ? pinIndex : -1
  const focusName = focusIndex >= 0 ? (artifactItems[focusIndex]?.name ?? '') : ''

  useEffect(() => {
    if (pinIndex !== null && pinIndex >= artifactItems.length) setPinIndex(null)
  }, [artifactItems.length, pinIndex])

  useEffect(() => {
    if (metricNameTouched || metricName.trim()) return
    const suggested = draftState.status === 'ok' ? draftState.data.title : focusName
    if (suggested) setMetricName(suggested)
  }, [draftState, focusName, metricName, metricNameTouched])

  const handleRefresh = () => {
    setPinIndex(null)
    onRefresh?.()
  }

  const generateDraft = async () => {
    if (draftState.status === 'loading') return
    setDraftState({ status: 'loading' })
    setCopyHint(null)
    const input: Parameters<MasterMonetizeScreenProps['onGenerateDraft']>[0] = {}
    if (artifacts.status === 'ok' && artifacts.data.items.length > 0) {
      input.artifacts = artifacts.data.items.map((item) => ({ name: item.name, kind: item.kind }))
    }
    if (focusName) input.focusName = focusName
    if (staffTotal !== null) input.staffTotal = staffTotal
    if (market.status === 'ok') {
      input.published = market.data.published
      input.pending = market.data.pending
    }
    try {
      const draft = await onGenerateDraft(input)
      setDraftState(draft ? { status: 'ok', data: draft } : { status: 'empty' })
    } catch {
      setDraftState({ status: 'error' })
    }
  }

  const copyDraft = async (draft: ListingDraft) => {
    try {
      const ok = await onCopyDraft(draftToText(draft, t))
      setCopyHint(ok ? t('master.monetize.copiedHint') : t('master.monetize.copyFailedHint'))
    } catch {
      setCopyHint(t('master.monetize.copyFailedHint'))
    }
  }

  const saveMetric = async () => {
    if (metricSaving || !onSaveMetric) return
    if (metrics.status !== 'ok') {
      setMetricMsg(
        metrics.status === 'loading'
          ? t('master.monetize.metricsLoading')
          : t('master.monetize.metricsUnavailable'),
      )
      return
    }
    const applied = applyListingMetric(
      metrics.data,
      {
        name: metricName,
        exposure: metricExposure,
        inquiries: metricInquiries,
        orders: metricOrders,
        revenueYuan: metricRevenue,
      },
      new Date().toISOString(),
      t,
    )
    if (!applied.ok) {
      setMetricMsg(applied.error)
      return
    }
    setMetricSaving(true)
    setMetricMsg(null)
    try {
      const saved = await onSaveMetric(applied.store)
      if (!saved) {
        setMetricMsg(t('master.monetize.saveMetricFailed'))
        return
      }
      setMetrics({ status: 'ok', data: normalizeListingMetrics(saved) })
      setMetricMsg(t('master.monetize.metricSaved', { name: applied.entry.name }))
      setMetricExposure('')
      setMetricInquiries('')
      setMetricOrders('')
      setMetricRevenue('')
    } catch {
      setMetricMsg(t('master.monetize.saveMetricFailed'))
    } finally {
      setMetricSaving(false)
    }
  }

  const deleteMetric = async (name: string) => {
    if (metrics.status !== 'ok' || !onSaveMetric) return
    const previous = metrics.data
    const next = removeListingMetric(previous, name)
    setMetrics({ status: 'ok', data: next })
    try {
      const saved = await onSaveMetric(next)
      if (saved) {
        setMetrics({ status: 'ok', data: normalizeListingMetrics(saved) })
      } else {
        setMetrics({ status: 'ok', data: previous })
        setMetricMsg(t('master.monetize.deleteMetricFailed'))
      }
    } catch {
      setMetrics({ status: 'ok', data: previous })
      setMetricMsg(t('master.monetize.deleteMetricFailed'))
    }
  }

  const marketLinks: Array<{
    key: string
    title: string
    caption: string
    icon: typeof Store
    onPress?: () => void
  }> = [
    {
      key: 'agents',
      title: t('master.monetize.link.agents.title'),
      caption: marketCaption(market, t),
      icon: Store,
      onPress: onOpenAgents,
    },
    {
      key: 'publish',
      title: t('master.monetize.link.publish.title'),
      caption: t('master.monetize.link.publish.caption'),
      icon: FileText,
      onPress: onOpenPublish,
    },
    {
      key: 'earnings',
      title: t('master.monetize.link.earnings.title'),
      caption: t('master.monetize.link.earnings.caption'),
      icon: Coins,
      onPress: onOpenEarnings,
    },
    {
      key: 'distribution',
      title: t('master.monetize.link.distribution.title'),
      caption: t('master.monetize.link.distribution.caption'),
      icon: Sparkles,
      onPress: onOpenDistribution,
    },
  ]

  return (
    <PageShell
      colorScheme={colorScheme}
      title={t('master.monetize.title')}
      onBack={onBack}
      actions={
        onRefresh ? (
          <HeaderIconButton
            icon={RefreshCw}
            onPress={handleRefresh}
            accessibilityLabel={t('master.monetize.refreshA11y')}
            colorScheme={colorScheme}
          />
        ) : undefined
      }
    >
      <View style={styles.body} testID={testID}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh ? <Refreshable refreshing={loading} onRefresh={handleRefresh} /> : undefined
          }
        >
          <View style={styles.tileRow}>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>{staffTotal !== null ? String(staffTotal) : '—'}</Text>
              <Text style={styles.tileLabel}>{t('master.monetize.tileStaff')}</Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>
                {artifacts.status === 'ok'
                  ? String(artifacts.data.total)
                  : artifacts.status === 'loading'
                    ? '…'
                    : '—'}
              </Text>
              <Text style={styles.tileLabel}>{t('master.monetize.tileArtifacts')}</Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>
                {market.status === 'ok'
                  ? String(market.data.published)
                  : market.status === 'loading'
                    ? '…'
                    : '—'}
              </Text>
              <Text style={styles.tileLabel}>{t('master.monetize.tilePublished')}</Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('master.monetize.s1.title')}</Text>
            <Text style={styles.sectionText}>{t('master.monetize.s1.text')}</Text>
            <View style={styles.actions}>
              {onOpenArtifacts ? (
                <Button variant="secondary" size="sm" onPress={onOpenArtifacts}>
                  {t('master.monetize.openArtifacts')}
                </Button>
              ) : null}
              <Text style={styles.subNote}>
                {artifacts.status === 'ok'
                  ? t('master.monetize.artifactsTotal', { total: artifacts.data.total })
                  : artifacts.status === 'loading'
                    ? t('master.monetize.artifactsLoading')
                    : t('master.monetize.artifactsUnavailable')}
              </Text>
            </View>
            {artifacts.status === 'ok' && artifacts.data.total === 0 ? (
              <EmptyState bare title={t('master.monetize.s1.empty')} colorScheme={colorScheme} />
            ) : null}
            {artifactItems.length > 0 ? (
              <View style={styles.mutedBox}>
                <Text style={styles.sectionText}>{t('master.monetize.recentArtifacts')}</Text>
                {artifactItems.map((item, index) => {
                  const focused = focusIndex === index
                  return (
                    <Tappable
                      key={`${item.name}-${index}`}
                      onPress={() => setPinIndex(focused ? null : index)}
                      style={[styles.row, index > 0 && styles.rowDivider]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: focused }}
                      accessibilityLabel={t('master.monetize.pinA11y', { name: item.name })}
                    >
                      <View style={styles.rowMain}>
                        <Text style={styles.rowTitle}>{item.name}</Text>
                        <Text style={styles.rowText}>
                          {[item.kind, item.createdAt ? item.createdAt.slice(0, 10) : '']
                            .filter(Boolean)
                            .join(' · ') || t('master.monetize.artifactFallback')}
                        </Text>
                      </View>
                      {focused ? (
                        <View style={styles.badgeGold}>
                          <Text style={styles.badgeGoldText}>{t('master.monetize.pinned')}</Text>
                        </View>
                      ) : null}
                    </Tappable>
                  )
                })}
                {artifactItems.length > 1 ? (
                  <Text style={styles.subNote}>{t('master.monetize.pinHint')}</Text>
                ) : null}
              </View>
            ) : null}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('master.monetize.s2.title')}</Text>
            <Text style={styles.sectionText}>{t('master.monetize.s2.text')}</Text>
            {focusName ? (
              <Text style={styles.subNote}>
                {t('master.monetize.focusNote', { name: focusName })}
              </Text>
            ) : null}
            <View style={styles.actions}>
              {onAskMaster ? (
                <Button
                  variant="default"
                  size="sm"
                  onPress={() =>
                    onAskMaster(
                      buildMonetizePrompt({ artifacts, staffTotal, market, focusName }, t),
                    )
                  }
                >
                  {t('master.monetize.askMaster')}
                </Button>
              ) : null}
            </View>
            <View style={styles.mutedBox}>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle}>{t('master.monetize.draftBoxTitle')}</Text>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={draftState.status === 'loading'}
                  onPress={() => void generateDraft()}
                >
                  {draftState.status === 'loading'
                    ? t('master.monetize.generating')
                    : t('master.monetize.generate')}
                </Button>
              </View>
              {draftState.status === 'idle' ? (
                <Text style={styles.subNote}>{t('master.monetize.draftIdle')}</Text>
              ) : null}
              {draftState.status === 'loading' ? (
                <Text style={styles.subNote}>{t('master.monetize.draftLoading')}</Text>
              ) : null}
              {draftState.status === 'empty' ? (
                <EmptyState
                  dense
                  title={t('master.monetize.draftEmpty')}
                  colorScheme={colorScheme}
                />
              ) : null}
              {draftState.status === 'error' ? (
                <ErrorToast message={t('master.monetize.draftError')} />
              ) : null}
              {draftState.status === 'ok' ? (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>
                    {draftState.data.title || t('master.monetize.draftFallback')}
                  </Text>
                  {draftState.data.summary ? (
                    <Text style={styles.sectionText}>{draftState.data.summary}</Text>
                  ) : null}
                  {draftPriceRangeText(draftState.data, t) || draftState.data.priceBasis ? (
                    <Text style={styles.sectionText}>
                      {t('master.monetize.pricing', {
                        price:
                          draftPriceRangeText(draftState.data, t) ||
                          t('master.monetize.notProvided'),
                      })}
                      {draftState.data.priceBasis
                        ? t('master.monetize.priceBasis', { basis: draftState.data.priceBasis })
                        : ''}
                    </Text>
                  ) : null}
                  {draftState.data.tags.length > 0 ? (
                    <Text style={styles.subNote}>
                      {t('master.monetize.tags', { tags: draftState.data.tags.join(' / ') })}
                    </Text>
                  ) : null}
                  {draftState.data.copy ? (
                    <Text style={styles.draftCopy}>{draftState.data.copy}</Text>
                  ) : null}
                  {draftState.data.delivery.length > 0 ? (
                    <View>
                      {draftState.data.delivery.map((item, index) => (
                        <Text key={`${item}-${index}`} style={styles.subNote}>
                          {index + 1}. {item}
                        </Text>
                      ))}
                    </View>
                  ) : null}

                  <Text style={styles.sectionTitle}>{t('master.monetize.checklistTitle')}</Text>
                  {checkListingDraft(draftState.data, t).map((item) => (
                    <View key={item.key} style={styles.checkRow}>
                      {item.ok ? (
                        <Check size={ICON_SIZES.sm} color={tk.success.deepText} />
                      ) : (
                        <Info size={ICON_SIZES.sm} color={tk.warning.amberText} />
                      )}
                      <View style={styles.rowMain}>
                        <Text style={styles.checkText}>{item.label}</Text>
                        {item.hint ? (
                          <Text style={styles.hintText}>
                            {t('master.monetize.hintPrefix', { hint: item.hint })}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  ))}

                  <View style={styles.actions}>
                    <Button
                      variant="secondary"
                      size="sm"
                      onPress={() => void copyDraft(draftState.data)}
                    >
                      {t('master.monetize.copyDraft')}
                    </Button>
                    <Button
                      variant="default"
                      size="sm"
                      onPress={() => onGoCreateWithDraft(draftState.data)}
                    >
                      {t('master.monetize.goPublish')}
                    </Button>
                  </View>
                  {copyHint ? <Text style={styles.subNote}>{copyHint}</Text> : null}
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('master.monetize.s3.title')}</Text>
            <Text style={styles.sectionText}>{t('master.monetize.s3.text')}</Text>
            {marketLinks.map((link, index) => {
              const Icon = link.icon
              return (
                <Tappable
                  key={link.key}
                  onPress={link.onPress}
                  disabled={!link.onPress}
                  style={[styles.linkRow, index > 0 && styles.rowDivider]}
                  accessibilityRole="button"
                >
                  <Icon size={ICON_SIZES.md} color={tk.text.secondary} />
                  <View style={styles.linkMain}>
                    <Text style={styles.rowTitle}>{link.title}</Text>
                    <Text style={styles.rowText}>{link.caption}</Text>
                  </View>
                </Tappable>
              )
            })}
            <View style={styles.mutedBox}>
              <View style={styles.sectionHead}>
                <Clock size={ICON_SIZES.md} color={tk.text.secondary} />
                <Text style={styles.sectionTitle}>{t('master.monetize.followupTitle')}</Text>
              </View>
              <Text style={styles.sectionText}>{t('master.monetize.followupText')}</Text>
              {onAskMaster ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onPress={() =>
                    onAskMaster(
                      buildFollowupPrompt(
                        draftState.status === 'ok' ? draftState.data.title : focusName,
                        t,
                      ),
                    )
                  }
                >
                  {t('master.monetize.followupButton')}
                </Button>
              ) : null}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('master.monetize.s4.title')}</Text>
            <Text style={styles.sectionText}>{t('master.monetize.s4.text')}</Text>
            <TextField
              colorScheme={colorScheme}
              value={metricName}
              onChangeText={(value) => {
                setMetricName(value)
                setMetricNameTouched(true)
              }}
              placeholder={t('master.monetize.namePlaceholder')}
              placeholderTextColor={tk.text.secondary}
              style={styles.input}
              accessibilityLabel={t('master.monetize.nameA11y')}
              maxLength={120}
            />
            <View style={styles.tileRow}>
              <TextField
                colorScheme={colorScheme}
                value={metricExposure}
                onChangeText={setMetricExposure}
                placeholder={t('master.monetize.exposure')}
                placeholderTextColor={tk.text.secondary}
                style={[styles.input, { flex: 1 }]}
                accessibilityLabel={t('master.monetize.exposure')}
                keyboardType="number-pad"
              />
              <TextField
                colorScheme={colorScheme}
                value={metricInquiries}
                onChangeText={setMetricInquiries}
                placeholder={t('master.monetize.inquiries')}
                placeholderTextColor={tk.text.secondary}
                style={[styles.input, { flex: 1 }]}
                accessibilityLabel={t('master.monetize.inquiries')}
                keyboardType="number-pad"
              />
            </View>
            <View style={styles.tileRow}>
              <TextField
                colorScheme={colorScheme}
                value={metricOrders}
                onChangeText={setMetricOrders}
                placeholder={t('master.monetize.orders')}
                placeholderTextColor={tk.text.secondary}
                style={[styles.input, { flex: 1 }]}
                accessibilityLabel={t('master.monetize.orders')}
                keyboardType="number-pad"
              />
              <TextField
                colorScheme={colorScheme}
                value={metricRevenue}
                onChangeText={setMetricRevenue}
                placeholder={t('master.monetize.revenue')}
                placeholderTextColor={tk.text.secondary}
                style={[styles.input, { flex: 1 }]}
                accessibilityLabel={t('master.monetize.revenue')}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={styles.actions}>
              {onSaveMetric ? (
                <Button
                  variant="default"
                  size="sm"
                  disabled={metricSaving || metrics.status === 'loading'}
                  onPress={() => void saveMetric()}
                >
                  {metricSaving ? t('master.monetize.saving') : t('master.monetize.saveMetric')}
                </Button>
              ) : null}
              <Text style={styles.subNote}>{t('master.monetize.overwriteHint')}</Text>
            </View>
            {metricMsg ? <Text style={styles.subNote}>{metricMsg}</Text> : null}
            {metrics.status === 'error' ? (
              <ErrorToast message={t('master.monetize.metricsError')} />
            ) : null}
            {metrics.status === 'ok' ? (
              <View style={styles.mutedBox}>
                <Text style={styles.subNote}>{metricsSummaryText(metrics.data, t)}</Text>
                {metrics.data.items.map((item) => (
                  <View key={item.name} style={styles.row}>
                    <View style={styles.rowMain}>
                      <Text style={styles.rowTitle}>
                        {t('master.monetize.bracketName', { name: item.name })}
                      </Text>
                      <Text style={styles.rowText}>
                        {t('master.monetize.metricRow', {
                          exposure: item.exposure,
                          inquiries: item.inquiries,
                          orders: item.orders,
                          revenue: item.revenueYuan,
                          date: item.recordedAt ? ` · ${item.recordedAt.slice(0, 10)}` : '',
                        })}
                      </Text>
                    </View>
                    {onSaveMetric ? (
                      <Button
                        variant="ghost"
                        size="mini"
                        onPress={() => void deleteMetric(item.name)}
                        accessibilityLabel={t('master.monetize.deleteMetricA11y', {
                          name: item.name,
                        })}
                      >
                        <Text style={styles.subNote}>{t('master.monetize.deleteMetric')}</Text>
                      </Button>
                    ) : null}
                  </View>
                ))}
                {onAskMaster ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={metrics.data.items.length === 0}
                    onPress={() => onAskMaster(buildMetricsPrompt(metrics.data, focusName, t))}
                  >
                    {t('master.monetize.metricsNext')}
                  </Button>
                ) : null}
              </View>
            ) : null}
          </View>
        </ScrollView>
      </View>
    </PageShell>
  )
}
