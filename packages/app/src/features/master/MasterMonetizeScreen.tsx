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
import { ICON_SIZES, rnSpacing } from '@ihui/design-tokens'
import { NAVBAR_ACTION_GLYPH_PX } from '@ihui/shared/ui/navbar-spec'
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
import { BrandHero } from '../../components/BrandHero'
import { TextField } from '../../components/TextField'
import { getTokens } from '../../theme/tokens'
import { createMasterOpsStyles } from './master-ops-styles'
import { FieldError } from '../../components/FieldError'

export interface MasterMonetizeScreenProps {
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
      const ok = await onCopyDraft(draftToText(draft))
      setCopyHint(ok ? '已复制，去上架页直接粘贴就行' : '没复制上，请长按草案文字手动复制')
    } catch {
      setCopyHint('没复制上，请长按草案文字手动复制')
    }
  }

  const saveMetric = async () => {
    if (metricSaving || !onSaveMetric) return
    if (metrics.status !== 'ok') {
      setMetricMsg(
        metrics.status === 'loading'
          ? '还在读取之前记的上架数据，稍等片刻再点保存。'
          : '上架数据暂时读不到：先刷新再记，免得覆盖之前记的。',
      )
      return
    }
    const applied = applyListingMetric(metrics.data, {
      name: metricName,
      exposure: metricExposure,
      inquiries: metricInquiries,
      orders: metricOrders,
      revenueYuan: metricRevenue,
    })
    if (!applied.ok) {
      setMetricMsg(applied.error)
      return
    }
    setMetricSaving(true)
    setMetricMsg(null)
    try {
      const saved = await onSaveMetric(applied.store)
      if (!saved) {
        setMetricMsg('没保存上：网络或服务暂时连不上，稍后再点一次。')
        return
      }
      setMetrics({ status: 'ok', data: normalizeListingMetrics(saved) })
      setMetricMsg(`已记下《${applied.entry.name}》这一笔真实数据`)
      setMetricExposure('')
      setMetricInquiries('')
      setMetricOrders('')
      setMetricRevenue('')
    } catch {
      setMetricMsg('没保存上：网络或服务暂时连不上，稍后再点一次。')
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
        setMetricMsg('没删掉：网络或服务暂时连不上，稍后再试。')
      }
    } catch {
      setMetrics({ status: 'ok', data: previous })
      setMetricMsg('没删掉：网络或服务暂时连不上，稍后再试。')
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
      title: '智能体市场 · 我的上架',
      caption: marketCaption(market),
      icon: Store,
      onPress: onOpenAgents,
    },
    {
      key: 'publish',
      title: '内容发布',
      caption: '把写好的稿子与脚本发出去',
      icon: FileText,
      onPress: onOpenPublish,
    },
    {
      key: 'earnings',
      title: '挣钱中心',
      caption: '看分成、引流与转化',
      icon: Coins,
      onPress: onOpenEarnings,
    },
    {
      key: 'distribution',
      title: '分销推广',
      caption: '分享推广，拿佣金',
      icon: Sparkles,
      onPress: onOpenDistribution,
    },
  ]

  return (
    <PageShell
      colorScheme={colorScheme}
      title="变现路径"
      onBack={onBack}
      actions={
        onRefresh ? (
          <Button
            variant="icon-muted"
            size="icon-lg"
            onPress={handleRefresh}
            accessibilityLabel="重新读产物与上架记录"
            hitSlop={8}
          >
            <RefreshCw size={NAVBAR_ACTION_GLYPH_PX} color={tk.text.medium} />
          </Button>
        ) : undefined
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title="变现路径"
        style={{ marginBottom: rnSpacing.sm }}
        testID="master-monetize-hero"
      />
      <View style={styles.body} testID={testID}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={styles.scroll}
          contentContainerStyle={styles.content}
          refreshControl={
            onRefresh ? <Refreshable refreshing={loading} onRefresh={handleRefresh} /> : undefined
          }
        >
          <View style={styles.tileRow}>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>{staffTotal !== null ? String(staffTotal) : '—'}</Text>
              <Text style={styles.tileLabel}>在编数字员工</Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>
                {artifacts.status === 'ok'
                  ? String(artifacts.data.total)
                  : artifacts.status === 'loading'
                    ? '…'
                    : '—'}
              </Text>
              <Text style={styles.tileLabel}>已产出交付物</Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>
                {market.status === 'ok'
                  ? String(market.data.published)
                  : market.status === 'loading'
                    ? '…'
                    : '—'}
              </Text>
              <Text style={styles.tileLabel}>已上架智能体</Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>① 先看手里有什么</Text>
            <Text style={styles.sectionText}>
              卖的是你已经做出来的东西：最近交付物和你的在编班组越多，越有东西可卖。
            </Text>
            <View style={styles.actions}>
              {onOpenArtifacts ? (
                <Button variant="secondary" size="sm" onPress={onOpenArtifacts}>
                  打开产物库
                </Button>
              ) : null}
              <Text style={styles.subNote}>
                {artifacts.status === 'ok'
                  ? `交付物共 ${artifacts.data.total} 份`
                  : artifacts.status === 'loading'
                    ? '正在读产物库…'
                    : '产物库暂时读不到，进去看看'}
              </Text>
            </View>
            {artifacts.status === 'ok' && artifacts.data.total === 0 ? (
              <Text style={styles.sectionText}>
                产物库暂时是空的：先让总管或一只智能体产出一份真东西，再回来变现。
              </Text>
            ) : null}
            {artifactItems.length > 0 ? (
              <View style={styles.mutedBox}>
                <Text style={styles.sectionText}>最近交付物</Text>
                {artifactItems.map((item, index) => {
                  const focused = focusIndex === index
                  return (
                    <Tappable
                      key={`${item.name}-${index}`}
                      onPress={() => setPinIndex(focused ? null : index)}
                      style={[styles.row, index > 0 && styles.rowDivider]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: focused }}
                      accessibilityLabel={`设为主推产物：${item.name}`}
                    >
                      <View style={styles.rowMain}>
                        <Text style={styles.rowTitle}>{item.name}</Text>
                        <Text style={styles.rowText}>
                          {[item.kind, item.createdAt ? item.createdAt.slice(0, 10) : '']
                            .filter(Boolean)
                            .join(' · ') || '交付物'}
                        </Text>
                      </View>
                      {focused ? (
                        <View style={styles.badgeGold}>
                          <Text style={styles.badgeGoldText}>主推</Text>
                        </View>
                      ) : null}
                    </Tappable>
                  )
                })}
                {artifactItems.length > 1 ? (
                  <Text style={styles.subNote}>点一份设为「主推」，草案和递话都带上它。</Text>
                ) : null}
              </View>
            ) : null}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>② 让总管写变现方案</Text>
            <Text style={styles.sectionText}>
              写清卖点、定价依据、交付清单、发布文案与收款步骤；只出方案，不会替你发送、上架或收款。
            </Text>
            {focusName ? (
              <Text style={styles.subNote}>当前主推：《{focusName}》—— 草案和递话都带上。</Text>
            ) : null}
            <View style={styles.actions}>
              {onAskMaster ? (
                <Button
                  variant="default"
                  size="sm"
                  onPress={() =>
                    onAskMaster(buildMonetizePrompt({ artifacts, staffTotal, market, focusName }))
                  }
                >
                  让总管写变现方案
                </Button>
              ) : null}
            </View>
            <View style={styles.mutedBox}>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle}>一键生成上架草案</Text>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={draftState.status === 'loading'}
                  onPress={() => void generateDraft()}
                >
                  {draftState.status === 'loading' ? '生成中…' : '生成上架草案'}
                </Button>
              </View>
              {draftState.status === 'idle' ? (
                <Text style={styles.subNote}>
                  按你的产物、在编班组与市场上架情况，写出一份可直接搬进上架页的草案。
                </Text>
              ) : null}
              {draftState.status === 'loading' ? (
                <Text style={styles.subNote}>总管正在写上架草案，一般十几秒…</Text>
              ) : null}
              {draftState.status === 'empty' ? (
                <Text style={styles.subNote}>这次没生成出草案，稍后再试一次。</Text>
              ) : null}
              {draftState.status === 'error' ? (
                <FieldError
                  colorScheme={colorScheme}
                  message={'生成上架草案没成功，稍后再试一次。'}
                />
              ) : null}
              {draftState.status === 'ok' ? (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>{draftState.data.title || '上架草案'}</Text>
                  {draftState.data.summary ? (
                    <Text style={styles.sectionText}>{draftState.data.summary}</Text>
                  ) : null}
                  {draftPriceRangeText(draftState.data) || draftState.data.priceBasis ? (
                    <Text style={styles.sectionText}>
                      建议定价 {draftPriceRangeText(draftState.data) || '未给出'}
                      {draftState.data.priceBasis ? ` · 依据：${draftState.data.priceBasis}` : ''}
                    </Text>
                  ) : null}
                  {draftState.data.tags.length > 0 ? (
                    <Text style={styles.subNote}>标签：{draftState.data.tags.join(' / ')}</Text>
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

                  <Text style={styles.sectionTitle}>上架前检查清单</Text>
                  {checkListingDraft(draftState.data).map((item) => (
                    <View key={item.key} style={styles.checkRow}>
                      {item.ok ? (
                        <Check size={ICON_SIZES.sm} color={tk.success.deepText} />
                      ) : (
                        <Info size={ICON_SIZES.sm} color={tk.warning.amberText} />
                      )}
                      <View style={styles.rowMain}>
                        <Text style={styles.checkText}>{item.label}</Text>
                        {item.hint ? <Text style={styles.hintText}>建议：{item.hint}</Text> : null}
                      </View>
                    </View>
                  ))}

                  <View style={styles.actions}>
                    <Button
                      variant="secondary"
                      size="sm"
                      onPress={() => void copyDraft(draftState.data)}
                    >
                      复制上架草案
                    </Button>
                    <Button
                      variant="default"
                      size="sm"
                      onPress={() => onGoCreateWithDraft(draftState.data)}
                    >
                      带上草案去上架页
                    </Button>
                  </View>
                  {copyHint ? <Text style={styles.subNote}>{copyHint}</Text> : null}
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>③ 落地入口</Text>
            <Text style={styles.sectionText}>
              方案写好后，去这些页面把它变成上架、发布与收款；每一步都由你确认。
            </Text>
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
                <Text style={styles.sectionTitle}>上架之后：每天跟进，别挂上去就不管</Text>
              </View>
              <Text style={styles.sectionText}>
                让总管建一个每天 20:00 的「上架跟进」提醒：复盘曝光、咨询与成交，并给当天 1
                个改进动作。
              </Text>
              {onAskMaster ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onPress={() =>
                    onAskMaster(
                      buildFollowupPrompt(
                        draftState.status === 'ok' ? draftState.data.title : focusName,
                      ),
                    )
                  }
                >
                  让总管排上架后每天跟进提醒
                </Button>
              ) : null}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>④ 上架后记一笔真实数据</Text>
            <Text style={styles.sectionText}>
              曝光、咨询、成交、收入由你自己填，不连平台后台；记录跟着账号跨端保存，总管分析时只读这些真数。
            </Text>
            <TextField
              colorScheme={colorScheme}
              value={metricName}
              onChangeText={(value) => {
                setMetricName(value)
                setMetricNameTouched(true)
              }}
              placeholder="在售名称，例如：口播稿代写助手"
              placeholderTextColor={tk.text.secondary}
              style={styles.input}
              accessibilityLabel="在售名称"
              maxLength={120}
            />
            <View style={styles.tileRow}>
              <TextField
                colorScheme={colorScheme}
                value={metricExposure}
                onChangeText={setMetricExposure}
                placeholder="曝光量"
                placeholderTextColor={tk.text.secondary}
                style={[styles.input, { flex: 1 }]}
                accessibilityLabel="曝光量"
                keyboardType="number-pad"
              />
              <TextField
                colorScheme={colorScheme}
                value={metricInquiries}
                onChangeText={setMetricInquiries}
                placeholder="咨询数"
                placeholderTextColor={tk.text.secondary}
                style={[styles.input, { flex: 1 }]}
                accessibilityLabel="咨询数"
                keyboardType="number-pad"
              />
            </View>
            <View style={styles.tileRow}>
              <TextField
                colorScheme={colorScheme}
                value={metricOrders}
                onChangeText={setMetricOrders}
                placeholder="成交数"
                placeholderTextColor={tk.text.secondary}
                style={[styles.input, { flex: 1 }]}
                accessibilityLabel="成交数"
                keyboardType="number-pad"
              />
              <TextField
                colorScheme={colorScheme}
                value={metricRevenue}
                onChangeText={setMetricRevenue}
                placeholder="收入（元）"
                placeholderTextColor={tk.text.secondary}
                style={[styles.input, { flex: 1 }]}
                accessibilityLabel="收入（元）"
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
                  {metricSaving ? '保存中…' : '记下这笔真实数据'}
                </Button>
              ) : null}
              <Text style={styles.subNote}>同一名称再记一次会覆盖成最新一笔</Text>
            </View>
            {metricMsg ? <Text style={styles.subNote}>{metricMsg}</Text> : null}
            {metrics.status === 'error' ? (
              <FieldError
                colorScheme={colorScheme}
                message={'上架数据暂时读不到 —— 这不是没记过；先点右上角刷新再试。'}
              />
            ) : null}
            {metrics.status === 'ok' ? (
              <View style={styles.mutedBox}>
                <Text style={styles.subNote}>{metricsSummaryText(metrics.data)}</Text>
                {metrics.data.items.map((item) => (
                  <View key={item.name} style={styles.row}>
                    <View style={styles.rowMain}>
                      <Text style={styles.rowTitle}>《{item.name}》</Text>
                      <Text style={styles.rowText}>
                        {`曝光 ${item.exposure} · 咨询 ${item.inquiries} · 成交 ${item.orders} · 收入 ¥${item.revenueYuan}${item.recordedAt ? ` · ${item.recordedAt.slice(0, 10)}` : ''}`}
                      </Text>
                    </View>
                    {onSaveMetric ? (
                      <Tappable
                        onPress={() => void deleteMetric(item.name)}
                        accessibilityRole="button"
                        accessibilityLabel={`删掉《${item.name}》这条真实数据`}
                      >
                        <Text style={styles.subNote}>删掉</Text>
                      </Tappable>
                    ) : null}
                  </View>
                ))}
                {onAskMaster ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={metrics.data.items.length === 0}
                    onPress={() => onAskMaster(buildMetricsPrompt(metrics.data, focusName))}
                  >
                    让总管按真实数据给下一步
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
