// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'

import { Button } from '@ihui/ui-react'
import { useCopyFeedback } from '@/hooks/use-copy-feedback'

/**
 * 安装命令展示与复制块（CLI 与 macOS 一行命令安装共用）。
 * 复制反馈与旧浏览器降级统一走 useCopyFeedback，避免各页面重复实现。
 */
export function InstallCommandBlock({
  command,
  copyLabel,
  copiedLabel,
  hint,
}: {
  command: string
  copyLabel: string
  copiedLabel: string
  hint?: React.ReactNode
}) {
  const tFooter = useTranslations('footer')
  const { copied, copy } = useCopyFeedback()
  const [copyFailed, setCopyFailed] = React.useState(false)

  const handleCopy = async () => {
    setCopyFailed(false)
    const ok = await copy(command)
    if (!ok) setCopyFailed(true)
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 overflow-x-auto rounded-md bg-muted px-3 py-2 font-mono text-body whitespace-nowrap text-foreground">
          {command}
        </code>
        <Button variant="outline" size="sm" onClick={() => void handleCopy()}>
          {copied ? copiedLabel : copyLabel}
        </Button>
      </div>
      {copyFailed && (
        <p role="status" className="text-label text-amber-600 dark:text-amber-400">
          {tFooter('copyFailed')}
        </p>
      )}
      {hint && <div className="text-label leading-relaxed text-muted-foreground">{hint}</div>}
    </div>
  )
}