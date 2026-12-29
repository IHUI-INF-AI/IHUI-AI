// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/** 加密备份操作按钮排（2026-12-21）：导出 / 导入文件 / 测连通 / 上传 / 从远端还原。 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { CloudUpload, Download, Upload } from 'lucide-react'
import { Input, Button } from '@ihui/ui-react'

export function BackupActionButtons({
  busy,
  onExport,
  onTest,
  onUpload,
  onDownload,
  onFile,
}: {
  busy: boolean
  onExport: () => void
  onTest: () => void
  onUpload: () => void
  onDownload: () => void
  onFile: (file: File) => void
}) {
  const t = useTranslations('admin.relayBackupForm')
  const fileRef = React.useRef<HTMLInputElement>(null)
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" disabled={busy} onClick={onExport}>
        <Download className="h-4 w-4" aria-hidden />
        {t('exportBackup')}
      </Button>
      <Button size="sm" variant="outline" disabled={busy} onClick={() => fileRef.current?.click()}>
        <Upload className="h-4 w-4" aria-hidden />
        {t('importFile')}
      </Button>
      <Input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onFile(file)
          e.target.value = ''
        }}
      />
      <Button size="sm" variant="outline" disabled={busy} onClick={onTest}>
        {t('test')}
      </Button>
      <Button size="sm" variant="outline" disabled={busy} onClick={onUpload}>
        <CloudUpload className="h-4 w-4" aria-hidden />
        {t('upload')}
      </Button>
      <Button size="sm" variant="outline" disabled={busy} onClick={onDownload}>
        {t('download')}
      </Button>
    </div>
  )
}
