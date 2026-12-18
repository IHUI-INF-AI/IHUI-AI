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
 *
 * 2026-12-04 视觉重做:把"一个会呼吸的灰球"升级成"一片会回应的声场"——
 * 状态色光斑铺底、核心球内嵌音量波形、说话时向外扩散细环、字幕拆成
 * "你说 / 回复"两张卡片。动效只用 transform/opacity(手机不抖),
 * 所有动画都跟随同一个 level 变量,不会各演各的。
 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'

import { createPortal } from 'react-dom'
import { AudioLines, Mic, Square, X } from 'lucide-react'
import { useRealtimeVoice, type RealtimeVoiceState } from '@/hooks/use-realtime-voice'
import { cn } from '@/lib/utils'

const STATE_TEXT_KEYS: Record<RealtimeVoiceState, string> = {
  idle: 'stateIdle',
  connecting: 'stateConnecting',
  listening: 'stateListening',
  thinking: 'stateThinking',
  speaking: 'stateSpeaking',
  error: 'stateError',
}

const STATE_HINT_KEYS: Record<RealtimeVoiceState, string> = {
  idle: 'hintIdle',
  connecting: 'hintConnecting',
  listening: 'hintListening',
  thinking: 'hintThinking',
  speaking: 'hintSpeaking',
  error: 'hintError',
}

/**
 * 状态色:光斑、球体、波纹、状态点共用一组,保证"光色即状态"只有一处定义。
 * soft 给大面积光晕(高亮度低饱和),core 给球体实面,line 给扩散细环。
 */
const STATE_TONE: Record<
  RealtimeVoiceState,
  { soft: string; core: string; dot: string; line: string }
> = {
  idle: {
    soft: 'bg-muted',
    core: 'bg-foreground',
    dot: 'bg-muted-foreground',
    line: 'border-line-container-strong',
  },
  connecting: {
    soft: 'bg-amber-400',
    core: 'bg-amber-400',
    dot: 'bg-amber-400',
    line: '',
  },
  listening: {
    soft: 'bg-emerald-400',
    core: 'bg-emerald-500',
    dot: 'bg-emerald-500',
    line: '',
  },
  thinking: {
    soft: 'bg-sky-400',
    core: 'bg-sky-500',
    dot: 'bg-sky-500',
    line: '',
  },
  speaking: {
    soft: 'bg-violet-500',
    core: 'bg-violet-500',
    dot: 'bg-violet-500',
    line: '',
  },
  error: {
    soft: 'bg-destructive',
    core: 'bg-destructive',
    dot: 'bg-destructive',
    line: '',
  },
}

/** 波形竖条的固定权重:中间高两侧低,像一段被压扁的频谱,不做真随机(每帧乱跳很廉价) */
const WAVE_WEIGHTS = [0.3, 0.52, 0.78, 0.96, 1, 0.96, 0.78, 0.52, 0.3]

export interface RealtimeVoiceDialogProps {
  open: boolean
  onClose: () => void
}

export function RealtimeVoiceDialog({ open, onClose }: RealtimeVoiceDialogProps) {
  const t = useTranslations('realtimeVoice')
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
  const tone = STATE_TONE[voice.state]

  // 球随音量呼吸:说话时幅度压在 0.55~1.0(避免爆音式抽动),静候时留一点微起伏,让人知道它在
  const level = voice.state === 'speaking' ? 0.55 + voice.volume * 0.45 : 0.18 + voice.volume * 0.82
  const scale = 0.9 + level * 0.16
  // 波形的能量:说话/聆听取实时音量,其余状态给一个极小的静态基线(一排静止的 EQ)
  const waveEnergy =
    voice.state === 'speaking' || voice.state === 'listening' ? Math.max(0.1, level) : 0.12

  const heardText = voice.transcript
  const saidText = voice.speakingText || voice.reply

  return createPortal(
    <div
      className="fixed inset-0 z-modal flex flex-col overflow-hidden bg-background"
      data-testid="realtime-voice-root"
    >
      {/* 声场底光:一大团状态色,只做 opacity/transform,不用遮罩渐变 */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className={cn(
            'absolute left-1/2 top-[34%] h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-2xl blur-[120px] transition-colors duration-700',
            tone.soft,
          )}
          style={{
            opacity: 0.1 + level * 0.16,
            transform: `translate(-50%, -50%) scale(${0.92 + level * 0.12})`,
            transition: 'opacity 220ms ease-out, transform 220ms ease-out',
          }}
        />
        {/* 顶部压一层极淡的卡面色,让状态胶囊与顶栏有落脚的"纸面" */}
        <div className="absolute inset-x-0 top-0 h-32 bg-card/50 dark:bg-card/30" />
      </div>

      {/* 顶栏:左品牌、右关闭 */}
      <header
        className="relative z-10 flex items-center justify-between px-4"
        style={{ paddingTop: 'max(0.9rem, env(safe-area-inset-top))' }}
      >
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-card shadow-elevation-sm">
            <AudioLines className="h-4 w-4 text-foreground" aria-hidden />
          </span>
          <span className="text-size-body-sm font-semibold tracking-wide text-foreground">
            {t('title')}
          </span>
        </div>
        {/* 40px 圆形容器刻意配 16px 图标 —— 与左侧 h-8 w-8 圆标里的 AudioLines(16px)同高,
            视觉重量才匹配。故用 icon-xl(40px)档 + [&_svg]:size-4 覆盖补偿,不换档。 */}
        <Button
          size="icon-xl"
          variant="icon-muted"
          aria-label={t('closeAria')}
          className="rounded-md border border-line-divider bg-card text-muted-foreground shadow-elevation-sm transition-transform active:scale-95 [&_svg]:size-4"
          onClick={() => {
            voice.stop()
            onClose()
          }}
        >
          <X />
        </Button>
      </header>

      {/* 状态胶囊:一个会呼吸的色点 + 一句话 */}
      <div className="relative z-10 mt-4 flex justify-center">
        <div className="inline-flex items-center gap-2 rounded-md bg-card px-3.5 py-1.5 shadow-elevation-sm">
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              tone.dot,
              (voice.state === 'listening' || voice.state === 'connecting') && 'animate-pulse',
            )}
          />
          <span className="text-size-label font-medium tracking-wide text-foreground/80">
            {t(STATE_TEXT_KEYS[voice.state])}
          </span>
        </div>
      </div>

      {/* 主视觉:三层光晕 + 核心球 + 波形 + 说话时向外扩散的细环 */}
      <div className="relative z-10 flex min-h-[11rem] flex-1 items-center justify-center">
        <div
          aria-hidden
          className={cn(
            'pointer-events-none absolute h-56 w-56 rounded-2xl blur-3xl transition-colors duration-500',
            tone.soft,
          )}
          style={{
            opacity: 0.18 + level * 0.26,
            transform: `scale(${0.95 + level * 0.1})`,
            transition: 'opacity 200ms ease-out, transform 200ms ease-out',
          }}
        />
        <div
          aria-hidden
          className={cn(
            'pointer-events-none absolute h-40 w-40 rounded-2xl blur-2xl transition-colors duration-500',
            tone.soft,
          )}
          style={{
            opacity: 0.28 + level * 0.24,
            transform: `scale(${0.98 + level * 0.04})`,
            transition: 'opacity 200ms ease-out, transform 200ms ease-out',
          }}
        />

        {/* 只在它说话时向外扩两圈细环:像声音推开的空气 */}
        {voice.state === 'speaking' ? (
          <>
            <span
              aria-hidden
              className={cn(
                'pointer-events-none absolute h-40 w-40 animate-ping rounded-2xl border border-line-container',
                tone.line,
              )}
              style={{ animationDuration: '2.6s' }}
            />
            <span
              aria-hidden
              className={cn(
                'pointer-events-none absolute h-40 w-40 animate-ping rounded-2xl border border-line-container',
                tone.line,
              )}
              style={{ animationDuration: '2.6s', animationDelay: '1.3s' }}
            />
          </>
        ) : null}

        {/* 核心球:实面 + 左上角高光 + 内嵌波形 */}
        <div
          className={cn(
            'relative flex h-40 w-40 items-center justify-center overflow-hidden rounded-2xl transition-colors duration-500',
            tone.core,
          )}
          style={{
            transform: `scale(${scale})`,
            transition: 'transform 200ms ease-out',
            /* 豁免类别:内发光边(顶部高光描边);外投影走统一 elevation 档位 */
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.28), var(--shadow-elevation-lg)',
          }}
        >
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-2xl"
            style={{
              background:
                'radial-gradient(120% 120% at 30% 18%, rgba(255,255,255,0.38), transparent 58%)',
            }}
          />
          <div className="relative flex h-14 items-center gap-1.5" aria-hidden>
            {WAVE_WEIGHTS.map((weight, index) => {
              const height = 5 + waveEnergy * 44 * weight
              return (
                <span
                  key={index}
                  className={cn(
                    'w-[3px] rounded-xs',
                    voice.state === 'idle' ? 'bg-background' : 'bg-white/90',
                    voice.state === 'thinking' && 'animate-pulse',
                  )}
                  style={{
                    height: `${height}px`,
                    transition: 'height 140ms ease-out',
                    animationDelay: voice.state === 'thinking' ? `${index * 90}ms` : undefined,
                  }}
                />
              )
            })}
          </div>
        </div>
      </div>

      {/* 字幕:用户一句、助手一段,各自一张卡片 */}
      <div className="relative z-10 max-h-[42vh] space-y-3 overflow-y-auto px-5 pb-1">
        {heardText ? (
          <div className="mx-auto max-w-md rounded-2xl bg-card px-4 py-3">
            <p className="text-size-badge font-semibold tracking-[0.12em] text-muted-foreground/60">
              {t('youSaid')}
            </p>
            <p className="mt-1 line-clamp-2 text-size-body leading-relaxed text-muted-foreground">
              {heardText}
            </p>
          </div>
        ) : null}

        {saidText ? (
          <div className="mx-auto max-w-md rounded-2xl bg-card px-5 py-4 shadow-elevation-md">
            <p className="text-size-badge font-semibold tracking-[0.12em] text-muted-foreground/60">
              {t('reply')}
            </p>
            <p className="mt-1.5 line-clamp-5 whitespace-pre-wrap text-size-title-lg font-medium leading-[1.65] text-foreground">
              {saidText}
            </p>
          </div>
        ) : (
          <p className="pt-1 text-center text-size-body leading-relaxed text-muted-foreground">
            {t(STATE_HINT_KEYS[voice.state])}
          </p>
        )}

        {voice.errorText ? (
          <p className="mx-auto max-w-md rounded-xl bg-danger-tint px-3 py-2 text-center text-size-label leading-relaxed text-destructive">
            {voice.errorText}
          </p>
        ) : null}
      </div>

      {/* 底部:主按钮 + 打断 + 指标 + 自测 */}
      <footer
        className="relative z-10 flex flex-col items-center gap-3 px-6 pt-5"
        style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
      >
        <div className="relative">
          {/* 外延的淡色底盘:给主按钮一点"厚度",不用描边(描边不得取墨档) */}
          <span
            aria-hidden
            className="pointer-events-none absolute -inset-2 rounded-2xl bg-cta/5"
          />
          {/* button-exempt: 72px 圆角语音主钮，非标准按钮档，走原生 button（门 361 对原生自绘豁免） */}
          <button
            type="button"
            aria-label={active ? t('endAria') : t('startAria')}
            disabled={voice.state === 'connecting'}
            className="relative flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-md bg-cta text-cta-foreground shadow-elevation-xl transition-transform active:scale-95 disabled:opacity-40"
            onClick={() => {
              if (active) voice.stop()
              else void voice.start()
            }}
          >
            {active ? (
              <Square className="h-6 w-6" fill="currentColor" strokeWidth={0} />
            ) : (
              <Mic className="h-7 w-7" />
            )}
          </button>
        </div>

        {active ? (
          <Button
            variant="outline"
            type="button"
            className="rounded-md border border-line-container bg-card px-5 py-1.5 text-size-body-sm font-medium text-foreground shadow-elevation-sm transition-transform active:scale-95"
            onClick={voice.interrupt}
          >
            {t('interrupt')}
          </Button>
        ) : null}

        {voice.metrics ? (
          <p className="text-size-caption tabular-nums tracking-wide text-muted-foreground/80">
            {t('firstAudioLabel')}{' '}
            {firstAudio === null || firstAudio === undefined
              ? t('noAudio')
              : t('msValue', { ms: firstAudio })}{' '}
            · {t('audioSegments', { count: voice.metrics.segments })} ·{' '}
            {t('totalDuration', { ms: voice.metrics.totalMs })}
          </p>
        ) : null}

        <button
          type="button"
          className="text-size-caption text-muted-foreground/60 underline-offset-4 transition-colors hover:text-muted-foreground hover:underline disabled:opacity-40"
          disabled={!active || busy}
          onClick={() => fileRef.current?.click()}
        >
          {t('testWithAudio')}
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
    </div>,
    // 2026-12-03:必须挂 body。宿主是输入区工具栏,而 `.ai-input-toolbar` 带
    // container-type: inline-size(容器查询降级阶梯)—— CSS Containment 规范规定
    // 这类元素会成为 position:fixed 的包含块,inset-0 于是退化成"相对工具栏 400×360",
    // 浮层缩成右下角一小块(实测 rect 384×346 @ (84,279))。挂 body 后恢复正常全屏。
    document.body,
  )
}

export default RealtimeVoiceDialog
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
