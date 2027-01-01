// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 实时语音对话胶囊 —— web 端「说一句、马上接话、随时打断」的唯一入口。
 *
 * 2026-12-23 视觉收口(李总定规):干掉全屏语音弹层,改成贴着入口上方的一枚紧凑深色胶囊。
 * 谁在说话就在界面上显示实时声纹与状态,不遮正文、不挡输入框、不用退出当前页面;
 * 桌面端同时由 Tauri HUD(desktop-hud.html)在屏幕顶部显示同源语音状态。
 *
 * 与既有三件套的分工(不重叠):
 *   - `voice-input.tsx`:说完再转文字填进输入框,是"语音输入";
 *   - `voice-stream-speaker.tsx`:文本回复完成后朗读,是"听回复";
 *   - 本组件:一轮内音频上行 + 分句音频下行 + 打断,是"对话"。
 *
 * 自测入口刻意保留:文件图标按钮把一段本地音频按 100ms 实时喂进链路,
 * 不碰麦克风也能验收首响与分句,避免把"代码写完了"当成"链路通了"。
 *
 * Portal 仍挂 body:`.ai-input-toolbar` 带 `container-type: inline-size`,
 * 会成为 position:fixed 的包含块;挂 body 后用锚点坐标贴到入口上方,不遮别的面板。
 */
import * as React from 'react'
import { Input, Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { createPortal } from 'react-dom'
import { useTranslations } from 'next-intl'
import {
  AudioLines,
  ClipboardPaste,
  Send,
  FileAudio,
  Keyboard,
  Mic,
  MicOff,
  PenLine,
  Square,
  X,
} from 'lucide-react'
import { Eye, EyeOff } from '@/components/icons/lucide-safe'
import { useRealtimeVoice, type RealtimeVoiceState } from '@/hooks/use-realtime-voice'
import { useLayerEscape } from '@/hooks/use-layer-escape'
import { requestHudAskDraft } from '@/lib/desktop-hud-ask'
import { consumeVoiceDraft, requestVoiceDraft } from '@/lib/realtime-voice-draft'
import { cn } from '@/lib/utils'

const STATE_TEXT_KEY: Record<RealtimeVoiceState, string> = {
  idle: 'realtimeVoiceStateIdle',
  connecting: 'realtimeVoiceStateConnecting',
  listening: 'realtimeVoiceStateListening',
  thinking: 'realtimeVoiceStateThinking',
  speaking: 'realtimeVoiceStateSpeaking',
  error: 'realtimeVoiceStateError',
}

const STATE_HINT_KEY: Record<RealtimeVoiceState, string> = {
  idle: 'realtimeVoiceHintIdle',
  connecting: 'realtimeVoiceHintConnecting',
  listening: 'realtimeVoiceHintListening',
  thinking: 'realtimeVoiceHintThinking',
  speaking: 'realtimeVoiceHintSpeaking',
  error: 'realtimeVoiceHintError',
}

/** 状态色:状态点与声纹共用一组,光色即状态只在这里定义一次。深色胶囊上取亮一档。 */
const STATE_TONE: Record<RealtimeVoiceState, { dot: string; wave: string }> = {
  idle: { dot: 'bg-line-inverse', wave: 'bg-line-inverse' },
  connecting: { dot: 'bg-amber-400', wave: 'bg-amber-400' },
  listening: { dot: 'bg-emerald-400', wave: 'bg-emerald-400' },
  thinking: { dot: 'bg-sky-400', wave: 'bg-sky-400' },
  speaking: { dot: 'bg-violet-400', wave: 'bg-violet-400' },
  error: { dot: 'bg-red-400', wave: 'bg-danger' },
}

/** 声纹竖条的固定权重:中间高两侧低,不做每帧随机乱跳。 */
const WAVE_WEIGHTS = [0.34, 0.52, 0.72, 0.9, 1, 0.9, 0.72, 0.52, 0.34]

const CAPSULE_MAX_WIDTH = 416
/** 胶囊拉出/收回动画时长(ms):与全站提示浮层统一的 200ms 对齐,退场播完才卸载节点。 */
const CAPSULE_EXIT_MS = 200
/** 动画时长/缓动覆盖 tw-animate 默认的 150ms,并尊重系统「减弱动效」设置。 */
const CAPSULE_MOTION_TIMING_CLASS =
  '[&.animate-in.animate-in]:[animation-duration:200ms] [&.animate-in.animate-in]:[animation-timing-function:var(--ease-unified)] [&.animate-out.animate-out]:[animation-duration:200ms] [&.animate-out.animate-out]:[animation-timing-function:var(--ease-unified)] motion-reduce:animate-none'

export interface RealtimeVoiceDialogProps {
  open: boolean
  onClose: () => void
  /** 说话人/语音按钮的位置锚点:默认胶囊贴着入口上方弹出;顶栏入口可传 anchorPlacement="below" 改为向下展开。 */
  anchorRef?: React.RefObject<HTMLElement | null>
  /**
   * 锚点在胶囊的哪一侧:默认 'above'(入口在胶囊下方,胶囊贴着入口向上弹);
   * 'below' 用于顶栏按钮等位于页面上方的入口,胶囊贴着入口下沿向下展开。
   */
  anchorPlacement?: 'above' | 'below'
  /** 当前输入区窗格:读取主输入框草稿时按它门控,多窗格不串稿 */
  paneId?: string | null
  /** 是否显示桌面专属的「后台看屏」开关:浏览器端没有桌面壳可看屏,传 false 隐藏;默认 true。 */
  showBackgroundWatch?: boolean
  /** 由「唤醒语音」入口打开时直接开始收音,免去用户再点一次麦克风。 */
  autoStart?: boolean
  /** 退场动画播完、节点真正卸载后回调(供调用方把条件挂载的胶囊彻底卸载)。 */
  onExitComplete?: () => void
}

export function RealtimeVoiceDialog({
  open,
  onClose,
  anchorRef,
  anchorPlacement = 'above',
  paneId,
  showBackgroundWatch = true,
  autoStart,
  onExitComplete,
}: RealtimeVoiceDialogProps) {
  const t = useTranslations('chat')
  const ta = useTranslations('a11y')
  const voice = useRealtimeVoice()
  const fileRef = React.useRef<HTMLInputElement | null>(null)
  const textInputRef = React.useRef<HTMLInputElement | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [typing, setTyping] = React.useState(false)
  const [typedText, setTypedText] = React.useState('')
  const [draftNotice, setDraftNotice] = React.useState('')
  const [pos, setPos] = React.useState<{
    left: number
    top?: number
    bottom?: number
    width: number
  } | null>(null)
  /** 退场期间保持挂载:open 翻 false 后先播 200ms 收回动画,播完再卸载并通知调用方。 */
  const [rendered, setRendered] = React.useState(open)
  const overlayId = React.useId()
  useLayerEscape(open, `realtime-voice:${overlayId}`, onClose)
  const onExitCompleteRef = React.useRef(onExitComplete)
  onExitCompleteRef.current = onExitComplete
  React.useEffect(() => {
    if (open) {
      setRendered(true)
      return
    }
    if (!rendered) return
    const timer = window.setTimeout(() => {
      setRendered(false)
      onExitCompleteRef.current?.()
    }, CAPSULE_EXIT_MS)
    return () => window.clearTimeout(timer)
  }, [open, rendered])

  React.useEffect(() => {
    // 关闭胶囊只结束正在进行的语音会话；显式开启的后台看屏要保持常驻，必须由用户再次点开关关闭。
    if (!open && voice.state !== 'idle') voice.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, voice.state])

  const autoStartedRef = React.useRef(false)
  const autoStartVoiceState = voice.state
  const autoStartVoiceStart = voice.start
  React.useEffect(() => {
    if (!open) {
      autoStartedRef.current = false
      return
    }
    if (!autoStart || autoStartedRef.current) return
    autoStartedRef.current = true
    if (autoStartVoiceState === 'idle') void autoStartVoiceStart()
  }, [open, autoStart, autoStartVoiceState, autoStartVoiceStart])

  React.useEffect(() => {
    if (open) return
    setTyping(false)
    setTypedText('')
    setDraftNotice('')
  }, [open])

  React.useEffect(() => {
    if (voice.state === 'idle' || voice.state === 'error') {
      setTyping(false)
      setDraftNotice('')
    }
  }, [voice.state])

  React.useEffect(() => {
    if (!typing) return
    const frame = window.requestAnimationFrame(() => textInputRef.current?.focus())
    return () => window.cancelAnimationFrame(frame)
  }, [typing])

  React.useLayoutEffect(() => {
    if (!open) return
    const update = () => {
      const vw = window.innerWidth
      const vh = window.innerHeight
      const width = Math.min(Math.max(vw - 24, 240), CAPSULE_MAX_WIDTH)
      const anchor = anchorRef?.current
      if (!anchor) {
        setPos({ left: vw / 2, bottom: 96, width })
        return
      }
      const rect = anchor.getBoundingClientRect()
      const half = width / 2
      if (anchorPlacement === 'below') {
        // 入口在胶囊上方(如顶栏按钮):胶囊贴着入口下沿 8px 向下展开,左缘与入口对齐并夹在视口内
        const left = Math.min(Math.max(rect.left + half, half + 12), vw - half - 12)
        setPos({ left, top: rect.bottom + 8, width })
        return
      }
      const left = Math.min(Math.max(rect.left + rect.width / 2, half + 12), vw - half - 12)
      // 贴着入口上方 8px;入口贴底时至少留 12px 不压出视口
      const bottom = Math.max(12, vh - rect.top + 8)
      setPos({ left, bottom, width })
    }
    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open, anchorRef, anchorPlacement])

  if (!open && !rendered) return null

  const active = voice.state !== 'idle' && voice.state !== 'error'
  /** 开麦失败时 hook 仍保持会话可自测(state 停在 listening),此时标题不能谎报「我在听」。 */
  const micUnavailable = voice.state === 'listening' && Boolean(voice.errorText)
  const stateTitle = t(micUnavailable ? 'realtimeVoiceStateError' : STATE_TEXT_KEY[voice.state])
  const firstAudio = voice.metrics?.firstAudioMs
  const tone = STATE_TONE[voice.state]
  const level = voice.state === 'speaking' ? 0.55 + voice.volume * 0.45 : 0.18 + voice.volume * 0.82
  const waveEnergy =
    voice.state === 'speaking' || voice.state === 'listening' ? Math.max(0.12, level) : 0.14
  const heardText = voice.transcript
  const transferHeardToDraft = () => {
    if (!heardText.trim()) return
    requestHudAskDraft(heardText)
    if (active) voice.stop()
    onClose()
  }
  /** 麦克风失败后主会话仍连着(可文字/文件自测);重试时先停掉旧连接,再立刻重新申请麦克风并建连。 */
  const retryMicrophone = () => {
    setTyping(false)
    setDraftNotice('')
    voice.stop()
    void voice.start()
  }
  const sendTyped = () => {
    const next = typedText.trim()
    if (!next || voice.state === 'connecting') return
    if (voice.sendText(next)) {
      setTypedText('')
      setDraftNotice('')
    }
  }
  const sendComposerDraft = () => {
    if (voice.state === 'connecting') return
    const draft = requestVoiceDraft(paneId)
    if (!draft) {
      setDraftNotice(t('realtimeVoiceNoDraft'))
      return
    }
    if (!voice.sendText(draft)) {
      setDraftNotice(t('realtimeVoiceDraftSendFailed'))
      return
    }
    // 发送成功才迁走主输入框草稿;失败时原稿留在主输入框,用户不用重打。
    consumeVoiceDraft(paneId, draft)
    setTypedText('')
    setDraftNotice(t('realtimeVoiceDraftSent'))
  }
  const saidText = voice.speakingText || voice.reply
  const liveText = saidText || heardText
  /** 会话出错时错误原因优先;麦克风失败自测(文件音频)期间已出现的转写/回复不能被旧麦克风错误盖住。 */
  const showErrorAsSecondary =
    Boolean(voice.errorText) && !micUnavailable && (voice.state === 'error' || !liveText)
  /** 转写/回复较长:单独占一整行展示,顶行只留状态标题与简短提示,不被右侧按钮挤成一个字。 */
  // 麦克风失败态也可能来自「用音频文件测试」:转写/回复只要已经出现就必须展示,不能因无麦标记被吞掉。
  const hasLiveText = Boolean(liveText) && !showErrorAsSecondary
  const secondary = micUnavailable
    ? t('realtimeVoiceHintError')
    : showErrorAsSecondary
      ? voice.errorText
      : hasLiveText
        ? ''
        : firstAudio !== null && firstAudio !== undefined
          ? t('realtimeVoiceFirstAudio', { ms: firstAudio })
          : t(STATE_HINT_KEY[voice.state])

  return createPortal(
    <div
      className="pointer-events-none fixed z-modal -translate-x-1/2 transition-[left,top,bottom] duration-200 ease-out"
      style={{
        left: pos?.left ?? '50%',
        top: pos?.top,
        bottom: pos?.top === undefined ? (pos?.bottom ?? 96) : undefined,
        width: pos?.width ?? CAPSULE_MAX_WIDTH,
      }}
      data-testid="realtime-voice-root"
      data-phase={voice.state}
      data-state={open ? 'open' : 'closed'}
    >
      <div
        role="region"
        aria-label={t('realtimeVoiceAria')}
        data-state={open ? 'open' : 'closed'}
        className={cn(
          'flex w-full flex-col gap-1.5 rounded-2xl bg-foreground px-2.5 py-2 text-background shadow-elevation-xl ring-1 ring-line-inverse',
          open ? 'pointer-events-auto' : 'pointer-events-none',
          anchorPlacement === 'below' ? 'origin-top-left' : 'origin-bottom',
          open
            ? anchorPlacement === 'below'
              ? 'animate-in fade-in-0 zoom-in-95 slide-in-from-top-1'
              : 'animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-1'
            : anchorPlacement === 'below'
              ? 'animate-out fade-out-0 zoom-out-95 slide-out-to-top-1'
              : 'animate-out fade-out-0 zoom-out-95 slide-out-to-bottom-1',
          CAPSULE_MOTION_TIMING_CLASS,
        )}
      >
        <div className="flex w-full items-center gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-neutral-800 dark:bg-neutral-200 text-emerald-400">
            <AudioLines className="h-4 w-4" aria-hidden />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span
                aria-hidden
                className={cn(
                  'h-1.5 w-1.5 shrink-0 rounded-full',
                  tone.dot,
                  (voice.state === 'listening' || voice.state === 'connecting') && 'animate-pulse',
                )}
              />
              <span className="shrink-0 text-size-label font-semibold text-background">
                {stateTitle}
              </span>
              {secondary ? (
                <span
                  className={cn(
                    'truncate text-size-caption',
                    showErrorAsSecondary ? 'text-red-400' : 'text-background/65',
                  )}
                >
                  {secondary}
                </span>
              ) : null}
            </div>
            <div
              className="mt-1 flex h-4 items-center gap-[calc(var(--spacing-2xs)_+_1px)]"
              aria-hidden
            >
              {WAVE_WEIGHTS.map((weight, index) => (
                <span
                  key={index}
                  className={cn(
                    'w-[3px] rounded-xs transition-[height] duration-150 ease-out',
                    tone.wave,
                    voice.state === 'thinking' && 'animate-pulse',
                  )}
                  style={{
                    height: `${4 + waveEnergy * 12 * weight}px`,
                    animationDelay: voice.state === 'thinking' ? `${index * 90}ms` : undefined,
                  }}
                />
              ))}
            </div>
          </div>

          {heardText.trim() ? (
            <Button
              size="icon"
              variant="icon-muted"
              type="button"
              aria-label={t('realtimeVoiceToDraft')}
              data-testid="realtime-voice-to-draft"
              className="shrink-0 text-background/70 hover:bg-background/10 hover:text-background"
              onClick={transferHeardToDraft}
            >
              <PenLine className="h-4 w-4" aria-hidden />
            </Button>
          ) : null}

          {active ? (
            <Button
              size="icon"
              variant="icon-muted"
              type="button"
              aria-label={t('realtimeVoiceType')}
              aria-pressed={typing}
              data-testid="realtime-voice-type-toggle"
              disabled={voice.state === 'connecting'}
              className={cn(
                'shrink-0 hover:bg-background/10 hover:text-background disabled:opacity-40',
                typing ? 'bg-line-inverse text-background' : 'text-background/70',
              )}
              onClick={() => {
                setDraftNotice('')
                setTyping((prev) => !prev)
              }}
            >
              <Keyboard className="h-4 w-4" aria-hidden />
            </Button>
          ) : null}

          {active && !micUnavailable ? (
            <Button
              size="icon"
              variant="icon-muted"
              type="button"
              aria-label={voice.muted ? ta('unmute') : ta('muteMic')}
              aria-pressed={voice.muted}
              className={cn(
                'shrink-0 hover:bg-background/10 hover:text-background',
                voice.muted ? 'text-red-400' : 'text-background/70',
              )}
              onClick={voice.toggleMute}
            >
              {voice.muted ? (
                <MicOff className="h-4 w-4" aria-hidden />
              ) : (
                <Mic className="h-4 w-4" aria-hidden />
              )}
            </Button>
          ) : null}

          {active && !micUnavailable ? (
            <Button
              size="icon"
              variant="icon-muted"
              type="button"
              aria-label={t('realtimeVoiceInterrupt')}
              className="shrink-0 text-background/70 hover:bg-background/10 hover:text-background"
              onClick={voice.interrupt}
            >
              <AudioLines className="h-4 w-4" aria-hidden />
            </Button>
          ) : null}

          <Button
            size="icon"
            variant="default"
            type="button"
            aria-label={active ? t('realtimeVoiceEnd') : t('realtimeVoiceStart')}
            disabled={voice.state === 'connecting'}
            className="shrink-0 bg-background text-foreground hover:bg-background/90 disabled:opacity-40"
            onClick={() => {
              if (active) voice.stop()
              else void voice.start()
            }}
          >
            {active ? (
              <Square className="h-3.5 w-3.5" fill="currentColor" strokeWidth={0} />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </Button>

          {active ? (
            <>
              {!micUnavailable && voice.state === 'listening' ? (
                <Button
                  size="icon"
                  variant="icon-muted"
                  type="button"
                  aria-label={t('realtimeVoiceFileTest')}
                  disabled={busy}
                  className="shrink-0 text-background/70 hover:bg-background/10 hover:text-background disabled:opacity-40"
                  onClick={() => fileRef.current?.click()}
                >
                  <FileAudio className="h-4 w-4" aria-hidden />
                </Button>
              ) : null}
              <Input
                ref={fileRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  setBusy(true)
                  void voice.feedAudioBlob(file).finally(() => setBusy(false))
                }}
              />
            </>
          ) : null}

          <Button
            size="icon"
            variant="icon-muted"
            type="button"
            aria-label={t('realtimeVoiceClose')}
            className="shrink-0 text-background/70 hover:bg-background/10 hover:text-background"
            onClick={() => {
              if (voice.state !== 'idle') voice.stop()
              onClose()
            }}
          >
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>

        {hasLiveText ? (
          <div
            data-testid="realtime-voice-live-text"
            className="line-clamp-2 w-full break-words px-1 text-size-caption leading-snug text-background/85"
          >
            {liveText}
          </div>
        ) : null}

        {micUnavailable && voice.errorText ? (
          <div
            role="alert"
            data-testid="realtime-voice-mic-error"
            className="flex w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-red-400/10 px-2 py-1.5 text-size-caption leading-snug text-red-300"
          >
            <span className="min-w-0 flex-1 basis-40">{voice.errorText}</span>
            <span className="flex shrink-0 items-center gap-1">
              <Button
                size="xs"
                variant="ghost"
                type="button"
                className="shrink-0 text-size-caption text-background/85 hover:bg-background/10"
                onClick={retryMicrophone}
              >
                {t('retry')}
              </Button>
              <Button
                size="xs"
                variant="ghost"
                type="button"
                disabled={busy}
                className="shrink-0 text-size-caption text-background/85 hover:bg-background/10 disabled:opacity-40"
                onClick={() => fileRef.current?.click()}
              >
                {t('realtimeVoiceFileTest')}
              </Button>
            </span>
          </div>
        ) : null}

        {showBackgroundWatch ? (
          <>
            {/* 显式后台看屏：默认关闭，必须用户主动点击；开启后按当前账号记住以跨重载/重启恢复，桌面 HUD 常驻显示，隐私界面自动暂停。 */}
            <div className="flex w-full items-center">
              <Tooltip content={t('realtimeVoiceBackgroundWatchHint')}>
                <Button
                  size="xs"
                  variant="ghost"
                  aria-pressed={voice.backgroundWatchEnabled === true}
                  data-testid="realtime-voice-background-watch"
                  className={cn(
                    'text-size-caption',
                    voice.backgroundWatchEnabled ? 'text-emerald-400' : 'text-background/65',
                  )}
                  onClick={() => voice.toggleBackgroundWatch?.()}
                >
                  {voice.backgroundWatchEnabled ? (
                    <Eye className="h-3.5 w-3.5" aria-hidden />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" aria-hidden />
                  )}
                  <span>
                    {voice.backgroundWatchEnabled
                      ? voice.backgroundWatchWatching
                        ? t('realtimeVoiceBackgroundWatchOn')
                        : t('realtimeVoiceBackgroundWatchConnecting')
                      : t('realtimeVoiceBackgroundWatchOff')}
                  </span>
                </Button>
              </Tooltip>
            </div>

            {voice.backgroundWatchEnabled ? (
              <div
                className="mt-1.5 flex w-full flex-col gap-1 rounded-xl bg-neutral-800 px-2 py-1.5 dark:bg-neutral-200"
                data-testid="realtime-voice-background-action"
              >
                <div className="flex w-full items-center gap-1.5">
                  <Tooltip content={t('realtimeVoiceBackgroundActionHint')}>
                    <span className="inline-flex">
                      <Button
                        size="xs"
                        variant="ghost"
                        type="button"
                        aria-pressed={voice.backgroundActionEnabled === true}
                        data-testid="realtime-voice-background-action-toggle"
                        disabled={!voice.backgroundActionGoal?.trim()}
                        className={cn(
                          'shrink-0 gap-1 text-size-caption',
                          voice.backgroundActionEnabled ? 'text-amber-300' : 'text-background/65',
                        )}
                        onClick={() => voice.toggleBackgroundAction?.()}
                      >
                        <span>
                          {voice.backgroundActionEnabled
                            ? t('realtimeVoiceBackgroundActionOn')
                            : t('realtimeVoiceBackgroundActionOff')}
                        </span>
                      </Button>
                    </span>
                  </Tooltip>
                  <Input
                    type="text"
                    value={voice.backgroundActionGoal ?? ''}
                    maxLength={200}
                    onChange={(e) => voice.setBackgroundActionGoal?.(e.target.value)}
                    placeholder={t('realtimeVoiceBackgroundActionPlaceholder')}
                    aria-label={t('realtimeVoiceBackgroundActionPlaceholder')}
                    data-testid="realtime-voice-background-action-goal"
                    className="h-7 min-w-0 flex-1 border-0 bg-transparent px-1 text-size-caption text-background shadow-none outline-none placeholder:text-background/45"
                  />
                </div>
                {voice.backgroundActionNotice ? (
                  <span
                    className="truncate text-size-caption text-background/60"
                    data-testid="realtime-voice-background-action-notice"
                  >
                    {voice.backgroundActionNotice}
                  </span>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}

        {active && typing ? (
          <div
            className="mt-1.5 flex w-full items-center gap-1.5"
            data-testid="realtime-voice-type-row"
          >
            <Button
              size="icon"
              variant="icon-muted"
              type="button"
              aria-label={t('realtimeVoiceSendDraft')}
              data-testid="realtime-voice-draft-send"
              className="shrink-0 text-background/70 hover:bg-background/10 hover:text-background"
              onClick={sendComposerDraft}
            >
              <ClipboardPaste className="h-4 w-4" aria-hidden />
            </Button>
            <Input
              ref={textInputRef}
              type="text"
              value={typedText}
              enterKeyHint="send"
              onChange={(e) => {
                setTypedText(e.target.value)
                if (draftNotice) setDraftNotice('')
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
                e.preventDefault()
                sendTyped()
              }}
              placeholder={draftNotice || t('realtimeVoiceTypePlaceholder')}
              aria-label={t('realtimeVoiceTypePlaceholder')}
              data-testid="realtime-voice-text-input"
              className="h-8 min-w-0 flex-1 border-0 bg-transparent px-1 text-size-label text-background shadow-none outline-none placeholder:text-background/45"
            />
            <Button
              size="icon"
              variant="icon-muted"
              type="button"
              aria-label={t('realtimeVoiceSendText')}
              data-testid="realtime-voice-send-text"
              disabled={!typedText.trim() || voice.state === 'connecting'}
              data-send-ready={typedText.trim() && voice.state !== 'connecting' ? 'true' : 'false'}
              className="ihui-send-action shrink-0 text-background/80 hover:bg-background/10 hover:text-background disabled:opacity-40"
              onClick={sendTyped}
            >
              <Send className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}

export default RealtimeVoiceDialog
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
