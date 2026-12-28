// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Award, Download, Printer } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Loading, Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/date-utils'
import { STATUS_STYLE } from './helpers'
import type { Certificate } from './types'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface Props {
  list: Certificate[]
  isLoading: boolean
  error: Error | null
  downloadingId: string | null
  printingId: string | null
  statusText: Record<number, string>
  onDownload: (cert: Certificate) => void
  onPrint: (cert: Certificate) => void
  onRetry?: () => void
}

export function CertificateList({
  list,
  isLoading,
  error,
  downloadingId,
  printingId,
  statusText,
  onDownload,
  onPrint,
  onRetry,
}: Props) {
  const t = useTranslations('certificate')
  const tc = useTranslations('common')

  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('download.loading')}
      </div>
    )
  }
  if (error) {
    return (
      <ErrorState
        message={toUserFriendlyMessage(error) || tc('loadFailed')}
        onRetry={onRetry}
        retryLabel={tc('retry')}
      />
    )
  }
  if (list.length === 0) {
    return <Empty icon={Award} title={t('download.noCertificates')} />
  }
  return (
    <div className="space-y-4">
      {list.map((cert) => {
        const isDownloading = downloadingId === cert.id
        const isPrinting = printingId === cert.id
        const isRevoked = cert.status === 2
        return (
          <Card key={cert.id} className="transition-colors hover:bg-accent">
            <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
                  <Award className="h-5 w-5 text-primary" />
                </div>
                <div className="space-y-1">
                  <CardTitle className="text-base">{cert.name}</CardTitle>
                  <p className="text-label text-muted-foreground">
                    {t('download.certNo')}：{cert.certificateNo ?? '-'}
                  </p>
                </div>
              </div>
              <Badge
                variant="outline"
                className={cn(
                  'h-auto border-transparent hover:bg-transparent',
                  cn(
                    'inline-flex shrink-0 rounded-md px-2 py-0.5 text-label font-medium',
                    STATUS_STYLE[cert.status] ?? STATUS_STYLE[1],
                  ),
                )}
              >
                {statusText[cert.status] ?? t('download.statusValid')}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5 text-body">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">{t('download.issueTime')}</span>
                  <span className="font-medium">
                    {cert.issuedAt ? formatDate(cert.issuedAt) : '-'}
                  </span>
                </div>
                {cert.templateName && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{t('download.template')}</span>
                    <span className="font-medium">{cert.templateName}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onPrint(cert)}
                  disabled={isPrinting || isRevoked}
                >
                  {isPrinting ? (
                    <Loading iconOnly size="md" className="h-4 w-4" />
                  ) : (
                    <Printer className="h-4 w-4" />
                  )}
                  {t('download.printPdf')}
                </Button>
                <Button
                  size="sm"
                  onClick={() => onDownload(cert)}
                  disabled={isDownloading || isRevoked}
                >
                  {isDownloading ? (
                    <Loading iconOnly size="md" className="h-4 w-4" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  {t('download.download')}
                </Button>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
