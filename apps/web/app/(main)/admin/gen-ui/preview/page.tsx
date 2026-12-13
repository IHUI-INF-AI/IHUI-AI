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
import { usePageSpec } from '@/gen-ui/spec/use-page-spec'
import { GenericCrudPage } from '@/gen-ui/renderer/GenericCrudPage'
import { ChevronLeft } from 'lucide-react'
import { PageShell } from '@/components/common'

const SOURCE_LABEL: Record<string, string> = {
  fallback: '代码 fallback',
  config: '配置库（生产）',
  draft: '配置库（草稿）',
}

export default function GenUiPreviewPage() {
  const [specId, setSpecId] = React.useState('')

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setSpecId(params.get('spec') ?? '')
  }, [])

  const state = usePageSpec(specId, null)

  return (
    <PageShell
      adminSurface
      padded={false}
      back={false}
      className="mx-auto w-full max-w-7xl space-y-3 px-4 py-6"
    >
      <div className="font-[weight:inherit] flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-muted-foreground">
        <a className="underline" href="/admin/gen-ui">
          <ChevronLeft aria-hidden="true" className="inline size-3.5 align-[-2px]" />
          <span>返回管理台</span>
        </a>
        <span>
          spec：<code className="font-mono">{specId || '（未指定）'}</code>
        </span>
        {specId && <span>来源：{SOURCE_LABEL[state.source] ?? state.source}</span>}
        {state.loading && <span>读取中…</span>}
        {state.errors.length > 0 && (
          <span className="text-destructive">读取/校验错误 {state.errors.length} 条</span>
        )}
      </div>

      {!specId ? (
        <div className="font-[weight:inherit] rounded-lg border border-dashed border-stroke-field px-4 py-12 text-center text-body text-muted-foreground">
          缺少 <code className="font-mono">?spec=</code> 参数
        </div>
      ) : state.loading ? (
        <div className="font-[weight:inherit] rounded-lg border border-dashed border-stroke-field px-4 py-12 text-center text-body text-muted-foreground">
          正在读取 spec…
        </div>
      ) : (
        <GenericCrudPage spec={state.spec} />
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
