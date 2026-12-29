// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * /chat 路由(2026-07-28 重构 / 2026-07-31 升级):
 * - AI 对话的实际承载组件是全局 docked 的 AISidePanel,通过 useAiPanelStore.open 控制
 * - /chat 路由本身只是 AI 面板的快捷入口,不应在主工作区重复渲染"任务列表"等 AI 相关 UI
 *   (用户反馈:右侧"任务列表"几行文字与 AI 面板完全重复,属于冗余)
 * - 已登录时,/chat 只负责同步 conversationId / turn / handoff 深链;主工作区渲染与 /
 *   同一份 MarketingHomeSurface,不再把 /dashboard 教育总览当作 /chat 背景
 *   (2026-12-21 根治登录后误显教育首页),且深链 URL 保持不跳走,避免标签栏重复开「首页」
 *   以及刷新/多标签页丢会话。裸 /chat 仍交回项目首页 /。
 *
 * 2026-07-31 修复(用户反馈 web 端登录弹窗"乱七八糟"挡住 AI 对话内容):
 * - 未登录时,/chat 路由不复用营销首页(避免 marketing 首页 + AI 面板被弹窗挡的内容混乱)
 * - 改为显示简洁的"请登录"友好引导 + 自动打开 LoginDialog
 * - 2026-12-07 收敛:登录后背景曾从 /home(营销首页 7 段内容)改为 /dashboard;
 *   2026-12-21 再收口:深链态主工作区改回与 / 同一份 MarketingHomeSurface,不再出现教育总览
 * - 不跳独立 /login 路由(用户偏好"弹窗而非独立页",与 user profile 偏好一致)
 */
import * as React from 'react'
import { Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { MessageSquare, Sparkles } from 'lucide-react'

import { useAuthStore } from '@/stores/auth'
import { useAuthBootstrap } from '@/hooks/use-auth-bootstrap'
import { useLoginDialogStore } from '@/stores/login-dialog'
import { useMounted } from '@/hooks/use-mounted'
import { useChatStore } from '@/stores/chat'
import { useAiPanelStore } from '@/stores/ai-panel'
import { clearTurnDeepLink, parseTurnParam, setTurnDeepLink } from '@/lib/turn-deeplink'
import { usePaneSplitStore } from '@/stores/pane-split'
import { ROOT_PANE_ID, collectPaneLeaves } from '@ihui/shared/chat/multi-pane'
import { redeemChatSessionHandoff } from '@ihui/api-client'
import { Button } from '@ihui/ui-react'

import { MarketingHomeSurface } from '@/components/marketing/MarketingHomeSurface'

/**
 * 差距⑤遗留边界2(2026-10-30):深链目标窗格解析 —— 布局树里已有**非根叶**承载该会话
 * ⇒ 深链落那一叶(不动根窗格的全局会话);没有 ⇒ null(根窗格,既有行为)。
 * 默认单窗格树只有一个未登记的根叶,恒回落 null ⇒ 单窗格场景逐字节不变。
 */
function resolveDeepLinkPaneId(conversationId: string): string | null {
  const leaves = collectPaneLeaves(usePaneSplitStore.getState().tree)
  const hit = leaves.find(
    (leaf) => leaf.id !== ROOT_PANE_ID && leaf.conversationId === conversationId,
  )
  return hit ? hit.id : null
}

/**
 * 多会话并行(2026-08-30 立):/chat?conversationId=xxx 深链跳转。
 * AI 面板是全局 docked 组件,由 useChatStore.conversationId 驱动 —— 设置 store 即触发
 * 全局 AISidePanel 的 loadHistory effect 加载对应会话;多浏览器 Tab 天然并行互不阻塞。
 * useSearchParams 需 <Suspense> 边界(output:'export' 模式),由 ChatPage 包裹。
 */
function ChatConversationSync() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const handoffToken = searchParams.get('handoff')
  /**
   * 跨设备接力落点(2026-12-05 补 Web 接收腿):移动端签发的一次性 token 在
   * /chat?handoff=xxx 兑换后直接落原会话。token 只在这里消费一次,失败保持当前
   * 空白会话并留日志,不把用户拦在错误页。handoff 优先于 conversationId:
   * 两者同时出现时以接力凭证为准,避免旧链接把用户带回错误会话。
   */
  React.useEffect(() => {
    if (!handoffToken) return
    let cancelled = false
    void redeemChatSessionHandoff(handoffToken)
      .then((res) => {
        if (cancelled || !res.success) return
        const convId = res.data.conversationId
        useChatStore.getState().setConversationId(convId)
        useAiPanelStore.getState().openPanel()
        // 一次性 handoff 令牌兑换成功后收敛成标准会话深链:刷新不会重放失效令牌,
        // 且当前 URL 仍是 /chat?... 不额外触发 / 页面切换。
        router.replace(`/chat?conversationId=${encodeURIComponent(convId)}`)
      })
      .catch((e) => {
        console.warn('[chat-handoff] Web 兑换失败:', e)
      })
    return () => {
      cancelled = true
    }
  }, [handoffToken, router])
  React.useEffect(() => {
    if (handoffToken) return
    const convId = searchParams.get('conversationId')
    // 差距④(2026-10-30 立):?turn=<turnOrdinal> 深链锚点。目标必须在
    // setConversationId **之前**写入 —— conversationId 变更触发的 loadHistory effect
    // 要能 peek 到它,改走 around 居中窗口。无 turn 参数即清:URL 是目标的唯一权威,
    // 陈旧目标不得泄漏进常规打开。
    // 差距⑤遗留边界(2026-10-30 补):已在该会话时换 turn 会重锚 —— set/clear 广播
    // 版本号,承载窗格(根 = ai-side-panel,非根 = chat-pane-body)的历史 effect 订阅后重跑;
    // 目标归属非根窗格时不动根窗格的全局会话(见 resolveDeepLinkPaneId)。
    const turn = parseTurnParam(searchParams.get('turn'))
    if (!convId) {
      clearTurnDeepLink()
      useAiPanelStore.getState().openPanel()
      router.replace('/')
      return
    }
    if (turn === null) clearTurnDeepLink()
    else {
      const paneId = resolveDeepLinkPaneId(convId)
      setTurnDeepLink(convId, turn, paneId)
      if (paneId !== null) {
        // 会话已由目标窗格承载:只开面板,不切根窗格的全局会话;重锚由该窗格消费目标完成
        useAiPanelStore.getState().openPanel()
        return
      }
    }
    // 已在该会话则跳过,避免冗余重载(换 turn 的重锚由版本号驱动,不走这条)
    if (useChatStore.getState().conversationId !== convId) {
      useChatStore.getState().setConversationId(convId)
    }
    useAiPanelStore.getState().openPanel()
  }, [searchParams, handoffToken, router])
  return null
}

export default function ChatPage() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  // 「还没查完」≠「确认未登录」(2026-10-26,与 admin/layout 同口径):冷启动 auth bootstrap
  // 是异步的(httpOnly refresh cookie 静默续期),ready=false 这一格绝不弹登录框、
  // 绝不渲染「请登录」引导,否则凭据有效的用户被画成被踢出 → 手动重登。
  const { ready } = useAuthBootstrap()
  const open = useLoginDialogStore((s) => s.open)
  const mounted = useMounted()
  const t = useTranslations('chat')
  const tc = useTranslations('common')

  // 未登录(终态):挂载且 auth 校验完成后才自动打开 LoginDialog
  // 守卫:openGuard 在 @/lib/login-dialog-trigger 中已实现(全局去重,防并发弹窗)
  React.useEffect(() => {
    if (mounted && ready && !isAuthenticated) {
      open('login')
    }
  }, [mounted, ready, isAuthenticated, open])

  // hydration/校验-safe:未挂载或未就绪显示极简占位,避免 SSR/CSR 不一致与"假未登录"闪念
  // 2026-12-14 首屏修复:已登录用户的 auth 态由 zustand persist 同步恢复,不必等
  // /auth/refresh 网络往返(匿名态实测 LCP 4.4s)。只有"未就绪且未登录"才走占位。
  if (!mounted) {
    return <div className="px-4 flex h-[min(calc(100vh-58px),100%)] items-center justify-center" />
  }
  if (!ready && !isAuthenticated) {
    return <div className="px-4 flex h-[min(calc(100vh-58px),100%)] items-center justify-center" />
  }

  // 未登录:显示友好引导(替代 marketing 首页,避免被弹窗挡的内容混乱)
  if (!isAuthenticated) {
    return (
      <div className="flex h-[min(calc(100vh-58px),100%)] items-center justify-center px-4">
        <div className="max-w-md text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10">
            <MessageSquare className="h-7 w-7 text-primary" />
          </div>
          <h2 className="section-title tracking-tight">
            {t('loginRequiredTitle') || '登录后开始 AI 对话'}
          </h2>
          <p className="mt-2 text-body leading-relaxed text-muted-foreground">
            {t('loginRequiredDesc') ||
              '登录后即可与 AI 智能体对话,支持多模型切换、附件上传、深度思考等功能'}
          </p>
          <Button type="button" onClick={() => open('login')} className="mt-6 gap-1.5">
            <Sparkles className="h-4 w-4" />
            <span>{tc('login')}</span>
          </Button>
        </div>
      </div>
    )
  }

  // 已登录:同步会话深链,主工作区渲染与 / 同源的首页,不再渲染 /dashboard 教育总览。
  // fill 让首页滚动区吃满 MainShell 卡片高度,避免嵌套滚动条;外层保留营销字体作用域。
  return (
    <>
      <Suspense fallback={null}>
        <ChatConversationSync />
      </Suspense>
      <div className="font-scope-marketing flex min-h-0 flex-1 flex-col overflow-hidden">
        <MarketingHomeSurface as="div" fill />
      </div>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
