// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 实时语音对话浮层 —— web 端「说一句、马上接话、随时打断」的唯一入口。
 *
 * 与既有三件套的分工(不重叠):
 *   - `voice-input.tsx`:说完再转文字填进输入框,是"语音输入";
 *   - `voice-stream-speaker.tsx`:文本回复完成后朗读,是"听回复";
 *   - 本组件:一轮内音频上行 + 分句音频下行 + 打断,是"对话"。
 *
 * 自测入口刻意保留:「用音频文件测试」把一段本地音频按 100ms 实时喂进链路,
 * 不碰麦克风也能验收首响与分句,避免把"代码写完了"当成"链路通了"。
 */
import * as React from 'react'
import { Mic, Square, X } from 'lucide-react'
import { useRealtimeVoice, type RealtimeVoiceState } from '@/hooks/use-realtime-voice'

const STATE_TEXT: Record<RealtimeVoiceState, string> = {
  idle: '准备好了就按一下',
  connecting: '正在接通…',
  listening: '我在听',
  thinking: '我想想…',
  speaking: '我来说',
  error: '出错了',
}

/** 呼吸球的色相:聆听青绿、思考天蓝、说话紫、连接琥珀 —— 光色即状态,不用再读文字 */
const STATE_GLOW: Record<RealtimeVoiceState, string> = {
  idle: 'bg-muted-foreground',
  connecting: 'bg-amber-400',
  listening: 'bg-emerald-400',
  thinking: 'bg-sky-400',
  speaking: 'bg-violet-500',
  error: 'bg-destructive',
}

export interface RealtimeVoiceDialogProps {
  open: boolean
  onClose: () => void
}

export function RealtimeVoiceDialog({ open, onClose }: RealtimeVoiceDialogProps) {
  const voice = useRealtimeVoice()
  const fileRef = React.useRef<HTMLInputElement | null>(null)
  const [busy, setBusy] = React.useState(false)

  React.useEffect(() => {
    if (!open) voice.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  if (!open) return null

  const active = voice.state !== 'idle' && voice.state !== 'error'
  const firstAudio = voice.metrics?.firstAudioMs
  const glow = STATE_GLOW[voice.state]
  // 球随音量呼吸:说话时幅度压在 0.55~1.0(避免爆音式抽动),静候时也留一点微起伏,让人知道它在
  const level =
    voice.state === 'speaking' ? 0.55 + voice.volume * 0.45 : 0.18 + voice.volume * 0.82
  const scale = 0.86 + level * 0.3
  // 说话时优先显示"正在念的这一句",说完再落回整段回复
  const heardText = voice.transcript
  const saidText = voice.speakingText || voice.reply

  return (
    <div className="fixed inset-0 z-modal flex flex-col bg-background">
      <header className="flex items-center justify-between px-5 pt-5">
        <span className="w-9" aria-hidden />
        <span className="text-caption tracking-wide text-muted-foreground">{STATE_TEXT[voice.state]}</span>
        <button
          type="button"
          aria-label="关闭实时语音"
          className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted"
          onClick={() => {
            voice.stop()
            onClose()
          }}
        >
          <X className="h-4 w-4" />
        </button>
      </header>

      {/* 呼吸球:外晕/中环/核心三层,只改 scale 与 opacity,不做渐变遮罩 */}
      <div className="relative flex flex-1 items-center justify-center">
        <div
          aria-hidden
          className={`pointer-events-none absolute h-52 w-52 rounded-full ${glow} blur-3xl`}
          style={{
            opacity: 0.16 + level * 0.34,
            transform: `scale(${scale * 1.18})`,
            transition: 'opacity 180ms ease-out, transform 180ms ease-out',
          }}
        />
        <div
          aria-hidden
          className={`pointer-events-none absolute h-36 w-36 rounded-full ${glow} blur-2xl`}
          style={{
            opacity: 0.3 + level * 0.3,
            transform: `scale(${scale * 1.06})`,
            transition: 'opacity 180ms ease-out, transform 180ms ease-out',
          }}
        />
        <div
          aria-hidden
          className={`h-24 w-24 rounded-full ${glow}`}
          style={{
            opacity: 0.82 + level * 0.18,
            transform: `scale(${scale})`,
            transition: 'opacity 180ms ease-out, transform 180ms ease-out',
          }}
        />
      </div>

      {/* 字幕:先显示听到的,再显示它说的 */}
      <div className="min-h-24 px-6 pb-2 text-center">
        {heardText ? (
          <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{heardText}</p>
        ) : null}
        {saidText ? (
          <p className="mt-2 line-clamp-4 whitespace-pre-wrap text-xl font-medium leading-snug text-foreground">
            {saidText}
          </p>
        ) : (
          <p className="mt-2 text-base text-muted-foreground">
            {voice.state === 'idle' ? '按一下下面的按钮,直接张嘴说话就行' : '我在听,你说'}
          </p>
        )}
        {voice.errorText ? <p className="mt-2 text-xs text-destructive">{voice.errorText}</p> : null}
      </div>

      <footer className="flex flex-col items-center gap-3 px-6 pb-8">
        <div className="flex items-center gap-4">
          <button
            type="button"
            aria-label={active ? '结束对话' : '开始对话'}
            disabled={voice.state === 'connecting'}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-cta text-cta-foreground shadow-elevation-lg transition-transform active:scale-95 disabled:opacity-50"
            onClick={() => {
              if (active) voice.stop()
              else void voice.start()
            }}
          >
            {active ? <Square className="h-5 w-5" /> : <Mic className="h-6 w-6" />}
          </button>
          {active ? (
            <button
              type="button"
              className="rounded-lg border border-border px-3 py-2 text-sm text-foreground transition-colors hover:bg-muted"
              onClick={voice.interrupt}
            >
              打断
            </button>
          ) : null}
        </div>

        {voice.metrics ? (
          <p className="text-caption text-muted-foreground">
            首响 {firstAudio === null || firstAudio === undefined ? '无音频' : `${firstAudio} 毫秒`} · 音频{' '}
            {voice.metrics.segments} 段 · 全程 {voice.metrics.totalMs} 毫秒
          </p>
        ) : null}

        <button
          type="button"
          className="text-caption text-muted-foreground underline-offset-4 hover:underline disabled:opacity-50"
          disabled={!active || busy}
          onClick={() => fileRef.current?.click()}
        >
          用音频文件测试
        </button>
        <input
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
      </footer>
    </div>
  )
}

export default RealtimeVoiceDialog
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
