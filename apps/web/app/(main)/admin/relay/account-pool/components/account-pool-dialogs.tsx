// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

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
      const msg = d.message || `已补全为 ${d.name},签到副本已同步`
      toast.success(d.checkinSync?.pending ? `${msg};签到同步待重试` : msg)
      onOpenChange(false)
      onDone()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || '补全手机号失败'),
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!account) return
    const value = phone.trim()
    if (!FULL_PHONE_CN.test(value)) {
      toast.error('请输入 11 位大陆手机号全号(1[3-9] 开头,掩码不接受)')
      return
    }
    mut.mutate({ id: account.id, phone: value })
  }

  return (
    <Dialog open={!!account} onOpenChange={(o) => (o ? onOpenChange(true) : onOpenChange(false))}>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>补全手机号{account ? `:${account.name}` : ''}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="a-complete-phone">官方绑定手机号(11 位全号)</Label>
            <Input
              id="a-complete-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="如 18012345669"
              autoComplete="off"
              spellCheck={false}
              required
            />
            <p className="text-size-caption text-muted-foreground">
              号池命名规约 = 官方绑定手机号全号;全号前 3 后 2 需与该掩码名吻合,不吻合会被拒绝。
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="tertiary" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" disabled={mut.isPending}>
              {mut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              提交补全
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
      const summary = `归位 ${d.matched.length} 条,歧义 ${d.ambiguous.length},无命中 ${d.unmatched.length},非法 ${d.rejected.length}`
      if (d.matched.length > 0) toast.success(summary)
      else toast(summary)
      onOpenChange(false)
      onDone()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || '批量归位失败'),
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const phones = text
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean)
    if (phones.length === 0) {
      toast.error('每行一个手机号全号,至少填一行')
      return
    }
    if (phones.length > 200) {
      toast.error(`单次最多提交 200 个候选号,当前 ${phones.length} 个`)
      return
    }
    mut.mutate(phones)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>批量归位手机号</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="a-match-phones">候选手机号(每行一个 11 位全号,1~200 个)</Label>
            <Textarea
              id="a-match-phones"
              rows={10}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="每行粘贴一个手机号全号,如:18012345669"
              className={textareaClass}
            />
            <p className="text-label text-muted-foreground">
              后端按掩码前 3 后 2 归位号池内掩码名账号并统一改名为全号;歧义/无命中/非法只汇总报数。
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="tertiary" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" disabled={mut.isPending}>
              {mut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              提交归位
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
  return (
    <Dialog open={view !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>可用模型{view?.name ? `:${view.name}` : ''}</DialogTitle>
        </DialogHeader>
        {view && (
          <div className="space-y-3">
            <p className="text-label text-muted-foreground">
              {view.result.scope === 'local-cli-login'
                ? '清单来源:本机 Qoder CLI 登录态(当前登录账号;自定义模型 ID 因 CLI 显示上限截断,转发请用名称或 auto)'
                : '清单来源:上游账号凭据点查'}
              {' · '}
              {new Date(view.result.queriedAt).toLocaleString()}
            </p>
            {view.result.models.length === 0 ? (
              <p className="py-4 text-center text-body text-muted-foreground">清单为空</p>
            ) : (
              <div className="max-h-80 space-y-1 overflow-auto rounded-md p-2">
                {view.result.models.map((m, i) => (
                  <div key={`${m.name}-${i}`} className="flex items-center gap-2 text-body">
                    <Tooltip content={m.id ?? m.name}>
                      <span className="truncate">{m.name}</span>
                    </Tooltip>
                    {m.idTruncated ? (
                      <span className="whitespace-nowrap rounded bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                        ID 截断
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
      const label = vars.action === 'claim' ? '认领' : '释放'
      if (d.failed === 0) toast.success(`已${label} ${d.total} 个账号`)
      else toast.error(`${label}:成功 ${d.total - d.failed} / 失败 ${d.failed}`)
      onOpenChange(false)
      onDone()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || '操作失败'),
  })

  return (
    <Dialog open={request !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{request?.action === 'claim' ? '批量认领账号' : '批量释放认领'}</DialogTitle>
        </DialogHeader>
        {request?.action === 'claim' ? (
          <div className="space-y-2">
            <Label htmlFor="claim-note">备注(可选,最多 500 字)</Label>
            <Input
              id="claim-note"
              value={note}
              maxLength={500}
              onChange={(e) => setNote(e.target.value)}
              placeholder="认领原因,记录到账号认领信息"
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
              <Label htmlFor="release-force">强制释放他人认领</Label>
              <p className="font-[weight:inherit] text-label text-muted-foreground">
                默认仅能释放本人认领的账号;勾选后可强制释放他人认领(操作会记 warn 审计日志)。
              </p>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="tertiary" onClick={() => onOpenChange(false)}>
            取消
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
              '确认认领'
            ) : (
              '确认释放'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
