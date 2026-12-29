// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 变现面板的数据与动作（2026-12-18 从 MasterMonetizeBoard.tsx 拆出）。
 *
 * 三路数据各自成败：产物库 / 市场上架单项失败只标 error，绝不把读不到画成 0；
 * 上架草案走 /api/master/monetize-draft；对外动作一个都不替用户按。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { FileText, Store, Users } from 'lucide-react'

import { toast } from '@/components/common/Toaster'
import { copyTextToClipboard } from '@/lib/clipboard'
import { useMasterLedger } from '@/hooks/use-master-ledger'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import {
  buildMonetizePrompt,
  draftToText,
  parseArtifactSummary,
  parseMarketSummary,
  type ArtifactSummary,
  type DraftState,
  type ListingDraft,
  type LoadState,
  type MarketSummary,
} from '@ihui/shared/master'
import { masterApi } from './master-api'

export function useMasterMonetize(onClose: () => void) {
  const t = useTranslations('masterMonetize')
  const rootT = useTranslations()
  const ledger = useMasterLedger()
  // 等账本先判定完登录态再拉产物/上架：游客不触发两条必然 401 的请求，
  // 登录用户也只在确认已登录后取数（与账本、体检的游客守卫同一口径）。
  const canLoad = ledger.settled && ledger.guest !== true
  const [reloadKey, setReloadKey] = React.useState(0)
  const [artifacts, setArtifacts] = React.useState<LoadState<ArtifactSummary>>({
    status: 'loading',
  })
  const [market, setMarket] = React.useState<LoadState<MarketSummary>>({ status: 'loading' })
  const [draftState, setDraftState] = React.useState<DraftState>({ status: 'idle' })
  // 老板在「最近交付物」里点的那一份（主推）；不点默认最近一份。
  const [pinIndex, setPinIndex] = React.useState<number | null>(null)

  React.useEffect(() => {
    if (!canLoad) return
    let alive = true
    setArtifacts({ status: 'loading' })
    setMarket({ status: 'loading' })

    // 产物库：取总数 + 最近几份的名字，既用来提醒「你手上已经有能卖的东西」，
    // 也原样附进递给总管的话术里（它工具面里没有「列我全部产物」这一项）。
    masterApi<{
      list?: Array<{ name?: unknown; kind?: unknown; created_at?: unknown }>
      total?: unknown
    }>('/api/artifacts?page=1&pageSize=6')
      .then((res) => {
        if (!alive) return
        setArtifacts({ status: 'ok', data: parseArtifactSummary(res) })
      })
      .catch(() => {
        if (alive) setArtifacts({ status: 'error' })
      })

    // 我的市场上架：数一数已上架与待审各几个，不把读不到当 0。
    masterApi<{ list?: Array<{ status?: unknown }> }>('/api/agents/my?page=1&pageSize=100')
      .then((res) => {
        if (!alive) return
        setMarket({ status: 'ok', data: parseMarketSummary(res) })
      })
      .catch(() => {
        if (alive) setMarket({ status: 'error' })
      })

    return () => {
      alive = false
    }
  }, [reloadKey, canLoad])

  const refreshAll = React.useCallback(() => {
    setReloadKey((key) => key + 1)
    setDraftState({ status: 'idle' })
    setPinIndex(null)
    ledger.refresh()
  }, [ledger])

  const loading = artifacts.status === 'loading' || market.status === 'loading'

  const askMaster = React.useCallback(
    (text: string) => {
      useAiPanelStore.getState().openMaster()
      useMasterFollowupStore.getState().enqueue(text)
      toast.success(t('askedMasterTitle'), { description: t('askedMasterDesc') })
      onClose()
    },
    [onClose, t],
  )

  const rosterReady = ledger.settled && ledger.roster !== null
  const rosterTotal = rosterReady ? (ledger.roster?.total ?? 0) : null
  const artifactItems = artifacts.status === 'ok' ? artifacts.data.items : []
  const focusIndex =
    artifactItems.length === 0
      ? -1
      : pinIndex !== null && pinIndex < artifactItems.length
        ? pinIndex
        : 0
  const focusName = focusIndex >= 0 ? (artifactItems[focusIndex]?.name ?? '') : ''
  const monetizePrompt = buildMonetizePrompt(
    {
      artifacts,
      staffTotal: rosterTotal,
      market,
      focusName,
    },
    rootT,
  )

  // 上架草案（2026-12-17）：把面板现读到的真实数字交给 /api/master/monetize-draft，
  // 模型只出文案与定价建议；没生成出来就明说，不拿半成品冒充草案。
  const generateDraft = React.useCallback(async () => {
    if (ledger.guest === true) return
    setDraftState({ status: 'loading' })
    const payload: Record<string, unknown> = {}
    if (artifacts.status === 'ok') {
      payload.artifacts = artifacts.data.items.slice(0, 6).map((item) => ({
        name: item.name,
        ...(item.kind ? { kind: item.kind } : {}),
      }))
      if (focusName) payload.focusName = focusName
    }
    if (rosterTotal !== null) payload.staffTotal = rosterTotal
    if (market.status === 'ok') {
      payload.published = market.data.published
      payload.pending = market.data.pending
    }
    try {
      const res = await masterApi<{ draft?: ListingDraft | null }>('/api/master/monetize-draft', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      if (res?.draft) setDraftState({ status: 'ok', data: res.draft })
      else setDraftState({ status: 'empty' })
    } catch {
      setDraftState({ status: 'error' })
    }
  }, [artifacts, focusName, ledger.guest, market, rosterTotal])

  const copyDraft = React.useCallback(
    async (draft: ListingDraft) => {
      if (await copyTextToClipboard(draftToText(draft, rootT))) {
        toast.success(t('copiedDraftTitle'), { description: t('copiedDraftDesc') })
      } else {
        toast.error(t('copyDraftFailed'))
      }
    },
    [rootT, t],
  )

  const staffValue = rosterReady ? String(ledger.roster?.total ?? 0) : ledger.settled ? '—' : '…'
  const artifactValue =
    artifacts.status === 'ok'
      ? String(artifacts.data.total)
      : artifacts.status === 'loading'
        ? '…'
        : '—'
  const marketValue =
    market.status === 'ok' ? String(market.data.published) : market.status === 'loading' ? '…' : '—'

  const tiles = [
    {
      key: 'staff',
      label: t('tileStaff'),
      icon: Users,
      tone: 'text-master-ink',
      bg: 'bg-master-soft',
      value: staffValue,
    },
    {
      key: 'artifacts',
      label: t('tileArtifacts'),
      icon: FileText,
      tone: 'text-master-gold',
      bg: 'bg-master-gold-soft',
      value: artifactValue,
    },
    {
      key: 'market',
      label: t('tileMarket'),
      icon: Store,
      tone: 'text-master-green',
      bg: 'bg-master-green-soft',
      value: marketValue,
    },
  ]

  const artifactNote =
    artifacts.status === 'ok'
      ? artifacts.data.total > 0
        ? artifacts.data.latestName
          ? t('noteLatestArtifact', { name: artifacts.data.latestName })
          : t('noteArtifactTotal', { total: artifacts.data.total })
        : t('noteArtifactEmpty')
      : artifacts.status === 'loading'
        ? t('noteArtifactLoading')
        : t('noteArtifactError')
  const dataPartial = artifacts.status === 'error' || market.status === 'error'

  return {
    ledger,
    reloadKey,
    artifacts,
    market,
    draftState,
    pinIndex,
    setPinIndex,
    loading,
    refreshAll,
    askMaster,
    rosterReady,
    rosterTotal,
    artifactItems,
    focusIndex,
    focusName,
    monetizePrompt,
    generateDraft,
    copyDraft,
    tiles,
    artifactNote,
    dataPartial,
  }
}
