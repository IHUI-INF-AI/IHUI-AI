// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Eye, Loader2, Play } from 'lucide-react'
import { toast } from '@/components/common'
import { Tooltip } from '@/components/feedback'

import {
  Button,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'

import { McpResultPreview } from './mcp-result-preview'
import { type McpToolParameter, McpToolParameterForm } from './mcp-tool-parameter-form'
import { McpViewFailure } from './mcp-view-failure'

export interface McpPromptArgument {
  name: string
  description?: string
  required?: boolean
}

export interface McpPrompt {
  name: string
  description?: string
  arguments?: McpPromptArgument[]
  template?: string
}

function promptToFormParams(prompt: McpPrompt): McpToolParameter[] {
  return (prompt.arguments ?? []).map((arg) => ({
    name: arg.name,
    type: 'string' as const,
    description: arg.description,
    required: arg.required,
  }))
}

export function McpPromptManager() {
  const t = useTranslations('mcp')
  const [previewPrompt, setPreviewPrompt] = React.useState<McpPrompt | null>(null)
  const [executePrompt, setExecutePrompt] = React.useState<McpPrompt | null>(null)

  const { data: prompts, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['mcp', 'prompts'],
    queryFn: async () => {
      const res = await fetchApi<McpPrompt[]>('/api/ai/mcp/prompts')
      if (!res.success) throw new Error(res.error)
      return res.data
    },
  })

  const execMutation = useMutation({
    mutationFn: async (input: { name: string; args: Record<string, unknown> }) => {
      const res = await fetchApi<unknown>(
        `/api/ai/mcp/prompts/${encodeURIComponent(input.name)}/execute`,
        {
          method: 'POST',
          body: JSON.stringify(input.args),
        },
      )
      if (!res.success) throw new Error(res.error)
      return res.data
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const openExecute = (prompt: McpPrompt) => {
    execMutation.reset()
    setExecutePrompt(prompt)
  }

  const handleExecute = (values: Record<string, unknown>) => {
    if (!executePrompt) return
    execMutation.mutate({ name: executePrompt.name, args: values })
  }

  return (
    <div className="space-y-4">
      <h2 className="section-title">{t('promptTitle')}</h2>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : isError ? (
        <div className="rounded-lg border border-stroke-default bg-card p-6 text-center">
          <p className="text-body text-destructive">
            {error instanceof Error && error.message ? error.message : t('loadFailed')}
          </p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => void refetch()}>
            {t('retry')}
          </Button>
        </div>
      ) : !prompts || prompts.length === 0 ? (
        <div className="rounded-lg border border-dashed border-stroke-default p-12 text-center text-body text-muted-foreground">
          {t('noPrompts')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
          {prompts.map((prompt) => (
            <Card key={prompt.name}>
              <CardContent className="min-[640px]:p-3 p-3">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-mono text-body font-medium">{prompt.name}</span>
                  <div className="flex gap-1">
                    <Tooltip content={t('preview')}>
                      <Button variant="ghost" size="icon" aria-label={t('preview')} onClick={() => setPreviewPrompt(prompt)}>
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                    </Tooltip>
                    <Tooltip content={t('executePrompt')}>
                      <Button variant="ghost" size="icon" aria-label={t('executePrompt')} onClick={() => openExecute(prompt)}>
                        <Play className="h-3.5 w-3.5" />
                      </Button>
                    </Tooltip>
                  </div>
                </div>
                {prompt.description && (
                  <p className="mb-2 text-label text-muted-foreground">{prompt.description}</p>
                )}
                {prompt.arguments && prompt.arguments.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {prompt.arguments.map((arg) => (
                      <span
                        key={arg.name}
                        className="rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground"
                      >
                        {arg.name}
                        {arg.required ? '*' : ''}
                      </span>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!previewPrompt} onOpenChange={(o) => !o && setPreviewPrompt(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{previewPrompt?.name}</DialogTitle>
          </DialogHeader>
          {previewPrompt?.description && (
            <p className="text-body text-muted-foreground">{previewPrompt.description}</p>
          )}
          {previewPrompt?.arguments && previewPrompt.arguments.length > 0 && (
            <div className="space-y-1">
              <span className="text-label font-medium text-muted-foreground">
                {t('parameters')}
              </span>
              {previewPrompt.arguments.map((arg) => (
                <div key={arg.name} className="text-label">
                  <span className="font-mono">{arg.name}</span>
                  {arg.required && <span className="text-destructive">*</span>}
                  {arg.description && (
                    <span className="text-muted-foreground"> — {arg.description}</span>
                  )}
                </div>
              ))}
            </div>
          )}
          {previewPrompt?.template && (
            <pre className="max-h-[300px] overflow-auto rounded-md border border-stroke-default bg-muted/30 p-3 text-label whitespace-pre-wrap">
              {previewPrompt.template}
            </pre>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!executePrompt} onOpenChange={(o) => !o && setExecutePrompt(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t('executePrompt')} — {executePrompt?.name}
            </DialogTitle>
          </DialogHeader>
          {executePrompt && (
            <div className="space-y-4">
              <McpToolParameterForm
                schema={promptToFormParams(executePrompt)}
                onSubmit={handleExecute}
                onCancel={() => setExecutePrompt(null)}
                submitting={execMutation.isPending}
              />
              {execMutation.isPending && (
                <div className="flex items-center justify-center gap-2 text-body text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t('executing')}
                </div>
              )}
              {execMutation.isSuccess && (
                <div className="space-y-1.5">
                  <span className="text-label font-medium text-muted-foreground">
                    {t('result')}
                  </span>
                  <McpResultPreview result={execMutation.data} />
                </div>
              )}
              {execMutation.isError && (
                // D92 残余位点:prompt 执行失败改走同一张 15 类分类表面板
                // (此前只把 error.message 塞进一行红字,分类与恢复动作全缺)。
                // 恢复动作 = 用同一份入参重新发起执行。
                <McpViewFailure
                  error={execMutation.error}
                  context={executePrompt.name}
                  reloading={execMutation.isPending}
                  onReload={() => {
                    const input = execMutation.variables
                    if (input) execMutation.mutate(input)
                  }}
                />
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
