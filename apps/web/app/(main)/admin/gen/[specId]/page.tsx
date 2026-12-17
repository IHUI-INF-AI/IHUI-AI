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

import { useParams } from 'next/navigation'
import { AlertTriangle, ShieldAlert } from 'lucide-react'
import { usePageSpec } from '@/gen-ui/spec/use-page-spec'
import { useSpecDrift } from '@/gen-ui/spec/use-spec-drift'
import type { CrudSpec } from '@/gen-ui/spec/schema'
import { specPagePath } from '@/gen-ui/spec/links'
import { GenericCrudPage } from '@/gen-ui/renderer/GenericCrudPage'
import { cn } from '@/lib/utils'
import { AdminPageContainer } from '@/components/common/AdminPageContainer'

// output:'export' 的 generateStaticParams 放在同段 layout.tsx(服务端):
// 本文件是客户端组件,同一文件里再导出它会被 Next 直接判错。

const SOURCE_LABEL: Record<string, string> = {
  config: '已发布版本',
  draft: '草稿版本',
  fallback: '内置默认页',
}

export default function GeneratedSpecPage() {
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
      <div className="mx-auto w-full max-w-7xl space-y-3 px-4 py-6">
        <div className="font-[weight:inherit] flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-muted-foreground">
          <a className="underline" href="/admin/gen-ui">
            生成式 UI 管理台
          </a>
          {state.spec !== null && <span>来源：{SOURCE_LABEL[state.source] ?? state.source}</span>}
          {state.errors.length > 0 && (
            <span className="text-destructive">读取/校验错误 {state.errors.length} 条</span>
          )}
        </div>

        {state.loading ? (
          <div className="font-[weight:inherit] rounded-lg border border-dashed border-stroke-field px-4 py-12 text-center text-body text-muted-foreground">
            正在读取页面配置…
          </div>
        ) : state.spec === null ? (
          <div className="space-y-2 rounded-lg border border-dashed border-stroke-field px-4 py-10 text-center">
            <p className="font-[weight:inherit] text-body text-muted-foreground">
              这个页面还没有发布版本。
            </p>
            <p className="font-[weight:inherit] text-label text-muted-foreground">
              在管理台里生成并存草稿 → 预览确认 → 发布后，这个地址即可访问。
            </p>
            {state.errors.length > 0 && (
              <p className="font-[weight:inherit] text-label text-destructive">
                {state.errors.slice(0, 3).join('；')}
              </p>
            )}
            <a
              className="font-[weight:inherit] inline-block text-label underline"
              href="/admin/gen-ui"
            >
              去管理台
            </a>
          </div>
        ) : (
          <>
            {drift.report && drift.report.status !== 'ok' ? (
              <div
                data-testid="gen-page-drift-guard"
                data-blocking={driftBlocking ? 'true' : 'false'}
                className={cn(
                  'font-[weight:inherit] flex items-start gap-3 rounded-lg border border-stroke-default px-4 py-3 text-body',
                  driftBlocking
                    ? 'border-stroke-danger bg-red-50 text-red-700'
                    : 'border-stroke-warning bg-amber-50 text-amber-700',
                )}
              >
                {driftBlocking ? (
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <div className="min-w-0 space-y-1">
                  <p className="font-medium">
                    {driftBlocking ? '表结构阻断：已暂时禁用写操作' : '表结构有非阻断警告'}
                    <span className="ml-2 font-normal opacity-80">共 {driftIssueCount} 项</span>
                  </p>
                  {driftMessage && (
                    <p className="font-[weight:inherit] text-label leading-5 opacity-90">
                      {driftMessage}
                    </p>
                  )}
                  <p className="font-[weight:inherit] text-label leading-5 opacity-80">
                    {driftBlocking
                      ? '列表仍可查看；修复前不会显示新建/编辑/删除入口，避免写入必然失败的字段。'
                      : '页面仍可正常使用；建议同步页面配置后再发布。'}{' '}
                    <a className="underline" href="/admin/gen-ui/drift">
                      查看表结构巡检 →
                    </a>
                  </p>
                </div>
              </div>
            ) : null}

            <GenericCrudPage spec={spec} specId={specId} writeDisabled={driftBlocking} />
          </>
        )}

        {specId && (
          <details className="text-size-caption text-muted-foreground">
            <summary className="cursor-pointer select-none">技术信息（给开发看）</summary>
            <div className="mt-1 space-y-1">
              <p>
                页面配置编号：<code className="font-mono">{specId}</code>
              </p>
              <p>
                页面地址：<code className="font-mono">{specPagePath(specId)}</code>
              </p>
            </div>
          </details>
        )}
      </div>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
