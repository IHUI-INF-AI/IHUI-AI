// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
/**
 * 已发布 spec 的稳定页面：/admin/gen/<specId>
 *
 * 只读生产 key（admin_page_spec.<id>），不读草稿；草稿预览走 /admin/gen-ui/preview?preview=draft。
 * 这是「一个后台页 = 一个 spec + 一个 URL」里的那个 URL：
 * 新增一张表时不需要新建 page.tsx，发布 spec 后这个地址就能打开。
 */

'use client'

import * as React from 'react'
import { useParams } from 'next/navigation'
import { usePageSpec } from '@/gen-ui/spec/use-page-spec'
import { specPagePath } from '@/gen-ui/spec/links'
import { GenericCrudPage } from '@/gen-ui/renderer/GenericCrudPage'

const SOURCE_LABEL: Record<string, string> = {
  config: '已发布版本',
  draft: '草稿版本',
  fallback: '无代码 fallback',
}

export default function GeneratedSpecPage() {
  const params = useParams<{ specId: string | string[] }>()
  const raw = params?.specId
  const specId = Array.isArray(raw) ? (raw[0] ?? '') : (raw ?? '')
  const state = usePageSpec(specId, null)

  return (
    <div className="mx-auto w-full max-w-7xl space-y-3 px-4 py-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <a className="underline" href="/admin/gen-ui">
          ← 生成式 UI 管理台
        </a>
        <span>
          spec：<code className="font-mono">{specId || '（空）'}</code>
        </span>
        {state.spec !== null && <span>来源：{SOURCE_LABEL[state.source] ?? state.source}</span>}
        {state.errors.length > 0 && (
          <span className="text-destructive">读取/校验错误 {state.errors.length} 条</span>
        )}
      </div>

      {state.loading ? (
        <div className="rounded-lg border border-dashed border-stroke-field px-4 py-12 text-center text-sm text-muted-foreground">
          正在读取已发布的 spec…
        </div>
      ) : state.spec === null ? (
        <div className="space-y-2 rounded-lg border border-dashed border-stroke-field px-4 py-10 text-center">
          <p className="text-sm text-muted-foreground">
            <code className="font-mono">{specId}</code> 还没有发布版本。
          </p>
          <p className="text-xs text-muted-foreground">
            在管理台里生成并存草稿 → 预览确认 → 发布后，这个地址即可访问。
          </p>
          {state.errors.length > 0 && (
            <p className="text-xs text-destructive">{state.errors.slice(0, 3).join('；')}</p>
          )}
          <a className="inline-block text-xs underline" href="/admin/gen-ui">
            去管理台
          </a>
        </div>
      ) : (
        <GenericCrudPage spec={state.spec} />
      )}

      {specId && (
        <p className="text-[11px] text-muted-foreground">
          固定地址：<code className="font-mono">{specPagePath(specId)}</code>
        </p>
      )}
    </div>
  )
}
