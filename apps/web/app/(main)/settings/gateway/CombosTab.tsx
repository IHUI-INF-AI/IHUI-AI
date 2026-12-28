// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { fetchCombos, createCombo, deleteCombo } from '@ihui/api-client'
import {
  Loading,
  Button,
  Card,
  CardContent,
  Badge,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Input,
  Label,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Textarea,
} from '@ihui/ui-react'
import { Plus } from 'lucide-react'

import type { ComboChain, ComboStrategy } from './types'
import { AuthGatePrompt, toast } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'

const STRATEGIES: ComboStrategy[] = ['priority', 'cheapest', 'fusion']

const STRATEGY_LABEL_KEY: Record<ComboStrategy, string> = {
  priority: 'strategyPriority',
  cheapest: 'strategyCheapest',
  fusion: 'strategyFusion',
}

const STRATEGY_BADGE: Record<ComboStrategy, string> = {
  priority: 'border-transparent bg-violet-500/15 text-violet-600 dark:text-violet-500',
  cheapest: 'border-transparent bg-amber-500/15 text-amber-600 dark:text-amber-500',
  fusion: 'border-transparent bg-pink-500/15 text-pink-600 dark:text-pink-500',
}

export function CombosTab() {
  const t = useTranslations('settings.gateway.combos')
  const tc = useTranslations('common')
  const qc = useQueryClient()

  // 登录态门：确认中先显加载，确未登录显引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['gateway-combos'],
    queryFn: fetchCombos,
    enabled: allow,
  })
  const combos: ComboChain[] = data?.combos ?? []

  const [createOpen, setCreateOpen] = React.useState(false)
  const [deleteTarget, setDeleteTarget] = React.useState<ComboChain | null>(null)

  const createMut = useMutation({
    mutationFn: createCombo,
    onSuccess: () => {
      toast.success(t('createSuccess'))
      qc.invalidateQueries({ queryKey: ['gateway-combos'] })
      setCreateOpen(false)
    },
    onError: (e: unknown) => toast.error(toFriendlyOr(e, t('unknownError'))),
  })

  const deleteMut = useMutation({
    mutationFn: (name: string) => deleteCombo(name),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: ['gateway-combos'] })
      setDeleteTarget(null)
    },
    onError: (e: unknown) => toast.error(toFriendlyOr(e, t('unknownError'))),
  })

  return (
    <div className="space-y-3">
      {!ready ? (
        <div className="empty-state-center gap-2">
          <Loading iconOnly size="md" className="h-4 w-4" />
          <span>{tc('loading')}</span>
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginPrompt')} />
      ) : (
        <>
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1 h-4 w-4" />
              {t('create')}
            </Button>
          </div>

          {isError ? (
            <ErrorState
              message={tc('loadFailed')}
              hint={toFriendlyOr(error, t('unknownError'))}
              onRetry={() => void refetch()}
              retryLabel={tc('retry')}
            />
          ) : (
            <>
              {isLoading && (
                <div className="empty-state-center">
                  <Loading iconOnly size="md" className="h-4 w-4" />
                </div>
              )}

              {!isLoading && combos.length === 0 && (
                <p className="py-8 text-center text-label text-muted-foreground">{t('empty')}</p>
              )}

              <div className="space-y-2">
                {combos.map((c) => (
                  <Card key={c.name}>
                    <CardContent className="min-[640px]:p-3 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2">
                            <p className="text-body font-medium">{c.name}</p>
                            <Badge className={STRATEGY_BADGE[c.strategy]}>
                              {t(STRATEGY_LABEL_KEY[c.strategy])}
                            </Badge>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {c.chain.map((m) => (
                              <Badge key={m} variant="secondary" className="text-size-caption">
                                {m}
                              </Badge>
                            ))}
                          </div>
                          {c.strategy === 'fusion' && c.judge && (
                            <p className="text-size-caption text-muted-foreground">
                              judge: <span className="text-foreground">{c.judge}</span>
                            </p>
                          )}
                          {c.description && (
                            <p className="text-size-caption text-muted-foreground">
                              {c.description}
                            </p>
                          )}
                        </div>
                        <RowDeleteButton
                          aria-label={`${t('delete')} ${c.name}`}
                          size="xs"
                          variant="ghost"
                          className="shrink-0 px-2 text-label text-muted-foreground hover:text-red-600"
                          onClick={() => setDeleteTarget(c)}
                          tone="default"
                          iconClassName="h-3.5 w-3.5"
                        />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </>
          )}
        </>
      )}

      <CreateComboDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        submitting={createMut.isPending}
        onSubmit={(v) => createMut.mutate(v)}
      />

      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('delete')}</DialogTitle>
            <DialogDescription>
              {t('deleteConfirm', { name: deleteTarget?.name ?? '' })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="tertiary" size="sm" onClick={() => setDeleteTarget(null)}>
              {tc('cancel')}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={deleteMut.isPending}
              onClick={() => deleteTarget && deleteMut.mutate(deleteTarget.name)}
            >
              {t('delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

interface FormValues {
  name: string
  strategy: ComboStrategy
  chain: string[]
  judge: string | null
  description: string
}

function CreateComboDialog({
  open,
  onOpenChange,
  submitting,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  submitting: boolean
  onSubmit: (v: FormValues) => void
}) {
  const t = useTranslations('settings.gateway.combos')
  const tc = useTranslations('common')

  const [name, setName] = React.useState('')
  const [strategy, setStrategy] = React.useState<ComboStrategy>('priority')
  const [chainText, setChainText] = React.useState('')
  const [judge, setJudge] = React.useState('')
  const [description, setDescription] = React.useState('')

  React.useEffect(() => {
    if (!open) {
      setName('')
      setStrategy('priority')
      setChainText('')
      setJudge('')
      setDescription('')
    }
  }, [open])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const chain = chainText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
    if (!name.trim() || chain.length === 0) return
    onSubmit({
      name: name.trim(),
      strategy,
      chain,
      judge: strategy === 'fusion' && judge.trim() ? judge.trim() : null,
      description: description.trim(),
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('create')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <Label className="text-label">{t('name')}</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="maximize-free"
              required
            />
          </div>
          <div className="space-y-1">
            <Label className="text-label">{t('strategy')}</Label>
            <Select value={strategy} onValueChange={(v) => setStrategy(v as ComboStrategy)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STRATEGIES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {t(STRATEGY_LABEL_KEY[s])}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-label">{t('chain')}</Label>
            <Textarea
              value={chainText}
              onChange={(e) => setChainText(e.target.value)}
              placeholder={'kimi-k2\nglm-4-flash\ndeepseek-chat'}
              rows={4}
              required
              className="flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body shadow-elevation-sm transition-colors placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
            />
          </div>
          {strategy === 'fusion' && (
            <div className="space-y-1">
              <Label className="text-label">{t('judge')}</Label>
              <Input
                value={judge}
                onChange={(e) => setJudge(e.target.value)}
                placeholder="glm-4-flash"
              />
            </div>
          )}
          <div className="space-y-1">
            <Label className="text-label">{t('description')}</Label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="tertiary" size="sm" onClick={() => onOpenChange(false)}>
              {tc('cancel')}
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting && <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />}
              {t('create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
