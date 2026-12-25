// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * SamplingParamsCard — 设置页「AI 回答偏好」卡片(2026-09-14 自聊天输入区迁入统一设置页)
 *
 * 2026-12-22 李总拍板与聊天「回答风格」面板对齐:
 * - 普通用户只看到:回答风格(六张风格卡片) + 固定要求 + 知识库增强;
 * - 四个数值参数(温度/候选词范围/候选词数量/最大输出长度)仅管理员/开发者可见,
 *   折叠在「高级参数」区,判据唯一源 = @ihui/shared/ui/sampling-params-spec。
 *
 * 编辑 sampling-params store 的全局默认(defaults):
 * - 读:useSamplingParamsStore(s => s.defaults)
 * - 写:setParam(null, key, value) —— conversationId 为空即写全局默认,对所有会话生效
 * - 重置:resetDefaults()
 * 下发链路不变:send-message / send-answer 发送时 getSamplingParams(conversationId)。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Palette, RotateCcw } from 'lucide-react'
import { ChevronDown } from '@/components/icons/lucide-safe'

import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Label,
  Switch,
  Textarea,
} from '@ihui/ui-react'
import { SAMPLING_DEVELOPER_KEYS, SAMPLING_LIMITS } from '@ihui/shared/ui/sampling-params-spec'

import { cn } from '@/lib/utils'
import { PersonalityPresetPicker } from '@/components/chat/personality-preset-picker'
import { SamplingNumberFields } from './sampling-params-fields'
import { useAuthStore } from '@/stores/auth'
import { useSamplingParamsStore, type SamplingParamKey } from '@/stores/sampling-params'

/** 设置页「AI 回答偏好」卡片 */
export function SamplingParamsCard() {
  const t = useTranslations('settings.sampling')
  const isAdmin = useAuthStore((s) => (s.user?.roleId ?? 0) >= 1)
  const defaults = useSamplingParamsStore((s) => s.defaults)
  const setParam = useSamplingParamsStore((s) => s.setParam)
  const resetDefaults = useSamplingParamsStore((s) => s.resetDefaults)
  const [advancedOpen, setAdvancedOpen] = React.useState(false)

  const set = React.useCallback(
    (key: SamplingParamKey) => (value: boolean | number | string | undefined) =>
      setParam(null, key, value),
    [setParam],
  )
  const systemPrompt = defaults.systemPrompt ?? ''
  const developerCount = React.useMemo(
    () =>
      isAdmin ? SAMPLING_DEVELOPER_KEYS.filter((key) => defaults[key] !== undefined).length : 0,
    [defaults, isAdmin],
  )

  return (
    <Card data-testid="sampling-params-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Palette className="h-4 w-4" aria-hidden="true" />
          {t('title')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="font-[weight:inherit] text-label leading-snug text-muted-foreground">
          {t('desc')}
        </p>

        <div className="space-y-1.5">
          <p className="text-label font-medium">{t('styleSection')}</p>
          <PersonalityPresetPicker
            value={systemPrompt}
            onChange={set('systemPrompt')}
            ariaLabel={t('styleSection')}
            testIdPrefix="settings-sampling-preset"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="settings-system-prompt" className="text-label font-medium">
              {t('systemPrompt')}
            </Label>
            <span className="text-size-caption tabular-nums text-muted-foreground">
              {systemPrompt.length}/{SAMPLING_LIMITS.systemPromptMax}
            </span>
          </div>
          <Textarea
            id="settings-system-prompt"
            data-testid="settings-system-prompt"
            value={systemPrompt}
            maxLength={SAMPLING_LIMITS.systemPromptMax}
            placeholder={t('systemPromptPlaceholder')}
            onChange={(e) => set('systemPrompt')(e.target.value)}
            rows={3}
            className="font-[weight:inherit] w-full resize-y rounded-md border border-line-container bg-transparent px-2.5 py-2 text-label leading-relaxed placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
          />
          <p className="text-size-caption leading-snug text-muted-foreground">
            {t('systemPromptHint')}
          </p>
        </div>

        {/* P1 #26:知识库默认注入开关。checked = knowledgeContext !== false */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <Label htmlFor="settings-knowledge-context" className="text-label font-medium">
              {t('knowledgeContext')}
            </Label>
            <p className="text-size-caption leading-snug text-muted-foreground">
              {t('knowledgeContextHint')}
            </p>
          </div>
          <Switch
            id="settings-knowledge-context"
            data-testid="settings-knowledge-context"
            checked={defaults.knowledgeContext !== false}
            onCheckedChange={(checked) => set('knowledgeContext')(checked)}
          />
        </div>

        {/* 高级参数:仅管理员/开发者可见,默认折叠 */}
        {isAdmin ? (
          <div>
            <Button
              variant="bare"
              type="button"
              aria-expanded={advancedOpen}
              data-testid="settings-sampling-advanced-toggle"
              onClick={() => setAdvancedOpen((v) => !v)}
              className="flex w-full items-center justify-between gap-2 rounded-md py-1 text-left focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
            >
              <span className="flex items-center gap-1.5 text-label font-medium">
                {t('advancedSection')}
                {developerCount > 0 ? (
                  <span className="rounded-md bg-muted px-1.5 py-0.5 text-size-caption font-normal text-muted-foreground">
                    {t('advancedBadge', { count: developerCount })}
                  </span>
                ) : null}
              </span>
              <ChevronDown
                className={cn(
                  'h-4 w-4 shrink-0 text-muted-foreground transition-transform',
                  advancedOpen && 'rotate-180',
                )}
                aria-hidden="true"
              />
            </Button>
            {advancedOpen ? (
              <div className="mt-3 space-y-3" data-testid="settings-sampling-advanced-fields">
                <p className="text-size-caption leading-snug text-muted-foreground">
                  {t('advancedSectionHint')}
                </p>
                <SamplingNumberFields
                  namespace="settings.sampling"
                  params={defaults}
                  set={set}
                  numberInputClassName="font-[weight:inherit] h-8 w-28 text-label"
                />
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="flex justify-end">
          <Button
            variant="ghost"
            size="sm"
            data-testid="sampling-reset-all"
            onClick={() => resetDefaults()}
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            {t('resetAll')}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export default SamplingParamsCard
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
