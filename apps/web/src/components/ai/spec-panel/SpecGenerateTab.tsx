// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Spec 模式面板:智能生成标签页(2026-07-23 超越创新)
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { MarkdownViewer } from '@/components/media/MarkdownViewer'
import type { SpecPanelApi } from './useSpecPanel'
import { Button, Textarea, NativeSelect } from '@ihui/ui-react'
const MagicIcon = semanticIconComponent('aiMagic')

export function SpecGenerateTab({ p }: { p: SpecPanelApi }) {
  const { t } = p
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <MagicIcon className="h-3 w-3 text-muted-foreground" />
        <Tooltip content={t('requirementFormat')}>
          <NativeSelect
            value={p.requirementFormat}
            onChange={(e) =>
              p.setRequirementFormat(e.target.value as 'text' | 'markdown' | 'image_description')
            }
            className="h-7 rounded-md border border-stroke-default bg-background px-1 text-label text-foreground focus:outline-none"
          >
            <option value="text">纯文本</option>
            <option value="markdown">markdown</option>
            <option value="image_description">截图描述</option>
          </NativeSelect>
        </Tooltip>
        <Button
          size="xs"
          type="button"
          onClick={p.handleGenerateFromRequirement}
          disabled={p.genLoading || !p.requirementInput.trim()}
          className={cn(
            'shrink-0 gap-1 whitespace-nowrap shadow-none [&_svg]:size-3',
            'bg-cta text-cta-foreground hover:bg-cta/90',
            (p.genLoading || !p.requirementInput.trim()) && 'cursor-not-allowed opacity-60',
          )}
        >
          {p.genLoading ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <MagicIcon className="h-3 w-3" />
          )}
          <span>{p.genLoading ? '生成中' : '生成 spec 草稿'}</span>
        </Button>
      </div>
      <Textarea
        value={p.requirementInput}
        onChange={(e) => p.setRequirementInput(e.target.value)}
        placeholder={
          p.requirementFormat === 'image_description'
            ? '描述截图内容(如:登录页有用户名/密码输入框 + 登录按钮 + 找回密码链接)'
            : '需求描述(支持 markdown,LLM 生成 5 章节 spec 草稿)'
        }
        rows={6}
        className="w-full rounded-md border border-stroke-default bg-background p-2 text-label text-foreground placeholder:text-muted-foreground focus:border-stroke-focus focus:outline-none"
      />
      {p.genResult?.spec ? (
        <div className="max-h-[45vh] overflow-auto rounded-md border border-stroke-default bg-background p-3">
          {p.genResult.sections.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1">
              {p.genResult.sections.map((s, i) => (
                <span
                  key={i}
                  className="rounded bg-muted/60 px-1.5 py-0.5 text-size-badge text-muted-foreground"
                >
                  {s.title}
                </span>
              ))}
            </div>
          )}
          <MarkdownViewer content={p.genResult.spec} />
        </div>
      ) : (
        <p className="text-label text-muted-foreground p-2">
          填写需求后点击「生成 spec 草稿」,LLM 生成包含 概述 / 模块结构 / API 契约 / 数据模型 /
          测试用例 的 5 章节 spec
        </p>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
