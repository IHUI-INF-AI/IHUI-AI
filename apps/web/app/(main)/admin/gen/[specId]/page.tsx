// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 已发布 spec 的稳定页面：/admin/gen/<specId>
 *
 * 只读生产 key（admin_page_spec.<id>），不读草稿；草稿预览走 /admin/gen-ui/preview?preview=draft。
 * 这是「一个后台页 = 一个 spec + 一个 URL」里的那个 URL：
 * 新增一张表时不需要新建 page.tsx，发布 spec 后这个地址就能打开。
 */

'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { AlertTriangle, ShieldAlert } from 'lucide-react'
import { usePageSpec } from '@/gen-ui/spec/use-page-spec'
import { useSpecDrift } from '@/gen-ui/spec/use-spec-drift'
import type { CrudSpec } from '@/gen-ui/spec/schema'
import { specPagePath } from '@/gen-ui/spec/links'
import { GenericCrudPage } from '@/gen-ui/renderer/GenericCrudPage'
import { cn } from '@/lib/utils'
import { AdminPageContainer } from '@/components/common'

// output:'export' 的 generateStaticParams 放在同段 layout.tsx(服务端):
// 本文件是客户端组件,同一文件里再导出它会被 Next 直接判错。

export default function GeneratedSpecPage() {
  const t = useTranslations('admin.generatedSpecPage')
  const SOURCE_LABEL: Record<string, string> = {
    config: t('sourceConfig'),
    draft: t('sourceDraft'),
    fallback: t('sourceFallback'),
  }
  const params = useParams<{ specId: string | string[] }>()
  const raw = params?.specId
  const specId = Array.isArray(raw) ? (raw[0] ?? '') : (raw ?? '')
  const state = usePageSpec(specId, null)
  const spec = state.spec as CrudSpec | null
  const drift = useSpecDrift(spec)
  const driftBlocking = drift.report?.blocking === true
  const driftIssueCount = drift.report
    ? drift.report.errors.length + drift.report.warnings.length
    : 0
  const driftMessage = drift.report?.errors[0] ?? drift.report?.warnings[0] ?? null

  return (
    <AdminPageContainer padded={false}>
      <div className="w-full space-y-sm">
        <div className="font-[weight:inherit] flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-muted-foreground">
          <Link className="underline" href="/admin/gen-ui">
            {t('genUiAdmin')}
          </Link>
          {state.spec !== null && <span>{t('sourceLabel', { source: SOURCE_LABEL[state.source] ?? state.source })}</span>}
          {state.errors.length > 0 && (
            <span className="text-destructive">{t('readErrors', { count: state.errors.length })}</span>
          )}
        </div>

        {state.loading ? (
          <div className="font-[weight:inherit] rounded-lg px-4 py-12 text-center text-body text-muted-foreground">
            {t('loadingConfig')}
          </div>
        ) : state.spec === null ? (
          <div className="space-y-2 rounded-lg px-4 py-10 text-center">
            <p className="font-[weight:inherit] text-body text-muted-foreground">
              {t('noPublished')}
            </p>
            <p className="font-[weight:inherit] text-label text-muted-foreground">
              {t('noPublishedDesc')}
            </p>
            {state.errors.length > 0 && (
              <p className="font-[weight:inherit] text-label text-destructive">
                {state.errors.slice(0, 3).join('；')}
              </p>
            )}
            <Link
              className="font-[weight:inherit] inline-block text-label underline"
              href="/admin/gen-ui"
            >
              {t('goAdmin')}
            </Link>
          </div>
        ) : (
          <>
            {drift.report && drift.report.status !== 'ok' ? (
              <div
                data-testid="gen-page-drift-guard"
                data-blocking={driftBlocking ? 'true' : 'false'}
                className={cn(
                  'font-[weight:inherit] flex items-start gap-3 rounded-lg border border-line-container px-4 py-3 text-body',
                  driftBlocking
                    ? 'border-line-danger bg-red-50 text-red-700'
                    : 'bg-amber-50 text-amber-700',
                )}
              >
                {driftBlocking ? (
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <div className="min-w-0 space-y-1">
                  <p className="font-medium">
                    {driftBlocking ? t('driftBlocked') : t('driftWarning')}
                    <span className="ml-2 font-normal opacity-80">{t('issueCount', { count: driftIssueCount })}</span>
                  </p>
                  {driftMessage && (
                    <p className="font-[weight:inherit] text-label leading-5 opacity-90">
                      {driftMessage}
                    </p>
                  )}
                  <p className="font-[weight:inherit] text-label leading-5 opacity-80">
                    {driftBlocking
                      ? t('blockedDesc')
                      : t('warningDesc')}{' '}
                    <Link className="underline" href="/admin/gen-ui/drift">
                      {t('viewDrift')}
                    </Link>
                  </p>
                </div>
              </div>
            ) : null}

            <GenericCrudPage spec={spec} specId={specId} writeDisabled={driftBlocking} />
          </>
        )}

        {specId && (
          <details className="text-size-caption text-muted-foreground">
            <summary className="cursor-pointer select-none">{t('techInfo')}</summary>
            <div className="mt-1 space-y-1">
              <p>
                {t('pageConfigId')}<code className="font-mono">{specId}</code>
              </p>
              <p>
                {t('pageUrl')}<code className="font-mono">{specPagePath(specId)}</code>
              </p>
            </div>
          </details>
        )}
      </div>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠