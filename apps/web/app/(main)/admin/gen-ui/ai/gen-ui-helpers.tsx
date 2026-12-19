// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Gen-UI AI 页共享常量与小标签(2026-12-19 页面治理：自 page.tsx 拆出)
'use client'

import * as React from 'react'
import { copyTextToClipboard } from '@/lib/clipboard'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import type { PageSpecSource } from '@/gen-ui/spec/store'

export const MagicIcon = semanticIconComponent('aiMagic')

/** AI 页能产出的来源；rollback 只发生在管理台，不在本页 */
export type PublishSource = Exclude<PageSpecSource, 'rollback'>

export interface PublishProvenance {
  source: PublishSource
  model: string | null
  instruction: string | null
}

export const PROVENANCE_LABEL: Record<PublishSource, string> = {
  manual: '手动发布',
  'ai-generate': 'AI 生成',
  'ai-revise': 'AI 修订',
}

export const SAMPLE_REQUIREMENT = [
  '做一个系统参数管理页（表 sys_config，主键 config_id）。',
  '列表列：config_key（代码字体）、config_value（超长截断）、config_type（badge）、remark。',
  '顶部按 config_type 做 tabs 筛选（client）：string / number / boolean / json。',
  '表单字段：config_key（必填）、config_value（必填，textarea）、config_type（select：string/number/boolean/json）、remark（textarea，占两列）。',
  '允许新建、编辑、删除；删除需要二次确认。',
].join('\n')

export const AREA_CLASS =
  'w-full resize-y rounded-md border border-line-container bg-transparent p-3 font-mono text-xs leading-relaxed shadow-elevation-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus'

/** 从 spec 的 list 能力反推来源表；只有 gen.<AdminTable>.list 才能回读 gen_table 详情 */
export function generatedTableFromSpec(spec: { list: { capability: string } }): string | null {
  const match = /^gen\.([a-z][a-z0-9_]{0,62})\.list$/.exec(spec.list.capability)
  return match?.[1] ?? null
}

export function FieldLabel({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <div className="mb-1 flex items-baseline gap-2">
      <span className="text-label font-medium">{children}</span>
      {hint && <span className="text-size-caption text-muted-foreground">{hint}</span>}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 写剪贴板并生成结果提示；浏览器禁止写入时给出降级提示 */
export async function copyTextFeedback(text: string, okText: string): Promise<string> {
  const ok = await copyTextToClipboard(text)
  return ok ? okText : '复制失败（浏览器不允许写剪贴板），请手动全选复制下方预览。'
}
