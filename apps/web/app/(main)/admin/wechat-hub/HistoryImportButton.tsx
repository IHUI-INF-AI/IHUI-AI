// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 历史消息导入按钮：吃 IHUI 导出的 JSONL/JSON/CSV，按 platformMessageId 去重。
 * 只写本地库，不触发出站 webhook / 自动回复。
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Upload } from 'lucide-react'
import { Input, Loading, Button } from '@ihui/ui-react'
import type { WechatImportMessageRow } from '@ihui/types'
import { useTranslations } from 'next-intl'
import { wechatHubApi } from './wechat-hub-api'
import { parseHistoryRows } from './history-import-format'

const MAX_FILE_BYTES = 20 * 1024 * 1024

type TFn = (key: string, values?: Record<string, string | number>) => string

export default function HistoryImportButton({ accountId }: { accountId: string }) {
  const t = useTranslations('admin.wechatHistoryImport') as unknown as TFn
  const inputRef = React.useRef<HTMLInputElement>(null)
  const queryClient = useQueryClient()
  const [notice, setNotice] = React.useState<string | null>(null)
  const importMutation = useMutation({
    mutationFn: (rows: WechatImportMessageRow[]) =>
      wechatHubApi.importMessages(accountId, { messages: rows }),
    onSuccess: async (result) => {
      const firstError = result.errors[0]
      setNotice(
        `${t('importedSummary', {
          imported: result.imported,
          skipped: result.skipped,
          conversations: result.conversations,
        })}${
          firstError
            ? t('importedErrors', {
                count: result.errors.length,
                index: firstError.index + 1,
                reason: firstError.reason,
              })
            : ''
        }`,
      )
      await queryClient.invalidateQueries({
        queryKey: ['wechat-hub', 'conversations', accountId],
      })
      await queryClient.invalidateQueries({ queryKey: ['wechat-hub', 'messages', accountId] })
      setTimeout(() => setNotice(null), 8_000)
    },
    onError: (error) => {
      setNotice(toFriendlyOr(error, t('importFailed')))
      setTimeout(() => setNotice(null), 8_000)
    },
  })

  async function onFile(file: File): Promise<void> {
    if (file.size > MAX_FILE_BYTES) {
      setNotice(t('tooLarge'))
      return
    }
    try {
      importMutation.mutate(parseHistoryRows(await file.text(), t))
    } catch (error) {
      setNotice(toFriendlyOr(error, t('parseFailed')))
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Input
        ref={inputRef}
        type="file"
        accept=".json,.jsonl,.csv,application/json,text/csv"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void onFile(file)
        }}
      />
      <Button
        size="sm"
        variant="outline"
        disabled={importMutation.isPending}
        onClick={() => inputRef.current?.click()}
      >
        {importMutation.isPending ? (
          <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
        ) : (
          <Upload className="mr-1 h-3.5 w-3.5" />
        )}
        {t('button')}
      </Button>
      {notice ? (
        <span className="font-[weight:inherit] text-label text-muted-foreground">{notice}</span>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
