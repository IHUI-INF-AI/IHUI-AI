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
import { useRealtimeVoice, type RealtimeVoiceState } from '@/hooks/use-realtime-voice'

const STATE_TEXT: Record<RealtimeVoiceState, string> = {
  idle: '待命',
  connecting: '连接中…',
  listening: '聆听中',
  thinking: '思考中…',
  speaking: '正在说…',
  error: '出错了',
}

const STATE_DOT: Record<RealtimeVoiceState, string> = {
  idle: 'bg-muted-foreground',
  connecting: 'bg-amber-500',
  listening: 'bg-emerald-500',
  thinking: 'bg-sky-500',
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

  return (
    <div className="fixed inset-0 z-modal flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-4 shadow-elevation-xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className={`inline-block h-2.5 w-2.5 rounded-full ${STATE_DOT[voice.state]}`} />
            <span className="text-sm font-medium text-foreground">
              实时语音对话 · {STATE_TEXT[voice.state]}
            </span>
          </div>
          <button
            type="button"
            className="rounded-md px-2 py-1 text-sm text-muted-foreground hover:bg-muted"
            onClick={() => {
              voice.stop()
              onClose()
            }}
          >
            关闭
          </button>
        </div>

        <div className="mt-3 min-h-28 rounded-xl border border-border bg-background p-3 text-sm">
          {voice.transcript ? (
            <p className="text-muted-foreground">你说：{voice.transcript}</p>
          ) : (
            <p className="text-muted-foreground">还没听到你说的话。</p>
          )}
          {voice.reply ? (
            <p className="mt-2 whitespace-pre-wrap text-foreground">{voice.reply}</p>
          ) : null}
        </div>

        {voice.errorText ? (
          <p className="mt-2 text-xs text-destructive">{voice.errorText}</p>
        ) : null}

        {voice.metrics ? (
          <p className="mt-2 text-xs text-muted-foreground">
            首响 {firstAudio === null || firstAudio === undefined ? '无音频' : `${firstAudio} 毫秒`}{' '}
            · 音频 {voice.metrics.segments} 段 · 全程 {voice.metrics.totalMs} 毫秒 · 帧{' '}
            {voice.metrics.frames}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="rounded-lg bg-cta px-3 py-2 text-sm font-medium text-cta-foreground disabled:opacity-50"
            disabled={active || busy}
            onClick={() => {
              setBusy(true)
              void voice.start().finally(() => setBusy(false))
            }}
          >
            开始对话
          </button>
          <button
            type="button"
            className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-50"
            disabled={!active}
            onClick={voice.interrupt}
          >
            打断
          </button>
          <button
            type="button"
            className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-50"
            disabled={!active}
            onClick={voice.stop}
          >
            结束
          </button>
          <button
            type="button"
            className="rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground disabled:opacity-50"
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
        </div>

        <p className="mt-3 text-caption leading-relaxed text-muted-foreground">
          说话时服务端按静音自动断句，回复分句边合成边播；打断会先停本地播放再通知服务端。
        </p>
      </div>
    </div>
  )
}

export default RealtimeVoiceDialog
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
