// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * BulkImportExportDialog — 批量导入/导出 LLM 配置(2026-07-22 立,深度功能)
 *
 * 设计:
 *  - 导出:把所有 provider + model 序列化为 JSON,API Key 自动脱敏
 *  - 导入:解析 JSON,逐个创建 provider + model(API Key 留空,提示用户补)
 *  - 支持 file 上传 + 文本粘贴
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Download, FileJson, FileText, Upload } from 'lucide-react'

import {
  Input,
  Loading,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@ihui/ui-react'

import { createProviderV2, createModelV2 } from './helpers-v2'
import type { UserLlmModel, UserLlmProvider } from './types-v2'

interface Props {
  open: boolean
  onClose: () => void
}

interface ExportBundle {
  /** schema 版本(用于向后兼容) */
  version: 2
  exportedAt: string
  providers: Array<{
    providerCode: string
    name: string
    apiFormat: string
    baseUrl: string
    providerGroup: string
    groupLabel: string
    description: string
    enabled: boolean
    models: Array<{
      modelId: string
      displayName: string
      contextLength: number
      inputPricePer1k: string
      outputPricePer1k: string
      defaultParams: Record<string, unknown>
      enabled: boolean
      isDefault: boolean
    }>
  }>
}

function buildBundle(groups: Array<{ providers: UserLlmProvider[] }>): ExportBundle {
  const providers = groups
    .flatMap((g) => g.providers)
    .map((p) => ({
      providerCode: p.providerCode,
      name: p.name,
      apiFormat: p.apiFormat,
      baseUrl: p.baseUrl,
      providerGroup: p.providerGroup ?? 'default',
      groupLabel: p.groupLabel ?? '',
      description: p.description ?? '',
      enabled: p.enabled,
      models: (p.models ?? []).map((m: UserLlmModel) => ({
        modelId: m.modelId,
        displayName: m.displayName ?? '',
        contextLength: m.contextLength,
        inputPricePer1k: m.inputPricePer1k,
        outputPricePer1k: m.outputPricePer1k,
        defaultParams: m.defaultParams ?? {},
        enabled: m.enabled,
        isDefault: m.isDefault,
      })),
    }))
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    providers,
  }
}

function generateEnvFile(providers: UserLlmProvider[]): string {
  const lines: string[] = [
    '# IHUI-AI LLM Configuration Export',
    `# Exported at ${new Date().toISOString()}`,
    '# NOTE: API Keys are placeholders — fill in your actual keys before use.',
    '',
  ]
  for (const p of providers) {
    const prefix = p.providerCode.toUpperCase().replace(/[^A-Z0-9]/g, '_')
    lines.push(`# ${p.name}`)
    lines.push(`${prefix}_API_KEY=<your-api-key>`)
    if (p.baseUrl) lines.push(`${prefix}_BASE_URL=${p.baseUrl}`)
    const models = p.models ?? []
    if (models.length > 0 && models[0]?.modelId) {
      lines.push(`${prefix}_MODEL=${models[0].modelId}`)
    }
    lines.push('')
  }
  return lines.join('\n')
}

export function BulkImportExportDialog({ open, onClose }: Props) {
  const t = useTranslations('llmSettings.v2.bulk')
  const qc = useQueryClient()
  const [tab, setTab] = React.useState<'export' | 'import'>('export')
  const [importText, setImportText] = React.useState('')
  const [parsed, setParsed] = React.useState<ExportBundle | null>(null)
  const [exportFormat, setExportFormat] = React.useState<'json' | 'env'>('json')

  // 导出 mutation:不需要 mutation,直接读 cache
  const exportMut = React.useCallback(() => {
    const data = qc.getQueryData<{ groups: Array<{ providers: UserLlmProvider[] }> }>([
      'v2-providers',
    ])
    const groups = data?.groups ?? []
    const allProviders = groups.flatMap((g) => g.providers)
    const dateStr = new Date().toISOString().slice(0, 10)

    if (exportFormat === 'env') {
      const envContent = generateEnvFile(allProviders)
      const blob = new Blob([envContent], { type: 'text/plain' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `llm-configs-${dateStr}.env`
      a.click()
      URL.revokeObjectURL(url)
      toast.success(t('exportSuccess', { count: allProviders.length, models: 0 }))
      return
    }

    const bundle = buildBundle(groups)
    const json = JSON.stringify(bundle, null, 2)
    const totalModels = bundle.providers.reduce((acc, p) => acc + p.models.length, 0)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `llm-configs-${dateStr}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast.success(t('exportSuccess', { count: bundle.providers.length, models: totalModels }))
  }, [qc, t, exportFormat])

  // 导入
  const importMut = useMutation({
    mutationFn: async (bundle: ExportBundle) => {
      // 1. 先 fetch 现有 provider 列表(需要 providerId 来创建 model)
      // 2. 逐个 createProvider → createModel
      // 3. 失败不中断,继续
      let provCount = 0
      let modelCount = 0
      const errors: string[] = []

      for (const p of bundle.providers) {
        try {
          const res = await createProviderV2({
            id: null,
            providerCode: p.providerCode,
            name: `${p.name} (imported)`,
            apiKey: '', // API Key 留空,用户自己补
            baseUrlOverride: p.baseUrl,
            apiFormat: p.apiFormat as 'openai_chat' | 'anthropic_messages' | 'openai_responses',
            providerGroup: p.providerGroup,
            groupLabel: p.groupLabel,
            description: p.description,
            enabled: false, // 导入默认停用,等用户填 key 后再启用
          })
          provCount++
          const newProviderId = res.id
          for (const m of p.models) {
            try {
              await createModelV2(newProviderId, {
                id: null,
                modelId: m.modelId,
                displayName: m.displayName,
                contextLength: m.contextLength,
                inputPricePer1k: m.inputPricePer1k,
                outputPricePer1k: m.outputPricePer1k,
                params: {},
                advancedJson: JSON.stringify(m.defaultParams ?? {}),
                enabled: m.enabled,
                isDefault: m.isDefault,
                sortOrder: 0,
              })
              modelCount++
            } catch (e) {
              errors.push(`model ${m.modelId}: ${toUserFriendlyMessage(e)}`)
            }
          }
        } catch (e) {
          errors.push(`provider ${p.name}: ${toUserFriendlyMessage(e)}`)
        }
      }

      return { provCount, modelCount, errors }
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['v2-providers'] })
      if (res.errors.length > 0) {
        toast.warning(t('importSuccess', { providers: res.provCount, models: res.modelCount }), {
          description: `${res.errors.length} 个失败: ${res.errors.slice(0, 3).join('; ')}${
            res.errors.length > 3 ? '...' : ''
          }`,
        })
      } else {
        toast.success(t('importSuccess', { providers: res.provCount, models: res.modelCount }))
      }
      onClose()
    },
    onError: (e: Error) => {
      toast.error(t('importFailed', { error: toUserFriendlyMessage(e) }))
    },
  })

  function handleParse() {
    try {
      const bundle = JSON.parse(importText.trim()) as ExportBundle
      if (!bundle || bundle.version !== 2 || !Array.isArray(bundle.providers)) {
        throw new Error('schema mismatch')
      }
      setParsed(bundle)
      toast.success(
        t('importSuccess', {
          providers: bundle.providers.length,
          models: bundle.providers.reduce((acc, p) => acc + p.models.length, 0),
        }),
        { description: t('parseConfirmDesc') },
      )
    } catch {
      toast.error(t('invalidJson'))
      setParsed(null)
    }
  }

  function handleFile(file: File) {
    const reader = new FileReader()
    reader.onload = () => {
      const text = String(reader.result ?? '')
      setImportText(text)
    }
    reader.readAsText(file)
  }

  React.useEffect(() => {
    if (!open) {
      setImportText('')
      setParsed(null)
      setTab('export')
      setExportFormat('json')
    }
  }, [open])

  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const isPending = importMut.isPending

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileJson className="h-4 w-4 text-primary" />
            {tab === 'export' ? t('exportTitle') : t('importTitle')}
          </DialogTitle>
          <DialogDescription>
            {tab === 'export' ? t('exportDesc') : t('importDesc')}
          </DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(v) => setTab(v as 'export' | 'import')}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="export" className="gap-1.5">
              <Download className="h-3.5 w-3.5" />
              {t('export')}
            </TabsTrigger>
            <TabsTrigger value="import" className="gap-1.5">
              <Upload className="h-3.5 w-3.5" />
              {t('import')}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="export" className="space-y-3 pt-3">
            <p className="text-label text-muted-foreground">{t('exportDesc')}</p>
            <div className="space-y-1.5">
              <Label className="text-body">{t('formatLabel')}</Label>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={exportFormat === 'json' ? 'default' : 'outline'}
                  onClick={() => setExportFormat('json')}
                >
                  <FileJson className="mr-1.5 h-3.5 w-3.5" />
                  {t('exportJson')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={exportFormat === 'env' ? 'default' : 'outline'}
                  onClick={() => setExportFormat('env')}
                >
                  <FileText className="mr-1.5 h-3.5 w-3.5" />
                  {t('exportEnv')}
                </Button>
              </div>
            </div>
            <Button onClick={exportMut} className="w-full">
              <Download className="mr-2 h-4 w-4" />
              {t('exportBtn')}
            </Button>
          </TabsContent>

          <TabsContent value="import" className="space-y-3 pt-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="importText" className="text-body">
                  JSON
                </Label>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className="text-label"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="mr-1 h-3 w-3" />
                  {t('importFile')}
                </Button>
                <Input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) handleFile(f)
                  }}
                />
              </div>
              <Textarea
                id="importText"
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                rows={10}
                placeholder={t('importPlaceholder')}
                className="flex w-full rounded-md border border-line-container bg-background px-3 py-2 font-mono text-label shadow-elevation-sm placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
              />
            </div>
            {parsed ? (
              <div className="rounded-md border border-dashed bg-muted/30 p-2 text-label">
                <p className="text-muted-foreground">
                  {t('importConfirmDesc', {
                    providers: parsed.providers.length,
                    models: parsed.providers.reduce((acc, p) => acc + p.models.length, 0),
                  })}
                </p>
                <p className="mt-1 text-muted-foreground">
                  version: {parsed.version} · exported: {parsed.exportedAt}
                </p>
              </div>
            ) : null}
          </TabsContent>
        </Tabs>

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
          {tab === 'import' ? (
            <>
              <Button
                type="button"
                variant="tertiary"
                onClick={handleParse}
                disabled={isPending || !importText.trim()}
                className="shrink-0"
              >
                <span className="whitespace-nowrap">{t('parseJson')}</span>
              </Button>
              <Button
                type="button"
                onClick={() => parsed && importMut.mutate(parsed)}
                disabled={isPending || !parsed}
                className="shrink-0"
              >
                {isPending ? (
                  <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5 shrink-0" />
                ) : null}
                <span className="whitespace-nowrap">{t('importSubmit')}</span>
              </Button>
            </>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
