// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'

import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Loader2,
  ShieldCheck,
  Switch,
} from '@ihui/ui-react'
import { PasswordInput } from '@/components/ui/password-input'
import { fetchApi } from '@/lib/api'

import { isSupportedProxyUrl, type AccountRow } from '../account-pool-shared'

interface EditForm {
  name: string
  priority: string
  weight: string
  tempUnschedulable: boolean
}

const EMPTY_FORM: EditForm = { name: '', priority: '0', weight: '1', tempUnschedulable: false }

/**
 * 编辑账号弹窗(2026-12-12 从 3000 行页面抽出)
 *
 * 自己持有名称/优先级/权重/临摘与代理三态,按 account.id 初始化;父页面只留
 * 「当前编辑哪一个」。保存成功后自行失效账号池查询并关窗。
 */
export function EditAccountDialog({
  account,
  onOpenChange,
}: {
  account: AccountRow | null
  onOpenChange: (open: boolean) => void
}) {
  const qc = useQueryClient()
  const [form, setForm] = React.useState<EditForm>(EMPTY_FORM)
  const [proxyMode, setProxyMode] = React.useState<'keep' | 'set' | 'clear'>('keep')
  const [proxyDraft, setProxyDraft] = React.useState('')
  const [proxyVisible, setProxyVisible] = React.useState(false)

  const accountId = account?.id
  React.useEffect(() => {
    if (!account) return
    setForm({
      name: account.name,
      priority: String(account.priority),
      weight: String(account.weight),
      tempUnschedulable: account.tempUnschedulable,
    })
    setProxyMode('keep')
    setProxyDraft('')
    setProxyVisible(false)
    // 只在切换账号时重置;同一条记录的后台轮询刷新不能覆盖用户正在改的值
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId])

  const editMut = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const r = await fetchApi<{ id: string }>(`/api/admin/relay/accounts/${accountId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success('已保存')
      void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'account-pool'] })
      onOpenChange(false)
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || '保存失败'),
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!account) return
    if (!form.name.trim()) {
      toast.error('名称必填')
      return
    }
    const body: Record<string, unknown> = {
      name: form.name.trim(),
      priority: Number(form.priority) || 0,
      weight: Number(form.weight) || 1,
      tempUnschedulable: form.tempUnschedulable,
    }
    // 只有显式更换/清除才带 proxyUrl;keep 状态绝不提交,防止覆盖已有代理
    if (proxyMode === 'set') {
      const proxy = proxyDraft.trim()
      if (!proxy) {
        toast.error('请输入代理地址')
        return
      }
      if (!isSupportedProxyUrl(proxy)) {
        toast.error('代理地址必须是 http(s)/socks5 协议')
        return
      }
      body.proxyUrl = proxy
    } else if (proxyMode === 'clear') {
      body.proxyUrl = null
    }
    editMut.mutate(body)
  }

  return (
    <Dialog open={account !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>编辑账号{account ? `:${account.name}` : ''}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="a-name">名称</Label>
            <Input
              id="a-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="a-priority">优先级</Label>
              <Input
                id="a-priority"
                type="number"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="a-weight">权重</Label>
              <Input
                id="a-weight"
                type="number"
                min="1"
                value={form.weight}
                onChange={(e) => setForm({ ...form, weight: e.target.value })}
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="a-temp"
              checked={form.tempUnschedulable}
              onCheckedChange={(v) => setForm({ ...form, tempUnschedulable: v })}
            />
            <Label htmlFor="a-temp" className="text-body text-muted-foreground">
              临时摘除(暂不参与调度)
            </Label>
          </div>
          <div className="space-y-3 rounded-lg bg-muted/30 p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div className="min-w-0">
                  <div className="text-body font-medium leading-none">账号代理</div>
                  <p className="mt-1 text-size-caption text-muted-foreground">
                    仅对该账号生效，不进入共享代理池
                  </p>
                </div>
              </div>
              <span
                className={
                  account?.hasProxy
                    ? 'shrink-0 rounded-md bg-emerald-500/10 px-2 py-0.5 text-size-caption text-emerald-600 dark:text-emerald-400'
                    : 'shrink-0 rounded-md border border-line-container px-2 py-0.5 text-size-caption text-muted-foreground'
                }
              >
                {account?.hasProxy ? '已配置' : '直连'}
              </span>
            </div>

            {account?.hasProxy && proxyMode === 'keep' ? (
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-md border border-line-container bg-background px-2 py-1.5 font-mono text-label">
                  {account.proxyUrlMasked ?? '已配置（脱敏）'}
                </code>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setProxyMode('set')
                    setProxyDraft('')
                    setProxyVisible(false)
                  }}
                >
                  更换
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-muted-foreground"
                  onClick={() => setProxyMode('clear')}
                >
                  清除
                </Button>
              </div>
            ) : null}

            {!account?.hasProxy && proxyMode === 'keep' ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setProxyMode('set')
                  setProxyVisible(false)
                }}
              >
                设置代理
              </Button>
            ) : null}

            {proxyMode === 'set' ? (
              <div className="space-y-2">
                <PasswordInput
                  id="a-proxy"
                  visible={proxyVisible}
                  onVisibleChange={setProxyVisible}
                  showLabel="显示代理地址"
                  hideLabel="隐藏代理地址"
                  value={proxyDraft}
                  onChange={(e) => setProxyDraft(e.target.value)}
                  placeholder="http://user:pass@host:port 或 socks5://host:port"
                  autoComplete="off"
                  spellCheck={false}
                  className="font-mono text-label"
                />
                <p className="text-size-caption text-muted-foreground">
                  支持 http(s):// 与 socks5://，保存后聊天、换票、巡检都走该出口。
                </p>
                {account?.hasProxy ? (
                  <p className="text-size-caption text-muted-foreground">
                    当前：{account.proxyUrlMasked ?? '已配置（脱敏）'}
                  </p>
                ) : null}
                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setProxyMode('keep')
                      setProxyDraft('')
                      setProxyVisible(false)
                    }}
                  >
                    取消
                  </Button>
                </div>
              </div>
            ) : null}

            {proxyMode === 'clear' ? (
              <div className="space-y-2">
                <p className="rounded-md bg-amber-500/10 px-2 py-1.5 text-size-caption text-amber-600 dark:text-amber-400">
                  保存后将移除该账号的代理，回落到共享代理池或直连。
                </p>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setProxyMode('keep')}
                  >
                    撤销
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="tertiary" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" disabled={editMut.isPending}>
              {editMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              保存
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
