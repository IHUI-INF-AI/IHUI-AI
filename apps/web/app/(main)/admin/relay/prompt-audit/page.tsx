// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 提示词审计页(2026-09-17 立,PROJECT_PLAN 4-3 条目 54 缺失的管理端补齐)。
 *
 * 背景:54 标注「待排期」,后端 6 端点(规则 CRUD + 命中记录 + 按规则统计)已落地并注册
 * (routes/index.ts:1148),但前端零消费,运营既看不到命中情况也无法自助加规则。
 * 本页补齐后 54 具备完整可用闭环。
 *
 * 数据源 /api/admin/relay/prompt-audit/(rules | hits | stats)。
 * 匹配口径:关键字**子串**匹配(大小写不敏感,刻意不支持正则以规避 ReDoS);
 * action:log 仅记录 / warn 告警不阻断 / block 直接拒绝本次调用。
 */
import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { formatDate } from '@/lib/date-utils'
import { makeOpenFormHandler, openEditFormDialog } from '@/lib/form-dialog'
import { unwrapApiResult } from '@/lib/api-result'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { Loader2, Plus, ScanSearch } from 'lucide-react'

import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { TruncatedText, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { DataTable, type Column } from '@/components/data/DataTable'
import { useConfirm } from '@/hooks/use-confirm'
import { finishMutationSave } from '@/lib/mutation-feedback'

interface AuditRule {
  id: string
  name: string
  keyword: string
  action: string
  severity: number
  enabled: boolean
  remark: string | null
}

interface AuditHit {
  id: string
  ruleName: string | null
  userId: string | null
  apiKeyId: string | null
  model: string | null
  keyword: string | null
  actionTaken: string
  snippet: string | null
  createdAt: string
}

interface HitGroup {
  ruleId: string | null
  ruleName: string | null
  count: number
}

const ACTION_LABEL_KEY: Record<string, string> = {
  log: 'actionLog',
  warn: 'actionWarn',
  block: 'actionBlock',
}

const emptyForm = {
  name: '',
  keyword: '',
  action: 'log',
  severity: '3',
  enabled: true,
  remark: '',
}

export default function PromptAuditPage() {
  const translate = useTranslations('admin.promptAudit')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const qc = useQueryClient()
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<AuditRule | null>(null)
  const [form, setForm] = React.useState(emptyForm)

  const rulesQ = useQuery({
    queryKey: ['admin', 'relay', 'prompt-audit', 'rules'],
    queryFn: async () => {
      const r = await fetchApi<{ list: AuditRule[]; total: number }>(
        '/api/admin/relay/prompt-audit/rules',
      )
      if (!r.success) throw new Error(r.error)
      return r.data.list
    },
  })
  const hitsQ = useQuery({
    queryKey: ['admin', 'relay', 'prompt-audit', 'hits'],
    queryFn: async () => {
      const r = await fetchApi<{ hits: AuditHit[]; total: number }>(
        '/api/admin/relay/prompt-audit/hits?limit=50',
      )
      if (!r.success) throw new Error(r.error)
      return r.data.hits
    },
  })
  const statsQ = useQuery({
    queryKey: ['admin', 'relay', 'prompt-audit', 'stats'],
    queryFn: async () => {
      const r = await fetchApi<{ groups: HitGroup[] }>('/api/admin/relay/prompt-audit/stats')
      if (!r.success) throw new Error(r.error)
      return r.data.groups
    },
  })

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'prompt-audit'] })
  }

  const saveMut = useMutation({
    mutationFn: async () => {
      const severity = Number(form.severity)
      if (!Number.isInteger(severity) || severity < 1 || severity > 5) {
        throw new Error(translate('invalidSeverity'))
      }
      const body = {
        name: form.name.trim(),
        keyword: form.keyword.trim(),
        action: form.action,
        severity,
        enabled: form.enabled,
        remark: form.remark.trim() || null,
      }
      if (!body.name) throw new Error(translate('nameRequired'))
      if (!body.keyword) throw new Error(translate('keywordRequired'))
      const r = editing
        ? await fetchApi(`/api/admin/relay/prompt-audit/rules/${editing.id}`, {
            method: 'PATCH',
            body: JSON.stringify(body),
          })
        : await fetchApi('/api/admin/relay/prompt-audit/rules', {
            method: 'POST',
            body: JSON.stringify(body),
          })
      return unwrapApiResult(r)
    },
    onSuccess: () =>
      finishMutationSave({
        invalidate,
        close: () => setDialogOpen(false),
        edited: Boolean(editing),
        toast,
        updatedText: translate('updated'),
        createdText: translate('created'),
      }),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi(`/api/admin/relay/prompt-audit/rules/${id}`, { method: 'DELETE' })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      invalidate()
      toast.success(translate('deleted'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const toggleMut = useMutation({
    mutationFn: async (p: { id: string; enabled: boolean }) => {
      const r = await fetchApi(`/api/admin/relay/prompt-audit/rules/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: p.enabled }),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => invalidate(),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: emptyForm, setOpen: setDialogOpen })
  const openEdit = (rule: AuditRule) => {
    openEditFormDialog({
      item: rule,
      toForm: (rule) => ({
        name: rule.name,
        keyword: rule.keyword,
        action: rule.action,
        severity: String(rule.severity),
        enabled: rule.enabled,
        remark: rule.remark ?? '',
      }),
      setEditing,
      setForm,
      setOpen: setDialogOpen,
    })
  }

  const busy = saveMut.isPending || deleteMut.isPending || toggleMut.isPending

  const ruleColumns: Column<AuditRule>[] = [
    { key: 'name', title: translate('colRuleName'), render: (rule) => <TruncatedText value={rule.name} /> },
    {
      key: 'keyword',
      title: translate('colKeyword'),
      render: (rule) => (
        <span className="font-mono">
          <TruncatedText value={rule.keyword} />
        </span>
      ),
    },
    {
      key: 'action',
      title: translate('colAction'),
      render: (rule) => (
        <Badge variant={rule.action === 'block' ? 'destructive' : 'outline'}>
          {ACTION_LABEL_KEY[rule.action] ? translate(ACTION_LABEL_KEY[rule.action]!) : rule.action}
        </Badge>
      ),
    },
    {
      key: 'severity',
      title: translate('colSeverity'),
      render: (rule) => <span className="tabular-nums">{rule.severity}</span>,
    },
    {
      key: 'enabled',
      title: translate('colEnabled'),
      render: (rule) => (
        <Switch
          checked={rule.enabled}
          onCheckedChange={(v) => toggleMut.mutate({ id: rule.id, enabled: v })}
          disabled={busy}
          aria-label={translate('enableAria', { name: rule.name })}
        />
      ),
    },
    {
      key: 'action2',
      title: translate('colActions'),
      render: (rule) => (
        <div className="flex gap-1">
          <Button size="xs" variant="outline" onClick={() => openEdit(rule)}>
            <span>{translate('edit')}</span>
          </Button>
          <RowDeleteButton
            size="xs"
            variant="outline"
            disabled={busy}
            onClick={() => {
              void confirm({
                title: translate('confirmDeleteTitle'),
                description: translate('confirmDeleteDesc', { name: rule.name }),
                variant: 'destructive',
              }).then((ok) => {
                if (ok) deleteMut.mutate(rule.id)
              })
            }}
            tone="default"
            iconClassName="h-3 w-3"
            iconProps={{ 'aria-hidden': true }}
          />
        </div>
      ),
    },
  ]

  const hitColumns: Column<AuditHit>[] = [
    {
      key: 'ruleName',
      title: translate('colRule'),
      render: (hit) => <span className="font-medium">{hit.ruleName ?? translate('deletedRule')}</span>,
    },
    {
      key: 'keyword',
      title: translate('colKeyword'),
      render: (hit) => <span className="font-mono">{hit.keyword ?? '—'}</span>,
    },
    {
      key: 'actionTaken',
      title: translate('colAction'),
      render: (hit) => (
        <Badge variant={hit.actionTaken === 'block' ? 'destructive' : 'outline'}>
          {ACTION_LABEL_KEY[hit.actionTaken] ? translate(ACTION_LABEL_KEY[hit.actionTaken]!) : hit.actionTaken}
        </Badge>
      ),
    },
    {
      key: 'who',
      title: translate('colUserSdk'),
      render: (hit) => (
        <span className="font-mono text-muted-foreground">{hit.userId ?? hit.apiKeyId ?? '—'}</span>
      ),
    },
    {
      key: 'model',
      title: translate('colModel'),
      render: (hit) => <span className="text-muted-foreground">{hit.model ?? '—'}</span>,
    },
    {
      key: 'snippet',
      title: translate('colSnippet'),
      render: (hit) => (hit.snippet ? <TruncatedText value={hit.snippet} /> : '—'),
    },
    {
      key: 'createdAt',
      title: translate('colTime'),
      render: (hit) => (
        <span className="text-muted-foreground">{formatDate(new Date(hit.createdAt))}</span>
      ),
    },
  ]
  const groups = statsQ.data ?? []
  const totalHits = groups.reduce((sum, g) => sum + g.count, 0)

  return (
    <AdminPageContainer>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <AdminPageHeading
          icon={ScanSearch}
          iconClassName="h-5 w-5"
          iconAriaHidden
          titleClassName="flex items-center gap-2"
          title={translate('title')}
          subtitle={translate('subtitle')}
        />
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden />
          <span>{translate('newRule')}</span>
        </Button>
      </div>

      <div className="flex flex-wrap gap-3 text-label text-muted-foreground">
        <span>
          {translate.rich('rulesCount', {
            count: rulesQ.data?.length ?? 0,
            b: (chunks) => <span className="font-medium tabular-nums text-foreground">{chunks}</span>,
          })}
        </span>
        <span>
          {translate.rich('hitsCount', {
            count: totalHits,
            b: (chunks) => <span className="font-medium tabular-nums text-foreground">{chunks}</span>,
          })}
        </span>
      </div>

      {groups.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg p-3">
          <span className="text-label text-muted-foreground">{translate('hitRanking')}</span>
          {groups
            .slice()
            .sort((a, b) => b.count - a.count)
            .slice(0, 10)
            .map((g, i) => (
              <Badge key={`${g.ruleId ?? 'deleted'}-${i}`} variant="outline">
                {g.ruleName ?? translate('deletedRule')} · {g.count}
              </Badge>
            ))}
        </div>
      )}

      <DataTable
        columns={ruleColumns}
        data={rulesQ.data ?? []}
        rowKey={(rule) => rule.id}
        loading={rulesQ.isLoading}
        loadingRows={6}
        emptyState={
          <span className="text-muted-foreground">{translate('noRules')}</span>
        }
      />

      <h2 className="pt-2 text-base font-medium">{translate('recentHits')}</h2>
      <DataTable
        columns={hitColumns}
        data={hitsQ.data ?? []}
        rowKey={(hit) => hit.id}
        loading={hitsQ.isLoading}
        loadingRows={6}
        emptyState={<span className="text-muted-foreground">{translate('noHits')}</span>}
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? translate('editTitle') : translate('createTitle')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="audit-name">{translate('nameLabel')}</Label>
              <Input
                id="audit-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder={translate('namePlaceholder')}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="audit-keyword">{translate('keywordLabel')}</Label>
              <Input
                id="audit-keyword"
                value={form.keyword}
                onChange={(e) => setForm((f) => ({ ...f, keyword: e.target.value }))}
                placeholder={translate('keywordPlaceholder')}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{translate('actionLabel')}</Label>
                <Select
                  value={form.action}
                  onValueChange={(v) => setForm((f) => ({ ...f, action: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="log">{translate('actionLog')}</SelectItem>
                    <SelectItem value="warn">{translate('actionWarnDesc')}</SelectItem>
                    <SelectItem value="block">{translate('actionBlockDesc')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="audit-severity">{translate('severityLabel')}</Label>
                <Input
                  id="audit-severity"
                  inputMode="numeric"
                  value={form.severity}
                  onChange={(e) => setForm((f) => ({ ...f, severity: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="audit-remark">{translate('remarkLabel')}</Label>
              <Input
                id="audit-remark"
                value={form.remark}
                onChange={(e) => setForm((f) => ({ ...f, remark: e.target.value }))}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="audit-enabled">{translate('enabledLabel')}</Label>
              <Switch
                id="audit-enabled"
                checked={form.enabled}
                onCheckedChange={(v) => setForm((f) => ({ ...f, enabled: v }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="tertiary"
              onClick={() => setDialogOpen(false)}
              disabled={saveMut.isPending}
            >
              <span>{translate('cancel')}</span>
            </Button>
            <Button onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
              {saveMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              <span>{translate('save')}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialogRenderer />
      {rulesQ.isLoading && !dialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/60">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden />
        </div>
      )}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠