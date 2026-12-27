// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-free-tokens-board-rn-20261222

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ScrollView, Text, View } from 'react-native'
import {
  claimFreeTokenOffer,
  createFreeTokenReport,
  getFreeTokenSummary,
  listFreeTokenCards,
  listFreeTokenOffers,
  revokeFreeTokenClaim,
  type FreeTokenCard,
  type FreeTokenCardLevel,
  type FreeTokenOffer,
  type FreeTokenOffersResponse,
} from '@ihui/api-client'
import {
  Button,
  Input,
  OptionChip,
  Refreshable,
  buttonForeground,
  openExternal,
} from '@ihui/ui-native'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { EmptyState } from '../../components/ScreenStates'
import { NewsFreeTokenCardsPanel } from './NewsFreeTokenCardsPanel'
import { NewsFreeTokenClaimModal } from './NewsFreeTokenClaimModal'
import { NewsFreeTokenOfferCard } from './NewsFreeTokenOfferCard'
import { createNewsFreeTokensStyles } from './news-free-tokens-styles'
import {
  FREE_TOKEN_CADENCE_LABEL_KEYS,
  FREE_TOKEN_FILTERS,
  formatFreeTokenUntil,
  formatFreeTokenYuan,
  groupFreeTokenOffers,
  type FreeTokenFilter,
} from './news-free-tokens-utils'

interface Props {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  header?: ReactNode
  onOpenLink?: (url: string) => void
}

const LOGIN_HINT_RE = /登录|401|unauthor|forbidden/i
const EMPTY_SUMMARY = {
  todayCents: 0,
  unpricedCount: 0,
  activeCount: 0,
  myMonthCents: 0,
  nextRefreshAt: '',
}

/**
 * RN 版「Token 羊毛」：与 Web 免费额度雷达同一份接口与展示纪律。
 * 折不出人民币的条目照原文额度展示；标记已领只记个人账本，不代点厂商按钮；已结束条目保留并置灰。
 */
export function NewsFreeTokensBoard({ t, colorScheme = 'light', header, onOpenLink }: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsFreeTokensStyles(tk), [tk])
  const secondaryInk = buttonForeground(tk, 'secondary')
  const primaryInk = buttonForeground(tk, 'primary')
  const [data, setData] = useState<FreeTokenOffersResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [needLogin, setNeedLogin] = useState(false)
  const [filter, setFilter] = useState<FreeTokenFilter>('all')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportUrl, setReportUrl] = useState('')
  const [reportProvider, setReportProvider] = useState('')
  const [reportNote, setReportNote] = useState('')
  const [reportBusy, setReportBusy] = useState(false)
  const [reportMsg, setReportMsg] = useState('')
  const [agentOffer, setAgentOffer] = useState<FreeTokenOffer | null>(null)
  const [cards, setCards] = useState<FreeTokenCard[] | null>(null)
  const [cardsLoading, setCardsLoading] = useState(false)

  const openUrl = useCallback(
    (url: string) => {
      if (!url) return
      if (onOpenLink) onOpenLink(url)
      else void openExternal(url)
    },
    [onOpenLink],
  )

  const loadCards = useCallback(async (quiet = false) => {
    if (!quiet) setCardsLoading(true)
    const res = await listFreeTokenCards()
    if (res && res.success && res.data) setCards(res.data.cards)
    setCardsLoading(false)
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const res = await listFreeTokenOffers({ status: 'all', limit: 200 })
    if (!res.success || !res.data) {
      const msg = res.success ? '' : (res.error ?? '')
      setNeedLogin(LOGIN_HINT_RE.test(msg))
      setError(msg || t('aiNews.freeTokens.errors.load'))
      setLoading(false)
      return
    }
    setNeedLogin(false)
    setData(res.data)
    setLoading(false)
    void loadCards()
  }, [loadCards, t])

  useEffect(() => {
    void load()
  }, [load])

  const nextRefreshAt = data?.summary?.nextRefreshAt
  useEffect(() => {
    if (!nextRefreshAt) return
    const due = new Date(nextRefreshAt).getTime() - Date.now() + 5000
    if (!Number.isFinite(due) || due <= 0) return
    const timer = setTimeout(() => void load(), Math.min(due, 24 * 3600_000))
    return () => clearTimeout(timer)
  }, [nextRefreshAt, load])

  const offers = useMemo(() => data?.offers ?? [], [data])
  const summary = data?.summary ?? EMPTY_SUMMARY
  const grouped = useMemo(() => groupFreeTokenOffers(offers, filter), [offers, filter])

  const refreshSummary = useCallback(async () => {
    const res = await getFreeTokenSummary()
    if (!res.success || !res.data) return
    setData((prev) => (prev ? { ...prev, summary: res.data ?? prev.summary } : prev))
  }, [])

  const patchOffer = useCallback(
    (id: string, claimed: boolean, cardLevel: FreeTokenOffer['cardLevel'], streakCount: number) => {
      setData((prev) =>
        prev
          ? {
              ...prev,
              offers: prev.offers.map((offer) =>
                offer.id === id ? { ...offer, claimed, cardLevel, streakCount } : offer,
              ),
            }
          : prev,
      )
    },
    [],
  )

  const toggleClaim = useCallback(
    async (offer: FreeTokenOffer) => {
      setBusyId(offer.id)
      setError('')
      try {
        if (offer.claimed) {
          const res = await revokeFreeTokenClaim(offer.id)
          if (!res.success || !res.data) {
            const msg = res.success ? '' : (res.error ?? '')
            setNeedLogin(LOGIN_HINT_RE.test(msg))
            setError(msg || t('aiNews.freeTokens.errors.revoke'))
            return
          }
          patchOffer(offer.id, false, res.data.cardLevel ?? 'paper', res.data.streakCount)
        } else {
          const res = await claimFreeTokenOffer(offer.id)
          if (!res.success || !res.data) {
            const msg = res.success ? '' : (res.error ?? '')
            setNeedLogin(LOGIN_HINT_RE.test(msg))
            setError(msg || t('aiNews.freeTokens.errors.claim'))
            return
          }
          patchOffer(offer.id, true, res.data.cardLevel, res.data.streakCount)
        }
        await refreshSummary()
        await loadCards(true)
      } finally {
        setBusyId(null)
      }
    },
    [loadCards, patchOffer, refreshSummary, t],
  )

  const handleAgentClaimed = useCallback(
    (offerId: string, cardLevel: FreeTokenCardLevel, streakCount: number) => {
      patchOffer(offerId, true, cardLevel, streakCount)
      void refreshSummary()
      void loadCards(true)
    },
    [loadCards, patchOffer, refreshSummary],
  )

  const submitReport = useCallback(async () => {
    const url = reportUrl.trim()
    if (!url) return
    setReportBusy(true)
    setReportMsg('')
    const res = await createFreeTokenReport({
      url,
      note: reportNote.trim() || undefined,
      providerHint: reportProvider.trim() || undefined,
    })
    setReportBusy(false)
    if (!res.success) {
      const msg = res.error ?? t('aiNews.freeTokens.errors.report')
      setNeedLogin(LOGIN_HINT_RE.test(msg))
      setReportMsg(msg)
      return
    }
    setReportMsg(res.data.message)
    setReportUrl('')
    setReportProvider('')
    setReportNote('')
  }, [reportNote, reportProvider, reportUrl, t])

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <Refreshable refreshing={loading && Boolean(data)} onRefresh={() => void load()} />
      }
    >
      {header}
      <View style={styles.hero}>
        <Text style={styles.title}>{t('aiNews.freeTokens.title')}</Text>
        <Text style={styles.desc}>
          {t('aiNews.freeTokens.desc')}
        </Text>
        <View style={styles.actionRow}>
          <Button variant="secondary" size="mini" onPress={() => setReportOpen((open) => !open)}>
            <Text style={[styles.actionText, { color: secondaryInk }]}>
              {reportOpen
                ? t('aiNews.freeTokens.reportCollapse')
                : t('aiNews.freeTokens.reportOpen')}
            </Text>
          </Button>
          <Button variant="tertiary" size="mini" disabled={loading} onPress={() => void load()}>
            <Text style={styles.actionText}>
              {loading ? t('aiNews.freeTokens.refreshing') : t('aiNews.freeTokens.refresh')}
            </Text>
          </Button>
        </View>
      </View>

      {data ? (
        <View style={styles.section}>
          <View style={styles.metricGrid}>
            <View style={styles.metricCard}>
              <Text style={[styles.metricValue, styles.metricValueGold]}>
                ¥{formatFreeTokenYuan(summary.todayCents)}
              </Text>
              <Text style={styles.metricLabel}>{t('aiNews.freeTokens.todayClaimable')}</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricValue}>
                {t('aiNews.freeTokens.countItems', { count: summary.activeCount })}
              </Text>
              <Text style={styles.metricLabel}>{t('aiNews.freeTokens.activeOffers')}</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricValue}>
                {t('aiNews.freeTokens.countItems', { count: summary.unpricedCount })}
              </Text>
              <Text style={styles.metricLabel}>{t('aiNews.freeTokens.unpriced')}</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={[styles.metricValue, styles.metricValueSuccess]}>
                ¥{formatFreeTokenYuan(summary.myMonthCents)}
              </Text>
              <Text style={styles.metricLabel}>{t('aiNews.freeTokens.monthClaimed')}</Text>
            </View>
          </View>
          <View style={styles.tagRow}>
            {FREE_TOKEN_FILTERS.map((item) => (
              <OptionChip
                key={item.value}
                selected={filter === item.value}
                role="tab"
                variant="soft"
                bordered={false}
                label={t(item.labelKey)}
                onPress={() => setFilter(item.value)}
              />
            ))}
          </View>
          {summary.nextRefreshAt ? (
            <Text style={styles.meta}>
              {t('aiNews.freeTokens.nextRefresh', {
                time: formatFreeTokenUntil(summary.nextRefreshAt, t),
              })}
            </Text>
          ) : null}
        </View>
      ) : null}

      {data ? (
        <NewsFreeTokenCardsPanel
          t={t}
          cards={cards}
          loading={cardsLoading}
          colorScheme={colorScheme}
        />
      ) : null}

      {reportOpen ? (
        <View style={styles.reportForm}>
          <Text style={styles.formTitle}>{t('aiNews.freeTokens.reportTitle')}</Text>
          <Text style={styles.meta}>{t('aiNews.freeTokens.reportDesc')}</Text>
          <Input
            value={reportUrl}
            onChangeText={setReportUrl}
            placeholder={t('aiNews.freeTokens.reportUrlPlaceholder')}
            accessibilityLabel={t('aiNews.freeTokens.reportUrlLabel')}
            autoCapitalize="none"
          />
          <Input
            value={reportProvider}
            onChangeText={setReportProvider}
            placeholder={t('aiNews.freeTokens.reportProviderPlaceholder')}
            accessibilityLabel={t('aiNews.freeTokens.reportProviderLabel')}
            autoCapitalize="none"
          />
          <Input
            value={reportNote}
            onChangeText={setReportNote}
            placeholder={t('aiNews.freeTokens.reportNotePlaceholder')}
            accessibilityLabel={t('aiNews.freeTokens.reportNoteLabel')}
            multiline
          />
          <View style={styles.actionRow}>
            <Button
              variant="default"
              size="mini"
              disabled={reportBusy || !reportUrl.trim()}
              onPress={() => void submitReport()}
            >
              <Text style={[styles.actionText, { color: primaryInk }]}>
                {reportBusy
                  ? t('aiNews.freeTokens.submitting')
                  : t('aiNews.freeTokens.submitReport')}
              </Text>
            </Button>
            {reportMsg ? <Text style={styles.meta}>{reportMsg}</Text> : null}
          </View>
        </View>
      ) : null}

      {error ? (
        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            {needLogin ? t('aiNews.freeTokens.loginRequired') : error}
          </Text>
        </View>
      ) : null}

      {loading && !data ? (
        <EmptyState dense title={t('aiNews.freeTokens.loading')} colorScheme={colorScheme} />
      ) : null}

      {!loading && data && offers.length === 0 ? (
        <EmptyState
          dense
          title={t('aiNews.freeTokens.emptyTitle')}
          desc={t('aiNews.freeTokens.emptyDesc')}
          colorScheme={colorScheme}
        />
      ) : null}

      {grouped.active.map((group) => (
        <View key={group.cadence} style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>
              {t(FREE_TOKEN_CADENCE_LABEL_KEYS[group.cadence])}
            </Text>
            <Text style={styles.meta}>
              {t('aiNews.freeTokens.countItems', { count: group.items.length })}
            </Text>
          </View>
          {group.items.map((offer) => (
            <NewsFreeTokenOfferCard
              key={offer.id}
              t={t}
              offer={offer}
              tk={tk}
              styles={styles}
              expanded={expandedId === offer.id}
              busy={busyId === offer.id}
              onToggleQuote={() =>
                setExpandedId((current) => (current === offer.id ? null : offer.id))
              }
              onToggleClaim={() => void toggleClaim(offer)}
              onOpenUrl={openUrl}
              onAgentClaim={() => setAgentOffer(offer)}
            />
          ))}
        </View>
      ))}

      {grouped.ended.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>{t('aiNews.freeTokens.ended')}</Text>
            <Text style={styles.meta}>
              {t('aiNews.freeTokens.countItems', { count: grouped.ended.length })}
            </Text>
          </View>
          <Text style={styles.meta}>{t('aiNews.freeTokens.endedNote')}</Text>
          {grouped.ended.map((offer) => (
            <NewsFreeTokenOfferCard
              key={offer.id}
              t={t}
              offer={offer}
              tk={tk}
              styles={styles}
              expanded={expandedId === offer.id}
              busy={false}
              onToggleQuote={() =>
                setExpandedId((current) => (current === offer.id ? null : offer.id))
              }
              onToggleClaim={() => undefined}
              onOpenUrl={openUrl}
            />
          ))}
        </View>
      ) : null}

      {agentOffer ? (
        <NewsFreeTokenClaimModal
          t={t}
          offer={agentOffer}
          colorScheme={colorScheme}
          onClose={() => setAgentOffer(null)}
          onClaimed={(level, streak) => handleAgentClaimed(agentOffer.id, level, streak)}
          onOpenUrl={openUrl}
        />
      ) : null}
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
