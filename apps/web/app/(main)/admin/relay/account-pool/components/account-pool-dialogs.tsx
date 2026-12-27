// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useMutation } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'

import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Textarea,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'

import {
  FULL_PHONE_CN,
  textareaClass,
  type AccountRow,
  type CompletePhoneResult,
  type MatchPhoneResult,
  type ModelsResult,
} from '../account-pool-shared'
import { Tooltip } from '@/components/feedback'

type TFn = (key: string, values?: Record<string, string | number>) => string

/**
 * 补全手机号:掩码名账号回填官方绑定全号。
 *
 * 自持输入与提交 mutation;后端校验前 3 后 2 吻合,不吻合 400 如实报。
 */
export function CompletePhoneDialog({
  account,
  onOpenChange,
  onDone,
}: {
  account: AccountRow | null
  onOpenChange: (open: boolean) => void
  onDone: () => void
}) {
  const t = useTranslations('admin.accountPoolDialogs') as unknown as TFn
  const [phone, setPhone] = React.useState('')

  React.useEffect(() => {
    if (account) setPhone('')
  }, [account])

  const mut = useMutation({
    mutationFn: async (vars: { id: string; phone: string }) => {
      const r = await fetchApi<CompletePhoneResult>(
        `/api/admin/relay/accounts/${vars.id}/complete-phone`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: vars.phone }),
        },
      )
      return unwrapApiResult(r)
    },
    onSuccess: (d) => {
      const msg = d.message || t('completeSuccessFallback', { name: d.name })
      toast.success(d.checkinSync?.pending ? t('checkinPendingSuffix', { msg }) : msg)
      onOpenChange(false)
      onDone()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('completeFailed')),
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!account) return
    const value = phone.trim()
    if (!FULL_PHONE_CN.test(value)) {
      toast.error(t('phoneInvalid'))
      return
    }
    mut.mutate({ id: account.id, phone: value })
  }

  return (
    <Dialog open={!!account} onOpenChange={(o) => (o ? onOpenChange(true) : onOpenChange(false))}>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{t('completeTitle', { suffix: account ? `:${account.name}` : '' })}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="a-complete-phone">{t('officialPhoneLabel')}</Label>
            <Input
              id="a-complete-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t('officialPhonePlaceholder')}
              autoComplete="off"
              spellCheck={false}
              required
            />
            <p className="text-size-caption text-muted-foreground">
              {t('officialPhoneHint')}
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="tertiary" onClick={() => onOpenChange(false)}>
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={mut.isPending}>
              {mut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t('submitComplete')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/**
 * 批量归位:粘贴候选全号(每行一个),后端按掩码前后缀归位掩码名账号并改名。
 */
export function MatchPhoneDialog({
  open,
  onOpenChange,
  onDone,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone: () => void
}) {
  const t = useTranslations('admin.accountPoolDialogs') as unknown as TFn
  const [text, setText] = React.useState('')

  React.useEffect(() => {
    if (open) setText('')
  }, [open])

  const mut = useMutation({
    mutationFn: async (phones: string[]) => {
      const r = await fetchApi<MatchPhoneResult>('/api/admin/relay/account-pool/match-phone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phones }),
      })
      return unwrapApiResult(r)
    },
    onSuccess: (d) => {
      const summary = t('matchSummary', { matched: d.matched.length, ambiguous: d.ambiguous.length, unmatched: d.unmatched.length, rejected: d.rejected.length })
      if (d.matched.length > 0) toast.success(summary)
      else toast(summary)
      onOpenChange(false)
      onDone()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('matchFailed')),
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const phones = text
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean)
    if (phones.length === 0) {
      toast.error(t('matchEmpty'))
      return
    }
    if (phones.length > 200) {
      toast.error(t('matchTooMany', { count: phones.length }))
      return
    }
    mut.mutate(phones)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{t('matchTitle')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="a-match-phones">{t('matchLabel')}</Label>
            <Textarea
              id="a-match-phones"
              rows={10}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('matchPlaceholder')}
              className={textareaClass}
            />
            <p className="text-label text-muted-foreground">
              {t('matchHint')}
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="tertiary" onClick={() => onOpenChange(false)}>
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={mut.isPending}>
              {mut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t('submitMatch')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** 可用模型点查结果(qoder=本机 CLI 登录态清单,scope 一行如实标注)。 */
export function ModelsDialog({
  view,
  onOpenChange,
}: {
  view: { name: string; result: ModelsResult } | null
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('admin.accountPoolDialogs') as unknown as TFn
  return (
    <Dialog open={view !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('modelsTitle', { suffix: view?.name ? `:${view.name}` : '' })}</DialogTitle>
        </DialogHeader>
        {view && (
          <div className="space-y-3">
            <p className="text-label text-muted-foreground">
              {view.result.scope === 'local-cli-login'
                ? t('sourceCli')
                : t('sourceUpstream')}
              {' · '}
              {new Date(view.result.queriedAt).toLocaleString()}
            </p>
            {view.result.models.length === 0 ? (
              <p className="py-4 text-center text-body text-muted-foreground">{t('emptyList')}</p>
            ) : (
              <div className="max-h-80 space-y-1 overflow-auto rounded-md p-2">
                {view.result.models.map((m, i) => (
                  <div key={`${m.name}-${i}`} className="flex items-center gap-2 text-body">
                    <Tooltip content={m.id ?? m.name}>
                      <span className="truncate">{m.name}</span>
                    </Tooltip>
                    {m.idTruncated ? (
                      <span className="whitespace-nowrap rounded bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                        {t('idTruncated')}
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** 批量认领/释放:claim 收备注,release 收强制位,参数完整提交。 */
export function ClaimDialog({
  request,
  onOpenChange,
  onDone,
}: {
  request: { ids: string[]; action: 'claim' | 'release' } | null
  onOpenChange: (open: boolean) => void
  onDone: () => void
}) {
  const t = useTranslations('admin.accountPoolDialogs') as unknown as TFn
  const [note, setNote] = React.useState('')
  const [force, setForce] = React.useState(false)

  React.useEffect(() => {
    if (request) {
      setNote('')
      setForce(false)
    }
  }, [request])

  const mut = useMutation({
    mutationFn: async (vars: {
      ids: string[]
      action: 'claim' | 'release'
      note?: string
      force?: boolean
    }) => {
      const body =
        vars.action === 'claim' ? { note: vars.note || undefined } : { force: vars.force === true }
      const results = await Promise.allSettled(
        vars.ids.map(async (id) => {
          const r = await fetchApi<unknown>(`/api/admin/relay/accounts/${id}/${vars.action}`, {
            method: 'POST',
            body: JSON.stringify(body),
          })
          if (!r.success) throw new Error(r.error)
        }),
      )
      const failed = results.filter((x) => x.status === 'rejected').length
      return { total: vars.ids.length, failed }
    },
    onSuccess: (d, vars) => {
      const label = vars.action === 'claim' ? t('claim') : t('release')
      if (d.failed === 0) toast.success(t('claimedDone', { label, total: d.total }))
      else toast.error(t('claimPartial', { label, ok: d.total - d.failed, failed: d.failed }))
      onOpenChange(false)
      onDone()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('opFailed')),
  })

  return (
    <Dialog open={request !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{request?.action === 'claim' ? t('claimTitle') : t('releaseTitle')}</DialogTitle>
        </DialogHeader>
        {request?.action === 'claim' ? (
          <div className="space-y-2">
            <Label htmlFor="claim-note">{t('noteLabel')}</Label>
            <Input
              id="claim-note"
              value={note}
              maxLength={500}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t('notePlaceholder')}
            />
          </div>
        ) : (
          <div className="flex items-start gap-2">
            <Checkbox
              id="release-force"
              checked={force}
              onCheckedChange={(v) => setForce(v === true)}
            />
            <div className="space-y-1">
              <Label htmlFor="release-force">{t('forceLabel')}</Label>
              <p className="font-[weight:inherit] text-label text-muted-foreground">
                {t('forceHint')}
              </p>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="tertiary" onClick={() => onOpenChange(false)}>
            {t('cancel')}
          </Button>
          <Button
            disabled={mut.isPending || !request}
            onClick={() => {
              if (!request) return
              mut.mutate({
                ids: request.ids,
                action: request.action,
                note: note.trim() || undefined,
                force,
              })
            }}
          >
            {mut.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : request?.action === 'claim' ? (
              t('confirmClaim')
            ) : (
              t('confirmRelease')
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠