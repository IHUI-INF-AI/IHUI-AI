// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { Loader2, ShieldCheck, ShieldX } from 'lucide-react'

import { Button, Card, CardContent, Input } from '@ihui/ui-react'
import { PageShell } from '@/components/common'
import { apiOrThrow } from '@/lib/api'
import { canUseBrowserBack } from '@/lib/browser-back'
import {
  CERT_NOT_FOUND_RESULT,
  createCertVerifyT,
  toCertResult,
  type WebCertRow,
} from '@/lib/rn-pilot/cert-verify-view-model'

interface CertVerifyResponse {
  certificate: WebCertRow | null
}

type CertResult = ReturnType<typeof toCertResult> | typeof CERT_NOT_FOUND_RESULT

/** 证书验证页（Web 原生版，2026-12-20 收口）。 */
export default function CertVerifyPageClient() {
  const t = useTranslations('certVerify')
  const router = useRouter()

  const [certNo, setCertNo] = React.useState('')
  const [result, setResult] = React.useState<CertResult | null>(null)
  const [loading, setLoading] = React.useState(false)
  const tShared = React.useMemo(() => createCertVerifyT(t), [t])

  const onVerify = React.useCallback(async (value: string) => {
    const no = value.trim()
    if (!no) return
    setLoading(true)
    try {
      const data = await apiOrThrow<CertVerifyResponse>(
        `/certificates/verify?no=${encodeURIComponent(no)}`,
      )
      setResult(data.certificate ? toCertResult(data.certificate) : CERT_NOT_FOUND_RESULT)
    } catch {
      setResult(CERT_NOT_FOUND_RESULT)
    } finally {
      setLoading(false)
    }
  }, [])

  const goBack = React.useCallback(() => {
    if (canUseBrowserBack()) router.back()
    else router.push('/')
  }, [router])

  return (
    <PageShell backFallbackHref="/" className="mx-auto w-full max-w-2xl space-y-5">
      <header className="space-y-1">
        <p className="text-label font-medium uppercase tracking-wide text-muted-foreground">
          IHUI AI
        </p>
        <h1 className="text-display font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-body text-muted-foreground">{t('subtitle')}</p>
      </header>

      <Card>
        <CardContent className="space-y-4 p-4 min-[640px]:p-5">
          <div className="space-y-2">
            <label htmlFor="cert-no" className="text-label font-medium text-muted-foreground">
              {t('certNoLabel')}
            </label>
            <Input
              id="cert-no"
              value={certNo}
              onChange={(e) => setCertNo(e.target.value)}
              placeholder={t('certNoPlaceholder')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void onVerify(certNo)
              }}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button disabled={loading || !certNo.trim()} onClick={() => void onVerify(certNo)}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {t('verifyBtn')}
            </Button>
            <Button variant="outline" onClick={goBack}>
              {tShared('common.back')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {result ? (
        result.valid ? (
          <Card>
            <CardContent className="space-y-4 p-4 min-[640px]:p-5">
              <div className="flex items-center gap-2 text-success">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                <span className="text-title font-semibold">{t('verified')}</span>
              </div>
              <dl className="divide-y divide-line-divider">
                {[
                  { label: t('certTitle'), value: result.title },
                  { label: t('certNo'), value: result.certNo },
                  { label: t('holderName'), value: result.holder || '—' },
                  { label: t('issueDate'), value: result.issuedAt || '—' },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                  >
                    <dt className="text-body text-muted-foreground">{row.label}</dt>
                    <dd className="text-body font-medium">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="space-y-2 p-4 min-[640px]:p-5">
              <div className="flex items-center gap-2 text-destructive">
                <ShieldX className="h-5 w-5" aria-hidden="true" />
                <span className="text-title font-semibold">{t('notFound')}</span>
              </div>
              <p className="text-body text-muted-foreground">{t('notFoundHint')}</p>
            </CardContent>
          </Card>
        )
      ) : null}
    </PageShell>
  )
}
