// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 派活小弹层（2026-12-16 立）：卡片/清单/履历/空态点「派活」就地弹一个小输入框，
 * 填完回车直接发给总管（`@名字 任务`），不再只预填「@名字 」让人再切面板补完再发。
 *
 * 为什么仍要输入框而不是"点一下直接发"：2026-12-14 实测过直发「帮我做：」会白烧
 * 一轮模型还换来一句「你要做什么」。这里让用户先把任务写出来再发，一步不少、一步也不多。
 *
 * 单一出口：所有入口共用本文件的 trigger + composer，禁止各页面再写一份浮层。
 */
'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Send, Sparkles } from 'lucide-react'

import { PortalPanel } from '@/components/feedback/portal-panel'
import { TapTarget, Textarea } from '@ihui/ui-react'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import { MasterButton, type MasterButtonProps } from './master-button'
import { MASTER_FOCUS_RING } from './master-form-fields'

/** 真正派活的那一下：打开总管面板，把「@名字 任务」放进 followup 队列由对话面板取走即发。 */
function dispatchToMaster(agentName: string, task: string): boolean {
  const name = agentName.trim()
  const body = task.trim()
  if (!name || !body) return false
  useAiPanelStore.getState().openMaster()
  useMasterFollowupStore.getState().enqueue(`@${name} ${body}`)
  return true
}

interface ComposerState {
  anchorRef: React.RefObject<HTMLButtonElement | null>
  close: () => void
  open: boolean
  setOpen: React.Dispatch<React.SetStateAction<boolean>>
}

function useComposer(): ComposerState {
  const anchorRef = React.useRef<HTMLButtonElement | null>(null)
  const [open, setOpen] = React.useState(false)
  const close = React.useCallback(() => setOpen(false), [])
  return { anchorRef, close, open, setOpen }
}

function DispatchComposerPopover({
  agentName,
  anchorRef,
  open,
  onClose,
  onSubmitted,
}: {
  agentName: string
  anchorRef: React.RefObject<HTMLButtonElement | null>
  open: boolean
  onClose: () => void
  onSubmitted?: () => void
}) {
  const t = useTranslations('masterDispatch')
  const [task, setTask] = React.useState('')
  const inputRef = React.useRef<HTMLTextAreaElement | null>(null)
  const wasOpenRef = React.useRef(false)
  // 提交成功是把人交给总管面板，此时不能把焦点抢回原按钮；只有 Esc / 点外面收起才归还。
  const submittedRef = React.useRef(false)

  React.useEffect(() => {
    if (!open) {
      setTask('')
      if (wasOpenRef.current && !submittedRef.current) anchorRef.current?.focus()
      wasOpenRef.current = false
      submittedRef.current = false
      return
    }
    wasOpenRef.current = true
    // PortalPanel 首帧先藏屏外测量；下一帧再聚焦，避免焦点丢回页面顶部。
    const timer = window.setTimeout(() => inputRef.current?.focus(), 0)
    return () => window.clearTimeout(timer)
  }, [open, anchorRef])

  const submit = () => {
    if (!dispatchToMaster(agentName, task)) return
    submittedRef.current = true
    onSubmitted?.()
    onClose()
  }

  return (
    <PortalPanel
      open={open}
      anchorRef={anchorRef}
      side="bottom"
      align="center"
      onClose={onClose}
      role="dialog"
      testId="master-dispatch-composer"
      className="w-[320px] rounded-xl border border-line-divider bg-master-surface p-3 shadow-elevation-xl"
    >
      <p className="text-size-label font-semibold text-master-ink">{t('composerTitle', { name: agentName })}</p>
      <Textarea
        ref={inputRef}
        rows={3}
        value={task}
        maxLength={8000}
        onChange={(event) => setTask(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            submit()
          }
        }}
        placeholder={t('composerPlaceholder')}
        aria-label={t('composerAria', { name: agentName })}
        data-testid="master-dispatch-input"
        className={`mt-2 w-full resize-none rounded-md border border-line-container bg-master-canvas px-2.5 py-2 text-size-label leading-5 text-master-ink placeholder:text-master-ink-faint ${MASTER_FOCUS_RING} focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus`}
      />
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-size-badge text-master-ink-faint">{t('composerHint')}</span>
        <MasterButton
          tone="inkSolid"
          size="compact"
          disabled={!task.trim()}
          onClick={submit}
          className="ihui-send-action text-size-caption"
        >
          <Send className="h-3 w-3" aria-hidden />
          {t('dispatch')}
        </MasterButton>
      </div>
    </PortalPanel>
  )
}

type MasterDispatchButtonProps = {
  agentName: string
  onSubmitted?: () => void
  /** 按钮文字，默认「派活」；履历抽屉里沿用「派一件活」。 */
  label?: string
} & Omit<MasterButtonProps, 'onClick' | 'children' | 'type'>

/** 描边按钮形态的「派活」：点击就地弹出任务输入框，回车即发。 */
export function MasterDispatchButton({
  agentName,
  onSubmitted,
  disabled,
  label,
  ...buttonProps
}: MasterDispatchButtonProps) {
  const t = useTranslations('masterDispatch')
  const composer = useComposer()
  return (
    <>
      <MasterButton
        {...buttonProps}
        ref={composer.anchorRef}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={composer.open}
        onClick={() => composer.setOpen((value) => !value)}
      >
        <Sparkles className="h-3.5 w-3.5" />
        {label ?? t('dispatch')}
      </MasterButton>
      <DispatchComposerPopover
        agentName={agentName}
        anchorRef={composer.anchorRef}
        open={composer.open}
        onClose={composer.close}
        onSubmitted={onSubmitted}
      />
    </>
  )
}

/** 纯文字链接形态的「派活」（空态清单里那一条），浮层与按钮形态共用同一个组件。 */
export function MasterDispatchTextTrigger({
  agentName,
  onSubmitted,
  className,
  ariaLabel,
  children,
}: {
  agentName: string
  onSubmitted?: () => void
  className?: string
  ariaLabel?: string
  children: React.ReactNode
}) {
  const t = useTranslations('masterDispatch')
  const composer = useComposer()
  return (
    <>
      <TapTarget
        type="button"
        ref={composer.anchorRef}
        onClick={() => composer.setOpen((value) => !value)}
        aria-haspopup="dialog"
        aria-expanded={composer.open}
        aria-label={ariaLabel ?? t('textTriggerAria', { name: agentName })}
        className={className}
      >
        {children}
      </TapTarget>
      <DispatchComposerPopover
        agentName={agentName}
        anchorRef={composer.anchorRef}
        open={composer.open}
        onClose={composer.close}
        onSubmitted={onSubmitted}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠