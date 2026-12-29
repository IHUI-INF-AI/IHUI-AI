// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { ExternalLink, Info } from 'lucide-react-native'
import {
  getFreeTokenAgentClaimRun,
  resumeFreeTokenAgentClaim,
  startFreeTokenAgentClaim,
  type FreeTokenCardLevel,
  type FreeTokenClaimRun,
  type FreeTokenClaimRunStatus,
  type FreeTokenOffer,
} from '@ihui/api-client'
import { ICON_SIZES } from '@ihui/design-tokens'
import {
  AppModal,
  Button,
  buttonForeground,
  DIALOG_HEIGHT_RATIOS,
  useDialogMaxHeightStyle,
} from '@ihui/ui-native'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { NewsFreeTokenClaimStatus } from './NewsFreeTokenClaimStatus'
import { createNewsFreeTokenClaimStyles } from './news-free-token-claim-styles'

const ACTIVE_STATUSES: readonly FreeTokenClaimRunStatus[] = [
  'queued',
  'running',
  'needs_login',
  'needs_human',
]

interface Props {
  t: TFunction
  offer: FreeTokenOffer
  colorScheme?: 'light' | 'dark'
  onClose: () => void
  onClaimed: (level: FreeTokenCardLevel, streakCount: number) => void
  onOpenUrl: (url: string) => void
}

/**
 * RN 版「让 AI 帮我领」：只做发起、轮询与把需要人做的那一步交回给人。
 * 不吹全自动；needs_login / needs_human 是必经停点，用琥珀色提示，不摆红叉。
 */
export function NewsFreeTokenClaimModal({
  t,
  offer,
  colorScheme = 'light',
  onClose,
  onClaimed,
  onOpenUrl,
}: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsFreeTokenClaimStyles(tk), [tk])
  const sheetMaxStyle = useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.nearFull)
  const primaryInk = buttonForeground(tk, 'primary')
  const secondaryInk = buttonForeground(tk, 'secondary')
  const [runId, setRunId] = useState<string | null>(null)
  const [run, setRun] = useState<FreeTokenClaimRun | null>(null)
  const [capability, setCapability] = useState<string | null>(null)
  const [serverError, setServerError] = useState('')
  const [starting, setStarting] = useState(true)
  const [resuming, setResuming] = useState(false)
  const startedRef = useRef(false)
  const claimedRef = useRef(false)
  const onClaimedRef = useRef(onClaimed)
  onClaimedRef.current = onClaimed

  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true
    let alive = true
    void (async () => {
      const res = await startFreeTokenAgentClaim(offer.id)
      if (!alive) return
      setStarting(false)
      if (!res.success || !res.data) {
        setServerError(res.success ? t('aiNews.freeTokens.claim.startFailed') : (res.error ?? ''))
        return
      }
      setCapability(res.data.capability)
      setRunId(res.data.runId)
    })()
    return () => {
      alive = false
    }
  }, [offer.id, t])

  useEffect(() => {
    if (!runId) return
    let alive = true
    let timer: ReturnType<typeof setTimeout> | null = null
    const tick = async () => {
      const res = await getFreeTokenAgentClaimRun(runId)
      if (!alive) return
      if (!res.success || !res.data) {
        setServerError(res.success ? t('aiNews.freeTokens.claim.pollFailed') : (res.error ?? ''))
        return
      }
      const payload = res.data
      setRun(payload)
      if (payload.status === 'succeeded' && payload.claim && !claimedRef.current) {
        claimedRef.current = true
        onClaimedRef.current(payload.claim.cardLevel, payload.claim.streakCount)
      }
      if (ACTIVE_STATUSES.includes(payload.status)) {
        timer = setTimeout(() => void tick(), 2000)
      }
    }
    void tick()
    return () => {
      alive = false
      if (timer) clearTimeout(timer)
    }
  }, [runId, t])

  const resume = useCallback(async () => {
    if (!runId) return
    setResuming(true)
    const res = await resumeFreeTokenAgentClaim(runId)
    setResuming(false)
    if (!res.success) {
      setServerError(res.error ?? '')
      return
    }
    setRun((prev) => (prev ? { ...prev, resumeRequestedAt: new Date().toISOString() } : prev))
  }, [runId])

  const status = run?.status ?? (starting ? 'queued' : 'failed')
  const active = ACTIVE_STATUSES.includes(status as FreeTokenClaimRunStatus)
  const capabilityText = capability || offer.agentClaim?.capability || ''

  return (
    <AppModal visible variant="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, sheetMaxStyle]}>
          <View style={styles.headerRow}>
            <View style={styles.headerText}>
              <Text style={styles.provider}>{offer.provider}</Text>
              <Text style={styles.title}>{t('aiNews.freeTokens.claim.title')}</Text>
            </View>
            <Button variant="tertiary" size="xs" onPress={onClose}>
              <Text style={[styles.actionText, { color: secondaryInk }]}>
                {t('aiNews.freeTokens.claim.close')}
              </Text>
            </Button>
          </View>

          {capabilityText ? (
            <View style={styles.capabilityBox}>
              <Text style={styles.capabilityText}>{capabilityText}</Text>
            </View>
          ) : null}

          {run && run.stepTotal > 0 && active ? (
            <View style={styles.progressWrap}>
              <View style={styles.progressRow}>
                <Text style={styles.progressLabel}>
                  {t('aiNews.freeTokens.claim.step', {
                    index: run.stepIndex,
                    total: run.stepTotal,
                  })}
                </Text>
                {run.stepLabel ? (
                  <Text style={styles.progressStep} numberOfLines={1}>
                    {run.stepLabel}
                  </Text>
                ) : null}
              </View>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.min(100, Math.round((run.stepIndex / Math.max(1, run.stepTotal)) * 100))}%`,
                    },
                  ]}
                />
              </View>
            </View>
          ) : null}

          <View
            style={[
              styles.statusBox,
              serverError
                ? styles.statusDanger
                : status === 'needs_login' || status === 'needs_human'
                  ? styles.statusWarn
                  : status === 'succeeded'
                    ? styles.statusSuccess
                    : status === 'failed' || status === 'cancelled'
                      ? styles.statusDanger
                      : styles.statusNeutral,
            ]}
          >
            <NewsFreeTokenClaimStatus
              t={t}
              tk={tk}
              styles={styles}
              serverError={serverError}
              starting={starting}
              status={status}
              run={run}
            />
          </View>

          {(status === 'needs_login' || status === 'needs_human') && !run?.resumeRequestedAt ? (
            <Button
              variant="default"
              size="xs"
              disabled={resuming}
              onPress={() => void resume()}
              accessibilityLabel={t('aiNews.freeTokens.claim.resumeLabel')}
            >
              <Text style={[styles.actionText, { color: primaryInk }]}>
                {resuming
                  ? t('aiNews.freeTokens.claim.resuming')
                  : t('aiNews.freeTokens.claim.resume')}
              </Text>
            </Button>
          ) : null}
          {(status === 'needs_login' || status === 'needs_human') && run?.resumeRequestedAt ? (
            <Text style={[styles.statusDesc, styles.statusSuccessText]}>
              {t('aiNews.freeTokens.claim.resumed')}
            </Text>
          ) : null}

          {run && run.logs.length > 0 ? (
            <ScrollView style={styles.logBox}>
              {run.logs.slice(-8).map((line, index) => (
                <Text
                  key={`${line.step ?? index}-${index}`}
                  style={[styles.logLine, line.ok === false && styles.logLineDanger]}
                  numberOfLines={2}
                >
                  {line.ok === false ? '×' : '·'}{' '}
                  {line.label || t('aiNews.freeTokens.claim.logFallback')}
                  {line.detail ? ` — ${line.detail}` : ''}
                </Text>
              ))}
            </ScrollView>
          ) : null}

          <View style={styles.footer}>
            <View style={styles.footerActions}>
              <Info size={ICON_SIZES.xs} color={tk.text.medium} />
              <Text style={styles.footerNote}>
                {active
                  ? t('aiNews.freeTokens.claim.activeNote')
                  : t('aiNews.freeTokens.claim.endedNote')}
              </Text>
            </View>
            <View style={styles.footerActions}>
              {offer.claimUrl ? (
                <Button
                  variant="tertiary"
                  size="xs"
                  onPress={() => onOpenUrl(offer.claimUrl || '')}
                  accessibilityLabel={t('aiNews.freeTokens.claim.manualLabel')}
                >
                  <View style={styles.footerActions}>
                    <Text style={[styles.linkText, { color: secondaryInk }]}>
                      {t('aiNews.freeTokens.claim.manual')}
                    </Text>
                    <ExternalLink size={ICON_SIZES.md} color={secondaryInk} />
                  </View>
                </Button>
              ) : null}
            </View>
          </View>
        </View>
      </View>
    </AppModal>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
