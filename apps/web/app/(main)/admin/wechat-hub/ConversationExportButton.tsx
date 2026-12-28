// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useMutation } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { Loading, Button, NativeSelect } from '@ihui/ui-react'
import type { WechatExportFormat } from '@ihui/types'
import { downloadBlob } from '@/lib/download'
import { useTranslations } from 'next-intl'
import { wechatHubApi } from './wechat-hub-api'

type TFn = (key: string, values?: Record<string, string | number>) => string

const FORMATS: Array<{ value: WechatExportFormat; labelKey?: string; label?: string }> = [
  { value: 'jsonl', label: 'JSONL' },
  { value: 'csv', label: 'CSV' },
  { value: 'html', labelKey: 'htmlSingle' },
  { value: 'markdown', label: 'Markdown' },
  { value: 'xlsx', label: 'Excel' },
  { value: 'chatlab', label: 'ChatLab JSON' },
  { value: 'sql', label: 'PostgreSQL SQL' },
]

/** xlsx 返回 base64，其余是 UTF-8 文本；两种都落成 Blob 再下载。 */
function downloadExport(
  filename: string,
  content: string,
  mimeType: string,
  encoding?: string,
): void {
  let blob: Blob
  if (encoding === 'base64') {
    const binary = atob(content)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
    blob = new Blob([bytes], { type: mimeType })
  } else {
    blob = new Blob([content], { type: mimeType })
  }
  downloadBlob(blob, filename, { revokeDelayMs: 0 })
}

export default function ConversationExportButton({
  accountId,
  conversationId,
}: {
  accountId: string
  conversationId: string | null
}) {
  const t = useTranslations('admin.wechatConversationExport') as unknown as TFn
  const [notice, setNotice] = React.useState<string | null>(null)
  const [format, setFormat] = React.useState<WechatExportFormat>('jsonl')
  const exportMutation = useMutation({
    mutationFn: (selectedFormat: WechatExportFormat) =>
      wechatHubApi.exportMessages(accountId, {
        format: selectedFormat,
        conversationId: conversationId ?? undefined,
        limit: 5_000,
      }),
    onSuccess: (result) => {
      downloadExport(result.filename, result.content, result.mimeType, result.encoding)
      setNotice(t('exported', { count: result.count }))
      setTimeout(() => setNotice(null), 4_000)
    },
    onError: (error) => {
      setNotice(toFriendlyOr(error, t('exportFailed')))
      setTimeout(() => setNotice(null), 4_000)
    },
  })

  return (
    <div className="flex items-center gap-2">
      <NativeSelect
        value={format}
        onChange={(event) => setFormat(event.target.value as WechatExportFormat)}
        aria-label={t('formatAria')}
        className="font-[weight:inherit] h-8 rounded-md border border-line-container bg-transparent px-2 text-label outline-none focus:border-line-focus"
      >
        {FORMATS.map((item) => (
          <option key={item.value} value={item.value}>
            {item.labelKey ? t(item.labelKey) : item.label}
          </option>
        ))}
      </NativeSelect>
      <Button
        size="sm"
        variant="outline"
        onClick={() => exportMutation.mutate(format)}
        disabled={exportMutation.isPending}
      >
        {exportMutation.isPending ? (
          <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
        ) : (
          <Download className="mr-1 h-3.5 w-3.5" />
        )}
        {t('exportBtn')}
      </Button>
      {notice ? (
        <span className="font-[weight:inherit] text-label text-muted-foreground">{notice}</span>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠