// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 驾驶舱常驻「问总管」入口（2026-12-19 立）。
 *
 * 12-11 把对话收进右侧全局面板后，/master 上不再有输入框：<1280 宽度不自动开面板，
 * 关了面板后页面上只剩顶栏一个「总管对话」按钮，第一次来的人得先找入口再开口。
 * 这里补一条常驻问句输入条：回车或点「发给总管」直接把这句话放进总管对话的发送队列
 * 并打开面板 —— 和失败卡「重试/换人」、派活弹层走同一个队列，不另造第二套会话；
 * 空着提交只开面板。游客提交先唤起登录。
 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Sparkles, X } from 'lucide-react'

import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { cn } from '@/lib/utils'
import { ComposerSendStopActions, ComposerShell } from '@/components/chat/composer-frame'
import { Input, Button } from '@ihui/ui-react'

/** 未发送的草稿按浏览器记住：切去别的页面再回来，写了一半的问题还在。 */
export const MASTER_QUICK_ASK_DRAFT_KEY = 'ihui.master.quickAsk.draft'

function readDraft(): string {
  try {
    return window.localStorage.getItem(MASTER_QUICK_ASK_DRAFT_KEY) ?? ''
  } catch {
    return ''
  }
}

function writeDraft(value: string): void {
  try {
    if (value) window.localStorage.setItem(MASTER_QUICK_ASK_DRAFT_KEY, value)
    else window.localStorage.removeItem(MASTER_QUICK_ASK_DRAFT_KEY)
  } catch {
    // 隐私模式/配额满：只是不留草稿，不打断发送。
  }
}

/** 把一句话交给总管（单一出口：驾驶舱输入条、命令面板共用）。 */
export function askMaster(question: string, options: { guest?: boolean } = {}): boolean {
  if (options.guest) {
    openLoginDialogOnce('/master')
    return false
  }
  useAiPanelStore.getState().openMaster()
  const text = question.trim()
  if (text) useMasterFollowupStore.getState().enqueue(text)
  return true
}

export function MasterQuickAsk({
  guest = false,
  className,
}: {
  guest?: boolean
  className?: string
}) {
  const t = useTranslations('masterChat')
  const [value, setValue] = React.useState('')
  const [hydrated, setHydrated] = React.useState(false)
  const composingRef = React.useRef(false)

  // 挂载后再读草稿，避免 SSR 首帧与客户端不一致。
  React.useEffect(() => {
    const saved = readDraft()
    if (saved) setValue(saved)
    setHydrated(true)
  }, [])
  React.useEffect(() => {
    if (!hydrated) return
    writeDraft(value)
  }, [hydrated, value])

  const submitQuestion = () => {
    if (askMaster(value, { guest })) setValue('')
  }

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    submitQuestion()
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // 中文输入法组字时按回车是在选词/确认候选，不是发送：拦下默认行为，
    // 免得拼音还没落字就把半句话发出去。
    if (event.key === 'Enter' && (composingRef.current || event.nativeEvent.isComposing)) {
      event.preventDefault()
    }
  }

  return (
    <form
      aria-label={t('quickAskAria')}
      data-testid="master-quick-ask"
      onSubmit={submit}
      className={cn('mx-3 mt-3', className)}
    >
      {/* 与主对话 / 总管输入框同一外壳和发送键：不再单独写第二套边框、聚焦态和发送按钮。 */}
      <ComposerShell
        isStreaming={false}
        stateClassName="ai-input-shell--idle"
        className="flex-row items-center gap-2 px-2.5 py-2"
      >
        <Sparkles className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        <Input
          type="text"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={t('quickAskPlaceholder')}
          aria-label={t('quickAskInputAria')}
          maxLength={4000}
          autoComplete="off"
          enterKeyHint="send"
          onCompositionStart={() => {
            composingRef.current = true
          }}
          onCompositionEnd={() => {
            composingRef.current = false
          }}
          onKeyDown={onKeyDown}
          className="h-auto min-w-0 flex-1 border-0 bg-transparent px-0 py-1 text-body leading-snug text-foreground shadow-none outline-none placeholder:text-muted-foreground/70"
        />
        {value ? (
          <Button
            variant="bare"
            size="icon-3xs"
            type="button"
            aria-label={t('quickAskClearAria')}
            onClick={() => setValue('')}
            className="shrink-0 text-muted-foreground transition hover:bg-accent hover:text-accent-foreground"
          >
            <X aria-hidden />
          </Button>
        ) : null}
        <ComposerSendStopActions
          isStreaming={false}
          canSend={value.trim().length > 0}
          onSend={submitQuestion}
          onStop={() => undefined}
          sendLabel={t('quickAskSendAria')}
          stopLabel={t('quickAskSendAria')}
          sendTestId="master-quick-ask-send"
        />
      </ComposerShell>
    </form>
  )
}
