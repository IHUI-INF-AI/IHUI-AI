// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 回答风格面板(2026-12-22 李总拍板重构，前身为「采样参数」面板 P1-7)
 *
 * 为什么改:
 * - 普通用户根本用不上 temperature / top_p / top_k / max_tokens 四个数值旋钮,
 *   一枚无文字的滑杆图标按钮又常被误认成「系统设置」;
 * - 拆成「人人可用的回答风格」+「仅管理员/开发者可见的高级参数」:
 *   · 回答风格 = 六张风格卡片(预填 systemPrompt) + 补充要求(可改) + 知识库增强开关;
 *   · 高级参数 = 原四个数值参数,仅 roleId≥1 可见,默认折叠在面板底部;
 *   · 入口从模型弹层底部的图标钮挪到「+」菜单的「回答风格」设置行(图标 + 文字 + 当前风格),
 *     与权限 / Agent 设置行同一形态。
 *
 * 数据流不变:
 * - 读:useSamplingParamsStore(resolve = 全局默认 + 会话覆盖)
 * - 写:setParam(conversationId, key, value) —— 有会话写会话覆盖,无会话写全局默认
 * - 下发:send-message / send-answer 发送时 getSamplingParams(conversationId)
 *   → api-client streamChat(temperature/topP/topK/maxTokens + extraBody.systemPrompt)
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Check, Palette, RotateCcw } from 'lucide-react'
import { ChevronDown } from '@/components/icons/lucide-safe'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Label,
  Switch,
  Textarea,
} from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import {
  SAMPLING_DEVELOPER_KEYS,
  SAMPLING_LIMITS,
  SAMPLING_NUMBER_INPUT_HEIGHT_PX,
  SAMPLING_NUMBER_INPUT_WIDTH_PX,
} from '@ihui/shared/ui/sampling-params-spec'
import { SamplingNumberFields } from '@/components/settings/sampling-params-fields'
import {
  PersonalityPresetPicker,
  activePersonalityPreset,
  usePersonalityPresetCopy,
} from '@/components/chat/personality-preset-picker'
import {
  COMPOSER_MENU_ROW_CHEVRON_CLASS,
  COMPOSER_MENU_ROW_CLASS,
  COMPOSER_MENU_ROW_ICON_CLASS,
  COMPOSER_MENU_ROW_VALUE_CLASS,
} from '@/lib/composer-menu-row'
import { useAuthStore } from '@/stores/auth'
import { usePaneChatStore } from '@/stores/chat-pane-context'
import {
  resolveSamplingParams,
  useSamplingParamsStore,
  type SamplingParamKey,
  type SamplingParams,
} from '@/stores/sampling-params'

/** 管理员/开发者才看得到的高级参数(普通用户界面完全不出现) */
function useDeveloperParamCount(params: SamplingParams, isAdmin: boolean): number {
  return React.useMemo(
    () => (isAdmin ? SAMPLING_DEVELOPER_KEYS.filter((key) => params[key] !== undefined).length : 0),
    [isAdmin, params],
  )
}

/** 回答风格面板(受控) */
export function SamplingParamsPanel({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('chat.sampling')
  const isAdmin = useAuthStore((s) => (s.user?.roleId ?? 0) >= 1)
  const chatStore = usePaneChatStore()
  const conversationId = chatStore((s) => s.conversationId)
  const defaults = useSamplingParamsStore((s) => s.defaults)
  const byConversation = useSamplingParamsStore((s) => s.byConversation)
  const setParam = useSamplingParamsStore((s) => s.setParam)
  const promoteToDefaults = useSamplingParamsStore((s) => s.promoteToDefaults)
  const clearConversation = useSamplingParamsStore((s) => s.clearConversation)
  const resetDefaults = useSamplingParamsStore((s) => s.resetDefaults)

  const params = React.useMemo(
    () => resolveSamplingParams(defaults, byConversation, conversationId),
    [byConversation, conversationId, defaults],
  )
  const set = React.useCallback(
    (key: SamplingParamKey) => (value: boolean | number | string | undefined) =>
      setParam(conversationId, key, value),
    [conversationId, setParam],
  )

  const [advancedOpen, setAdvancedOpen] = React.useState(false)
  const systemPrompt = params.systemPrompt ?? ''
  const developerCount = useDeveloperParamCount(params, isAdmin)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" data-testid="sampling-params-panel">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Palette className="h-4 w-4" aria-hidden="true" />
            {t('title')}
          </DialogTitle>
          <DialogDescription>{t('desc')}</DialogDescription>
        </DialogHeader>

        {/* 生效范围说明:会话级覆盖 vs 全局默认 */}
        <div className="flex items-start justify-between gap-2 rounded-md bg-muted px-2.5 py-2">
          <p className="text-size-caption leading-snug text-muted-foreground">
            {conversationId ? t('scopeSession') : t('scopeDefault')}
          </p>
          {conversationId && (
            <Button size="auto"
              variant="bare"
              type="button"
              data-testid="sampling-promote-defaults"
              onClick={() => promoteToDefaults(conversationId)}
              className="px-0 py-0 gap-0 justify-start shrink-0 text-size-caption font-medium text-primary hover:underline"
            >
              {t('promoteToDefaults')}
            </Button>
          )}
        </div>

        <div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
          <div className="space-y-1.5">
            <p className="text-label font-medium">{t('styleSection')}</p>
            <PersonalityPresetPicker
              value={systemPrompt}
              onChange={set('systemPrompt')}
              ariaLabel={t('styleSection')}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="sampling-system-prompt" className="text-label font-medium">
                {t('systemPrompt')}
              </Label>
              <span className="text-size-caption tabular-nums text-muted-foreground">
                {systemPrompt.length}/{SAMPLING_LIMITS.systemPromptMax}
              </span>
            </div>
            <Textarea
              id="sampling-system-prompt"
              data-testid="sampling-system-prompt"
              value={systemPrompt}
              maxLength={SAMPLING_LIMITS.systemPromptMax}
              placeholder={t('systemPromptPlaceholder')}
              onChange={(e) => set('systemPrompt')(e.target.value)}
              rows={3}
              className={cn(
                'w-full resize-y rounded-md border border-line-container bg-transparent px-2.5 py-2 text-label leading-relaxed',
                'placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
              )}
            />
            <p className="text-size-caption leading-snug text-muted-foreground">
              {t('systemPromptHint')}
            </p>
          </div>

          {/* 知识库增强:checked = knowledgeContext !== false(undefined/true 均为默认开) */}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <Label htmlFor="sampling-knowledge-context" className="text-label font-medium">
                {t('knowledgeContext')}
              </Label>
              <p className="text-size-caption leading-snug text-muted-foreground">
                {t('knowledgeContextHint')}
              </p>
            </div>
            <Switch
              id="sampling-knowledge-context"
              data-testid="sampling-knowledge-context"
              checked={params.knowledgeContext !== false}
              onCheckedChange={(checked) => set('knowledgeContext')(checked)}
            />
          </div>

          {/* 高级参数:仅管理员/开发者可见,默认折叠,避免普通用户被专业参数吓到 */}
          {isAdmin ? (
            <div>
              <Button
                variant="bare"
                type="button"
                aria-expanded={advancedOpen}
                data-testid="sampling-advanced-toggle"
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
                <div className="mt-3 space-y-3" data-testid="sampling-advanced-fields">
                  <p className="text-size-caption leading-snug text-muted-foreground">
                    {t('advancedSectionHint')}
                  </p>
                  <SamplingNumberFields
                    namespace="chat.sampling"
                    params={params}
                    set={set}
                    numberInputClassName="text-label"
                    numberInputStyle={{
                      width: SAMPLING_NUMBER_INPUT_WIDTH_PX,
                      height: SAMPLING_NUMBER_INPUT_HEIGHT_PX,
                    }}
                  />
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            data-testid="sampling-reset-all"
            onClick={() => {
              if (conversationId) clearConversation(conversationId)
              else resetDefaults()
            }}
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            {t('resetAll')}
          </Button>
          <Button size="sm" data-testid="sampling-done" onClick={() => onOpenChange(false)}>
            <Check className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            {t('done')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/**
 * 「+」菜单第一层的「回答风格」设置行(与权限 / Agent / 工具 / 任务中心同一形态)。
 * 只负责开面板;面板由宿主挂在菜单之外,避免菜单关闭时随之卸载。
 */
export function AnswerStyleRow({
  disabled = false,
  onOpen,
}: {
  disabled?: boolean
  onOpen: () => void
}) {
  const t = useTranslations('chat.sampling')
  const presetCopy = usePersonalityPresetCopy()
  const chatStore = usePaneChatStore()
  const conversationId = chatStore((s) => s.conversationId)
  const defaults = useSamplingParamsStore((s) => s.defaults)
  const byConversation = useSamplingParamsStore((s) => s.byConversation)

  const params = React.useMemo(
    () => resolveSamplingParams(defaults, byConversation, conversationId),
    [byConversation, conversationId, defaults],
  )
  const systemPrompt = params.systemPrompt ?? ''
  const activePreset = activePersonalityPreset(systemPrompt, presetCopy)
  // 只有「回答风格」相关项(systemPrompt / 知识库增强)才算自定义;推理强度属于另一条轴,不算
  const isCustomized = systemPrompt.trim().length > 0 || params.knowledgeContext === false
  const summary = activePreset
    ? presetCopy[activePreset].label
    : systemPrompt
      ? t('triggerValueCustom')
      : t('triggerValueDefault')

  return (
    <Button
      variant="bare"
      size="auto"
      type="button"
      data-testid="sampling-params-trigger"
      data-active={isCustomized ? 'true' : 'false'}
      aria-haspopup="dialog"
      aria-label={`${t('trigger')} · ${summary}`}
      disabled={disabled}
      onClick={onOpen}
      className={COMPOSER_MENU_ROW_CLASS}
    >
      <Palette className={COMPOSER_MENU_ROW_ICON_CLASS} aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{t('trigger')}</span>
      <span
        className={cn(COMPOSER_MENU_ROW_VALUE_CLASS, isCustomized && 'font-medium text-primary')}
      >
        {summary}
      </span>
      <ChevronDown className={COMPOSER_MENU_ROW_CHEVRON_CLASS} aria-hidden />
    </Button>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
