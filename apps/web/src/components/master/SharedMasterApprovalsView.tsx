// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Check, RefreshCw, ShieldAlert, X } from 'lucide-react'

import { Loading, Button, Card, CardContent, Input } from '@ihui/ui-react'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { masterApi } from './master-api'

interface RawApproval {
  id: string
  action?: string
  status: string
  definitionName?: string | null
  reason?: string | null
  expiresAt?: string | null
  requestedAt?: string | null
  impactSnapshot?: { findings?: Array<{ domain?: string; count?: number; hint?: string }> }
}

interface ApprovalListPayload {
  items?: RawApproval[]
  total?: number
}

interface ApprovalSummary {
  id: string
  action?: string
  status: string
  definitionName: string
  reason: string | null
  expiresAt: string | null
  requestedAt: string | null
  impactFindings: Array<{ domain?: string; count?: number; hint?: string }>
}

const FAILED_KEY = 'masterApprovals.failed'

function toSummary(row: RawApproval): ApprovalSummary {
  return {
    id: row.id,
    action: row.action,
    status: row.status,
    definitionName: row.definitionName ?? '',
    reason: row.reason ?? null,
    expiresAt: row.expiresAt ?? null,
    requestedAt: row.requestedAt ?? null,
    impactFindings: row.impactSnapshot?.findings ?? [],
  }
}

type ApprovalsTranslator = (key: string, values?: Record<string, unknown>) => string

function shortWhen(iso: string | null | undefined, t: ApprovalsTranslator): string {
  if (!iso) return ''
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return ''
  const mins = Math.round((at.getTime() - Date.now()) / 60000)
  if (mins <= 0) return t('masterApprovals.expired')
  if (mins < 60) return t('masterApprovals.minutesLeft', { count: mins })
  const hours = Math.floor(mins / 60)
  if (hours < 24) return t('masterApprovals.hoursLeft', { count: hours })
  const days = Math.floor(hours / 24)
  return t('masterApprovals.daysLeft', { count: days })
}

function impactLine(findings: ApprovalSummary['impactFindings'], t: ApprovalsTranslator): string {
  return findings
    .map((item) => {
      const count =
        typeof item.count === 'number'
          ? t('masterApprovals.impactCount', { count: item.count })
          : ''
      return [item.domain, count].filter(Boolean).join(' ')
    })
    .filter(Boolean)
    .join(' · ')
}

/** 「待你确认」Web 原生审批视图（2026-12-20 收口）。 */
export function SharedMasterApprovalsView() {
  const translate = useTranslations()
  const t = useCallback(
    (key: string, values?: Record<string, unknown>) => translate(key as never, values as never),
    [translate],
  )
  const [items, setItems] = useState<ApprovalSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [openId, setOpenId] = useState('')
  const [typedName, setTypedName] = useState('')
  const [busy, setBusy] = useState('')
  const [failure, setFailure] = useState<{ id: string; message: string } | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await masterApi<ApprovalListPayload>(
        '/api/agent-registry/approvals?status=pending&limit=20',
      )
      setItems((data?.items ?? []).map(toSummary))
    } catch {
      setError(FAILED_KEY)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const pending = useMemo(() => items.filter((item) => item.status === 'pending'), [items])

  const submit = useCallback(
    async (kind: 'approve' | 'reject', item: ApprovalSummary) => {
      if (busy) return
      if (kind === 'approve' && typedName.trim() !== item.definitionName) return
      setBusy(`${item.id}:${kind}`)
      setFailure(null)
      try {
        if (kind === 'approve') {
          await masterApi(`/api/agent-registry/approvals/${encodeURIComponent(item.id)}/approve`, {
            method: 'POST',
            body: JSON.stringify({
              typedName: item.definitionName,
              reason: t('masterApprovals.approveReason'),
            }),
          })
        } else {
          await masterApi(`/api/agent-registry/approvals/${encodeURIComponent(item.id)}/reject`, {
            method: 'POST',
            body: JSON.stringify({ reason: t('masterApprovals.rejectReason') }),
          })
        }
        setOpenId('')
        setTypedName('')
        await load()
      } catch {
        setFailure({ id: item.id, message: t('masterApprovals.failed') })
      } finally {
        setBusy('')
      }
    },
    [busy, typedName, t, load],
  )

  return (
    <div className="h-full min-h-0 bg-master-surface" data-testid="web-master-approvals">
      <div className="mx-auto w-full max-w-3xl space-y-4" data-testid="master-approvals-screen">
        <header className="flex items-center justify-between gap-2">
          <h1 className="text-title font-semibold">{t('masterApprovals.title')}</h1>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('masterApprovals.refresh')}
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshCw
              className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'}
              aria-hidden="true"
            />
          </Button>
        </header>

        {loading && items.length === 0 ? (
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            {t('common.loading')}
          </div>
        ) : error && items.length === 0 ? (
          <ErrorState message={t(error)} onRetry={() => void load()} />
        ) : pending.length === 0 ? (
          <Empty
            icon={Check}
            title={t('masterApprovals.empty')}
            description={t('masterApprovals.emptyHint')}
          />
        ) : (
          <div className="space-y-3">
            {pending.map((item) => {
              const open = openId === item.id
              const matched = typedName.trim() === item.definitionName
              const when = shortWhen(item.expiresAt, t)
              const impact = impactLine(item.impactFindings, t)
              return (
                <Card key={item.id}>
                  <CardContent className="space-y-3 p-4 min-[640px]:p-5">
                    <div className="flex items-start gap-2">
                      <ShieldAlert
                        className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                        aria-hidden="true"
                      />
                      <h2 className="section-title-sm">
                        {t('masterApprovals.deleteTitle', { name: item.definitionName })}
                      </h2>
                    </div>

                    {impact ? <p className="text-label text-muted-foreground">{impact}</p> : null}
                    {when ? <p className="text-label text-muted-foreground">{when}</p> : null}
                    {item.reason ? (
                      <p className="line-clamp-2 text-label text-muted-foreground">
                        {t('masterApprovals.reasonLabel')}
                        {item.reason}
                      </p>
                    ) : null}

                    {failure?.id === item.id ? (
                      <p className="text-label text-destructive">
                        {toUserFriendlyMessage(failure)}
                      </p>
                    ) : null}

                    {open ? (
                      <div className="space-y-3 rounded-xl bg-muted/50 p-3">
                        <p className="text-label text-muted-foreground">
                          {t('masterApprovals.confirmHint', { name: item.definitionName })}
                        </p>
                        <Input
                          value={typedName}
                          onChange={(e) => setTypedName(e.target.value)}
                          placeholder={item.definitionName}
                          autoCapitalize="none"
                          autoCorrect="off"
                          aria-label={t('masterApprovals.confirmHint', {
                            name: item.definitionName,
                          })}
                        />
                        {typedName.length > 0 && !matched ? (
                          <p className="text-label text-destructive">
                            {t('masterApprovals.mismatch')}
                          </p>
                        ) : null}
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busy !== ''}
                            onClick={() => void submit('reject', item)}
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                            {t('masterApprovals.reject')}
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            disabled={!matched || busy !== ''}
                            onClick={() => void submit('approve', item)}
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                            {busy === `${item.id}:approve`
                              ? t('masterApprovals.busy')
                              : t('masterApprovals.approve')}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-end">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setOpenId(item.id)
                            setTypedName('')
                            setFailure(null)
                          }}
                        >
                          {t('masterApprovals.review')}
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default SharedMasterApprovalsView
