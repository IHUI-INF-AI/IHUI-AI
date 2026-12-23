// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Button } from '@ihui/ui-react'
import { ErrorState } from '@/components/common/ErrorState'
import { Bot } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useChatStore } from '@/stores/chat'

interface WorkspaceErrorBoundaryProps {
  children: React.ReactNode
  /** 路由等外部复位键变化时，自动清掉上一页的异常态 */
  resetKey?: string
}

interface WorkspaceErrorBoundaryState {
  hasError: boolean
  errorMessage: string
  componentStack: string
  aiHandedOff: boolean
}

const MAX_STACK_CHARS = 1200

export function buildWorkspaceErrorPrompt(input: {
  errorMessage: string
  componentStack?: string
  path?: string
}): string {
  const path = (input.path || '/').slice(0, 200)
  const message = (input.errorMessage || '未知错误').trim().slice(0, 500)
  const stack = (input.componentStack || '').trim().slice(0, MAX_STACK_CHARS)
  return [
    '当前工作区页面出现渲染异常，请先判断最可能的原因，再给出可以直接执行的修复步骤。',
    `页面路径：${path}`,
    `错误信息：${message}`,
    stack ? `组件调用路径：\n${stack}` : '组件调用路径：暂未采集到',
  ].join('\n')
}

export function handoffWorkspaceErrorToAi(input: {
  errorMessage: string
  componentStack?: string
  path?: string
}): void {
  const path =
    input.path ??
    (typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/')
  const prompt = buildWorkspaceErrorPrompt({
    errorMessage: input.errorMessage,
    componentStack: input.componentStack,
    path,
  })
  useChatStore.setState({ draftInput: prompt, draftAutoSend: true })
  useAiPanelStore.getState().openPanel()
}


/** 错误兜底 UI 单独作为函数组件, 以便使用 next-intl 翻译(类组件 render 不能调用 Hook)。 */
function WorkspaceErrorFallback({
  aiHandedOff,
  onRetry,
  onAskAi,
}: {
  aiHandedOff: boolean
  onRetry: () => void
  onAskAi: () => void
}) {
  const t = useTranslations('workspaceError')
  return (
    <div
      data-workspace-error-fallback=""
      className="flex min-h-0 flex-1 flex-col items-center justify-center p-6"
    >
      <ErrorState
        message={t('title')}
        hint={t('hint')}
        onRetry={onRetry}
        retryLabel={t('retry')}
        actions={
          <>
            <Button variant="outline" onClick={() => window.location.reload()}>
              {t('refresh')}
            </Button>
            <Button data-workspace-error-ai="" onClick={onAskAi} disabled={aiHandedOff}>
              <Bot className="h-4 w-4" />
              {aiHandedOff ? t('aiHandedOff') : t('askAi')}
            </Button>
          </>
        }
      />
    </div>
  )
}

/**
 * 工作区页面错误隔离边界。
 * 页面组件渲染异常时只在当前工作区显示兜底与重试入口，
 * 侧栏、顶栏、AI 面板和已打开标签保持可用。
 */
export class WorkspaceErrorBoundary extends React.Component<
  WorkspaceErrorBoundaryProps,
  WorkspaceErrorBoundaryState
> {
  state: WorkspaceErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    componentStack: '',
    aiHandedOff: false,
  }

  static getDerivedStateFromError(error: Error): WorkspaceErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || String(error || '未知错误'),
      componentStack: '',
      aiHandedOff: false,
    }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    this.setState({
      errorMessage: error?.message || String(error || '未知错误'),
      componentStack: info.componentStack || '',
    })
    console.error('[workspace] 页面渲染异常，已隔离到当前工作区:', error, info.componentStack)
  }

  componentDidUpdate(prevProps: WorkspaceErrorBoundaryProps) {
    if (this.props.resetKey !== prevProps.resetKey && this.state.hasError) {
      this.resetState()
    }
  }

  private resetState = () => {
    this.setState({
      hasError: false,
      errorMessage: '',
      componentStack: '',
      aiHandedOff: false,
    })
  }

  private retry = () => {
    this.resetState()
  }

  private askAi = () => {
    if (this.state.aiHandedOff) return
    handoffWorkspaceErrorToAi({
      errorMessage: this.state.errorMessage,
      componentStack: this.state.componentStack,
    })
    this.setState({ aiHandedOff: true })
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <WorkspaceErrorFallback
        aiHandedOff={this.state.aiHandedOff}
        onRetry={this.retry}
        onAskAi={this.askAi}
      />
    )
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠