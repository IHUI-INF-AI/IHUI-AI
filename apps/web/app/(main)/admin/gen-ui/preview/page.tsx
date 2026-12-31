// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 通用 spec 预览页：/admin/gen-ui/preview?spec=<specId>[&preview=draft]
 *
 * 管理台「预览草稿」跳这里；与已删除的 /admin/configs-spec 不同，这个页面对任何 specId 都成立，
 * 不再把演示页写死成 admin.configs。
 */

'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePageSpec } from '@/gen-ui/spec/use-page-spec'
import { GenericCrudPage } from '@/gen-ui/renderer/GenericCrudPage'
import { ChevronLeft } from 'lucide-react'
import { PageShell } from '@/components/common'
import { useTranslations } from 'next-intl'

type TFn = (key: string, values?: Record<string, string | number>) => string

const SOURCE_KEYS: Record<string, string> = {
  fallback: 'sourceFallback',
  config: 'sourceConfig',
  draft: 'sourceDraft',
}

export default function GenUiPreviewPage() {
  const t = useTranslations('admin.genUiPreview') as unknown as TFn
  const [specId, setSpecId] = React.useState('')

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setSpecId(params.get('spec') ?? '')
  }, [])

  const state = usePageSpec(specId, null)

  return (
    <PageShell adminSurface padded={false} back={false} className="w-full space-y-sm">
      <div className="font-[weight:inherit] flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-muted-foreground">
        <Link className="inline-flex items-center gap-1 underline" href="/admin/gen-ui">
          <ChevronLeft aria-hidden="true" className="size-3.5" />
          {t('back')}
        </Link>
        <span>
          {t('specLabel')}<code className="font-mono">{specId || t('unspecified')}</code>
        </span>
        {specId && (
          <span>
            {t('sourcePrefix')}
            {SOURCE_KEYS[state.source] ? t(SOURCE_KEYS[state.source]!) : state.source}
          </span>
        )}
        {state.loading && <span>{t('loadingShort')}</span>}
        {state.errors.length > 0 && (
          <span className="text-destructive">{t('errors', { count: state.errors.length })}</span>
        )}
      </div>

      {!specId ? (
        <div className="font-[weight:inherit] rounded-lg bg-muted-soft px-4 py-12 text-center text-body text-muted-foreground">
          {t('missingPrefix')} <code className="font-mono">?spec=</code> {t('missingSuffix')}
        </div>
      ) : state.loading ? (
        <div className="font-[weight:inherit] rounded-lg bg-muted-soft px-4 py-12 text-center text-body text-muted-foreground">
          {t('loadingSpec')}
        </div>
      ) : (
        <GenericCrudPage spec={state.spec} />
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠