// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import {
  CloseButton,
  Input,
  Label,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
  Textarea,
} from '@ihui/ui-react'
import type { Node } from '@xyflow/react'
import type { StepNodeData, WorkflowStep } from './types'

interface Props {
  node: Node<StepNodeData> | null
  onUpdate: (nodeId: string, step: WorkflowStep) => void
  onClose: () => void
}

const SKILL_OPTIONS = [
  { value: 'text-summary', label: '文本总结' },
  { value: 'text-translate', label: '文本翻译' },
  { value: 'text-explain', label: '文本解释' },
  { value: 'text-code', label: '代码生成' },
  { value: 'text-polish', label: '文本润色' },
  { value: 'wechat-article', label: '公众号文章' },
  { value: 'koubo-script', label: '口播脚本' },
]

export function PropertiesPanel({ node, onUpdate, onClose }: Props) {
  const t = useTranslations('workflows')

  if (!node) {
    return (
      <div className="w-[min(16rem,44%)] min-w-0 shrink-0 bg-card">
        <div className="bg-muted/40 px-3 py-2 text-label font-semibold uppercase text-muted-foreground">
          {t('editor.properties')}
        </div>
        <div className="p-3 text-center text-label text-muted-foreground">
          {t('editor.selectNode')}
        </div>
      </div>
    )
  }

  const data = node.data
  const step = data.step
  const isTrigger = data.stepType === 'trigger'

  const update = (patch: Partial<WorkflowStep>) => {
    onUpdate(node.id, { ...step, ...patch })
  }

  // 注入变更
  const setStr = (key: keyof WorkflowStep, value: string) => {
    if (key === 'duration' || key === 'count') {
      const num = Number(value)
      update({ [key]: Number.isNaN(num) ? 0 : num })
    } else {
      update({ [key]: value })
    }
  }

  return (
    <div className="w-[min(16rem,44%)] min-w-0 shrink-0 bg-card">
      <div className="flex items-center justify-between bg-muted/40 px-3 py-2">
        <span className="text-label font-semibold uppercase text-muted-foreground">
          {t('editor.properties')}
        </span>
        <CloseButton aria-label="关闭" onClick={onClose} />
      </div>
      <div className="space-y-3 p-3">
        {/* 名称(所有非 trigger 节点) */}
        {!isTrigger && (
          <div className="space-y-1">
            <Label htmlFor="prop-name">{t('editor.name')}</Label>
            <Input
              id="prop-name"
              value={step.name}
              onChange={(e) => update({ name: e.target.value })}
              className="h-8 text-label"
            />
          </div>
        )}

        {/* 输入(echo / llm) */}
        {(data.stepType === 'echo' || data.stepType === 'llm') && (
          <div className="space-y-1">
            <Label htmlFor="prop-input">{t('editor.input')}</Label>
            <Textarea
              id="prop-input"
              value={step.input ?? ''}
              onChange={(e) => setStr('input', e.target.value)}
              rows={3}
              className="flex w-full rounded-md border border-line-container bg-transparent px-2 py-1.5 text-label shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
            />
          </div>
        )}

        {/* 技能选择(skill 类型) */}
        {data.stepType === 'skill' && (
          <>
            <div className="space-y-1">
              <Label>{t('editor.skill')}</Label>
              <Select
                value={step.skill ?? 'text-summary'}
                onValueChange={(v) => setStr('skill', v)}
              >
                <SelectTrigger className="h-8 text-label">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SKILL_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="prop-input">{t('editor.input')}</Label>
              <Textarea
                id="prop-input"
                value={step.input ?? ''}
                onChange={(e) => setStr('input', e.target.value)}
                rows={3}
                className="flex w-full rounded-md border border-line-container bg-transparent px-2 py-1.5 text-label shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
              />
            </div>
          </>
        )}

        {/* 条件(condition 类型) */}
        {data.stepType === 'condition' && (
          <div className="space-y-1">
            <Label htmlFor="prop-condition">{t('editor.condition')}</Label>
            <Input
              id="prop-condition"
              value={step.condition ?? ''}
              onChange={(e) => setStr('condition', e.target.value)}
              className="h-8 text-label font-mono"
              placeholder='例如: status == "success"'
            />
            <p className="text-size-badge text-muted-foreground">
              支持: true / false / field==value
            </p>
          </div>
        )}

        {/* 延迟时长 */}
        {data.stepType === 'delay' && (
          <div className="space-y-1">
            <Label htmlFor="prop-duration">{t('editor.duration')} (ms)</Label>
            <Input
              id="prop-duration"
              type="number"
              min={0}
              step={100}
              value={step.duration ?? 1000}
              onChange={(e) => setStr('duration', e.target.value)}
              className="h-8 text-label"
            />
          </div>
        )}

        {/* 循环次数 */}
        {data.stepType === 'loop' && (
          <div className="space-y-1">
            <Label htmlFor="prop-count">{t('editor.count')}</Label>
            <Input
              id="prop-count"
              type="number"
              min={1}
              max={100}
              value={step.count ?? 3}
              onChange={(e) => setStr('count', e.target.value)}
              className="h-8 text-label"
            />
          </div>
        )}

        {/* 继续失败配置 */}
        {!isTrigger && (
          <div className="flex items-center gap-2">
            <input
              id="prop-continue"
              type="checkbox"
              checked={step.continueOnFail ?? false}
              onChange={(e) => update({ continueOnFail: e.target.checked })}
              className="h-3.5 w-3.5 rounded-md border-line-container focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
            />
            <Label htmlFor="prop-continue" className="text-label">
              {t('editor.continueOnFail')}
            </Label>
          </div>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
