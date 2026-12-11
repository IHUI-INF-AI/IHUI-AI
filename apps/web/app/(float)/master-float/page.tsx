// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Minus, X } from 'lucide-react'
import { MasterChatPanel } from '@/components/master/MasterChatPanel'
import { MasterStatusBar } from '@/components/master/MasterStatusBar'
import { MasterVoiceButton } from '@/components/master/MasterVoiceButton'
import { readMasterPage, subscribeMasterPage, type MasterPageView } from '@/lib/master-page-bridge'
import { entityIdFromPath, pageNameFromPath } from '@/lib/page-context'
import { useAiPanelStore } from '@/stores/ai-panel'
import { TapTarget } from '@ihui/ui-react'

/**
 * AI 总管悬浮窗(2026-12-04 立)。
 *
 * 桌面端托盘「AI 总管」与全局热键 Ctrl+Shift+U 唤起的就是这一页 —— 420×640、
 * 常驻置顶、不进任务栏。它只装一件事:和总管说话。所有别的入口(能力面板、
 * 运行账本、智能体列表)仍然留在主窗口,悬浮窗不复制那套导航。
 *
 * 无边框窗口没有原生标题栏,所以拖动与关闭都在这里自己画:
 * - 顶部一条 data-tauri-drag-region 按住即可拖窗口;
 * - 关闭按钮调 hide 而不是 close —— 关掉只是收起来,下次唤起是秒开。
 *
 * 非 Tauri 环境(浏览器里直接打开这个地址)不报错也不显示窗口按钮:
 * 那两个按钮点了也没有窗口可操作,画出来只会让人以为坏了。
 */
export default function MasterFloatPage() {
  const [isDesktop, setIsDesktop] = useState(false)
  // 会话与主窗口的 AI 面板同源(2026-12-11):两边都读写 `ihui-ai-panel` 里的
  // masterSessionId,所以在悬浮窗说的话,主窗口面板里接着聊;否则它每次唤起都是新对话。
  const masterSessionId = useAiPanelStore((state) => state.masterSessionId)
  const setMasterSessionId = useAiPanelStore((state) => state.setMasterSessionId)
  // 主窗口当前所在页(2026-12-05)。悬浮窗是独立窗口，自己读不到主窗口路由，
  // 靠 master-page-bridge 跨窗口广播 —— 先同步读一次（悬浮窗往往比主窗口后开，
  // 只订阅事件会永远等不到第一条），再订阅后续变化。
  const [pageView, setPageView] = useState<MasterPageView | null>(null)

  useEffect(() => {
    // Tauri 2 注入 window.__TAURI_INTERNALS__,用它判断比 try-import 更便宜
    setIsDesktop(typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window)
    setPageView(readMasterPage())
    return subscribeMasterPage((view) => setPageView(view))
  }, [])

  // 悬浮窗就是总管对话本体（2026-12-11）：<640 窗口下全局 AI 面板是全屏抽屉，
  // 不收起就会把这个 420×640 的悬浮窗整块盖死。水合后主动关，悬浮窗自己说话。
  useEffect(() => {
    const closeGlobalPanel = () => {
      if (useAiPanelStore.getState().open) useAiPanelStore.setState({ open: false })
    }
    if (useAiPanelStore.persist.hasHydrated()) {
      closeGlobalPanel()
      return
    }
    return useAiPanelStore.persist.onFinishHydration(closeGlobalPanel)
  }, [])

  // 把路径翻成人话。记录号单独摆出来 —— 用户要确认的是"总管看的是这一条",
  // 不是"这一类里随便一条"。悬浮窗自己的路由不往上传（那是广播噪音，不是用户的现场）。
  // 主窗口采到快照时优先用快照里的页名/标题/提示 —— 那是它在自己的 DOM 上读的，
  // 比拿路径反查更贴近这一页实际写着什么。
  const pageContext = useMemo(() => {
    if (!pageView) return null
    if (pageView.pathname.startsWith('/master-float')) return null
    const snap = pageView.snapshot ?? null
    const name = snap?.pageName ?? pageNameFromPath(pageView.pathname)
    const entityId = snap?.entityId ?? entityIdFromPath(pageView.pathname)
    return {
      pageName: entityId ? `${name} #${entityId}` : name,
      pathname: pageView.pathname,
      heading: snap?.heading ?? null,
      alert: snap?.alert ?? null,
    }
  }, [pageView])

  const hideWindow = useCallback(async () => {
    try {
      const { getCurrentWindow } = await import('@tauri-apps/api/window')
      await getCurrentWindow().hide()
    } catch {
      // 浏览器里没有窗口可收;静默,不把实现细节甩给用户
    }
  }, [])

  const minimizeWindow = useCallback(async () => {
    try {
      const { getCurrentWindow } = await import('@tauri-apps/api/window')
      await getCurrentWindow().minimize()
    } catch {
      // 同上
    }
  }, [])

  return (
    <div className="flex h-full flex-col">
      <div data-tauri-drag-region className="flex h-9 shrink-0 items-center justify-between px-3">
        <div className="flex min-w-0 items-center gap-2">
          <span
            data-tauri-drag-region
            className="shrink-0 text-label font-medium text-master-ink-muted"
          >
            总管
          </span>
          {/* 走路也能派活：点一下麦克风开录，再点一下结束，转写落进输入框。
              只派发输入区常驻 VoiceCompanion 已有的全局事件，不另开录音栈。 */}
          <MasterVoiceButton />
          {/* 总管在看哪一页：用户一眼能确认它的视野，省掉「你现在在哪个页面」这句反问。
              页面上有可见报错/提示时点一个红点，表示"总管也看到那句提示了"，不用另外交代。 */}
          {pageContext ? (
            <span
              data-testid="master-float-page"
              data-page={pageContext.pathname}
              className="flex min-w-0 shrink items-center gap-1 text-label text-master-ink-faint"
            >
              <span className="truncate">在{pageContext.pageName}</span>
              {pageContext.alert ? (
                <span
                  data-testid="master-float-page-alert"
                  aria-label="这一页有可见提示，总管也能看到"
                  className="h-1.5 w-1.5 shrink-0 rounded-md bg-master-red"
                />
              ) : null}
            </span>
          ) : null}
          {/* 有事一眼可见：在跑 / 待确认 / 24h 失败。三项都没有才显示「空闲」。 */}
          <MasterStatusBar />
        </div>
        {isDesktop ? (
          <div className="flex items-center gap-0.5">
            <TapTarget
              type="button"
              onClick={() => void minimizeWindow()}
              aria-label="最小化悬浮窗"
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-master-ink-faint transition-colors hover:bg-master-soft hover:text-master-ink"
            >
              <Minus className="h-3.5 w-3.5" aria-hidden />
            </TapTarget>
            <TapTarget
              type="button"
              onClick={() => void hideWindow()}
              aria-label="关闭悬浮窗"
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-master-ink-faint transition-colors hover:bg-master-red-soft hover:text-master-red"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </TapTarget>
          </div>
        ) : null}
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        {/* 唤起即说：光标直接落到输入框，少一次点击。 */}
        <MasterChatPanel
          focusOnMount
          pageContext={pageContext}
          initialSessionId={masterSessionId ?? undefined}
          onSessionIdChange={setMasterSessionId}
        />
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
