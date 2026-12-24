// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@ihui/ui-react'
import { Check, Copy, Download } from 'lucide-react'
import type { GenResult } from '@ihui/api-client'
import { useCopyFeedback } from '@/hooks/use-copy-feedback'
import { downloadBlob } from '@/lib/download'

interface GenResultViewerProps {
  result: GenResult
}

export function GenResultViewer({ result }: GenResultViewerProps) {
  const tAdmin = useTranslations('adminTool')
  const tCommon = useTranslations('common')
  const { copied, copy: copyText } = useCopyFeedback()
  const [activePath, setActivePath] = React.useState(result.files[0]?.path ?? '')

  React.useEffect(() => {
    setActivePath(result.files[0]?.path ?? '')
  }, [result])

  const active = result.files.find((f) => f.path === activePath) ?? result.files[0]

  async function copy() {
    if (!active) return
    await copyText(active.content)
  }

  function download() {
    if (!active) return
    downloadBlob(
      new Blob([active.content], { type: 'text/plain;charset=utf-8' }),
      active.path.split('/').pop() ?? 'generated.txt',
    )
  }

  if (!active) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>{tAdmin('genResultTitle')}</CardTitle>
        <CardDescription>
          {tAdmin('genResultSummary', { count: result.files.length, module: result.moduleName })}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {result.files.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {result.files.map((f) => (
              <Button
                key={f.path}
                type="button"
                size="sm"
                variant={f.path === activePath ? 'default' : 'outline'}
                onClick={() => setActivePath(f.path)}
              >
                {f.path}
              </Button>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={copy}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? tCommon('copied') : tCommon('copy')}</span>
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={download}>
            <Download className="h-4 w-4" />
            <span>{tAdmin('download')}</span>
          </Button>
        </div>
        <div className="overflow-hidden rounded-md bg-muted/50">
          <div className="bg-muted/80 px-3 py-1 text-label text-muted-foreground">
            {active.path}
          </div>
          <pre className="max-h-[480px] overflow-auto p-3 text-label leading-relaxed">
            <code>{active.content}</code>
          </pre>
        </div>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠