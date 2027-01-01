// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
// 2026-09-09 0-6 组件拆分:顶部 Agent 任务输入区从 agent-pane.tsx 抽出
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loading, Button, Textarea, NativeSelect } from '@ihui/ui-react'
import { Play } from 'lucide-react'
import { fetchChatModelCatalog } from '@/lib/models-api'

interface AgentInputAreaProps {
  goal: string
  onGoalChange: (value: string) => void
  model: string
  onModelChange: (value: string) => void
  /** goal 模式硬性指标(每行一条);空 = 不启用独立校验闸门 */
  criteria: string
  onCriteriaChange: (value: string) => void
  isRunning: boolean
  canRun: boolean
  onRun: () => void
}

export function AgentInputArea({
  goal,
  onGoalChange,
  model,
  onModelChange,
  criteria,
  onCriteriaChange,
  isRunning,
  canRun,
  onRun,
}: AgentInputAreaProps) {
  const t = useTranslations('ide')
  // 只展示真实探测健康的目录(与主聊天选择器同源),不再拼静态 FALLBACK 模型。
  const [modelOptions, setModelOptions] = React.useState<Array<{ value: string; label: string }>>([])
  React.useEffect(() => {
    let cancelled = false
    fetchChatModelCatalog()
      .then((catalog) => {
        if (cancelled) return
        setModelOptions(
          catalog.ok
            ? catalog.models.map((m) => ({ value: m.id, label: m.name || m.id }))
            : [],
        )
      })
      .catch(() => {
        if (!cancelled) setModelOptions([])
      })
    return () => {
      cancelled = true
    }
  }, [])
  return (
    <div className="shrink-0 space-y-2 bg-card p-2">
      <Textarea
        data-testid="agent-pane-goal-input"
        value={goal}
        onChange={(e) => onGoalChange(e.target.value)}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault()
            onRun()
          }
        }}
        placeholder={t('agentPane.placeholder')}
        rows={3}
        disabled={isRunning}
        aria-label={t('agentPane.placeholder')}
        className="w-full resize-none rounded-md border border-line-container bg-background px-2 py-1.5 text-label text-foreground placeholder:text-muted-foreground/60 focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus disabled:opacity-60"
      />
      {/*
        goal 模式的硬性指标必须**执行前**声明(AGENTS.md §8 第 1 步),否则独立校验闸门
        没有对照物可判。这里只负责把它喂给 hard_criteria,判定权在 ai-service 的闸门。
      */}
      <label className="block space-y-1">
        <span className="text-size-badge font-medium text-muted-foreground">
          {t('agentPane.criteriaLabel')}
        </span>
        <Textarea
          data-testid="agent-pane-criteria-input"
          value={criteria}
          onChange={(e) => onCriteriaChange(e.target.value)}
          rows={2}
          disabled={isRunning}
          placeholder={t('agentPane.criteriaPlaceholder')}
          aria-label={t('agentPane.criteriaLabel')}
          className="w-full resize-none rounded-md border border-line-container bg-background px-2 py-1.5 text-label text-foreground placeholder:text-muted-foreground/60 focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus disabled:opacity-60"
        />
      </label>
      <div className="flex items-center gap-1.5">
        <NativeSelect
          value={model}
          onChange={(e) => onModelChange(e.target.value)}
          disabled={isRunning}
          aria-label={t('agentPane.modelSelect')}
          className="h-7 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus disabled:opacity-60"
        >
          <option value="">{t('agentPane.modelDefault')}</option>
          {modelOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </NativeSelect>
        <div className="flex-1" />
        <Button
          type="button"
          onClick={onRun}
          disabled={!canRun}
          className="disabled:cursor-not-allowed disabled:opacity-40"
          size="xs"
          data-testid="agent-pane-run-btn"
        >
          {isRunning ? (
            <Loading iconOnly size="md" className="h-3 w-3" />
          ) : (
            <Play className="h-3 w-3" aria-hidden />
          )}
          <span>{t('agentPane.execute')}</span>
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠