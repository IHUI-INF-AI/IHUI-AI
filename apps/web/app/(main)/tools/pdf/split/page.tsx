// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { FileText, X } from 'lucide-react'
import { Loading, Button, Input, Label } from '@ihui/ui-react'
import { processPdfSplit } from '@ihui/api-client'
import {
  ToolHeader,
  UploadArea,
  ProgressBar,
  DownloadLink,
  ProcessingFailedAlert,
  uploadPdfFile,
  usePdfProcess,
} from '../_components/shared'

export default function PdfSplitPage() {
  const t = useTranslations('toolsPdfSplitPage')
  const [file, setFile] = React.useState<File | null>(null)
  const [ranges, setRanges] = React.useState('1-3,5,7-10')
  const { loading, progress, result, error, run } = usePdfProcess('拆分结果.pdf')

  const handleSubmit = () => {
    if (!file) return
    void run(async () => {
      const fileId = await uploadPdfFile(file)
      return processPdfSplit({ fileId, ranges })
    })
  }

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-3xl space-y-4">
      <ToolHeader title={t('title')} description={t('description')} />
      {!file ? (
        <UploadArea
          accept="application/pdf"
          onFiles={(fs) => setFile(fs[0] ?? null)}
          label={t('uploadLabel')}
        />
      ) : (
        <div className="flex items-center gap-3 rounded-lg bg-card p-3 text-body">
          <FileText className="h-4 w-4 shrink-0 text-primary" />
          <span className="flex-1 truncate">{file.name}</span>
          <span className="text-label text-muted-foreground">
            {(file.size / 1024).toFixed(1)} KB
          </span>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setFile(null)}
            aria-label={t('removeFile')}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="ranges">{t('rangesLabel')}</Label>
        <Input
          id="ranges"
          value={ranges}
          onChange={(e) => setRanges(e.target.value)}
          placeholder="1-3,5,7-10"
        />
      </div>
      <div className="flex items-center gap-3">
        <Button onClick={handleSubmit} disabled={loading || !file}>
          {loading && <Loading iconOnly size="md" className="h-4 w-4" />}
          {loading ? t('submitting') : t('submit')}
        </Button>
      </div>
      {(loading || progress > 0) && <ProgressBar value={progress} />}
      {error && <ProcessingFailedAlert description={error} />}
      {result && (
        <div className="space-y-1 rounded-lg bg-card p-3">
          <p className="text-body text-muted-foreground">{t('resultHint')}</p>
          <DownloadLink url={result.url} filename={result.filename} />
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
