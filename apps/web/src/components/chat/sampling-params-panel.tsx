// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * SamplingParamsPanel — 高级参数面板(P1-7,2026-09-13 立)
 *
 * 对齐 CodeX / Qoder / Trae / WorkBuddy 的「模型高级参数」入口:
 * 此前 IHUI-AI 输入区只有模型选择器,温度/top_p/top_k/max_tokens 与自定义 system prompt
 * 无任何可见入口(api-client 早已支持这些字段,但前端不传 → 参数永远是模型默认)。
 *
 * 组成:
 * - 触发器:滑块图标按钮(与左侧 / @ 截图按钮同尺寸风格),已自定义时高亮 + 左上角小圆点
 * - 弹层(Dialog):四组采样参数数字输入 + 自定义 system prompt 文本域
 * - 每个参数独立「清除」按钮(回到模型默认),底部「全部重置 / 完成」
 *
 * 数据流:
 * - 读:useSamplingParamsStore(resolve = 全局默认 + 会话覆盖)
 * - 写:setParam(conversationId, key, value) —— 有会话写会话覆盖,无会话写全局默认
 * - 下发:send-message / send-answer 在发送时调 getSamplingParams(conversationId)
 *   → api-client streamChat(temperature/topP/topK/maxTokens + extraBody.systemPrompt)
 *   → apps/api chatStreamSchema → ai-service LLMCompleteRequest → LLM 网关
 *
 * 范围语义(「按会话生效」):
 * - 当前会话已建 → 改动只影响本会话(byConversation[conversationId])
 * - 未建会话(新会话首条消息前) → 改动落到全局默认
 * - 底部「设为所有会话默认」把当前会话参数提升为全局默认
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Check, RotateCcw, SlidersHorizontal } from 'lucide-react'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  NativeSelect,
} from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { SamplingParamsFields } from '@/components/settings/sampling-params-fields'
import {
  SAMPLING_NUMBER_INPUT_HEIGHT_PX,
  SAMPLING_NUMBER_INPUT_WIDTH_PX,
} from '@ihui/shared/ui/sampling-params-spec'
import {
  PERSONALITY_PRESETS,
  type PersonalityPresetId,
} from '@/components/chat/personality-presets'
import { usePaneChatStore } from '@/stores/chat-pane-context'
import {
  resolveSamplingParams,
  useSamplingParamsStore,
  type SamplingParamKey,
} from '@/stores/sampling-params'

/** 高级参数面板(受控) */
export function SamplingParamsPanel({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('chat.sampling')
  const tPresets = useTranslations('chat.personalityPresets')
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

  const systemPrompt = params.systemPrompt ?? ''

  // V2 #29:当前 systemPrompt 精确匹配哪个预设的 prompt 文本;自定义文本 → undefined
  const activePreset = React.useMemo(
    () => PERSONALITY_PRESETS.find((p) => tPresets(`${p.id}.prompt`) === systemPrompt)?.id,
    [systemPrompt, tPresets],
  )

  const applyPreset = React.useCallback(
    (id: PersonalityPresetId) => {
      set('systemPrompt')(tPresets(`${id}.prompt`))
    },
    [set, tPresets],
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" data-testid="sampling-params-panel">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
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
            <button
              type="button"
              data-testid="sampling-promote-defaults"
              onClick={() => promoteToDefaults(conversationId)}
              className="shrink-0 text-size-caption font-medium text-primary hover:underline"
            >
              {t('promoteToDefaults')}
            </button>
          )}
        </div>

        <div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
          <SamplingParamsFields
            namespace="chat.sampling"
            params={params}
            set={set}
            numberInputClassName="text-label"
            numberInputStyle={{
              width: SAMPLING_NUMBER_INPUT_WIDTH_PX,
              height: SAMPLING_NUMBER_INPUT_HEIGHT_PX,
            }}
            knowledgeContextId="sampling-knowledge-context"
            knowledgeContextTestId="sampling-knowledge-context"
            promptTextareaRows={4}
            promptTextareaClassName={cn(
              'w-full resize-y rounded-md border border-line-container bg-transparent px-2.5 py-2 text-label leading-relaxed',
              'placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
            )}
            beforePromptTextarea={
              <NativeSelect
                data-testid="sampling-personality-preset"
                value={activePreset ?? 'custom'}
                onChange={(e) => applyPreset(e.target.value as PersonalityPresetId)}
                className="w-full rounded-md border border-line-container bg-transparent px-2 py-1.5 text-label focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
              >
                <option value="custom">{t('personalityCustom')}</option>
                {PERSONALITY_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {tPresets(`${p.id}.label`)}
                  </option>
                ))}
              </NativeSelect>
            }
          />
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

/** 工具栏触发器(只负责开面板;面板由宿主挂在模型弹层之外,避免被弹层盖住/随弹层卸载) */
export function SamplingParamsButton({
  disabled = false,
  onOpen,
}: {
  disabled?: boolean
  onOpen: () => void
}) {
  const t = useTranslations('chat.sampling')
  const chatStore = usePaneChatStore()
  const conversationId = chatStore((s) => s.conversationId)
  const defaults = useSamplingParamsStore((s) => s.defaults)
  const byConversation = useSamplingParamsStore((s) => s.byConversation)

  const activeCount = React.useMemo(() => {
    const params = resolveSamplingParams(defaults, byConversation, conversationId)
    return Object.keys(params).length
  }, [byConversation, conversationId, defaults])

  return (
    <Tooltip
      content={activeCount > 0 ? t('triggerActive', { count: activeCount }) : t('trigger')}
      side="top"
    >
      <span className="inline-flex">
        <Button
          size="icon"
          data-testid="sampling-params-trigger"
          data-active={activeCount > 0 ? 'true' : 'false'}
          aria-label={t('triggerAria')}
          aria-haspopup="dialog"
          disabled={disabled}
          onClick={onOpen}
          className={cn(
            'relative bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground',
            activeCount > 0 && 'text-primary ring-1 ring-line-selected',
          )}
          variant="icon-muted"
        >
          <SlidersHorizontal aria-hidden="true" />
          {activeCount > 0 && (
            <span
              className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-primary"
              aria-hidden="true"
            />
          )}
        </Button>
      </span>
    </Tooltip>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
