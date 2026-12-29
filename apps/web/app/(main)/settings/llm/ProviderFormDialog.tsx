// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * ProviderFormDialog — Provider 添加/编辑对话框(2026-07-22 立)
 *
 * 字段:
 *  - providerCode (模板选择)
 *  - name
 *  - apiKey (留空 = 不修改)
 *  - apiFormat
 *  - baseUrlOverride
 *  - providerGroup / groupLabel
 *  - description
 *  - enabled
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { CheckCircle2, ClipboardPaste, Star } from 'lucide-react'
import { ChevronDown } from '@/components/icons/lucide-safe'

import {
  Loading,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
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
  Textarea,
} from '@ihui/ui-react'
import { PasswordInput } from '@/components/ui/password-input'
import { llmProtocolI18nKey, pickLlmTemplateConfig } from '@ihui/shared/utils/llm-templates'
import { formatContextWindow } from '@ihui/shared/utils/format'

import {
  autoConfigureProviderV2,
  createProviderV2,
  updateProviderV2,
  providerToForm,
  EMPTY_PROVIDER_FORM,
  sortTemplatesForNovice,
  formatProviderBalance,
} from './helpers-v2'
import type { ProviderBalanceInfo, ProviderFormState, UserLlmProvider } from './types-v2'
import type { PlatformTemplate } from './types'
import { Tooltip } from '@/components/feedback'

interface Props {
  open: boolean
  provider: UserLlmProvider | null
  templates: PlatformTemplate[]
  /** 模板是否正在加载(2026-07-25:用于 templates=[] 时区分"加载中"vs"加载失败") */
  templatesLoading?: boolean
  /** 模板加载错误(2026-07-25:用户能看到具体原因) */
  templatesError?: string | null
  /** 用户已存在的分组(供下拉选择) */
  existingGroups: { group: string; groupLabel: string }[]
  /** 从外部预填(如排行榜一键导入),仅新建时生效 */
  prefill?: Partial<ProviderFormState> | null
  onClose: () => void
  onSaved: () => void
}

export function ProviderFormDialog({
  open,
  provider,
  templates,
  templatesLoading = false,
  templatesError = null,
  existingGroups,
  prefill,
  onClose,
  onSaved,
}: Props) {
  const t = useTranslations('llmSettings.v2.providerDialog')
  const tV2 = useTranslations('llmSettings.v2')
  const [form, setForm] = React.useState<ProviderFormState>(EMPTY_PROVIDER_FORM)
  const sortedTemplates = React.useMemo(() => sortTemplatesForNovice(templates), [templates])

  React.useEffect(() => {
    if (open) {
      if (provider) {
        setForm(providerToForm(provider, provider.providerCode))
      } else if (prefill) {
        // 外部预填(如排行榜一键导入):覆盖默认表单
        setForm({
          ...EMPTY_PROVIDER_FORM,
          ...prefill,
          id: null,
          apiKey: '',
        })
      } else {
        // 新建:用面向新手排序后的首个平台作默认(若 templates 已加载,providerCode 必须落在 SelectItem 列表里,
        // 否则 Radix SelectValue 会显示空白 → trigger 变成"黑不溜秋一条")。
        // templates=[] 时(API 未就绪/未登录)保留 EMPTY 默认 'openai',SelectValue 走 placeholder 兜底。
        const tpl = sortedTemplates[0]
        setForm({
          ...EMPTY_PROVIDER_FORM,
          ...pickLlmTemplateConfig(tpl?.code ?? EMPTY_PROVIDER_FORM.providerCode, sortedTemplates),
        })
      }
    }
  }, [open, provider, prefill, sortedTemplates])

  type SaveProviderResult =
    | { kind: 'updated'; name?: string }
    | {
        kind: 'created'
        name: string
        modelsTotal: number
        modelsAdded: number
        testedModelId: string | null
        testOk: boolean | null
        testError: string | null
        modelError: string | null
        upstreamError: string | null
        balance: ProviderBalanceInfo | null
      }

  const saveMut = useMutation({
    mutationFn: async (f: ProviderFormState): Promise<SaveProviderResult> => {
      if (f.id) {
        const res = await updateProviderV2(f.id, f)
        const updatedName = 'name' in res && res.name ? String(res.name) : undefined
        return { kind: 'updated', name: updatedName }
      }
      const created = await createProviderV2(f)
      const providerId = created.id
      const name = created.name || f.name.trim()
      try {
        const auto = await autoConfigureProviderV2(providerId)
        return {
          kind: 'created',
          name,
          modelsTotal: auto.modelsTotal,
          modelsAdded: auto.modelsAdded,
          testedModelId: auto.testedModelId,
          testOk: auto.testOk,
          testError: auto.testError,
          modelError: auto.modelError,
          upstreamError: auto.upstreamError ?? null,
          balance: auto.balance ?? null,
        }
      } catch (e) {
        return {
          kind: 'created',
          name,
          modelsTotal: 0,
          modelsAdded: 0,
          testedModelId: null,
          testOk: false,
          testError: null,
          modelError: toUserFriendlyMessage(e),
          upstreamError: null,
          balance: null,
        }
      }
    },
    onSuccess: (res) => {
      if (res.kind === 'updated') {
        const displayName = res.name ? `「${res.name}」` : null
        toast.success(t('saved'), { description: displayName ?? undefined })
      } else {
        const name = res.name || form.name.trim() || 'API'
        if (res.modelsTotal <= 0) {
          toast.warning(t('autoSavedNoModel', { name }), {
            description: res.modelError
              ? `${t('autoModelFailed')}：${res.modelError}`
              : t('autoModelFailed'),
          })
        } else if (res.testOk) {
          const balanceText = res.balance ? formatProviderBalance(res.balance) : ''
          const baseDesc = t('autoConfiguredDesc', {
            count: res.modelsTotal,
            model: res.testedModelId ?? '',
          })
          const description = [
            baseDesc,
            balanceText ? `${t('balanceInline')} ${balanceText}` : '',
            res.upstreamError ? t('autoUpstreamFallback') : '',
          ]
            .filter(Boolean)
            .join(' · ')
          toast.success(t('autoConfigured', { name }), { description })
        } else {
          const countText = t('autoModelsAdded', { count: res.modelsTotal })
          const failedText = res.testError
            ? t('autoTestFailedDesc', { error: res.testError })
            : t('autoTestFailedNoDetail')
          const description = [
            countText,
            failedText,
            res.upstreamError ? t('autoUpstreamFallback') : '',
          ]
            .filter(Boolean)
            .join(' · ')
          toast.warning(t('autoSavedTestFailed', { name }), { description })
        }
      }
      onSaved()
      onClose()
    },
    onError: (e: Error) => toast.error(t('saveFailed'), { description: toUserFriendlyMessage(e) }),
  })

  /** G-718(2026-10-03):具名 invalid field —— 收集**全部**非法字段(不再第一条早退),
   * 逐条带字段定位,一次性报给用户并聚焦第一个;field 值与下方 JSX 的 htmlFor/id
   * 一一对应,聚焦不会落空。 */
  function collectInvalidFields(): Array<{ field: string; labelKey: string }> {
    const invalid: Array<{ field: string; labelKey: string }> = []
    if (!form.name.trim()) invalid.push({ field: 'name', labelKey: 'name' })
    if (!isEdit && !form.providerCode.trim()) {
      // templates 未加载好时(触发器变成 muted 显示,用户无法选择)→ 直接拦截,提示重试
      invalid.push({ field: 'providerCode', labelKey: 'platform' })
    }
    if (!form.id && !form.apiKey.trim()) invalid.push({ field: 'apiKey', labelKey: 'apiKey' })
    if (form.providerCode === 'custom' && !form.baseUrlOverride.trim()) {
      invalid.push({ field: 'baseUrlOverride', labelKey: 'baseUrl' })
    }
    return invalid
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const invalid = collectInvalidFields()
    if (invalid.length > 0) {
      // 具名报错:点名列出全部非法字段(标签走既有 i18n 键,五语齐),聚焦第一个
      toast.error(t('invalidFieldsToast'), {
        description: invalid.map((f) => t(f.labelKey)).join(', '),
      })
      const first = invalid[0]
      if (invalid.some((f) => f.field === 'name' || f.field === 'baseUrlOverride')) {
        setAdvancedOpen(true)
      }
      if (first) requestAnimationFrame(() => document.getElementById(first.field)?.focus())
      return
    }
    saveMut.mutate({ ...form, apiKey: form.apiKey.trim() })
  }

  const tpl = templates.find((t) => t.code === form.providerCode)
  const isEdit = !!form.id
  const isPending = saveMut.isPending
  const [showKey, setShowKey] = React.useState(false)
  const [advancedOpen, setAdvancedOpen] = React.useState(false)

  React.useEffect(() => {
    if (open) {
      // 编辑时直接展开高级设置;从免费渠道一键带入「自定义平台」时也展开,
      // 让用户立刻看到自动填好的接口地址(自定义模板没有摘要卡片)。
      setAdvancedOpen(!!provider || prefill?.providerCode === 'custom')
    }
  }, [open, provider, prefill])

  const protocolLabel = (format: string) => tV2(llmProtocolI18nKey(format))

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? t('editTitle') : t('newTitle')}</DialogTitle>
          {!isEdit ? <DialogDescription>{t('createHint')}</DialogDescription> : null}
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          {/* 平台选择(只在新建时可改) */}
          <div className="space-y-1.5">
            <Label htmlFor="providerCode">{t('platform')}</Label>
            {templates.length === 0 ? (
              // 模板未就绪:显示加载/错误状态,而不是空下拉(避免用户看到"黑不溜秋一条"无内容下拉)
              <div
                id="providerCode"
                className="flex h-9 w-full items-center rounded-md bg-muted/30 px-3 text-body text-muted-foreground"
              >
                {templatesError ? (
                  <Tooltip content={templatesError}>
                    <span className="truncate">
                      {t('templatesLoadError', { error: templatesError })}
                    </span>
                  </Tooltip>
                ) : templatesLoading ? (
                  <>
                    <Loading iconOnly size="md" className="mr-2 h-3.5 w-3.5" />
                    {t('templatesLoading')}
                  </>
                ) : (
                  <span>{t('templatesEmpty')}</span>
                )}
              </div>
            ) : (
              <Select
                value={form.providerCode}
                onValueChange={(v) => {
                  const wasCustom = form.providerCode === 'custom'
                  // 切换模板 = 整组配置换成新模板的(名称/地址/协议/默认模型摘要),
                  // 不再残留上一个模板的配置名;已填写的 API Key 保留。
                  setForm((prev) => ({ ...prev, ...pickLlmTemplateConfig(v, sortedTemplates) }))
                  if (v === 'custom') setAdvancedOpen(true)
                  else if (wasCustom) setAdvancedOpen(false)
                }}
                disabled={isEdit}
              >
                <SelectTrigger id="providerCode" className="w-full">
                  <SelectValue placeholder={t('platformPlaceholder')} />
                </SelectTrigger>
                <SelectContent>
                  {sortedTemplates.map((tpl) => (
                    <SelectItem key={tpl.code} value={tpl.code}>
                      {tpl.name}{' '}
                      {tpl.isOfficial && <Star className="inline h-3.5 w-3.5 fill-current" />}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {tpl?.docsUrl ? (
              <a
                href={tpl.docsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-label text-primary hover:underline"
              >
                {t('docs')} ↗
              </a>
            ) : null}
          </div>

          {/* 选模板即自动填好整组配置:把不可见的高级字段显式亮出来,用户只需粘贴密钥 */}
          {!isEdit && tpl && tpl.code !== 'custom' ? (
            <div className="space-y-1.5 rounded-md bg-muted/20 p-3">
              <p className="flex items-center gap-1.5 text-label font-medium text-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>{t('autoFilledTitle', { name: tpl.name })}</span>
              </p>
              <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 text-label">
                <dt className="text-muted-foreground">{t('baseUrl')}</dt>
                <dd
                  className="truncate font-mono"
                  data-tooltip={form.baseUrlOverride || tpl.baseUrl}
                >
                  {form.baseUrlOverride || tpl.baseUrl}
                </dd>
                <dt className="text-muted-foreground">{t('defaultModel')}</dt>
                <dd className="truncate font-mono" data-tooltip={tpl.defaultModelId}>
                  {tpl.defaultModelId || '—'}
                </dd>
                <dt className="text-muted-foreground">{t('contextLength')}</dt>
                <dd>{formatContextWindow(tpl.defaultContextLength)}</dd>
                <dt className="text-muted-foreground">{t('protocol')}</dt>
                <dd>{protocolLabel(form.apiFormat)}</dd>
              </dl>
              <p className="text-label text-muted-foreground">{t('autoFilledHint')}</p>
            </div>
          ) : null}

          {!isEdit && tpl && tpl.code !== 'custom' ? (
            <div className="space-y-1.5 rounded-md bg-muted/20 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-label font-medium text-foreground">
                  {t('stepGetKey', { platform: tpl.name })}
                </p>
                {tpl.signupUrl ? (
                  <Button asChild variant="outline" size="sm" className="shrink-0">
                    <a href={tpl.signupUrl} target="_blank" rel="noopener noreferrer">
                      {t('getKeyButton')} ↗
                    </a>
                  </Button>
                ) : null}
              </div>
              <p className="text-label text-muted-foreground">{t('getKeyHint')}</p>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="apiKey">{isEdit ? t('apiKey') : t('stepPasteKey')}</Label>
            <div className="flex gap-1.5">
              <div className="relative flex-1">
                <PasswordInput
                  id="apiKey"
                  visible={showKey}
                  onVisibleChange={setShowKey}
                  showLabel={t('showKey')}
                  hideLabel={t('hideKey')}
                  value={form.apiKey}
                  onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
                  placeholder={isEdit ? t('keyPlaceholderEdit') : t('keyPlaceholderNew')}
                  className="font-mono"
                />
              </div>
              <Tooltip content={t('pasteFromClipboard')}>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={async () => {
                    try {
                      const text = await navigator.clipboard.readText()
                      if (!text) {
                        toast.error(t('pasteEmpty'))
                        return
                      }
                      setForm({ ...form, apiKey: text.trim() })
                      toast.success(t('pasteSuccess'))
                    } catch {
                      toast.error(t('pasteFailed'))
                    }
                  }}
                  className="shrink-0"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" />
                </Button>
              </Tooltip>
            </div>
            {isEdit ? (
              <p className="text-label text-muted-foreground">{t('keyKeepEmpty')}</p>
            ) : null}
          </div>

          <div className="rounded-md bg-muted/20">
            <Button
              variant="bare"
              size="auto"
              type="button"
              onClick={() => setAdvancedOpen((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-2 text-left text-label font-medium text-foreground"
              aria-expanded={advancedOpen}
            >
              {t('advancedSettings')}
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform ${advancedOpen ? 'rotate-180' : ''}`}
              />
            </Button>
            {advancedOpen ? (
              <div className="space-y-3 p-3">
                <div className="space-y-1.5">
                  <Label htmlFor="name">{t('name')}</Label>
                  <Input
                    id="name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder={t('namePlaceholder')}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="baseUrlOverride">
                    {t('baseUrl')}
                    {form.providerCode === 'custom' ? ` *` : ` (${t('optional')})`}
                  </Label>
                  <Input
                    id="baseUrlOverride"
                    value={form.baseUrlOverride}
                    onChange={(e) => setForm({ ...form, baseUrlOverride: e.target.value })}
                    placeholder={tpl?.baseUrl ?? 'https://api.example.com/v1'}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="providerGroup">{t('group')}</Label>
                    <Select
                      value={form.providerGroup}
                      onValueChange={(v) => {
                        const matched = existingGroups.find((g) => g.group === v)
                        setForm({
                          ...form,
                          providerGroup: v,
                          groupLabel: matched?.groupLabel ?? v,
                        })
                      }}
                    >
                      <SelectTrigger id="providerGroup" className="w-full">
                        <SelectValue placeholder={t('groupPlaceholder')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="default">{t('defaultGroup')}</SelectItem>
                        {existingGroups
                          .filter((g) => g.group !== 'default')
                          .map((g) => (
                            <SelectItem key={g.group} value={g.group}>
                              {g.groupLabel}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="apiFormat">{t('protocol')}</Label>
                    <Select
                      value={form.apiFormat}
                      onValueChange={(v) =>
                        setForm({ ...form, apiFormat: v as ProviderFormState['apiFormat'] })
                      }
                    >
                      <SelectTrigger id="apiFormat" className="w-full">
                        <SelectValue placeholder={t('protocolPlaceholder')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="openai_chat">{tV2('protocolOpenaiCompat')}</SelectItem>
                        <SelectItem value="openai_responses">
                          {tV2('protocolOpenaiResponses')}
                        </SelectItem>
                        <SelectItem value="anthropic_messages">
                          {tV2('protocolAnthropic')}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="description">{t('description')}</Label>
                  <Textarea
                    id="description"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder={t('descriptionPlaceholder')}
                    rows={2}
                    className="w-full rounded-md border border-line-container bg-background px-3 py-1.5 text-body focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/30 px-3 py-2">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <Label htmlFor="enabled" className="block truncate text-body">
                      {t('enableConfig')}
                    </Label>
                    <p className="text-label text-muted-foreground">{t('enableConfigDesc')}</p>
                  </div>
                  <Switch
                    id="enabled"
                    checked={form.enabled}
                    onCheckedChange={(v) => setForm({ ...form, enabled: v })}
                    className="shrink-0"
                  />
                </div>
              </div>
            ) : null}
          </div>

          <DialogFooter className="gap-2 min-[640px]:flex-nowrap">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={isPending}
              className="shrink-0"
            >
              <span className="whitespace-nowrap">{t('cancel')}</span>
            </Button>
            <Button type="submit" disabled={isPending} className="shrink-0">
              {isPending ? (
                <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5 shrink-0" />
              ) : null}
              <span className="whitespace-nowrap">
                {isEdit ? t('save') : isPending ? t('creatingAuto') : t('createAuto')}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
