// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/* eslint-disable jsx-a11y/no-interactive-element-to-noninteractive-role -- AGENTS §4 结构性允许: 带 aria-orientation 的指针拖拽 role=separator 调整输入框高度, 读屏播报「分隔条、可调整」 */

import * as React from 'react'
import { Brush } from 'lucide-react'

import { cn } from '@/lib/utils'
import {
  applyPredictedEditActions,
  fetchPredictiveEdit,
  usePredictiveEditMetricSettlement,
  PREDICTIVE_EDIT_LANGUAGE,
  type PredictiveEditAction,
} from '@/lib/predictive-edit-api'
import { usePredictiveEditPrefsStore } from '@/stores/predictive-edit'
import { useAuthStore } from '@/stores/auth'
import { Tooltip } from '@/components/feedback'
import { shouldSubmitOnEnter } from './enter-submit-policy'
import {
  INITIAL_COMPOSITION_LATCH,
  isCompositionEndPress,
  noteCompositionEnd,
  noteCompositionStart,
  noteKeyDown,
  noteKeyUp,
} from '@ihui/shared/chat/enter-submit'
import { Button, TapTarget, Textarea } from '@ihui/ui-react'

// 2026-11-16 用户定档:输入不设字数上限(移除 MAX_LENGTH 截断),字符计数仅作参考。
const MAX_HEIGHT_PX = 320 // 拖拽上限,超出后内部滚动
// 2026-11-15 用户定档:默认高度 = 三整行正文(不预留底部统计条净空),字数统计固定在底栏。
// 渲染高度直接走 CSS 3lh(见 textarea 的 style),避免硬编码像素在字号缩放下错位。
const DEFAULT_LINES = 3
const FALLBACK_DEFAULT_HEIGHT_PX = DEFAULT_LINES * 20 // 未测到行高时的兜底(3 行正文)
/** 默认三行高度的像素值:只用于拖拽/键盘调整时的下限钳制(渲染本身走 CSS 3lh) */
function readThreeLineHeight(el: HTMLTextAreaElement | null): number {
  if (!el) return FALLBACK_DEFAULT_HEIGHT_PX
  // 计算值在字号缩放(--chat-input-scale)下会变,不能复用模块常量
  const lineHeight = Number.parseFloat(window.getComputedStyle(el).lineHeight)
  return Number.isFinite(lineHeight) && lineHeight > 0
    ? Math.ceil(lineHeight * DEFAULT_LINES)
    : FALLBACK_DEFAULT_HEIGHT_PX
}
// Predictive Edit(V3 #82,2026-10-25 接线):停笔 400ms 取一次建议。高频输入不打后端,
// 与 FIM 内联补全的 300ms 同族(输入区比编辑器慢一拍,给用户一个完整词的时间)。
const PREDICTIVE_EDIT_DEBOUNCE_MS = 400

/** WebInputCore 句柄 — 与原 textareaRef 等价(主组件通过 inputCoreRef.current 访问) */
export interface WebInputCoreHandle {
  focus: () => void
  setSelectionRange: (start: number, end: number) => void
  resize: () => void
  /** D36 翻历史多行首行判定:返回 textarea 当前光标位置(selectionStart) */
  getCaretPosition: () => number
}

/** WebInputCore props(契约对齐 packages/types MessageInputProps 核心字段)
 * 共享层 `<MessageInput>`(rn/taro)用相同 props 名,本组件是 web 端实现(react-native-web 未配置,
 * 不能直接 import @ihui/app;详细论证见 2026-07-29 方案 A)。
 * 职责:渲染 textarea + 字符计数 + 清除按钮
 * 不包含:slash 触发按钮、@ 文件提及、模型选择、语音输入(由主组件工具栏承担) */
interface WebInputCoreProps {
  text: string
  placeholder: string
  isStreaming: boolean
  onTextChange: (v: string) => void
  onSend: () => void
  onStop: () => void
  onClear: () => void
  /** 错误提示(可选,空字符串/null/undefined 时不渲染) */
  error?: string
  /** 翻译函数(主组件已 useTranslations('chat'),传入 t 即可;支持带插值参数) */
  t: (key: string, values?: Record<string, string | number>) => string
  /** 原生 change 事件(用于触发 slash/mention 面板) */
  onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void
  /** 原生 keydown 事件(用于 Shift+Tab 切换权限模式)。
   *  第二参是 G-844 的 IME 本地腿(compositionstart 已到、compositionend 未到),由组件内
   *  compositionstart/end 驱动 —— 该 state 住在本组件里,外部 handler 结构上取不到,
   *  这是它唯一可传的通道(上层要判组合期必须用它,不得单腿读 nativeEvent.isComposing)。 */
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>, localComposing: boolean) => void
  /** G-845:空输入框上按 Backspace 时删掉最后一个附件。返回 true = 确实消费了这一下(附件被摘掉);
   *  返回 false = 这一刻没有附件可摘,键原样交还。返回值语义与同族 contextSelector.handleKeyDown
   *  一致(消费方才短路),这样"没有附件"不会被 preventDefault 白白吃掉浏览器默认行为。
   *  附件清单与 remove 出口由上层持有(生产是 use-message-references),本组件只判前提。 */
  onRemoveLastAttachment?: () => boolean
  /** 原生 paste 事件(用于图片粘贴) */
  onPaste?: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void
  /** 发送按钮 tooltip(主组件传入对齐 aria-label) */
  sendLabel?: string
  /** 停止按钮 tooltip */
  stopLabel?: string
}

/** Web 端 MessageInput 实现(forwardRef,契约对齐 SharedMessageInputProps)
 * 渲染 textarea + 字符计数 + 清除按钮(2026-07-29 简化,发送/停止按钮在底栏)。
 * 内部托管 textarea ref + 固定三行高度(可拖拽/键盘调整),主组件通过 forwarded ref 调用
 * focus/setSelectionRange/resize(重新钳制拖拽高度)。 */
export const WebInputCore = React.forwardRef<WebInputCoreHandle, WebInputCoreProps>(
  function WebInputCore(
    {
      text,
      placeholder,
      onTextChange,
      onSend,
      onClear,
      error,
      onChange,
      onKeyDown,
      onRemoveLastAttachment,
      onPaste,
      isStreaming,
      // 2026-07-29 简化:sendLabel/stopLabel 在 web 端不再使用(发送/停止按钮已挪到外层 toolbar),
      // 保留在 props 契约里是为了和 packages/types SharedMessageInputProps 对齐(rn/taro 端仍用)。
      t,
      sendLabel: _sendLabel,
      stopLabel: _stopLabel,
    },
    ref,
  ) {
    const innerRef = React.useRef<HTMLTextAreaElement>(null)
    // G-844/G-815941 输入法组合态 —— 判据本体已上移到共享层 @ihui/shared/chat/enter-submit,
    // 这里只做装配:把 DOM 事件翻译成原语,再把裁决结果翻译回"吃/不吃这一下 Enter"。
    //
    // 为什么不能只靠 e.nativeEvent.isComposing(单腿):部分引擎的合成事件不带该标志。
    // 为什么本地腿还不够(腿三才是本票的漏点):部分引擎里"确认候选词"的那一次 Enter 排在
    // compositionend **之后**,此刻本地腿已被置回 false、事件腿也是 false,两腿并集放行
    // ⇒ 用拼音/假名打字时按 Enter 会把半成品发出去。
    //
    // 2026-11-26 根治:腿三原先等于 latch.justEnded(无条件),把"空格/数字键选词上屏 → 按 Enter
    // 发送"这条最常见的中文路径整条吃掉(用户看到的就是"输入完按 Enter 发不出去、要按第二次")。
    // 现在腿三改由 isCompositionEndPress 裁决:只拦与 compositionend 属于同一次物理按键的那一下
    // keydown —— 判据的两条腿是"按键抬起(keyup)立刻清闩锁"与"有效期上限兜底"。
    // 装配细节:compositionend 必须把 performance.now() 传进 noteCompositionEnd,
    // 否则判据只能退回保守档(见共享层注释),中文发送会复发。
    const [latch, setLatch] = React.useState(INITIAL_COMPOSITION_LATCH)
    // 预测式编辑只在输入框真正获得焦点(正在编辑)时触发：页面加载即恢复的历史草稿、
    // 收起的 AI 面板都不该在后台自动打 LLM 预测请求（此前首页每次加载都会发一条
    // /api/llm/fim/edit-intent 并等 1.5s+，白耗后端与主线程）。
    const [isInputFocused, setIsInputFocused] = React.useState(false)
    // 装配期取的是本次 keydown 之前的闩锁快照;消费(清闩锁)发生在判据之后,
    // 顺序与共享层用例「收尾闩锁消费过一次之后 ⇒ 恢复提交」一致。
    const isComposing = latch.active
    // V3 #82 两把钥匙之一(用户意志):设置页总开关关闭 ⇒ 本组件零请求、零建议。
    // 与「门槛位」(由后端 insufficient_context 判定)独立 —— 关 ≠ no_action,不折叠三态。
    const predictiveEditEnabled = usePredictiveEditPrefsStore((s) => s.enabled)
    // 预测式编辑必须登录:匿名访客在公开页(如资讯页)即使输入区有默认草稿,
    // 也不得发后台 POST edit-intent(否则 401 会把公开页弹成登录墙)。
    const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
    // 默认高度(2026-11-15):直接用 CSS 3lh(三倍行高),不落 React 状态
    // —— 热更新/字号缩放都不会残留旧像素值;拖拽后改用 px 覆盖。
    const [customHeight, setCustomHeight] = React.useState<number | null>(null)
    const dragStateRef = React.useRef<{ startY: number; startH: number } | null>(null)
    const clampHeight = (h: number) =>
      Math.min(MAX_HEIGHT_PX, Math.max(readThreeLineHeight(innerRef.current), h))
    const handleResizeStart = (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault()
      dragStateRef.current = {
        startY: e.clientY,
        startH: customHeight ?? readThreeLineHeight(innerRef.current),
      }
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    const handleResizeMove = (e: React.PointerEvent<HTMLButtonElement>) => {
      const drag = dragStateRef.current
      if (!drag) return
      // 向上拖 = 变高
      setCustomHeight(clampHeight(drag.startH + (drag.startY - e.clientY)))
    }
    const handleResizeEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
      dragStateRef.current = null
      e.currentTarget.releasePointerCapture?.(e.pointerId)
    }
    const handleResizeKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
      e.preventDefault()
      setCustomHeight((h) =>
        clampHeight((h ?? readThreeLineHeight(innerRef.current)) + (e.key === 'ArrowUp' ? 8 : -8)),
      )
    }
    const resize = React.useCallback(() => {
      // 字号缩放变更后重新钳制用户拖过的高度;默认高度由 CSS 3lh 自适应,无需状态参与。
      setCustomHeight((h) =>
        h === null
          ? null
          : Math.min(MAX_HEIGHT_PX, Math.max(readThreeLineHeight(innerRef.current), h)),
      )
    }, [])
    React.useImperativeHandle(
      ref,
      (): WebInputCoreHandle => ({
        focus: () => innerRef.current?.focus(),
        setSelectionRange: (s, e) => innerRef.current?.setSelectionRange(s, e),
        resize,
        getCaretPosition: () => innerRef.current?.selectionStart ?? 0,
      }),
      [resize],
    )
    // Predictive Edit(V3 #82,2026-10-25 接线):停笔 400ms 请求一次结构化编辑动作。
    // 降级纪律:失败/未判定(`no_action` / `undetermined` / `failed`)一律静默 —— 只让
    // 建议不出现,绝不弹错、绝不阻塞输入与发送;请求随下一次输入 abort(不追旧快照)。
    const [prediction, setPrediction] = React.useState<{
      document: string
      actions: PredictiveEditAction[]
      /** 观测面字段(model×scene 聚合用):实际模型 id 与后端测得的预测延迟。 */
      model?: string
      latencyMs?: number
    } | null>(null)
    React.useEffect(() => {
      if (
        !isAuthenticated ||
        !predictiveEditEnabled ||
        !isInputFocused ||
        isStreaming ||
        text.trim().length === 0
      ) {
        return
      }
      const snapshot = text
      const controller = new AbortController()
      const timer = setTimeout(() => {
        const cursor = Math.min(
          innerRef.current?.selectionStart ?? snapshot.length,
          snapshot.length,
        )
        void fetchPredictiveEdit(
          { content: snapshot, cursor, language: PREDICTIVE_EDIT_LANGUAGE },
          { signal: controller.signal },
        ).then((outcome) => {
          if (controller.signal.aborted) return
          // 三态原样消费:只有 suggested 上屏;其余三档都静默(undetermined 不冒充 no_action)。
          if (outcome.status === 'suggested') {
            setPrediction({
              document: snapshot,
              actions: outcome.actions,
              model: outcome.model,
              latencyMs: outcome.latencyMs,
            })
          }
        })
      }, PREDICTIVE_EDIT_DEBOUNCE_MS)
      return () => {
        clearTimeout(timer)
        controller.abort()
      }
    }, [text, isStreaming, predictiveEditEnabled, isAuthenticated, isInputFocused])
    // 接受率埋点(B01 票挖出的缺口,2026-10-27 接线):看板的 edit_intent 桶此前**没有生产者**
    // (全仓唯一上报点 CodeEditor.tsx:256 不带 scene ⇒ 全落缺省 completion 桶),
    // 因后端 `rate = accepted/suggestions` 且 suggestions 恒 0 ⇒ 预测器接受率恒空。
    // 终点结算(2026-10-31 抽共享):每条展示过的建议恰好终结于「应用」或「忽略」,
    // 两个终点各上报一次;判据唯一实现在 lib/predictive-edit-api 的结算器,
    // 编辑器内建议条(CUE 对齐)复用同一份,两处不许各写一套。
    const predictionVisible =
      prediction !== null &&
      prediction.document === text &&
      !isStreaming &&
      predictiveEditEnabled &&
      isAuthenticated
    const settleAccepted = usePredictiveEditMetricSettlement(prediction, predictionVisible)
    const applyPrediction = () => {
      if (!prediction || prediction.document !== text) return
      const next = applyPredictedEditActions(prediction.document, prediction.actions)
      setPrediction(null)
      if (next !== null && next !== text) {
        // 先以「应用」终结核对条目:否则紧随的隐藏结算会把同一条记成「忽略」。
        settleAccepted(prediction)
        onTextChange(next)
      }
    }
    // 清除按钮(2026-07-30 用户规则:挪回 textarea 右上角,用 Brush 清洁刷图标,
    // 仅 hover textarea 容器时悬浮显示,避免占用 toolbar 槽位)
    return (
      <div className="group relative px-1 pt-2">
        {/* 顶部拖拽手柄(2026-11-15):上下拖动调整输入区高度,键盘 ↑/↓ 每次 ±8px。
            2026-11-28:原生 title → 项目 Tooltip(§4 禁原生提示窗),并补键盘聚焦反馈。
            2026-12-11:中线必须压在输入卡 1px 描边的**中心**上。手柄 6px 高 ⇒ 半高 3px;
            描边半宽 0.5px;本站的相对定位父级是内容盒,其顶边已在描边内侧 1px ⇒
            top = -(3 + 0.5) = -3.5px。此前的 -top-1(-4px)多抬了 0.5px,100% 缩放下就是
            肉眼可见的"往上偏";改尺寸时这条算式必须同步。 */}
        <Tooltip content={t('resizeComposerHint')}>
          {/* 2026-12-13:这不是按钮,是「拖拽调节输入框高度」的分隔条。
              用 role="separator" 表达才对:读屏会念「分隔条、可调整」,
              而不是「按钮」;指针拖拽 + 上下方向键的交互一并保留。
              AGENTS §4 也把「带 aria-orientation 的指针交互 role=separator」列为结构性允许项。 */}
          <TapTarget asChild><button
            type="button"
            role="separator"
            aria-orientation="horizontal"
            aria-label={t('resizeComposerAria')}
            data-testid="composer-resize-handle"
            onPointerDown={handleResizeStart}
            onPointerMove={handleResizeMove}
            onPointerUp={handleResizeEnd}
            onPointerCancel={handleResizeEnd}
            onKeyDown={handleResizeKeyDown}
            className="absolute top-[-3.5px] left-1/2 z-10 h-1.5 w-14 -translate-x-1/2 cursor-ns-resize touch-none select-none rounded-md border border-line-container bg-card p-0 transition-colors hover:bg-accent focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
          /></TapTarget>
        </Tooltip>
        {/* Predictive Edit 建议条(2026-10-25 接线):仅 suggested 且草稿未变时出现。
            no_action / undetermined / failed 都不渲染任何东西 —— 预测失败对用户不可见。
            渲染条件与接受率埋点的「展示中」判据同源(predictionVisible),两处不许各写一份。 */}
        {predictionVisible ? (
          <div
            data-testid="predictive-edit-suggestion"
            className="mb-1 flex items-center gap-2 rounded-md px-2 py-1 text-size-caption text-muted-foreground"
          >
            <span aria-live="polite" className="min-w-0 flex-1 truncate">
              {t('predictiveEditHint')}
            </span>
            <Button variant="ghost" size="auto" padX="1.5" padY="0.5"
              type="button"
              aria-label={t('predictiveEditApply')}
              onClick={applyPrediction}
              className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal shrink-0 rounded-md .5 text-primary transition-colors hover:bg-accent"
            >
              {t('predictiveEditApply')}
            </Button>
          </div>
        ) : null}
        <Textarea
          ref={innerRef}
          value={text}
          onChange={(e) => {
            // 2026-11-16 用户定档:不再截断,输入多少就是多少。
            onTextChange(e.target.value)
            onChange?.(e)
          }}
          onKeyDown={(e) => {
            // 判序(G-843):先透传外部,外部握有否决权 —— 该顺序本身是被测契约,见
            // __tests__/web-input-core-enter-key-ordering.test.tsx。"该不该吃这一下 Enter"
            // 的全部判据住在 shouldSubmitOnEnter(共享层,G-844 三条 IME 腿 + 空内容并在其中),
            // 组件只做装配。
            //
            // 第二参把 IME 本地腿交给外部(G-862):上层要在 contextSelector 之前判组合期,
            // 而该 state 住在这里,外部结构上取不到 —— 只透传事件腿会让上层单腿。
            onKeyDown?.(e, isComposing)
            const submit = shouldSubmitOnEnter({
              key: e.key,
              shiftKey: e.shiftKey,
              defaultPrevented: e.defaultPrevented,
              localComposing: latch.active,
              nativeComposing: e.nativeEvent.isComposing,
              // 腿三:只挡"与 compositionend 同一次按键"的那一下(见组件头注释与共享层
              // isCompositionEndPress)。不得退回 latch.justEnded —— 那会把中文发送整条废掉。
              justEndedComposing: isCompositionEndPress(latch, performance.now()),
              // 腿四:旧引擎在 IME 处理期给 keyCode 229,这类 keydown 一律不提交。
              imeKeyCode229: e.nativeEvent.keyCode === 229,
              // 空命令 + 无输入不提交(落回 awaiting/空态)。web 的 awaiting 队列在
              // use-message-send 内,这里只保证不发出空消息。
              hasContent: text.trim().length > 0,
            })
            // 闩锁消费:任意一次 keydown 都消费(不限 Enter),否则合成收尾后先按了别的键时
            // 闩锁会一直挂着,挡住下一次本该生效的提交。放在判据之后 —— 这一次 keydown
            // 要先按"闩锁仍在"裁决,消费只影响下一次。
            setLatch(noteKeyDown(latch))
            if (submit) {
              e.preventDefault()
              onSend()
              return
            }
            // G-845:空输入框上按 Backspace 删最后一个附件(上游 prompt-input-textarea.tsx:65-71;
            // 同族先例 slash-command-palette.tsx:267「空 query + Backspace 退回上一模式」)。
            // 三条前提缺一不可,否则一律交还浏览器/文本编辑的默认语义:
            //  - 文本为空(非空时 Backspace 属于删字符,绝不能顺手删附件)
            //  - IME 三条腿都清(组合期的 Backspace 归输入法,部分引擎用它取消候选窗;
            //    收尾闩锁也一并算上 —— 那一次 keydown 同样属于输入法)
            //  - 外部未 preventDefault(外部握有否决权,与 Enter 同一判序)
            // 回调返回 false(这一刻没有附件可摘)⇒ 不消费,键原样交还。
            if (
              e.key === 'Backspace' &&
              text.length === 0 &&
              !(latch.active || latch.justEnded || e.nativeEvent.isComposing) &&
              !e.defaultPrevented &&
              onRemoveLastAttachment?.()
            ) {
              e.preventDefault()
            }
          }}
          onCompositionStart={() => setLatch(noteCompositionStart())}
          onCompositionEnd={() => {
            // 收尾时刻是腿三判据的唯一输入:不传就只剩保守档,中文"上屏后第一次 Enter"会被吃掉。
            setLatch(noteCompositionEnd(performance.now()))
          }}
          onKeyUp={() => {
            // 按键抬起 = "结束输入法的那一次按键"已经完整发生:立刻清闩锁,下一次 Enter 就是发送。
            // 用函数式 setState 吃恒等转移(闩锁未置起时引用不变)⇒ 普通打字零额外渲染。
            setLatch(noteKeyUp)
          }}
          onPaste={onPaste}
          onFocus={() => setIsInputFocused(true)}
          onBlur={() => setIsInputFocused(false)}
          placeholder={placeholder}
          rows={DEFAULT_LINES}
          aria-label={placeholder}
          // 默认三行由 CSS 3lh 直接给出(字号缩放自动跟随);拖拽后改用 px 覆盖。
          style={{ height: customHeight ?? '3lh', maxHeight: MAX_HEIGHT_PX }}
          className={cn(
            // 外层 .ai-input-shell 已承担唯一描边/聚焦环;本组件由 InputShellProvider 包裹,
            // 共享 Textarea 会自动切到无描边/无阴影/无聚焦轮廓形态,这里不再手写 border-0 覆写。
            'thin-scroll block w-full resize-none overflow-y-auto bg-transparent text-body leading-snug',
            'placeholder:text-muted-foreground/70',
            // 纵向内边距归零:首行文字从外层 pt-2(8px)起排,与右上角 top-1 的 24px 清除钮中心同线,
            // 三行文本也能完整落在 3lh 高度内;否则共享 Textarea 的 py-2 会把首行压低 8px。
            'py-0',
            // pr-3 给滚动条留位(原生滑块约 10px),正文不钻到滑块下面。
            'pr-3',
          )}
        />
        {/* 清除按钮:仅 hover textarea 容器时显示,有内容时渲染,
          流式时禁用(不与 Stop 按钮冲突,流式时清空草稿语义模糊)。
          位置:textarea 右上角 absolute。right-3(12px):24px 清除钮中心与下方 32px 发送钮中心
          同落在距外壳右缘 24px 的竖线上;top-1(4px):钮中心与 py-0 后首行文字行盒中心同线。
          不挡字符计数(字符计数在 bottom-0)。 */}
        {text.length > 0 && (
          <Tooltip content={t('clearInputTitle')}>
            <span className="absolute right-3 top-1 inline-flex">
              <Button
                size="icon-xs"
                aria-label={t('clearInputAriaLabel')}
                onClick={onClear}
                disabled={isStreaming}
                className={cn(
                  // bg-card:悬浮到正文上时用卡片底色遮住其后的文字,避免图标和文字叠在一起
                  'bg-card',
                  'transition-opacity',
                  'opacity-0 hover:bg-accent hover:text-accent-foreground',
                  'group-hover:opacity-100 touch-reveal focus-visible:opacity-100',
                )}
                variant="icon-muted"
              >
                <Brush aria-hidden="true" />
              </Button>
            </span>
          </Tooltip>
        )}
        {/* 字符计数(2026-09-30 立):空输入时不渲染 —— 对齐统一规范
            不应有任何常驻杂讯;有内容后才出现。
            2026-11-16 用户定档:不再显示上限(输入不设限),且鼠标移入输入区域时才显隐式出现
            (group-hover),无 hover 时完全隐藏。bg-card 不透明底负责遮挡,
            right-3 让 badge 内文字右缘与正文/发送箭头右缘同线。 */}
        {text.length > 0 && (
          <div className="pointer-events-none absolute bottom-0 left-3 right-3 flex justify-end">
            <span
              aria-live="polite"
              className="ui-chip whitespace-nowrap rounded-md bg-card px-1 text-size-badge tabular-nums text-muted-foreground/60 opacity-0 transition-opacity group-hover:opacity-100"
            >
              {t('charCount', { count: text.length })}
            </span>
          </div>
        )}
        {error ? <p className="mt-1 text-label text-destructive">{error}</p> : null}
      </div>
    )
  },
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
