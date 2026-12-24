// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { streamChat, formatSSEError } from '@ihui/api-client'
import { toast } from '@/components/common'

import { useInlineEditStore, type InlineEditSelection } from '@/stores/inline-edit'
import { useChatStore } from '@/stores/chat'
import { useAuthStore } from '@/stores/auth'
import { useAiPanelStore } from '@/stores/ai-panel'
import { loadDesktopCustomInstructionsDirective } from '@/lib/desktop-custom-instructions'

/**
 * Inline Edit hook:Cmd+K 选区修改流程。
 *
 * 流程:
 * 1. CodeEditor 通过 registerApplyPatchCallback + window 'global-shortcut:inline-edit' 事件桥接
 * 2. 当事件触发时,CodeEditor 自身把当前选区 push 到 store(useInlineEditStore.open)
 * 3. 用户在 InlineEditDialog 输入指令 → startEdit(instruction)
 * 4. startEdit 调 streamChat 流式生成 patch,onDelta 累积到 store.generatedPatch
 * 5. 用户 Accept → store.acceptPatch() → callback 替换 Monaco 选区文本
 *
 * 2026-09-09 1-6 多轮迭代升级:done 态用户可继续输入指令,新一轮以
 * 上一轮生成结果为基础代码,并把本轮会话内全部 instruction→patch 轮次
 * (store.turns)作为多轮 messages 上下文发给模型,实现链式迭代修改
 * (遵循统一工程规范)。Accept 应用的是最新一轮结果。
 *
 * 注意:窗口事件 'global-shortcut:inline-edit' 由 use-global-shortcuts /
 * use-ide-shortcuts 在编辑器聚焦时派发。
 */

/** 从 AI 流输出中提取代码块内容(AI 通常以 ```lang\n...\n``` 包裹) */
function extractCodeBlock(raw: string): string {
  if (!raw) return ''
  // 优先匹配带语言标签的代码块
  const fenced = raw.match(/```[\w-]*\r?\n([\s\S]*?)```/)
  if (fenced && fenced[1] !== undefined) return fenced[1].replace(/\r?\n$/, '')
  // 无代码块围栏 → 直接返回原文本(已剥除首尾空白)
  return raw.trim()
}

export function useInlineEdit() {
  const abortRef = React.useRef<AbortController | null>(null)

  /** 触发 AI 生成 patch:流式调用 streamChat(多轮:done 态继续输入即 follow-up) */
  const startEdit = React.useCallback(async (instruction: string) => {
    const store = useInlineEditStore.getState()
    const selection = store.selection
    if (!selection || !instruction.trim()) return

    // 中断上一次未完成的请求
    if (abortRef.current) abortRef.current.abort()
    const controller = new AbortController()
    abortRef.current = controller

    // 多轮上下文(1-6):done 态继续输入时,基础代码为上一轮生成结果
    const priorTurns = store.turns
    const baseCode = priorTurns.length > 0 ? store.generatedPatch : selection.selectedText

    store.setStatus('loading')
    store.setError(null)
    store.setGeneratedPatch('')

    const model = useChatStore.getState().currentModel
    const modelChannel = useChatStore.getState().currentModelChannel
    const userId = useAuthStore.getState().user?.id ?? ''
    const workspacePath = useAiPanelStore.getState().activeWorkspace?.path
    // 2026-12-24(官方 Skydive 对齐第六批):IDE 行内改写属于工具型调用,
    // 同样附加桌面端自定义长期指令;普通浏览器/旧壳返回空串,请求体不变。
    const desktopCustomInstructions = await loadDesktopCustomInstructionsDirective()

    const buildUserPrompt = (code: string, instr: string) =>
      [
        '请修改以下选中代码,按照用户指令:' + instr,
        '',
        '选中代码:',
        '```' + (selection.language || ''),
        code,
        '```',
        '',
        '请输出修改后的完整代码块(用 ``` 包裹),不要解释。',
      ].join('\n')

    // 多轮 messages:历史轮次展开为 user(指令+当时的代码)/assistant(修改结果) 消息对,
    // 末尾附本轮指令(以最新代码为基础),模型可感知完整迭代链
    const messages: { role: 'user' | 'assistant'; content: string }[] = []
    let prevCode = selection.selectedText
    for (const turn of priorTurns) {
      messages.push({ role: 'user', content: buildUserPrompt(prevCode, turn.instruction) })
      messages.push({ role: 'assistant', content: '```\n' + turn.patch + '\n```' })
      prevCode = turn.patch
    }
    messages.push({ role: 'user', content: buildUserPrompt(baseCode, instruction) })

    let raw = ''
    try {
      await streamChat({
        model,
        // 2026-12-03:行内编辑同样跟随当前模型通道;未选模型/auto 恒走平台腿。
        channel: model && model !== 'auto' ? modelChannel : 'platform',
        messages,
        signal: controller.signal,
        metadata: {
          userId,
        },
        workspacePath,
        ...(desktopCustomInstructions
          ? { extraBody: { systemPrompt: desktopCustomInstructions } }
          : {}),
        // 2026-08-16 修复:显式声明流式,避免后端/中间件对 request.stream 做严格字段检测时关闭 SSE。
        stream: true,
        onDelta: (delta) => {
          raw += delta
          // 实时更新 store(展示流式输出)
          useInlineEditStore.getState().setGeneratedPatch(raw)
        },
        onDone: () => {
          const final = extractCodeBlock(raw)
          const s = useInlineEditStore.getState()
          s.setGeneratedPatch(final)
          s.setStatus('done')
          // 提交本轮记录(供下一轮多轮上下文),清空指令输入框供 follow-up
          s.commitTurn({ instruction, patch: final })
          s.setInstruction('')
        },
        onError: (errMsg, info) => {
          const s = useInlineEditStore.getState()
          s.setStatus('error')
          s.setError(errMsg)
          // info 必须透传:errorCode 是"厂商账号额度耗尽"等稳定码的唯一判据
          // (ai-service 未登记该码,HTTP 仍回落默认 502,按状态码分类会被误判成"稍后重试")
          const f = formatSSEError(new Error(errMsg), info)
          toast.error(f.title, { description: toUserFriendlyMessage(f) })
        },
      })
    } catch (err) {
      // AbortError 是用户主动取消,静默
      if (err instanceof DOMException && err.name === 'AbortError') return
      const s = useInlineEditStore.getState()
      const f = formatSSEError(err)
      s.setStatus('error')
      s.setError(f.message)
      toast.error(f.title, { description: toUserFriendlyMessage(f) })
    } finally {
      if (abortRef.current === controller) abortRef.current = null
    }
  }, [])

  /** 中断当前生成 */
  const abort = React.useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort()
      abortRef.current = null
    }
    useInlineEditStore.getState().setStatus('idle')
  }, [])

  /** 接受 patch:委托给 store(由 store 调 applyPatchCallback) */
  const acceptPatch = React.useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort()
      abortRef.current = null
    }
    useInlineEditStore.getState().acceptPatch()
  }, [])

  /** 拒绝 patch */
  const rejectPatch = React.useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort()
      abortRef.current = null
    }
    useInlineEditStore.getState().rejectPatch()
  }, [])

  /**
   * 打开对话框:由 CodeEditor 在收到 'global-shortcut:inline-edit' 事件时调用。
   * selection 来自 Monaco editor.onDidChangeCursorSelection 的最新值。
   */
  const openInlineEdit = React.useCallback((selection: InlineEditSelection) => {
    if (abortRef.current) {
      abortRef.current.abort()
      abortRef.current = null
    }
    useInlineEditStore.getState().open(selection)
  }, [])

  /** 关闭对话框 */
  const closeInlineEdit = React.useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort()
      abortRef.current = null
    }
    useInlineEditStore.getState().close()
  }, [])

  // 卸载时中断未完成的请求
  React.useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort()
    }
  }, [])

  return {
    startEdit,
    abort,
    acceptPatch,
    rejectPatch,
    openInlineEdit,
    closeInlineEdit,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
